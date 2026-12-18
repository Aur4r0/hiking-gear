import { useState } from 'react'
import { formatPrice, formatWeight } from '../lib/format'
import { WEIGHT_CLASS_LABELS, getCategory } from '../data/categories'
import type { Gear, InventoryItem } from '../data/types'
import DetailPanel from './DetailPanel'

type Props = {
  gear: Gear
  item: InventoryItem
  subtotal: number
  counted: boolean
  onQty: (qty: number) => void
  onUpdateGear: (gear: Gear) => Promise<void>
  onUpdateItem: (item: InventoryItem) => Promise<void>
  onDelete: () => void
}

const CLASS_CHIP: Record<Gear['weight_class'], string> = {
  worn: 'bg-amber-100 text-amber-800',
  pack: 'bg-moss-100 text-moss-800',
  consumable: 'bg-stone-200 text-stone-600',
}

export default function GearRow({
  gear,
  item,
  subtotal,
  counted,
  onQty,
  onUpdateGear,
  onUpdateItem,
  onDelete,
}: Props) {
  const [expanded, setExpanded] = useState(false)
  const category = getCategory(gear.category)

  return (
    <div className="border-b border-stone-100 last:border-b-0">
      <div
        className={`flex items-center gap-2 px-3 py-2 hover:bg-stone-50 ${counted ? '' : 'opacity-50'}`}
      >
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span
            className={`shrink-0 text-[10px] text-stone-400 transition-transform ${expanded ? 'rotate-90' : ''}`}
            aria-hidden
          >
            ▶
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-1.5">
              <span
                className={`truncate text-sm font-medium text-stone-900 ${counted ? '' : 'line-through'}`}
              >
                {gear.name}
              </span>
              {gear.brand ? (
                <span className="shrink-0 text-xs text-stone-500">{gear.brand}</span>
              ) : null}
            </span>
            <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className={`chip shrink-0 whitespace-nowrap ${CLASS_CHIP[gear.weight_class]}`}>
                {WEIGHT_CLASS_LABELS[gear.weight_class]}
              </span>
              <span className="whitespace-nowrap text-[11px] text-stone-400">{category.label}</span>
              <span className="text-[11px] text-stone-400">
                {formatPrice(gear.price)}
                {item.acquired_price != null ? ` · 入手 ${formatPrice(item.acquired_price)}` : ''}
              </span>
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="tnum block text-[15px] font-semibold leading-tight text-stone-900">
              {formatWeight(subtotal)}
            </span>
            {item.qty > 1 ? (
              <span className="tnum block text-[11px] leading-tight text-stone-400">
                {formatWeight(gear.weight_g)} × {item.qty}
              </span>
            ) : null}
          </span>
        </button>
        <QtyControl qty={item.qty} onChange={onQty} />
      </div>

      {expanded ? (
        <DetailPanel
          gear={gear}
          item={item}
          onSaveGear={onUpdateGear}
          onSaveItem={onUpdateItem}
          onDelete={onDelete}
        />
      ) : null}
    </div>
  )
}

function QtyControl({ qty, onChange }: { qty: number; onChange: (qty: number) => void }) {
  return (
    <div className="flex shrink-0 items-center rounded-md border border-stone-200 bg-white">
      <button
        type="button"
        onClick={() => onChange(qty - 1)}
        disabled={qty <= 1}
        aria-label="减少数量"
        className="flex h-6 w-6 items-center justify-center text-stone-500 hover:bg-stone-100 disabled:opacity-30"
      >
        −
      </button>
      <span className="tnum w-6 text-center text-xs font-medium text-stone-700">{qty}</span>
      <button
        type="button"
        onClick={() => onChange(qty + 1)}
        aria-label="增加数量"
        className="flex h-6 w-6 items-center justify-center text-stone-500 hover:bg-stone-100"
      >
        +
      </button>
    </div>
  )
}
