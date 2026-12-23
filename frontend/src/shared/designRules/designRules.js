/**
 * Правила дизайну WorldLog (AGENTS.md → Design Philosophy), які можна перевірити за кодом.
 * Кожна перевірка отримує шлях від src і текст файлу, а повертає [{ line, message }].
 *
 * Свідомий виняток позначається коментарем у самому правилі CSS або на рядку вище в JSX:
 *   design-ok: чому тут можна інакше
 */
const EXCEPTION = /design-ok:\s*[^\s*]/

const lineAt = (source, index) => source.slice(0, index).split('\n').length

/** Прості блоки «селектор { оголошення }», також усередині @media. */
export function cssRules(source) {
  // Коментарі стають пробілами, щоб номери рядків і позиції не зсунулись
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, (text) => text.replace(/[^\n]/g, ' '))
  return [...clean.matchAll(/([^{};]+)\{([^{}]*)\}/g)].map((match) => {
    const bodyStart = match.index + match[1].length + 1
    return {
      selector: match[1].trim().replace(/\s+/g, ' '),
      excepted: EXCEPTION.test(source.slice(match.index, match.index + match[0].length)),
      declarations: [...match[2].matchAll(/([-\w]+)\s*:\s*([^;]+)/g)].map((item) => ({
        prop: item[1].toLowerCase(),
        value: item[2].replace('!important', '').trim().toLowerCase(),
        line: lineAt(source, bodyStart + item.index),
      })),
    }
  })
}

/** Перевіряє кожне оголошення CSS; check повертає текст помилки або нічого. */
const eachDeclaration = (check) => (path, source) => {
  if (!path.endsWith('.css')) return []
  return cssRules(source)
    .filter((rule) => !rule.excepted)
    .flatMap((rule) =>
      rule.declarations.flatMap((item) => {
        const message = check(item, rule, path)
        return message ? [{ line: item.line, message: `${rule.selector}: ${message}` }] : []
      }),
    )
}

/** Шукає вираз у JS/JSX; check отримує збіг і повертає текст помилки або нічого. */
const eachMatch = (pattern, check) => (path, source) => {
  if (!/\.jsx?$/.test(path)) return []
  const lines = source.split('\n')
  return [...source.matchAll(pattern)].flatMap((match) => {
    const line = lineAt(source, match.index)
    if (EXCEPTION.test(`${lines[line - 2] ?? ''}\n${lines[line - 1]}`)) return []
    const message = check(match, path)
    return message ? [{ line, message }] : []
  })
}

const isWiki = (path) => /WikiSection\/|WikiBook\.|wikiDialog\./.test(path)
const BUTTON_SELECTOR = /btn|button|chip/i

/** Єдині місця для Minecraft Ten поза вікі. */
const DISPLAY_FONT = {
  'features/world/WorldDetail.module.css': /^\.infoTitle$/,
}

const rawFontName = eachDeclaration(({ prop, value }, rule, path) => {
  if (!/^font(-family)?$/.test(prop) || !value.includes('minecraft')) return null
  if (path === 'shared/styles/global.css' && rule.selector === '@font-face') return null
  return 'назва шрифту напряму, потрібен токен --font-display або --font-accent'
})

const displayFontCss = eachDeclaration(({ prop, value }, rule, path) => {
  if (prop === '--font-display' || !value.includes('--font-display')) return null
  if (isWiki(path) || DISPLAY_FONT[path]?.test(rule.selector)) return null
  return 'Minecraft Ten лише для назви світу в шапці та заголовків вікі'
})

