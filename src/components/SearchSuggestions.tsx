import { formatPrice, formatWeight } from '../lib/format'
import type { Gear } from '../data/types'
import { getCategory } from '../data/categories'

export function SuggestionRow({
  gear,
  owned = false,
  qty = 1,
  onPick,
  onOpen,
}: {
  gear: Gear
  owned?: boolean
  qty?: number
  onPick: (id: string) => void
  onOpen?: (id: string) => void
}) {
  const category = getCategory(gear.category)
  return (
    <button
      type="button"
      onMouseDown={(event) => {
        // 防止输入框先失焦导致下拉提前关闭
        event.preventDefault()
        if (owned && onOpen) onOpen(gear.id)
        else onPick(gear.id)
      }}
      className="flex w-full items-center gap-3 border-b border-line/70 px-3.5 py-2.5 text-left last:border-b-0 hover:bg-forest-soft"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-1.5">
          <span className="truncate text-sm font-semibold text-ink">{gear.name}</span>
          <span className="shrink-0 text-xs text-ink-3">{gear.brand}</span>
        </div>
        {gear.summary ? (
          <div className="truncate text-[11px] text-ink-3">{gear.summary}</div>
        ) : null}
        <div className="mt-1 flex items-center gap-1.5">
          <span className="tag-cat">{category.label}</span>
          {gear.source === 'custom' ? <span className="tag-custom">自定义</span> : null}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className="font-mono text-[15px] font-semibold tabular-nums text-forest">
          {formatWeight(gear.weight_g)}
        </div>
        <div className="font-mono text-[11px] tabular-nums text-ink-3">
          {formatPrice(gear.price)}
        </div>
      </div>
      {owned ? (
        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[#e6f4ec] px-2 py-1 text-[11px] font-semibold text-ok">
          <span aria-hidden>✓</span> 已拥有
          {qty > 1 ? <span className="font-mono text-ink-2">× {qty}</span> : null}
        </span>
      ) : (
        <span className="shrink-0 rounded bg-forest px-2 py-1 text-[11px] font-medium text-white">
          加入
        </span>
      )}
    </button>
  )
}

export function CustomEntry({
  query,
  onCustom,
}: {
  query: string
  onCustom: (name: string) => void
}) {
  const trimmed = query.trim()
  return (
    <button
      type="button"
      onMouseDown={(event) => {
        event.preventDefault()
        onCustom(trimmed)
      }}
      className="flex w-full items-center gap-2 border-t border-line bg-canvas px-3.5 py-2.5 text-left text-sm font-medium text-forest hover:bg-forest-soft"
    >
      <span className="text-base leading-none" aria-hidden>
        ＋
      </span>
      <span>
        自定义装备
        {trimmed ? (
          <span className="font-normal text-ink-2">
            ：「<span className="font-medium text-ink">{trimmed}</span>」
          </span>
        ) : null}
      </span>
    </button>
  )
}
