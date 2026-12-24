import ChecklistIcon from '@mui/icons-material/Checklist'
import GroupIcon from '@mui/icons-material/GroupOutlined'
import HistoryIcon from '@mui/icons-material/HistoryEduOutlined'
import PlaceIcon from '@mui/icons-material/PlaceOutlined'
import BoardCard from './BoardCard'
import HistoryDemo from './HistoryDemo'
import PlacesDemo from './PlacesDemo'
import TasksDemo from './TasksDemo'
import TeamDemo from './TeamDemo'
import styles from './Board.module.css'

/** Дошка світу в мініатюрі: картки справжні на вигляд і їх можна натискати. */
export default function Board() {
  return (
    <section className={styles.board} aria-labelledby="board-title">
      <h2 id="board-title">Увесь світ на одній дошці</h2>
      <p>Так виглядає сторінка світу. Понатискай: локації відкриваються, задачі відмічаються.</p>
      <div className={styles.grid}>
        <BoardCard
          icon={PlaceIcon}
          title="Локації"
          text="Координати, скріншоти й нотатка до кожного місця. Не доведеться згадувати, за яким пагорбом портал."
          className={styles.wide}
        >
          <PlacesDemo />
        </BoardCard>
        <BoardCard
          icon={ChecklistIcon}
          title="Задачі"
          text="Один список на всіх, із пріоритетами й строками."
        >
          <TasksDemo />
        </BoardCard>
        <BoardCard icon={GroupIcon} title="Команда" text="Клич друзів і вирішуй, хто що може.">
          <TeamDemo />
        </BoardCard>
        <BoardCard
          icon={HistoryIcon}
          title="Історія"
          text="Перемоги, зникнення й вибухи лишаються на своїх днях і складаються в розділи."
          className={styles.wide}
        >
          <HistoryDemo />
        </BoardCard>
      </div>
    </section>
  )
}
