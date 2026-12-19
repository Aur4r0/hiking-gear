export type WeightClass = 'worn' | 'pack' | 'consumable'
export type GearStatus = 'active' | 'idle' | 'sold'
export type Visibility = 'private' | 'public'
export type GearSource = 'catalog' | 'custom'
export type Model3DVariant =
  | 'backpack-daypack'
  | 'backpack-multi'
  | 'backpack-heavy'
  | 'tent-1p'
  | 'tent-2p'

export type Gear = {
  id: string
  name: string
  brand: string
  category: string
  weight_g: number
  price?: number
  weight_class: WeightClass
  visibility: Visibility
  source: GearSource
  spec?: Record<string, string | number>
  note?: string
  /** 种子库里的一句话简介，自定义装备可为空 */
  summary?: string
  /** 3D 预览版型覆盖；未设置时按品类与规格推导 */
  model_3d?: Model3DVariant
  /** 3D 预览主色覆盖（HEX）；未设置时按品牌色表推导 */
  color_3d?: string
}

export type InventoryItem = {
  id: string
  gear_id: string
  qty: number
  status: GearStatus
  acquired_price?: number
}

/** 种子库条目：不含用户态字段 */
export type SeedGear = Omit<Gear, 'visibility' | 'source'>

export type ExportBundle = {
  schema_version: 1
  exported_at: string
  gear: Gear[]
  inventory: InventoryItem[]
}

export type ImportResult = {
  gear: number
  inventory: number
}
