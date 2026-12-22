import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import AddIcon from '@mui/icons-material/Add'
import WorldCard from '../../../shared/components/WorldCard/WorldCard'
import { Globe } from '../../../shared/components/PixelIcon/icons'
import { EmptyState, SectionHeader, TonalCard } from '../../../shared/ui'
import styles from './HomeSections.module.css'

/**
 * «Мої світи» на Головній: до 4 найновіших світів у форматі WorldCard 2.0
 * із реальними біомними темами та швидким переходом до повної бібліотеки.
 */
export function HomeWorldSection({ worlds, onOpenWorlds, onCreate }) {
  const recent = worlds.slice(0, 4)

  return (
    <TonalCard className={styles.sectionCard}>
      <SectionHeader
        icon={Globe}
        title="Останні світи"
        count={worlds.length}
        actions={
          <>
            {worlds.length > 0 && (
              <button type="button" className={styles.sectionLink} onClick={onOpenWorlds}>
                Усі світи
                <ArrowForwardIcon fontSize="small" />
              </button>
            )}
            <button
              type="button"
              className={styles.circleAddBtn}
              onClick={onCreate}
              aria-label="Новий світ"
              title="Новий світ"
            >
              <AddIcon fontSize="small" />
            </button>
          </>
        }
      />

      {recent.length > 0 ? (
        <div className={styles.worldsGrid}>
          {recent.map((w, i) => (
            <WorldCard key={w.id} world={w} index={i} />
          ))}
        </div>
      ) : (
        <EmptyState
          message="У тебе поки немає світів — створи перший, щоб почати літопис."
          action={
            <button type="button" className={styles.primaryPillBtn} onClick={onCreate}>
              <AddIcon fontSize="small" />
              Створити світ
            </button>
          }
        />
      )}
    </TonalCard>
  )
}
