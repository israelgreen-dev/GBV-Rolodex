import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { COUNTRIES } from '../countries'
import styles from './CountrySelect.module.css'

interface Props {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}

export default function CountrySelect({ value, onChange, placeholder = 'Select country…' }: Props) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [dropPos, setDropPos] = useState({ top: 0, left: 0, width: 0 })
  const triggerRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const filtered = COUNTRIES.filter(c => c.toLowerCase().includes(search.toLowerCase()))

  const updatePos = useCallback(() => {
    if (!triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    setDropPos({ top: rect.bottom + 4, left: rect.left, width: rect.width })
  }, [])

  useEffect(() => {
    if (open) {
      updatePos()
      setTimeout(() => searchRef.current?.focus(), 30)
    }
  }, [open, updatePos])

  useEffect(() => {
    if (!open) return
    const handleDown = (e: MouseEvent) => {
      const target = e.target as Node
      const portal = document.getElementById('country-portal')
      if (triggerRef.current?.contains(target) || portal?.contains(target)) return
      setOpen(false)
    }
    const handleScroll = () => { updatePos() }
    document.addEventListener('mousedown', handleDown)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      document.removeEventListener('mousedown', handleDown)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [open, updatePos])

  const select = (country: string) => {
    onChange(country)
    setOpen(false)
    setSearch('')
  }

  const clear = (e: React.MouseEvent) => {
    e.stopPropagation()
    onChange('')
    setSearch('')
  }

  const dropdown = open ? createPortal(
    <div
      id="country-portal"
      className={styles.dropdown}
      style={{ top: dropPos.top, left: dropPos.left, width: dropPos.width }}
    >
      <div className={styles.searchWrap}>
        <input
          ref={searchRef}
          className={styles.searchInput}
          placeholder="Search country…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>
      <div className={styles.list}>
        {filtered.length === 0 && <div className={styles.noResult}>No results</div>}
        {filtered.map(c => (
          <div
            key={c}
            className={`${styles.option} ${c === value ? styles.optionActive : ''}`}
            onMouseDown={e => { e.preventDefault(); select(c) }}
          >
            {c}
          </div>
        ))}
      </div>
    </div>,
    document.body
  ) : null

  return (
    <div className={styles.wrap} ref={triggerRef}>
      <div
        className={`${styles.trigger} ${open ? styles.triggerOpen : ''}`}
        onClick={() => setOpen(o => !o)}
      >
        <span className={value ? styles.selected : styles.placeholder}>{value || placeholder}</span>
        <span className={styles.icons}>
          {value && <span className={styles.clearBtn} onMouseDown={clear}>✕</span>}
          <span className={styles.arrow}>{open ? '▲' : '▼'}</span>
        </span>
      </div>
      {dropdown}
    </div>
  )
}
