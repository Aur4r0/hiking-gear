import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import GearCard from '../components/GearCard'
import { CustomEntry, SuggestionRow } from '../components/SearchSuggestions'
import { CATEGORY_ORDER, getCategory } from '../data/categories'
import { searchSeed } from '../lib/search'
import { computeWeights } from '../lib/weights'
import { SEED_GEAR, useGearStore } from '../state/GearStore'
import { useCompare } from '../ui/CompareProvider'
import { useUi } from '../ui/UiProvider'

export default function CatalogPage() {
  const { ready, rows, gear, error, addFromSeed } = useGearStore()
  const { flash, openCustom, openDetail } = useUi()
  const compare = useCompare()
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [category, setCategory] = useState('all')

  const ownedIds = useMemo(() => new Set(gear.map((item) => item.id)), [gear])
  const hits = useMemo(() => searchSeed(SEED_GEAR, query, ownedIds), [query, ownedIds])
  // 已拥有但被搜索命中：用来把「种子库里没有匹配项」说准确
  const ownedHits = useMemo(
    () => searchSeed(SEED_GEAR, query, new Set(), 3).filter((hit) => ownedIds.has(hit.gear.id)),
    [query, ownedIds],
  )
  const weights = useMemo(() => computeWeights(rows), [rows])

  const filtered = useMemo(() => {
    const base = category === 'all' ? gear : gear.filter((item) => item.category === category)
    return [...base].sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a.category)
      const ib = CATEGORY_ORDER.indexOf(b.category)
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib) || a.weight_g - b.weight_g
    })
  }, [gear, category])

  const presentCategories = useMemo(() => {
    const known = CATEGORY_ORDER.filter((id) => gear.some((item) => item.category === id))
    // 导入的数据里可能有品类表之外的 category，附在最后，不要藏起来
    const extra = Array.from(new Set(gear.map((item) => item.category))).filter(
      (id) => !CATEGORY_ORDER.includes(id),
    )
    return [...known, ...extra]
  }, [gear])

  async function handlePick(seedId: string) {
    await addFromSeed(seedId)
    const item = SEED_GEAR.find((seed) => seed.id === seedId)
    setQuery('')
    setSearchFocused(false)
    flash(`已加入清单${item ? `：${item.name}` : ''}`)
  }

  return (
    <>
      <section className="border-b border-line bg-surface [background-image:radial-gradient(circle_at_85%_20%,rgba(217,93,57,0.07),transparent_40%),radial-gradient(circle_at_12%_80%,rgba(30,58,47,0.06),transparent_45%)]">
        <div className="mx-auto grid max-w-page gap-6 px-5 py-8 md:grid-cols-[1.5fr_1fr] md:items-center md:py-9">
          <div>
            <span className="eyebrow">装备库 · {SEED_GEAR.length} 件种子装备</span>
            <h1 className="mb-3 mt-3 text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-ink md:text-[32px]">
              挑对一件装备，少背两斤弯路
            </h1>
            <p className="mb-5 max-w-xl text-[15px] leading-relaxed text-ink-2">
              从种子库里搜索并加入你的清单，重量、价格、规格一并带过来；
              也可以录入自己的私藏装备。所有数据只存在这台设备的浏览器里。
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" className="btn-primary" onClick={() => navigate('/pack')}>
                查看我的清单
              </button>
              <button type="button" className="btn-ghost" onClick={() => openCustom()}>
                录入自定义装备
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3" aria-label="清单概览">
            <StatCard value={gear.length} unit="件" label="已加入装备" />
            <StatCard value={(weights.base / 1000).toFixed(2)} unit="kg" label="基础背负" />
            <StatCard value={rows.length} unit="条" label="清单记录" />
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
              setSearchFocused(true)
            }}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 120)}
            placeholder="搜品牌、型号、面料（如 Osprey / Dyneema / 轻量化）…"
            aria-label="搜索种子库装备"
          />
          <span
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-ink-3"
            aria-hidden
          >
            ⌕
          </span>

          {searchFocused && (hits.length > 0 || query.trim().length > 0) ? (
            <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-96 overflow-y-auto rounded-md border border-line bg-surface shadow-lift">
              {hits.length > 0 ? (
                hits.map((hit) => (
                  <SuggestionRow key={hit.gear.id} gear={hit.gear} onPick={handlePick} />
                ))
              ) : ownedHits.length > 0 ? (
                <div className="px-3 py-2.5 text-xs text-ink-3">
                  已在你的清单里：{ownedHits.map((hit) => hit.gear.name).join('、')}
                </div>
              ) : (
                <div className="px-3 py-2.5 text-xs text-ink-3">种子库里没有匹配项</div>
              )}
              <CustomEntry query={query} onCustom={(name) => openCustom(name)} />
            </div>
          ) : null}
        </div>

        {!ready ? (
          <p className="py-12 text-center text-sm text-ink-3">正在读取本地数据…</p>
        ) : gear.length === 0 ? (
          <div className="empty-state">
            <h3>装备库还是空的</h3>
            <p>从上面的搜索框挑第一件装备，或者直接录入你手边已有的装备。</p>
            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setSearchFocused(true)
                  document.querySelector<HTMLInputElement>('input[type="search"]')?.focus()
                }}
              >
                搜索种子库
              </button>
              <button type="button" className="btn-outline" onClick={() => openCustom()}>
                ＋ 录入第一件装备
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="装备品类">
                <button
                  type="button"
                  className={`pill ${category === 'all' ? 'pill-active' : ''}`}
                  onClick={() => setCategory('all')}
                >
                  全部 {gear.length}
                </button>
                {presentCategories.map((id) => {
                  const count = gear.filter((item) => item.category === id).length
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`pill ${category === id ? 'pill-active' : ''}`}
                      onClick={() => setCategory(id)}
                    >
                      {getCategory(id).label} {count}
                    </button>
                  )
                })}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" className="btn-primary btn-sm" onClick={() => openCustom()}>
                  ＋ 自定义装备
                </button>
                <button type="button" className="btn-outline btn-sm" onClick={() => navigate('/pack')}>
                  去我的清单 →
                </button>
              </div>
            </div>

            <div className="mb-3 flex flex-wrap justify-between gap-2 text-[13px] text-ink-2">
              <span>共 {filtered.length} 件装备</span>
              <span className="text-ink-3">点击卡片查看详情，底部固定条实时显示三类重量</span>
            </div>

            <div className="gear-grid">
              {filtered.map((item) => (
                <GearCard key={item.id} gear={item} onOpen={() => openDetail(item.id)} />
              ))}
            </div>
          </>
        )}
      </main>
    </>
  )
}

function StatCard({ value, unit, label }: { value: number | string; unit: string; label: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-line bg-canvas px-3.5 py-4">
      <span className="font-mono text-[26px] font-bold leading-[1.1] tabular-nums text-forest">
        {value}
        <small className="ml-0.5 text-[13px] font-medium">{unit}</small>
      </span>
      <span className="text-xs text-ink-3">{label}</span>
    </div>
  )
}
