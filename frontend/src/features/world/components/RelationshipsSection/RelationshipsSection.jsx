import { Suspense, lazy, useCallback, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import { HubOutlined as HubOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import SectionHeading, { SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import { useExpandableCard } from '../shared/ExpandableCard'
import { useLocationViewer } from '../shared/LocationViewer'
import { useLocations } from '../shared/locationData'
import { entityTypeLabels } from '../shared/RelationshipList'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import styles from './RelationshipsSection.module.css'

// d3-force важкий — вантажимо граф лише коли картка на екрані
const WikiGraph = lazy(() => import('./WikiGraph'))

// Подія «відкрити вікі-сторінку з графа»: слухає WikiSection (detail = { id, handled }).
export const OPEN_WIKI_PAGE_EVENT = 'worldlog:open-wiki-page'

export function openWikiPage(id) {
  const detail = { id, handled: false }
  window.dispatchEvent(new CustomEvent(OPEN_WIKI_PAGE_EVENT, { detail }))
  return detail.handled
}

export default function RelationshipsSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const section = useExpandableCard()
  const { openLocation } = useLocationViewer()
  const { data: locations = [] } = useLocations(worldId)
  const { notify } = useFeedback()
  const [view, setView] = useState('graph') // 'graph' | 'list'
  const [search, setSearch] = useState('')
  const readOnly = !userRole || userRole === 'viewer'

  const { data: relationships = [] } = useQuery({
    queryKey: queryKeys.relationships(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/relationships/`).then((r) => r.data),
    enabled: view === 'list',
  })

  const deleteRel = useMutation({
    mutationFn: (id) => api.delete(`/worlds/${worldId}/relationships/${id}/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.relationships(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.wikiGraph(worldId) })
    },
    onError: () => notify("Не вдалося видалити зв'язок"),
  })

  const filteredRels = relationships.filter((r) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return `${r.source_name || ''} ${r.target_name || ''} ${r.label || ''}`.toLowerCase().includes(q)
  })

  const handleOpenWiki = useCallback(
    (id) => {
      const handled = openWikiPage(id)
      if (!handled) {
        notify('Картку «World Wiki» приховано — увімкніть її в меню «Картки», щоб відкрити сторінку')
      }
    },
    [notify],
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

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<HubOutlinedIcon fontSize="small" />}
          title="Звʼязки"
        />
        <div className={sharedStyles.sectionActions}>
          <div style={{ display: 'inline-flex', gap: 4, background: 'var(--card-accent-soft)', padding: 3, borderRadius: 999 }}>
            {[
              ['graph', 'Граф'],
              ['list', 'Список'],
            ].map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={view === mode}
                onClick={() => setView(mode)}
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

      <div className={`${sharedStyles.body} ${section.modal ? styles.graphBodyFull : ''}`}>
        {view === 'graph' ? (
          <Suspense fallback={<p className={sharedStyles.emptyMsg}>Завантаження графа…</p>}>
            <WikiGraph
              worldId={worldId}
              onOpen={handleOpenWiki}
              onOpenExternal={handleOpenExternal}
              height={section.full ? 640 : section.modal ? 560 : 340}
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
                    {r.source_name || `${entityTypeLabels[r.source_type] || r.source_type} #${r.source_id}`}
                  </span>
                  <span style={{ opacity: 0.75 }}>→ {r.label ? `«${r.label}» →` : ''}</span>
                  <span style={{ fontWeight: 600, flex: 1 }}>
                    {r.target_name || `${entityTypeLabels[r.target_type] || r.target_type} #${r.target_id}`}
                  </span>
                  {!readOnly && (
                    <IconButton
                      size="small"
                      aria-label="Видалити зв'язок"
                      onClick={() => deleteRel.mutate(r.id)}
                      sx={{ color: 'var(--card-muted)' }}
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
    </div>
  )
}
