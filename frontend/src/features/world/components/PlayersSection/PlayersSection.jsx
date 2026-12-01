import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Avatar, IconButton } from '@mui/material'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import {
  GroupOutlined as GroupOutlinedIcon,
  Search as SearchIcon,
} from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import ExpandableCard, { AutoOpen, useExpandableCard } from '../shared/ExpandableCard'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import RelationshipButton from '../shared/RelationshipButton'
import RelationshipList from '../shared/RelationshipList'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import LocationRichTextEditor from '../shared/LocationRichTextEditor'
import LocationBadgeText from '../shared/LocationBadgeText'
import { useLocations } from '../shared/locationData'
import { useLocationViewer } from '../shared/LocationViewer'
import styles from './PlayersSection.module.css'

const playerStatus = {
  alive: ['#8FE3A0', 'Живий'],
  dead: ['#FF8A80', 'Загинув'],
  missing: ['#FFE29A', 'Зник'],
}

const entityTypes = {
  player: 'Гравець',
  npc: 'NPC',
}

const ROLE_NOTE_MAX = 500

const empty = {
  nickname: '',
  entity_type: 'player',
  minecraft_username: '',
  role_note: '',
  bio: '',
  faction: '',
  home_location: '',
  status: 'alive',
  avatar: null,
  clearAvatar: false,
}
const cleanName = (value) => (value || '').replace(/\s*\n+\s*/g, ' ').trim()

function getPlayerAvatarSrc(player) {
  if (player?.avatar) return player.avatar
  const mc = (player?.minecraft_username || '').trim()
  if (mc) return `https://mc-heads.net/avatar/${encodeURIComponent(mc)}/64`
  return null
}

const roleTextStyle = {
  fontSize: '15px',
  lineHeight: 1.55,
  color: 'var(--card-muted)',
}

const fieldInputStyle = {
  width: '100%',
  padding: '8px 12px',
  borderRadius: '10px',
  border: '1px solid var(--card-border)',
  background: 'var(--card-tile)',
  color: 'var(--card-ink)',
  fontFamily: 'inherit',
  fontSize: '14px',
  outline: 'none',
}

const metaChipStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '3px 10px',
  borderRadius: 999,
  fontSize: 12,
  fontWeight: 500,
  background: 'var(--card-tile)',
  color: 'var(--card-muted)',
  border: 'none',
  fontFamily: 'inherit',
}

function PlayerAvatar({ src, name, size, dead }) {
  return (
    <Avatar
      src={src || undefined}
      className={`${styles.avatar} ${size === 'lg' ? styles.avatarLg : ''} ${
        dead ? styles.avatarDead : ''
      }`}
    >
      {(name || '?')[0].toUpperCase()}
    </Avatar>
  )
}

