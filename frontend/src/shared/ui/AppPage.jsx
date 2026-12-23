import Navbar from '../components/Navbar/Navbar'
import styles from './AppPage.module.css'

/**
 * Каркас сторінки застосунку: колір сторінки, навбар і контейнер контенту.
 * hero: блок від краю до краю; навбар лежить поверх нього білим.
 */
export function AppPage({ vars, hero, children }) {
  return (
    <div className={styles.shell} style={vars}>
      <Navbar onHero={Boolean(hero)} />
      <main id="main-content">
        {hero}
        <div className={`${styles.content} ${hero ? '' : styles.contentTop}`}>{children}</div>
      </main>
    </div>
  )
}
