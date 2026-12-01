import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import {
  ContentCopy as ContentCopyIcon,
  PlaceOutlined as PlaceOutlinedIcon,
  Search as SearchIcon,
} from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import { formatCoordsText } from '../../../../shared/utils/minecraft'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import ExpandableCard, { useExpandableCard } from '../shared/ExpandableCard'
import {
  categoryLabel,
  dimensionLabel,
  locationCategories,
  locationDimensions,
  useLocations,
} from '../shared/locationData'
import LocationDetails, { locationStock } from './LocationDetails'
import LocationEditor, { cleanLocationName, NewLocationCard } from './LocationEditor'
import styles from './LocationsSection.module.css'

const empty = { name: '', description: '', x: 0, y: 0, z: 0, dimension: 'overworld', category: 'other' }

function LocationTile({ location: l, canEdit, onEdit, onDelete, onCopyCoords }) {
  const { open } = useExpandableCard()
  const dim = l.dimension || 'overworld'
  return (
    <article className={styles.locTile}>
      <div className={styles.locThumbArea}>
        <img
          className={styles.locThumb}
          src={l.screenshots?.[0]?.image || locationStock(l.category)}
          alt={l.name}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className={styles.locBody}>
        <div className={styles.locTopRow}>
          <div className={styles.locName}>{l.name}</div>
          <span className={styles.catPill}>{categoryLabel(l.category)}</span>
        </div>
        <div className={styles.coords}>
          {l.x} {l.y} {l.z}
          {dim !== 'overworld' ? ` · ${dimensionLabel(dim)}` : ''}
        </div>
        {l.description && <div className={styles.desc}>{l.description}</div>}
      </div>
      <footer className={styles.locFooter}>
        <IconButton
          className={styles.actionBtn}
          aria-label="Скопіювати координати"
          title="Скопіювати координати"
          onClick={(e) => {
            e.stopPropagation()
            onCopyCoords(l)
          }}
        >
          <ContentCopyIcon fontSize="small" />
        </IconButton>
        {canEdit && (
          <>
            <IconButton
              className={styles.actionBtn}
              aria-label="Редагувати локацію"
              onClick={(e) => {
                e.stopPropagation()
                onEdit(l)
                open()
              }}
            >
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
            <IconButton
              className={styles.actionBtn}
              aria-label="Видалити локацію"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(l)
              }}
            >
              <DeleteOutlinedIcon fontSize="small" />
            </IconButton>
          </>
        )}
      </footer>
    </article>
  )
}

