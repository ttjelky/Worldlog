import { useState, useEffect, useRef } from 'react'
import { Button, Menu, MenuItem, Badge } from '@mui/material'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import NotificationsIcon from '@mui/icons-material/Notifications'
import SearchIcon from '@mui/icons-material/Search'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../../authContext'
import { useNotifications } from '../../notifications/notificationContext'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import UserAvatar from '../UserAvatar/UserAvatar'
import NotificationsPanel from '../NotificationsPanel/NotificationsPanel'
import styles from './Navbar.module.css'

const NAV_ITEMS = [
  { id: 'home', label: 'Головна' },
  { id: 'worlds', label: 'Мої світи' },
  { id: 'friends', label: 'Друзі' },
]

function NavLinkButton({ item, activePage, onNavigate }) {
  return (
    <Button
      role="tab"
      aria-selected={activePage === item.id}
      className={`${styles.navLink} ${activePage === item.id ? styles.navLinkActive : ''}`}
      onClick={() => onNavigate(item.id)}
    >
      {item.label}
    </Button>
  )
}

export default function Navbar({ activePage, onNavigate, logoSrc = '/worldlog-logo-purple.png' }) {
  const [anchorEl, setAnchorEl] = useState(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const { user, logout } = useAuth()
  const { unreadCount } = useNotifications()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()

  // Пошук у навбарі: іконка розгортається в інпут, запит живе в ?q=
  const onSearchPage = location.pathname === '/app/search'
  const [searchOpen, setSearchOpen] = useState(activePage === 'search')
  const [value, setValue] = useState(params.get('q') || '')
  const inputRef = useRef(null)

  useEffect(() => {
    if (activePage === 'search') setSearchOpen(true)
  }, [activePage])

  useEffect(() => {
    setValue(params.get('q') || '')
  }, [params])

  const commitSearch = (v) => {
    const t = v.trim()
    if (location.pathname !== '/app/search') {
      if (t) navigate(`/app/search?q=${encodeURIComponent(t)}`)
    } else if ((params.get('q') || '') !== t) {
      setParams(t ? { q: t } : {}, { replace: true })
    }
  }

  const debouncedValue = useDebouncedValue(value, 300)

  useEffect(() => {
    if (!searchOpen) return
    commitSearch(debouncedValue)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedValue, searchOpen])

  const openSearch = () => {
    if (onSearchPage) {
      inputRef.current?.focus()
      return
    }
    setSearchOpen(true)
    navigate('/app/search')
  }

  const handleNav = (id) => {
    if (id === 'home') {
      if (location.pathname === '/app' && onNavigate) onNavigate('home')
      else navigate('/app')
    } else if (id === 'worlds') navigate('/app/worlds')
    else if (id === 'friends') navigate('/app/friends')
    else if (id === 'search') navigate('/app/search')
    else onNavigate?.(id)
  }

  return (
    <nav className={`${styles.navbar} ${searchOpen ? styles.searching : ''}`}>
      <div className={styles.navGroup}>
        <button
          type="button"
          className={styles.logoBtn}
          aria-label="WorldLog — на головну"
          onClick={() => (onNavigate ? onNavigate('home') : navigate('/app'))}
        >
          <img src={logoSrc} alt="" className={styles.logoImg} />
        </button>

        <div className={styles.navLinks} role="tablist" aria-label="Розділи">
          {NAV_ITEMS.map((item) => (
            <NavLinkButton
              key={item.id}
              item={item}
              activePage={activePage}
              onNavigate={handleNav}
            />
          ))}
          <div className={`${styles.searchWrap} ${searchOpen ? styles.open : ''}`}>
            <button
              type="button"
              aria-label="Пошук"
              className={styles.magBtn}
              onClick={() => {
                if (searchOpen) inputRef.current?.focus()
                else openSearch()
              }}
            >
              <SearchIcon />
            </button>
            <input
              ref={inputRef}
              autoFocus={searchOpen}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setValue('')
                  commitSearch('')
                }
              }}
              onBlur={() => {
                if (!value && location.pathname !== '/app/search') setSearchOpen(false)
              }}
              placeholder="Пошук…"
              aria-label="Пошук"
              tabIndex={searchOpen ? 0 : -1}
              className={styles.searchField}
            />
          </div>
        </div>
      </div>

      <div className={styles.navRight}>
        <Button
          className={styles.notificationsBtn}
          onClick={() => setPanelOpen(true)}
          aria-label="Сповіщення"
          aria-haspopup="dialog"
        >
          <Badge badgeContent={unreadCount} color="error" max={9}>
            <NotificationsIcon />
          </Badge>
        </Button>
        <Button
          className={styles.profileButton}
          onClick={(e) => setAnchorEl(e.currentTarget)}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchorEl)}
        >
          <UserAvatar user={user} size="xs" className={styles.navAvatar} />
          <span className={styles.profileName}>{user?.username}</span>
          <span className={styles.chevron}>
            <KeyboardArrowDownIcon fontSize="small" />
          </span>
        </Button>
        <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
          <MenuItem
            onClick={() => {
              setAnchorEl(null)
              navigate('/app/profile')
            }}
          >
            Профіль
          </MenuItem>
          <MenuItem
            onClick={() => {
              setAnchorEl(null)
              navigate('/app/profile#account')
            }}
          >
            Налаштування
          </MenuItem>
          <MenuItem
            onClick={async () => {
              setAnchorEl(null)
              await logout()
              navigate('/')
            }}
          >
            Вийти
          </MenuItem>
        </Menu>
      </div>
      {panelOpen && <NotificationsPanel onClose={() => setPanelOpen(false)} />}
    </nav>
  )
}
