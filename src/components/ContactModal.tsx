import { useState } from 'react'
import type { Contact, ContactDraft } from '../types'
import CountrySelect from './CountrySelect'
import styles from './ContactModal.module.css'

interface Props {
  initial: Contact | ContactDraft
  isNew: boolean
  onSave: (draft: ContactDraft) => void
  onClose: () => void
}

export default function ContactModal({ initial, isNew, onSave, onClose }: Props) {
  const [form, setForm] = useState<ContactDraft>({
    name: initial.name,
    mobile: initial.mobile,
    email: initial.email,
    company: initial.company,
    country: initial.country,
    notes: initial.notes,
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const set = (field: keyof ContactDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) { setError('Name is required.'); return }
    setSaving(true)
    onSave(form)
  }

  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h2>{isNew ? 'Add Contact' : 'Edit Contact'}</h2>
          <button className={styles.close} onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {error && <div className={styles.error}>{error}</div>}

          <div className={styles.row}>
            <div className={styles.group}>
              <label>Name *</label>
              <input value={form.name} onChange={set('name')} placeholder="Full name" autoFocus />
            </div>
            <div className={styles.group}>
              <label>Company</label>
              <input value={form.company} onChange={set('company')} placeholder="Company name" />
            </div>
          </div>

          <div className={styles.row}>
            <div className={styles.group}>
              <label>Mobile</label>
              <input value={form.mobile} onChange={set('mobile')} placeholder="+1 555 000 0000" />
            </div>
            <div className={styles.group}>
              <label>Email</label>
              <input value={form.email} onChange={set('email')} placeholder="email@example.com" type="email" />
            </div>
          </div>

          <div className={styles.group}>
            <label>Country</label>
            <CountrySelect value={form.country} onChange={v => setForm(prev => ({ ...prev, country: v }))} />
          </div>

          <div className={styles.group}>
            <label>Notes</label>
            <textarea value={form.notes} onChange={set('notes')} placeholder="Additional notes…" rows={3} />
          </div>

          <div className={styles.actions}>
            <button type="button" className={styles.cancelBtn} onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className={styles.saveBtn} disabled={saving}>
              {saving ? 'Saving…' : isNew ? 'Add Contact' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
