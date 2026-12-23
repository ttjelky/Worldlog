import { useState } from 'react'
import AddLocationIcon from '@mui/icons-material/AddLocationAltOutlined'
import CloseIcon from '@mui/icons-material/Close'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import DeleteIcon from '@mui/icons-material/DeleteOutlined'
import EditIcon from '@mui/icons-material/EditOutlined'
import PentagonIcon from '@mui/icons-material/PentagonOutlined'
import RouteIcon from '@mui/icons-material/RouteOutlined'
import StraightenIcon from '@mui/icons-material/StraightenOutlined'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { formatTpCommand, parseMinecraftCoords } from '../../../../shared/utils/minecraft'
import { plural } from '../../../../shared/utils/plural'
import { fmtHistoryDate, typeLabels } from '../HistorySection/historyMeta'
import { locationCover } from '../LocationsSection/locationMeta'
import { dimensionLabel } from '../shared/locationData'
import SearchInput from '../shared/SearchInput'
import ui from '../shared/window.module.css'
import { categoryMeta, shapeColor, shapeColors } from './mapMeta'
import {
  clampCoord,
  directionTo,
  formatNumber,
  nearestTo,
  parseFlatCoords,
  pathLength,
  polygonArea,
  portalPoint,
  travelTimes,
} from './mapModel'
import styles from './WorldMap.module.css'

const blocks = (n) => `${formatNumber(n)} ${plural(Math.round(n), ['блок', 'блоки', 'блоків'])}`

function useCopy() {
  const { notify } = useFeedback()
  return (text) =>
    navigator.clipboard
      ?.writeText(text)
      .then(() => notify(`Скопійовано: ${text}`))
      .catch(() => {})
}

function PanelHead({ kicker, title, onClose }) {
  return (
    <div className={styles.panelHead}>
      <div>
        {kicker && <p className={ui.kicker}>{kicker}</p>}
        <h4 className={styles.panelTitle}>{title}</h4>
      </div>
      {onClose && (
        <button
          type="button"
          className={styles.closeBtn}
          aria-label="Назад до списку"
          onClick={onClose}
        >
          <CloseIcon fontSize="small" />
        </button>
      )}
    </div>
  )
}

function PlaceRow({ location, meta, onClick }) {
  const { Icon, color } = categoryMeta(location.category)
  return (
    <button type="button" className={styles.rowBtn} onClick={onClick}>
      <span className={styles.rowIcon} style={{ '--tone': color }}>
        <Icon fontSize="small" />
      </span>
      <span className={styles.rowBody}>
        <span className={styles.rowTitle}>{location.name}</span>
        <small>{meta}</small>
      </span>
    </button>
  )
}

function Nearby({ point, places, onShow }) {
  const near = nearestTo(point, places)
  if (near.length === 0) return null
  return (
    <section className={styles.block}>
      <h5 className={styles.blockTitle}>Поруч</h5>
      {near.map(({ place, distance }) => (
        <PlaceRow
          key={place.id}
          location={place}
          meta={
            distance < 1 ? 'на цьому ж місці' : `${blocks(distance)}, ${directionTo(point, place)}`
          }
          onClick={() => onShow(place)}
        />
      ))}
    </section>
  )
}

/** Координати з порталом в інший вимір і відстанню до точки 0, 0. */
function Coordinates({ point, y, dimension, onPortal }) {
  const copy = useCopy()
  const portal = portalPoint(point, dimension)
  return (
    <div className={ui.chips}>
      <button
        type="button"
        className={ui.chip}
        title="Скопіювати координати"
        onClick={() =>
          copy(y === undefined ? `${point.x} ${point.z}` : `${point.x} ${y} ${point.z}`)
        }
      >
        {point.x} {y !== undefined && `${y} `}
        {point.z}
        <ContentCopyIcon sx={{ fontSize: 14 }} />
      </button>
      {portal && (
        <button type="button" className={ui.chip} onClick={() => onPortal(point)}>
          {dimension === 'overworld' ? 'Портал у Незері' : 'Портал нагорі'}: {portal.x} {portal.z}
        </button>
      )}
    </div>
  )
}

/* ---------- Список ---------- */

