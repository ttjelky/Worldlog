import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@mui/material'
import { Add as AddIcon, Search as SearchIcon, LightbulbOutlined as LightbulbOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import { useExpandableCard } from '../shared/ExpandableCard'
import { useLocations } from '../shared/locationData'
import { cleanIdeaTitle, emptyIdea, ideaStatus, statusOrder } from './IdeaDetails'
import { NewIdeaCard } from './IdeaEditor'
import IdeaItemCard from './IdeaRow'
import styles from './IdeasSection.module.css'

export default function IdeasSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const [editingId, setEditingId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(emptyIdea)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState(null)
  const [sortMode, setSortMode] = useState('new')
  const [confirmConvertId, setConfirmConvertId] = useState(null)
  const [convertingId, setConvertingId] = useState(null)
  const section = useExpandableCard()
  const canEdit = userRole && userRole !== 'viewer'
  const confirmTimer = useRef(null)
  useEffect(() => () => clearTimeout(confirmTimer.current), [])

  const voteKey = `voted-ideas-${worldId}`
  const [votedIds, setVotedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(voteKey)) ?? []
    } catch {
      return []
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(voteKey, JSON.stringify(votedIds))
    } catch {
      // ігноруємо помилки localStorage
    }
  }, [voteKey, votedIds])

  const ideasKey = queryKeys.ideas(worldId)

  const { data: ideas = [] } = useQuery({
    queryKey: ideasKey,
    queryFn: () => api.get(`/worlds/${worldId}/ideas/`).then((r) => r.data),
  })
  const { data: locations = [] } = useLocations(worldId)

  const visibleIdeas = ideas
    .filter((t) => {
      if (statusFilter && (t.status || 'open') !== statusFilter) return false
      const q = search.trim().toLowerCase()
      if (section.modal && q) {
        return `${t.title || ''} ${t.content || ''}`.toLowerCase().includes(q)
      }
      return true
    })
    .sort((a, b) =>
      sortMode === 'top'
        ? (b.votes ?? 0) - (a.votes ?? 0) || b.id - a.id
        : a.created_at && b.created_at
          ? new Date(b.created_at) - new Date(a.created_at) || b.id - a.id
          : 0,
    )

  const undo = useUndo()
  const { notify } = useFeedback()

  const mutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id
        ? api.patch(`/worlds/${worldId}/ideas/${id}/`, payload)
        : api.post(`/worlds/${worldId}/ideas/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ideasKey })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: (err) => {
      const data = err?.response?.data
      notify(data?.title?.[0] || data?.detail || 'Не вдалося зберегти ідею')
    },
  })

  const voteMutation = useMutation({
    mutationFn: ({ id, dir }) => api.post(`/worlds/${worldId}/ideas/${id}/${dir}/`),
    onMutate: async ({ id, dir }) => {
      await qc.cancelQueries({ queryKey: ideasKey })
      const prev = qc.getQueryData(ideasKey)
      const delta = dir === 'vote' ? 1 : -1
      qc.setQueryData(ideasKey, (old) =>
        (old ?? []).map((x) =>
          x.id === id
            ? { ...x, votes: Math.max(0, (x.votes ?? 0) + delta), voted_by_me: dir === 'vote' }
            : x,
        ),
      )
      return { prev }
    },
    onError: (err, vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ideasKey, ctx.prev)
      setVotedIds((cur) =>
        vars.dir === 'vote' ? cur.filter((x) => x !== vars.id) : [...cur, vars.id],
      )
      notify(err?.response?.data?.detail || 'Не вдалося проголосувати')
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ideasKey }),
  })

  const toggleVote = (idea) => {
    if (voteMutation.isPending) return
    const has = idea.voted_by_me ?? votedIds.includes(idea.id)
    setVotedIds(has ? votedIds.filter((x) => x !== idea.id) : [...votedIds, idea.id])
    voteMutation.mutate({ id: idea.id, dir: has ? 'unvote' : 'vote' })
  }

  const statusMutation = useMutation({
    mutationFn: ({ id, status: next }) =>
      api.patch(`/worlds/${worldId}/ideas/${id}/`, { status: next }),
    onMutate: async ({ id, status: next }) => {
      await qc.cancelQueries({ queryKey: ideasKey })
      const prev = qc.getQueryData(ideasKey)
      qc.setQueryData(ideasKey, (old) =>
        (old ?? []).map((x) => (x.id === id ? { ...x, status: next } : x)),
      )
      return { prev }
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ideasKey, ctx.prev)
      notify('Не вдалося змінити статус ідеї')
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ideasKey })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
  })

  const cycleStatus = (idea) => {
    if (statusMutation.isPending) return
    const cur = idea.status || 'open'
    const next = statusOrder[(statusOrder.indexOf(cur) + 1) % statusOrder.length]
    statusMutation.mutate({ id: idea.id, status: next })
  }
  const deleteIdea = (t) =>
    undo.deleteItem({
      id: t.id,
      url: `/worlds/${worldId}/ideas/${t.id}/`,
      queryKeys: [ideasKey, queryKeys.world(worldId)],
      message: `Ідею «${t.title}» видалено`,
      nouns: ['ідея', 'ідеї', 'ідей'],
    })

  const convertMutation = useMutation({
    mutationFn: (idea) =>
      api.post(`/worlds/${worldId}/ideas/${idea.id}/convert/`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ideasKey })
      qc.invalidateQueries({ queryKey: queryKeys.projects(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.relationships(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.wikiGraph(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
      notify('Ідею перетворено на проєкт')
    },
    onError: () => {
      notify('Не вдалося перетворити ідею')
    },
  })

  const requestConvert = (idea, after) => {
    if (convertingId) return
    if (confirmConvertId !== idea.id) {
      setConfirmConvertId(idea.id)
      if (confirmTimer.current) clearTimeout(confirmTimer.current)
      confirmTimer.current = setTimeout(() => setConfirmConvertId(null), 4000)
      return
    }
    if (confirmTimer.current) clearTimeout(confirmTimer.current)
    setConfirmConvertId(null)
    setConvertingId(idea.id)
    convertMutation.mutate(idea, {
      onSuccess: () => {
        setConvertingId(null)
        after?.()
      },
      onError: () => setConvertingId(null),
    })
  }

  const openNew = () => {
    setEditingId(null)
    setForm(emptyIdea)
    setCreating(true)
  }
  const openEdit = (t) => {
    setCreating(false)
    setEditingId(t.id)
    setForm({ title: t.title, content: t.content || '', status: t.status || 'open' })
  }
  const discardEdit = () => setEditingId(null)
  const discardCreate = () => {
    setCreating(false)
    setForm(emptyIdea)
  }
  const saveEdit = () => {
    const title = cleanIdeaTitle(form.title)
    if (!title || mutation.isPending) return
    mutation.mutate(
      { id: editingId, payload: { ...form, title } },
      { onSuccess: () => setEditingId(null) },
    )
  }
  const saveCreate = (close) => {
    const title = cleanIdeaTitle(form.title)
    if (!title || mutation.isPending) return
    mutation.mutate({ id: null, payload: { ...form, title } }, { onSuccess: () => close() })
  }

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<LightbulbOutlinedIcon fontSize="small" />}
          title="Ідеї"
          count={ideas.length}
        />
        <div className={sharedStyles.sectionActions}>
          {canEdit && <SectionAddButton label="Нова ідея" onClick={openNew} />}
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
              placeholder="Знайти ідею…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Пошук ідеї"
            />
          </div>
          <div className={styles.statusChips} role="group" aria-label="Фільтр за статусом">
            {Object.entries(ideaStatus).map(([value, [color, label]]) => (
              <button
                key={value}
                type="button"
                aria-pressed={statusFilter === value}
                className={`${styles.statusFilterChip} ${
                  statusFilter === value ? styles.statusFilterChipActive : ''
                }`}
                onClick={() => setStatusFilter(statusFilter === value ? null : value)}
              >
                <span className={styles.statusDot} style={{ background: color }} />
                {label}
              </button>
            ))}
          </div>
          <div className={styles.sortRow} role="group" aria-label="Сортування ідей">
            {[
              ['new', 'Спочатку нові'],
              ['top', 'Топ за голосами'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={sortMode === value}
                className={`${styles.sortChip} ${sortMode === value ? styles.sortChipActive : ''}`}
                onClick={() => setSortMode(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      <div
        className={`${sharedStyles.body} ${styles.ideaList} ${
          section.modal ? styles.ideaListFull : ''
        } ${section.full ? styles.ideaListWide : ''}`}
      >
        {canEdit && creating && (
          <NewIdeaCard
            worldId={worldId}
            accent={accent}
            form={form}
            setForm={setForm}
            saving={mutation.isPending}
            onSave={saveCreate}
            onDiscard={discardCreate}
          />
        )}
        {visibleIdeas.map((t) => (
          <IdeaItemCard
            key={t.id}
            idea={t}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            isEditing={editingId === t.id}
            form={form}
            setForm={setForm}
            saving={mutation.isPending}
            voted={t.voted_by_me ?? votedIds.includes(t.id)}
            onToggleVote={toggleVote}
            convertArmed={confirmConvertId === t.id}
            convertBusy={convertingId === t.id}
            onConvert={requestConvert}
            onCycleStatus={cycleStatus}
            onEdit={openEdit}
            onSave={saveEdit}
            onCancelEdit={discardEdit}
            onDelete={deleteIdea}
            onDiscardEdit={discardEdit}
          />
        ))}
        {visibleIdeas.length === 0 && !creating && (
          <p className={sharedStyles.emptyMsg}>
            {ideas.length === 0 ? 'Ідей поки немає. Додай першу ідею.' : 'Нічого не знайдено.'}
          </p>
        )}
      </div>
    </div>
  )
}
