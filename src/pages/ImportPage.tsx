import { useState, useMemo, useRef } from 'react'
import * as XLSX from 'xlsx'
import Papa from 'papaparse'
import { api } from '../api'
import type { ImportedRow } from '../types'
import styles from './ImportPage.module.css'

const FIELD_MAP: Record<string, keyof Omit<ImportedRow, '_selected' | '_rowIndex'>> = {
  name: 'name', 'full name': 'name', 'contact name': 'name', fullname: 'name',
  mobile: 'mobile', phone: 'mobile', 'phone number': 'mobile', tel: 'mobile', telephone: 'mobile', cell: 'mobile',
  email: 'email', 'email address': 'email', 'e-mail': 'email',
  company: 'company', organization: 'company', organisation: 'company', employer: 'company',
  country: 'country', nation: 'country',
  notes: 'notes', note: 'notes', comments: 'notes', comment: 'notes', remarks: 'notes',
}

function normalizeHeader(h: string) { return h.toLowerCase().trim().replace(/[^a-z ]/g, '') }

function parseRows(rawRows: any[]): ImportedRow[] {
  return rawRows.map((row, i) => {
    const entry: any = { name: '', mobile: '', email: '', company: '', country: '', notes: '', _selected: true, _rowIndex: i }
    for (const [key, val] of Object.entries(row)) {
      const mapped = FIELD_MAP[normalizeHeader(key)]
      if (mapped && !entry[mapped]) entry[mapped] = String(val ?? '').trim()
    }
    return entry as ImportedRow
  }).filter(r => r.name)
}

