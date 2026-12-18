import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import DataSettings from '../components/DataSettings'
import { CategoryWeightBar, WeightBar } from '../components/WeightBar'
import { formatPrice, formatWeight } from '../lib/format'
import { weightTier, categoryColor } from '../lib/presentation'
import {
  CATEGORY_ORDER,
  GEAR_STATUS_LABELS,
  GEAR_STATUS_OPTIONS,
  getCategory,
} from '../data/categories'
import type { GearStatus, InventoryItem } from '../data/types'
import { computeWeights, type WeightRow } from '../lib/weights'
import { useGearStore } from '../state/GearStore'
import { useUi } from '../ui/UiProvider'

export default function PackPage() {
  const { ready, rows, error, updateItem, setQty, deleteGear, exportAll, importAll } = useGearStore()
  const { openDetail, openCustom, flash } = useUi()
  const weights = useMemo(() => computeWeights(rows), [rows])

  const counted = useMemo(() => rows.filter((row) => row.counted), [rows])
  const sorted = useMemo(
    () =>
      [...rows].sort((a, b) => {
        const ia = CATEGORY_ORDER.indexOf(a.gear.category)
        const ib = CATEGORY_ORDER.indexOf(b.gear.category)
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib) || b.subtotal - a.subtotal
      }),
    [rows],
  )

  const totalPrice = useMemo(
    () => counted.reduce((sum, row) => sum + (row.gear.price ?? 0) * row.item.qty, 0),
    [counted],
  )
  const activeCount = rows.filter((row) => row.item.status === 'active').length
  const idleCount = rows.filter((row) => row.item.status === 'idle').length
  const soldCount = rows.filter((row) => row.item.status === 'sold').length

  const tier = weightTier(weights.base)

  const categoryBuckets = useMemo(() => {
    const map = new Map<string, number>()
    for (const row of counted) {
      map.set(row.gear.category, (map.get(row.gear.category) ?? 0) + row.subtotal)
    }
    return Array.from(map.entries())
      .map(([category, grams]) => ({ category, grams }))
      .sort((a, b) => b.grams - a.grams)
  }, [counted])

  // 品类占比的分母 = 计入统计的总重（穿戴 + 背负 + 消耗品），与分段条一致
  const bucketTotal = categoryBuckets.reduce((sum, bucket) => sum + bucket.grams, 0)

  return (
    <>
      {/* 底部固定重量条会盖住内容，留出足够的内边距 */}
      <main className="mx-auto max-w-page px-5 pb-48 pt-7">
        <div className="section-head">
          <div>
            <h1 className="section-title">我的清单</h1>
            <p className="section-sub">
              按实际背负核算三类重量。数量、使用状态随时改，合计自动更新。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-outline btn-sm" onClick={() => openCustom()}>
              ＋ 录入我的装备
            </button>
            <Link to="/catalog" className="btn-ghost btn-sm">
              去装备库挑选 →
            </Link>
          </div>
        </div>

        {error ? (
          <p className="mb-4 rounded border border-[#f2d5cb] bg-[#fdf2ee] px-3 py-2 text-xs text-danger">
            数据读取失败：{error}
          </p>
        ) : null}

        <section className="pack-dashboard mb-5" aria-label="清单总览">
          <div className="dash-metric">
            <span className="dash-label">总重量（基础背负）</span>
            <strong className="dash-value">{(weights.base / 1000).toFixed(2)} kg</strong>
            <span className="dash-sub">
              <span
                className={
                  tier.tone === 'heavy'
                    ? 'font-semibold text-danger'
                    : tier.tone === 'empty'
                      ? 'text-ink-3'
                      : 'font-semibold text-forest'
                }
              >
                {tier.label}
              </span>
              {' · '}
              {tier.hint}
            </span>
          </div>

          <div className="dash-metric">
            <span className="dash-label">装备总预算</span>
            <strong className="dash-value">{formatPrice(totalPrice)}</strong>
            <span className="dash-sub">
              在用 {activeCount} 件 · 闲置 {idleCount} 件
              {soldCount > 0 ? ` · 已出售 ${soldCount} 件（不计重）` : ''}
            </span>
          </div>

          <div className="dash-metric">
            <span className="dash-label">各类别重量占比</span>
            {categoryBuckets.length ? (
              <>
                <CategoryWeightBar buckets={categoryBuckets} />
                <div className="weight-legend mt-1.5">
                  {categoryBuckets.map((bucket) => (
                    <span key={bucket.category} className="legend-item">
                      <span
                        className="legend-dot"
                        style={{ background: categoryColor(bucket.category) }}
                      />
                      {getCategory(bucket.category).label}
                      <span className="font-mono tabular-nums text-ink-3">
                        {Math.round((bucket.grams / (bucketTotal || 1)) * 100)}%
                      </span>
                      <span className="font-mono tabular-nums text-ink-2">
                        {formatWeight(bucket.grams)}
                      </span>
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <span className="mt-2 text-xs text-ink-3">添加装备后自动展示各类别重量占比</span>
            )}
          </div>
        </section>

        {!ready ? (
          <p className="py-12 text-center text-sm text-ink-3">正在读取本地数据…</p>
        ) : rows.length === 0 ? (
          <div className="empty-state">
            <h3>你的背包清单还是空的</h3>
            <p>
              可以从「装备库」搜索并加入心仪装备，也可以直接录入你手边已有的装备。
              加入后，三类重量和预算会自动算出来。
            </p>
            <div className="flex flex-wrap justify-center gap-2.5">
              <Link to="/catalog" className="btn-primary">
                去装备库挑选
              </Link>
              <button type="button" className="btn-outline" onClick={() => openCustom()}>
                ＋ 录入我的第一件装备
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* 移动端：卡片堆叠，避免 7 列表格在 390px 下横向溢出 */}
            <ul className="space-y-2.5 sm:hidden">
              {sorted.map((row) => {
                const { gear, item, subtotal, counted: isCounted } = row
                return (
                  <li
                    key={item.id}
                    className={`card p-3.5 ${isCounted ? '' : 'opacity-50'}`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <button
                          type="button"
                          className={`text-left font-semibold text-ink hover:text-forest ${isCounted ? '' : 'line-through'}`}
                          onClick={() => openDetail(gear.id)}
                        >
                          {gear.name}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-3">
                          <span>{gear.brand || '未填写品牌'}</span>
                          <span className="tag-cat">{getCategory(gear.category).label}</span>
                          {gear.source === 'custom' ? (
                            <span className="tag-custom">自定义</span>
                          ) : null}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-mono text-[15px] font-semibold tabular-nums text-ink">
                          {formatWeight(subtotal)}
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-ink-3">
                          {formatPrice((gear.price ?? 0) * item.qty)}
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                      <StatusSelect row={row} onChange={updateItem} />
                      <QtyControl row={row} onChange={setQty} />
                      <button
                        type="button"
                        className="btn-ghost btn-sm danger-text"
                        onClick={() => {
                          void deleteGear(gear.id).then(() => flash(`已移除：${gear.name}`))
                        }}
                      >
                        移除
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>

            <div className="pack-table-wrap hidden sm:block">
              <table className="pack-table">
                <thead>
                  <tr>
                    <th>装备</th>
                    <th>分类</th>
                    <th>状态</th>
                    <th>数量</th>
                    <th className="text-right">小计重量</th>
                    <th className="text-right">小计参考价</th>
                    <th className="text-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((row) => {
                    const { gear, item, subtotal, counted: isCounted } = row
                    return (
                      <tr key={item.id} className={isCounted ? '' : 'opacity-50'}>
                        <td>
                          <button
                            type="button"
                            className={`text-left font-semibold text-ink hover:text-forest ${isCounted ? '' : 'line-through'}`}
                            onClick={() => openDetail(gear.id)}
                          >
                            {gear.name}
                          </button>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-3">
                            <span>{gear.brand || '未填写品牌'}</span>
                            {gear.source === 'custom' ? (
                              <span className="tag-custom">自定义</span>
                            ) : null}
                          </div>
                        </td>
                        <td>
                          <span className="tag-cat">{getCategory(gear.category).label}</span>
                        </td>
                        <td>
                          <StatusSelect row={row} onChange={updateItem} />
                        </td>
                        <td>
                          <QtyControl row={row} onChange={setQty} />
                        </td>
                        <td className="whitespace-nowrap text-right font-mono text-sm font-semibold tabular-nums text-ink">
                          {formatWeight(subtotal)}
                        </td>
                        <td className="whitespace-nowrap text-right font-mono text-sm tabular-nums text-ink-2">
                          {formatPrice((gear.price ?? 0) * item.qty)}
                        </td>
                        <td className="whitespace-nowrap text-right">
                          <button
                            type="button"
                            className="btn-ghost btn-sm danger-text"
                            onClick={() => {
                              void deleteGear(gear.id).then(() => flash(`已移除：${gear.name}`))
                            }}
                          >
                            移除
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="mt-5">
          <DataSettings exportAll={exportAll} importAll={importAll} />
        </div>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-ink-3">
          数据只存在这台设备的浏览器里（IndexedDB），没有账号、不上传。换设备前先导出 JSON。
        </p>
      </main>

      <div className="sticky bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto max-w-page px-5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2.5">
          <WeightBar rows={rows} />
        </div>
      </div>
    </>
  )
}

function StatusSelect({
  row,
  onChange,
}: {
  row: WeightRow
  onChange: (item: InventoryItem) => Promise<void>
}) {
  const { gear, item } = row
  return (
    <select
      className="status-select"
      value={item.status}
      aria-label={`${gear.name} 的使用状态`}
      onChange={(event) => void onChange({ ...item, status: event.target.value as GearStatus })}
    >
      {GEAR_STATUS_OPTIONS.map((status) => (
        <option key={status} value={status}>
          {GEAR_STATUS_LABELS[status]}
        </option>
      ))}
    </select>
  )
}

function QtyControl({
  row,
  onChange,
}: {
  row: WeightRow
  onChange: (itemId: string, qty: number) => Promise<void>
}) {
  const { gear, item } = row
  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        className="grid h-6 w-6 place-items-center rounded border border-line-strong bg-surface text-sm leading-none text-ink-2 hover:border-forest hover:text-forest disabled:opacity-30"
        onClick={() => void onChange(item.id, item.qty - 1)}
        disabled={item.qty <= 1}
        aria-label={`减少 ${gear.name} 数量`}
      >
        −
      </button>
      <span className="w-5 text-center font-mono text-sm tabular-nums text-ink">{item.qty}</span>
      <button
        type="button"
        className="grid h-6 w-6 place-items-center rounded border border-line-strong bg-surface text-sm leading-none text-ink-2 hover:border-forest hover:text-forest"
        onClick={() => void onChange(item.id, item.qty + 1)}
        aria-label={`增加 ${gear.name} 数量`}
      >
        +
      </button>
    </div>
  )
}
