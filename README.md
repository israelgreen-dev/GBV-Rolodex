# GBV Rolodex — Contact Management System

A local-first desktop application for managing business contacts.  
Built with **Electron + React + TypeScript + SQLite (sql.js)**.

---

## Features

| Feature | Details |
|---------|---------|
| Contact management | Add, edit (inline), delete, search |
| Filtering | By country, company, or free-text search |
| Import | Drag-and-drop or browse Excel (.xlsx/.xls) or CSV |
| Import preview | Filter, select/deselect rows before committing |
| Local database | SQLite stored in user data folder — no cloud, no sync |
| Authentication | Login screen with hashed credentials |

---

## Requirements

| Tool | Version |
|------|---------|
| Node.js | 18 or newer |
| npm | 9 or newer |
| Windows | 10 / 11 (x64) |

> **Python is NOT required.** The app uses `sql.js` (pure WASM) instead of native SQLite bindings.

---

## Quick Start (Development)

```bash
# 1. Install dependencies
npm install

# 2. Compile Electron main process
npx tsc -p tsconfig.electron.json

# 3. Start dev server + Electron window
npm run dev
```

The Vite dev server starts on `http://localhost:5173` and Electron loads it automatically.

**Default credentials:** `admin` / `gbv2024`

---

## Build a Windows Installer

```bash
# Builds renderer (Vite), compiles Electron TS, packages with electron-builder
CSC_IDENTITY_AUTO_DISCOVERY=false npm run dist
```

Output: `release/GBV Rolodex Setup 1.0.0.exe`

> The `CSC_IDENTITY_AUTO_DISCOVERY=false` flag skips code-signing (the app is for
> internal use only). Windows will show a SmartScreen warning on first run — click
> **More info → Run anyway**.

---

## Project Structure

```
GBV Rolodex/
├── electron/
│   ├── main.ts          # Main process: DB, IPC handlers, window
│   └── preload.ts       # Context bridge — exposes safe API to renderer
├── src/
│   ├── pages/
│   │   ├── LoginPage.tsx      # Authentication screen
│   │   ├── ContactsPage.tsx   # Main contact list + detail panel
│   │   └── ImportPage.tsx     # File import workflow
│   ├── components/
│   │   ├── ContactDetail.tsx  # Inline-edit side panel
│   │   ├── ContactModal.tsx   # Add / Edit modal form
│   │   └── CountrySelect.tsx  # Searchable country dropdown (portal)
│   ├── auth.ts          # Session + hashed credential management
│   ├── api.ts           # Typed wrappers around window.api (IPC)
│   ├── types.ts         # Shared TypeScript interfaces
│   └── countries.ts     # Static list of 195 countries
├── public/
│   └── logo.png         # App icon / sidebar logo
├── dist/                # Vite build output (renderer)
├── dist-electron/       # TypeScript compiled Electron files
├── release/             # electron-builder installer output
├── vite.config.ts
├── tsconfig.json        # Renderer TS config
└── tsconfig.electron.json  # Main process TS config
```

---

## Database

The SQLite database file is stored at:

```
Windows: C:\Users\<name>\AppData\Roaming\GBV Rolodex\rolodex.db
```

It is created automatically on first run. To reset all data, delete this file.

**Indexes** are created on `name`, `country`, and `company` columns for fast sorting/filtering.

**Persistence** is debounced — writes to disk at most once per 300 ms after a change, using an atomic `tmp → rename` operation to prevent file corruption.

---

## Authentication

Credentials are stored as SHA-256 hashes in `localStorage` — the raw password is never written to disk.

Default credentials (change after first login):
- **Username:** `admin`
- **Password:** `gbv2024`

The session lives only in `sessionStorage` and is cleared when the app window is closed.

---

## Import Format

The importer auto-detects column names. Supported variants:

| Field | Accepted column names |
|-------|-----------------------|
| Name | Name, Full Name, Contact Name |
| Mobile | Mobile, Phone, Phone Number, Tel, Cell |
| Email | Email, Email Address, E-mail |
| Company | Company, Organization, Employer |
| Country | Country, Nation |
| Notes | Notes, Comments, Remarks |

> At least a **Name** column is required. Missing fields are left blank.

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server + Electron |
| `npm run build` | Compile Electron TS + Vite production build |
| `CSC_IDENTITY_AUTO_DISCOVERY=false npm run dist` | Full installer build |

---

## Troubleshooting

**App won't start / white screen**  
→ Run `npx tsc -p tsconfig.electron.json` first — the Electron JS files must exist in `dist-electron/`.

**"Electron binary not found" error**  
→ The Electron binary must be downloaded. Run:
```bash
node -e "
const {downloadArtifact}=require('@electron/get');
downloadArtifact({version:require('./node_modules/electron/package.json').version,artifactName:'electron'}).then(console.log)
"
```
Then extract to `node_modules/electron/dist/` and create `node_modules/electron/path.txt` containing `electron.exe`.

**Installer fails with symlink error**  
→ Run `app-builder download-artifact --name winCodeSign` once to pre-seed the cache, then rebuild.

**Packaged app is blocked / silently never opens (Windows 11)**
→ Windows **Smart App Control** blocks unsigned executables — including the
built `GBV Rolodex.exe` and even electron-builder's downloaded NSIS tool
(`spawn UNKNOWN` during `npm run dist`). Verified on this machine 2026-08-28
(App Control policy state = ON). The code is fine; it is a machine policy.
Options, pick one:
  1. Run in dev mode instead: `npm run dev` (Electron's own signed binary — not blocked).
  2. Sign the app with a trusted code-signing certificate (proper fix for distribution).
  3. Turn off Smart App Control (Windows Security → App & browser control) —
     note Windows cannot re-enable it without a reset.

**Country dropdown not appearing**  
→ Fixed in v1.0 — the dropdown now uses a React Portal and renders outside all overflow containers.

---

## Security Notes

- `contextIsolation: true` and `nodeIntegration: false` — renderer has no Node.js access.
- `sandbox: true` — renderer runs in a sandboxed process.
- External navigation is blocked at the `will-navigate` level.
- All IPC inputs are sanitized (null bytes stripped, whitespace trimmed) before DB writes.
- Bulk import is capped at 10,000 rows per operation.
- File uploads are limited to 50 MB.
# GBV-Rolodex
