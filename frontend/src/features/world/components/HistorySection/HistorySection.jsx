import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@mui/material'
import { Add as AddIcon, History as HistoryIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useExpandableCard } from '../shared/ExpandableCard'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import LocationBadgeText from '../shared/LocationBadgeText'
import { useLocations } from '../shared/locationData'
import HistoryToolbar from './HistoryToolbar'
import EpochBlock from './EpochBlock'
import HistoryEventDialog from './HistoryEventDialog'
import { CloseEpochDialog, EpochDialog } from './EpochDialogs'
import {
  emptyEventForm,
  fmtHistoryDate,
  roman,
  TITLE_MAX,
  typeColors,
} from './historyMeta'
import styles from './HistorySection.module.css'

export default function HistorySection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const section = useExpandableCard()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(() => emptyEventForm())
  const [pendingImage, setPendingImage] = useState(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [epochFilter, setEpochFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState(null)
  const [sortDir, setSortDir] = useState('asc')
  const [importantOnly, setImportantOnly] = useState(false)
  const [epochDialog, setEpochDialog] = useState(false)
  const [editingEpoch, setEditingEpoch] = useState(null)
  const [closeEpoch, setCloseEpoch] = useState(null)
  const canEdit = userRole && userRole !== 'viewer'
  const { notify } = useFeedback()
  const undo = useUndo()

  const { data: events = [], isLoading: eventsLoading } = useQuery({
    queryKey: queryKeys.history(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/history/`).then((r) => r.data),
  })
  const { data: epochs = [] } = useQuery({
    queryKey: queryKeys.epochs(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/epochs/`).then((r) => r.data),
  })
  const { data: locations = [] } = useLocations(worldId)
  const { data: players = [] } = useQuery({
    queryKey: queryKeys.players(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/players/`).then((r) => r.data),
  })

  const mutation = useMutation({
    mutationFn: (payload) =>
      editing
        ? api.patch(`/worlds/${worldId}/history/${editing.id}/`, payload)
        : api.post(`/worlds/${worldId}/history/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.history(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.epochs(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: () => notify('Не вдалося зберегти подію'),
  })
  const imageMutation = useMutation({
    mutationFn: ({ id, file }) => {
      const data = new FormData()
      data.append('image', file)
      return api.patch(`/worlds/${worldId}/history/${id}/`, data)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.history(worldId) }),
    onError: () => notify('Не вдалося завантажити фото'),
  })
  const deleteImageMutation = useMutation({
    mutationFn: (id) => api.patch(`/worlds/${worldId}/history/${id}/`, { image: null }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.history(worldId) }),
    onError: () => notify('Не вдалося видалити фото'),
  })
  const epochMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id
        ? api.patch(`/worlds/${worldId}/epochs/${id}/`, payload)
        : api.post(`/worlds/${worldId}/epochs/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.epochs(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.history(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: () => notify('Не вдалося зберегти розділ'),
  })
  const epochCloseMutation = useMutation({
    mutationFn: ({ id, name }) => api.post(`/worlds/${worldId}/epochs/${id}/close/`, { name }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.epochs(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: () => notify('Не вдалося завершити розділ'),
  })

  const deleteEvent = (h) =>
    undo.deleteItem({
      id: h.id,
      url: `/worlds/${worldId}/history/${h.id}/`,
      queryKeys: [queryKeys.history(worldId), queryKeys.epochs(worldId), queryKeys.world(worldId)],
      message: `Подію «${h.title}» видалено`,
      nouns: ['подія', 'події', 'подій'],
    })
  const deleteEpoch = (e) =>
    undo.deleteItem({
      id: e.id,
      url: `/worlds/${worldId}/epochs/${e.id}/`,
      queryKeys: [queryKeys.epochs(worldId), queryKeys.history(worldId), queryKeys.world(worldId)],
      message: `Розділ «${e.name}» видалено`,
      nouns: ['розділ', 'розділи', 'розділів'],
    })

  useEffect(
    () => () => {
      if (pendingImage?.url) URL.revokeObjectURL(pendingImage.url)
    },
    [pendingImage],
  )

  const activeEpochObj = useMemo(() => epochs.find((e) => e.is_active) || null, [epochs])
  const availablePlayers = useMemo(
    () =>
      players
        .map((p) => p.nickname)
        .filter((n) => n && !form.participants.includes(n))
        .sort((a, b) => a.localeCompare(b, 'uk')),
    [players, form.participants],
  )

  const openNew = (presetEpochId) => {
    setEditing(null)
    setForm(emptyEventForm(presetEpochId ?? activeEpochObj?.id ?? ''))
    setPendingImage(null)
    setRemoveImage(false)
    setOpen(true)
  }
  const openEdit = (h) => {
    setEditing(h)
    setForm({
      title: h.title,
      description: h.description,
      date: h.date,
      event_type: h.event_type,
      is_important: !!h.is_important,
      game_day: h.game_day ?? '',
      epoch: h.epoch ?? '',
      coord_x: h.coordinates?.x ?? '',
      coord_y: h.coordinates?.y ?? '',
      coord_z: h.coordinates?.z ?? '',
      participants: h.participants_list || [],
    })
    setPendingImage(null)
    setRemoveImage(false)
    setOpen(true)
  }

  const addParticipant = (name) => {
    const v = (name || '').trim()
    if (!v || form.participants.includes(v)) return
    setForm((f) => ({ ...f, participants: [...f.participants, v] }))
  }
  const removeParticipant = (name) =>
    setForm((f) => ({ ...f, participants: f.participants.filter((p) => p !== name) }))

  const submit = (e) => {
    e.preventDefault()
    const title = form.title.trim()
    if (title.length > TITLE_MAX) {
      notify(`Заголовок задовгий (макс. ${TITLE_MAX} символів)`)
      return
    }
    const rawCoords = [form.coord_x, form.coord_y, form.coord_z]
    const filledCoords = rawCoords.filter((v) => v !== '')
    if (filledCoords.length > 0 && filledCoords.length < 3) {
      notify('Заповни всі три координати (X, Y, Z) або жодної')
      return
    }
    const payload = {
      title,
      description: form.description,
      date: form.date,
      event_type: form.event_type,
      is_important: form.is_important,
      epoch: form.epoch || (editing ? null : (activeEpochObj?.id ?? null)),
      participants: form.participants.join(', '),
    }
    if (form.game_day !== '') payload.game_day = Number(form.game_day)
    else if (editing && editing.game_day != null) payload.game_day = null
    if (filledCoords.length === 3) {
      const nums = filledCoords.map(Number)
      if (nums.some((n) => !Number.isInteger(n))) {
        notify('Координати — цілі числа')
        return
      }
      ;[payload.coord_x, payload.coord_y, payload.coord_z] = nums
    } else if (editing && editing.coordinates) {
      payload.coord_x = null
      payload.coord_y = null
      payload.coord_z = null
    }
    if (!pendingImage?.file && removeImage && editing) payload.image = null
    mutation
      .mutateAsync(payload)
      .then(({ data }) => {
        if (pendingImage?.file && data?.id) {
          imageMutation.mutate({ id: data.id, file: pendingImage.file })
        }
        setOpen(false)
      })
      .catch(() => {})
  }

  const visibleEpochId =
    epochFilter === 'all' ? '' : activeEpochObj ? String(activeEpochObj.id) : ''

  const filtered = useMemo(() => {
    let list = [...events]
    if (visibleEpochId) list = list.filter((e) => String(e.epoch) === visibleEpochId)
    if (typeFilter) list = list.filter((e) => e.event_type === typeFilter)
    if (importantOnly) list = list.filter((e) => e.is_important)
    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((e) =>
        `${e.title || ''} ${e.description || ''} ${(e.participants_list || []).join(' ')} ${
          e.date || ''
        } ${e.game_day ?? ''}`
          .toLowerCase()
          .includes(q),
      )
    }
    list.sort((a, b) => {
      const diff =
        String(a.date || '').localeCompare(String(b.date || '')) ||
        ((a.game_day ?? 0) - (b.game_day ?? 0)) ||
        ((a.id ?? 0) - (b.id ?? 0))
      return sortDir === 'asc' ? diff : -diff
    })
    return list
  }, [events, visibleEpochId, typeFilter, importantOnly, search, sortDir])

  const sortedEpochs = useMemo(
    () => [...epochs].sort((a, b) => new Date(a.start_date) - new Date(b.start_date)),
    [epochs],
  )

  const grouped = useMemo(() => {
    const byEpoch = new Map()
    for (const e of filtered) {
      const key = String(e.epoch || 'none')
      if (!byEpoch.has(key)) byEpoch.set(key, [])
      byEpoch.get(key).push(e)
    }
    const result = []
    sortedEpochs.forEach((ep, chapterIndex) => {
      if (visibleEpochId && String(ep.id) !== visibleEpochId) return
      result.push({ epoch: ep, chapterIndex, events: byEpoch.get(String(ep.id)) || [] })
    })
    const none = byEpoch.get('none') || []
    if (none.length > 0) result.push({ epoch: null, chapterIndex: -1, events: none })
    return result
  }, [filtered, sortedEpochs, visibleEpochId])

  const stats = useMemo(
    () => ({
      total: events.length,
      bosses: events.filter((e) => e.event_type === 'boss').length,
      epochs: epochs.length,
      important: events.filter((e) => e.is_important).length,
    }),
    [events, epochs],
  )

  const miniAnchor = useMemo(() => {
    if (events.length === 0 || !activeEpochObj) return null
    const ci = sortedEpochs.findIndex((ep) => String(ep.id) === String(activeEpochObj.id))
    return ci >= 0 ? `Розділ ${roman(ci + 1)} · ${activeEpochObj.name}` : activeEpochObj.name
  }, [events.length, activeEpochObj, sortedEpochs])

  const miniLatest = useMemo(
    () => [...events].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3),
    [events],
  )

  const hasActiveFilters = typeFilter !== null || importantOnly || search.trim() !== ''

  const exportMarkdown = () => {
    const lines = ['# Історія світу', '']
    grouped.forEach(({ epoch, chapterIndex, events: list }) => {
      if (epoch) {
        lines.push(`## Розділ ${roman(chapterIndex + 1)} · ${epoch.name}`)
        if (epoch.description) lines.push('', epoch.description)
        lines.push('')
      } else {
        lines.push('## Без розділу', '')
      }
      list.forEach((ev) => {
        const dayPart = ev.game_day != null ? ` (День ${ev.game_day})` : ''
        const star = ev.is_important ? ' ★' : ''
        lines.push(`### ${ev.date}${dayPart} — ${ev.title}${star}`)
        if (ev.description) lines.push('', ev.description)
        if (ev.coordinates) {
          lines.push('', `> Координати: ${ev.coordinates.x} / ${ev.coordinates.y} / ${ev.coordinates.z}`)
        }
        if (ev.participants_list?.length) {
          lines.push('', `> Учасники: ${ev.participants_list.join(', ')}`)
        }
        lines.push('')
      })
    })
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `history-world-${worldId}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  const copyCoords = (coords) => {
    if (!coords) return
    navigator.clipboard
      ?.writeText(`${coords.x} ${coords.y} ${coords.z}`)
      .then(() => notify('Координати скопійовано'))
      .catch(() => notify('Не вдалося скопіювати'))
  }

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<HistoryIcon fontSize="small" />}
          title="Історія світу"
          count={events.length}
        />
        <div className={sharedStyles.sectionActions}>
          {canEdit && <SectionAddButton label="Нова подія" onClick={() => openNew()} />}
          <SectionExpandButton />
        </div>
      </div>

      {section.modal && (
        <HistoryToolbar
          stats={stats}
          eventsCount={events.length}
          filteredCount={filtered.length}
          epochFilter={epochFilter}
          onEpochFilterChange={setEpochFilter}
          sortDir={sortDir}
          onToggleSort={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
          importantOnly={importantOnly}
          onToggleImportant={() => setImportantOnly((v) => !v)}
          onExport={exportMarkdown}
          canEdit={canEdit}
          onNewEpoch={() => {
            setEditingEpoch(null)
            setEpochDialog(true)
          }}
          search={search}
          onSearchChange={setSearch}
          typeFilter={typeFilter}
          onTypeFilterChange={setTypeFilter}
        />
      )}

      {eventsLoading && events.length === 0 ? (
        <div className={styles.skeletonList} aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className={styles.skeletonCard} />
          ))}
        </div>
      ) : !section.modal ? (
        <div className={styles.miniCover}>
          {events.length === 0 ? (
            <p className={sharedStyles.emptyMsg}>
              Літопис порожній. Зафіксуй першу подію світу.
            </p>
          ) : (
            <>
              {miniAnchor && (
                <div className={styles.noneDivider}>
                  <span>{miniAnchor}</span>
                </div>
              )}
              <div className={styles.miniList}>
                {miniLatest.map((h) => {
                  const color = typeColors[h.event_type] || typeColors.other
                  return (
                    <div
                      key={h.id}
                      className={styles.miniRow}
                      role="button"
                      tabIndex={0}
                      style={{ cursor: 'pointer' }}
                      onClick={() => section.open()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          section.open()
                        }
                      }}
                    >
                      <span className={styles.miniDot} style={{ background: color }} />
                      <span className={styles.miniDate}>{fmtHistoryDate(h.date).slice(0, 5)}</span>
                      <span className={styles.miniTitle}>
                        <LocationBadgeText text={h.title} worldId={worldId} locations={locations} />
                      </span>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      ) : (
        <div
          className={`${sharedStyles.body} ${styles.timeline} ${
            section.modal ? styles.timelineFull : ''
          } ${styles.timelineWide}`}
        >
          {events.length === 0 && epochs.length === 0 ? (
            <div className={styles.emptyCard}>
              <div className={styles.emptyIconWrap} aria-hidden="true">
                <HistoryIcon fontSize="medium" />
              </div>
              <h3 className={styles.emptyTitle}>Літопис ще порожній</h3>
              <p className={styles.emptyDesc}>
                Зафіксуй першу подію або створи розділ, щоб групувати історію світу по епохах.
              </p>
              {canEdit && (
                <div className={styles.emptyActions}>
                  <Button
                    size="small"
                    onClick={() => openNew()}
                    startIcon={<AddIcon fontSize="small" />}
                    className={styles.emptyPrimaryBtn}
                  >
                    Нова подія
                  </Button>
                  <Button
                    size="small"
                    onClick={() => setEpochDialog(true)}
                    className={styles.epochBtn}
                  >
                    Створити розділ
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <>
              {epochs.length === 0 && events.length > 0 && canEdit && (
                <div className={styles.epochBanner}>
                  <span className={styles.epochBannerText}>
                    Створи розділ, щоб групувати події по епохах.
                  </span>
                  <Button
                    size="small"
                    onClick={() => setEpochDialog(true)}
                    className={styles.epochBtn}
                  >
                    Створити розділ
                  </Button>
                </div>
              )}

              {grouped.length === 0 && events.length > 0 && (
                <p className={sharedStyles.emptyMsg}>Немає подій за обраними фільтрами.</p>
              )}

              {grouped.map(({ epoch, chapterIndex, events: list }) => (
                <EpochBlock
                  key={epoch ? epoch.id : 'none'}
                  epoch={epoch}
                  events={list}
                  index={chapterIndex}
                  worldId={worldId}
                  locations={locations}
                  accent={accent}
                  canEdit={canEdit}
                  hasActiveFilters={hasActiveFilters}
                  deletingImage={deleteImageMutation.isPending}
                  onEditEpoch={(ep) => {
                    setEditingEpoch(ep)
                    setEpochDialog(true)
                  }}
                  onCloseEpoch={setCloseEpoch}
                  onDeleteEpoch={deleteEpoch}
                  onAddEvent={openNew}
                  onDeleteImage={(id) => deleteImageMutation.mutate(id)}
                  onCopyCoords={copyCoords}
                  onEditEvent={openEdit}
                  onDeleteEvent={deleteEvent}
                />
              ))}
            </>
          )}
        </div>
      )}

      <EpochDialog
        open={epochDialog}
        onClose={() => {
          setEpochDialog(false)
          setEditingEpoch(null)
        }}
        editing={editingEpoch}
        accent={accent}
        onSubmit={(name, description) =>
          epochMutation
            .mutateAsync({ id: editingEpoch?.id ?? null, payload: { name, description } })
            .then(() => {
              setEpochDialog(false)
              setEditingEpoch(null)
            })
            .catch(() => {})
        }
      />
      <CloseEpochDialog
        open={closeEpoch !== null}
        onClose={() => setCloseEpoch(null)}
        epoch={closeEpoch}
        accent={accent}
        onSubmit={(name) =>
          epochCloseMutation
            .mutateAsync({ id: closeEpoch.id, name })
            .then(() => setCloseEpoch(null))
            .catch(() => {})
        }
      />

      <HistoryEventDialog
        open={open}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        worldId={worldId}
        accent={accent}
        editing={editing}
        form={form}
        setForm={setForm}
        epochs={epochs}
        players={players}
        availablePlayers={availablePlayers}
        pendingImage={pendingImage}
        setPendingImage={setPendingImage}
        removeImage={removeImage}
        setRemoveImage={setRemoveImage}
        onAddParticipant={addParticipant}
        onRemoveParticipant={removeParticipant}
      />
    </div>
  )
}
