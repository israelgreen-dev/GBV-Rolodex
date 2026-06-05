export interface Contact {
  id: number
  name: string
  mobile: string
  email: string
  company: string
  country: string
  notes: string
  created_at: string
  updated_at: string
}

export type ContactDraft = Omit<Contact, 'id' | 'created_at' | 'updated_at'>

export interface ImportedRow extends ContactDraft {
  _selected: boolean
  _rowIndex: number
}
