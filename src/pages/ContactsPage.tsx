import { useEffect, useState, useMemo, useCallback, memo } from 'react'
import { api } from '../api'
import type { Contact, ContactDraft } from '../types'
import ContactModal from '../components/ContactModal'
import ContactDetail from '../components/ContactDetail'
import styles from './ContactsPage.module.css'

const EMPTY_DRAFT: ContactDraft = { name: '', mobile: '', email: '', company: '', country: '', notes: '' }

/** Memoized table row — prevents every row re-rendering on selection change. */
const ContactRow = memo(function ContactRow({
  contact, isActive, onClick,
}: { contact: Contact; isActive: boolean; onClick: () => void }) {
  return (
    <tr className={isActive ? styles.rowActive : ''} onClick={onClick}>
      <td>
        <span className={styles.avatar}>{contact.name[0]?.toUpperCase() ?? '?'}</span>
        {contact.name}
      </td>
      <td>{contact.company || <span className={styles.na}>—</span>}</td>
      <td>{contact.mobile  || <span className={styles.na}>—</span>}</td>
      <td>{contact.email   || <span className={styles.na}>—</span>}</td>
      <td>{contact.country || <span className={styles.na}>—</span>}</td>
    </tr>
  )
})

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [search, setSearch] = useState('')
  const [filterCountry, setFilterCountry] = useState('')
  const [filterCompany, setFilterCompany] = useState('')
  const [selected, setSelected] = useState<Contact | null>(null)
  const [editing, setEditing] = useState<Contact | ContactDraft | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null)
  const [loadError, setLoadError] = useState('')

  const load = useCallback(async () => {
    try {
      setContacts(await api.getAll())
      setLoadError('')
    } catch {
      setLoadError('Failed to load contacts. Please restart the app.')
    }
  }, [])

  useEffect(() => { load() }, [load])

  // Build filter option lists from current data
  const countries = useMemo(
    () => [...new Set(contacts.map(c => c.country).filter(Boolean))].sort(),
    [contacts]
  )
  const companies = useMemo(
    () => [...new Set(contacts.map(c => c.company).filter(Boolean))].sort(),
    [contacts]
  )

  // Client-side filter (all in-memory — fast even at thousands of contacts)
  const filtered = useMemo(() => {
    const q = search.toLowerCase()
    return contacts.filter(c => {
      if (filterCountry && c.country !== filterCountry) return false
      if (filterCompany && c.company !== filterCompany) return false
      if (!q) return true
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.mobile.toLowerCase().includes(q)
      )
    })
  }, [contacts, search, filterCountry, filterCompany])

  const openAdd = useCallback(() => { setIsNew(true); setEditing(EMPTY_DRAFT) }, [])

  const handleSave = useCallback(async (draft: ContactDraft) => {
    try {
      if (isNew) {
        const c = await api.create(draft)
        setContacts(prev => [...prev, c].sort((a, b) => a.name.localeCompare(b.name)))
        setSelected(c)
      } else {
        const c = await api.update({ ...(editing as Contact), ...draft })
        setContacts(prev => prev.map(x => x.id === c.id ? c : x))
        setSelected(c)
      }
      setEditing(null)
    } catch (err: any) {
      alert(`Could not save contact: ${err?.message ?? 'Unknown error'}`)
    }
  }, [isNew, editing])

  const handleInlineSave = useCallback(async (updated: Contact) => {
    try {
      const c = await api.update(updated)
      setContacts(prev => prev.map(x => x.id === c.id ? c : x).sort((a, b) => a.name.localeCompare(b.name)))
      setSelected(c)
    } catch (err: any) {
      alert(`Could not save: ${err?.message ?? 'Unknown error'}`)
    }
  }, [])

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return
    try {
      await api.delete(deleteTarget.id)
      setContacts(prev => prev.filter(c => c.id !== deleteTarget.id))
      if (selected?.id === deleteTarget.id) setSelected(null)
      setDeleteTarget(null)
    } catch (err: any) {
      alert(`Could not delete: ${err?.message ?? 'Unknown error'}`)
    }
  }, [deleteTarget, selected])

  const clearFilters = useCallback(() => {
    setSearch(''); setFilterCountry(''); setFilterCompany('')
  }, [])

  const hasFilters = search || filterCountry || filterCompany

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <h1 className={styles.title}>Contacts</h1>
          <span className={styles.count}>{filtered.length} of {contacts.length}</span>
        </div>
        <button className={styles.addBtn} onClick={openAdd}>+ Add Contact</button>
      </div>

      {loadError && <div className={styles.loadError}>{loadError}</div>}

      {/* Filters */}
      <div className={styles.filters}>
        <input
          className={styles.search}
          placeholder="Search by name, email, company, phone…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className={styles.select} value={filterCountry} onChange={e => setFilterCountry(e.target.value)}>
          <option value="">All Countries</option>
          {countries.map(c => <option key={c}>{c}</option>)}
        </select>
        <select className={styles.select} value={filterCompany} onChange={e => setFilterCompany(e.target.value)}>
          <option value="">All Companies</option>
          {companies.map(c => <option key={c}>{c}</option>)}
        </select>
        {hasFilters && (
          <button className={styles.clearBtn} onClick={clearFilters}>Clear</button>
        )}
      </div>

      {/* Body */}
      <div className={styles.body}>
        <div className={styles.tableWrap}>
          {filtered.length === 0 ? (
            <div className={styles.empty}>
              {contacts.length === 0
                ? <>No contacts yet.{' '}
                    <button onClick={openAdd}>Add your first contact</button>
                    {' '}or use <strong>Import</strong> to load from Excel/CSV.
                  </>
                : 'No contacts match the current filters.'}
            </div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Company</th>
                  <th>Mobile</th>
                  <th>Email</th>
                  <th>Country</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => (
                  <ContactRow
                    key={c.id}
                    contact={c}
                    isActive={selected?.id === c.id}
                    onClick={() => setSelected(c)}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>

        {selected && (
          <ContactDetail
            contact={selected}
            onSave={handleInlineSave}
            onDelete={() => setDeleteTarget(selected)}
            onClose={() => setSelected(null)}
          />
        )}
      </div>

      {/* Add / Edit modal */}
      {editing && (
        <ContactModal
          initial={editing}
          isNew={isNew}
          onSave={handleSave}
          onClose={() => setEditing(null)}
        />
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <div className={styles.overlay}>
          <div className={styles.dialog}>
            <h2>Delete Contact</h2>
            <p>Are you sure you want to delete <strong>{deleteTarget.name}</strong>? This cannot be undone.</p>
            <div className={styles.dialogActions}>
              <button className={styles.cancelBtn} onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className={styles.deleteBtn} onClick={handleDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
