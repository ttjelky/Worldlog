import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
} from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Add as AddIcon, ContentCopy as ContentCopyIcon, OpenInNew as OpenInNewIcon, PushPin as PushPinIcon, PushPinOutlined as PushPinOutlinedIcon, Search as SearchIcon, BookmarkBorder as BookmarkBorderIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useExpandableCard } from '../shared/ExpandableCard'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import RelationshipButton from '../shared/RelationshipButton'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import styles from './BookmarksSection.module.css'

const empty = { title: '', url: '', description: '', tags: '' }

const parseTags = (tags) =>
  tags
    ? tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : []

function normalizeUrl(url) {
  const t = (url || '').trim()
  if (!t) return t
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(t)) return t
  return `https://${t}`
}

function domainOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

function Favicon({ domain }) {
  const [stage, setStage] = useState(0)
  if (!domain || stage > 1) {
    return <OpenInNewIcon fontSize="small" />
  }
  const src =
    stage === 0
      ? `https://${domain}/favicon.ico`
      : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
  return (
    <img
      src={src}
      alt=""
      width={16}
      height={16}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setStage((s) => s + 1)}
    />
  )
}

export default function BookmarksSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const section = useExpandableCard()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(empty)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const canEdit = userRole && userRole !== 'viewer'

  const { data: bookmarks = [] } = useQuery({
    queryKey: queryKeys.bookmarks(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/bookmarks/`).then((r) => r.data),
  })
  const visibleBookmarks = bookmarks
    .filter((b) => {
      if (section.modal && search.trim()) {
        const q = search.trim().toLowerCase()
        return `${b.title || ''} ${b.url || ''} ${b.tags || ''}`.toLowerCase().includes(q)
      }
      return true
    })
    .sort((a, b) => {
      if (!!a.is_pinned !== !!b.is_pinned) return a.is_pinned ? -1 : 1
      if (sort === 'domain') {
        const da = domainOf(a.url)
        const db = domainOf(b.url)
        if (!da && !db) return 0
        if (!da) return 1
        if (!db) return -1
        return da.localeCompare(db)
      }
      return (b.id || 0) - (a.id || 0)
    })

  const undo = useUndo()
  const { notify } = useFeedback()
  const mutation = useMutation({
    mutationFn: (payload) =>
      editing
        ? api.patch(`/worlds/${worldId}/bookmarks/${editing.id}/`, payload)
        : api.post(`/worlds/${worldId}/bookmarks/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.bookmarks(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: (e) => {
      const data = e.response?.data
      const msg =
        data?.url?.[0] || data?.title?.[0] || data?.detail || 'Не вдалося зберегти посилання'
      notify(msg)
    },
  })

  const deleteBookmark = (b) =>
    undo.deleteItem({
      id: b.id,
      url: `/worlds/${worldId}/bookmarks/${b.id}/`,
      queryKeys: [queryKeys.bookmarks(worldId), queryKeys.world(worldId)],
      message: `Посилання «${b.title}» видалено`,
      nouns: ['посилання', 'посилання', 'посилань'],
    })

  const openNew = () => {
    setEditing(null)
    setForm(empty)
    setOpen(true)
  }
  const openEdit = (b) => {
    setEditing(b)
    setForm({
      title: b.title || '',
      url: b.url || '',
      description: b.description || '',
      tags: b.tags || '',
    })
    setOpen(true)
  }
  const submit = (e) => {
    e.preventDefault()
    const payload = {
      title: (form.title || '').trim(),
      url: normalizeUrl(form.url),
      description: form.description || '',
      tags: (form.tags || '').trim(),
    }
    if (!payload.title || !payload.url || mutation.isPending) return
    mutation
      .mutateAsync(payload)
      .then(() => setOpen(false))
      .catch(() => {})
  }

  const togglePin = (b) => {
    const next = !b.is_pinned
    const key = queryKeys.bookmarks(worldId)
    const prev = qc.getQueryData(key)
    qc.setQueryData(key, (old) => (old ?? []).map((x) => (x.id === b.id ? { ...x, is_pinned: next } : x)))
    api
      .patch(`/worlds/${worldId}/bookmarks/${b.id}/`, { is_pinned: next })
      .then(() => qc.invalidateQueries({ queryKey: key }))
      .catch(() => {
        if (prev) qc.setQueryData(key, prev)
        notify('Не вдалося закріпити посилання')
      })
  }

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<BookmarkBorderIcon fontSize="small" />}
          title="Посилання"
          count={bookmarks.length}
        />
        <div className={sharedStyles.sectionActions}>
          {canEdit && <SectionAddButton label="Додати посилання" onClick={openNew} />}
          <SectionExpandButton />
        </div>
      </div>

      {section.modal && (
        <>
          <div className={sharedStyles.searchWrap}>
            <SearchIcon className={sharedStyles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              className={sharedStyles.wideSearch}
              placeholder="Знайти посилання…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Пошук посилання"
            />
          </div>
          <div className={styles.toolbarRow}>
            <div className={styles.sortChips} role="group" aria-label="Сортування посилань">
              {[
                ['newest', 'Спочатку нові'],
                ['domain', 'За доменом'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={sort === value}
                  className={`${styles.sortChip} ${sort === value ? styles.sortChipActive : ''}`}
                  onClick={() => setSort(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      <div
        className={`${sharedStyles.body} ${styles.bookmarkList} ${
          section.modal ? styles.bookmarkListFull : ''
        } ${section.full ? styles.bookmarkListWide : ''}`}
      >
        {visibleBookmarks.map((b) => {
          const domain = domainOf(b.url)
          const openLink = () => window.open(b.url, '_blank', 'noopener')
          const copyLink = async (e) => {
            e.stopPropagation()
            try {
              await navigator.clipboard.writeText(b.url)
              notify('Посилання скопійовано')
            } catch {
              notify('Не вдалося скопіювати')
            }
          }
          return (
            <div
              key={b.id}
              className={styles.bookmarkItem}
              onClick={openLink}
              role="link"
              tabIndex={0}
              title={b.url}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  openLink()
                }
              }}
            >
              <div className={styles.bookmarkIcon}>
                <Favicon domain={domain} />
              </div>
              <div className={styles.bookmarkInfo}>
                <div className={styles.bookmarkTitleRow}>
                  <div className={styles.bookmarkTitle}>
                    {b.is_pinned && <PushPinIcon sx={{ fontSize: 14, mr: 0.5, verticalAlign: 'middle' }} />}
                    {b.title}
                  </div>
                </div>
                <div className={styles.bookmarkUrl}>{domain || b.url}</div>
                {b.description && <div className={styles.bookmarkDesc}>{b.description}</div>}
                {b.tags && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                    {parseTags(b.tags).map((tag) => (
                      <span key={tag} className={styles.domainBadge}>
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className={styles.rowActions}>
                <RelationshipButton
                  worldId={worldId}
                  sourceType="bookmark"
                  sourceId={b.id}
                  name={b.title}
                  accent={accent}
                  canEdit={canEdit}
                />
                <IconButton size="small" aria-label="Копіювати посилання" onClick={copyLink}>
                  <ContentCopyIcon fontSize="small" />
                </IconButton>
                {canEdit && (
                  <>
                    <IconButton
                      size="small"
                      aria-label={b.is_pinned ? 'Відкріпити' : 'Закріпити'}
                      title={b.is_pinned ? 'Відкріпити' : 'Закріпити'}
                      onClick={(e) => {
                        e.stopPropagation()
                        togglePin(b)
                      }}
                    >
                      {b.is_pinned ? <PushPinIcon fontSize="small" /> : <PushPinOutlinedIcon fontSize="small" />}
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label="Редагувати посилання"
                      onClick={(e) => {
                        e.stopPropagation()
                        openEdit(b)
                      }}
                    >
                      <EditOutlinedIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label="Видалити посилання"
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteBookmark(b)
                      }}
                    >
                      <DeleteOutlinedIcon fontSize="small" />
                    </IconButton>
                  </>
                )}
              </div>
            </div>
          )
        })}
        {visibleBookmarks.length === 0 && (
          <p className={sharedStyles.emptyMsg}>
            {bookmarks.length === 0 ? 'Корисних посилань поки немає. Додай перше.' : 'Нічого не знайдено.'}
          </p>
        )}
      </div>

      <Dialog
        open={open}
        onClose={() => !mutation.isPending && setOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } },
        }}
      >
        <form onSubmit={submit}>
          <DialogTitle>{editing ? 'Редагувати посилання' : 'Нове посилання'}</DialogTitle>
          <DialogContent>
            <div className={sharedStyles.formFields}>
              <TextField
                label="Назва"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                required
                autoFocus
              />
              <TextField
                label="URL"
                value={form.url}
                onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                required
                type="text"
                slotProps={{ htmlInput: { inputMode: 'url' } }}
                placeholder="https://example.com"
                helperText="Можна без https:// — додамо автоматично"
              />
              <TextField
                label="Опис"
                value={form.description || ''}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                multiline
                minRows={2}
              />
              <TextField
                label="Теги (через кому)"
                value={form.tags || ''}
                onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
                placeholder="ферми, редстоун, гайд"
              />
            </div>
          </DialogContent>
          <DialogActions className={sharedStyles.dialogActions}>
            <Button
              onClick={() => setOpen(false)}
              className={sharedStyles.dialogBtnCancel}
              disabled={mutation.isPending}
            >
              Скасувати
            </Button>
            <Button
              type="submit"
              className={sharedStyles.dialogBtnSubmit}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Збереження…' : 'Зберегти'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  )
}