function PlayerDetails({ player, worldId, locations, accent, canEdit, onEdit, onDelete }) {
  const { openLocation } = useLocationViewer()
  const status = player.status || 'alive'
  const [dot, label] = playerStatus[status] || playerStatus.alive
  const avatarSrc = getPlayerAvatarSrc(player)
  const homeLoc = player.home_location
    ? locations.find((l) => l.id === player.home_location)
    : null

  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <div className={styles.detailsHead}>
        <PlayerAvatar src={avatarSrc} name={player.nickname} size="lg" dead={status === 'dead'} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <h3 className={styles.detailsTitle}>{player.nickname}</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span style={metaChipStyle}>{entityTypes[player.entity_type] || 'Гравець'}</span>
            {status !== 'alive' && (
              <span
                className={styles.detailsStatus}
                style={{ background: `${dot}33`, color: dot }}
              >
                {label}
              </span>
            )}
            {player.minecraft_username && (
              <span style={metaChipStyle}>MC: {player.minecraft_username}</span>
            )}
            {player.faction && <span style={metaChipStyle}>Фракція: {player.faction}</span>}
            {homeLoc ? (
              <button
                type="button"
                style={{ ...metaChipStyle, cursor: 'pointer', color: 'var(--accent)' }}
                onClick={() => openLocation(homeLoc)}
                title="Відкрити домашню локацію"
              >
                База: {homeLoc.name}
              </button>
            ) : player.home_location_name ? (
              <span style={metaChipStyle}>База: {player.home_location_name}</span>
            ) : null}
          </div>
        </div>
      </div>

      {player.role_note && (
        <p className={styles.detailsRole}>
          <LocationBadgeText text={player.role_note} worldId={worldId} locations={locations} small />
        </p>
      )}

      {player.bio && (
        <p className={styles.detailsRole} style={{ whiteSpace: 'pre-wrap' }}>
          <LocationBadgeText text={player.bio} worldId={worldId} locations={locations} small />
        </p>
      )}

      <RelationshipList
        worldId={worldId}
        sourceType="player"
        sourceId={player.id}
        canEdit={canEdit}
      />

      <div className={styles.detailsFooter}>
        <div className={styles.actionBtns}>
          <RelationshipButton
            worldId={worldId}
            sourceType="player"
            sourceId={player.id}
            name={player.nickname}
            accent={accent}
            canEdit={canEdit}
            className={styles.actionBtn}
          />
          {canEdit && (
            <>
              <IconButton className={styles.actionBtn} aria-label="Редагувати персонажа" onClick={onEdit}>
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
              <IconButton className={styles.actionBtn} aria-label="Видалити персонажа" onClick={onDelete}>
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function PlayerEditor({
  worldId,
  locations,
  accent,
  form,
  setForm,
  saving,
  isNew,
  currentAvatarUrl,
  onSave,
  onCancel,
}) {
  const { notify } = useFeedback()
  const fileRef = useRef(null)
  const [preview, setPreview] = useState(null)
  useEffect(() => {
    if (!(form.avatar instanceof File)) {
      setPreview(null)
      return undefined
    }
    const url = URL.createObjectURL(form.avatar)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [form.avatar])

  const mcFallback =
    (form.minecraft_username || '').trim()
      ? `https://mc-heads.net/avatar/${encodeURIComponent(form.minecraft_username.trim())}/64`
      : null
  const shownAvatar = preview || (!form.clearAvatar ? currentAvatarUrl : null) || mcFallback
  const hasCustomAvatar = Boolean(preview || (!form.clearAvatar && currentAvatarUrl))
  const roleLen = (form.role_note || '').length
  const canSave = cleanName(form.nickname).length > 0 && roleLen <= ROLE_NOTE_MAX && !saving

  const submit = (e) => {
    e.preventDefault()
    if (canSave) onSave()
  }
  const onKeyDown = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      if (canSave) onSave()
    }
  }

  const handleFileChange = (e) => {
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
    setForm((f) => ({ ...f, avatar: file, clearAvatar: false }))
  }

  return (
    <div className={`${sharedStyles.card} ${styles.details}`} style={{ '--accent': accent }}>
      <form onSubmit={submit} onKeyDown={onKeyDown} className={styles.editorForm}>
        <div className={styles.avatarBlock}>
          <PlayerAvatar src={shownAvatar} name={form.nickname} size="lg" dead={false} />
          <div className={styles.avatarBtns}>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              aria-label="Обрати аватар"
              onChange={handleFileChange}
            />
            <button
              type="button"
              className={styles.avatarBtn}
              onClick={() => fileRef.current?.click()}
            >
              {hasCustomAvatar ? 'Змінити' : 'Додати фото'}
            </button>
            {hasCustomAvatar && (
              <button
                type="button"
                className={styles.avatarBtnDanger}
                onClick={() => {
                  if (fileRef.current) fileRef.current.value = ''
                  setForm((f) => ({ ...f, avatar: null, clearAvatar: true }))
                }}
              >
                Прибрати
              </button>
            )}
          </div>
        </div>

        <div className={styles.detailsHead}>
          <input
            type="text"
            aria-label="Нікнейм персонажа"
            value={form.nickname}
            onChange={(e) => setForm((f) => ({ ...f, nickname: e.target.value }))}
            autoFocus
            maxLength={100}
            placeholder="Імʼя або нікнейм"
            style={{
              width: '100%',
              border: 'none',
              background: 'transparent',
              outline: 'none',
              fontSize: 'clamp(24px, 4vw, 34px)',
              fontWeight: 500,
              letterSpacing: '-0.03em',
              lineHeight: 1.15,
              color: 'var(--card-ink)',
              fontFamily: 'inherit',
            }}
          />
        </div>

        <div className={styles.statusSeg} role="group" aria-label="Тип персонажа">
          {Object.entries(entityTypes).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={(form.entity_type || 'player') === value}
              className={`${styles.statusFilterChip} ${
                (form.entity_type || 'player') === value ? styles.statusFilterChipActive : ''
              }`}
              onClick={() => setForm((f) => ({ ...f, entity_type: value }))}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
          <input
            type="text"
            aria-label="Minecraft-нік (для скіна)"
            value={form.minecraft_username}
            onChange={(e) => setForm((f) => ({ ...f, minecraft_username: e.target.value }))}
            maxLength={64}
            placeholder="MC-нік (для авто-скіна)"
            style={fieldInputStyle}
          />
          <input
            type="text"
            aria-label="Фракція або клан"
            value={form.faction}
            onChange={(e) => setForm((f) => ({ ...f, faction: e.target.value }))}
            maxLength={120}
            placeholder="Фракція / клан"
            style={fieldInputStyle}
          />
          <select
            aria-label="Домашня локація"
            value={form.home_location || ''}
            onChange={(e) => setForm((f) => ({ ...f, home_location: e.target.value }))}
            style={fieldInputStyle}
          >
            <option value="">Без домашньої локації</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.editorBody}>
          <LocationRichTextEditor
            bare
            dark
            worldId={worldId}
            label="Роль персонажа"
            value={form.role_note}
            onChange={(e) => setForm((f) => ({ ...f, role_note: e.target.value }))}
            multiline
            minRows={2}
            placeholder="Роль / спеціалізація (до 500 символів)…"
            editableStyle={roleTextStyle}
          />
          {roleLen > 350 && (
            <div style={{ fontSize: 11, color: roleLen > ROLE_NOTE_MAX ? '#d32f2f' : 'var(--card-subtle)', textAlign: 'right' }}>
              {roleLen} / {ROLE_NOTE_MAX}
            </div>
          )}
        </div>

        <textarea
          aria-label="Біографія персонажа"
          value={form.bio}
          onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
          rows={3}
          placeholder="Детальна біографія, історія або нотатки про персонажа…"
          style={{ ...fieldInputStyle, resize: 'vertical' }}
        />

        <div className={styles.statusSeg} role="group" aria-label="Статус персонажа">
          {Object.entries(playerStatus).map(([value, [color, label]]) => (
            <button
              key={value}
              type="button"
              aria-pressed={form.status === value}
              className={`${styles.statusFilterChip} ${
                form.status === value ? styles.statusFilterChipActive : ''
              }`}
              onClick={() => setForm((f) => ({ ...f, status: value }))}
            >
              <span className={styles.statusDot} style={{ background: color }} />
              {label}
            </button>
          ))}
        </div>

        <div className={styles.editorFooter}>
          <span className={styles.editorHint}>Ctrl + Enter — зберегти</span>
          <span className={styles.editorActions}>
            <button type="button" className={styles.cancelBtn} onClick={onCancel}>
              Скасувати
            </button>
            <button type="submit" className={styles.saveBtn} disabled={!canSave}>
              {saving ? 'Збереження…' : isNew ? 'Створити' : 'Зберегти'}
            </button>
          </span>
        </div>
      </form>
    </div>
  )
}

function PlayerRow({ player: p, worldId, accent, canEdit, onEdit, onDelete }) {
  const { open } = useExpandableCard()
  const status = p.status || 'alive'
  const [dot, label] = playerStatus[status] || playerStatus.alive
  const avatarSrc = getPlayerAvatarSrc(p)
  const handleEdit = (e) => {
    e.stopPropagation()
    onEdit(p)
    open()
  }

  const subtitleParts = [
    p.entity_type === 'npc' ? 'NPC' : null,
    p.faction || null,
    p.role_note || null,
  ].filter(Boolean)

  return (
    <div className={styles.playerRow}>
      <PlayerAvatar src={avatarSrc} name={p.nickname} dead={status === 'dead'} />
      <div className={styles.playerInfo}>
        <div className={styles.playerName}>{p.nickname}</div>
        <div className={styles.playerRole}>{subtitleParts.join(' · ') || 'Немає опису'}</div>
      </div>
      {status !== 'alive' && (
        <span className={styles.statusChip} style={{ background: `${dot}33`, color: dot }}>
          {label}
        </span>
      )}
      <div className={styles.rowActions}>
        <RelationshipButton
          worldId={worldId}
          sourceType="player"
          sourceId={p.id}
          name={p.nickname}
          accent={accent}
          canEdit={canEdit}
        />
        {canEdit && (
          <>
            <IconButton size="small" aria-label="Редагувати персонажа" onClick={handleEdit}>
              <EditOutlinedIcon fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              aria-label="Видалити персонажа"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(p)
              }}
            >
              <DeleteOutlinedIcon fontSize="small" />
            </IconButton>
          </>
        )}
      </div>
    </div>
  )
}

