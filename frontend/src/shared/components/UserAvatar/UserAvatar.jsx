import { useEffect, useState } from 'react'
import { avatarColor } from './avatarColor'
import styles from './UserAvatar.module.css'

const SIZE_MAP = {
  xs: 28,
  sm: 40,
  md: 52,
  lg: 80,
  xl: 120,
}

/** Аватар гравця. Без картинки: перша літера імені на кольоровому тлі. */
export default function UserAvatar({
  user,
  src,
  avatarUrl,
  username,
  displayName,
  size = 'md',
  className = '',
}) {
  const [imgError, setImgError] = useState(false)

  const resolvedUsername = username || user?.username || ''
  const label = displayName || user?.display_name || resolvedUsername
  const imgSrc = src || avatarUrl || user?.avatar_url || null
  const px = SIZE_MAP[size] || SIZE_MAP.md

  // Якщо src змінився (напр. завантажили новий аватар) — даємо картинці ще шанс.
  useEffect(() => {
    setImgError(false)
  }, [imgSrc])

  const showImage = imgSrc && !imgError

  return (
    <div
      className={`${styles.avatar} ${className}`}
      style={{
        width: px,
        height: px,
        background: showImage ? undefined : avatarColor(resolvedUsername),
      }}
      role={showImage ? undefined : 'img'}
      aria-label={showImage ? undefined : `Аватар ${label}`}
    >
      {showImage ? (
        <img
          src={imgSrc}
          alt={`Аватар ${label}`}
          className={styles.img}
          onError={() => setImgError(true)}
          loading="lazy"
        />
      ) : (
        <span className={styles.initial}>{[...(label || '?')][0].toUpperCase()}</span>
      )}
    </div>
  )
}
