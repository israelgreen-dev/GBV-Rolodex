import { useState } from 'react'
import { checkCredentials, login } from '../auth'
import styles from './LoginPage.module.css'

interface Props { onLogin: () => void }

export default function LoginPage({ onLogin }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading]   = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('Please enter your username and password.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const ok = await checkCredentials(username.trim(), password)
      if (ok) {
        login()
        onLogin()
      } else {
        setError('Incorrect username or password.')
      }
    } catch {
      setError('Authentication error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <img
            src="logo.png"
            alt="GBV Logo"
            className={styles.logoImg}
            onError={e => (e.currentTarget.style.display = 'none')}
          />
        </div>
        <h1 className={styles.title}>GBV Rolodex</h1>
        <p className={styles.sub}>Contact Management System</p>

        <form onSubmit={handleSubmit} className={styles.form}>
          {error && <div className={styles.error} role="alert">{error}</div>}

          <div className={styles.group}>
            <label htmlFor="login-user">Username</label>
            <input
              id="login-user"
              type="text"
              value={username}
              onChange={e => { setUsername(e.target.value); setError('') }}
              placeholder="Enter username"
              autoFocus
              autoComplete="username"
              disabled={loading}
            />
          </div>

          <div className={styles.group}>
            <label htmlFor="login-pass">Password</label>
            <div className={styles.passWrap}>
              <input
                id="login-pass"
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={e => { setPassword(e.target.value); setError('') }}
                placeholder="Enter password"
                autoComplete="current-password"
                disabled={loading}
              />
              <button
                type="button"
                className={styles.eyeBtn}
                onClick={() => setShowPass(s => !s)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                tabIndex={-1}
              >
                {showPass ? '🙈' : '👁'}
              </button>
            </div>
          </div>

          <button type="submit" className={styles.loginBtn} disabled={loading}>
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div className={styles.hint}>Default: <code>admin</code> / <code>gbv2024</code></div>
      </div>
    </div>
  )
}
