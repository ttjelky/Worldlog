import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Checkbox } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { formatLocalDate, isOverdueDate } from '../../../../shared/utils/dates'
import cardStyles from '../shared/section.module.css'
import ui from '../shared/window.module.css'
import { InlineText, InlineTitle } from '../shared/InlineEdit'
import { ItemFooter } from '../shared/ItemActions'
import RelationshipList from '../shared/RelationshipList'
import { useLocations } from '../shared/locationData'
import TodoFields from './TodoFields'
import { useTodoActions } from './useTodoActions'
import { priorities, toForm } from './todoMeta'
import styles from './TodosSection.module.css'

/** Відкрита задача: у картці задач, у вікні розділу й поверх проєкту. */
export default function TodoDetails({ todo, worldId, accent, canEdit, onClose }) {
  const [linking, setLinking] = useState(false)
  const { toggle, patch, remove } = useTodoActions(worldId)
  const { data: locations = [] } = useLocations(worldId)
  const { data: projects = [] } = useQuery({
    queryKey: queryKeys.projects(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/projects/`).then((r) => r.data),
  })
  const { data: players = [] } = useQuery({
    queryKey: queryKeys.players(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/players/`).then((r) => r.data),
  })

  const onPatch = (changes) => patch(todo.id, changes)
  const project = projects.find((p) => p.id === todo.project)
  const assignee = players.find((p) => p.id === todo.assigned_player)
  const overdue = !todo.is_done && todo.due_date && isOverdueDate(todo.due_date)
  const facts = [
    todo.is_done ? 'Виконано' : `Пріоритет: ${priorities[todo.priority]?.[1].toLowerCase()}`,
    project && `«${project.title}»`,
    assignee && `виконує ${assignee.nickname}`,
  ].filter(Boolean)

  return (
    <div className={`${cardStyles.card} ${ui.detail}`} style={{ '--accent': accent }}>
      <div className={`${ui.head} ${styles.detailHead}`}>
        <Checkbox
          className={styles.todoCheckbox}
          checked={Boolean(todo.is_done)}
          disabled={!canEdit}
          onChange={() => toggle(todo)}
          inputProps={{ 'aria-label': `Виконано: ${todo.title}` }}
        />
        <div>
          <p className={ui.kicker}>
            {facts.join(', ')}
            {todo.due_date && (
              <span className={overdue ? ui.error : undefined}>
                {overdue ? ', прострочено: ' : ', до '}
                {formatLocalDate(todo.due_date)}
              </span>
            )}
          </p>
          <h3 className={ui.title}>
            <InlineTitle
              label="Назва задачі"
              value={todo.title}
              worldId={worldId}
              locations={locations}
              onSave={canEdit && ((title) => onPatch({ title }))}
            />
          </h3>
        </div>
      </div>

      <InlineText
        label="Опис задачі"
        value={todo.description}
        worldId={worldId}
        locations={locations}
        placeholder="Подробиці, матеріали, координати…"
        minHeight={48}
        onSave={canEdit && ((description) => onPatch({ description }))}
      />

      <RelationshipList
        worldId={worldId}
        sourceType="todo"
        sourceId={todo.id}
        accent={accent}
        canEdit={canEdit}
        adding={linking}
        onAddingChange={setLinking}
      />

      {canEdit && (
        <ItemFooter
          fields={
            <TodoFields
              initial={toForm(todo)}
              projects={projects}
              players={players}
              onPatch={onPatch}
            />
          }
          onLink={() => setLinking(true)}
          menu={[
            {
              label: 'Видалити задачу',
              icon: <DeleteOutlinedIcon fontSize="small" />,
              onClick: () => {
                remove(todo)
                onClose()
              },
              danger: true,
            },
          ]}
        />
      )}
    </div>
  )
}
