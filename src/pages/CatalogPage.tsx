import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import GearCard from '../components/GearCard'
import { CustomEntry, SuggestionRow } from '../components/SearchSuggestions'
import { CATEGORY_ORDER, getCategory } from '../data/categories'
import { searchSeed } from '../lib/search'
import { SEED_GEAR, useGearStore } from '../state/GearStore'
import { useCompare } from '../ui/CompareProvider'
import { useUi } from '../ui/UiProvider'

const SEED_ID_SET = new Set(SEED_GEAR.map((item) => item.id))

export default function CatalogPage() {
  const { ready, rows, gear, error, addFromSeed } = useGearStore()
  const { flash, openCustom, openDetail } = useUi()
  const compare = useCompare()
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [category, setCategory] = useState('all')
  const blurTimer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (blurTimer.current !== null) window.clearTimeout(blurTimer.current)
    }
  }, [])

  function openSearchDropdown() {
    if (blurTimer.current !== null) {
      window.clearTimeout(blurTimer.current)
      blurTimer.current = null
    }
    setSearchFocused(true)
  }

  function scheduleCloseSearchDropdown() {
    if (blurTimer.current !== null) window.clearTimeout(blurTimer.current)
    blurTimer.current = window.setTimeout(() => {
      blurTimer.current = null
      setSearchFocused(false)
    }, 120)
  }

  // 全部种子装备（如已被用户加入并改过参数则展示用户版本）+ 自定义装备
  const catalogGear = useMemo(() => {
    const ownedById = new Map(gear.map((item) => [item.id, item]))
    const mergedSeed = SEED_GEAR.map((seed) => ownedById.get(seed.id) ?? seed)
    const customOnly = gear.filter((item) => !SEED_ID_SET.has(item.id))
    return [...mergedSeed, ...customOnly]
  }, [gear])

  const rowByGearId = useMemo(
    () => new Map(rows.map((row) => [row.gear.id, row])),
    [rows],
  )

  const categoryGear = useMemo(
    () =>
      category === 'all'
        ? catalogGear
        : catalogGear.filter((item) => item.category === category),
    [catalogGear, category],
  )

  const hits = useMemo(
    () => searchSeed(categoryGear, query, new Set(), 8),
    [categoryGear, query],
  )

  const customCount = catalogGear.length - SEED_GEAR.length

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of catalogGear) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1)
    }
    return counts
  }, [catalogGear])

  const presentCategories = useMemo(() => {
    const known = CATEGORY_ORDER.filter((id) => (categoryCounts.get(id) ?? 0) > 0)
    // 导入的数据里可能有品类表之外的 category，附在最后，不要藏起来
    const extra = Array.from(categoryCounts.keys()).filter((id) => !CATEGORY_ORDER.includes(id))
    return [...known, ...extra]
  }, [categoryCounts])

  const filtered = useMemo(() => {
    const trimmed = query.trim()
    if (trimmed) {
      return searchSeed(categoryGear, trimmed, new Set(), categoryGear.length).map((hit) => hit.gear)
    }
    return [...categoryGear].sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a.category)
      const ib = CATEGORY_ORDER.indexOf(b.category)
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib) || a.weight_g - b.weight_g
    })
  }, [categoryGear, query])

  async function handleAdd(seedId: string) {
    await addFromSeed(seedId)
    const item = SEED_GEAR.find((seed) => seed.id === seedId)
    flash(`已加入清单${item ? `：${item.name}` : ''}`)
  }

  async function handlePick(seedId: string) {
    await handleAdd(seedId)
    setQuery('')
    setSearchFocused(false)
  }

  return (
    <>
      <section className="border-b border-line bg-surface [background-image:radial-gradient(circle_at_85%_20%,rgba(217,93,57,0.07),transparent_40%),radial-gradient(circle_at_12%_80%,rgba(30,58,47,0.06),transparent_45%)]">
        <div className="mx-auto max-w-page px-5 py-7 md:py-8">
          <span className="eyebrow">
            装备库 · 共 {catalogGear.length} 件
            {customCount > 0 ? `（含 ${customCount} 件自定义）` : ''}
          </span>
          <h1 className="mb-2.5 mt-3 text-[26px] font-semibold leading-[1.2] tracking-[-0.02em] text-ink md:text-[32px]">
            挑对一件装备，少背两斤弯路
          </h1>
          <p className="mb-5 max-w-2xl text-[15px] leading-relaxed text-ink-2">
            浏览全部种子装备或按品类筛选，一键加入你的清单；也可以录入自己的私藏装备。
            所有数据只存在这台设备的浏览器里。
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" className="btn-primary" onClick={() => navigate('/pack')}>
              查看我的清单{rows.length > 0 ? `（${rows.length}）` : ''}
            </button>
            <button type="button" className="btn-ghost" onClick={() => openCustom()}>
              录入自定义装备
            </button>
          </div>
        </div>
      </section>

      <main
        className={`mx-auto max-w-page px-5 pt-6 ${
          compare.ids.length > 0 ? 'pb-48' : 'pb-24'
        }`}
      >
        {error ? (
          <p className="mb-4 rounded border border-[#f2d5cb] bg-[#fdf2ee] px-3 py-2 text-xs text-danger">
            数据读取失败：{error}
          </p>
        ) : null}

        <div className="relative mb-4">
          <input
            className="field h-11 pl-9 text-[15px]"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              openSearchDropdown()
            }}
            onFocus={openSearchDropdown}
            onBlur={scheduleCloseSearchDropdown}
            placeholder="搜品牌、型号、品类或面料（如 Osprey / 抓绒 / Dyneema）…"
            aria-label="搜索种子库装备"
          />
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-ink-3"
            aria-hidden
          >
            ⌕
          </span>

          {searchFocused && query.trim().length > 0 ? (
            <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-96 overflow-y-auto rounded-md border border-line bg-surface shadow-lift">
              {hits.length > 0 ? (
                hits.map((hit) => {
                  const row = rowByGearId.get(hit.gear.id)
                  return (
                    <SuggestionRow
                      key={hit.gear.id}
                      gear={hit.gear}
                      owned={row != null}
                      qty={row?.item.qty ?? 1}
                      onPick={(id) => void handlePick(id)}
                      onOpen={(id) => {
                        setSearchFocused(false)
                        openDetail(id)
                      }}
                    />
                  )
                })
              ) : (
                <div className="px-3 py-2.5 text-xs text-ink-3">
                  {category === 'all' ? '装备库里没有匹配项' : '当前品类下没有匹配项'}
                </div>
              )}
              <CustomEntry query={query} onCustom={(name) => openCustom(name)} />
            </div>
          ) : null}
        </div>

        {!ready ? (
          <p className="py-12 text-center text-sm text-ink-3">正在读取本地数据…</p>
        ) : (
          <>
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="装备品类">
                <button
                  type="button"
                  role="tab"
                  aria-selected={category === 'all'}
                  className={`pill ${category === 'all' ? 'pill-active' : ''}`}
                  onClick={() => setCategory('all')}
                >
                  全部 {catalogGear.length}
                </button>
                {presentCategories.map((id) => {
                  const count = categoryCounts.get(id) ?? 0
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={category === id}
                      className={`pill ${category === id ? 'pill-active' : ''}`}
                      onClick={() => setCategory(id)}
                    >
                      {getCategory(id).label} {count}
                    </button>
                  )
                })}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" className="btn-primary btn-sm" onClick={() => openCustom()}>
                  ＋ 自定义装备
                </button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/pack')}>
                  去我的清单 →
                </button>
              </div>
            </div>

            <div className="mb-3 flex flex-wrap justify-between gap-2 text-[13px] text-ink-2">
              <span>
                {query.trim()
                  ? `搜索「${query.trim()}」找到 ${filtered.length} 件装备`
                  : `共 ${filtered.length} 件装备`}
              </span>
              <span className="text-ink-3">点击卡片查看参数详情，也可勾选「对比」横向比较最多 4 件</span>
            </div>

            {filtered.length === 0 ? (
              <div className="empty-state">
                <h3>没有找到匹配的装备</h3>
                <p>换个关键词或切换回「全部」品类，也可以直接把这件装备录入自定义库。</p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    className="btn-outline"
                    onClick={() => {
                      setQuery('')
                      setCategory('all')
                    }}
                  >
                    重置筛选
                  </button>
                  <button type="button" className="btn-primary" onClick={() => openCustom(query.trim())}>
                    ＋ 录入自定义装备
                  </button>
                </div>
              </div>
            ) : (
              <div className="gear-grid">
                {filtered.map((item) => (
                  <GearCard
                    key={item.id}
                    gear={item}
                    row={rowByGearId.get(item.id)}
                    onOpen={() => openDetail(item.id)}
                    onAdd={() => void handleAdd(item.id)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </>
  )
}
