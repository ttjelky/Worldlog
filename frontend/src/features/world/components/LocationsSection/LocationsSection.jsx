import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  TextField,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import CloseIcon from '@mui/icons-material/Close'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import SearchIcon from '@mui/icons-material/Search'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import sharedStyles from '../shared/section.module.css'
import ExpandableCard, { useExpandableCard } from '../shared/ExpandableCard'
import { categoryLabel, locationCategories, useLocations } from '../shared/locationData'
import LocationDetails, { locationStock } from './LocationDetails'
import { cleanLocationName, COORD_KEYS, NewLocationCard } from './LocationEditor'
import { useCarousel } from './useCarousel'
import styles from './LocationsSection.module.css'

const empty = { name: '', description: '', x: 0, y: 0, z: 0, category: 'other' }
const CAROUSEL_PER_PAGE = 2
const CAROUSEL_INTERVAL = 10000

export default function LocationsSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const section = useExpandableCard()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(empty)
  const [pendingPhoto, setPendingPhoto] = useState(null)
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState(null)
  const attachInputRef = useRef(null)
  const coordInputs = useRef({})
  const formRef = useRef(null)
  const canEdit = userRole && userRole !== 'viewer'
  const undo = useUndo()
  const { notify } = useFeedback()

  const { data: locations = [] } = useLocations(worldId)

  const isCarousel = !section.modal && locations.length > CAROUSEL_PER_PAGE
  const pageCount = Math.max(1, Math.ceil(locations.length / CAROUSEL_PER_PAGE))
  const { pos, realPage, instant, setPaused, step, jump } = useCarousel(
    pageCount,
    isCarousel,
    CAROUSEL_INTERVAL,
  )

  const modalLocations = locations.filter((l) => {
    if (catFilter && l.category !== catFilter) return false
    const q = search.trim().toLowerCase()
    if (section.full && q) {
      return `${l.name || ''} ${l.description || ''}`.toLowerCase().includes(q)
    }
    return true
  })
  const visibleLocations = section.modal
    ? modalLocations
    : locations.slice(0, CAROUSEL_PER_PAGE)

  const chunks = useMemo(() => {
    const out = []
    for (let i = 0; i < locations.length; i += CAROUSEL_PER_PAGE) {
      out.push(locations.slice(i, i + CAROUSEL_PER_PAGE))
    }
    return out
  }, [locations])

  const mutation = useMutation({
    mutationFn: (payload) =>
      editing
        ? api.patch(`/worlds/${worldId}/locations/${editing.id}/`, payload)
        : api.post(`/worlds/${worldId}/locations/`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.locations(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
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
    setEditing(null)
    setForm(empty)
    setPendingPhoto(null)
    setCreating(true)
  }
  const discardCreate = () => {
    setCreating(false)
    setForm(empty)
    setPendingPhoto(null)
  }
  const saveCreate = async (close) => {
    const name = cleanLocationName(form.name)
    if (!name || mutation.isPending || uploadPhotos.isPending) return
    try {
      const res = await mutation.mutateAsync({
        name,
        description: form.description || '',
        category: form.category,
        x: Number(form.x) || 0,
        y: Number(form.y) || 0,
        z: Number(form.z) || 0,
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

  const openEdit = (l) => {
    setEditing(l)
    setForm({ ...l })
    setPendingPhoto(null)
    setOpen(true)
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
  const submit = async (e) => {
    e.preventDefault()
    try {
      const res = await mutation.mutateAsync({
        ...form,
        x: Number(form.x),
        y: Number(form.y),
        z: Number(form.z),
      })
      const locationId = editing ? editing.id : res.data.id
      if (pendingPhoto) {
        await uploadPhotos.mutateAsync({ locationId, files: [pendingPhoto.file] })
      }
      setEditing(null)
      setPendingPhoto(null)
      setOpen(false)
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
      expandedContent={({ close }) => (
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
      )}
    >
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
                  openEdit(l)
                }}
              >
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
              <IconButton
                className={styles.actionBtn}
                aria-label="Видалити локацію"
                onClick={(e) => {
                  e.stopPropagation()
                  deleteLocation(l)
                }}
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </>
          )}
        </footer>
      </article>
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
        <h3 className={sharedStyles.sectionTitle}>Локації ({locations.length})</h3>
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
          {canEdit && (
            <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={openNew}>
              Нова локація
            </Button>
          )}
        </div>
      </div>

      {section.full && (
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

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="sm"
        fullWidth
        slotProps={{
          paper: { className: sharedStyles.dialogPaper, style: { '--accent': accent } },
        }}
      >
        <form onSubmit={submit} ref={formRef}>
          <DialogTitle>Редагувати локацію</DialogTitle>
          <DialogContent>
            <div className={sharedStyles.formFields}>
              <div className={styles.titleRow}>
                <TextField
                  label="Назва"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  required
                  autoFocus
                  className={styles.titleField}
                />
                <input
                  ref={attachInputRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={addPendingPhoto}
                />
                <Button
                  size="small"
                  startIcon={<AddPhotoAlternateOutlinedIcon />}
                  onClick={() => attachInputRef.current?.click()}
                  title={pendingPhoto ? 'Замінити фото' : 'Додати фото'}
                >
                  {pendingPhoto ? 'Замінити фото' : 'Додати фото'}
                </Button>
              </div>
              <TextField
                label="Опис"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                multiline
                minRows={2}
              />
              <div className={styles.coordRow}>
                {COORD_KEYS.map((c, i) => (
                  <TextField
                    key={c}
                    label={c.toUpperCase()}
                    type="number"
                    value={form[c]}
                    onChange={(e) => setForm((f) => ({ ...f, [c]: e.target.value }))}
                    className={styles.coordField}
                    inputRef={(el) => {
                      coordInputs.current[c] = el
                    }}
                    onFocus={() => {
                      if (form[c] === 0 || form[c] === '0') {
                        setForm((f) => ({ ...f, [c]: '' }))
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter') return
                      e.preventDefault()
                      if (i < COORD_KEYS.length - 1) coordInputs.current[COORD_KEYS[i + 1]]?.focus()
                      else formRef.current?.requestSubmit()
                    }}
                  />
                ))}
              </div>
              <TextField
                label="Категорія"
                select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                {locationCategories.map(([v, label]) => (
                  <MenuItem key={v} value={v}>
                    {label}
                  </MenuItem>
                ))}
              </TextField>
              {pendingPhoto && (
                <div className={styles.attachPreviews}>
                  <div className={styles.attachPreview}>
                    <img src={pendingPhoto.url} alt="" />
                    <IconButton
                      size="small"
                      className={styles.attachRemove}
                      aria-label="Прибрати фото"
                      onClick={() => setPendingPhoto(null)}
                    >
                      <CloseIcon sx={{ fontSize: 14 }} />
                    </IconButton>
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
          <DialogActions className={sharedStyles.dialogActions}>
            <Button onClick={() => setOpen(false)} className={sharedStyles.dialogBtnCancel}>
              Скасувати
            </Button>
            <Button type="submit" className={sharedStyles.dialogBtnSubmit}>
              Зберегти
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </div>
  )
}
