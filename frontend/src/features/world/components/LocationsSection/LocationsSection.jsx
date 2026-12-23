import { useMemo, useState } from 'react'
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
import LocationDetails from './LocationDetails'
import LocationEditor from './LocationEditor'
import LocationFilters from './LocationFilters'
import LocationTile from './LocationTile'
import { empty, locationCover, toForm } from './locationMeta'
import styles from './LocationsSection.module.css'

const noFilters = { search: '', category: null, dimension: null, sort: 'name' }

export default function LocationsSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const section = useExpandableCard()
  const panel = useItemPanel({ empty, toForm })
  const [filters, setFilters] = useState(noFilters)
  const canEdit = userRole && userRole !== 'viewer'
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
    mutationFn: ({ id, payload }) =>
      id
        ? api.patch(`/worlds/${worldId}/locations/${id}/`, payload)
        : api.post(`/worlds/${worldId}/locations/`, payload),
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

  const saving = mutation.isPending || uploadPhotos.isPending
  const save = async (id, payload, files, onDone) => {
    if (saving) return
    let savedId
    try {
      const res = await mutation.mutateAsync({ id, payload })
      savedId = id ?? res.data.id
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
            {canEdit && <SectionAddButton label="Нова локація" onClick={() => panel.create()} />}
            <SectionExpandButton />
          </div>
        </div>

        {section.modal && <LocationFilters filters={filters} onChange={setFilters} />}
      </WindowHead>

      <ItemsView
        panel={panel}
        items={visibleLocations}
        windowLabel="Локація"
        listClassName={styles.locGrid}
        emptyText={
          locations.length === 0
            ? 'Світ ще не досліджений. Додай першу локацію.'
            : 'Нічого не знайдено.'
        }
        renderRow={(l, { open, edit }) => (
          <LocationTile
            key={l.id}
            location={l}
            canEdit={canEdit}
            onOpen={open}
            onEdit={edit}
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
        renderDetails={(l, { onEdit, close }) => (
          <LocationDetails
            worldId={worldId}
            location={l}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            onEdit={onEdit}
            onDelete={() => {
              deleteLocation(l)
              close()
            }}
            onUpload={(file) => uploadPhotos.mutateAsync({ locationId: l.id, files: [file] })}
            onDeleteShot={(shot) => deleteScreenshot.mutate({ location: l, shot })}
          />
        )}
        renderEditor={(l, { key, onDone, ...editor }) => (
          <LocationEditor
            key={key}
            worldId={worldId}
            locations={locations}
            accent={accent}
            saving={saving}
            editingId={editor.isNew ? null : l.id}
            existingPhotos={editor.isNew ? undefined : l.screenshots}
            onDeleteExistingPhoto={(shot) => deleteScreenshot.mutate({ location: l, shot })}
            onSave={(payload, files) => save(editor.isNew ? null : l.id, payload, files, onDone)}
            {...editor}
          />
        )}
      />
    </div>
  )
}
