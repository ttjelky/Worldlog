import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import RelationshipsSection, {
  OPEN_WIKI_PAGE_EVENT,
} from '../RelationshipsSection/RelationshipsSection'
import WikiBookFrame from './WikiBookFrame'
import { WikiBookCoverPage, WikiBookTocPage } from './WikiBookToc'
import { WikiEditorLeft, WikiEditorRight } from './WikiEditor'
import { WikiPageDetailLeft, WikiPageDetailRight } from './WikiPageDetail'
import { cleanWikiTitle, emptyWikiForm, extractTitles, INFOBOX_SCHEMAS } from './wikiSchemas'

const TOC_PAGE_SIZE = 10
const BOOK_ACCENT = '#7B583D'

function isFormDirty(form, editingPage) {
  if (form.cover_image instanceof File || form.cover_image_clear) return true
  if (!editingPage) {
    return (
      cleanWikiTitle(form.title) !== '' ||
      (form.content || '').trim() !== '' ||
      (form.tags || '').trim() !== '' ||
      (form.world_date || '').trim() !== '' ||
      Object.values(form.infobox || {}).some((v) => String(v || '').trim() !== '')
    )
  }
  return (
    cleanWikiTitle(form.title) !== (editingPage.title || '').trim() ||
    form.page_type !== editingPage.page_type ||
    (form.content || '') !== (editingPage.content || '') ||
    (form.tags || '') !== (editingPage.tags || '') ||
    (form.world_date || '') !== (editingPage.world_date || '') ||
    JSON.stringify(form.infobox || {}) !== JSON.stringify(editingPage.infobox || {})
  )
}

