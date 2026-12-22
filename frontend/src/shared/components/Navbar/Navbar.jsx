import { useState, useEffect } from 'react'
import { Button, Menu, MenuItem, Badge } from '@mui/material'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import NotificationsIcon from '@mui/icons-material/Notifications'
import SearchIcon from '@mui/icons-material/Search'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../../authContext'
import { useNotifications } from '../../notifications/notificationContext'
import { Globe, Group, Person, Search as PixelSearch, Star } from '../PixelIcon/icons'
import Logo from '../Logo/Logo'
import UserAvatar from '../UserAvatar/UserAvatar'
import NotificationsPanel from '../NotificationsPanel/NotificationsPanel'
import CommandSearch from '../CommandSearch/CommandSearch'
import styles from './Navbar.module.css'

const NAV_ITEMS = [
  { id: 'home', label: 'Головна', icon: Star },
  { id: 'worlds', label: 'Мої світи', icon: Globe },
  { id: 'friends', label: 'Друзі', icon: Group },
]

const MOBILE_ITEMS = [
  { id: 'home', label: 'Головна', icon: Star },
  { id: 'worlds', label: 'Світи', icon: Globe },
  { id: 'search', label: 'Пошук', icon: PixelSearch },
  { id: 'friends', label: 'Друзі', icon: Group },
  { id: 'profile', label: 'Профіль', icon: Person },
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

export default function Navbar({ activePage, onNavigate }) {
  const [anchorEl, setAnchorEl] = useState(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { user, logout } = useAuth()
  const { unreadCount } = useNotifications()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCmdOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const handleNav = (id) => {
    if (id === 'home') {
      if (location.pathname === '/app' && onNavigate) onNavigate('home')
      else navigate('/app')
    } else if (id === 'worlds') navigate('/app/worlds')
    else if (id === 'friends') navigate('/app/friends')
    else if (id === 'search') navigate('/app/search')
    else if (id === 'profile') navigate('/app/profile')
    else onNavigate?.(id)
  }

  return (
    <>
      <nav className={`${styles.navbar} ${scrolled ? styles.scrolled : ''}`}>
        <div className={styles.inner}>
          <div className={styles.navGroup}>
            <Logo
              size="sm"
              className={styles.logo}
              onClick={() => handleNav('home')}
            />

            <div className={styles.navLinks} role="tablist" aria-label="Розділи">
              {NAV_ITEMS.map((item) => (
                <NavLinkButton
                  key={item.id}
                  item={item}
                  activePage={activePage}
                  onNavigate={handleNav}
                />
              ))}
            </div>
          </div>

          <div className={styles.navRight}>
            <button
              type="button"
              className={styles.cmdTrigger}
              onClick={() => setCmdOpen(true)}
              aria-label="Швидкий пошук (Ctrl+K)"
            >
              <SearchIcon fontSize="small" />
              <span className={styles.cmdLabel}>Пошук…</span>
              <kbd className={styles.cmdKbd}>Ctrl K</kbd>
            </button>

            <Button
              className={styles.notificationsBtn}
              onClick={() => setPanelOpen(true)}
              aria-label="Сповіщення"
              aria-haspopup="dialog"
            >
              <Badge badgeContent={unreadCount} color="error" max={9}>
                <NotificationsIcon fontSize="small" />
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

            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={() => setAnchorEl(null)}
              slotProps={{
                paper: { className: styles.profileMenu },
              }}
            >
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
        </div>
      </nav>

      {/* Мобільна нижня pill-навігація */}
      <nav className={styles.mobileBar} aria-label="Мобільна навігація">
        {MOBILE_ITEMS.map((item) => {
          const IconComp = item.icon
          const active = activePage === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`${styles.mobileItem} ${active ? styles.mobileItemActive : ''}`}
              onClick={() => handleNav(item.id)}
              aria-current={active ? 'page' : undefined}
            >
              <IconComp size={16} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {panelOpen && <NotificationsPanel onClose={() => setPanelOpen(false)} />}
      <CommandSearch open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </>
  )
}
