import { useState } from 'react'
import { WIKI } from '../landingData'
import styles from './WikiBook.module.css'

const PAGES = Object.entries(WIKI)

function LinkedText({ text, onOpen }) {
  return text.split(/(\[\[[^\]]+\]\])/).map((part, i) => {
    const link = part.match(/^\[\[(\w+)\|(.+)\]\]$/)
    if (!link) return part
    return (
      <button key={i} type="button" onClick={() => onOpen(link[1])}>
        {link[2]}
      </button>
    )
  })
}

export default function WikiBook() {
  const [open, setOpen] = useState('lighthouse')
  const page = WIKI[open]
  return (
    <section className={styles.wiki} aria-labelledby="wiki-title">
      <div className={styles.contents}>
        <h2 id="wiki-title">Вікі вашого світу</h2>
        <p>
          Місця, персонажі, фракції та легенди на звʼязаних сторінках. Натисни підкреслене слово, і
          книга перегорнеться.
        </p>
        <nav aria-label="Зміст прикладу вікі">
          <ul>
            {PAGES.map(([key, item], i) => (
              <li key={key}>
                <button type="button" aria-current={key === open} onClick={() => setOpen(key)}>
                  <span>{item.title}</span>
                  <i aria-hidden="true" />
                  <span>{i + 3}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <article key={open} className={styles.page} aria-live="polite">
        <h3>{page.title}</h3>
        <dl>
          {page.facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p>
          <LinkedText text={page.text} onOpen={setOpen} />
        </p>
      </article>
    </section>
  )
}