export default function WikiSection({ worldId, userRole, world = null }) {
  const qc = useQueryClient()
  const sectionRef = useRef(null)

  const [tab, setTab] = useState('pages') // 'pages' | 'graph' | 'list'
  const [tocPage, setTocPage] = useState(0)
  const [selectedPage, setSelectedPage] = useState(null)
  const [pageHistory, setPageHistory] = useState([])
  const [editingPage, setEditingPage] = useState(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({
    ...emptyWikiForm,
    cover_image: null,
    cover_image_clear: false,
  })
  const [search, setSearch] = useState('')
  const [activeTypes, setActiveTypes] = useState([])
  const [sort, setSort] = useState('updated')
  const canEdit = Boolean(userRole && userRole !== 'viewer')

  const {
    data: pages = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.wiki(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/wiki/`).then((r) => r.data),
  })

  const { notify } = useFeedback()
  const mutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id
        ? api.patch(`/worlds/${worldId}/wiki/${id}/`, payload)
        : api.post(`/worlds/${worldId}/wiki/`, payload),
    onSuccess: (res) => {
      const saved = res?.data
      if (saved) {
        setSelectedPage((cur) => (cur && cur.id === saved.id ? saved : cur))
      }
      qc.invalidateQueries({ queryKey: queryKeys.wiki(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.wikiGraph(worldId) })
      qc.invalidateQueries({ queryKey: queryKeys.world(worldId) })
    },
    onError: (err) => {
      const data = err?.response?.data
      notify(
        data?.title?.[0] ||
          data?.cover_image?.[0] ||
          data?.detail ||
          'Не вдалося зберегти сторінку вікі',
      )
    },
  })

  const undo = useUndo()
  const deletePage = (p) =>
    undo.deleteItem({
      id: p.id,
      url: `/worlds/${worldId}/wiki/${p.id}/`,
      queryKeys: [
        queryKeys.wiki(worldId),
        queryKeys.wikiGraph(worldId),
        queryKeys.world(worldId),
      ],
      message: `Сторінку «${p.title}» видалено`,
      nouns: ['сторінку', 'сторінки', 'сторінок'],
    })

  const titleIndex = useMemo(
    () => new Map(pages.map((p) => [(p.title || '').toLowerCase(), p])),
    [pages],
  )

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

  // Актуальний об'єкт вибраної сторінки (одразу підхоплює оновлення з кешу)
  const activePage = useMemo(() => {
    if (!selectedPage) return null
    return pages.find((p) => p.id === selectedPage.id) || selectedPage
  }, [pages, selectedPage])

  const referencedBy = useMemo(() => {
    if (!activePage) return []
    const title = activePage.title.toLowerCase()
    return pages.filter(
      (p) =>
        p.id !== activePage.id &&
        extractTitles(p.content).some((t) => t.toLowerCase() === title),
    )
  }, [pages, activePage])

  const nestedChildren = useMemo(() => {
    if (!activePage) return []
    const title = activePage.title.toLowerCase()
    const out = []
    pages.forEach((p) => {
      if (p.id === activePage.id) return
      const inf = p.infobox || {}
      ;(INFOBOX_SCHEMAS[p.page_type] || []).forEach((field) => {
        const tokens = String(inf[field.key] || '')
          .split(',')
          .map((s) => s.trim().toLowerCase())
        if (tokens.some((t) => t === title)) out.push({ page: p, label: field.label })
      })
    })
    return out
  }, [pages, activePage])

  const isEditing = creating || Boolean(editingPage)

  const confirmDiscardIfDirty = useCallback(() => {
    if (!isEditing) return true
    if (!isFormDirty(form, editingPage)) return true
    return window.confirm('Є незбережені зміни. Вийти без збереження?')
  }, [isEditing, form, editingPage])

  const openNew = () => {
    setTab('pages')
    setEditingPage(null)
    setForm({ ...emptyWikiForm, cover_image: null, cover_image_clear: false })
    setCreating(true)
  }

  const openNewWithTitle = (title) => {
    setTab('pages')
    setEditingPage(null)
    setForm({ ...emptyWikiForm, title, cover_image: null, cover_image_clear: false })
    setCreating(true)
  }

  const openEdit = (page) => {
    setTab('pages')
    setCreating(false)
    setEditingPage(page)
    setForm({
      title: page.title,
      page_type: page.page_type,
      emoji: page.emoji || '',
      infobox: page.infobox || {},
      tags: page.tags || '',
      world_date: page.world_date || '',
      content: page.content || '',
      cover_image: null,
      cover_image_clear: false,
    })
  }

  const discardEdit = useCallback(() => {
    if (!confirmDiscardIfDirty()) return
    setEditingPage(null)
  }, [confirmDiscardIfDirty])

  const discardCreate = useCallback(() => {
    if (!confirmDiscardIfDirty()) return
    setCreating(false)
    setForm({ ...emptyWikiForm, cover_image: null, cover_image_clear: false })
  }, [confirmDiscardIfDirty])

  const buildPayload = (f) => {
    const allowedKeys = new Set((INFOBOX_SCHEMAS[f.page_type] || []).map((field) => field.key))
    const infobox = Object.fromEntries(
      Object.entries(f.infobox || {}).filter(
        ([k, v]) => allowedKeys.has(k) && String(v || '').trim() !== '',
      ),
    )
    const hasFileOps = f.cover_image instanceof File || f.cover_image_clear
    if (hasFileOps) {
      const fd = new FormData()
      fd.append('title', cleanWikiTitle(f.title))
      fd.append('page_type', f.page_type)
      fd.append('emoji', f.emoji || '')
      fd.append('infobox', JSON.stringify(infobox))
      fd.append('tags', f.tags || '')
      fd.append('world_date', f.world_date || '')
      fd.append('content', f.content || '')
      if (f.cover_image instanceof File) fd.append('cover_image', f.cover_image)
      else if (f.cover_image_clear) fd.append('cover_image_clear', 'true')
      return fd
    }
    return {
      title: cleanWikiTitle(f.title),
      page_type: f.page_type,
      emoji: f.emoji || '',
      infobox,
      tags: f.tags,
      world_date: f.world_date,
      content: f.content,
    }
  }

  const normalizedTitle = cleanWikiTitle(form.title).toLowerCase()
  const isDuplicateTitle =
    normalizedTitle !== '' &&
    pages.some(
      (p) =>
        p.title.trim().toLowerCase() === normalizedTitle &&
        (!editingPage || p.id !== editingPage.id),
    )

  const saveEdit = () => {
    if (!cleanWikiTitle(form.title) || mutation.isPending || isDuplicateTitle) return
    mutation.mutate(
      { id: editingPage.id, payload: buildPayload(form) },
      { onSuccess: () => setEditingPage(null) },
    )
  }

  const saveCreate = () => {
    if (!cleanWikiTitle(form.title) || mutation.isPending || isDuplicateTitle) return
    mutation.mutate(
      { id: null, payload: buildPayload(form) },
      {
        onSuccess: (res) => {
          setCreating(false)
          if (res?.data) setSelectedPage(res.data)
        },
      },
    )
  }

  const openPage = useCallback((page, { pushHistory = false } = {}) => {
    setTab('pages')
    setCreating(false)
    setEditingPage(null)
    setSelectedPage((cur) => {
      if (pushHistory && cur && cur.id !== page.id) {
        setPageHistory((hist) => [...hist, cur])
      } else if (!pushHistory) {
        setPageHistory([])
      }
      return page
    })
  }, [])

  const openLinkedPage = useCallback(
    (page) => openPage(page, { pushHistory: true }),
    [openPage],
  )

  const goBackFromArticle = useCallback(() => {
    setPageHistory((hist) => {
      if (hist.length === 0) {
        setSelectedPage(null)
        return hist
      }
      const prev = hist[hist.length - 1]
      setSelectedPage(prev)
      return hist.slice(0, -1)
    })
  }, [])

  const goBackToToc = useCallback(() => {
    setPageHistory([])
    setSelectedPage(null)
  }, [])

  const openPageById = useCallback(
    (id) => {
      const page = pages.find((p) => p.id === id)
      if (page) openPage(page)
    },
    [pages, openPage],
  )

  useEffect(() => {
    const handler = (e) => {
      const targetId = typeof e.detail === 'object' ? e.detail?.id : e.detail
      const page = pages.find((p) => p.id === targetId)
      if (page) {
        if (typeof e.detail === 'object' && e.detail) e.detail.handled = true
        openPage(page)
        sectionRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
      }
    }
    window.addEventListener(OPEN_WIKI_PAGE_EVENT, handler)
    return () => window.removeEventListener(OPEN_WIKI_PAGE_EVENT, handler)
  }, [pages, openPage])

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

  const handleTabChange = (nextTab) => {
    if (nextTab === tab) return
    if (nextTab !== 'pages' && isEditing) {
      if (!confirmDiscardIfDirty()) return
      setEditingPage(null)
      setCreating(false)
    }
    setTab(nextTab)
  }

  // Навігація перегортанням куточків книги
  const navList = filteredPages.length > 0 ? filteredPages : pages
  const activeIdx = activePage ? navList.findIndex((p) => p.id === activePage.id) : -1

  let onPrev = null
  let onNext = null
  let prevLabel = 'Попередня сторінка'
  let nextLabel = 'Наступна сторінка'
  let leftPageNum = 1
  let rightPageNum = 2

  if (tab === 'pages' && !isEditing) {
    if (activePage) {
      const spreadIndex = activeIdx >= 0 ? activeIdx : 0
      const baseNum = totalTocPages * 2 + 1 + spreadIndex * 2
      leftPageNum = baseNum
      rightPageNum = baseNum + 1

      if (activeIdx > 0) {
        onPrev = () => openPage(navList[activeIdx - 1])
        prevLabel = `Попередня: ${navList[activeIdx - 1].title}`
      } else {
        onPrev = goBackToToc
        prevLabel = 'Повернутися до змісту'
      }

      if (activeIdx >= 0 && activeIdx < navList.length - 1) {
        onNext = () => openPage(navList[activeIdx + 1])
        nextLabel = `Наступна: ${navList[activeIdx + 1].title}`
      }
    } else {
      leftPageNum = safeTocPage * 2 + 1
      rightPageNum = safeTocPage * 2 + 2

      if (safeTocPage > 0) {
        onPrev = () => setTocPage((p) => Math.max(0, p - 1))
        prevLabel = 'Попередній аркуш змісту'
      }
      if (safeTocPage < totalTocPages - 1) {
        onNext = () => setTocPage((p) => Math.min(totalTocPages - 1, p + 1))
        nextLabel = 'Наступний аркуш змісту'
      } else if (filteredPages.length > 0) {
        onNext = () => openPage(filteredPages[0])
        nextLabel = `Читати: ${filteredPages[0].title}`
      }
    }
  } else if (isEditing) {
    leftPageNum = null
    rightPageNum = null
  }

  // Клавіатурна навігація: ArrowLeft / ArrowRight та Escape
  useEffect(() => {
    if (tab !== 'pages') return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (creating) {
          discardCreate()
        } else if (editingPage) {
          discardEdit()
        } else if (activePage) {
          goBackFromArticle()
        }
        return
      }
      if (isEditing || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
      const tag = document.activeElement?.tagName
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        document.activeElement?.isContentEditable
      ) {
        return
      }
      if (e.key === 'ArrowLeft' && onPrev) {
        onPrev()
      } else if (e.key === 'ArrowRight' && onNext) {
        onNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    tab,
    isEditing,
    creating,
    editingPage,
    activePage,
    onPrev,
    onNext,
    discardCreate,
    discardEdit,
    goBackFromArticle,
  ])

  const backTargetTitle =
    pageHistory.length > 0 ? pageHistory[pageHistory.length - 1]?.title : null
  const positionLabel =
    activePage && activeIdx >= 0 && navList.length > 0
      ? `${activeIdx + 1} / ${navList.length}`
      : null

  let leftPage = null
  let rightPage = null
  let fullSpread = null

  if (tab !== 'pages') {
    fullSpread = (
      <RelationshipsSection
        worldId={worldId}
        accent={BOOK_ACCENT}
        userRole={userRole}
        embedded
        forcedView={tab}
        graphHeight={560}
        onOpenWikiPage={openPageById}
      />
    )
  } else if (creating) {
    leftPage = (
      <WikiEditorLeft
        worldId={worldId}
        form={form}
        setForm={setForm}
        isNew
        duplicate={isDuplicateTitle}
        onCtrlEnter={saveCreate}
      />
    )
    rightPage = (
      <WikiEditorRight
        worldId={worldId}
        form={form}
        setForm={setForm}
        saving={mutation.isPending}
        isNew
        duplicate={isDuplicateTitle}
        existingPages={pages}
        onSave={saveCreate}
        onCancel={discardCreate}
      />
    )
  } else if (editingPage) {
    leftPage = (
      <WikiEditorLeft
        worldId={worldId}
        form={form}
        setForm={setForm}
        isNew={false}
        duplicate={isDuplicateTitle}
        currentCoverUrl={editingPage.cover_image || null}
        onCtrlEnter={saveEdit}
      />
    )
    rightPage = (
      <WikiEditorRight
        worldId={worldId}
        form={form}
        setForm={setForm}
        saving={mutation.isPending}
        isNew={false}
        duplicate={isDuplicateTitle}
        existingPages={pages}
        onSave={saveEdit}
        onCancel={discardEdit}
      />
    )
  } else if (activePage) {
    leftPage = (
      <WikiPageDetailLeft
        page={activePage}
        worldId={worldId}
        canEdit={canEdit}
        titleIndex={titleIndex}
        nestedChildren={nestedChildren}
        referencedBy={referencedBy}
        backTargetTitle={backTargetTitle}
        positionLabel={positionLabel}
        onBack={goBackFromArticle}
        onBackToToc={goBackToToc}
        onEdit={openEdit}
        onDelete={(p) => {
          deletePage(p)
          goBackToToc()
        }}
        onOpenPage={openLinkedPage}
      />
    )
    rightPage = (
      <WikiPageDetailRight
        page={activePage}
        worldId={worldId}
        canEdit={canEdit}
        titleIndex={titleIndex}
        onOpenPage={openLinkedPage}
        onCreateMissing={openNewWithTitle}
        onEdit={openEdit}
      />
    )
  } else {
    const firstArticlePageNum = totalTocPages * 2 + 1 + safeTocPage * TOC_PAGE_SIZE * 2
    leftPage = (
      <WikiBookCoverPage
        world={world}
        totalPages={pages.length}
        canEdit={canEdit}
        onCreateNew={openNew}
        search={search}
        onSearchChange={handleSearchChange}
        sort={sort}
        onSortChange={handleSortChange}
        activeTypes={activeTypes}
        onToggleType={toggleType}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetFilters}
      />
    )
    rightPage = (
      <WikiBookTocPage
        pages={tocSlice}
        totalCount={pages.length}
        isLoading={isLoading}
        isError={isError}
        onRetry={refetch}
        tocPageIndex={safeTocPage}
        totalTocPages={totalTocPages}
        pageNumberOffset={firstArticlePageNum}
        canEdit={canEdit}
        hasActiveFilters={hasActiveFilters}
        onOpenPage={openPage}
        onResetFilters={resetFilters}
      />
    )
  }

  const spreadKey = isEditing
    ? `edit-${editingPage?.id ?? 'new'}`
    : activePage
      ? `page-${activePage.id}`
      : `toc-${safeTocPage}`

  return (
    <div ref={sectionRef}>
      <WikiBookFrame
        tab={tab}
        onTabChange={handleTabChange}
        pagesCount={pages.length}
        spreadKey={spreadKey}
        leftPage={leftPage}
        rightPage={rightPage}
        fullSpread={fullSpread}
        leftPageNum={leftPageNum}
        rightPageNum={rightPageNum}
        onPrev={onPrev}
        onNext={onNext}
        prevLabel={prevLabel}
        nextLabel={nextLabel}
      />
    </div>
  )
}
