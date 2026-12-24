import { BIOMES } from '../landingThemes'
import styles from './BiomePicker.module.css'

/** Біом світу. Вибір одразу перефарбовує всю сторінку, як і в застосунку. */
export default function BiomePicker({ value, onChange }) {
  return (
    <section className={styles.picker} aria-labelledby="biome-title">
      <h2 id="biome-title">Обери біом</h2>
      <p>Кожен світ має свій колір. Спробуй просто тут.</p>
      <div className={styles.swatches} role="group" aria-labelledby="biome-title">
        {BIOMES.map((biome) => (
          <button
            key={biome.id}
            type="button"
            aria-pressed={biome.id === value.id}
            aria-label={biome.name}
            title={biome.name}
            onClick={() => onChange(biome)}
            style={{ '--swatch': biome.accentRed, '--swatch-page': biome.pageBg }}
          />
        ))}
      </div>
      <p className={styles.name} aria-live="polite">
        {value.name}
      </p>
    </section>
  )
}
