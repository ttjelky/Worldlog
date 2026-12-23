import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import PushPinIcon from '@mui/icons-material/PushPin'
import { StickyNote2Outlined as StickyNote2OutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import WindowHead from '../shared/WindowHead'
import sharedStyles from '../shared/section.module.css'
import { useExpandableCard } from '../shared/expandableCardContext'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useLocations } from '../shared/locationData'
import FilterBar, { FilterSelect } from '../shared/FilterBar'
import ItemsView from '../shared/ItemsView'
import { ListRow } from '../shared/SplitView'
import { useItemPanel } from '../shared/useItemPanel'
import styles from './NotesSection.module.css'
import { empty, parseTags, toForm } from './noteMeta'
import NoteDetails from './NoteDetails'
import NoteEditor from './NoteEditor'
import NoteRow from './NoteRow'

export default function NotesSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const panel = useItemPanel({ empty, toForm })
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

  const save = (id, payload, onDone) => {
    if (mutation.isPending) return
    mutation.mutate({ id, payload }, { onSuccess: (res) => onDone(res?.data?.id) })
  }

  const allTags = [...new Set(notes.flatMap((n) => parseTags(n.tags)))]
  const q = search.trim().toLowerCase()
  const visibleNotes = notes
    .filter((n) => {
      if (activeTag && !parseTags(n.tags).includes(activeTag)) return false
      return !q || `${n.title || ''} ${n.content || ''} ${n.tags || ''}`.toLowerCase().includes(q)
    })
    .sort((a, b) => (b.is_pinned ? 1 : 0) - (a.is_pinned ? 1 : 0))

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <WindowHead>
        <div className={sharedStyles.sectionHeader}>
          <SectionHeading
            icon={<StickyNote2OutlinedIcon fontSize="small" />}
            title="Нотатки"
            count={notes.length}
          />
          <div className={sharedStyles.sectionActions}>
            {canEdit && (
              <SectionAddButton
                label="Нова нотатка"
                onClick={() => panel.create(activeTag ? { tags: activeTag } : undefined)}
              />
            )}
            <SectionExpandButton />
          </div>
        </div>

        {section.modal && (
          <FilterBar search={search} onSearch={setSearch} placeholder="Знайти нотатку">
            {allTags.length > 0 && (
              <FilterSelect
                label="Тег"
                allLabel="Усі теги"
                value={activeTag}
                onChange={setActiveTag}
                options={allTags.map((tag) => [tag, tag])}
              />
            )}
          </FilterBar>
        )}
      </WindowHead>

      <ItemsView
        panel={panel}
        items={visibleNotes}
        windowLabel="Нотатка"
        emptyText={notes.length === 0 ? 'Нотаток ще немає. Додай першу.' : 'Нічого не знайдено.'}
        renderRow={(n, { open, edit }) => (
          <NoteRow
            key={n.id}
            note={n}
            worldId={worldId}
            locations={locations}
            canEdit={canEdit}
            onOpen={open}
            onEdit={edit}
            onDelete={() => deleteNote(n)}
            onTogglePin={() => togglePin(n)}
          />
        )}
        renderListRow={(n, row) => (
          <ListRow
            key={n.id}
            title={
              <>
                {n.color && <span className={styles.colorMark} style={{ background: n.color }} />}
                {n.title}
              </>
            }
            meta={n.content || parseTags(n.tags).join(' · ')}
            badge={
              n.is_pinned && (
                <span className={styles.pinnedMark} title="Закріплено">
                  <PushPinIcon fontSize="inherit" />
                </span>
              )
            }
            {...row}
          />
        )}
        renderDetails={(n, { onEdit, close }) => (
          <NoteDetails
            note={n}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            onEdit={onEdit}
            onDelete={() => {
              deleteNote(n)
              close()
            }}
            onTogglePin={() => togglePin(n)}
            onPromoteToWiki={() => promoteMutation.mutate(n)}
            promoting={promoteMutation.isPending}
          />
        )}
        renderEditor={(n, { key, onDone, ...editor }) => (
          <NoteEditor
            key={key}
            worldId={worldId}
            accent={accent}
            saving={mutation.isPending}
            onSave={(form) => save(editor.isNew ? null : n.id, form, onDone)}
            {...editor}
          />
        )}
      />
    </div>
  )
}