const displayFontJs = eachMatch(/--font-display|Minecraft Ten['"]/g, (_, path) =>
  isWiki(path) ? null : 'Minecraft Ten лише для назви світу в шапці та заголовків вікі',
)

const accentFontOnButtons = eachDeclaration(({ value }, rule, path) =>
  !isWiki(path) && value.includes('--font-accent') && BUTTON_SELECTOR.test(rule.selector)
    ? 'Minecraft 1.1 не для кнопок поза вікі'
    : null,
)

const buttonBorders = eachDeclaration(({ prop, value }, rule) => {
  if (!/^(border|outline)(-(top|right|bottom|left))?(-(width|style))?$/.test(prop)) return null
  if (!BUTTON_SELECTOR.test(rule.selector) || rule.selector.includes(':focus')) return null
  return /^(none|0|0px)\b|\btransparent\b/.test(value) ? null : 'кнопки без рамок і контурів'
})

// Кільце навколо вибраного (0 0 0 2px) тінню не вважаємо
const buttonShadows = eachDeclaration(({ prop, value }, rule) => {
  if (prop !== 'box-shadow' || !/btn|button/i.test(rule.selector)) return null
  return /^(none|inset|0 0 0 )/.test(value) ? null : 'кнопки без тіней'
})

const searchWithoutIcon = eachMatch(/type="search"/g, (_, path) =>
  path.endsWith('/SearchInput.jsx')
    ? null
    : 'поле пошуку без лупи, потрібен SearchInput (у світі) або SearchField',
)

const outlinedButtons = eachMatch(
  /<(?:Icon)?Button\b[^>]*?variant="outlined"/g,
  () => 'кнопки без рамок і контурів, variant="outlined" не використовуємо',
)

const hoverMoves = eachDeclaration(({ prop, value }, rule) => {
  if (!rule.selector.includes(':hover')) return null
  const moves =
    /^(translate|top|right|bottom|left|margin(-\w+)?)$/.test(prop) ||
    (prop === 'transform' && value.includes('translate'))
  return moves ? 'наведення міняє лише фон, а не положення' : null
})

const hardcodedThemeColors = eachDeclaration(({ prop, value }, _, path) => {
  if (!path.startsWith('features/world/') && !path.includes('ThemeSelector')) return null
  if (prop === 'color' && /^(#1d1a22|#0d0d0f|#121212|#000(000)?|black)$/.test(value)) {
    return `${value} не видно в темній темі, потрібна змінна --card-ink або --dialog-ink`
  }
  if (/^background(-color)?$/.test(prop) && /^(#fff(fff)?|#fbf8ff|white)$/.test(value)) {
    return `${value} не змінюється з темою, потрібна змінна --card-* або --dialog-*`
  }
  return null
})

const pixelIcons = eachMatch(/from\s+['"][^'"]*PixelIcon[^'"]*['"]/g, (_, path) =>
  path.startsWith('shared/components/PixelIcon/') ||
  /^features\/world\/components\/\w+\/\w+Section\.jsx$/.test(path)
    ? null
    : 'піксельні іконки лише в заголовках карток світу',
)

const textGlyphs = eachMatch(
  />\s*([✕✖✎×+⋯✓✔★☆←→])\s*</g,
  ([, glyph]) => `символ «${glyph}» замість іконки`,
)

const nativeDialogs = eachMatch(
  /(?<![\w.])(?:window\.)?(confirm|alert|prompt)\(/g,
  ([, name]) => `${name}() показує вікно браузера, потрібен діалог сайту`,
)

/**
 * Контурні іконки: якщо в MUI є варіант Outlined, беремо його.
 * hasOutlined(name) передає тест, бо відповідь є лише в node_modules.
 */
export const filledIcons = (hasOutlined) =>
  eachMatch(/@mui\/icons-material\/(\w+)/g, ([, name]) =>
    !/Outlined?$/.test(name) && hasOutlined(name)
      ? `іконка ${name} заповнена, є контурна ${name}Outlined`
      : null,
  )

export const designRules = {
  'шрифти через токени': rawFontName,
  'Minecraft Ten у стилях': displayFontCss,
  'Minecraft Ten у компонентах': displayFontJs,
  'Minecraft 1.1 не на кнопках': accentFontOnButtons,
  'кнопки без рамок': buttonBorders,
  'кнопки без тіней': buttonShadows,
  'пошук із лупою': searchWithoutIcon,
  'кнопки без variant="outlined"': outlinedButtons,
  'наведення без руху': hoverMoves,
  'кольори з теми світу': hardcodedThemeColors,
  'піксельні іконки лише в картках': pixelIcons,
  'іконки замість символів': textGlyphs,
  'без вікон браузера': nativeDialogs,
}