export default function ImportPage() {
  const [rows, setRows] = useState<ImportedRow[]>([])
  const [filterCountry, setFilterCountry] = useState('')
  const [filterCompany, setFilterCompany] = useState('')
  const [status, setStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const [loading, setLoading] = useState(false)
  const [fileName, setFileName] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const countries = useMemo(() => [...new Set(rows.map(r => r.country).filter(Boolean))].sort(), [rows])
  const companies = useMemo(() => [...new Set(rows.map(r => r.company).filter(Boolean))].sort(), [rows])

  const filtered = useMemo(() => rows.filter(r => {
    const matchCountry = !filterCountry || r.country === filterCountry
    const matchCompany = !filterCompany || r.company === filterCompany
    return matchCountry && matchCompany
  }), [rows, filterCountry, filterCompany])

  const selectedCount = filtered.filter(r => r._selected).length
  const allFilteredSelected = filtered.length > 0 && filtered.every(r => r._selected)

  const processFile = (file: File) => {
    setFileName(file.name)
    setStatus(null)
    const ext = file.name.split('.').pop()?.toLowerCase()
    const reader = new FileReader()
    reader.onload = e => {
      try {
        const data = e.target?.result
        let rawRows: any[] = []
        if (ext === 'csv') {
          const result = Papa.parse(data as string, { header: true, skipEmptyLines: true })
          rawRows = result.data as any[]
        } else {
          const wb = XLSX.read(data, { type: 'binary' })
          const ws = wb.Sheets[wb.SheetNames[0]]
          rawRows = XLSX.utils.sheet_to_json(ws, { defval: '' })
        }
        const parsed = parseRows(rawRows)
        if (parsed.length === 0) {
          setStatus({ type: 'error', msg: 'No valid rows found. Make sure the file has a "Name" column.' })
        } else {
          setRows(parsed)
        }
      } catch {
        setStatus({ type: 'error', msg: 'Failed to parse the file. Please check the format.' })
      }
    }
    if (ext === 'csv') reader.readAsText(file)
    else reader.readAsBinaryString(file)
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) processFile(file)
  }

  /** Parse raw bytes (Uint8Array) + extension into ImportedRow[]. */
  const parseBytes = (bytes: Uint8Array, ext: string): ImportedRow[] => {
    let rawRows: any[] = []
    if (ext === 'csv') {
      const text = new TextDecoder().decode(bytes)
      const r = Papa.parse(text, { header: true, skipEmptyLines: true })
      rawRows = r.data as any[]
    } else {
      const wb = XLSX.read(bytes, { type: 'array' })
      if (!wb.SheetNames.length) throw new Error('No sheets found in file')
      const ws = wb.Sheets[wb.SheetNames[0]]
      rawRows = XLSX.utils.sheet_to_json(ws, { defval: '' })
    }
    return parseRows(rawRows)
  }

  const handleBrowse = async () => {
    // In Electron use the native file dialog; fall back to <input> in browser
    if (window.api) {
      let result
      try { result = await api.openFile() } catch (err: any) {
        setStatus({ type: 'error', msg: err?.message ?? 'Could not open file.' })
        return
      }
      if (!result) return
      setFileName(result.path.split(/[\\/]/).pop() || result.path)
      setStatus(null)
      try {
        const binary = atob(result.data)
        const bytes = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
        const parsed = parseBytes(bytes, result.ext.replace('.', ''))
        if (parsed.length === 0) {
          setStatus({ type: 'error', msg: 'No valid rows found. Make sure the file has a "Name" column.' })
        } else {
          setRows(parsed)
        }
      } catch {
        setStatus({ type: 'error', msg: 'Failed to parse the file. Please check the format.' })
      }
    } else {
      fileInputRef.current?.click()
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
  }

  const toggleRow = (index: number) => {
    setRows(prev => prev.map(r => r._rowIndex === index ? { ...r, _selected: !r._selected } : r))
  }

  const toggleAllFiltered = () => {
    const indices = new Set(filtered.map(r => r._rowIndex))
    setRows(prev => prev.map(r => indices.has(r._rowIndex) ? { ...r, _selected: !allFilteredSelected } : r))
  }

  const handleImport = async () => {
    const toImport = filtered.filter(r => r._selected).map(({ _selected, _rowIndex, ...rest }) => rest)
    if (toImport.length === 0) return
    setLoading(true)
    try {
      await api.bulkInsert(toImport)
      setStatus({ type: 'success', msg: `Successfully imported ${toImport.length} contact${toImport.length !== 1 ? 's' : ''}.` })
      setRows([])
      setFileName('')
      setFilterCountry('')
      setFilterCompany('')
    } catch {
      setStatus({ type: 'error', msg: 'Import failed. Please try again.' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Import Contacts</h1>
        <p className={styles.sub}>Upload an Excel (.xlsx) or CSV file to preview and import contacts.</p>
      </div>

      <div className={styles.body}>
        {status && (
          <div className={`${styles.status} ${styles[status.type]}`}>
            {status.type === 'success' ? '✓ ' : '⚠ '}{status.msg}
          </div>
        )}

        {rows.length === 0 ? (
          /* Drop zone */
          <div
            className={styles.dropzone}
            onDrop={handleDrop}
            onDragOver={e => e.preventDefault()}
          >
            <div className={styles.dropIcon}>📂</div>
            <p className={styles.dropTitle}>Drop your file here</p>
            <p className={styles.dropSub}>Supports Excel (.xlsx, .xls) and CSV files</p>
            <button className={styles.browseBtn} onClick={handleBrowse}>Browse File</button>
            <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFileInput} style={{ display: 'none' }} />
            <div className={styles.hint}>
              <strong>Expected columns:</strong> Name, Mobile, Email, Company, Country, Notes
            </div>
          </div>
        ) : (
          /* Preview table */
          <div className={styles.preview}>
            <div className={styles.previewHeader}>
              <div className={styles.previewInfo}>
                <span className={styles.fileName}>📄 {fileName}</span>
                <span className={styles.previewCount}>{rows.length} rows parsed · {selectedCount} selected</span>
              </div>
              <div className={styles.previewFilters}>
                <select className={styles.select} value={filterCountry} onChange={e => setFilterCountry(e.target.value)}>
                  <option value="">All Countries</option>
                  {countries.map(c => <option key={c}>{c}</option>)}
                </select>
                <select className={styles.select} value={filterCompany} onChange={e => setFilterCompany(e.target.value)}>
                  <option value="">All Companies</option>
                  {companies.map(c => <option key={c}>{c}</option>)}
                </select>
                <button className={styles.resetBtn} onClick={() => { setRows([]); setFileName(''); setStatus(null); }}>
                  Change File
                </button>
              </div>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>
                      <input type="checkbox" checked={allFilteredSelected} onChange={toggleAllFiltered} />
                    </th>
                    <th>Name</th>
                    <th>Company</th>
                    <th>Mobile</th>
                    <th>Email</th>
                    <th>Country</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(r => (
                    <tr key={r._rowIndex} className={!r._selected ? styles.deselected : ''}>
                      <td><input type="checkbox" checked={r._selected} onChange={() => toggleRow(r._rowIndex)} /></td>
                      <td className={styles.nameCell}>{r.name}</td>
                      <td>{r.company || <span className={styles.na}>—</span>}</td>
                      <td>{r.mobile || <span className={styles.na}>—</span>}</td>
                      <td>{r.email || <span className={styles.na}>—</span>}</td>
                      <td>{r.country || <span className={styles.na}>—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.importBar}>
              <span className={styles.importInfo}>{selectedCount} contact{selectedCount !== 1 ? 's' : ''} will be imported</span>
              <button
                className={styles.importBtn}
                onClick={handleImport}
                disabled={selectedCount === 0 || loading}
              >
                {loading ? 'Importing…' : `Import ${selectedCount} Contact${selectedCount !== 1 ? 's' : ''}`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
