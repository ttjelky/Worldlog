import { Suspense, lazy, useCallback, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import { HubOutlined as HubOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import SectionHeading, { SectionExpandButton } from '../shared/SectionHeading'
import WindowHead from '../shared/WindowHead'
import sharedStyles from '../shared/section.module.css'
import { useExpandableCard } from '../shared/expandableCardContext'
import { useLocationViewer } from '../shared/locationViewerContext'
import { useLocations } from '../shared/locationData'
import { entityTypeLabels } from '../shared/relationshipMeta'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import styles from './RelationshipsSection.module.css'
import { openWikiPage } from './wikiPageEvents'

// d3-force важкий — вантажимо граф лише коли картка на екрані
const WikiGraph = lazy(() => import('./WikiGraph'))

export default function RelationshipsSection({
  worldId,
  accent,
  userRole,
  embedded = false,
  forcedView = null,
  onOpenWikiPage = null,
  graphHeight = null,
}) {
  const section = useExpandableCard()
  const { openLocation } = useLocationViewer()
  const { data: locations = [] } = useLocations(worldId)
  const undo = useUndo()
  const { notify } = useFeedback()
  const [internalView, setInternalView] = useState('graph') // 'graph' | 'list'
  const view = forcedView || internalView
  const [search, setSearch] = useState('')
  const readOnly = !userRole || userRole === 'viewer'

  const { data: relationships = [] } = useQuery({
    queryKey: queryKeys.relationships(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/relationships/`).then((r) => r.data),
    enabled: view === 'list',
  })

  const deleteRel = (r) =>
    undo.deleteItem({
      id: r.id,
      url: `/worlds/${worldId}/relationships/${r.id}/`,
      queryKeys: [queryKeys.relationships(worldId), queryKeys.wikiGraph(worldId)],
      message: "Зв'язок видалено",
      nouns: ["зв'язок", "зв'язки", "зв'язків"],
    })

  const filteredRels = relationships.filter((r) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return `${r.source_name || ''} ${r.target_name || ''} ${r.label || ''}`
      .toLowerCase()
      .includes(q)
  })

  const handleOpenWiki = useCallback(
    (id) => {
      if (onOpenWikiPage) {
        onOpenWikiPage(id)
        return
      }
      const handled = openWikiPage(id)
      if (!handled) {
        notify('Картку «Вікі» приховано — увімкніть її в меню «Картки», щоб відкрити сторінку')
      }
    },
    [notify, onOpenWikiPage],
  )

  const handleOpenExternal = useCallback(
    async (nodeId) => {
      if (typeof nodeId !== 'string' || !nodeId.startsWith('location:')) return
      const locId = Number(nodeId.split(':')[1])
      if (!Number.isFinite(locId)) return
      const cached = locations.find((l) => l.id === locId)
      if (cached) {
        openLocation(cached)
        return
      }
      try {
        const { data } = await api.get(`/worlds/${worldId}/locations/${locId}/`)
        if (data) openLocation(data)
      } catch {
        notify('Не вдалося відкрити локацію')
      }
    },
    [locations, openLocation, worldId, notify],
  )

  const body = (
    <div className={`${sharedStyles.body} ${section.modal ? styles.graphBodyFull : ''}`}>
      {view === 'graph' ? (
        <Suspense fallback={<p className={sharedStyles.emptyMsg}>Завантаження графа…</p>}>
          <WikiGraph
            worldId={worldId}
            onOpen={handleOpenWiki}
            onOpenExternal={handleOpenExternal}
            height={graphHeight ?? (section.modal ? 600 : 340)}
            readOnly={readOnly}
          />
        </Suspense>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input
            type="search"
            className={sharedStyles.wideSearch}
            placeholder="Пошук зв'язків…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Пошук зв'язків"
          />
          {filteredRels.length === 0 ? (
            <p className={sharedStyles.emptyMsg}>
              {relationships.length === 0 ? "Зв'язків поки немає." : 'Нічого не знайдено.'}
            </p>
          ) : (
            filteredRels.map((r) => (
              <div
                key={r.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: 'var(--card-tile)',
                  color: 'var(--card-ink)',
                  fontSize: 14,
                }}
              >
                <span style={{ fontWeight: 600 }}>
                  {r.source_name ||
                    `${entityTypeLabels[r.source_type] || r.source_type} #${r.source_id}`}
                </span>
                <span style={{ opacity: 0.75 }}>→ {r.label ? `«${r.label}» →` : ''}</span>
                <span style={{ fontWeight: 600, flex: 1 }}>
                  {r.target_name ||
                    `${entityTypeLabels[r.target_type] || r.target_type} #${r.target_id}`}
                </span>
                {!readOnly && (
                  <IconButton
                    size="small"
                    aria-label="Видалити зв'язок"
                    onClick={() => deleteRel(r)}
                    sx={{ color: 'var(--card-ink)', background: 'var(--card-tile-strong)' }}
                  >
                    <DeleteOutlinedIcon fontSize="small" />
                  </IconButton>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )

  if (embedded) return body

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <WindowHead>
        <div className={sharedStyles.sectionHeader}>
          <SectionHeading icon={<HubOutlinedIcon fontSize="small" />} title="Звʼязки" />
          <div className={sharedStyles.sectionActions}>
            <div
              style={{
                display: 'inline-flex',
                gap: 4,
                background: 'var(--card-accent-soft)',
                padding: 3,
                borderRadius: 999,
              }}
            >
              {[
                ['graph', 'Граф'],
                ['list', 'Список'],
              ].map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={view === mode}
                  onClick={() => setInternalView(mode)}
                  style={{
                    border: 'none',
                    borderRadius: 999,
                    padding: '5px 12px',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: view === mode ? 'var(--accent)' : 'transparent',
                    color: view === mode ? '#ffffff' : 'var(--card-ink)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <SectionExpandButton />
          </div>
        </div>
      </WindowHead>

      {body}
    </div>
  )
}
