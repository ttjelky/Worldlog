import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button, IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Add as AddIcon, ChevronLeft as ChevronLeftIcon, ChevronRight as ChevronRightIcon, Search as SearchIcon, PlaceOutlined as PlaceOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import ExpandableCard, { useExpandableCard } from '../shared/ExpandableCard'
import { categoryLabel, locationCategories, useLocations } from '../shared/locationData'
import LocationDetails, { locationStock } from './LocationDetails'
import LocationEditor, { cleanLocationName, NewLocationCard } from './LocationEditor'
import { useCarousel } from './useCarousel'
import styles from './LocationsSection.module.css'

const empty = { name: '', description: '', x: 0, y: 0, z: 0, category: 'other' }
const CAROUSEL_PER_PAGE = 2
const CAROUSEL_INTERVAL = 10000

function LocationTile({ location: l, canEdit, onEdit, onDelete }) {
  const { open } = useExpandableCard()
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
        </div>
        {l.description && <div className={styles.desc}>{l.description}</div>}
      </div>
      <footer className={styles.locFooter}>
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
  const canEdit = userRole && userRole !== 'viewer'
  const undo = useUndo()
  const { notify } = useFeedback()

  const { data: locations = [] } = useLocations(worldId)

  // На ≤640px сітка 1-колонкова, тож карусель показує по 1 картці на слайд, щоб 2-гу не обрізало.
  const [isSingleCol, setIsSingleCol] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 640px)').matches
      : false,
  )
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const mq = window.matchMedia('(max-width: 640px)')
    const onChange = (e) => setIsSingleCol(e.matches)
    setIsSingleCol(mq.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  const perPage = isSingleCol ? 1 : CAROUSEL_PER_PAGE
  const isCarousel = !section.modal && locations.length > perPage
  const pageCount = Math.max(1, Math.ceil(locations.length / perPage))
  const { pos, realPage, instant, setPaused, step, jump } = useCarousel(
    pageCount,
    isCarousel,
    CAROUSEL_INTERVAL,
  )

  const modalLocations = locations.filter((l) => {
    if (catFilter && l.category !== catFilter) return false
    const q = search.trim().toLowerCase()
    if (section.modal && q) {
      return `${l.name || ''} ${l.description || ''}`.toLowerCase().includes(q)
    }
    return true
  })
  const visibleLocations = section.modal ? modalLocations : locations.slice(0, perPage)

  const chunks = useMemo(() => {
    const out = []
    for (let i = 0; i < locations.length; i += perPage) {
      out.push(locations.slice(i, i + perPage))
    }
    return out
  }, [locations, perPage])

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
    if (!file) return
    setPendingPhoto((prev) => {
      if (prev) URL.revokeObjectURL(prev.url)
      return { file, url: URL.createObjectURL(file) }
    })
    e.target.value = ''
  }

  const saveCreate = async (close) => {
    const name = cleanLocationName(form.name)
    if (!name || mutation.isPending || uploadPhotos.isPending) return
    try {
      const res = await mutation.mutateAsync({
        id: null,
        payload: {
          name,
          description: form.description || '',
          category: form.category,
          x: Number(form.x) || 0,
          y: Number(form.y) || 0,
          z: Number(form.z) || 0,
        },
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
        payload: {
          name,
          description: form.description || '',
          category: form.category,
          x: Number(form.x) || 0,
          y: Number(form.y) || 0,
          z: Number(form.z) || 0,
        },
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
      />
    </ExpandableCard>
  )

  return (
    <div
      className={`${sharedStyles.card} ${isCarousel ? styles.cardCarousel : ''}`}
      style={{ '--accent': accent }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<PlaceOutlinedIcon fontSize="small" />}
          title="Локації"
          count={locations.length}
        />
        <div className={styles.headerActions}>
          {isCarousel && (
            <div className={styles.carouselNav}>
              <button
                type="button"
                className={styles.carouselArrow}
                aria-label="Попередні локації"
                onClick={() => step(-1)}
              >
                <ChevronLeftIcon fontSize="small" />
              </button>
              <button
                type="button"
                className={styles.carouselArrow}
                aria-label="Наступні локації"
                onClick={() => step(1)}
              >
                <ChevronRightIcon fontSize="small" />
              </button>
            </div>
          )}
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
        className={`${sharedStyles.body} ${
          isCarousel
            ? styles.carouselBody
            : `${styles.locGrid} ${styles.gridFull} ${section.full ? styles.locGridWide : ''}`
        }`}
      >
        {canEdit && creating && (
          isCarousel ? (
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                width: 0,
                height: 0,
                overflow: 'hidden',
                pointerEvents: 'none',
              }}
            >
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
            </div>
          ) : (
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
          )
        )}
        {isCarousel ? (
          <div className={styles.carouselViewport}>
            <div
              className={styles.carouselTrack}
              style={{
                transform: `translateX(-${pos * 100}%)`,
                transition: instant ? 'none' : undefined,
              }}
            >
              {[chunks[pageCount - 1], ...chunks, chunks[0]].map((chunk, i) => (
                <div
                  key={i}
                  className={`${styles.locGrid} ${styles.carouselSlide}`}
                  aria-hidden={i !== pos}
                  inert={i !== pos}
                >
                  {chunk.map((l) => renderTile(l))}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <>
            {visibleLocations.map((l) => renderTile(l))}
            {visibleLocations.length === 0 && (
              <p className={sharedStyles.emptyMsg}>
                {locations.length === 0
                  ? 'Світ ще не досліджений. Додай першу локацію.'
                  : 'Нічого не знайдено.'}
              </p>
            )}
          </>
        )}
      </div>

      {isCarousel && (
        <div className={styles.carouselDots}>
          {Array.from({ length: pageCount }, (_, i) => (
            <button
              key={i}
              type="button"
              className={`${styles.carouselDot} ${
                i === realPage ? styles.carouselDotActive : ''
              }`}
              aria-label={`Сторінка ${i + 1} з ${pageCount}`}
              onClick={() => jump(i)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
