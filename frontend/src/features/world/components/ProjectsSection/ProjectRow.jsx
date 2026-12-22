import { IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { formatLocalDate, isOverdueDate } from '../../../../shared/utils/dates'
import ExpandableCard from '../shared/ExpandableCard'
import { useExpandableCard } from '../shared/expandableCardContext'
import RelationshipButton from '../shared/RelationshipButton'
import LocationBadgeText from '../shared/LocationBadgeText'
import ProjectDetails from './ProjectDetails'
import ProjectEditor from './ProjectEditor'
import { calcStatus, statusColors, statusLabels } from './projectMeta'
import styles from './ProjectsSection.module.css'

export function ProjectRow({ project: p, worldId, locations, accent, canEdit, onEdit, onDelete }) {
  const { open } = useExpandableCard()
  const pStatus = calcStatus(p.todos_count ?? 0, p.todos_done ?? 0)
  const overdueRow = p.due_date && pStatus !== 'completed' && isOverdueDate(p.due_date)
  const handleEdit = (e) => {
    e.stopPropagation()
    onEdit(p)
    open()
  }

  return (
    <div className={styles.projectItem}>
      <div className={styles.projectTitle}>
        <LocationBadgeText text={p.title} worldId={worldId} locations={locations} />
        <span
          className={styles.statusChip}
          style={{
            background: statusColors[pStatus] + '33',
            color: statusColors[pStatus],
          }}
        >
          {statusLabels[pStatus]}
        </span>
      </div>
      {p.description && (
        <div className={styles.projectDesc}>
          <LocationBadgeText text={p.description} worldId={worldId} locations={locations} small />
        </div>
      )}
      {(p.todos_count ?? 0) > 0 ? (
        <>
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: `${p.progress ?? 0}%` }} />
          </div>
          <div className={styles.progressText}>
            {p.todos_done ?? 0} із {p.todos_count ?? 0} завдань ({p.progress ?? 0}%)
          </div>
        </>
      ) : (
        <div className={styles.progressText}>Завдань ще немає</div>
      )}
      {overdueRow && (
        <div className={styles.overdueText}>Прострочено · {formatLocalDate(p.due_date)}</div>
      )}
      <div className={styles.rowActions}>
        <RelationshipButton
          worldId={worldId}
          sourceType="project"
          sourceId={p.id}
          name={p.title}
          accent={accent}
          canEdit={canEdit}
        />
        {canEdit && (
          <>
            <IconButton size="small" aria-label="Редагувати проєкт" onClick={handleEdit}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              aria-label="Видалити проєкт"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(p)
              }}
            >
              <DeleteOutlinedIcon fontSize="small" />
            </IconButton>
          </>
        )}
      </div>
    </div>
  )
}

export default function ProjectItemCard({
  project,
  worldId,
  locations,
  accent,
  canEdit,
  isEditing,
  form,
  setForm,
  saving,
  onEdit,
  onSave,
  onCancelEdit,
  onDelete,
  onDiscardEdit,
}) {
  return (
    <ExpandableCard
      clickOpens
      showExpandBtn={false}
      onClose={onDiscardEdit}
      expandedContent={({ close }) =>
        isEditing ? (
          <ProjectEditor
            worldId={worldId}
            accent={accent}
            form={form}
            setForm={setForm}
            saving={saving}
            isNew={false}
            onSave={onSave}
            onCancel={onCancelEdit}
          />
        ) : (
          <ProjectDetails
            project={project}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            onEdit={() => onEdit(project)}
            onDelete={() => {
              onDelete(project)
              close()
            }}
          />
        )
      }
    >
      <ProjectRow
        project={project}
        worldId={worldId}
        locations={locations}
        accent={accent}
        canEdit={canEdit}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </ExpandableCard>
  )
}
