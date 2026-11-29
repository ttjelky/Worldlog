// Спільне розбиття тексту на сегменти (звичайний текст / локації) з Unicode-межами слів,
// щоб короткі назви («Дім», «Яр», «База») не ставали бейджами всередині «базальт» чи «порядок».
export function segmentLocationText(text, locations) {
  if (!text) return []
  const list = (locations || []).filter((l) => l && l.name)
  if (list.length === 0) return [{ type: 'text', value: text }]

  // Сортуємо за спаданням довжини назви, щоб «ферма жителів» збігалась раніше за «ферма».
  const sorted = [...list].sort((a, b) => b.name.length - a.name.length)
  const escaped = sorted.map((l) => l.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const re = new RegExp(`(?<![\\p{L}\\p{N}_])(${escaped.join('|')})(?![\\p{L}\\p{N}_])`, 'giu')

  const out = []
  let lastIndex = 0
  let m
  while ((m = re.exec(text)) !== null) {
    const matched = m[0]
    const found = sorted.find((l) => l.name.toLowerCase() === matched.toLowerCase())
    if (m.index > lastIndex) out.push({ type: 'text', value: text.slice(lastIndex, m.index) })
    out.push({ type: 'loc', value: matched, location: found })
    lastIndex = m.index + matched.length
    if (m.index === re.lastIndex) re.lastIndex++
  }
  if (lastIndex < text.length) out.push({ type: 'text', value: text.slice(lastIndex) })
  return out
}
