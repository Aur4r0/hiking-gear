import { useMemo, useRef, useState } from 'react'
import CustomGearForm from '../components/CustomGearForm'
import DataSettings from '../components/DataSettings'
import GearRow from '../components/GearRow'
import { CustomEntry, SuggestionRow } from '../components/SearchSuggestions'
import { CategoryHeader, WeightBar } from '../components/WeightBar'
import { CATEGORY_ORDER, getCategory } from '../data/categories'
import { searchSeed } from '../lib/search'
import { computeWeights, groupRowsByCategory } from '../lib/weights'
import { SEED_GEAR, useGearStore } from '../state/GearStore'

export default function GearPage() {
  const {
    ready,
    rows,
    gear,
    error,
    addFromSeed,
    addCustom,
    updateGear,
    deleteGear,
    updateItem,
    setQty,
    exportAll,
    importAll,
  } = useGearStore()

  const [query, setQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const [customName, setCustomName] = useState('')
  const [settingsCollapsed, setSettingsCollapsed] = useState(true)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)

  const ownedIds = useMemo(() => new Set(gear.map((item) => item.id)), [gear])
  const hits = useMemo(
    () => searchSeed(SEED_GEAR, query, ownedIds),
    [query, ownedIds],
  )
  // 已经拥有的种子库装备：单独算一次，用来把「没有匹配项」说准确
  const ownedHits = useMemo(
    () => searchSeed(SEED_GEAR, query, new Set(), 3).filter((hit) => ownedIds.has(hit.gear.id)),
    [query, ownedIds],
  )
  const groups = useMemo(() => groupRowsByCategory(rows), [rows])
  const weights = useMemo(() => computeWeights(rows), [rows])

  function flash(message: string) {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2200)
  }

  async function handlePick(seedId: string) {
    await addFromSeed(seedId)
    const item = SEED_GEAR.find((seed) => seed.id === seedId)
    setQuery('')
    setSearchFocused(false)
    flash(`已加入${item ? `：${item.name}` : ''}`)
  }

  function openCustom(name: string) {
    setCustomName(name)
    setCustomOpen(true)
    setSearchFocused(false)
  }

  const sortedGroups = useMemo(
    () =>
      [...groups].sort((a, b) => {
        const ia = CATEGORY_ORDER.indexOf(a.category)
        const ib = CATEGORY_ORDER.indexOf(b.category)
        // 未登记的品类排到最后
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib)
      }),
    [groups],
  )

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col bg-stone-50">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-stone-50/95 backdrop-blur">
        <div className="px-3 pb-2 pt-3">
          <div className="mb-2 flex items-baseline justify-between">
            <h1 className="text-base font-semibold tracking-tight text-stone-900">我的装备</h1>
            <span className="text-[11px] text-stone-400">
              {rows.length} 条 · 基础 {(weights.base / 1000).toFixed(2)} kg
            </span>
          </div>

          <div className="relative">
            <input
              className="field h-9 pl-8"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setSearchFocused(true)
              }}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 120)}
              placeholder="搜索种子库，或输入名称自定义…"
              aria-label="搜索装备"
            />
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-stone-400">
              ⌕
            </span>

            {searchFocused && (hits.length > 0 || query.trim().length > 0) ? (
              <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-md border border-stone-200 bg-white shadow-lg">
                {hits.length > 0 ? (
                  hits.map((hit) => (
                    <SuggestionRow key={hit.gear.id} gear={hit.gear} onPick={handlePick} />
                  ))
                ) : ownedHits.length > 0 ? (
                  <div className="px-3 py-2 text-xs text-stone-400">
                    已在你的装备里：
                    {ownedHits.map((hit) => hit.gear.name).join('、')}
                  </div>
                ) : (
                  <div className="px-3 py-2 text-xs text-stone-400">种子库里没有匹配项</div>
                )}
                <CustomEntry query={query} onCustom={openCustom} />
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <main className="flex-1 px-3 pb-4">
        {error ? (
          <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            数据读取失败：{error}
          </p>
        ) : null}

        {customOpen ? (
          <div className="mt-3">
            <CustomGearForm
              initialName={customName}
              onSave={async (input) => {
                await addCustom(input)
                setQuery('')
                flash(`已加入：${input.name}`)
              }}
              onCancel={() => setCustomOpen(false)}
            />
          </div>
        ) : null}

        {!ready ? (
          <p className="py-10 text-center text-xs text-stone-400">正在读取本地数据…</p>
        ) : rows.length === 0 && !customOpen ? (
          <EmptyState onAdd={() => setCustomOpen(true)} />
        ) : (
          <div className="mt-2 overflow-hidden rounded-lg border border-stone-200 bg-white">
            {sortedGroups.map((group) => (
              <section key={group.category}>
                <CategoryHeader
                  label={getCategory(group.category).label}
                  subtotal={group.subtotal}
                  count={group.count}
                />
                {group.rows.map((row) => (
                  <GearRow
                    key={row.item.id}
                    gear={row.gear}
                    item={row.item}
                    subtotal={row.subtotal}
                    counted={row.counted}
                    onQty={(qty) => void setQty(row.item.id, qty)}
                    onUpdateGear={updateGear}
                    onUpdateItem={updateItem}
                    onDelete={() => {
                      void deleteGear(row.gear.id).then(() => flash('已删除'))
                    }}
                  />
                ))}
              </section>
            ))}
          </div>
        )}

        <div className="mt-3">
          <DataSettings
            collapsed={settingsCollapsed}
            onToggle={() => setSettingsCollapsed((value) => !value)}
            exportAll={exportAll}
            importAll={importAll}
          />
        </div>

        <p className="mt-3 text-center text-[10px] text-stone-300">
          hiking-gear · 本地原型 · 数据存于本机浏览器
        </p>
      </main>

      <div className="sticky bottom-0 z-20">
        <WeightBar rows={rows} />
      </div>

      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4">
          <div className="rounded-full bg-stone-900/90 px-3 py-1.5 text-xs text-white shadow-lg">
            {toast}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="mt-6 flex flex-col items-center rounded-lg border border-dashed border-stone-300 bg-white px-4 py-12 text-center">
      <div className="mb-2 text-2xl" aria-hidden>
        🎒
      </div>
      <p className="text-sm font-medium text-stone-700">还没有装备</p>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-stone-400">
        搜索或手动添加第一件装备。种子库里已经有背包、帐篷、睡袋这些常见品类。
      </p>
      <button type="button" className="btn-primary mt-3" onClick={onAdd}>
        手动添加第一件装备
      </button>
    </div>
  )
}
