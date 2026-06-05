import { useState, useEffect } from 'react'
import type { Contact } from '../types'
import CountrySelect from './CountrySelect'
import styles from './ContactDetail.module.css'

interface Props {
  contact: Contact
  onSave: (updated: Contact) => void
  onDelete: () => void
  onClose: () => void
}

type EditingField = keyof Pick<Contact, 'name' | 'mobile' | 'email' | 'company' | 'country' | 'notes'> | null

interface FieldRowProps {
  label: string
  field: keyof Pick<Contact, 'name' | 'mobile' | 'email' | 'company' | 'country' | 'notes'>
  value: string
  editingField: EditingField
  draft: string
  onEdit: (f: EditingField) => void
  onDraftChange: (v: string) => void
  onConfirm: () => void
  onCancel: () => void
  isCountry?: boolean
}

function FieldRow({ label, field, value, editingField, draft, onEdit, onDraftChange, onConfirm, onCancel, isCountry }: FieldRowProps) {
  const isEditing = editingField === field

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && field !== 'notes') onConfirm()
    if (e.key === 'Escape') onCancel()
  }

  return (
    <div className={styles.fieldRow}>
      <div className={styles.fieldLabel}>{label}</div>
      <div className={styles.fieldBody}>
        {isEditing ? (
          <div className={styles.editRow}>
            {isCountry ? (
              <div className={styles.countryEditWrap}>
                <CountrySelect value={draft} onChange={onDraftChange} />
              </div>
            ) : field === 'notes' ? (
              <textarea
                className={styles.fieldTextarea}
                value={draft}
                onChange={e => onDraftChange(e.target.value)}
                onKeyDown={handleKeyDown}
                autoFocus
                rows={3}
              />
            ) : (
              <input
                className={styles.fieldInput}
                value={draft}
                onChange={e => onDraftChange(e.target.value)}
                onKeyDown={handleKeyDown}
                autoFocus
                type={field === 'email' ? 'email' : 'text'}
              />
            )}
            <div className={styles.editActions}>
              <button className={styles.confirmBtn} onClick={onConfirm} title="Save">✓</button>
              <button className={styles.cancelEditBtn} onClick={onCancel} title="Cancel">✕</button>
            </div>
          </div>
        ) : (
          <div className={styles.viewRow}>
            <span className={value ? styles.fieldValue : styles.fieldEmpty}>
              {value || '—'}
            </span>
            <button
              className={styles.editBtn}
              onClick={() => onEdit(field)}
              title={`Edit ${label}`}
            >
              ✏
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default function ContactDetail({ contact, onSave, onDelete, onClose }: Props) {
  const [editingField, setEditingField] = useState<EditingField>(null)
  const [draft, setDraft] = useState('')

  // Cancel any in-progress edit if the user selects a different contact
  useEffect(() => {
    setEditingField(null)
    setDraft('')
  }, [contact.id])

  const startEdit = (field: EditingField) => {
    if (!field) return
    setEditingField(field)
    setDraft(contact[field] ?? '')
  }

  const confirm = () => {
    if (!editingField) return
    onSave({ ...contact, [editingField]: draft })
    setEditingField(null)
  }

  const cancel = () => {
    setEditingField(null)
    setDraft('')
  }

  const fieldProps = (field: keyof Pick<Contact, 'name' | 'mobile' | 'email' | 'company' | 'country' | 'notes'>) => ({
    field,
    value: contact[field] ?? '',
    editingField,
    draft,
    onEdit: startEdit,
    onDraftChange: setDraft,
    onConfirm: confirm,
    onCancel: cancel,
  })

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <span className={styles.close} onClick={onClose}>✕</span>
      </div>

      <div className={styles.hero}>
        <div className={styles.avatar}>{contact.name[0]?.toUpperCase()}</div>
        <h2 className={styles.name}>{contact.name}</h2>
        {contact.company && <div className={styles.company}>{contact.company}</div>}
        {contact.country && <div className={styles.country}>{contact.country}</div>}
      </div>

      <div className={styles.fields}>
        <FieldRow label="Name" {...fieldProps('name')} />
        <FieldRow label="Mobile" {...fieldProps('mobile')} />
        <FieldRow label="Email" {...fieldProps('email')} />
        <FieldRow label="Company" {...fieldProps('company')} />
        <FieldRow label="Country" {...fieldProps('country')} isCountry />
        <FieldRow label="Notes" {...fieldProps('notes')} />
      </div>

      <div className={styles.footer}>
        <button className={styles.deleteBtn} onClick={onDelete}>Delete Contact</button>
      </div>
    </div>
  )
}
