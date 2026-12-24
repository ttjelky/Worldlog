import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { shiftedLocal } from '../../../../shared/utils/dates'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { SectionExpandButton } from '../shared/SectionHeading'
import WindowHead from '../shared/WindowHead'
import sharedStyles from '../shared/section.module.css'
import FilterBar, { FilterSelect } from '../shared/FilterBar'
import InlineAdd from '../shared/InlineAdd'
import { InlineDate } from '../shared/InlinePicker'
import ItemsView from '../shared/ItemsView'
import { ListRow } from '../shared/SplitView'
import { useExpandableCard } from '../shared/expandableCardContext'
import { useItemPanel } from '../shared/useItemPanel'
import { cacheCreated } from '../shared/cacheCreated'
import { useInlineSave } from '../shared/useInlineSave'
import { useLocations } from '../shared/locationData'
import ProjectDetails from './ProjectDetails'
import ProjectFields from './ProjectFields'
import ProjectRow from './ProjectRow'
import { calcStatus, emptyProject, projectSummary, statusLabels, toForm } from './projectMeta'

export default function ProjectsList({ worldId, accent, canEdit, projects, heading, request }) {
  const qc = useQueryClient()
  const panel = useItemPanel()
  const { view } = panel
  const viewRef = useRef(view)
  viewRef.current = view
  useEffect(() => {
    if (request) viewRef.current(request.id)
  }, [request])
  const [statusFilter, setStatusFilter] = useState(null)
  const [search, setSearch] = useState('')
  const section = useExpandableCard()
  const { data: locations = [] } = useLocations(worldId)

  const visibleProjects = projects.filter((p) => {
    if (statusFilter && calcStatus(p.todos_count ?? 0, p.todos_done ?? 0) !== statusFilter) {
      return false
    }
    const q = search.trim().toLowerCase()
    if (q) {
      return `${p.title || ''} ${p.description || ''}`.toLowerCase().includes(q)
    }
    return true
  })

  const { notify } = useFeedback()
  const mutation = useMutation({
    mutationFn: (payload) => api.post(`/worlds/${worldId}/projects/`, payload),
    onSuccess: ({ data }) => {
      cacheCreated(qc, queryKeys.projects(worldId), data)
      qc.invalidateQueries({ queryKey: queryKeys.projects(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: (err) => {
      const data = err?.response?.data
      notify(data?.title?.[0] || data?.detail || 'Не вдалося зберегти проєкт')
    },
  })

  const undo = useUndo()
  const deleteProject = (p) =>
    undo.deleteItem({
      id: p.id,
      url: `/worlds/${worldId}/projects/${p.id}/`,
      queryKeys: [queryKeys.projects(worldId), queryKeys.todos(worldId), queryKeys.world(worldId)],
      message:
        (p.todos_count ?? 0) > 0
          ? `Проєкт «${p.title}» видалено (його задачі перенесено в загальні)`
          : `Проєкт «${p.title}» видалено`,
      nouns: ['проєкт', 'проєкти', 'проєктів'],
    })

  const create = (payload, onDone) => {
    if (mutation.isPending) return
    mutation.mutate(payload, { onSuccess: (res) => onDone(res?.data?.id) })
  }

  const patchItem = useInlineSave({
    request: (id, patch) => api.patch(`/worlds/${worldId}/projects/${id}/`, patch),
    listKey: queryKeys.projects(worldId),
    alsoKeys: [queryKeys.world(worldId)],
  })

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <WindowHead>
        <div className={sharedStyles.sectionHeader}>
          {heading}
          <div className={sharedStyles.sectionActions}>
            <SectionExpandButton payload={{ tab: 'projects' }} />
          </div>
        </div>

        {section.modal && (
          <FilterBar
            search={search}
            onSearch={setSearch}
            placeholder="Знайти проєкт"
            active={statusFilter ? 1 : 0}
          >
            <FilterSelect
              label="Статус"
              allLabel="Усі статуси"
              value={statusFilter}
              onChange={setStatusFilter}
              options={Object.entries(statusLabels)}
            />
          </FilterBar>
        )}
      </WindowHead>

      <ItemsView
        panel={panel}
        items={visibleProjects}
        allItems={projects}
        composer={
          canEdit && (
            <InlineAdd
              label="Новий проєкт"
              options={({ values, set }) => (
                <InlineDate
                  accent={accent}
                  label="Обрати дедлайн"
                  placeholder="Дедлайн"
                  clearLabel="Прибрати дедлайн"
                  value={values.due_date || ''}
                  active={Boolean(values.due_date)}
                  presets={[
                    [shiftedLocal(7), 'Через тиждень'],
                    [shiftedLocal(30), 'Через 30 днів'],
                  ]}
                  onChange={set('due_date')}
                />
              )}
              saving={mutation.isPending}
              onAdd={(values, onDone) =>
                create({ ...emptyProject, ...values, due_date: values.due_date || null }, onDone)
              }
              onOpen={panel.openCreated}
            />
          )
        }
        windowLabel="Проєкт"
        emptyText={
          projects.length === 0
            ? `Проєктів ще немає.${canEdit ? ' Створи перший.' : ''}`
            : 'Нічого не знайдено.'
        }
        renderRow={(p, { open }) => (
          <ProjectRow
            key={p.id}
            project={p}
            worldId={worldId}
            locations={locations}
            canEdit={canEdit}
            onOpen={open}
            onDelete={() => deleteProject(p)}
          />
        )}
        renderListRow={(p, row) => (
          <ListRow key={p.id} title={p.title} meta={projectSummary(p)} {...row} />
        )}
        renderDetails={(p, { close }) => (
          <ProjectDetails
            project={p}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            fields={
              <ProjectFields
                worldId={worldId}
                initial={toForm(p)}
                onPatch={(patch) => patchItem(p.id, patch)}
              />
            }
            onPatch={(patch) => patchItem(p.id, patch)}
            onDelete={() => {
              deleteProject(p)
              close()
            }}
          />
        )}
      />
    </div>
  )
}
