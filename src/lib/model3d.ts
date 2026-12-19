import type { Gear, Model3DVariant } from '../data/types'
import { brandColor } from './brandColor'

export type ResolvedModel3D = {
  variant: Model3DVariant
  color: string
  label: string
}

const VARIANT_LABELS: Record<Model3DVariant, string> = {
  'backpack-daypack': '日包版型',
  'backpack-multi': '轻量多日版型',
  'backpack-heavy': '重装版型',
  'tent-1p': '单人穹顶帐',
  'tent-2p': '双人穹顶帐',
}

function inferVariant(gear: Gear): Model3DVariant | null {
  if (gear.model_3d) return gear.model_3d

  if (gear.category === 'backpack') {
    const cap = Number(gear.spec?.capacity_l)
    if (Number.isFinite(cap) && cap > 0) {
      if (cap <= 25) return 'backpack-daypack'
      if (cap <= 50) return 'backpack-multi'
      return 'backpack-heavy'
    }
    return 'backpack-multi'
  }

  if (gear.category === 'tent') {
    const cap = Number(gear.spec?.capacity_p)
    if (cap === 1) return 'tent-1p'
    return 'tent-2p'
  }

  return null
}

/**
 * 将装备解析为 3D 预览参数（版型 + 主色）。
 * 非背包 / 帐篷品类返回 null，调用方不渲染任何 3D 区域。
 */
export function resolveModel3D(gear: Gear): ResolvedModel3D | null {
  const variant = inferVariant(gear)
  if (!variant) return null
  return {
    variant,
    color: gear.color_3d?.trim() || brandColor(gear.brand),
    label: VARIANT_LABELS[variant],
  }
}
