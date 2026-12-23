import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Badge, Menu, MenuItem } from '@mui/material'
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined'
import SearchIcon from '@mui/icons-material/Search'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../authContext'
import { useExit } from '../../hooks/useExit'
import { useNotifications } from '../../notifications/notificationContext'
import UserAvatar from '../UserAvatar/UserAvatar'
import NotificationsPanel from '../NotificationsPanel/NotificationsPanel'
import CommandSearch from '../CommandSearch/CommandSearch'
import styles from './Navbar.module.css'

/** Пошук, сповіщення й меню профілю. Однакові в навбарі та на сторінці світу. */
export default function NavTools({ overCover = false }) {
  const [anchorEl, setAnchorEl] = useState(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [cmdOpen, setCmdOpen] = useState(false)
  const panel = useExit(panelOpen)
  const { user, logout } = useAuth()
  const { unreadCount } = useNotifications()
  const navigate = useNavigate()

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault()
        setCmdOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const goFromMenu = (path) => {
    setAnchorEl(null)
    navigate(path)
  }

  return (
    <>
      <div className={`${styles.tools} ${overCover ? styles.overCover : ''}`}>
        <button
          type="button"
          className={styles.tool}
          onClick={() => setCmdOpen(true)}
          aria-label="Пошук"
          title="Пошук (Ctrl+K)"
        >
          <SearchIcon />
        </button>
        <button
          type="button"
          className={styles.tool}
          onClick={() => setPanelOpen(true)}
          aria-label={unreadCount ? `Сповіщення, нових: ${unreadCount}` : 'Сповіщення'}
          aria-haspopup="dialog"
          title="Сповіщення"
        >
          <Badge badgeContent={unreadCount} color="error" max={9}>
            <NotificationsOutlinedIcon />
          </Badge>
        </button>
        <button
          type="button"
          className={styles.tool}
          onClick={(e) => setAnchorEl(e.currentTarget)}
          aria-label={`Меню профілю ${user?.username || ''}`}
          aria-haspopup="menu"
          aria-expanded={Boolean(anchorEl)}
        >
          <UserAvatar user={user} size="xs" className={styles.avatar} />
        </button>
      </div>

      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { className: styles.menu } }}
      >
        <MenuItem onClick={() => goFromMenu('/app/profile')}>Мій профіль</MenuItem>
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

      {createPortal(
        <>
          {panel.mounted && (
            <NotificationsPanel closing={panel.closing} onClose={() => setPanelOpen(false)} />
          )}
          <CommandSearch open={cmdOpen} onClose={() => setCmdOpen(false)} />
        </>,
        document.body,
      )}
    </>
  )
}
