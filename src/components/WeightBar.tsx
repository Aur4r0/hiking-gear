import { formatWeight } from '../lib/format'
import { computeWeights, type WeightRow } from '../lib/weights'
import { categoryColor } from '../lib/presentation'
import { getCategory } from '../data/categories'

/** 参考原型 .weight-bar：一条水平彩色分段条。 */
export function SegmentedBar({
  segments,
}: {
  segments: Array<{ key: string; grams: number; color: string; label: string }>
}) {
  const total = segments.reduce((sum, seg) => sum + seg.grams, 0)
  if (total <= 0) {
    return <div className="weight-bar" aria-hidden />
  }
  return (
    <div className="weight-bar" role="img" aria-label="重量分段占比">
      {segments
        .filter((seg) => seg.grams > 0)
        .map((seg) => (
          <div
            key={seg.key}
            className="weight-seg"
            style={{ width: `${(seg.grams / total) * 100}%`, background: seg.color }}
            title={`${seg.label} ${formatWeight(seg.grams)}`}
          />
        ))}
    </div>
  )
}

export function CategoryWeightBar({
  buckets,
}: {
  buckets: Array<{ category: string; grams: number }>
}) {
  return (
    <SegmentedBar
      segments={buckets.map((bucket) => ({
        key: bucket.category,
        grams: bucket.grams,
        color: categoryColor(bucket.category),
        label: getCategory(bucket.category).label,
      }))}
    />
  )
}

const CLASS_COLORS = {
  worn: '#d95d39',
  pack: '#1e3a2f',
  consumable: '#7b8781',
} as const

/** 底部固定条：三段彩色重量条 + 穿戴 / 背负 / 消耗品 / 基础 / 总重。 */
export function WeightBar({ rows }: { rows: WeightRow[] }) {
  const weights = computeWeights(rows)
  const countedRows = rows.filter((row) => row.counted).length

  return (
    <div>
      <SegmentedBar
        segments={[
          { key: 'worn', grams: weights.worn, color: CLASS_COLORS.worn, label: '穿戴' },
          { key: 'pack', grams: weights.pack, color: CLASS_COLORS.pack, label: '背负' },
          {
            key: 'consumable',
            grams: weights.consumable,
            color: CLASS_COLORS.consumable,
            label: '消耗品',
          },
        ]}
      />
      <div className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1.5 sm:grid-cols-5">
        <WeightCell label="穿戴" grams={weights.worn} color={CLASS_COLORS.worn} />
        <WeightCell label="背负" grams={weights.pack} color={CLASS_COLORS.pack} />
        <WeightCell label="消耗品" grams={weights.consumable} color={CLASS_COLORS.consumable} />
        <WeightCell label="基础" grams={weights.base} emphasis />
        <WeightCell label="总重" grams={weights.total} emphasis />
      </div>
      {countedRows === 0 ? (
        <p className="mt-1.5 text-center text-[11px] text-ink-3">
          {rows.length === 0 ? '还没有装备，总重 0.00 kg' : '当前没有计重的装备（已出售的不计入）'}
        </p>
      ) : null}
    </div>
  )
}

function WeightCell({
  label,
  grams,
  color,
  emphasis,
}: {
  label: string
  grams: number
  color?: string
  emphasis?: boolean
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1 text-[11px] text-ink-3">
        {color ? (
          <span
            className="inline-block h-2 w-2 shrink-0 rounded-full"
            style={{ background: color }}
            aria-hidden
          />
        ) : (
          <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-line-strong" aria-hidden />
        )}
        {label}
      </div>
      <div
        className={`truncate font-mono tabular-nums ${
          emphasis ? 'text-[15px] font-semibold text-forest' : 'text-sm font-medium text-ink'
        }`}
      >
        {(grams / 1000).toFixed(2)}
        <span className="ml-0.5 text-[10px] font-normal text-ink-3">kg</span>
      </div>
    </div>
  )
}
