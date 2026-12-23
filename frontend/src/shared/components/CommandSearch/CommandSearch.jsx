import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useMatch, useNavigate } from 'react-router-dom'
import SearchIcon from '@mui/icons-material/Search'
import CloseIcon from '@mui/icons-material/Close'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import api from '../../../api'
import { queryKeys } from '../../api/queryKeys'
import Book from '@mui/icons-material/MenuBookOutlined'
import CheckCircle from '@mui/icons-material/CheckCircleOutline'
import Clock from '@mui/icons-material/HistoryOutlined'
import Folder from '@mui/icons-material/FolderOutlined'
import Globe from '@mui/icons-material/PublicOutlined'
import Group from '@mui/icons-material/GroupOutlined'
import Note from '@mui/icons-material/StickyNote2Outlined'
import Person from '@mui/icons-material/PersonOutlined'
import Place from '@mui/icons-material/PlaceOutlined'
import Add from '@mui/icons-material/Add'
import Star from '@mui/icons-material/Star'
import { getWorldTheme } from '../../../features/world/themes'
import UserAvatar from '../UserAvatar/UserAvatar'
import styles from './CommandSearch.module.css'

const WORLD_SECTIONS = [
  { id: 'locations', label: 'Локації', icon: Place },
  { id: 'todos', label: 'Задачі', icon: CheckCircle },
  { id: 'history', label: 'Історія світу', icon: Clock },
  { id: 'notes', label: 'Нотатки', icon: Note },
  { id: 'players', label: 'Персонажі', icon: Group },
  { id: 'projects', label: 'Проєкти та ідеї', icon: Folder },
  { id: 'wiki', label: 'Вікі', icon: Book },
]

const QUICK_ROUTES = [
  {
    id: 'new-world',
    label: 'Новий світ',
    hint: 'Створити світ',
    path: '/app?new=1',
    icon: Add,
  },
  { id: 'worlds', label: 'Світи', hint: 'Твої та спільні світи', path: '/app', icon: Globe },
  {
    id: 'public',
    label: 'Публічні світи',
    hint: 'Світи інших гравців',
    path: '/app/search',
    icon: Star,
  },
  {
    id: 'friends',
    label: 'Друзі',
    hint: 'Список друзів і запити',
    path: '/app/friends',
    icon: Group,
  },
  {
    id: 'profile',
    label: 'Мій профіль',
    hint: 'Аватар, опис та акаунт',
    path: '/app/profile',
    icon: Person,
  },
]

