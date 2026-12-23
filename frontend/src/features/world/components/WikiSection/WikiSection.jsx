import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { scrollBehavior } from '../../../../shared/utils/motion'
import { OPEN_WIKI_PAGE_EVENT } from '../RelationshipsSection/wikiPageEvents'
import { buildWikiPayload, findNestedChildren, isFormDirty } from './wikiForm'
import { TOC_PAGE_SIZE, useWikiFilters } from './useWikiFilters'
import { useWikiKeyboardNav } from './useWikiKeyboardNav'
import WikiBookFrame from './WikiBookFrame'
import WikiDiscardDialog from './WikiDiscardDialog'
import { WikiBookCoverPage, WikiBookTocPage } from './WikiBookToc'
import { WikiEditorLeft, WikiEditorRight } from './WikiEditor'
import { WikiPageDetailLeft, WikiPageDetailRight } from './WikiPageDetail'
import { cleanWikiTitle, emptyWikiForm, extractTitles } from './wikiSchemas'

const RelationshipsSection = lazy(() => import('../RelationshipsSection/RelationshipsSection'))

export default function WikiSection({ worldId, userRole, world = null }) {
  const qc = useQueryClient()
  const sectionRef = useRef(null)

  const [tab, setTab] = useState('pages') // 'pages' | 'graph' | 'list'
  const [selectedPage, setSelectedPage] = useState(null)
  const [pageHistory, setPageHistory] = useState([])
  const [editingPage, setEditingPage] = useState(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({
    ...emptyWikiForm,
    cover_image: null,
    cover_image_clear: false,
  })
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
      queryKeys: [queryKeys.wiki(worldId), queryKeys.wikiGraph(worldId), queryKeys.world(worldId)],
      message: `Сторінку «${p.title}» видалено`,
      nouns: ['сторінку', 'сторінки', 'сторінок'],
    })

  const titleIndex = useMemo(
    () => new Map(pages.map((p) => [(p.title || '').toLowerCase(), p])),
    [pages],
  )

  const {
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
  } = useWikiFilters(pages)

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
        p.id !== activePage.id && extractTitles(p.content).some((t) => t.toLowerCase() === title),
    )
  }, [pages, activePage])

  const nestedChildren = useMemo(() => findNestedChildren(pages, activePage), [pages, activePage])

  const isEditing = creating || Boolean(editingPage)

  // Дія, що чекає на відповідь про незбережені зміни
  const [pendingDiscard, setPendingDiscard] = useState(null)
  const guardDiscard = useCallback(
    (action) => {
      if (isEditing && isFormDirty(form, editingPage)) setPendingDiscard(() => action)
      else action()
    },
    [isEditing, form, editingPage],
  )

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
    guardDiscard(() => setEditingPage(null))
  }, [guardDiscard])

  const discardCreate = useCallback(() => {
    guardDiscard(() => {
      setCreating(false)
      setForm({ ...emptyWikiForm, cover_image: null, cover_image_clear: false })
    })
  }, [guardDiscard])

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
      { id: editingPage.id, payload: buildWikiPayload(form) },
      { onSuccess: () => setEditingPage(null) },
    )
  }

  const saveCreate = () => {
    if (!cleanWikiTitle(form.title) || mutation.isPending || isDuplicateTitle) return
    mutation.mutate(
      { id: null, payload: buildWikiPayload(form) },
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

  const openLinkedPage = useCallback((page) => openPage(page, { pushHistory: true }), [openPage])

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
        sectionRef.current?.scrollIntoView?.({ behavior: scrollBehavior(), block: 'start' })
      }
    }
    window.addEventListener(OPEN_WIKI_PAGE_EVENT, handler)
    return () => window.removeEventListener(OPEN_WIKI_PAGE_EVENT, handler)
  }, [pages, openPage])

  const handleTabChange = (nextTab) => {
    if (nextTab === tab) return
    if (nextTab !== 'pages' && isEditing) {
      guardDiscard(() => {
        setEditingPage(null)
        setCreating(false)
        setTab(nextTab)
      })
      return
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

  useWikiKeyboardNav({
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
  })

  const backTargetTitle = pageHistory.length > 0 ? pageHistory[pageHistory.length - 1]?.title : null

  let leftPage = null
  let rightPage = null
  let fullSpread = null

  if (tab !== 'pages') {
    fullSpread = (
      <Suspense fallback={null}>
        <RelationshipsSection
          worldId={worldId}
          userRole={userRole}
          view={tab}
          onOpenWikiPage={openPageById}
        />
      </Suspense>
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
      <WikiDiscardDialog
        open={Boolean(pendingDiscard)}
        onStay={() => setPendingDiscard(null)}
        onDiscard={() => {
          pendingDiscard()
          setPendingDiscard(null)
        }}
      />
    </div>
  )
}
