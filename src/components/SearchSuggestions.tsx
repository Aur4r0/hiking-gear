import { formatPrice, formatWeight } from '../lib/format'
import type { Gear } from '../data/types'
import { getCategory } from '../data/categories'

export function SuggestionRow({ gear, onPick }: { gear: Gear; onPick: (id: string) => void }) {
  const category = getCategory(gear.category)
  return (
    <button
      type="button"
      onMouseDown={(event) => {
        // 防止输入框先失焦导致下拉提前关闭
        event.preventDefault()
        onPick(gear.id)
      }}
      className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-moss-50"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5">
          <span className="truncate text-sm font-medium">{gear.name}</span>
          <span className="shrink-0 text-xs text-stone-500">{gear.brand}</span>
        </div>
        {gear.summary ? (
          <div className="truncate text-[11px] text-stone-400">{gear.summary}</div>
        ) : null}
      </div>
      <div className="shrink-0 text-right">
        <div className="tnum text-xs font-semibold text-stone-700">
          {formatWeight(gear.weight_g)}
        </div>
        <div className="text-[10px] text-stone-400">
          {category.label} · {formatPrice(gear.price)}
        </div>
      </div>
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
      className="flex w-full items-center gap-2 border-t border-stone-100 px-3 py-2 text-left text-sm text-moss-700 hover:bg-moss-50"
    >
      <span className="text-base leading-none">＋</span>
      <span>
        自定义装备
        {trimmed ? (
          <span className="text-stone-500">
            ：「<span className="font-medium text-stone-700">{trimmed}</span>」
          </span>
        ) : null}
      </span>
    </button>
  )
}