export default function CommandSearch({ open, onClose }) {
  const navigate = useNavigate()
  const openWorldId = useMatch('/app/worlds/:worldId')?.params.worldId
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef(null)

  const { data: worlds = [] } = useQuery({
    queryKey: queryKeys.worlds(),
    queryFn: () => api.get('/worlds/').then((r) => r.data),
    enabled: open,
    staleTime: 60000,
  })

  const { data: friends = [] } = useQuery({
    queryKey: queryKeys.friends(),
    queryFn: () => api.get('/friends/').then((r) => r.data),
    enabled: open,
    staleTime: 60000,
  })

  useEffect(() => {
    if (open) {
      setQuery('')
      setActiveIndex(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  const trimmed = query.trim().toLowerCase()

  const items = useMemo(() => {
    const list = []

    if (openWorldId) {
      for (const s of WORLD_SECTIONS) {
        if (trimmed && !s.label.toLowerCase().includes(trimmed)) continue
        list.push({
          key: `section-${s.id}`,
          group: 'У цьому світі',
          title: s.label,
          icon: s.icon,
          onSelect: () => navigate(`/app/worlds/${openWorldId}?section=${s.id}`, { replace: true }),
        })
      }
    }

    const matchedWorlds = worlds
      .filter((w) => String(w.id) !== openWorldId)
      .filter((w) => !trimmed || w.name?.toLowerCase().includes(trimmed))
      .slice(0, 5)
    for (const w of matchedWorlds) {
      const theme = getWorldTheme(w.theme)
      list.push({
        key: `world-${w.id}`,
        group: 'Світи',
        title: w.name,
        subtitle: w.is_public ? 'Публічний світ' : 'Приватний світ',
        dotColor: theme.cover,
        onSelect: () => navigate(`/app/worlds/${w.id}`),
      })
    }

    const matchedFriends = friends
      .filter((f) => f.status === 'accepted' && f.other_user)
      .map((f) => f.other_user)
      .filter(
        (f) =>
          !trimmed ||
          f.username?.toLowerCase().includes(trimmed) ||
          f.display_name?.toLowerCase().includes(trimmed),
      )
      .slice(0, 4)
    for (const f of matchedFriends) {
      list.push({
        key: `friend-${f.id || f.username}`,
        group: 'Друзі',
        title: f.display_name || f.username,
        subtitle: `@${f.username}`,
        avatar: { username: f.username, avatarUrl: f.avatar_url },
        onSelect: () => navigate(`/app/profile/${f.username}`),
      })
    }

    const matchedRoutes = QUICK_ROUTES.filter(
      (r) =>
        !trimmed ||
        r.label.toLowerCase().includes(trimmed) ||
        r.hint.toLowerCase().includes(trimmed),
    )
    for (const r of matchedRoutes) {
      list.push({
        key: `route-${r.id}`,
        group: 'Навігація',
        title: r.label,
        subtitle: r.hint,
        icon: r.icon,
        onSelect: () => navigate(r.path),
      })
    }

    if (trimmed) {
      list.push({
        key: 'global-search',
        group: 'Глобальний пошук',
        title: `Шукати «${query.trim()}» по всій платформі`,
        subtitle: 'Публічні світи та гравці',
        icon: Globe,
        onSelect: () => navigate(`/app/search?q=${encodeURIComponent(query.trim())}`),
      })
    }

    return list
  }, [worlds, friends, trimmed, query, navigate, openWorldId])

  useEffect(() => {
    setActiveIndex(0)
  }, [trimmed])

  if (!open) return null

  const runItem = (item) => {
    if (!item) return
    onClose()
    item.onSelect()
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => (items.length ? (i + 1) % items.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => (items.length ? (i - 1 + items.length) % items.length : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (items[activeIndex]) {
        runItem(items[activeIndex])
      } else if (query.trim()) {
        onClose()
        navigate(`/app/search?q=${encodeURIComponent(query.trim())}`)
      }
    }
  }

  let lastGroup = null

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Швидкий пошук"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className={styles.inputRow}>
          <SearchIcon className={styles.searchIcon} />
          <input
            ref={inputRef}
            type="text"
            className={styles.input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Перейти до світу, друга або шукати по WorldLog…"
            aria-label="Швидкий пошук"
          />
          {query && (
            <button
              type="button"
              className={styles.clearBtn}
              onClick={() => setQuery('')}
              aria-label="Очистити"
            >
              <CloseIcon fontSize="small" />
            </button>
          )}
          <kbd className={styles.escHint}>ESC</kbd>
        </div>

        <div className={styles.results}>
          {items.length === 0 ? (
            <p className={styles.empty}>Нічого не знайдено</p>
          ) : (
            items.map((item, idx) => {
              const showGroup = item.group !== lastGroup
              lastGroup = item.group
              const IconComp = item.icon
              return (
                <div key={item.key}>
                  {showGroup && <div className={styles.groupLabel}>{item.group}</div>}
                  <button
                    type="button"
                    className={`${styles.item} ${idx === activeIndex ? styles.itemActive : ''}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => runItem(item)}
                  >
                    {item.dotColor && (
                      <span
                        className={styles.worldDot}
                        style={{ background: item.dotColor }}
                        aria-hidden="true"
                      />
                    )}
                    {item.avatar && (
                      <UserAvatar
                        username={item.avatar.username}
                        avatarUrl={item.avatar.avatarUrl}
                        size="xs"
                      />
                    )}
                    {IconComp && (
                      <span className={styles.itemIcon} aria-hidden="true">
                        <IconComp size={15} />
                      </span>
                    )}
                    <span className={styles.itemText}>
                      <span className={styles.itemTitle}>{item.title}</span>
                      {item.subtitle && <span className={styles.itemSub}>{item.subtitle}</span>}
                    </span>
                    <ArrowForwardIcon className={styles.itemArrow} fontSize="small" />
                  </button>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
