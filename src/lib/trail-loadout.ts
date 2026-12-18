import type { Trail } from '../data/trails'
import type { Gear, InventoryItem } from '../data/types'
import { computeWeights, type WeightBucket, type WeightRow } from './weights'

/** 预览用的单件行：线路推荐里的每件装备按 1 件计。 */
function unitItem(gearId: string): InventoryItem {
  return { id: `trail-preview-${gearId}`, gear_id: gearId, qty: 1, status: 'active' }
}

export type TrailLoadout = {
  /** 解析到的装备，顺序与 trail.gearIds 一致 */
  gears: Gear[]
  /** 指向种子库里不存在的 id（正常应为空，留作开发期自查） */
  missingIds: string[]
  weights: WeightBucket
  price: number
}

/**
 * 把一条线路的 gearIds 解析成装备，并复用 weights.ts 的 computeWeights 算重量，
 * 保证「推荐装备总重」和我的清单页用的是同一套穿戴 / 背负 / 消耗品口径。
 */
export function resolveTrail(trail: Trail, seedById: Map<string, Gear>): TrailLoadout {
  const gears: Gear[] = []
  const missingIds: string[] = []

  for (const id of trail.gearIds) {
    const gear = seedById.get(id)
    if (gear) gears.push(gear)
    else missingIds.push(id)
  }

  const rows: WeightRow[] = gears.map((gear) => ({
    gear,
    item: unitItem(gear.id),
    subtotal: gear.weight_g,
    counted: true,
  }))

  return {
    gears,
    missingIds,
    weights: computeWeights(rows),
    price: gears.reduce((sum, gear) => sum + (gear.price ?? 0), 0),
  }
}
