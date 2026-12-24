import { useState } from 'react'
import styles from './LocationsSection.module.css'

/** Фото плитки: поки вантажиться, на його місці тональне тло, далі плавно проявляється. */
export default function LocationPhoto({ src }) {
  const [loadedSrc, setLoadedSrc] = useState(null)
  return (
    <div className={styles.locPhoto}>
      <img
        // Фото з кешу готове ще до того, як React повісить onLoad
        ref={(img) => {
          if (img?.complete && img.naturalWidth > 0) setLoadedSrc(src)
        }}
        className={`${styles.locThumb} ${loadedSrc === src ? styles.locThumbReady : ''}`}
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        onLoad={() => setLoadedSrc(src)}
      />
    </div>
  )
}
