import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import CloseIcon from '@mui/icons-material/Close'
import { isWikiNode, linksLabel, openLabel, typeMeta } from './graphMeta'
import styles from './WikiGraph.module.css'

function TypeBadge({ node }) {
  const { Icon, color } = typeMeta(node.type)
  return (
    <span
      className={`${styles.badge} ${isWikiNode(node) ? '' : styles.badgeSquare}`}
      style={{ '--node': color }}
      aria-hidden="true"
    >
      <Icon />
    </span>
  )
}

function linkText({ edge, outgoing }) {
  if (edge.label) return edge.label
  if (edge.kind === 'link') return outgoing ? 'згадує' : 'згадує цю сторінку'
  return 'повʼязано'
}

/** Поруч із графом: деталі вибраного вузла або, поки нічого не вибрано, головні вузли світу. */
export default function GraphPanel({ model, selected, onSelect, onOpen }) {
  if (!selected) {
    const top = model.nodes
      .map((node) => ({ node, degree: model.links.get(node.id).length }))
      .filter(({ degree }) => degree > 0)
      .sort((a, b) => b.degree - a.degree)
      .slice(0, 6)
    return (
      <aside className={styles.panel} aria-label="Огляд графа">
        <h3 className={styles.panelTitle}>Найбільше звʼязків</h3>
        {top.length > 0 ? (
          <ul className={styles.links}>
            {top.map(({ node, degree }) => (
              <li key={node.id}>
                <button type="button" className={styles.link} onClick={() => onSelect(node.id)}>
                  <TypeBadge node={node} />
                  <span className={styles.linkText}>
                    <span>{node.title}</span>
                    <small>{linksLabel(degree)}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.hint}>
            Згадай одну сторінку в іншій через [[Назва]], і між ними зʼявиться лінія.
          </p>
        )}
        <dl className={styles.legend}>
          <div>
            <dt>
              <i className={styles.legendPage} />
            </dt>
            <dd>сторінка вікі</dd>
          </div>
          <div>
            <dt>
              <i className={styles.legendEntity} />
            </dt>
            <dd>елемент світу</dd>
          </div>
          <div>
            <dt>
              <i className={styles.legendRel} />
            </dt>
            <dd>звʼязок</dd>
          </div>
          <div>
            <dt>
              <i className={styles.legendMention} />
            </dt>
            <dd>згадка</dd>
          </div>
        </dl>
      </aside>
    )
  }

  const links = model.links.get(selected.id)
  const open = openLabel(selected)
  return (
    <aside className={styles.panel} aria-label={`Звʼязки: ${selected.title}`}>
      <div className={styles.panelHead}>
        <TypeBadge node={selected} />
        <div className={styles.panelName}>
          <h3 className={styles.panelTitle}>{selected.title}</h3>
          <small>{typeMeta(selected.type).label}</small>
        </div>
        <button
          type="button"
          className={styles.iconBtn}
          aria-label="Зняти вибір"
          onClick={() => onSelect(null)}
        >
          <CloseIcon fontSize="small" />
        </button>
      </div>
      {open && (
        <button type="button" className={styles.openBtn} onClick={() => onOpen(selected)}>
          {open}
        </button>
      )}
      {links.length === 0 ? (
        <p className={styles.hint}>Поки ні з чим не повʼязано.</p>
      ) : (
        <ul className={styles.links} aria-label={linksLabel(links.length)}>
          {links.map((link) => {
            const node = model.byId.get(link.id)
            return (
              <li key={`${link.outgoing}-${link.id}`}>
                <button type="button" className={styles.link} onClick={() => onSelect(link.id)}>
                  <TypeBadge node={node} />
                  <span className={styles.linkText}>
                    <span>{node.title}</span>
                    <small>{linkText(link)}</small>
                  </span>
                  {link.outgoing ? (
                    <ArrowForwardIcon titleAccess="від вибраного" fontSize="small" />
                  ) : (
                    <ArrowBackIcon titleAccess="до вибраного" fontSize="small" />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
}
