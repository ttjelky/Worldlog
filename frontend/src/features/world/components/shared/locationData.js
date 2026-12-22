import { useQuery } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'

export const locationCategories = [
  ['farm', 'Ферма'],
  ['mine', 'Шахта'],
  ['town', 'Містечко'],
  ['base', 'База'],
  ['structure', 'Структура'],
  ['biome', 'Біом'],
  ['build', 'Споруда'],
  ['poi', 'Точка інтересу'],
  ['other', 'Інше'],
]
export const locationCategoryLabels = Object.fromEntries(locationCategories)
const legacyCategoryLabels = {
  village: locationCategoryLabels.town,
  temple: locationCategoryLabels.build,
}

export const locationDimensions = [
  ['overworld', 'Звичайний світ'],
  ['nether', 'Незер'],
  ['end', 'Енд'],
]
export const locationDimensionLabels = Object.fromEntries(locationDimensions)

export function dimensionLabel(dimension) {
  return locationDimensionLabels[dimension] || locationDimensionLabels.overworld
}

export function categoryLabel(category) {
  return (
    legacyCategoryLabels[category] ||
    locationCategoryLabels[category] ||
    locationCategoryLabels.other
  )
}

/**
 * Спільне джерело локацій світу. React Query дедуплікує запит, тому
 * всі секції користуються тим самим кешем, що й картка «Локації».
 */
export function useLocations(worldId) {
  return useQuery({
    queryKey: queryKeys.locations(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/locations/`).then((r) => r.data),
    enabled: Boolean(worldId),
  })
}
