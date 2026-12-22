import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Search as SearchIcon,
  StickyNote2Outlined as StickyNote2OutlinedIcon,
} from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import { useExpandableCard } from '../shared/expandableCardContext'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useLocations } from '../shared/locationData'
import styles from './NotesSection.module.css'
import { empty, parseTags, cleanTitle } from './noteMeta'
import NoteItemCard from './NoteItemCard'
import NewNoteCard from './NewNoteCard'

export default function NotesSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const [editingId, setEditingId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(empty)
  const [activeTag, setActiveTag] = useState(null)
  const [search, setSearch] = useState('')
  const section = useExpandableCard()
  const canEdit = userRole && userRole !== 'viewer'

  const { data: notes = [] } = useQuery({
    queryKey: queryKeys.notes(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/notes/`).then((r) => r.data),
  })
  const { data: locations = [] } = useLocations(worldId)

  const undo = useUndo()
  const { notify } = useFeedback()
  const mutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id
        ? api.patch(`/worlds/${worldId}/notes/${id}/`, payload)
        : api.post(`/worlds/${worldId}/notes/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.notes(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: (err) => {
      const data = err?.response?.data
      notify(data?.title?.[0] || data?.detail || 'Не вдалося зберегти нотатку')
    },
  })
  const deleteNote = (n) =>
    undo.deleteItem({
      id: n.id,
      url: `/worlds/${worldId}/notes/${n.id}/`,
      queryKeys: [queryKeys.notes(worldId), queryKeys.world(worldId)],
      message: `Нотатку «${n.title}» видалено`,
      nouns: ['нотатку', 'нотатки', 'нотаток'],
    })

  const pinMutation = useMutation({
    mutationFn: ({ id, is_pinned }) => api.patch(`/worlds/${worldId}/notes/${id}/`, { is_pinned }),
    onMutate: async ({ id, is_pinned }) => {
      const key = queryKeys.notes(worldId)
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData(key)
      qc.setQueryData(key, (old) => (old ?? []).map((x) => (x.id === id ? { ...x, is_pinned } : x)))
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(queryKeys.notes(worldId), ctx.prev)
      notify('Не вдалося закріпити нотатку')
    },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.notes(worldId) }),
  })
  const togglePin = (n) => pinMutation.mutate({ id: n.id, is_pinned: !n.is_pinned })

  const promoteMutation = useMutation({
    mutationFn: (n) =>
      api.post(`/worlds/${worldId}/notes/${n.id}/promote-to-wiki/`, { delete_note: false }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: queryKeys.wiki(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.wikiGraph(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
      notify(`Створено сторінку Вікі «${res.data?.title || ''}»`)
    },
    onError: () => notify('Не вдалося створити сторінку Вікі'),
  })

  const openNew = () => {
    setEditingId(null)
    setForm(empty)
    setCreating(true)
  }
  const openEdit = (n) => {
    setCreating(false)
    setEditingId(n.id)
    setForm({
      title: n.title,
      content: n.content || '',
      tags: n.tags || '',
      color: n.color || '',
    })
  }
  // Скидання при закритті модалки будь-яким способом
  // (фон, Escape): незбережені зміни відкидаються.
  const discardEdit = () => setEditingId(null)
  const discardCreate = () => {
    setCreating(false)
    setForm(empty)
  }
  // Збереження редагування лишає модалку відкритою — повертаємось до перегляду.
  const saveEdit = () => {
    const title = cleanTitle(form.title)
    if (!title || mutation.isPending) return
    mutation.mutate(
      { id: editingId, payload: { ...form, title } },
      { onSuccess: () => setEditingId(null) },
    )
  }
  // Створення закриває модалку — нова нотатка лишається у списку.
  const saveCreate = (close) => {
    const title = cleanTitle(form.title)
    if (!title || mutation.isPending) return
    mutation.mutate({ id: null, payload: { ...form, title } }, { onSuccess: () => close() })
  }

  const [quickTitle, setQuickTitle] = useState('')
  const submitQuickNote = (e) => {
    e.preventDefault()
    const title = cleanTitle(quickTitle)
    if (!title || mutation.isPending) return
    mutation.mutate(
      { id: null, payload: { title, content: '', tags: activeTag || '', color: '' } },
      { onSuccess: () => setQuickTitle('') },
    )
  }

  const allTags = [...new Set(notes.flatMap((n) => parseTags(n.tags)))]
  const filteredNotes = notes
    .filter((n) => {
      if (activeTag && !parseTags(n.tags).includes(activeTag)) return false
      const q = search.trim().toLowerCase()
      if (section.modal && q) {
        return `${n.title || ''} ${n.content || ''} ${n.tags || ''}`.toLowerCase().includes(q)
      }
      return true
    })
    .sort((a, b) => (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0))

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<StickyNote2OutlinedIcon fontSize="small" />}
          title="Нотатки"
          count={notes.length}
        />
        <div className={sharedStyles.sectionActions}>
          {canEdit && <SectionAddButton label="Нова нотатка" onClick={openNew} />}
          <SectionExpandButton />
        </div>
      </div>

      {canEdit && (
        <form className={sharedStyles.quickAddForm} onSubmit={submitQuickNote}>
          <input
            type="text"
            className={sharedStyles.quickAddInput}
            placeholder="Швидка нотатка…"
            aria-label="Швидка нотатка"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            disabled={mutation.isPending}
          />
          {quickTitle.trim() && (
            <button
              type="submit"
              className={sharedStyles.quickAddSubmit}
              disabled={mutation.isPending}
            >
              Додати
            </button>
          )}
        </form>
      )}

      {allTags.length > 0 && (
        <div
          className={styles.tagFilter}
          style={
            !section.modal
              ? { flexWrap: 'nowrap', overflowX: 'auto', scrollbarWidth: 'none' }
              : undefined
          }
        >
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              aria-pressed={activeTag === tag}
              className={`${styles.tagFilterBtn} ${activeTag === tag ? styles.tagFilterActive : ''}`}
              onClick={() => setActiveTag(activeTag === tag ? null : tag)}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {section.modal && (
        <div className={sharedStyles.searchWrap}>
          <SearchIcon className={sharedStyles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            className={sharedStyles.wideSearch}
            placeholder="Знайти нотатку…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Пошук нотатки"
          />
        </div>
      )}

      <div
        className={`${sharedStyles.body} ${styles.noteList} ${section.modal ? styles.noteListFull : ''} ${
          section.full ? styles.noteListWide : ''
        }`}
      >
        {canEdit && creating && (
          <NewNoteCard
            worldId={worldId}
            accent={accent}
            form={form}
            setForm={setForm}
            saving={mutation.isPending}
            onSave={saveCreate}
            onDiscard={discardCreate}
          />
        )}
        {filteredNotes.map((n) => (
          <NoteItemCard
            key={n.id}
            note={n}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            isEditing={editingId === n.id}
            form={form}
            setForm={setForm}
            saving={mutation.isPending}
            onEdit={openEdit}
            onSave={saveEdit}
            onCancelEdit={discardEdit}
            onDelete={deleteNote}
            onTogglePin={togglePin}
            onPromoteToWiki={(noteObj) => promoteMutation.mutate(noteObj)}
            promoting={promoteMutation.isPending}
            onDiscardEdit={discardEdit}
          />
        ))}
        {filteredNotes.length === 0 && !creating && (
          <p className={sharedStyles.emptyMsg}>
            {notes.length === 0 ? 'Нотаток ще немає. Додай першу.' : 'Нічого не знайдено.'}
          </p>
        )}
      </div>
    </div>
  )
}
