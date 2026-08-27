import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import path from 'path'
import fs from 'fs'
import initSqlJs, { Database } from 'sql.js'

// Write a startup marker immediately at module load so we can tell if Electron loaded at all
try { fs.appendFileSync('C:/Users/israe/AppData/Local/Temp/gbv-startup.log', `${new Date().toISOString()} MODULE LOADED\n`) } catch {}

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

let db: Database
let dbPath: string
let persistTimer: ReturnType<typeof setTimeout> | null = null

// ── Database ──────────────────────────────────────────────────────────────────

async function initDb() {
  dbPath = path.join(app.getPath('userData'), 'rolodex.db')
  const wasmDir = path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist')
  const SQL = await initSqlJs({ locateFile: (file: string) => path.join(wasmDir, file) })

  if (fs.existsSync(dbPath)) {
    db = new SQL.Database(fs.readFileSync(dbPath))
  } else {
    db = new SQL.Database()
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name    TEXT NOT NULL,
      mobile  TEXT NOT NULL DEFAULT '',
      email   TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      notes   TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `)

  db.run('CREATE INDEX IF NOT EXISTS idx_contacts_name    ON contacts(name ASC)')
  db.run('CREATE INDEX IF NOT EXISTS idx_contacts_country ON contacts(country)')
  db.run('CREATE INDEX IF NOT EXISTS idx_contacts_company ON contacts(company)')

  persist()
}

/** Debounced atomic write — max one disk write per 300 ms burst of changes. */
function persist() {
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    try {
      const data = db.export()
      const tmp = dbPath + '.tmp'
      fs.writeFileSync(tmp, Buffer.from(data))
      fs.renameSync(tmp, dbPath)
    } catch (e) {
      console.error('[DB] persist error:', e)
    }
    persistTimer = null
  }, 300)
}

function queryAll(sql: string, params: any[] = []): any[] {
  const stmt = db.prepare(sql)
  stmt.bind(params)
  const rows: any[] = []
  while (stmt.step()) rows.push(stmt.getAsObject())
  stmt.free()
  return rows
}

function queryOne(sql: string, params: any[] = []): any {
  return queryAll(sql, params)[0] ?? null
}

function sanitize(v: unknown): string {
  return String(v ?? '').replace(/\0/g, '').trim()
}

function sanitizeContact(c: any) {
  return {
    name:    sanitize(c.name),
    mobile:  sanitize(c.mobile),
    email:   sanitize(c.email),
    company: sanitize(c.company),
    country: sanitize(c.country),
    notes:   sanitize(c.notes),
  }
}

// ── Window ────────────────────────────────────────────────────────────────────

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    title: 'GBV Rolodex',
    icon: path.join(__dirname, '..', 'public', 'logo.png'),
  })

  win.on('closed', () => {
    try { fs.appendFileSync('C:/Users/israe/AppData/Local/Temp/gbv-startup.log', `${new Date().toISOString()} WINDOW CLOSED\n`) } catch {}
  })
  win.webContents.on('render-process-gone', (_e, details) => {
    try { fs.appendFileSync('C:/Users/israe/AppData/Local/Temp/gbv-startup.log', `${new Date().toISOString()} RENDERER GONE: ${JSON.stringify(details)}\n`) } catch {}
  })
  win.webContents.on('did-fail-load', (_e, code, desc) => {
    try { fs.appendFileSync('C:/Users/israe/AppData/Local/Temp/gbv-startup.log', `${new Date().toISOString()} LOAD FAILED: ${code} ${desc}\n`) } catch {}
  })

  if (isDev) {
    win.loadURL('http://localhost:5173')
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

// ── App lifecycle ─────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  const logPath = path.join(app.getPath('userData'), 'startup.log')
  const log = (msg: string) => {
    try { fs.appendFileSync(logPath, `${new Date().toISOString()} ${msg}\n`) } catch {}
    console.log(msg)
  }
  log('app ready')
  try {
    log('initDb start')
    await initDb()
    log('initDb done')
  } catch (e: any) {
    log(`initDb FAILED: ${e?.message} ${e?.stack}`)
    console.error('[DB] init failed:', e)
    app.quit()
    return
  }
  log('createWindow')
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // Flush any pending write synchronously before quitting
  if (persistTimer) {
    clearTimeout(persistTimer)
    persistTimer = null
    try {
      const data = db.export()
      fs.writeFileSync(dbPath, Buffer.from(data))
    } catch {}
  }
  if (process.platform !== 'darwin') app.quit()
})

// ── IPC Handlers ──────────────────────────────────────────────────────────────

ipcMain.handle('contacts:getAll', () => {
  return queryAll('SELECT * FROM contacts ORDER BY name ASC')
})

ipcMain.handle('contacts:create', (_e, c: any) => {
  const s = sanitizeContact(c)
  if (!s.name) throw new Error('Name is required')
  db.run(
    `INSERT INTO contacts (name, mobile, email, company, country, notes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [s.name, s.mobile, s.email, s.company, s.country, s.notes]
  )
  const id = queryOne('SELECT last_insert_rowid() as id').id
  persist()
  return queryOne('SELECT * FROM contacts WHERE id = ?', [id])
})

ipcMain.handle('contacts:update', (_e, c: any) => {
  if (!c?.id) throw new Error('Missing contact id')
  const s = sanitizeContact(c)
  if (!s.name) throw new Error('Name is required')
  db.run(
    `UPDATE contacts
     SET name=?, mobile=?, email=?, company=?, country=?, notes=?, updated_at=datetime('now')
     WHERE id=?`,
    [s.name, s.mobile, s.email, s.company, s.country, s.notes, c.id]
  )
  persist()
  return queryOne('SELECT * FROM contacts WHERE id = ?', [c.id])
})

ipcMain.handle('contacts:delete', (_e, id: number) => {
  db.run('DELETE FROM contacts WHERE id = ?', [id])
  persist()
  return { success: true }
})

ipcMain.handle('contacts:bulkInsert', (_e, contacts: any[]) => {
  if (!Array.isArray(contacts) || contacts.length === 0) return { inserted: 0 }
  const rows = contacts.slice(0, 10_000)
  db.run('BEGIN TRANSACTION')
  try {
    for (const c of rows) {
      const s = sanitizeContact(c)
      if (!s.name) continue
      db.run(
        `INSERT INTO contacts (name, mobile, email, company, country, notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [s.name, s.mobile, s.email, s.company, s.country, s.notes]
      )
    }
    db.run('COMMIT')
  } catch (err) {
    db.run('ROLLBACK')
    throw err
  }
  persist()
  return { inserted: rows.length }
})

ipcMain.handle('dialog:openFile', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'Spreadsheets & CSV', extensions: ['xlsx', 'xls', 'csv'] }],
  })
  if (result.canceled || result.filePaths.length === 0) return null
  const filePath = result.filePaths[0]
  const stat = fs.statSync(filePath)
  if (stat.size > 50 * 1024 * 1024) throw new Error('File too large (max 50 MB)')
  const buffer = fs.readFileSync(filePath)
  return { path: filePath, data: buffer.toString('base64'), ext: path.extname(filePath).toLowerCase() }
})
