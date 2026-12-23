import { useLayoutEffect } from 'react'
import { getWorldTheme, themeCardVars } from './themes'

/**
 * Кольори карток теми стоять на body, бо вікна й меню рендеряться порталом
 * поза сторінкою світу і мають бачити ті самі кольори.
 */
export default function useBiomeVars(themeId) {
  useLayoutEffect(() => {
    if (!themeId) return undefined
    const vars = Object.entries(themeCardVars(getWorldTheme(themeId)))
    const { style } = document.body
    vars.forEach(([name, value]) => style.setProperty(name, value))
    return () => vars.forEach(([name]) => style.removeProperty(name))
  }, [themeId])
}
