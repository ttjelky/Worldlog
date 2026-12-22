import { Button } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import UserAvatar from '../UserAvatar/UserAvatar'
import { getWorldCoverUrl } from '../../stockImages'
import { getWorldTheme } from '../../../features/world/themes'
import styles from './WorldCard.module.css'

export function getCompletionPercent(world) {
  if (!world.todos_count) return 0
  return Math.round((world.todos_done / world.todos_count) * 100)
}

/**
 * WorldCard 2.0 — мініатюрна версія WorldDetail Hero.
 * Використовує реальну біомну тему світу (world.theme) та плавне градієнтне
 * злиття обкладинки без різкого шва.
 */
export default function WorldCard({ world, ctaLabel = null, onCta = null }) {
  const navigate = useNavigate()
  const percent = getCompletionPercent(world)
  const theme = getWorldTheme(world.theme)
  const coverSrc = getWorldCoverUrl(world)
  const showCta = Boolean(ctaLabel && onCta)

  const handleCta = (e) => {
    e.stopPropagation()
    onCta()
  }

  return (
    <Button
      className={styles.worldCard}
      style={{ '--card-biome': theme.cover }}
      onClick={() => navigate(`/app/worlds/${world.id}`)}
      sx={{ '& .MuiTouchRipple-ripple': { color: 'rgba(255, 255, 255, 0.2)' } }}
    >
      {coverSrc && (
        <div className={styles.cardCoverWrap} aria-hidden="true">
          <img src={coverSrc} alt="" className={styles.cardCover} loading="lazy" decoding="async" />
        </div>
      )}

      <div className={styles.cardContent}>
        <div className={styles.cardTop}>
          <span className={styles.cardBadge}>
            {world.is_public ? 'Публічний' : 'Приватний'}
          </span>
          {world.game_version && (
            <span className={styles.cardVersion}>{world.game_version}</span>
          )}
        </div>

        <h3 className={styles.cardTitle}>{world.name}</h3>
        {world.description && (
          <p className={styles.cardDesc}>{world.description}</p>
        )}

        <div className={styles.cardFooter}>
          <div className={styles.cardMetaRow}>
            <div className={styles.cardOwner}>
              <UserAvatar
                username={world.owner_username}
                avatarUrl={world.owner_avatar_url}
                size="xs"
                className={styles.ownerAvatarWrap}
              />
              <span className={styles.ownerName}>{world.owner_username}</span>
            </div>
            {world.todos_count > 0 && (
              <span className={styles.cardProgressLabel}>
                {world.todos_done}/{world.todos_count}
              </span>
            )}
          </div>
          <div className={styles.cardProgressTrack}>
            <div className={styles.cardProgressFill} style={{ width: `${percent}%` }} />
          </div>
        </div>

        {showCta && (
          <>
            <div className={styles.cardDivider} aria-hidden="true" />
            <span
              className={styles.cardCta}
              role="button"
              tabIndex={0}
              onClick={handleCta}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  e.stopPropagation()
                  onCta()
                }
              }}
            >
              {ctaLabel}
              <ArrowForwardIcon fontSize="small" />
            </span>
          </>
        )}
      </div>
    </Button>
  )
}
