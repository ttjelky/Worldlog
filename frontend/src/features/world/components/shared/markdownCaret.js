const MARKDOWN = /^\s*(#{1,3}|[-*]|>)\s|\*[^*\n]+\*|`[^`\n]+`/m

/** Чи виглядатиме текст інакше, якщо показати його як Markdown. */
export const hasMarkdown = (text) => MARKDOWN.test(text || '')

/**
 * Місце в сирому тексті, що відповідає місцю в показаному: line — номер рядка,
 * before — видимий текст цього рядка до курсора. Розмітку пропускаємо.
 */
export function sourceCaret(text, line, before) {
  const lines = text.split('\n')
  const source = lines[line] ?? ''
  const marker = source.match(/^\s*(#{1,3}\s+|[-*]\s+\[[ xX]\]\s+|[-*]\s+|>\s+)/)?.[0].length ?? 0
  let at = marker
  for (const char of before) {
    const found = source.indexOf(char, at)
    if (found !== -1) at = found + 1
  }
  return lines.slice(0, line).reduce((sum, l) => sum + l.length + 1, 0) + at
}
