import { forwardRef, memo } from 'react'
import SvgIcon from '@mui/material/SvgIcon'
import { GLYPHS, GRID } from './glyphs'

// Розмір іконки прив'язується до кратного 8px (для сітки 16×16 на 2× екранах
// піксель гліфа = ціле число фізичних пікселів). Якщо браузер не підтримує CSS round(), лишається 1em.
const SNAP = 'round(nearest, 1em, 8px)'
const SIZE_SX = { width: SNAP, height: SNAP }

// Об'єднує горизонтальні серії пікселів в один <path>, щоб DOM був легким.
export function glyphToPath(rows) {
  let d = ''
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      if (row[x] === '#') {
        let w = 1
        while (row[x + w] === '#') w += 1
        d += `M${x} ${y}h${w}v1h-${w}z`
        x += w
      } else {
        x += 1
      }
    }
  })
  return d
}

export function createPixelIcon(name) {
  const rows = GLYPHS[name]
  const path = glyphToPath(rows)
  const Icon = forwardRef(function PixelIcon({ sx, ...props }, ref) {
    const extra = Array.isArray(sx) ? sx : [sx]
    return (
      <SvgIcon
        ref={ref}
        viewBox={`0 0 ${GRID} ${GRID}`}
        shapeRendering="crispEdges"
        {...props}
        sx={[SIZE_SX, ...extra.filter(Boolean)]}
      >
        <path d={path} />
      </SvgIcon>
    )
  })
  Icon.displayName = `PixelIcon(${name})`
  return memo(Icon)
}
