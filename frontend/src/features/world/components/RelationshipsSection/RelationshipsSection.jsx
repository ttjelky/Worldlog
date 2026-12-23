import { Suspense, lazy, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { IconButton } from '@mui/material'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useUndo } from '../../../../shared/undo/undoContext'
import sharedStyles from '../shared/section.module.css'
import { useLocationViewer } from '../shared/locationViewerContext'
import { entitySections, entityTypeIcons, entityTypeLabels } from '../shared/relationshipMeta'
import styles from './RelationshipsSection.module.css'

// d3-force важкий — вантажимо граф, лише коли відкрили його вкладку
const WikiGraph = lazy(() => import('./WikiGraph'))

const OPENABLE = new Set(['wiki_page', 'location', ...Object.keys(entitySections)])

function RelationshipEnd({ type, id, name, onOpen }) {
  const Icon = entityTypeIcons[type]
  const label = entityTypeLabels[type] || type
  const content = (
    <>
      {Icon && <Icon fontSize="small" titleAccess={label} />}
      <span>{name || `${label} #${id}`}</span>
    </>
  )
  return OPENABLE.has(type) ? (
    <button type="button" className={styles.relLink} onClick={() => onOpen(type, id)}>
      {content}
    </button>
  ) : (
    <span className={styles.relText}>{content}</span>
  )
}

/** Вкладки вікі «Граф» і «Звʼязки». */
export default function RelationshipsSection({ worldId, userRole, view, onOpenWikiPage }) {
  const { openLocation } = useLocationViewer()
  const [, setSearchParams] = useSearchParams()
  const undo = useUndo()
  const { notify } = useFeedback()
  const [search, setSearch] = useState('')
  const readOnly = !userRole || userRole === 'viewer'

  const {
    data: relationships = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: queryKeys.relationships(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/relationships/`).then((r) => r.data),
    enabled: view === 'list',
  })

  const openEntity = async (type, id) => {
    if (type === 'wiki_page') {
      onOpenWikiPage(id)
    } else if (type === 'location') {
      try {
        const { data } = await api.get(`/worlds/${worldId}/locations/${id}/`)
        openLocation(data)
      } catch {
        notify('Не вдалося відкрити локацію')
      }
    } else if (entitySections[type]) {
      // WorldDetail сам прокрутить до картки й підсвітить її
      setSearchParams({ section: entitySections[type] }, { replace: true })
    }
  }

  if (view === 'graph') {
    return (
      <Suspense fallback={<p className={sharedStyles.emptyMsg}>Завантаження графа…</p>}>
        <WikiGraph
          key={worldId}
          worldId={worldId}
          onOpen={(node) =>
            typeof node.id === 'number'
              ? openEntity('wiki_page', node.id)
              : openEntity(node.type, Number(node.id.split(':')[1]))
          }
        />
      </Suspense>
    )
  }

  const deleteRel = (r) =>
    undo.deleteItem({
      id: r.id,
      url: `/worlds/${worldId}/relationships/${r.id}/`,
      queryKeys: [queryKeys.relationships(worldId), queryKeys.wikiGraph(worldId)],
      message: "Зв'язок видалено",
      nouns: ["зв'язок", "зв'язки", "зв'язків"],
    })

  const query = search.trim().toLowerCase()
  const shown = relationships.filter((r) =>
    `${r.source_name || ''} ${r.target_name || ''} ${r.label || ''}`.toLowerCase().includes(query),
  )

  let message = null
  if (isLoading) message = 'Завантаження…'
  else if (isError) message = "Не вдалося завантажити зв'язки."
  else if (relationships.length === 0) message = "Зв'язків поки немає."
  else if (shown.length === 0) message = 'Нічого не знайдено.'

  return (
    <div className={styles.list}>
      <input
        type="search"
        className={styles.search}
        placeholder="Пошук зв'язків…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Пошук зв'язків"
      />
      {message ? (
        <p className={sharedStyles.emptyMsg}>{message}</p>
      ) : (
        <ul className={styles.rows}>
          {shown.map((r) => (
            <li key={r.id} className={styles.row}>
              <RelationshipEnd
                type={r.source_type}
                id={r.source_id}
                name={r.source_name}
                onOpen={openEntity}
              />
              <span className={styles.relLabel}>
                {r.label}
                <ArrowForwardIcon fontSize="small" titleAccess="до" />
              </span>
              <RelationshipEnd
                type={r.target_type}
                id={r.target_id}
                name={r.target_name}
                onOpen={openEntity}
              />
              {!readOnly && (
                <IconButton
                  className={styles.deleteBtn}
                  aria-label="Видалити зв'язок"
                  onClick={() => deleteRel(r)}
                >
                  <DeleteOutlinedIcon fontSize="small" />
                </IconButton>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
