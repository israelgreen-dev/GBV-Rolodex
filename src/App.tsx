import { useState } from 'react'
import { HashRouter, Routes, Route, NavLink } from 'react-router-dom'
import ContactsPage from './pages/ContactsPage'
import ImportPage from './pages/ImportPage'
import LoginPage from './pages/LoginPage'
import { isLoggedIn, logout } from './auth'
import styles from './App.module.css'

function Sidebar() {
  const handleLogout = () => {
    logout()
    window.location.reload()
  }

  return (
    <aside className={styles.sidebar}>
      <div className={styles.logo}>
        <img
          src="logo.png"
          alt="GBV"
          className={styles.logoImg}
          onError={e => { e.currentTarget.style.display = 'none' }}
        />
        <div>
          <div className={styles.logoTitle}>GBV Rolodex</div>
          <div className={styles.logoSub}>Contact Manager</div>
        </div>
      </div>
      <nav className={styles.nav}>
        <NavLink to="/" end className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}>
          <span>👥</span> Contacts
        </NavLink>
        <NavLink to="/import" className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}>
          <span>📥</span> Import
        </NavLink>
      </nav>
      <div className={styles.sidebarFooter}>
        <span>GBV · v1.0</span>
        <button className={styles.logoutBtn} onClick={handleLogout}>Sign Out</button>
      </div>
    </aside>
  )
}

export default function App() {
  const [loggedIn, setLoggedIn] = useState(isLoggedIn())

  if (!loggedIn) {
    return <LoginPage onLogin={() => setLoggedIn(true)} />
  }

  return (
    <HashRouter>
      <div className={styles.layout}>
        <Sidebar />
        <main className={styles.main}>
          <Routes>
            <Route path="/" element={<ContactsPage />} />
            <Route path="/import" element={<ImportPage />} />
          </Routes>
        </main>
      </div>
    </HashRouter>
  )
}
