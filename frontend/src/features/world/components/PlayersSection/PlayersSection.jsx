import { useState } from 'react'
import PersonAddIcon from '@mui/icons-material/PersonAddAltOutlined'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { GroupOutlined as GroupOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useExpandableCard } from '../shared/expandableCardContext'
import SectionHeading, { SectionExpandButton } from '../shared/SectionHeading'
import WindowHead from '../shared/WindowHead'
import sharedStyles from '../shared/section.module.css'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useLocations } from '../shared/locationData'
import FilterBar, { FilterSelect } from '../shared/FilterBar'
import InlineAdd from '../shared/InlineAdd'
import { InlineChoice } from '../shared/InlinePicker'
import ItemsView from '../shared/ItemsView'
import { ListRow } from '../shared/SplitView'
import { useItemPanel } from '../shared/useItemPanel'
import { useOpenItem } from '../shared/openItem'
import { cacheCreated } from '../shared/cacheCreated'
import { useInlineSave } from '../shared/useInlineSave'
import {
  playerStatus,
  entityTypes,
  cleanName,
  getPlayerAvatarSrc,
  playerSummary,
  toForm,
} from './playerMeta'
import PlayerAvatar from './PlayerAvatar'
import PlayerDetails from './PlayerDetails'
import PlayerFields from './PlayerFields'
import PlayerRow, { StatusBadge } from './PlayerRow'
import styles from './PlayersSection.module.css'

export default function PlayersSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const panel = useItemPanel()
  useOpenItem(['player'], panel.view)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState(null)
  const [typeFilter, setTypeFilter] = useState(null)
  const section = useExpandableCard()
  const canEdit = userRole && userRole !== 'viewer'

  const { data: players = [] } = useQuery({
    queryKey: queryKeys.players(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/players/`).then((r) => r.data),
  })
  const { data: locations = [] } = useLocations(worldId)
  const visiblePlayers = players.filter((p) => {
    if (statusFilter && (p.status || 'alive') !== statusFilter) return false
    if (typeFilter && (p.entity_type || 'player') !== typeFilter) return false
    const q = search.trim().toLowerCase()
    if (q) {
      return `${p.nickname || ''} ${p.role_note || ''} ${p.faction || ''} ${p.minecraft_username || ''}`
        .toLowerCase()
        .includes(q)
    }
    return true
  })

  const { notify } = useFeedback()
  const mutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id
        ? api.patch(`/worlds/${worldId}/players/${id}/`, payload)
        : api.post(`/worlds/${worldId}/players/`, payload),
    onSuccess: ({ data }, { id }) => {
      if (!id) cacheCreated(qc, queryKeys.players(worldId), data)
      qc.invalidateQueries({ queryKey: queryKeys.players(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: (err) => {
      const data = err?.response?.data
      const msg =
        data?.nickname?.[0] ||
        data?.role_note?.[0] ||
        data?.avatar?.[0] ||
        data?.home_location?.[0] ||
        data?.detail ||
        'Не вдалося зберегти персонажа'
      notify(msg)
    },
  })

  const undo = useUndo()
  const deletePlayer = (p) =>
    undo.deleteItem({
      id: p.id,
      url: `/worlds/${worldId}/players/${p.id}/`,
      queryKeys: [queryKeys.players(worldId), queryKeys.world(worldId)],
      message: `Персонажа «${p.nickname}» видалено`,
      nouns: ['персонаж', 'персонажі', 'персонажів'],
    })

  const create = (values, onDone) => {
    if (mutation.isPending) return
    mutation.mutate(
      {
        payload: { nickname: cleanName(values.title), entity_type: values.entity_type },
      },
      { onSuccess: (res) => onDone(res?.data?.id) },
    )
  }

  const saveAvatar = (id, file) => {
    const payload = new FormData()
    if (file) payload.append('avatar', file)
    else payload.append('avatar_clear', 'true')
    mutation.mutate({ id, payload })
  }

  const patchItem = useInlineSave({
    request: (id, patch) => api.patch(`/worlds/${worldId}/players/${id}/`, patch),
    listKey: queryKeys.players(worldId),
    alsoKeys: [queryKeys.world(worldId)],
  })

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <WindowHead>
        <div className={sharedStyles.sectionHeader}>
          <SectionHeading
            icon={<GroupOutlinedIcon fontSize="small" />}
            title="Персонажі"
            count={players.length}
          />
          <div className={sharedStyles.sectionActions}>
            <SectionExpandButton />
          </div>
        </div>

        {section.modal && (
          <FilterBar
            search={search}
            onSearch={setSearch}
            placeholder="Знайти персонажа"
            active={[statusFilter, typeFilter].filter(Boolean).length}
          >
            <FilterSelect
              label="Статус"
              allLabel="Будь-який статус"
              value={statusFilter}
              onChange={setStatusFilter}
              options={Object.entries(playerStatus).map(([v, [, label]]) => [v, label])}
            />
            <FilterSelect
              label="Тип"
              allLabel="Гравці й NPC"
              value={typeFilter}
              onChange={setTypeFilter}
              options={Object.entries(entityTypes)}
            />
          </FilterBar>
        )}
      </WindowHead>

      <ItemsView
        panel={panel}
        items={visiblePlayers}
        allItems={players}
        composer={
          canEdit && (
            <InlineAdd
              label="Новий персонаж"
              maxLength={100}
              lead={
                <span className={styles.newAvatar}>
                  <PersonAddIcon fontSize="small" />
                </span>
              }
              defaults={{ entity_type: typeFilter || 'player' }}
              options={({ values, set }) => (
                <InlineChoice
                  accent={accent}
                  label="Тип персонажа"
                  value={values.entity_type}
                  active={values.entity_type !== 'player'}
                  options={Object.entries(entityTypes)}
                  onChange={set('entity_type')}
                />
              )}
              saving={mutation.isPending}
              onAdd={(values, onDone) => create(values, onDone)}
              onOpen={panel.openCreated}
            />
          )
        }
        windowLabel="Персонаж"
        emptyText={
          players.length === 0
            ? 'Тут поки нікого немає. Додай першого персонажа світу.'
            : 'Нічого не знайдено.'
        }
        renderRow={(p) => (
          <PlayerRow
            key={p.id}
            player={p}
            canEdit={canEdit}
            onOpen={() => section.open({ selected: p.id })}
            onDelete={() => deletePlayer(p)}
          />
        )}
        renderListRow={(p, row) => (
          <ListRow
            key={p.id}
            media={
              <PlayerAvatar
                src={getPlayerAvatarSrc(p)}
                name={p.nickname}
                dead={p.status === 'dead'}
              />
            }
            title={p.nickname}
            meta={playerSummary(p)}
            badge={<StatusBadge status={p.status} />}
            {...row}
          />
        )}
        renderDetails={(p, { close }) => (
          <PlayerDetails
            player={p}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            fields={
              <PlayerFields
                locations={locations}
                initial={toForm(p)}
                onPatch={(patch) => patchItem(p.id, patch)}
              />
            }
            onPatch={(patch) => patchItem(p.id, patch)}
            onAvatar={(file) => saveAvatar(p.id, file)}
            onDelete={() => {
              deletePlayer(p)
              close()
            }}
          />
        )}
      />
    </div>
  )
}
