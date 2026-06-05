import type { Contact, ContactDraft } from './types'

declare global {
  interface Window {
    api: {
      contacts: {
        getAll: () => Promise<Contact[]>
        create: (c: ContactDraft) => Promise<Contact>
        update: (c: Contact) => Promise<Contact>
        delete: (id: number) => Promise<{ success: boolean }>
        bulkInsert: (rows: ContactDraft[]) => Promise<{ inserted: number }>
      }
      dialog: {
        openFile: () => Promise<{ path: string; data: string; ext: string } | null>
      }
    }
  }
}

export const api = {
  getAll: () => window.api.contacts.getAll(),
  create: (c: ContactDraft) => window.api.contacts.create(c),
  update: (c: Contact) => window.api.contacts.update(c),
  delete: (id: number) => window.api.contacts.delete(id),
  bulkInsert: (rows: ContactDraft[]) => window.api.contacts.bulkInsert(rows),
  openFile: () => window.api.dialog.openFile(),
}