function Browse({
  locations,
  here,
  shapes,
  dimension,
  hidden,
  onToggleCategory,
  onShowLocation,
  onShowShape,
  onShowSpot,
}) {
  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()
  const coords = parseFlatCoords(search) || parseMinecraftCoords(search)
  // Пошук дивиться в усі виміри, а без нього список показує лише цей
  const found = (query ? locations.filter((l) => l.name.toLowerCase().includes(query)) : here)
    .filter((l) => query || !hidden.has(categoryMeta(l.category).key))
    .map((l) => ({ l, distance: Math.hypot(l.x, l.z) }))
    .sort((a, b) => a.distance - b.distance)
  const foundShapes = shapes.filter((s) => !query || s.name.toLowerCase().includes(query))

  const categories = [...new Set(here.map((l) => categoryMeta(l.category).key))]
  const go = () => {
    if (coords) onShowSpot(coords)
    else if (found.length) onShowLocation(found[0].l)
  }

  return (
    <>
      <SearchInput
        className={styles.search}
        placeholder="Назва або координати"
        label="Знайти на мапі"
        value={search}
        onChange={setSearch}
        onKeyDown={(e) => e.key === 'Enter' && go()}
      />
      {coords && (
        <button type="button" className={ui.primary} onClick={go}>
          Перейти до {coords.x} {coords.z}
        </button>
      )}
      {!query && categories.length > 1 && (
        <div className={styles.legend} role="group" aria-label="Показати категорії">
          {categories.map((key) => {
            const { Icon, label, color } = categoryMeta(key)
            return (
              <button
                key={key}
                type="button"
                className={styles.legendChip}
                aria-pressed={!hidden.has(key)}
                style={{ '--tone': color }}
                onClick={() => onToggleCategory(key)}
              >
                <Icon sx={{ fontSize: 16 }} />
                {label}
              </button>
            )
          })}
        </div>
      )}
      <div className={styles.rows}>
        {found.map(({ l, distance }) => (
          <PlaceRow
            key={l.id}
            location={l}
            meta={
              (l.dimension || 'overworld') === dimension
                ? `${l.x} ${l.z}, ${blocks(distance)} від центру`
                : `${dimensionLabel(l.dimension)}, ${l.x} ${l.z}`
            }
            onClick={() => onShowLocation(l)}
          />
        ))}
        {foundShapes.map((s) => (
          <button key={s.id} type="button" className={styles.rowBtn} onClick={() => onShowShape(s)}>
            <span className={styles.rowIcon} style={{ '--tone': shapeColor(s.color) }}>
              {s.kind === 'area' ? (
                <PentagonIcon fontSize="small" />
              ) : (
                <RouteIcon fontSize="small" />
              )}
            </span>
            <span className={styles.rowBody}>
              <span className={styles.rowTitle}>{s.name}</span>
              <small>{shapeSize(s)}</small>
            </span>
          </button>
        ))}
      </div>
      {query && !coords && found.length === 0 && foundShapes.length === 0 && (
        <p className={styles.hint}>Нічого не знайдено.</p>
      )}
    </>
  )
}

const shapeSize = ({ kind, points }) =>
  kind === 'area' ? `${formatNumber(polygonArea(points))} бл²` : blocks(pathLength(points))

/* ---------- Вибране ---------- */

