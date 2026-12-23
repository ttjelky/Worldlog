import Scene from '../Scene/Scene'
import styles from './StatusScreen.module.css'

/**
 * Повноекранний стан, коли сторінки немає: помилка, 404, недоступний сервер.
 * children: кнопки, перша головна.
 */
export default function StatusScreen({ time = 'blast', title, text, children }) {
  return (
    <main id="main-content" className={`${styles.page} ${styles[time]}`}>
      <div className={styles.copy} role={time === 'blast' ? 'alert' : undefined}>
        <h1>{title}</h1>
        <p>{text}</p>
        <div className={styles.actions}>{children}</div>
      </div>
      <Scene time={time} className={styles.scene} />
    </main>
  )
}
