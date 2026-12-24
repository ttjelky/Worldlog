import { Suspense, lazy, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button, IconButton } from '@mui/material'
import LinkIcon from '@mui/icons-material/LinkOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import AddIcon from '@mui/icons-material/Add'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useListMotion } from '../../../../shared/hooks/useListMotion'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useExpandableCard } from './expandableCardContext'
import { openItem } from './openItem'
import { useLocationViewer } from './locationViewerContext'
import { useLocations } from './locationData'
import { openWikiPage } from '../RelationshipsSection/wikiPageEvents'
import styles from './RelationshipList.module.css'
import wikiStyles from './wikiDialog.module.css'
import { entityTypeIcons, entityTypeLabels } from './relationshipMeta'

// Поле вибору важке, а потрібне лише тому, хто додає звʼязок
const AddRelationshipDialog = lazy(() => import('./AddRelationshipDialog'))

/**
 * Звʼязки одного елемента світу: список, додавання й видалення.
 *
 * adding, onAddingChange — кнопка «Додати звʼязок» стоїть деінде (ItemFooter),
 * а тут лише діалог. Без них список має власну кнопку (вікі).
 */
export default function RelationshipList({
  worldId,
  sourceType,
  sourceId,
  accent,
  canEdit = false,
  adding,
  onAddingChange,
}) {
  const undo = useUndo()
  const listRef = useRef(null)
  useListMotion(listRef)
  const wikiClass = sourceType === 'wiki_page' ? wikiStyles.wikiDialog : ''
  const [ownOpen, setOwnOpen] = useState(false)
  const [addMounted, setAddMounted] = useState(false)
  const ownButton = !onAddingChange
  const addOpen = ownButton ? ownOpen : adding
  const setAddOpen = onAddingChange ?? setOwnOpen
  if (addOpen && !addMounted) setAddMounted(true)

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

  const linkedKeys = new Set(
    allRelationships.map((r) =>
      r.direction === 'outgoing'
        ? `${r.target_type}:${r.target_id}`
        : `${r.source_type}:${r.source_id}`,
    ),
  )
  const { notify } = useFeedback()
  const card = useExpandableCard()
  const { openLocation } = useLocationViewer()
  const { data: locations = [] } = useLocations(worldId)

  const openLinkedEntity = (rel) => {
    if (rel.type === 'wiki_page') {
      const handled = openWikiPage(rel.idOfOther)
      if (!handled) notify('Увімкни картку «World Wiki», щоб відкрити сторінку')
    } else if (rel.type === 'location') {
      const found = locations.find((l) => l.id === rel.idOfOther)
      if (found) openLocation(found)
    } else if (openItem(rel.type, rel.idOfOther)) {
      // Одне вікно замість стосу: наступне відкриється, щойно згасне це
      if (card.modal) card.close()
    } else notify('Увімкни цю картку на дошці, щоб відкрити запис')
  }
  const deleteRelationship = (rel) =>
    undo.deleteItem({
      id: rel.id,
      url: `/worlds/${worldId}/relationships/${rel.id}/`,
      queryKeys: [
        queryKeys.relationships(worldId, rel.direction, sourceType, sourceId),
        queryKeys.relationships(worldId),
        queryKeys.wikiGraph(worldId),
      ],
      message: `Зв'язок із «${rel.name || entityTypeLabels[rel.type]}» видалено`,
      nouns: ["зв'язок", "зв'язки", "зв'язків"],
    })

  const rows = allRelationships.map((r) => ({
    id: r.id,
    direction: r.direction,
    type: r.direction === 'outgoing' ? r.target_type : r.source_type,
    idOfOther: r.direction === 'outgoing' ? r.target_id : r.source_id,
    name: r.direction === 'outgoing' ? r.target_name : r.source_name,
    label: r.label,
  }))

  const dialog = addMounted && (
    <Suspense fallback={null}>
      <AddRelationshipDialog
        worldId={worldId}
        sourceType={sourceType}
        sourceId={sourceId}
        linkedKeys={linkedKeys}
        accent={accent}
        className={wikiClass}
        open={addOpen}
        onClose={() => setAddOpen(false)}
      />
    </Suspense>
  )

  if (rows.length === 0 && !(canEdit && ownButton)) return dialog || null

  return (
    <div className={styles.relationships}>
      {rows.length > 0 && (
        <div className={styles.sectionLabel}>
          <span>Пов'язані об'єкти</span>
        </div>
      )}

      <div ref={listRef} className={styles.relList}>
        {rows.map((rel) => {
          const Icon = entityTypeIcons[rel.type] || LinkIcon
          const type = entityTypeLabels[rel.type] || rel.type
          return (
            <div key={rel.id} data-motion-id={rel.id} className={styles.relItem}>
              <button
                type="button"
                className={styles.relOpen}
                onClick={() => openLinkedEntity(rel)}
              >
                <span className={styles.relIcon} aria-hidden="true">
                  <Icon fontSize="small" />
                </span>
                <span className={styles.relInfo}>
                  <span className={styles.relName}>{rel.name || `#${rel.idOfOther}`}</span>
                  <span className={styles.relMeta}>
                    {[type, rel.label].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </button>
              {canEdit && (
                <IconButton
                  size="small"
                  aria-label={`Видалити зв'язок: ${rel.name || type}`}
                  title="Видалити зв'язок"
                  onClick={() => deleteRelationship(rel)}
                  className={styles.relDelete}
                >
                  <DeleteOutlinedIcon fontSize="small" />
                </IconButton>
              )}
            </div>
          )
        })}
      </div>

      {canEdit && ownButton && (
        <Button
          size="small"
          startIcon={<AddIcon />}
          onClick={() => setAddOpen(true)}
          className={styles.addBtn}
        >
          Додати зв'язок
        </Button>
      )}

      {dialog}
    </div>
  )
}
