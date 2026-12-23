import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import WindowHead from '../shared/WindowHead'
import sharedStyles from '../shared/section.module.css'
import FilterBar, { FilterSelect } from '../shared/FilterBar'
import ItemsView from '../shared/ItemsView'
import { ListRow } from '../shared/SplitView'
import { useExpandableCard } from '../shared/expandableCardContext'
import { useItemPanel } from '../shared/useItemPanel'
import { useLocations } from '../shared/locationData'
import ProjectDetails from './ProjectDetails'
import ProjectEditor from './ProjectEditor'
import ProjectRow from './ProjectRow'
import { calcStatus, emptyProject, projectSummary, statusLabels, toForm } from './projectMeta'

export default function ProjectsList({ worldId, accent, canEdit, projects, heading }) {
  const qc = useQueryClient()
  const panel = useItemPanel({ empty: emptyProject, toForm })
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
    mutationFn: ({ id, payload }) =>
      id
        ? api.patch(`/worlds/${worldId}/projects/${id}/`, payload)
        : api.post(`/worlds/${worldId}/projects/`, payload),
    onSuccess: () => {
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

  const save = (id, payload, onDone) => {
    if (mutation.isPending) return
    mutation.mutate({ id, payload }, { onSuccess: (res) => onDone(res?.data?.id) })
  }

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <WindowHead>
        <div className={sharedStyles.sectionHeader}>
          {heading}
          <div className={sharedStyles.sectionActions}>
            {canEdit && <SectionAddButton label="Новий проєкт" onClick={() => panel.create()} />}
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
              allLabel="Будь-який статус"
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
        windowLabel="Проєкт"
        emptyText={
          projects.length === 0 ? 'Проєктів ще немає. Створи перший.' : 'Нічого не знайдено.'
        }
        renderRow={(p, { open, edit }) => (
          <ProjectRow
            key={p.id}
            project={p}
            worldId={worldId}
            locations={locations}
            canEdit={canEdit}
            onOpen={open}
            onEdit={edit}
            onDelete={() => deleteProject(p)}
          />
        )}
        renderListRow={(p, row) => (
          <ListRow key={p.id} title={p.title} meta={projectSummary(p)} {...row} />
        )}
        renderDetails={(p, { onEdit, close }) => (
          <ProjectDetails
            project={p}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            onEdit={onEdit}
            onDelete={() => {
              deleteProject(p)
              close()
            }}
          />
        )}
        renderEditor={(p, { key, onDone, ...editor }) => (
          <ProjectEditor
            key={key}
            worldId={worldId}
            accent={accent}
            saving={mutation.isPending}
            onSave={(payload) => save(editor.isNew ? null : p.id, payload, onDone)}
            {...editor}
          />
        )}
      />
    </div>
  )
}
