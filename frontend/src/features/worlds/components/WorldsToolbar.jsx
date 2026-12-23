import { useState } from 'react'
import { Menu, MenuItem } from '@mui/material'
import SearchIcon from '@mui/icons-material/Search'
import SwapVertIcon from '@mui/icons-material/SwapVertOutlined'
import { SearchField, controls } from '../../../shared/ui'
import { SORT_OPTIONS } from '../worldsList'
import styles from './WorldsToolbar.module.css'

/** Тихі дії біля заголовка: пошук розкривається з іконки, порядок обирається в меню. */
export default function WorldsToolbar({ search, onSearch, sort, onSort }) {
  const [searchOpen, setSearchOpen] = useState(false)
  const [anchorEl, setAnchorEl] = useState(null)
  const current = SORT_OPTIONS.find((o) => o.value === sort)

  return (
    <>
      {searchOpen || search ? (
        <SearchField
          autoFocus
          value={search}
          onChange={onSearch}
          onBlur={() => setSearchOpen(false)}
          placeholder="Назва, опис або сід"
          label="Пошук серед моїх світів"
        />
      ) : (
        <button
          type="button"
          className={controls.icon}
          onClick={() => setSearchOpen(true)}
          aria-label="Шукати серед моїх світів"
          title="Шукати"
        >
          <SearchIcon />
        </button>
      )}
      <button
        type="button"
        className={controls.quiet}
        onClick={(e) => setAnchorEl(e.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchorEl)}
        aria-label={`Порядок світів: ${current.label}`}
      >
        <SwapVertIcon />
        <span className={styles.sortLabel}>{current.label}</span>
      </button>
      <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
        {SORT_OPTIONS.map((o) => (
          <MenuItem
            key={o.value}
            selected={o.value === sort}
            onClick={() => {
              onSort(o.value)
              setAnchorEl(null)
            }}
          >
            {o.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
