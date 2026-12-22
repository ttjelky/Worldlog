import { roman } from './historyMeta'

export function exportHistoryMarkdown(grouped, worldId) {
  const lines = ['# Історія світу', '']
  grouped.forEach(({ epoch, chapterIndex, events: list }) => {
    if (epoch) {
      lines.push(`## Розділ ${roman(chapterIndex + 1)} · ${epoch.name}`)
      if (epoch.description) lines.push('', epoch.description)
      lines.push('')
    } else {
      lines.push('## Без розділу', '')
    }
    list.forEach((ev) => {
      const dayPart = ev.game_day != null ? ` (День ${ev.game_day})` : ''
      const star = ev.is_important ? ' ★' : ''
      lines.push(`### ${ev.date}${dayPart} — ${ev.title}${star}`)
      if (ev.description) lines.push('', ev.description)
      if (ev.coordinates) {
        lines.push(
          '',
          `> Координати: ${ev.coordinates.x} / ${ev.coordinates.y} / ${ev.coordinates.z}`,
        )
      }
      if (ev.participants_list?.length) {
        lines.push('', `> Учасники: ${ev.participants_list.join(', ')}`)
      }
      lines.push('')
    })
  })
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `history-world-${worldId}.md`
  a.click()
  URL.revokeObjectURL(url)
}
