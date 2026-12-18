import type { Gear, InventoryItem, WeightClass } from '../data/types'
import { WEIGHT_CLASS_LABELS } from '../data/categories'

export type WeightBucket = {
  worn: number
  pack: number
  consumable: number
  /** 基础重量 = 穿戴 + 背负 */
  base: number
  /** 总重 = 基础重量 + 消耗品 */
  total: number
}

/** 参与统计的行：装备 + 数量 */
export type WeightRow = {
  gear: Gear
  item: InventoryItem
  /** 单件重量 × 数量 */
  subtotal: number
  /** 是否计入重量统计。已出售的装备保留在列表里，但不计入任何合计。 */
  counted: boolean
}

export function subtotalOf(gear: Gear, item: InventoryItem): number {
  return gear.weight_g * Math.max(0, item.qty)
}

/**
 * 三类重量计算。所有界面（底部总重条、分组小计）都从这里取数，
 * 保证只有一套算法。
 */
export function computeWeights(rows: WeightRow[]): WeightBucket {
  const bucket: WeightBucket = { worn: 0, pack: 0, consumable: 0, base: 0, total: 0 }
  for (const row of rows) {
    if (!row.counted) continue
    bucket[row.gear.weight_class] += row.subtotal
  }
  bucket.base = bucket.worn + bucket.pack
  bucket.total = bucket.base + bucket.consumable
  return bucket
}

export function groupRowsByCategory(rows: WeightRow[]): Array<{
  category: string
  rows: WeightRow[]
  subtotal: number
  count: number
}> {
  const map = new Map<string, WeightRow[]>()
  for (const row of rows) {
    const list = map.get(row.gear.category) ?? []
    list.push(row)
    map.set(row.gear.category, list)
  }
  return Array.from(map.entries()).map(([category, list]) => ({
    category,
    rows: list.sort((a, b) => Number(b.counted) - Number(a.counted) || b.subtotal - a.subtotal),
    subtotal: list.reduce((sum, row) => sum + (row.counted ? row.subtotal : 0), 0),
    count: list.reduce((sum, row) => sum + (row.counted ? row.item.qty : 0), 0),
  }))
}

export const WEIGHT_CLASS_SHORT: Record<WeightClass, string> = {
  worn: WEIGHT_CLASS_LABELS.worn,
  pack: WEIGHT_CLASS_LABELS.pack,
  consumable: WEIGHT_CLASS_LABELS.consumable,
}
