import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import api from '../../../api'
import { queryKeys } from '../../../shared/api/queryKeys'
import { useFeedback } from '../../../shared/feedback/feedbackContext'
import { getWorldCoverUrl } from '../../../shared/stockImages'
import styles from './InviteToWorldDialog.module.css'

const ROLES = [
  { value: 'viewer', label: 'Лише перегляд' },
  { value: 'editor', label: 'Може редагувати' },
]

/** Запрошення друга у світ: список моїх світів, клік по кнопці одразу додає. */
export default function InviteToWorldDialog({ friend, onClose }) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const [role, setRole] = useState('viewer')
  const [added, setAdded] = useState([])
  const name = friend.display_name || friend.username

  const { data: worlds = [], isLoading } = useQuery({
    queryKey: queryKeys.worlds(),
    queryFn: () => api.get('/worlds/').then((r) => r.data),
  })
  const available = worlds.filter(
    (w) => w.owner !== friend.id && ['owner', 'editor'].includes(w.current_user_role),
  )

  const invite = useMutation({
    mutationFn: (world) =>
      api.post(`/worlds/${world.id}/memberships/`, {
        user: friend.id,
        // Роль редактора може дати лише власник світу
        role: world.current_user_role === 'owner' ? role : 'viewer',
      }),
    onSuccess: (_, world) => {
      setAdded((ids) => [...ids, world.id])
      qc.invalidateQueries({ queryKey: queryKeys.memberships(world.id) })
      notify(`${name} тепер у світі «${world.name}»`)
    },
    onError: (err) => {
      const data = err.response?.data
      notify((Array.isArray(data) && data[0]) || data?.detail || 'Не вдалося запросити')
    },
  })

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Запросити у світ</DialogTitle>
      <DialogContent>
        <div className={styles.roles} role="group" aria-label={`Доступ для ${name}`}>
          {ROLES.map((r) => (
            <button
              key={r.value}
              type="button"
              aria-pressed={role === r.value}
              onClick={() => setRole(r.value)}
            >
              {r.label}
            </button>
          ))}
        </div>
        {available.length === 0 ? (
          <p className={styles.hint}>
            {isLoading ? 'Завантаження…' : 'Немає світів, куди ти можеш запрошувати.'}
          </p>
        ) : (
          <ul className={styles.list}>
            {available.map((w) => (
              <li key={w.id}>
                <img src={getWorldCoverUrl(w)} alt="" />
                <span className={styles.name}>
                  {w.name}
                  {role === 'editor' && w.current_user_role !== 'owner' && (
                    <small>лише перегляд</small>
                  )}
                </span>
                <button
                  type="button"
                  className={styles.add}
                  disabled={invite.isPending || added.includes(w.id)}
                  onClick={() => invite.mutate(w)}
                  aria-label={`Запросити у світ ${w.name}`}
                >
                  {added.includes(w.id) ? 'Додано' : 'Запросити'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose}>Готово</Button>
      </DialogActions>
    </Dialog>
  )
}
