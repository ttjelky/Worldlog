import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { IconButton } from '@mui/material'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import {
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
import LocationEditor, {
  cleanLocationName,
  MAX_LOCATION_PHOTOS,
  NewLocationCard,
  validateCoordValue,
} from './LocationEditor'
import styles from './LocationsSection.module.css'

const empty = {
  name: '',
  description: '',
  x: 0,
  y: 64,
  z: 0,
  dimension: 'overworld',
  category: 'other',
}

const isFormEqual = (a, b) =>
  String(a.name ?? '') === String(b.name ?? '') &&
  String(a.description ?? '') === String(b.description ?? '') &&
  String(a.x ?? '') === String(b.x ?? '') &&
  String(a.y ?? '') === String(b.y ?? '') &&
  String(a.z ?? '') === String(b.z ?? '') &&
  (a.dimension || 'overworld') === (b.dimension || 'overworld') &&
  (a.category || 'other') === (b.category || 'other')

function LocationTile({ location: l, canEdit, onEdit, onDelete, onCopyCoords }) {
  const { open } = useExpandableCard()
  const dim = l.dimension || 'overworld'
  return (
    <article className={styles.locTile}>
      <div className={styles.locThumbArea}>
        <img
          className={styles.locThumb}
          src={l.screenshots?.[0]?.image || locationStock(l.category, l.id, dim)}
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
                onEdit(l, { fromTile: true })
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
  const [pendingPhotos, setPendingPhotos] = useState([])
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState(null)
  const [dimFilter, setDimFilter] = useState(null)
  const [sortBy, setSortBy] = useState('name') // 'name' | 'newest' | 'distance'
  const canEdit = userRole && userRole !== 'viewer'
  const undo = useUndo()
  const { notify } = useFeedback()

  const initialFormRef = useRef(empty)
  const editFromTileRef = useRef(false)
  const photoSeqRef = useRef(0)
  const pendingPhotosRef = useRef(pendingPhotos)
  pendingPhotosRef.current = pendingPhotos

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

  const clearPendingPhotos = () => {
    pendingPhotosRef.current.forEach((p) => URL.revokeObjectURL(p.url))
    setPendingPhotos([])
  }

  useEffect(
    () => () => {
      pendingPhotosRef.current.forEach((p) => URL.revokeObjectURL(p.url))
    },
    [],
  )

  const openNew = () => {
    setEditingId(null)
    editFromTileRef.current = false
    initialFormRef.current = empty
    setForm(empty)
    clearPendingPhotos()
    setConfirmDiscard(false)
    setCreating(true)
  }

  const discardCreate = () => {
    setCreating(false)
    initialFormRef.current = empty
    setForm(empty)
    clearPendingPhotos()
    setConfirmDiscard(false)
  }

  const openEdit = (l, { fromTile = false } = {}) => {
    setCreating(false)
    setEditingId(l.id)
    editFromTileRef.current = fromTile
    const nextForm = {
      name: l.name || '',
      description: l.description || '',
      x: l.x ?? 0,
      y: l.y ?? 0,
      z: l.z ?? 0,
      dimension: l.dimension || 'overworld',
      category: l.category || 'other',
    }
    initialFormRef.current = nextForm
    setForm(nextForm)
    clearPendingPhotos()
    setConfirmDiscard(false)
  }

  const discardEdit = () => {
    setEditingId(null)
    editFromTileRef.current = false
    clearPendingPhotos()
    setConfirmDiscard(false)
  }

  const addPendingPhotos = (fileList, existingCount = 0) => {
    const incoming = Array.from(fileList || [])
    if (!incoming.length) return
    const remaining = Math.max(
      0,
      MAX_LOCATION_PHOTOS - existingCount - pendingPhotosRef.current.length,
    )
    if (remaining === 0) {
      notify(`Максимум ${MAX_LOCATION_PHOTOS} фото на локацію`)
      return
    }
    const accepted = []
    for (const file of incoming) {
      if (accepted.length >= remaining) {
        notify(`Додано лише ${remaining} фото (ліміт ${MAX_LOCATION_PHOTOS})`)
        break
      }
      if (!file.type.startsWith('image/')) {
        notify('Потрібен файл зображення')
        continue
      }
      if (file.size > 5 * 1024 * 1024) {
        notify('Файл занадто великий (макс. 5 МБ)')
        continue
      }
      photoSeqRef.current += 1
      accepted.push({
        id: `photo-${photoSeqRef.current}`,
        file,
        url: URL.createObjectURL(file),
      })
    }
    if (accepted.length > 0) {
      setPendingPhotos((prev) => [...prev, ...accepted])
    }
  }

  const removePendingPhoto = (index) => {
    setPendingPhotos((prev) => {
      const target = prev[index]
      if (target) URL.revokeObjectURL(target.url)
      return prev.filter((_, i) => i !== index)
    })
  }

  const isDirty = useMemo(
    () => !isFormEqual(form, initialFormRef.current) || pendingPhotos.length > 0,
    [form, pendingPhotos.length],
  )

  const buildPayload = (name) => ({
    name,
    description: form.description || '',
    category: form.category,
    dimension: form.dimension || 'overworld',
    x: validateCoordValue(form.x).num,
    y: validateCoordValue(form.y).num,
    z: validateCoordValue(form.z).num,
  })

  const saveCreate = async (close) => {
    const name = cleanLocationName(form.name)
    if (
      !name ||
      !validateCoordValue(form.x).valid ||
      !validateCoordValue(form.y).valid ||
      !validateCoordValue(form.z).valid ||
      mutation.isPending ||
      uploadPhotos.isPending
    ) {
      return
    }
    let createdId
    try {
      const res = await mutation.mutateAsync({
        id: null,
        payload: buildPayload(name),
      })
      createdId = res.data.id
    } catch {
      // помилку вже оброблено в мутації
      return
    }

    if (pendingPhotos.length > 0 && createdId != null) {
      try {
        await uploadPhotos.mutateAsync({
          locationId: createdId,
          files: pendingPhotos.map((p) => p.file),
        })
      } catch {
        notify('Локацію створено, але не вдалося завантажити фото — додайте їх у картці локації')
      }
    }
    discardCreate()
    close()
  }

  const saveEdit = async () => {
    const name = cleanLocationName(form.name)
    if (
      !name ||
      !editingId ||
      !validateCoordValue(form.x).valid ||
      !validateCoordValue(form.y).valid ||
      !validateCoordValue(form.z).valid ||
      mutation.isPending ||
      uploadPhotos.isPending
    ) {
      return
    }
    try {
      await mutation.mutateAsync({
        id: editingId,
        payload: buildPayload(name),
      })
    } catch {
      // помилку вже оброблено в мутації
      return
    }

    if (pendingPhotos.length > 0) {
      try {
        await uploadPhotos.mutateAsync({
          locationId: editingId,
          files: pendingPhotos.map((p) => p.file),
        })
      } catch {
        notify('Зміни збережено, але не вдалося завантажити нові фото')
      }
    }
    discardEdit()
  }

  const renderTile = (l) => {
    const isEditingThis = editingId === l.id
    return (
      <ExpandableCard
        key={l.id}
        clickOpens
        showExpandBtn={false}
        allowFullscreen={!isEditingThis}
        ariaLabel={isEditingThis ? `Редагування локації ${l.name}` : l.name}
        className={styles.locTileWrap}
        beforeClose={() => {
          if (isEditingThis && isDirty && !confirmDiscard) {
            setConfirmDiscard(true)
            return false
          }
          return true
        }}
        onClose={discardEdit}
        expandedContent={({ close }) =>
          isEditingThis ? (
            <LocationEditor
              worldId={worldId}
              accent={accent}
              form={form}
              setForm={setForm}
              saving={mutation.isPending || uploadPhotos.isPending}
              isNew={false}
              editingId={l.id}
              existingPhotos={l.screenshots || []}
              pendingPhotos={pendingPhotos}
              onAddPhotos={(files) => addPendingPhotos(files, (l.screenshots || []).length)}
              onRemovePendingPhoto={removePendingPhoto}
              onDeleteExistingPhoto={(shot) => deleteScreenshot.mutate({ location: l, shot })}
              onSave={saveEdit}
              onCancel={() => {
                if (isDirty) {
                  setConfirmDiscard(true)
                } else if (editFromTileRef.current) {
                  discardEdit()
                  close()
                } else {
                  discardEdit()
                }
              }}
              confirmDiscard={confirmDiscard}
              onDismissDiscard={() => setConfirmDiscard(false)}
              onConfirmDiscard={() => {
                if (editFromTileRef.current) {
                  discardEdit()
                  close()
                } else {
                  discardEdit()
                }
              }}
            />
          ) : (
            <LocationDetails
              worldId={worldId}
              location={l}
              accent={accent}
              uploading={uploadPhotos.isPending}
              onEdit={() => openEdit(l, { fromTile: false })}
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
  }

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

      {canEdit && creating && (
        <NewLocationCard
          worldId={worldId}
          accent={accent}
          form={form}
          setForm={setForm}
          saving={mutation.isPending || uploadPhotos.isPending}
          pendingPhotos={pendingPhotos}
          onAddPhotos={(files) => addPendingPhotos(files, 0)}
          onRemovePendingPhoto={removePendingPhoto}
          onSave={saveCreate}
          onDiscard={discardCreate}
          isDirty={isDirty}
          confirmDiscard={confirmDiscard}
          onRequestClose={() => setConfirmDiscard(true)}
          onDismissDiscard={() => setConfirmDiscard(false)}
        />
      )}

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
