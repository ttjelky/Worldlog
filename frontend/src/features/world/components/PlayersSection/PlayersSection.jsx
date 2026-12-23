import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { GroupOutlined as GroupOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useExpandableCard } from '../shared/expandableCardContext'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import WindowHead from '../shared/WindowHead'
import sharedStyles from '../shared/section.module.css'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useLocations } from '../shared/locationData'
import FilterBar, { FilterSelect } from '../shared/FilterBar'
import ItemsView from '../shared/ItemsView'
import { ListRow } from '../shared/SplitView'
import { useItemPanel } from '../shared/useItemPanel'
import {
  playerStatus,
  entityTypes,
  empty,
  cleanName,
  getPlayerAvatarSrc,
  playerSummary,
  toForm,
} from './playerMeta'
import PlayerAvatar from './PlayerAvatar'
import PlayerDetails from './PlayerDetails'
import PlayerEditor from './PlayerEditor'
import PlayerRow, { StatusBadge } from './PlayerRow'

export default function PlayersSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const panel = useItemPanel({ empty, toForm })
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

  const buildPayload = (f) => {
    const data = new FormData()
    data.append('nickname', cleanName(f.nickname))
    data.append('entity_type', f.entity_type || 'player')
    data.append('minecraft_username', (f.minecraft_username || '').trim())
    data.append('role_note', f.role_note || '')
    data.append('bio', f.bio || '')
    data.append('faction', (f.faction || '').trim())
    data.append('home_location', f.home_location || '')
    data.append('status', f.status || 'alive')
    if (f.avatar) data.append('avatar', f.avatar)
    else if (f.clearAvatar) data.append('avatar_clear', 'true')
    return data
  }

  const { notify } = useFeedback()
  const mutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id
        ? api.patch(`/worlds/${worldId}/players/${id}/`, payload)
        : api.post(`/worlds/${worldId}/players/`, payload),
    onSuccess: () => {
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

  const save = (id, form, onDone) => {
    if (mutation.isPending) return
    mutation.mutate(
      { id, payload: buildPayload(form) },
      { onSuccess: (res) => onDone(res?.data?.id) },
    )
  }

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
            {canEdit && <SectionAddButton label="Новий персонаж" onClick={() => panel.create()} />}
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
            onEdit={() => section.open({ selected: p.id, editItem: p })}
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
        renderDetails={(p, { onEdit, close }) => (
          <PlayerDetails
            player={p}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            onEdit={onEdit}
            onDelete={() => {
              deletePlayer(p)
              close()
            }}
          />
        )}
        renderEditor={(p, { key, onDone, ...editor }) => (
          <PlayerEditor
            key={key}
            worldId={worldId}
            locations={locations}
            accent={accent}
            saving={mutation.isPending}
            currentAvatarUrl={editor.isNew ? null : p.avatar}
            onSave={(form) => save(editor.isNew ? null : p.id, form, onDone)}
            {...editor}
          />
        )}
      />
    </div>
  )
}
