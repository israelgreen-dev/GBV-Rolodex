import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import path from 'path'
import fs from 'fs'
import initSqlJs, { Database } from 'sql.js'

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

let db: Database
let dbPath: string
let persistTimer: ReturnType<typeof setTimeout> | null = null

// ── Database helpers ──────────────────────────────────────────────────────────

async function initDb() {
  dbPath = path.join(app.getPath('userData'), 'rolodex.db')

  // Resolve WASM path correctly for both dev and packaged app.
  // In packaged mode __dirname is inside app.asar, but sql.js WASM is also
  // bundled inside the asar via the "files" config so this path works in both.
  const wasmDir = app.isPackaged
    ? path.join(process.resourcesPath, 'app.asar', 'node_modules', 'sql.js', 'dist')
    : path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist')

  const SQL = await initSqlJs({ locateFile: (file: string) => path.join(wasmDir, file) })

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath)
    db = new SQL.Database(fileBuffer)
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

  // Create indexes to speed up sorting / filtering on large datasets
  db.run('CREATE INDEX IF NOT EXISTS idx_contacts_name    ON contacts(name ASC)')
  db.run('CREATE INDEX IF NOT EXISTS idx_contacts_country ON contacts(country)')
  db.run('CREATE INDEX IF NOT EXISTS idx_contacts_company ON contacts(company)')

  persist()
}

/**
 * Write the in-memory SQLite database to disk.
 * Debounced: multiple rapid writes coalesce into one disk write 300 ms after
 * the last change — keeps the UI snappy without risking data loss.
 */
function persist() {
  if (persistTimer) clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    try {
      const data = db.export()
      const tmpPath = dbPath + '.tmp'
      fs.writeFileSync(tmpPath, Buffer.from(data))
      fs.renameSync(tmpPath, dbPath)   // atomic replace — prevents corrupt file on crash
    } catch (err) {
      console.error('[DB] persist failed:', err)
    }
    persistTimer = null
  }, 300)
}

/** Run a SELECT and return all rows as plain objects. */
function queryAll(sql: string, params: any[] = []): any[] {
  const stmt = db.prepare(sql)
  stmt.bind(params)
  const rows: any[] = []
  while (stmt.step()) rows.push(stmt.getAsObject())
  stmt.free()
  return rows
}

/** Run a SELECT and return the first row (or null). */
function queryOne(sql: string, params: any[] = []): any {
  return queryAll(sql, params)[0] ?? null
}

/** Sanitize a string input — strip null bytes, trim whitespace. */
function sanitize(v: unknown): string {
  return String(v ?? '').replace(/\0/g, '').trim()
}

/** Validate and sanitize a contact payload received over IPC. */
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
      contextIsolation: true,      // renderer cannot access Node APIs
      nodeIntegration: false,       // extra security hardening
      sandbox: true,                // renderer runs in sandboxed process
      webSecurity: true,
    },
    title: 'GBV Rolodex',
    icon: path.join(__dirname, '..', 'public', 'logo.png'),
    show: false, // reveal only after ready-to-show to avoid white flash
  })

  // Prevent white flash on load
  win.once('ready-to-show', () => win.show())

  // Block external navigation (security hardening)
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e, url) => {
    const allowed = isDev ? 'http://localhost:5173' : 'app://'
    if (!url.startsWith(allowed) && !url.startsWith('file://')) {
      e.preventDefault()
    }
  })

  if (isDev) {
    win.loadURL('http://localhost:5173')
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
}

// ── App lifecycle ─────────────────────────────────────────────────────────────

app.whenReady().then(async () => {
  try {
    await initDb()
  } catch (e) {
    console.error('[DB] init failed:', e)
    app.quit()
    return
  }
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // Flush any pending DB write before quitting
  if (persistTimer) {
    clearTimeout(persistTimer)
    try {
      const data = db.export()
      fs.writeFileSync(dbPath, Buffer.from(data))
    } catch {}
  }
  if (process.platform !== 'darwin') app.quit()
})

// ── IPC Handlers ──────────────────────────────────────────────────────────────

/** Wrap every handler so unhandled errors return a structured error instead of
 *  crashing the renderer with an uncaught rejection. */
function handle(channel: string, fn: (...args: any[]) => any) {
  ipcMain.handle(channel, async (_e, ...args) => {
    try {
      return await fn(...args)
    } catch (err: any) {
      console.error(`[IPC] ${channel} error:`, err)
      throw new Error(err?.message ?? 'Internal error')
    }
  })
}

handle('contacts:getAll', () => {
  return queryAll('SELECT * FROM contacts ORDER BY name ASC')
})

handle('contacts:create', (c: any) => {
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

handle('contacts:update', (c: any) => {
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

handle('contacts:delete', (id: number) => {
  if (!id || typeof id !== 'number') throw new Error('Invalid id')
  db.run('DELETE FROM contacts WHERE id = ?', [id])
  persist()
  return { success: true }
})

handle('contacts:bulkInsert', (contacts: any[]) => {
  if (!Array.isArray(contacts) || contacts.length === 0) {
    throw new Error('No contacts provided')
  }
  // Cap bulk import at 10,000 rows to prevent memory issues
  const rows = contacts.slice(0, 10_000)
  db.run('BEGIN TRANSACTION')
  try {
    for (const c of rows) {
      const s = sanitizeContact(c)
      if (!s.name) continue // skip rows with no name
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

handle('dialog:openFile', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [{ name: 'Spreadsheets & CSV', extensions: ['xlsx', 'xls', 'csv'] }],
  })
  if (result.canceled || result.filePaths.length === 0) return null
  const filePath = result.filePaths[0]

  // Guard against very large files (> 50 MB)
  const stat = fs.statSync(filePath)
  if (stat.size > 50 * 1024 * 1024) {
    throw new Error('File is too large (max 50 MB)')
  }

  const buffer = fs.readFileSync(filePath)
  return {
    path: filePath,
    data: buffer.toString('base64'),
    ext:  path.extname(filePath).toLowerCase(),
  }
})
