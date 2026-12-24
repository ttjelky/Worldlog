import { Suspense, lazy, useMemo, useRef, useState } from 'react'
import { IconButton, Tooltip } from '@mui/material'
import MapIcon from '@mui/icons-material/MapOutlined'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { PlaceOutlined as PlaceOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { formatCoordsText } from '../../../../shared/utils/minecraft'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import WindowHead from '../shared/WindowHead'
import sharedStyles from '../shared/section.module.css'
import ItemsView from '../shared/ItemsView'
import { ListRow } from '../shared/SplitView'
import { useExpandableCard } from '../shared/expandableCardContext'
import { categoryLabel, useLocations } from '../shared/locationData'
import { useItemPanel } from '../shared/useItemPanel'
import { useOpenItem } from '../shared/openItem'
import { useInlineSave } from '../shared/useInlineSave'
import LocationDetails from './LocationDetails'
import LocationEditor from './LocationEditor'
import LocationFilters from './LocationFilters'
import LocationTile from './LocationTile'
import { empty, locationCover, toForm } from './locationMeta'
import styles from './LocationsSection.module.css'

// Мапу відкривають не щоразу, тож її код вантажиться окремо
const WorldMap = lazy(() => import('../WorldMap/WorldMap'))

const noFilters = { search: '', category: null, dimension: null, sort: 'name' }

export default function LocationsSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const section = useExpandableCard()
  const panel = useItemPanel({ empty })
  useOpenItem(['location'], panel.view)
  const [filters, setFilters] = useState(noFilters)
  const canEdit = userRole && userRole !== 'viewer'
  // null — список, інакше мапа з локацією, на якій її відкрити
  const [map, setMap] = useState(section.payload?.map ?? null)
  // Форму нової локації відкрили з мапи: після неї туди й повертаємось
  const fromMap = useRef(false)
  const undo = useUndo()
  const { notify } = useFeedback()

  const { data: locations = [] } = useLocations(worldId)

  const visibleLocations = useMemo(() => {
    const { search, category, dimension, sort } = filters
    const q = search.trim().toLowerCase()
    const filtered = locations.filter(
      (l) =>
        (!category || l.category === category) &&
        (!dimension || (l.dimension || 'overworld') === dimension) &&
        (!q || `${l.name || ''} ${l.description || ''}`.toLowerCase().includes(q)),
    )
    if (sort === 'newest') return filtered.sort((a, b) => b.id - a.id)
    if (sort === 'distance') {
      return filtered.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))
    }
    return filtered
  }, [locations, filters])

  const mutation = useMutation({
    mutationFn: (payload) => api.post(`/worlds/${worldId}/locations/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.locations(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: (err) => {
      const data = err?.response?.data
      const msg =
        data?.name?.[0] ||
        data?.x?.[0] ||
        data?.y?.[0] ||
        data?.z?.[0] ||
        data?.dimension?.[0] ||
        data?.detail ||
        'Не вдалося зберегти локацію'
      notify(msg)
    },
  })

  const deleteLocation = (l) =>
    undo.deleteItem({
      id: l.id,
      url: `/worlds/${worldId}/locations/${l.id}/`,
      queryKeys: [queryKeys.locations(worldId), queryKeys.world(worldId)],
      message: `Локацію «${l.name}» видалено`,
      nouns: ['локація', 'локації', 'локацій'],
    })

  const copyCoords = (l) => {
    const text = formatCoordsText(l.x, l.y, l.z)
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        notify(`Координати скопійовано: ${text}`)
      })
      .catch(() => {})
  }

  const uploadPhotos = useMutation({
    mutationFn: ({ locationId, files }) =>
      Promise.all(
        Array.from(files).map((file) =>
          api.post(
            `/worlds/${worldId}/locations/${locationId}/screenshots/`,
            { image: file },
            { headers: { 'Content-Type': 'multipart/form-data' } },
          ),
        ),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.locations(worldId) }),
    onError: (err) => {
      const data = err?.response?.data
      const msg =
        (Array.isArray(data) && data[0]) ||
        (Array.isArray(data?.image) && data.image[0]) ||
        data?.detail ||
        'Не вдалося завантажити фото'
      notify(msg)
    },
  })

  const deleteScreenshot = useMutation({
    mutationFn: ({ location, shot }) =>
      api.delete(`/worlds/${worldId}/locations/${location.id}/screenshots/${shot.id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.locations(worldId) }),
    onError: () => notify('Не вдалося видалити фото'),
  })

  const showMap = (focusId) => {
    if (section.modal) {
      panel.reset()
      setMap({ focusId })
    } else section.open({ map: { focusId } })
  }
  const createAt = (point) => {
    fromMap.current = true
    setMap(null)
    panel.create(point)
  }
  /** Закриває форму: на мапу, якщо відкривали звідти, інакше як завжди. */
  const leaveEditor = (usual, focusId) => {
    if (!fromMap.current) return usual()
    fromMap.current = false
    return showMap(focusId ?? null)
  }

  const saving = mutation.isPending || uploadPhotos.isPending
  const create = async (payload, files, onDone) => {
    if (saving) return
    let savedId
    try {
      const res = await mutation.mutateAsync(payload)
      savedId = res.data.id
    } catch {
      return // помилку вже показала мутація
    }
    if (files.length > 0 && savedId != null) {
      try {
        await uploadPhotos.mutateAsync({ locationId: savedId, files })
      } catch {
        notify('Локацію збережено, але фото не завантажились. Додай їх ще раз у її вікні')
      }
    }
    onDone(savedId)
  }

  const patchItem = useInlineSave({
    request: (id, patch) => api.patch(`/worlds/${worldId}/locations/${id}/`, patch),
    listKey: queryKeys.locations(worldId),
    alsoKeys: [queryKeys.world(worldId)],
  })

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <WindowHead>
        <div className={sharedStyles.sectionHeader}>
          <SectionHeading
            icon={<PlaceOutlinedIcon fontSize="small" />}
            title="Локації"
            count={locations.length}
          />
          <div className={sharedStyles.sectionActions}>
            {section.modal ? (
              <div className={sharedStyles.viewSwitch} role="group" aria-label="Вигляд">
                {[
                  ['Список', false],
                  ['Мапа', true],
                ].map(([label, isMap]) => (
                  <button
                    key={label}
                    type="button"
                    className={sharedStyles.viewBtn}
                    aria-pressed={Boolean(map) === isMap}
                    onClick={() => section.guard(() => (isMap ? showMap(null) : setMap(null)))}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <Tooltip title="Мапа світу">
                <IconButton
                  className={sharedStyles.expandIconBtn}
                  aria-label="Мапа світу"
                  onClick={() => showMap(null)}
                >
                  <MapIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {canEdit && (
              <SectionAddButton
                label="Нова локація"
                onClick={() =>
                  section.guard(() => {
                    setMap(null)
                    panel.create()
                  })
                }
              />
            )}
            <SectionExpandButton />
          </div>
        </div>

        {section.modal && !map && <LocationFilters filters={filters} onChange={setFilters} />}
      </WindowHead>

      {map ? (
        <Suspense fallback={<p className={sharedStyles.emptyMsg}>Розгортаємо мапу…</p>}>
          <WorldMap
            worldId={worldId}
            canEdit={canEdit}
            focusId={map.focusId}
            onOpenLocation={(id) => {
              setMap(null)
              panel.view(id)
            }}
            onCreate={createAt}
          />
        </Suspense>
      ) : (
        <ItemsView
          panel={panel}
          items={visibleLocations}
          allItems={locations}
          windowLabel="Локація"
          listClassName={styles.locGrid}
          emptyText={
            locations.length === 0
              ? `Світ ще не досліджений.${canEdit ? ' Додай першу локацію.' : ''}`
              : 'Нічого не знайдено.'
          }
          renderRow={(l, { open }) => (
            <LocationTile
              key={l.id}
              location={l}
              canEdit={canEdit}
              onOpen={open}
              onDelete={() => deleteLocation(l)}
              onCopyCoords={() => copyCoords(l)}
            />
          )}
          renderListRow={(l, row) => (
            <ListRow
              key={l.id}
              media={<img src={locationCover(l)} alt="" loading="lazy" />}
              title={l.name}
              meta={`${categoryLabel(l.category)} · ${l.x} ${l.y} ${l.z}`}
              {...row}
            />
          )}
          renderDetails={(l, { close }) => (
            <LocationDetails
              worldId={worldId}
              location={l}
              locations={locations}
              accent={accent}
              canEdit={canEdit}
              fields={
                <LocationEditor
                  worldId={worldId}
                  locations={locations}
                  initial={toForm(l)}
                  editingId={l.id}
                  onPatch={(patch) => patchItem(l.id, patch)}
                />
              }
              onShowOnMap={() => {
                if (!section.modal) close()
                showMap(l.id)
              }}
              onPatch={(patch) => patchItem(l.id, patch)}
              onDelete={() => {
                deleteLocation(l)
                close()
              }}
              onUpload={(file) => uploadPhotos.mutateAsync({ locationId: l.id, files: [file] })}
              onDeleteShot={(shot) => deleteScreenshot.mutate({ location: l, shot })}
            />
          )}
          renderEditor={({ initial, onDone, onCancel }) => (
            <LocationEditor
              worldId={worldId}
              locations={locations}
              accent={accent}
              initial={initial}
              saving={saving}
              onCancel={() => leaveEditor(onCancel)}
              onSave={(payload, files) =>
                create(payload, files, (id) => leaveEditor(() => onDone(id), id))
              }
            />
          )}
        />
      )}
    </div>
  )
}
