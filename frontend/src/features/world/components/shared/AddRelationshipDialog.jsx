import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Autocomplete, TextField } from '@mui/material'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useDebouncedValue } from '../../../../shared/hooks/useDebouncedValue'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { AppDialog } from '../../../../shared/ui/AppDialog'
import { entityTypeLabels } from './relationshipMeta'
import sharedStyles from './section.module.css'
import styles from './RelationshipList.module.css'

const typeLabel = (option) => entityTypeLabels[option.type] || option.type

/** Вибір елемента світу для нового звʼязку. linkedKeys — уже повʼязані «тип:id». */
export default function AddRelationshipDialog({
  worldId,
  sourceType,
  sourceId,
  linkedKeys,
  accent,
  className = '',
  open,
  onClose,
}) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const [selected, setSelected] = useState(null)
  const [label, setLabel] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)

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
    enabled: open,
  })

  const createMutation = useMutation({
    mutationFn: (payload) => api.post(`/worlds/${worldId}/relationships/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.relationships(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.wikiGraph(worldId) })
      onClose()
      setSelected(null)
      setLabel('')
      setSearchInput('')
    },
    onError: (err) => {
      const data = err?.response?.data
      notify(
        (Array.isArray(data) && data[0]) ||
          data?.non_field_errors?.[0] ||
          data?.detail ||
          "Не вдалося створити зв'язок",
      )
    },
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

  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title="Додати зв'язок"
      maxWidth="sm"
      confirmLabel={createMutation.isPending ? 'Додаємо…' : 'Додати'}
      onSubmit={handleSubmit}
      disabled={!selected}
      busy={createMutation.isPending}
      accent={accent}
      className={className}
    >
      <div className={sharedStyles.formFields}>
        <Autocomplete
          slotProps={{ paper: { className: `${styles.optMenu} ${className}` } }}
          options={entities.filter((e) => !linkedKeys.has(`${e.type}:${e.id}`))}
          groupBy={typeLabel}
          getOptionLabel={(option) => option.name || ''}
          isOptionEqualToValue={(o, v) => o.type === v?.type && o.id === v?.id}
          filterOptions={(x) => x}
          openText="Показати список"
          closeText="Сховати список"
          clearText="Очистити"
          noOptionsText="Нічого не знайдено"
          value={selected}
          onChange={(_, val) => setSelected(val)}
          onInputChange={(_, val) => setSearchInput(val)}
          renderOption={(props, option) => (
            <li {...props} key={`${option.type}-${option.id}`}>
              <span className={styles.optType}>{typeLabel(option)}</span>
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
    </AppDialog>
  )
}
