import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LightbulbOutlined as LightbulbOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import SectionHeading, { SectionExpandButton } from '../shared/SectionHeading'
import WindowHead from '../shared/WindowHead'
import sharedStyles from '../shared/section.module.css'
import { useExpandableCard } from '../shared/expandableCardContext'
import { useLocations } from '../shared/locationData'
import FilterBar, { FilterSelect } from '../shared/FilterBar'
import InlineAdd from '../shared/InlineAdd'
import ItemsView from '../shared/ItemsView'
import { ListRow } from '../shared/SplitView'
import { useItemPanel } from '../shared/useItemPanel'
import { cacheCreated } from '../shared/cacheCreated'
import { useInlineSave } from '../shared/useInlineSave'
import { emptyIdea, ideaListMeta, ideaStatus } from './ideaMeta'
import IdeaDetails from './IdeaDetails'
import IdeaRow from './IdeaRow'

export default function IdeasSection({
  worldId,
  accent,
  userRole,
  // Вкладки картки «Проєкти» замість власного заголовка
  heading = null,
  onConverted = null,
  request,
}) {
  const qc = useQueryClient()
  const panel = useItemPanel()
  const { view } = panel
  const viewRef = useRef(view)
  viewRef.current = view
  useEffect(() => {
    if (request) viewRef.current(request.id)
  }, [request])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState(null)
  const [sortMode, setSortMode] = useState('new')
  const [confirmConvertId, setConfirmConvertId] = useState(null)
  const [convertingId, setConvertingId] = useState(null)
  const section = useExpandableCard()
  const canEdit = userRole && userRole !== 'viewer'
  const confirmTimer = useRef(null)
  useEffect(() => () => clearTimeout(confirmTimer.current), [])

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
      if (q) {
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
    mutationFn: (payload) => api.post(`/worlds/${worldId}/ideas/`, payload),
    onSuccess: ({ data }) => {
      cacheCreated(qc, ideasKey, data)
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
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(ideasKey, ctx.prev)
      notify(err?.response?.data?.detail || 'Не вдалося проголосувати')
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ideasKey }),
  })

  const toggleVote = (idea) => {
    if (voteMutation.isPending) return
    const has = Boolean(idea.voted_by_me)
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
      onSuccess: (project) => {
        setConvertingId(null)
        after?.()
        onConverted?.(project)
      },
      onError: () => setConvertingId(null),
    })
  }

  const create = (payload, onDone) => {
    if (mutation.isPending) return
    mutation.mutate(payload, { onSuccess: (res) => onDone(res?.data?.id) })
  }

  const patchItem = useInlineSave({
    request: (id, patch) => api.patch(`/worlds/${worldId}/ideas/${id}/`, patch),
    listKey: queryKeys.ideas(worldId),
    alsoKeys: [queryKeys.world(worldId)],
  })

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <WindowHead>
        <div className={sharedStyles.sectionHeader}>
          {heading || (
            <SectionHeading
              icon={<LightbulbOutlinedIcon fontSize="small" />}
              title="Ідеї"
              count={ideas.length}
            />
          )}
          <div className={sharedStyles.sectionActions}>
            <SectionExpandButton payload={{ tab: 'ideas' }} />
          </div>
        </div>

        {section.modal && (
          <FilterBar
            search={search}
            onSearch={setSearch}
            placeholder="Знайти ідею"
            active={statusFilter ? 1 : 0}
          >
            <FilterSelect
              label="Статус"
              allLabel="Усі статуси"
              value={statusFilter}
              onChange={setStatusFilter}
              options={Object.entries(ideaStatus).map(([v, [, label]]) => [v, label])}
            />
            <FilterSelect
              label="Порядок"
              value={sortMode}
              onChange={setSortMode}
              options={[
                ['new', 'Спочатку нові'],
                ['top', 'За голосами'],
              ]}
            />
          </FilterBar>
        )}
      </WindowHead>

      <ItemsView
        panel={panel}
        items={visibleIdeas}
        allItems={ideas}
        composer={
          canEdit && (
            <InlineAdd
              label="Нова ідея"
              saving={mutation.isPending}
              onAdd={(values, onDone) => create({ ...emptyIdea, ...values }, onDone)}
              onOpen={panel.openCreated}
            />
          )
        }
        windowLabel="Ідея"
        emptyText={
          ideas.length === 0
            ? `Ідей поки немає.${canEdit ? ' Додай першу.' : ''}`
            : 'Нічого не знайдено.'
        }
        renderRow={(t, { open }) => (
          <IdeaRow
            key={t.id}
            idea={t}
            worldId={worldId}
            locations={locations}
            canEdit={canEdit}
            onOpen={open}
            onToggleVote={() => toggleVote(t)}
            onDelete={() => deleteIdea(t)}
          />
        )}
        renderListRow={(t, row) => (
          <ListRow key={t.id} title={t.title} meta={ideaListMeta(t)} {...row} />
        )}
        renderDetails={(t, { close }) => (
          <IdeaDetails
            idea={t}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            onToggleVote={() => toggleVote(t)}
            onSetStatus={(status) => statusMutation.mutate({ id: t.id, status })}
            convertArmed={confirmConvertId === t.id}
            convertBusy={convertingId === t.id}
            onConvert={() => requestConvert(t, close)}
            onPatch={(patch) => patchItem(t.id, patch)}
            onDelete={() => {
              deleteIdea(t)
              close()
            }}
          />
        )}
      />
    </div>
  )
}
