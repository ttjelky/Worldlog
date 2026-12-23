import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { designRules, filledIcons } from './designRules'

const SRC = join(process.cwd(), 'src')
const ICONS = dirname(createRequire(join(SRC, 'main.jsx')).resolve('@mui/icons-material/Add'))

/* Іконки, у яких заповнений вигляд щось означає: закріплено, позначено зіркою.
   Решта мають однаковий малюнок в обох варіантах. */
const MEANINGFUL_FILL = ['PushPin', 'Star']

const shape = (name) => readFileSync(join(ICONS, `${name}.js`), 'utf8').match(/\bd: "[^"]*"/g)
const hasOutlined = (name) =>
  !MEANINGFUL_FILL.includes(name) &&
  existsSync(join(ICONS, `${name}Outlined.js`)) &&
  String(shape(name)) !== String(shape(`${name}Outlined`))

const rules = { ...designRules, 'контурні іконки': filledIcons(hasOutlined) }

const files = readdirSync(SRC, { recursive: true })
  .filter((path) => /\.(css|jsx?)$/.test(path) && !/\.test\.|designRules/.test(path))
  .map((path) => ({
    path: relative(SRC, join(SRC, path)).split(sep).join('/'),
    source: readFileSync(join(SRC, path), 'utf8'),
  }))

describe('правила дизайну в коді сайту', () => {
  it('знаходить файли для перевірки', () => {
    expect(files.length).toBeGreaterThan(100)
  })

  it.each(Object.entries(rules))('%s', (_, check) => {
    const problems = files.flatMap(({ path, source }) =>
      check(path, source).map(({ line, message }) => `src/${path}:${line} ${message}`),
    )
    expect(problems).toEqual([])
  })
})

/* Кожне правило має ловити порушення і не чіпати правильний код */
const CSS = 'features/world/A.module.css'
const JSX = 'features/world/A.jsx'
const examples = [
  [
    'шрифти через токени',
    CSS,
    `.a { font-family: 'Minecraft 1.1'; }`,
    `.a { font-family: var(--font-accent); }`,
  ],
  [
    'Minecraft Ten у стилях',
    CSS,
    `.a { font-family: var(--font-display); }`,
    `.a { font-family: inherit; }`,
  ],
  [
    'Minecraft Ten у компонентах',
    JSX,
    `const a = 'var(--font-display)'`,
    `const a = 'var(--font-ui)'`,
  ],
  [
    'Minecraft 1.1 не на кнопках',
    CSS,
    `.saveBtn { font-family: var(--font-accent); }`,
    `.title { font-family: var(--font-accent); }`,
  ],
  [
    'кнопки без рамок',
    CSS,
    `@media (hover: hover) { .btn { border: 1px solid red; } }`,
    `.btn { border: none; } .btn:focus-visible { outline: 2px solid red; }`,
  ],
  [
    'кнопки без тіней',
    CSS,
    `.saveBtn { box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2); }`,
    `.saveBtn { box-shadow: none; } .panel { box-shadow: 0 4px 16px red; }`,
  ],
  ['пошук із лупою', JSX, `<input type="search" />`, `<SearchInput placeholder="Знайти" />`],
  [
    'кнопки без variant="outlined"',
    JSX,
    `<Button size="small" variant="outlined">`,
    `<TextField variant="outlined">`,
  ],
  [
    'наведення без руху',
    CSS,
    `.a:hover { transform: translateY(-2px); }`,
    `.a:hover { background: red; }`,
  ],
  [
    'кольори з теми світу',
    CSS,
    `.a { background: #ffffff; }`,
    `.a { background: var(--card-tile, #ffffff); }`,
  ],
  [
    'піксельні іконки лише в картках',
    JSX,
    `import { A } from '../PixelIcon/icons'`,
    `import { A } from './icons'`,
  ],
  ['іконки замість символів', JSX, `<button>✕</button>`, `<button><Close /></button>`],
  ['без вікон браузера', JSX, `if (window.confirm('?')) go()`, `modal.confirm('?')`],
  [
    'контурні іконки',
    JSX,
    `import A from '@mui/icons-material/Public'`,
    `import A from '@mui/icons-material/PublicOutlined'`,
  ],
]

describe('самі перевірки', () => {
  it('мають приклад для кожного правила', () => {
    expect(examples.map(([name]) => name).sort()).toEqual(Object.keys(rules).sort())
  })

  it.each(examples)('%s: ловить порушення', (name, path, bad, good) => {
    expect(rules[name](path, bad)).toHaveLength(1)
    expect(rules[name](path, good)).toEqual([])
  })

  it('пропускають виняток лише з поясненням', () => {
    const check = rules['кольори з теми світу']
    expect(check(CSS, `.a { /* design-ok: поверх фото */ background: #fff; }`)).toEqual([])
    expect(check(CSS, `.a { /* design-ok: */ background: #fff; }`)).toHaveLength(1)
  })

  it('називають рядок порушення', () => {
    const [problem] = rules['кольори з теми світу'](CSS, `/* а\nб */\n.a {\n  background: #fff;\n}`)
    expect(problem.line).toBe(4)
  })
})