function LocationCard({ location, props }) {
  const copy = useCopy()
  const { label } = categoryMeta(location.category)
  const people = props.residents.get(location.id) || []
  const events = props.eventsAt.get(location.id) || []
  return (
    <>
      <img className={styles.cover} src={locationCover(location)} alt="" />
      <PanelHead kicker={label} title={location.name} onClose={props.onClose} />
      <Coordinates
        point={location}
        y={location.y}
        dimension={props.dimension}
        onPortal={props.onPortal}
      />
      {people.length > 0 && (
        <p className={styles.text}>
          {people.length === 1 ? 'Тут живе' : 'Тут живуть'}{' '}
          {people.map((p) => p.nickname).join(', ')}
        </p>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={ui.primary}
          onClick={() => props.onOpenLocation(location.id)}
        >
          Відкрити локацію
        </button>
        <button type="button" className={ui.quiet} onClick={() => props.onMeasureFrom(location)}>
          <StraightenIcon fontSize="small" />
          Виміряти звідси
        </button>
        <button
          type="button"
          className={ui.quiet}
          onClick={() =>
            copy(formatTpCommand(location.x, location.y, location.z, '@p', props.dimension))
          }
        >
          <ContentCopyIcon fontSize="small" />
          Команда /tp
        </button>
      </div>
      {events.length > 0 && (
        <section className={styles.block}>
          <h5 className={styles.blockTitle}>Тут сталося</h5>
          {events.map((e) => (
            <button
              key={e.id}
              type="button"
              className={styles.rowBtn}
              onClick={() => props.onShowEvent(e.id)}
            >
              <span className={styles.rowBody}>
                <span className={styles.rowTitle}>{e.title}</span>
                <small>{fmtHistoryDate(e.date)}</small>
              </span>
            </button>
          ))}
        </section>
      )}
      <Nearby
        point={location}
        places={props.here.filter((l) => l.id !== location.id)}
        onShow={props.onShowLocation}
      />
    </>
  )
}

function EventCard({ event, props }) {
  return (
    <>
      {event.image_url && <img className={styles.cover} src={event.image_url} alt="" />}
      <PanelHead
        kicker={`${typeLabels[event.event_type] || typeLabels.other}, ${fmtHistoryDate(event.date)}`}
        title={event.title}
        onClose={props.onClose}
      />
      <Coordinates
        point={event}
        y={event.coordinates.y}
        dimension={props.dimension}
        onPortal={props.onPortal}
      />
      {event.description && <p className={styles.text}>{event.description}</p>}
      {event.participants_list?.length > 0 && (
        <p className={styles.hint}>Учасники: {event.participants_list.join(', ')}</p>
      )}
      <Nearby point={event} places={props.here} onShow={props.onShowLocation} />
    </>
  )
}

function SpotCard({ point, props }) {
  return (
    <>
      <PanelHead kicker="Точка на мапі" title={`${point.x}, ${point.z}`} onClose={props.onClose} />
      <Coordinates point={point} dimension={props.dimension} onPortal={props.onPortal} />
      <div className={styles.actions}>
        {props.canEdit && (
          <button type="button" className={ui.primary} onClick={() => props.onCreate(point)}>
            <AddLocationIcon fontSize="small" />
            Нова локація тут
          </button>
        )}
        <button type="button" className={ui.quiet} onClick={() => props.onMeasureFrom(point)}>
          <StraightenIcon fontSize="small" />
          Виміряти звідси
        </button>
      </div>
      <Nearby point={point} places={props.here} onShow={props.onShowLocation} />
    </>
  )
}

function Measurements({ kind, points, dimension }) {
  if (kind === 'area') {
    const perimeter = pathLength([...points, points[0]])
    return (
      <dl className={styles.facts}>
        <dt>Площа</dt>
        <dd>{formatNumber(polygonArea(points))} бл²</dd>
        <dt>Межа</dt>
        <dd>{blocks(perimeter)}</dd>
      </dl>
    )
  }
  const length = pathLength(points)
  return (
    <dl className={styles.facts}>
      <dt>Довжина</dt>
      <dd>{blocks(length)}</dd>
      {length > 0 &&
        travelTimes(length, dimension).map(([label, time]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{time}</dd>
          </div>
        ))}
    </dl>
  )
}

function ShapeCard({ shape, props }) {
  return (
    <>
      <PanelHead
        kicker={shape.kind === 'area' ? 'Землі' : 'Дорога'}
        title={shape.name}
        onClose={props.onClose}
      />
      <Measurements kind={shape.kind} points={shape.points} dimension={props.dimension} />
      {props.canEdit && (
        <div className={styles.actions}>
          <button type="button" className={ui.primary} onClick={() => props.onEditShape(shape)}>
            <EditIcon fontSize="small" />
            Редагувати
          </button>
          <button type="button" className={ui.quiet} onClick={() => props.onDeleteShape(shape)}>
            <DeleteIcon fontSize="small" />
            Видалити
          </button>
        </div>
      )}
    </>
  )
}

/* ---------- Інструменти ---------- */

function DraftCard({ draft, props }) {
  const area = draft.kind === 'area'
  const enough = draft.points.length >= (area ? 3 : 2)
  if (draft.stage === 'draw') {
    return (
      <>
        <PanelHead title={area ? 'Обвести землі' : 'Лінійка'} onClose={props.onDraftCancel} />
        {enough ? (
          <Measurements kind={draft.kind} points={draft.points} dimension={props.dimension} />
        ) : (
          <p className={styles.text}>
            {area
              ? 'Став точки по межі: щонайменше три.'
              : 'Натисни на мапі дві точки або більше. Клік по локації ставить точку рівно в неї.'}
          </p>
        )}
        <div className={styles.actions}>
          {props.canEdit && (
            <button
              type="button"
              className={ui.primary}
              disabled={!enough}
              onClick={() => props.onDraftChange({ stage: 'edit' })}
            >
              {area ? 'Зберегти землі' : 'Зберегти як дорогу'}
            </button>
          )}
          {draft.points.length > 0 && (
            <button
              type="button"
              className={ui.quiet}
              onClick={() => props.onDraftChange({ points: draft.points.slice(0, -1) })}
            >
              Прибрати останню точку
            </button>
          )}
        </div>
      </>
    )
  }
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault()
        if (draft.name.trim() && !props.saving) props.onDraftSave()
      }}
    >
      <PanelHead
        title={draft.id ? draft.name || 'Без назви' : area ? 'Нові землі' : 'Нова дорога'}
      />
      <label className={ui.field}>
        <span className={ui.label}>Назва</span>
        <input
          className={ui.input}
          autoFocus
          maxLength={120}
          placeholder={area ? 'Королівство Півночі' : 'Північний тракт'}
          value={draft.name}
          onChange={(e) => props.onDraftChange({ name: e.target.value })}
        />
      </label>
      <div className={ui.field}>
        <span className={ui.label}>Колір</span>
        <div className={styles.swatches} role="group" aria-label="Колір">
          {shapeColors.map(([id, label, color]) => (
            <button
              key={id}
              type="button"
              className={styles.swatchBtn}
              aria-label={label}
              title={label}
              aria-pressed={draft.color === id}
              style={{ '--tone': color }}
              onClick={() => props.onDraftChange({ color: id })}
            />
          ))}
        </div>
      </div>
      <Measurements kind={draft.kind} points={draft.points} dimension={props.dimension} />
      <p className={styles.hint}>
        Тягни точки, щоб змінити лінію. Маленька точка посередині додає нову, подвійний клік
        прибирає.
      </p>
      <div className={styles.actions}>
        <button type="submit" className={ui.primary} disabled={!draft.name.trim() || props.saving}>
          Зберегти
        </button>
        <button type="button" className={ui.quiet} onClick={props.onDraftCancel}>
          Скасувати
        </button>
      </div>
    </form>
  )
}

