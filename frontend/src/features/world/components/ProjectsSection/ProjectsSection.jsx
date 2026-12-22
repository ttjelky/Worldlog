import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  FolderOutlined as FolderOutlinedIcon,
  Search as SearchIcon,
} from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import { useExpandableCard } from '../shared/expandableCardContext'
import { useLocations } from '../shared/locationData'
import IdeasSection from '../IdeasSection/IdeasSection'
import { NewProjectCard } from './ProjectEditor'
import ProjectItemCard from './ProjectRow'
import { calcStatus, cleanProjectTitle, emptyProject, statusLabels } from './projectMeta'
import styles from './ProjectsSection.module.css'

export default function ProjectsSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const [tab, setTab] = useState('projects') // 'projects' | 'ideas'
  const [editingId, setEditingId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(emptyProject)
  const [statusFilter, setStatusFilter] = useState(null)
  const [search, setSearch] = useState('')
  const section = useExpandableCard()
  const canEdit = userRole && userRole !== 'viewer'

  const { data: projects = [] } = useQuery({
    queryKey: queryKeys.projects(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/projects/`).then((r) => r.data),
  })
  const { data: ideas = [] } = useQuery({
    queryKey: queryKeys.ideas(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/ideas/`).then((r) => r.data),
  })
  const { data: locations = [] } = useLocations(worldId)

  const visibleProjects = projects.filter((p) => {
    if (statusFilter && calcStatus(p.todos_count ?? 0, p.todos_done ?? 0) !== statusFilter) {
      return false
    }
    const q = search.trim().toLowerCase()
    if (section.modal && q) {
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

  const openNew = () => {
    setEditingId(null)
    setForm(emptyProject)
    setCreating(true)
  }
  const openEdit = (p) => {
    setCreating(false)
    setEditingId(p.id)
    setForm({ title: p.title, description: p.description || '', due_date: p.due_date || '' })
  }
  const discardEdit = () => setEditingId(null)
  const discardCreate = () => {
    setCreating(false)
    setForm(emptyProject)
  }
  const saveEdit = () => {
    const title = cleanProjectTitle(form.title)
    if (!title || mutation.isPending) return
    mutation.mutate(
      { id: editingId, payload: { ...form, title, due_date: form.due_date || null } },
      { onSuccess: () => setEditingId(null) },
    )
  }
  const saveCreate = (close) => {
    const title = cleanProjectTitle(form.title)
    if (!title || mutation.isPending) return
    mutation.mutate(
      { id: null, payload: { ...form, title, due_date: form.due_date || null } },
      { onSuccess: () => close() },
    )
  }

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<FolderOutlinedIcon fontSize="small" />}
          title={tab === 'projects' ? 'Проєкти' : 'Ідеї'}
          count={tab === 'projects' ? projects.length : ideas.length}
        />
        <div className={sharedStyles.sectionActions}>
          <div
            role="tablist"
            aria-label="Розділ проєктів"
            style={{
              display: 'inline-flex',
              background: 'var(--card-tile)',
              borderRadius: 999,
              padding: 2,
              gap: 2,
            }}
          >
            {[
              ['projects', `Проєкти (${projects.length})`],
              ['ideas', `Ідеї (${ideas.length})`],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                style={{
                  border: 'none',
                  borderRadius: 999,
                  padding: '4px 10px',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  background: tab === id ? 'var(--accent)' : 'transparent',
                  color: tab === id ? '#fff' : 'var(--card-muted)',
                  transition: 'background 0.15s ease, color 0.15s ease',
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === 'projects' && canEdit && (
            <SectionAddButton label="Новий проєкт" onClick={openNew} />
          )}
          <SectionExpandButton />
        </div>
      </div>

      {tab === 'ideas' ? (
        <IdeasSection
          worldId={worldId}
          accent={accent}
          userRole={userRole}
          embedded
          onConverted={() => setTab('projects')}
        />
      ) : (
        <>
          {section.modal && (
            <>
              <div className={sharedStyles.searchWrap}>
                <SearchIcon className={sharedStyles.searchIcon} aria-hidden="true" />
                <input
                  type="search"
                  className={sharedStyles.wideSearch}
                  placeholder="Знайти проєкт…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Пошук проєкту"
                />
              </div>
              <div className={styles.statusChips} role="group" aria-label="Фільтр за статусом">
                {Object.entries(statusLabels).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={statusFilter === value}
                    className={`${styles.statusFilterChip} ${
                      statusFilter === value ? styles.statusFilterChipActive : ''
                    }`}
                    onClick={() => setStatusFilter(statusFilter === value ? null : value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}

          <div
            className={`${sharedStyles.body} ${styles.projectList} ${
              section.modal ? styles.projectListFull : ''
            } ${section.full ? styles.projectListWide : ''}`}
          >
            {canEdit && creating && (
              <NewProjectCard
                worldId={worldId}
                accent={accent}
                form={form}
                setForm={setForm}
                saving={mutation.isPending}
                onSave={saveCreate}
                onDiscard={discardCreate}
              />
            )}
            {visibleProjects.map((p) => (
              <ProjectItemCard
                key={p.id}
                project={p}
                worldId={worldId}
                locations={locations}
                accent={accent}
                canEdit={canEdit}
                isEditing={editingId === p.id}
                form={form}
                setForm={setForm}
                saving={mutation.isPending}
                onEdit={openEdit}
                onSave={saveEdit}
                onCancelEdit={discardEdit}
                onDelete={deleteProject}
                onDiscardEdit={discardEdit}
              />
            ))}
            {visibleProjects.length === 0 && !creating && (
              <p className={sharedStyles.emptyMsg}>
                {projects.length === 0
                  ? 'Проєктів ще немає. Створіть перший.'
                  : 'Нічого не знайдено.'}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  )
}
