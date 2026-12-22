import UserAvatar from '../../../shared/components/UserAvatar/UserAvatar'
import { getWorldCoverUrl } from '../../../shared/stockImages'
import styles from '../SearchPage.module.css'

export default function WorldSearchResult({
  world,
  index = 0,
  showAccess = true,
  accessSent,
  onRequestAccess,
  loading,
  onNavigate,
}) {
  const percent = world.todos_count ? Math.round((world.todos_done / world.todos_count) * 100) : 0
  const variant = index % 2 === 0 ? styles.cardSky : styles.cardSlate
  const coverSrc = getWorldCoverUrl(world)

  return (
    <article className={`${styles.worldCard} ${variant}`}>
      {coverSrc && (
        <div className={styles.cardCoverWrap} aria-hidden="true">
          <img src={coverSrc} alt="" className={styles.cardCover} loading="lazy" decoding="async" />
        </div>
      )}
      <div className={styles.cardTop}>
        <span className={styles.cardNumber}>{String(index + 1).padStart(2, '0')}</span>
        <span className={styles.cardThemeBadge}>{world.is_public ? 'Публічний' : 'Приватний'}</span>
      </div>
      <button
        type="button"
        className={styles.cardTitleBtn}
        onClick={() => onNavigate(`/app/worlds/${world.id}`)}
        aria-label={`Відкрити світ «${world.name}»`}
      >
        <h3 className={styles.cardTitle}>{world.name}</h3>
      </button>
      <div className={styles.cardFooter}>
        <div className={styles.cardOwner}>
          <UserAvatar
            username={world.owner_username}
            avatarUrl={world.owner_avatar_url}
            size="xs"
            className={styles.ownerAvatarWrap}
          />
          <span className={styles.ownerName}>@{world.owner_username}</span>
        </div>
        <div className={styles.cardProgressTrack}>
          <div className={styles.cardProgressFill} style={{ width: `${percent}%` }} />
        </div>
        {showAccess &&
          (accessSent ? (
            <span className={styles.sentBadge}>Запит надіслано</span>
          ) : (
            <button
              type="button"
              className={styles.accessPill}
              onClick={() => onRequestAccess(world.id)}
              disabled={loading}
            >
              Запросити доступ
            </button>
          ))}
      </div>
    </article>
  )
}