function PlacingCard({ placing, props }) {
  const fields = [
    ['x', 'X лівого верхнього кута'],
    ['z', 'Z лівого верхнього кута'],
    ['width', 'Ширина в блоках'],
  ]
  // Поки число дописують, у полі може стояти порожньо чи мінус
  const [typed, setTyped] = useState({})
  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault()
        if (!props.saving) props.onPlacingSave()
      }}
    >
      <PanelHead title="Картинка під мапою" />
      <p className={styles.text}>
        Перетягни картинку на місце, а за кут праворуч унизу зміни розмір. Знаєш точні координати?
        Впиши їх.
      </p>
      {fields.map(([key, label]) => (
        <label key={key} className={ui.field}>
          <span className={ui.label}>{label}</span>
          <input
            type="number"
            step="1"
            className={ui.input}
            value={typed[key] ?? Math.round(placing[key])}
            onChange={(e) => {
              const { value } = e.target
              setTyped({ [key]: value })
              const n = Number(value)
              if (value === '' || !Number.isFinite(n) || (key === 'width' && n < 1)) return
              props.onPlacingChange({ [key]: clampCoord(n) })
            }}
            onBlur={() => setTyped({})}
          />
        </label>
      ))}
      <div className={styles.actions}>
        <button type="submit" className={ui.primary} disabled={props.saving}>
          {props.saving ? 'Збереження…' : 'Зберегти'}
        </button>
        <button type="button" className={ui.quiet} onClick={props.onPlacingCancel}>
          Скасувати
        </button>
      </div>
    </form>
  )
}

/** Бічна панель: список місць, вибране на мапі або форма того, що малюють. */
export default function MapPanel(props) {
  const { selection, draft, placing } = props
  let content
  if (placing) content = <PlacingCard placing={placing} props={props} />
  else if (draft) content = <DraftCard draft={draft} props={props} />
  else if (selection?.type === 'location') {
    content = <LocationCard location={selection.item} props={props} />
  } else if (selection?.type === 'event') {
    content = <EventCard event={selection.item} props={props} />
  } else if (selection?.type === 'shape') {
    content = <ShapeCard shape={selection.item} props={props} />
  } else if (selection?.type === 'spot') {
    content = <SpotCard point={selection} props={props} />
  } else if (selection?.type === 'group') {
    content = (
      <>
        <PanelHead title="На одному місці" onClose={props.onClose} />
        <div className={styles.rows}>
          {selection.items.map((item) =>
            item.type === 'event' ? (
              <button
                key={item.key}
                type="button"
                className={styles.rowBtn}
                onClick={() => props.onShowEvent(item.id)}
              >
                <span className={styles.rowBody}>
                  <span className={styles.rowTitle}>{item.title}</span>
                  <small>{fmtHistoryDate(item.date)}</small>
                </span>
              </button>
            ) : (
              <PlaceRow
                key={item.key}
                location={item}
                meta={`${item.x} ${item.y} ${item.z}`}
                onClick={() => props.onShowLocation(item)}
              />
            ),
          )}
        </div>
      </>
    )
  } else content = <Browse {...props} />

  return (
    <aside className={styles.panel} aria-label="Подробиці мапи">
      {content}
    </aside>
  )
}
