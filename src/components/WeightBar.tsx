import { formatWeight } from '../lib/format'
import { computeWeights, type WeightRow } from '../lib/weights'

export function WeightBar({ rows }: { rows: WeightRow[] }) {
  const weights = computeWeights(rows)
  const countedRows = rows.filter((row) => row.counted).length
  const denom = weights.total || 1
  const pct = (value: number) => `${(value / denom) * 100}%`

  return (
    <div className="border-t border-stone-200 bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-3xl px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        <div className="mb-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
          <div className="bg-amber-500" style={{ width: pct(weights.worn) }} />
          <div className="bg-moss-600" style={{ width: pct(weights.pack) }} />
          <div className="bg-stone-400" style={{ width: pct(weights.consumable) }} />
        </div>
        <div className="grid grid-cols-4 gap-2">
          <WeightCell label="穿戴" grams={weights.worn} dot="bg-amber-500" />
          <WeightCell label="背负" grams={weights.pack} dot="bg-moss-600" />
          <WeightCell label="基础" grams={weights.base} dot="bg-moss-900" strong />
          <WeightCell label="总重" grams={weights.total} dot="bg-stone-500" strong />
        </div>
        {countedRows === 0 ? (
          <p className="mt-1 text-center text-[11px] text-stone-400">
            {rows.length === 0 ? '还没有装备，总重 0.00 kg' : '当前没有计重的装备（已出售的不计入）'}
          </p>
        ) : null}
      </div>
    </div>
  )
}

function WeightCell({
  label,
  grams,
  dot,
  strong,
}: {
  label: string
  grams: number
  dot: string
  strong?: boolean
}) {
  return (
    <div>
      <div className="flex items-center gap-1 text-[11px] text-stone-500">
        <span className={`inline-block h-1.5 w-1.5 rounded-full ${dot}`} />
        {label}
      </div>
      <div className={`tnum ${strong ? 'text-base font-semibold' : 'text-sm'} text-stone-900`}>
        {(grams / 1000).toFixed(2)}
        <span className="ml-0.5 text-[10px] font-normal text-stone-400">kg</span>
      </div>
    </div>
  )
}

export function CategoryHeader({
  label,
  subtotal,
  count,
}: {
  label: string
  subtotal: number
  count: number
}) {
  return (
    <div className="flex items-baseline justify-between border-b border-stone-200 px-3 pb-1 pt-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500">
        {label}
        <span className="ml-1.5 font-normal normal-case text-stone-400">{count} 件</span>
      </h2>
      <span className="tnum text-xs font-semibold text-stone-600">{formatWeight(subtotal)}</span>
    </div>
  )
}
