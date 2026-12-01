import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
} from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import LinkIcon from '@mui/icons-material/Link'
import { Add as AddIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useDebouncedValue } from '../../../../shared/hooks/useDebouncedValue'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import { useLocationViewer } from './LocationViewer'
import { useLocations } from './locationData'
import { openWikiPage } from '../RelationshipsSection/RelationshipsSection'
import sharedStyles from './section.module.css'
import styles from './RelationshipList.module.css'

export const entityTypeLabels = {
  player: 'Гравець',
  location: 'Локація',
  wiki_page: 'Wiki-сторінка',
  project: 'Проєкт',
  todo: 'Завдання',
  event: 'Подія',
  note: 'Нотатка',
  bookmark: 'Закладка',
  idea: 'Ідея',
}

// variant="card"  — на кольоровій картці (білий текст),
// variant="dialog" — у світлому діалозі (темний текст).
export default function RelationshipList({
  worldId,
  sourceType,
  sourceId,
  accent,
  variant = 'card',
  canEdit = false,
}) {
  const qc = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)
  const [selected, setSelected] = useState(null)
  const [label, setLabel] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)

  const { data: relationships = [] } = useQuery({
    queryKey: queryKeys.relationships(worldId, 'outgoing', sourceType, sourceId),
    queryFn: () =>
      api
        .get(`/worlds/${worldId}/relationships/`, {
          params: { source_type: sourceType, source_id: sourceId },
        })
        .then((r) => r.data),
  })

  const { data: reverseRelationships = [] } = useQuery({
    queryKey: queryKeys.relationships(worldId, 'incoming', sourceType, sourceId),
    queryFn: () =>
      api
        .get(`/worlds/${worldId}/relationships/`, {
          params: { target_type: sourceType, target_id: sourceId },
        })
        .then((r) => r.data),
  })

  const allRelationships = [
    ...relationships.map((r) => ({ ...r, direction: 'outgoing' })),
    ...reverseRelationships.map((r) => ({ ...r, direction: 'incoming' })),
  ]

  const { data: entities = [] } = useQuery({
    queryKey: queryKeys.worldEntities(worldId, search),
    queryFn: () =>
      api
        .get(`/worlds/${worldId}/entities/`, {
          params: {
            q: search || undefined,
            exclude_type: sourceType,
            exclude_id: sourceId,
            limit: 100,
          },
        })
        .then((r) => r.data),
    enabled: addOpen,
  })

  const linkedKeys = new Set(
    allRelationships.map((r) =>
      r.direction === 'outgoing'
        ? `${r.target_type}:${r.target_id}`
        : `${r.source_type}:${r.source_id}`,
    ),
  )
  const availableEntities = entities.filter((e) => !linkedKeys.has(`${e.type}:${e.id}`))

  const { notify } = useFeedback()
  const { openLocation } = useLocationViewer()
  const { data: locations = [] } = useLocations(worldId)

  const openLinkedEntity = (rel) => {
    if (rel.type === 'wiki_page') {
      const handled = openWikiPage(rel.idOfOther)
      if (!handled) notify('Увімкніть картку «World Wiki», щоб відкрити сторінку')
    } else if (rel.type === 'location') {
      const found = locations.find((l) => l.id === rel.idOfOther)
      if (found) openLocation(found)
    }
  }
  const createMutation = useMutation({
    mutationFn: (payload) => api.post(`/worlds/${worldId}/relationships/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.relationships(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.wikiGraph(worldId) })
      setAddOpen(false)
      setSelected(null)
      setLabel('')
      setSearchInput('')
    },
    onError: (err) => {
      const data = err?.response?.data
      const msg =
        (Array.isArray(data) && data[0]) ||
        data?.non_field_errors?.[0] ||
        data?.detail ||
        "Не вдалося створити зв'язок"
      notify(msg)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/worlds/${worldId}/relationships/${id}/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.relationships(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.wikiGraph(worldId) })
    },
    onError: () => notify("Не вдалося видалити зв'язок"),
  })

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!selected || createMutation.isPending) return
    createMutation.mutate({
      source_type: sourceType,
      source_id: sourceId,
      target_type: selected.type,
      target_id: selected.id,
      label,
    })
  }

  const rows = allRelationships.map((r) => ({
    id: r.id,
    direction: r.direction,
    type: r.direction === 'outgoing' ? r.target_type : r.source_type,
    idOfOther: r.direction === 'outgoing' ? r.target_id : r.source_id,
    name: r.direction === 'outgoing' ? r.target_name : r.source_name,
    label: r.label,
  }))

  const variantClass = variant === 'dialog' ? styles.dialogVariant : styles.cardVariant

  return (
    <div className={`${styles.relationships} ${variantClass}`}>
      <div className={styles.sectionLabel}>
        <LinkIcon fontSize="small" />
        <span>Пов'язані об'єкти ({rows.length})</span>
        {canEdit && (
          <Button
            size="small"
            startIcon={<AddIcon />}
            onClick={() => setAddOpen(true)}
            className={styles.addBtn}
          >
            Додати зв'язок
          </Button>
        )}
      </div>

      {rows.length === 0 && (
        <p className={sharedStyles.emptyMsg}>Немає пов'язаних об'єктів</p>
      )}

      <div className={styles.relList}>
        {rows.map((rel) => (
          <div key={rel.id} className={styles.relItem}>
            <span className={styles.relDirection}>
              {rel.direction === 'outgoing' ? '→' : '←'}
            </span>
            <div className={styles.relInfo}>
              <span className={styles.relType}>
                {entityTypeLabels[rel.type] || rel.type}
              </span>
              {rel.type === 'wiki_page' || rel.type === 'location' ? (
                <button
                  type="button"
                  className={styles.relName}
                  onClick={() => openLinkedEntity(rel)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'inherit',
                    font: 'inherit',
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  {rel.name || `#${rel.idOfOther}`}
                </button>
              ) : (
                <span className={styles.relName}>{rel.name || `#${rel.idOfOther}`}</span>
              )}
              {rel.label && <span className={styles.relLabel}>{rel.label}</span>}
            </div>
            {canEdit && (
              <IconButton
                size="small"
                aria-label="Видалити зв'язок"
                onClick={() => deleteMutation.mutate(rel.id)}
                className={styles.relDelete}
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            )}
          </div>
        ))}
      </div>

      {canEdit && (
      <Dialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } },
        }}
      >
        <form onSubmit={handleSubmit}>
          <DialogTitle className={styles.dialogTitle}>Додати зв'язок</DialogTitle>
          <DialogContent>
            <div className={sharedStyles.formFields}>
              <Autocomplete
                options={availableEntities}
                groupBy={(option) => entityTypeLabels[option.type] || option.type}
                getOptionLabel={(option) => option.name || ''}
                isOptionEqualToValue={(o, v) => o.type === v?.type && o.id === v?.id}
                filterOptions={(x) => x}
                value={selected}
                onChange={(_, val) => setSelected(val)}
                onInputChange={(_, val) => setSearchInput(val)}
                renderOption={(props, option) => (
                  <li {...props} key={`${option.type}-${option.id}`}>
                    <span className={styles.optType}>
                      {entityTypeLabels[option.type] || option.type}
                    </span>
                    <span className={styles.optName}>{option.name}</span>
                  </li>
                )}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Обрати елемент"
                    required
                    placeholder="Почни вводити назву…"
                  />
                )}
              />
              <TextField
                label="Позначка (необов'язково)"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="наприклад: батько, ворог, мешкає в"
              />
            </div>
          </DialogContent>
          <DialogActions className={sharedStyles.dialogActions}>
            <Button onClick={() => setAddOpen(false)} className={sharedStyles.dialogBtnCancel}>
              Скасувати
            </Button>
            <Button
              type="submit"
              className={sharedStyles.dialogBtnSubmit}
              disabled={!selected || createMutation.isPending}
            >
              {createMutation.isPending ? 'Додаємо…' : 'Додати'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
      )}
    </div>
  )
}