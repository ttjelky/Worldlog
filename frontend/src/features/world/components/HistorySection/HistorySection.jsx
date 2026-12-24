import { useCallback, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import DownloadIcon from '@mui/icons-material/FileDownloadOutlined'
import AddIcon from '@mui/icons-material/Add'
import { Collapse } from '@mui/material'
import StarIcon from '@mui/icons-material/Star'
import { History as HistoryIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { shiftedLocal, todayLocal } from '../../../../shared/utils/dates'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useExpandableCard } from '../shared/expandableCardContext'
import SectionHeading, { SectionExpandButton } from '../shared/SectionHeading'
import WindowHead from '../shared/WindowHead'
import sharedStyles from '../shared/section.module.css'
import FilterBar, { FilterSelect } from '../shared/FilterBar'
import { MoreMenu } from '../shared/ItemActions'
import InlineAdd from '../shared/InlineAdd'
import { InlineChoice, InlineDate } from '../shared/InlinePicker'
import ItemsView from '../shared/ItemsView'
import { ListRow } from '../shared/SplitView'
import { useItemPanel } from '../shared/useItemPanel'
import { useOpenItem } from '../shared/openItem'
import { useInlineSave } from '../shared/useInlineSave'
import ui from '../shared/window.module.css'
import { useLocations } from '../shared/locationData'
import EpochHeader from './EpochHeader'
import { CloseEpochWindow, EpochWindow } from './EpochWindows'
import EventDetails from './EventDetails'
import EventFields from './EventFields'
import EventRow, { EventDate, ImportantMark } from './EventRow'
import {
  TITLE_MAX,
  emptyEventForm,
  eventPayload,
  eventTypes,
  toForm,
  typeColors,
  typeLabels,
} from './historyMeta'
import { exportHistoryMarkdown } from './exportHistoryMarkdown'
import { useHistoryMutations } from './useHistoryMutations'
import styles from './HistorySection.module.css'

const byTime = (a, b) =>
  String(a.date || '').localeCompare(String(b.date || '')) ||
  (a.game_day ?? 0) - (b.game_day ?? 0) ||
  (a.id ?? 0) - (b.id ?? 0)

export default function HistorySection({ worldId, accent, userRole }) {
  const section = useExpandableCard()
  const empty = useMemo(() => emptyEventForm(), [])
  const panel = useItemPanel()
  useOpenItem(['event'], panel.view)
  // Розділ, у який додають подію з його меню
  const [addTo, setAddTo] = useState(null)
  const [epochFilter, setEpochFilter] = useState(null)
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState(null)
  const [newestFirst, setNewestFirst] = useState(true)
  const [importantOnly, setImportantOnly] = useState(false)
  const [epochWindow, setEpochWindow] = useState(null) // { epoch } | { closing } | null
  const canEdit = Boolean(userRole) && userRole !== 'viewer'
  const { notify } = useFeedback()
  const undo = useUndo()

  const { data: events = [], isLoading: eventsLoading } = useQuery({
    queryKey: queryKeys.history(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/history/`).then((r) => r.data),
  })
  const { data: epochs = [] } = useQuery({
    queryKey: queryKeys.epochs(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/epochs/`).then((r) => r.data),
  })
  const { data: locations = [] } = useLocations(worldId)
  const { data: players = [] } = useQuery({
    queryKey: queryKeys.players(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/players/`).then((r) => r.data),
  })

  const { mutation, imageMutation, deleteImageMutation, epochMutation, epochCloseMutation } =
    useHistoryMutations(worldId)

  const deleteEvent = (h) =>
    undo.deleteItem({
      id: h.id,
      url: `/worlds/${worldId}/history/${h.id}/`,
      queryKeys: [queryKeys.history(worldId), queryKeys.epochs(worldId), queryKeys.world(worldId)],
      message: `Подію «${h.title}» видалено`,
      nouns: ['подія', 'події', 'подій'],
    })
  const deleteEpoch = (e) =>
    undo.deleteItem({
      id: e.id,
      url: `/worlds/${worldId}/epochs/${e.id}/`,
      queryKeys: [queryKeys.epochs(worldId), queryKeys.history(worldId), queryKeys.world(worldId)],
      message: `Розділ «${e.name}» видалено`,
      nouns: ['розділ', 'розділи', 'розділів'],
    })

  const activeEpoch = epochs.find((e) => e.is_active) || null
  const sortedEpochs = useMemo(
    () => [...epochs].sort((a, b) => new Date(a.start_date) - new Date(b.start_date)),
    [epochs],
  )
  const epochNames = useMemo(() => new Map(epochs.map((e) => [e.id, e.name])), [epochs])

  const hasFilters = Boolean(epochFilter || typeFilter || importantOnly || search.trim())

  // Розділи з подіями у хронологічному порядку
  const chapters = useMemo(() => {
    const q = search.trim().toLowerCase()
    const matching = events
      .filter(
        (e) =>
          (!epochFilter || String(e.epoch) === epochFilter) &&
          (!typeFilter || e.event_type === typeFilter) &&
          (!importantOnly || e.is_important) &&
          (!q ||
            [e.title, e.description, ...(e.participants_list || []), e.date, e.game_day]
              .join(' ')
              .toLowerCase()
              .includes(q)),
      )
      .sort(byTime)
    const known = new Set(sortedEpochs.map((e) => e.id))
    return [
      ...sortedEpochs.map((epoch) => ({
        epoch,
        events: matching.filter((e) => e.epoch === epoch.id),
      })),
      { epoch: null, events: matching.filter((e) => !known.has(e.epoch)) },
    ].filter((c) => c.events.length > 0 || (c.epoch && !hasFilters))
  }, [events, sortedEpochs, epochFilter, typeFilter, importantOnly, search, hasFilters])

  const shownChapters = useMemo(
    () =>
      newestFirst
        ? [...chapters].reverse().map((c) => ({ ...c, events: [...c.events].reverse() }))
        : chapters,
    [chapters, newestFirst],
  )
  const boardEvents = useMemo(() => [...events].sort((a, b) => byTime(b, a)), [events])
  const windowEvents = shownChapters.flatMap((c) => c.events)

  // Швидка подія йде у вибраний у меню розділ, у відкритий фільтром або в той, що триває
  const quickEpoch = addTo?.id ?? (epochFilter ? Number(epochFilter) : (activeEpoch?.id ?? ''))
  const onComposerExpanded = useCallback((expanded) => {
    if (!expanded) setAddTo(null)
  }, [])

  const create = (payload, onDone) => {
    if (mutation.isPending) return
    mutation.mutate(payload, { onSuccess: ({ data }) => onDone(data?.id) })
  }

  const copyCoords = (coords) => {
    if (!coords) return
    navigator.clipboard
      ?.writeText(`${coords.x} ${coords.y} ${coords.z}`)
      .then(() => notify('Координати скопійовано'))
      .catch(() => notify('Не вдалося скопіювати'))
  }

  const patchItem = useInlineSave({
    request: (id, patch) => api.patch(`/worlds/${worldId}/history/${id}/`, patch),
    listKey: queryKeys.history(worldId),
    alsoKeys: [queryKeys.epochs(worldId), queryKeys.world(worldId)],
  })

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <WindowHead>
        <div className={sharedStyles.sectionHeader}>
          <SectionHeading
            icon={<HistoryIcon fontSize="small" />}
            title="Історія світу"
            count={events.length}
          />
          <div className={sharedStyles.sectionActions}>
            {section.modal && (
              <MoreMenu
                label="Ще дії з історією"
                actions={[
                  ...(canEdit
                    ? [
                        {
                          label: 'Новий розділ',
                          icon: <AddIcon fontSize="small" />,
                          onClick: () => setEpochWindow({ epoch: null }),
                        },
                      ]
                    : []),
                  ...(events.length > 0
                    ? [
                        {
                          label: 'Завантажити як Markdown',
                          icon: <DownloadIcon fontSize="small" />,
                          onClick: () => exportHistoryMarkdown(chapters, worldId),
                        },
                      ]
                    : []),
                ]}
              />
            )}
            <SectionExpandButton />
          </div>
        </div>

        {section.modal ? (
          <>
            <FilterBar
              search={search}
              onSearch={setSearch}
              placeholder="Знайти подію"
              active={[epochFilter, typeFilter, importantOnly].filter(Boolean).length}
            >
              {epochs.length > 0 && (
                <FilterSelect
                  label="Розділ"
                  allLabel="Усі розділи"
                  value={epochFilter}
                  onChange={setEpochFilter}
                  options={sortedEpochs.map((e) => [String(e.id), e.name])}
                />
              )}
              <FilterSelect
                label="Тип події"
                allLabel="Усі типи"
                value={typeFilter}
                onChange={setTypeFilter}
                options={eventTypes}
              />
              <FilterSelect
                label="Порядок"
                value={newestFirst ? 'new' : 'old'}
                onChange={(v) => setNewestFirst(v === 'new')}
                options={[
                  ['new', 'Спочатку нові'],
                  ['old', 'Спочатку давні'],
                ]}
              />
              <button
                type="button"
                className={`${ui.chip} ${styles.importantFilter}`}
                aria-pressed={importantOnly}
                onClick={() => setImportantOnly((v) => !v)}
              >
                <StarIcon sx={{ fontSize: 15 }} />
                Важливі
              </button>
            </FilterBar>
            <Collapse in={hasFilters && events.length > 0} className={ui.collapse}>
              <p className={styles.stats}>
                Знайдено {windowEvents.length} з {events.length}
              </p>
            </Collapse>
          </>
        ) : (
          events.length > 0 &&
          activeEpoch && <p className={styles.anchor}>Зараз триває: {activeEpoch.name}</p>
        )}
      </WindowHead>

      <ItemsView
        panel={panel}
        items={section.modal ? windowEvents : boardEvents}
        allItems={events}
        composer={
          canEdit && (
            <InlineAdd
              label={addTo ? `Нова подія в розділі «${addTo.name}»` : 'Нова подія'}
              focusKey={addTo}
              onExpandedChange={onComposerExpanded}
              maxLength={TITLE_MAX}
              lead={(values) => <EventDate date={values.date} />}
              defaults={{ date: todayLocal(), event_type: typeFilter || 'other' }}
              options={({ values, set }) => (
                <>
                  <InlineDate
                    accent={accent}
                    label="Дата події"
                    value={values.date}
                    active={values.date !== todayLocal()}
                    presets={[
                      [todayLocal(), 'Сьогодні'],
                      [shiftedLocal(-1), 'Вчора'],
                    ]}
                    onChange={set('date')}
                  />
                  <InlineChoice
                    accent={accent}
                    label="Тип події"
                    value={values.event_type}
                    active={values.event_type !== 'other'}
                    options={eventTypes.map(([v, label]) => [v, label, typeColors[v]])}
                    onChange={set('event_type')}
                  />
                </>
              )}
              saving={mutation.isPending}
              onAdd={(values, onDone) =>
                create(eventPayload({ ...empty, ...values, epoch: quickEpoch }), onDone)
              }
              onOpen={panel.openCreated}
            />
          )
        }
        groups={shownChapters.map((c) => ({
          key: c.epoch?.id ?? 'none',
          items: c.events,
          header: (c.epoch || epochs.length > 0) && (
            <EpochHeader
              epoch={c.epoch}
              isEmpty={c.events.length === 0}
              showDescription={Boolean(epochFilter)}
              canEdit={canEdit}
              onAddEvent={() => setAddTo({ id: c.epoch.id, name: c.epoch.name })}
              onEdit={() => setEpochWindow({ epoch: c.epoch })}
              onFinish={() => setEpochWindow({ closing: c.epoch })}
              onDelete={() => deleteEpoch(c.epoch)}
            />
          ),
        }))}
        windowLabel="Подія"
        emptyText={
          eventsLoading
            ? 'Завантаження історії…'
            : events.length === 0
              ? `Літопис порожній.${canEdit ? ' Запиши першу подію світу.' : ''}`
              : 'Нічого не знайдено.'
        }
        renderRow={(h, { open }) => (
          <EventRow
            key={h.id}
            event={h}
            worldId={worldId}
            locations={locations}
            canEdit={canEdit}
            onOpen={open}
            onDelete={() => deleteEvent(h)}
          />
        )}
        renderListRow={(h, row) => (
          <ListRow
            key={h.id}
            media={<EventDate date={h.date} />}
            title={h.title}
            meta={typeLabels[h.event_type] + (h.game_day != null ? `, день ${h.game_day}` : '')}
            badge={h.is_important && <ImportantMark />}
            {...row}
          />
        )}
        renderDetails={(h, { close }) => (
          <EventDetails
            event={h}
            epochName={section.modal ? null : epochNames.get(h.epoch)}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            photoBusy={imageMutation.isPending || deleteImageMutation.isPending}
            onCopyCoords={copyCoords}
            onUploadPhoto={(file) => imageMutation.mutate({ id: h.id, file })}
            onPatch={(patch) => patchItem(h.id, patch)}
            onDeletePhoto={() => deleteImageMutation.mutate(h.id)}
            fields={
              <EventFields
                initial={toForm(h)}
                epochs={sortedEpochs}
                players={players}
                onPatch={(patch) => patchItem(h.id, patch)}
              />
            }
            onDelete={() => {
              deleteEvent(h)
              close()
            }}
          />
        )}
      />

      {epochWindow && !epochWindow.closing && (
        <EpochWindow
          epoch={epochWindow.epoch}
          accent={accent}
          saving={epochMutation.isPending}
          onClose={() => setEpochWindow(null)}
          onSave={(payload, close) =>
            epochMutation.mutate({ id: epochWindow.epoch?.id, payload }, { onSuccess: close })
          }
        />
      )}
      {epochWindow?.closing && (
        <CloseEpochWindow
          epoch={epochWindow.closing}
          accent={accent}
          saving={epochCloseMutation.isPending}
          onClose={() => setEpochWindow(null)}
          onSave={(name, close) =>
            epochCloseMutation.mutate({ id: epochWindow.closing.id, name }, { onSuccess: close })
          }
        />
      )}
    </div>
  )
}