export default function LocationsSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const section = useExpandableCard()
  const [editingId, setEditingId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(empty)
  const [pendingPhoto, setPendingPhoto] = useState(null)
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState(null)
  const [dimFilter, setDimFilter] = useState(null)
  const [sortBy, setSortBy] = useState('name') // 'name' | 'newest' | 'distance'
  const canEdit = userRole && userRole !== 'viewer'
  const undo = useUndo()
  const { notify } = useFeedback()

  const { data: locations = [] } = useLocations(worldId)

  const visibleLocations = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = locations.filter((l) => {
      if (catFilter && l.category !== catFilter) return false
      if (dimFilter && (l.dimension || 'overworld') !== dimFilter) return false
      if (section.modal && q) {
        return `${l.name || ''} ${l.description || ''}`.toLowerCase().includes(q)
      }
      return true
    })
    if (!section.modal || sortBy === 'name') return filtered
    if (sortBy === 'newest') {
      return [...filtered].sort((a, b) => (b.id || 0) - (a.id || 0))
    }
    return [...filtered].sort(
      (a, b) => Math.hypot(a.x || 0, a.z || 0) - Math.hypot(b.x || 0, b.z || 0),
    )
  }, [locations, catFilter, dimFilter, search, section.modal, sortBy])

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
    navigator.clipboard?.writeText(text).then(() => {
      notify(`Координати скопійовано: ${text}`)
    }).catch(() => {})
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

  useEffect(
    () => () => {
      if (pendingPhoto) URL.revokeObjectURL(pendingPhoto.url)
    },
    [pendingPhoto],
  )

  const openNew = () => {
    setEditingId(null)
    setForm(empty)
    setPendingPhoto(null)
    setCreating(true)
  }
  const discardCreate = () => {
    setCreating(false)
    setForm(empty)
    setPendingPhoto(null)
  }
  const openEdit = (l) => {
    setCreating(false)
    setEditingId(l.id)
    setForm({
      name: l.name || '',
      description: l.description || '',
      x: l.x ?? 0,
      y: l.y ?? 0,
      z: l.z ?? 0,
      dimension: l.dimension || 'overworld',
      category: l.category || 'other',
    })
    setPendingPhoto(null)
  }
  const discardEdit = () => {
    setEditingId(null)
    setPendingPhoto(null)
  }

  const addPendingPhoto = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      notify('Потрібен файл зображення')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      notify('Файл занадто великий (макс. 5 МБ)')
      return
    }
    setPendingPhoto((prev) => {
      if (prev) URL.revokeObjectURL(prev.url)
      return { file, url: URL.createObjectURL(file) }
    })
  }

  const buildPayload = (name) => ({
    name,
    description: form.description || '',
    category: form.category,
    dimension: form.dimension || 'overworld',
    x: Math.round(Number(form.x) || 0),
    y: Math.round(Number(form.y) || 0),
    z: Math.round(Number(form.z) || 0),
  })

  const saveCreate = async (close) => {
    const name = cleanLocationName(form.name)
    if (!name || mutation.isPending || uploadPhotos.isPending) return
    try {
      const res = await mutation.mutateAsync({
        id: null,
        payload: buildPayload(name),
      })
      if (pendingPhoto) {
        await uploadPhotos.mutateAsync({ locationId: res.data.id, files: [pendingPhoto.file] })
      }
      discardCreate()
      close()
    } catch {
      // помилку вже оброблено в мутації
    }
  }

  const saveEdit = async () => {
    const name = cleanLocationName(form.name)
    if (!name || !editingId || mutation.isPending || uploadPhotos.isPending) return
    try {
      await mutation.mutateAsync({
        id: editingId,
        payload: buildPayload(name),
      })
      if (pendingPhoto) {
        await uploadPhotos.mutateAsync({ locationId: editingId, files: [pendingPhoto.file] })
      }
      discardEdit()
    } catch {
      // помилку вже оброблено в мутації
    }
  }

  const renderTile = (l) => (
    <ExpandableCard
      key={l.id}
      clickOpens
      showExpandBtn={false}
      className={styles.locTileWrap}
      onClose={discardEdit}
      expandedContent={({ close }) =>
        editingId === l.id ? (
          <LocationEditor
            worldId={worldId}
            accent={accent}
            form={form}
            setForm={setForm}
            saving={mutation.isPending || uploadPhotos.isPending}
            isNew={false}
            pendingPhoto={pendingPhoto}
            onPickPhoto={addPendingPhoto}
            onClearPhoto={() => setPendingPhoto(null)}
            onSave={saveEdit}
            onCancel={discardEdit}
          />
        ) : (
          <LocationDetails
            worldId={worldId}
            location={l}
            accent={accent}
            uploading={uploadPhotos.isPending}
            onEdit={() => openEdit(l)}
            onDelete={() => {
              deleteLocation(l)
              close()
            }}
            onUpload={(file) => uploadPhotos.mutateAsync({ locationId: l.id, files: [file] })}
            onDeleteShot={(shot) => deleteScreenshot.mutate({ location: l, shot })}
            canEdit={canEdit}
          />
        )
      }
    >
      <LocationTile
        location={l}
        canEdit={canEdit}
        onEdit={openEdit}
        onDelete={deleteLocation}
        onCopyCoords={copyCoords}
      />
    </ExpandableCard>
  )

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<PlaceOutlinedIcon fontSize="small" />}
          title="Локації"
          count={locations.length}
        />
        <div className={styles.headerActions}>
          {canEdit && <SectionAddButton label="Нова локація" onClick={openNew} />}
          <SectionExpandButton />
        </div>
      </div>

      {section.modal && (
        <>
          <div className={sharedStyles.searchWrap}>
            <SearchIcon className={sharedStyles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              className={sharedStyles.wideSearch}
              placeholder="Знайти локацію…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Пошук локації"
            />
          </div>
          <div className={styles.catChips} role="group" aria-label="Фільтр за виміром і сортування">
            {locationDimensions.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={dimFilter === value}
                className={`${styles.catChip} ${dimFilter === value ? styles.catChipActive : ''}`}
                onClick={() => setDimFilter(dimFilter === value ? null : value)}
              >
                {label}
              </button>
            ))}
            {[
              ['name', 'А–Я'],
              ['newest', 'Нові'],
              ['distance', 'Від 0, 0'],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                aria-pressed={sortBy === val}
                className={`${styles.catChip} ${sortBy === val ? styles.catChipActive : ''}`}
                onClick={() => setSortBy(val)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className={styles.catChips} role="group" aria-label="Фільтр за категорією">
            {locationCategories.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={catFilter === value}
                className={`${styles.catChip} ${catFilter === value ? styles.catChipActive : ''}`}
                onClick={() => setCatFilter(catFilter === value ? null : value)}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      <div
        className={`${sharedStyles.body} ${styles.locGrid} ${styles.gridFull} ${
          section.full ? styles.locGridWide : ''
        }`}
      >
        {canEdit && creating && (
          <NewLocationCard
            worldId={worldId}
            accent={accent}
            form={form}
            setForm={setForm}
            saving={mutation.isPending || uploadPhotos.isPending}
            pendingPhoto={pendingPhoto}
            onPickPhoto={addPendingPhoto}
            onClearPhoto={() => setPendingPhoto(null)}
            onSave={saveCreate}
            onDiscard={discardCreate}
          />
        )}
        {visibleLocations.map((l) => renderTile(l))}
        {visibleLocations.length === 0 && (
          <p className={sharedStyles.emptyMsg}>
            {locations.length === 0
              ? 'Світ ще не досліджений. Додай першу локацію.'
              : 'Нічого не знайдено.'}
          </p>
        )}
      </div>
    </div>
  )
}
