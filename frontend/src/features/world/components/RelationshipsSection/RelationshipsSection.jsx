import { Suspense, lazy, useCallback } from 'react'
import api from '../../../../api'
import sharedStyles from '../shared/section.module.css'
import { useExpandableCard } from '../shared/ExpandableCard'
import { useLocationViewer } from '../shared/LocationViewer'
import { useLocations } from '../shared/locationData'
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
  const section = useExpandableCard()
  const { openLocation } = useLocationViewer()
  const { data: locations = [] } = useLocations(worldId)
  const { notify } = useFeedback()
  const readOnly = !userRole || userRole === 'viewer'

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
        <h3 className={sharedStyles.sectionTitle}>Зв&apos;язки</h3>
      </div>

      <div className={`${sharedStyles.body} ${section.modal ? styles.graphBodyFull : ''}`}>
        <Suspense fallback={<p className={sharedStyles.emptyMsg}>Завантаження графа…</p>}>
          <WikiGraph
            worldId={worldId}
            onOpen={handleOpenWiki}
            onOpenExternal={handleOpenExternal}
            height={section.full ? 640 : section.modal ? 560 : 340}
            readOnly={readOnly}
          />
        </Suspense>
      </div>
    </div>
  )
}
