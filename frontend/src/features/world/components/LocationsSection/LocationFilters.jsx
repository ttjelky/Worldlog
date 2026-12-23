import { locationCategories, locationDimensions } from '../shared/locationData'
import FilterBar, { FilterSelect } from '../shared/FilterBar'

export default function LocationFilters({ filters, onChange }) {
  const set = (key) => (value) => onChange({ ...filters, [key]: value })
  return (
    <FilterBar
      search={filters.search}
      onSearch={set('search')}
      placeholder="Знайти локацію"
      active={[filters.category, filters.dimension].filter(Boolean).length}
    >
      <FilterSelect
        label="Категорія"
        allLabel="Усі категорії"
        value={filters.category}
        onChange={set('category')}
        options={locationCategories}
      />
      <FilterSelect
        label="Вимір"
        allLabel="Усі виміри"
        value={filters.dimension}
        onChange={set('dimension')}
        options={locationDimensions}
      />
      <FilterSelect
        label="Порядок"
        value={filters.sort}
        onChange={set('sort')}
        options={[
          ['name', 'За назвою'],
          ['newest', 'Спочатку нові'],
          ['distance', 'Ближчі до 0, 0'],
        ]}
      />
    </FilterBar>
  )
}
