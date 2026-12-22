import { useMemo, useState } from 'react'

export const TOC_PAGE_SIZE = 10

// Пошук, фільтр за типом, сортування й пагінація змісту вікі.
export function useWikiFilters(pages) {
  const [tocPage, setTocPage] = useState(0)
  const [search, setSearch] = useState('')
  const [activeTypes, setActiveTypes] = useState([])
  const [sort, setSort] = useState('updated')

  const filteredPages = useMemo(() => {
    let result = pages
    if (activeTypes.length) result = result.filter((p) => activeTypes.includes(p.page_type))
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter((p) =>
        `${p.title} ${p.content || ''} ${p.tags || ''} ${JSON.stringify(p.infobox || {})}`
          .toLowerCase()
          .includes(q),
      )
    }
    return [...result].sort((a, b) => {
      if (sort === 'alpha') return a.title.localeCompare(b.title, 'uk')
      if (sort === 'created') return new Date(b.created_at) - new Date(a.created_at)
      return new Date(b.updated_at) - new Date(a.updated_at)
    })
  }, [pages, activeTypes, search, sort])

  const totalTocPages = Math.max(1, Math.ceil(filteredPages.length / TOC_PAGE_SIZE))
  const safeTocPage = Math.min(tocPage, totalTocPages - 1)
  const tocSlice = useMemo(
    () => filteredPages.slice(safeTocPage * TOC_PAGE_SIZE, (safeTocPage + 1) * TOC_PAGE_SIZE),
    [filteredPages, safeTocPage],
  )

  const toggleType = (value) => {
    setTocPage(0)
    setActiveTypes((cur) =>
      cur.includes(value) ? cur.filter((t) => t !== value) : [...cur, value],
    )
  }

  const handleSearchChange = (val) => {
    setTocPage(0)
    setSearch(val)
  }

  const handleSortChange = (val) => {
    setTocPage(0)
    setSort(val)
  }

  const hasActiveFilters = activeTypes.length > 0 || search.trim() !== ''
  const resetFilters = () => {
    setTocPage(0)
    setActiveTypes([])
    setSearch('')
  }

  return {
    search,
    sort,
    activeTypes,
    filteredPages,
    tocSlice,
    safeTocPage,
    totalTocPages,
    setTocPage,
    toggleType,
    handleSearchChange,
    handleSortChange,
    hasActiveFilters,
    resetFilters,
  }
}
