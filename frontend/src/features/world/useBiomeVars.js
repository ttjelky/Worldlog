import { useLayoutEffect } from 'react'
import { getWorldTheme, themePortalVars } from './themes'

/**
 * Кольори карток і діалогів теми стоять на body, бо вікна й меню рендеряться порталом
 * поза сторінкою світу і мають бачити ті самі кольори.
 */
export default function useBiomeVars(themeId) {
  useLayoutEffect(() => {
    if (!themeId) return undefined
    const theme = getWorldTheme(themeId)
    const vars = Object.entries(themePortalVars(theme))
    const { style, dataset } = document.body
    dataset.theme = theme.isDark ? 'dark' : 'light'
    vars.forEach(([name, value]) => style.setProperty(name, value))
    return () => {
      delete dataset.theme
      vars.forEach(([name]) => style.removeProperty(name))
    }
  }, [themeId])
}
