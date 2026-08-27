/**
 * auth.ts — Local session & credential management.
 *
 * Credentials are stored as SHA-256 hashes in localStorage so the raw
 * password is never persisted on disk.  The session token lives only in
 * sessionStorage and is cleared when the Electron window is closed.
 *
 * Default credentials (first run): admin / gbv2024
 * These should be changed by the user on first login.
 */

const CRED_KEY    = 'gbv_rolodex_credentials'
const SESSION_KEY = 'gbv_session'

// Default credentials as SHA-256 hashes (precomputed for offline use)
// admin     → SHA-256 of "admin"
// gbv2024   → SHA-256 of "gbv2024"
const DEFAULT_USER_HASH = '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918'
const DEFAULT_PASS_HASH = 'd95f675153d210197c74cff15f360081c1ad8d44f7cc55654d0d44a8528d10c6'

/** Compute SHA-256 hex of a string. Uses the Web Crypto API (available in Electron renderer). */
async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Validate username + password against stored (or default) hashed credentials.
 * Returns true if they match.
 */
export async function checkCredentials(user: string, pass: string): Promise<boolean> {
  const [userHash, passHash] = await Promise.all([sha256(user), sha256(pass)])
  const stored = localStorage.getItem(CRED_KEY)
  if (stored) {
    try {
      const { usernameHash, passwordHash } = JSON.parse(stored)
      return userHash === usernameHash && passHash === passwordHash
    } catch { /* fall through to defaults */ }
  }
  return userHash === DEFAULT_USER_HASH && passHash === DEFAULT_PASS_HASH
}

/** Return true when the current session is authenticated. */
export function isLoggedIn(): boolean {
  return sessionStorage.getItem(SESSION_KEY) === '1'
}

/** Mark the session as authenticated. */
export function login() {
  sessionStorage.setItem(SESSION_KEY, '1')
}

/** Clear the session — user must re-authenticate. */
export function logout() {
  sessionStorage.removeItem(SESSION_KEY)
}
