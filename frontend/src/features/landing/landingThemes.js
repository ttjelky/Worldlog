import { themeVars } from '../../shared/ui'
import { WORLD_THEMES } from '../world/themes'

/** Обкладинка, яка пасує до кольору біому: шапка переходить у нього без різкої межі. */
const COVERS = {
  sulfur_caves: '/location-covers/trial-chamber-hall.jpg',
  amethyst: '/world-covers/moonlit-lake.jpg',
  trial_palace: '/world-covers/deep-portal.jpg',
  dappled_forest: '/world-covers/ancient-ruins.jpg',
  cherry_grove: '/world-covers/sunset-swamp.jpg',
  skies: '/world-covers/frozen-shipwreck.jpg',
  desert: '/world-covers/sky-temple.jpg',
  pale_garden: '/world-covers/rainy-towers.jpg',
}

export const BIOMES = Object.values(WORLD_THEMES).map((theme) => ({
  ...theme,
  image: COVERS[theme.id],
}))

export const FIRST_BIOME = BIOMES.find((biome) => biome.id === 'cherry_grove')

/** Ті самі три рівні, що й на сторінці світу: сторінка, картка, плитка. */
export const biomeVars = (biome) => ({
  ...themeVars(biome),
  '--hero-color': biome.accentRed,
  '--card': biome.cardBg,
  '--tile': biome.tileBg,
  '--muted': biome.cardMuted,
})
