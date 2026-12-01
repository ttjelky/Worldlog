import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MenuBookOutlined as MenuBookOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import SectionHeading, { SectionAddButton, SectionExpandButton } from '../shared/SectionHeading'
import sharedStyles from '../shared/section.module.css'
import { useExpandableCard } from '../shared/ExpandableCard'
import { useUndo } from '../../../../shared/undo/UndoProvider'
import { useFeedback } from '../../../../shared/feedback/FeedbackProvider'
import RelationshipsSection, {
  OPEN_WIKI_PAGE_EVENT,
} from '../RelationshipsSection/RelationshipsSection'
import WikiEditor, { NewPageCard } from './WikiEditor'
import WikiPageDetail from './WikiPageDetail'
import WikiToolbar from './WikiToolbar'
import {
  cleanWikiTitle,
  emptyWikiForm,
  extractTitles,
  formatWikiDate,
  INFOBOX_SCHEMAS,
  PAGE_TYPE_LABELS,
  renderWikiContent,
  snippetOf,
  WikiTypeIcon,
} from './wikiSchemas'
import styles from './WikiSection.module.css'

export default function WikiSection({ worldId, accent, userRole }) {
  const qc = useQueryClient()
  const section = useExpandableCard()

  const [tab, setTab] = useState('pages') // 'pages' | 'graph' | 'list'
  const [selectedPage, setSelectedPage] = useState(null)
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
  const canEdit = userRole && userRole !== 'viewer'
  const prevModal = useRef(section.modal)

  useEffect(() => {
    if (prevModal.current && !section.modal) {
      setSelectedPage(null)
      setEditingPage(null)
      setCreating(false)
    }
    prevModal.current = section.modal
  }, [section.modal])

  const { data: pages = [] } = useQuery({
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
      notify(data?.title?.[0] || data?.cover_image?.[0] || data?.detail || 'Не вдалося зберегти сторінку вікі')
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

  const referencedBy = useMemo(() => {
    if (!selectedPage) return []
    const title = selectedPage.title.toLowerCase()
    return pages.filter(
      (p) =>
        p.id !== selectedPage.id &&
        extractTitles(p.content).some((t) => t.toLowerCase() === title),
    )
  }, [pages, selectedPage])

  const nestedChildren = useMemo(() => {
    if (!selectedPage) return []
    const title = selectedPage.title.toLowerCase()
    const out = []
    pages.forEach((p) => {
      if (p.id === selectedPage.id) return
      const inf = p.infobox || {}
      ;(INFOBOX_SCHEMAS[p.page_type] || []).forEach((field) => {
        const tokens = String(inf[field.key] || '')
          .split(',')
          .map((s) => s.trim().toLowerCase())
        if (tokens.some((t) => t === title)) out.push({ page: p, label: field.label })
      })
    })
    return out
  }, [pages, selectedPage])

  const visiblePages = section.modal ? filteredPages : filteredPages.slice(0, 4)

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
  const discardEdit = () => setEditingPage(null)
  const discardCreate = () => {
    setCreating(false)
    setForm({ ...emptyWikiForm, cover_image: null, cover_image_clear: false })
  }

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
  const saveCreate = (close) => {
    if (!cleanWikiTitle(form.title) || mutation.isPending || isDuplicateTitle) return
    mutation.mutate(
      { id: null, payload: buildPayload(form) },
      {
        onSuccess: (res) => {
          setCreating(false)
          if (res?.data && section.modal) setSelectedPage(res.data)
          close?.()
        },
      },
    )
  }

  const openPage = (page) => {
    setTab('pages')
    setCreating(false)
    setEditingPage(null)
    setSelectedPage(page)
    if (!section.modal) section.open()
  }

  const openPageById = (id) => {
    const page = pages.find((p) => p.id === id)
    if (page) openPage(page)
  }

  useEffect(() => {
    const handler = (e) => {
      const targetId = typeof e.detail === 'object' ? e.detail?.id : e.detail
      const page = pages.find((p) => p.id === targetId)
      if (page) {
        if (typeof e.detail === 'object' && e.detail) e.detail.handled = true
        openPage(page)
      }
    }
    window.addEventListener(OPEN_WIKI_PAGE_EVENT, handler)
    return () => window.removeEventListener(OPEN_WIKI_PAGE_EVENT, handler)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages, section])

  const toggleType = (value) =>
    setActiveTypes(
      activeTypes.includes(value)
        ? activeTypes.filter((t) => t !== value)
        : [...activeTypes, value],
    )

  const hasActiveFilters = activeTypes.length > 0 || search.trim() !== ''
  const resetFilters = () => {
    setActiveTypes([])
    setSearch('')
  }

  return (
    <div className={sharedStyles.card} style={{ '--accent': accent }}>
      <div className={sharedStyles.sectionHeader}>
        <SectionHeading
          icon={<MenuBookOutlinedIcon fontSize="small" />}
          title="Вікі"
          count={pages.length}
        />
        <div className={sharedStyles.sectionActions}>
          <div
            role="tablist"
            aria-label="Режим Вікі"
            style={{
              display: 'inline-flex',
              background: 'var(--card-tile)',
              borderRadius: 999,
              padding: 2,
              gap: 2,
            }}
          >
            {[
              ['pages', 'Сторінки'],
              ['graph', 'Граф'],
              ['list', "Зв'язки"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => {
                  setTab(id)
                  if (id !== 'pages') {
                    setSelectedPage(null)
                    setEditingPage(null)
                    setCreating(false)
                  }
                }}
                style={{
                  border: 'none',
                  borderRadius: 999,
                  padding: '4px 10px',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  background: tab === id ? 'var(--accent)' : 'transparent',
                  color: tab === id ? '#fff' : 'var(--card-muted)',
                  transition: 'background 0.15s ease, color 0.15s ease',
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === 'pages' && canEdit && (
            <SectionAddButton label="Нова сторінка" onClick={openNew} />
          )}
          <SectionExpandButton />
        </div>
      </div>

      {tab !== 'pages' ? (
        <RelationshipsSection
          worldId={worldId}
          accent={accent}
          userRole={userRole}
          embedded
          forcedView={tab}
          onOpenWikiPage={openPageById}
        />
      ) : (
        <div
          className={`${sharedStyles.body} ${styles.wikiContent} ${
            section.modal ? styles.wikiContentFull : ''
          }`}
        >
          {section.modal && creating ? (
            <WikiEditor
              worldId={worldId}
              accent={accent}
              form={form}
              setForm={setForm}
              saving={mutation.isPending}
              isNew
              duplicate={isDuplicateTitle}
              existingPages={pages}
              onSave={() => saveCreate()}
              onCancel={discardCreate}
            />
          ) : section.modal && selectedPage ? (
            editingPage ? (
              <WikiEditor
                worldId={worldId}
                accent={accent}
                form={form}
                setForm={setForm}
                saving={mutation.isPending}
                isNew={false}
                duplicate={isDuplicateTitle}
                currentCoverUrl={editingPage.cover_image || null}
                existingPages={pages}
                onSave={saveEdit}
                onCancel={discardEdit}
              />
            ) : (
              <WikiPageDetail
                page={selectedPage}
                worldId={worldId}
                canEdit={canEdit}
                titleIndex={titleIndex}
                nestedChildren={nestedChildren}
                referencedBy={referencedBy}
                onBack={() => setSelectedPage(null)}
                onEdit={openEdit}
                onDelete={(p) => {
                  deletePage(p)
                  setSelectedPage(null)
                }}
                onOpenPage={openPage}
                onCreateMissing={openNewWithTitle}
              />
            )
          ) : (
            <>
              {(section.modal || section.full) && (
                <WikiToolbar
                  search={search}
                  onSearchChange={setSearch}
                  sort={sort}
                  onSortChange={setSort}
                  activeTypes={activeTypes}
                  onToggleType={toggleType}
                  hasActiveFilters={hasActiveFilters}
                  onResetFilters={resetFilters}
                />
              )}

              <div className={`${styles.pagesGrid} ${section.full ? styles.pagesGridWide : ''}`}>
                {canEdit && creating && !section.modal && (
                  <NewPageCard
                    worldId={worldId}
                    accent={accent}
                    form={form}
                    setForm={setForm}
                    saving={mutation.isPending}
                    duplicate={isDuplicateTitle}
                    onSave={saveCreate}
                    onDiscard={discardCreate}
                  />
                )}
                {visiblePages.map((page) => (
                  <div
                    key={page.id}
                    className={styles.pageCard}
                    role="link"
                    tabIndex={0}
                    aria-label={`Відкрити сторінку «${page.title}»`}
                    onClick={() => openPage(page)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        openPage(page)
                      }
                    }}
                  >
                    <div
                      className={styles.pageCardThumb}
                      style={
                        page.cover_image
                          ? {
                              backgroundImage: `linear-gradient(to top, rgba(0,0,0,0.6), rgba(0,0,0,0.15)), url(${page.cover_image})`,
                              backgroundSize: 'cover',
                              backgroundPosition: 'center',
                            }
                          : undefined
                      }
                    >
                      {!page.cover_image && (
                        <span className={styles.pageCardEmoji}>
                          <WikiTypeIcon type={page.page_type} fontSize={34} />
                        </span>
                      )}
                      <span className={styles.pageCardType}>
                        {PAGE_TYPE_LABELS[page.page_type] || page.page_type}
                      </span>
                    </div>
                    <div className={styles.pageCardTitle}>{page.title}</div>
                    {page.content && (
                      <div className={styles.pageCardSnippet}>
                        {renderWikiContent(
                          snippetOf(page.content),
                          titleIndex,
                          openPage,
                          canEdit ? openNewWithTitle : undefined,
                        )}
                      </div>
                    )}
                    <div className={styles.pageCardFooter}>
                      {page.tags && (
                        <span className={styles.tagRow}>
                          {page.tags
                            .split(',')
                            .map((t) => t.trim())
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((t, i) => (
                              <span key={i} className={styles.tag}>
                                #{t}
                              </span>
                            ))}
                        </span>
                      )}
                      <span className={styles.pageCardUpdated}>
                        {formatWikiDate(page.updated_at)}
                      </span>
                    </div>
                  </div>
                ))}
                {filteredPages.length === 0 && !creating && (
                  <p className={styles.emptyState}>
                    {pages.length === 0
                      ? canEdit
                        ? 'Вікі ще порожня. Додай першу сторінку.'
                        : 'Вікі ще порожня.'
                      : 'Нічого не знайдено.'}
                    {pages.length > 0 && hasActiveFilters && (
                      <button
                        type="button"
                        className={styles.emptyReset}
                        onClick={resetFilters}
                      >
                        Скинути пошук і фільтри
                      </button>
                    )}
                  </p>
                )}
              </div>

              {!section.modal && filteredPages.length > 4 && (
                <div className={styles.showAllWrap}>
                  <button type="button" className={styles.showAllBtn} onClick={section.open}>
                    Показати всі ({filteredPages.length})
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