function PlayerItemCard({
  player,
  worldId,
  locations,
  accent,
  canEdit,
  isEditing,
  form,
  setForm,
  saving,
  onEdit,
  onSave,
  onCancelEdit,
  onDelete,
  onDiscardEdit,
}) {
  return (
    <ExpandableCard
      clickOpens
      showExpandBtn={false}
      onClose={onDiscardEdit}
      expandedContent={({ close }) =>
        isEditing ? (
          <PlayerEditor
            worldId={worldId}
            locations={locations}
            accent={accent}
            form={form}
            setForm={setForm}
            saving={saving}
            isNew={false}
            currentAvatarUrl={player.avatar}
            onSave={onSave}
            onCancel={onCancelEdit}
          />
        ) : (
          <PlayerDetails
            player={player}
            worldId={worldId}
            locations={locations}
            accent={accent}
            canEdit={canEdit}
            onEdit={() => onEdit(player)}
            onDelete={() => {
              onDelete(player)
              close()
            }}
          />
        )
      }
    >
      <PlayerRow
        player={player}
        worldId={worldId}
        accent={accent}
        canEdit={canEdit}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </ExpandableCard>
  )
}

function NewPlayerCard({ worldId, locations, accent, form, setForm, saving, onSave, onDiscard }) {
  const draftName = cleanName(form.nickname)

  return (
    <ExpandableCard
      showExpandBtn={false}
      onClose={onDiscard}
      expandedContent={({ close }) => (
        <PlayerEditor
          worldId={worldId}
          locations={locations}
          accent={accent}
          form={form}
          setForm={setForm}
          saving={saving}
          isNew
          currentAvatarUrl={null}
          onSave={() => onSave(close)}
          onCancel={close}
        />
      )}
    >
      <AutoOpen />
      <div className={styles.playerRow}>
        <PlayerAvatar src={null} name={draftName} dead={false} />
        <div className={styles.playerInfo}>
          <div className={`${styles.playerName} ${draftName ? '' : styles.draftName}`}>
            {draftName || 'Новий персонаж…'}
          </div>
        </div>
      </div>
    </ExpandableCard>
  )
}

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
