import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  GroupOutlined as GroupOutlinedIcon,
  Search as SearchIcon,
} from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useExpandableCard } from '../shared/expandableCardContext'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useLocations } from '../shared/locationData'
import styles from './PlayersSection.module.css'
import { playerStatus, entityTypes, empty, cleanName } from './playerMeta'
import PlayerItemCard from './PlayerItemCard'
import NewPlayerCard from './NewPlayerCard'

export default function PlayersSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const [editingId, setEditingId] = useState(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState(empty)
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
    if (section.modal && q) {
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

  const openNew = () => {
    setEditingId(null)
    setForm(empty)
    setCreating(true)
  }
  const openEdit = (p) => {
    setCreating(false)
    setEditingId(p.id)
    setForm({
      nickname: p.nickname,
      entity_type: p.entity_type || 'player',
      minecraft_username: p.minecraft_username || '',
      role_note: p.role_note || '',
      bio: p.bio || '',
      faction: p.faction || '',
      home_location: p.home_location || '',
      status: p.status || 'alive',
      avatar: null,
      clearAvatar: false,
    })
  }
  const discardEdit = () => setEditingId(null)
  const discardCreate = () => {
    setCreating(false)
    setForm(empty)
  }
  const saveEdit = () => {
    if (!cleanName(form.nickname) || mutation.isPending) return
    mutation.mutate(
      { id: editingId, payload: buildPayload(form) },
      { onSuccess: () => setEditingId(null) },
    )
  }
  const saveCreate = (close) => {
    if (!cleanName(form.nickname) || mutation.isPending) return
    mutation.mutate({ id: null, payload: buildPayload(form) }, { onSuccess: () => close() })
  }

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<GroupOutlinedIcon fontSize="small" />}
          title="Персонажі"
          count={players.length}
        />
        <div className={sharedStyles.sectionActions}>
          {canEdit && <SectionAddButton label="Новий персонаж" onClick={openNew} />}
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
              placeholder="Знайти персонажа, фракцію або MC-нік…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Пошук персонажа"
            />
          </div>
          <div className={styles.statusChips} role="group" aria-label="Фільтр за типом та статусом">
            {Object.entries(entityTypes).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={typeFilter === value}
                className={`${styles.statusFilterChip} ${
                  typeFilter === value ? styles.statusFilterChipActive : ''
                }`}
                onClick={() => setTypeFilter(typeFilter === value ? null : value)}
              >
                {label}
              </button>
            ))}
            {Object.entries(playerStatus).map(([value, [color, label]]) => (
              <button
                key={value}
                type="button"
                aria-pressed={statusFilter === value}
                className={`${styles.statusFilterChip} ${
                  statusFilter === value ? styles.statusFilterChipActive : ''
                }`}
                onClick={() => setStatusFilter(statusFilter === value ? null : value)}
              >
                <span className={styles.statusDot} style={{ background: color }} />
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      <div
        className={`${sharedStyles.body} ${styles.playerList} ${
          section.modal ? styles.playerListFull : ''
        } ${section.full ? styles.playerListWide : ''}`}
      >
        {canEdit && creating && (
          <NewPlayerCard
            worldId={worldId}
            locations={locations}
            accent={accent}
            form={form}
            setForm={setForm}
            saving={mutation.isPending}
            onSave={saveCreate}
            onDiscard={discardCreate}
          />
        )}
        {visiblePlayers.map((p) => (
          <PlayerItemCard
            key={p.id}
            player={p}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            isEditing={editingId === p.id}
            form={form}
            setForm={setForm}
            saving={mutation.isPending}
            onEdit={openEdit}
            onSave={saveEdit}
            onCancelEdit={discardEdit}
            onDelete={deletePlayer}
            onDiscardEdit={discardEdit}
          />
        ))}
        {visiblePlayers.length === 0 && !creating && (
          <p className={sharedStyles.emptyMsg}>
            {players.length === 0
              ? 'Тут поки нікого немає. Додай першого персонажа світу.'
              : 'Нічого не знайдено.'}
          </p>
        )}
      </div>
    </div>
  )
}
