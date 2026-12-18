import type { GearStatus, WeightClass } from './types'

export type SpecKind = 'number' | 'text'

export type SpecField = {
  key: string
  label: string
  unit?: string
  kind: SpecKind
}

export type CategoryDef = {
  id: string
  label: string
  specSchema: SpecField[]
}

/**
 * 新增品类只需要在这里加一项：中文名 + 规格字段。
 * 详情面板、搜索联想、导入表单都从这里读取。
 */
export const CATEGORIES: CategoryDef[] = [
  {
    id: 'backpack',
    label: '背包',
    specSchema: [
      { key: 'capacity_l', label: '容量', unit: 'L', kind: 'number' },
      { key: 'material', label: '面料', kind: 'text' },
      { key: 'frame', label: '背负系统', kind: 'text' },
    ],
  },
  {
    id: 'tent',
    label: '帐篷',
    specSchema: [
      { key: 'capacity_p', label: '人数', unit: '人', kind: 'number' },
      { key: 'material', label: '外帐面料', kind: 'text' },
      { key: 'floor', label: '地布', kind: 'text' },
      { key: 'seasons', label: '适用季节', kind: 'text' },
    ],
  },
  {
    id: 'sleeping-bag',
    label: '睡袋',
    specSchema: [
      { key: 'temp_c', label: '舒适温标', unit: '°C', kind: 'number' },
      { key: 'fill', label: '填充', kind: 'text' },
      { key: 'fill_weight_g', label: '充绒量', unit: 'g', kind: 'number' },
      { key: 'material', label: '面料', kind: 'text' },
    ],
  },
  {
    id: 'sleeping-pad',
    label: '睡垫',
    specSchema: [
      { key: 'r_value', label: 'R 值', kind: 'number' },
      { key: 'thickness_cm', label: '厚度', unit: 'cm', kind: 'number' },
      { key: 'material', label: '材质', kind: 'text' },
    ],
  },
  {
    id: 'trail-shoes',
    label: '徒步鞋',
    specSchema: [
      { key: 'weight_per_shoe_g', label: '单只重量', unit: 'g', kind: 'number' },
      { key: 'drop_mm', label: '落差', unit: 'mm', kind: 'number' },
      { key: 'upper', label: '鞋面', kind: 'text' },
      { key: 'outsole', label: '大底', kind: 'text' },
    ],
  },
  {
    id: 'softshell',
    label: '软壳',
    specSchema: [
      { key: 'material', label: '面料', kind: 'text' },
      { key: 'fit', label: '版型', kind: 'text' },
    ],
  },
  {
    id: 'fleece',
    label: '抓绒',
    specSchema: [
      { key: 'material', label: '面料', kind: 'text' },
      { key: 'weight_gsm', label: '克重', unit: 'g/m²', kind: 'number' },
      { key: 'fit', label: '版型', kind: 'text' },
      { key: 'hood', label: '是否带帽', kind: 'text' },
    ],
  },
  {
    id: 'hardshell',
    label: '硬壳',
    specSchema: [
      { key: 'material', label: '面料', kind: 'text' },
      { key: 'waterproof', label: '防水', kind: 'text' },
      { key: 'breathability', label: '透气', kind: 'text' },
    ],
  },
  {
    id: 'down-jacket',
    label: '羽绒服',
    specSchema: [
      { key: 'fill', label: '填充', kind: 'text' },
      { key: 'fill_power', label: '蓬松度', unit: 'FP', kind: 'number' },
      { key: 'fill_weight_g', label: '充绒量', unit: 'g', kind: 'number' },
      { key: 'material', label: '面料', kind: 'text' },
    ],
  },
  {
    id: 'stove',
    label: '炉具',
    specSchema: [
      { key: 'fuel', label: '燃料', kind: 'text' },
      { key: 'boil_time_min', label: '煮沸 500ml', unit: 'min', kind: 'number' },
    ],
  },
  {
    id: 'water',
    label: '水具',
    specSchema: [
      { key: 'capacity_l', label: '容量', unit: 'L', kind: 'number' },
      { key: 'filter_um', label: '过滤精度', unit: 'μm', kind: 'text' },
      { key: 'material', label: '材质', kind: 'text' },
    ],
  },
  {
    id: 'cookware',
    label: '炊具',
    specSchema: [
      { key: 'capacity_l', label: '容量', unit: 'L', kind: 'number' },
      { key: 'material', label: '材质', kind: 'text' },
    ],
  },
  {
    id: 'base-layer',
    label: '贴身层',
    specSchema: [
      { key: 'material', label: '面料', kind: 'text' },
      { key: 'weight_gsm', label: '克重', unit: 'g/m²', kind: 'number' },
    ],
  },
  {
    id: 'headlamp',
    label: '头灯',
    specSchema: [
      { key: 'lumens', label: '亮度', unit: 'lm', kind: 'number' },
      { key: 'battery', label: '电池', kind: 'text' },
      { key: 'runtime_h', label: '续航', unit: 'h', kind: 'number' },
      { key: 'waterproof', label: '防水等级', kind: 'text' },
    ],
  },
  {
    id: 'trekking-poles',
    label: '登山杖',
    specSchema: [
      { key: 'material', label: '杖身材质', kind: 'text' },
      { key: 'collapsed_cm', label: '折叠后长度', unit: 'cm', kind: 'number' },
      { key: 'weight_per_pole_g', label: '单支重量', unit: 'g', kind: 'number' },
      { key: 'shock_absorber', label: '是否带避震', kind: 'text' },
    ],
  },
]

export const CATEGORY_MAP: Record<string, CategoryDef> = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category]),
)

export const CATEGORY_ORDER: string[] = CATEGORIES.map((category) => category.id)

export function getCategory(id: string): CategoryDef {
  return (
    CATEGORY_MAP[id] ?? {
      id,
      label: id,
      specSchema: [],
    }
  )
}

export const WEIGHT_CLASS_LABELS: Record<WeightClass, string> = {
  worn: '穿戴',
  pack: '背负',
  consumable: '消耗品',
}

export const WEIGHT_CLASS_OPTIONS: WeightClass[] = ['worn', 'pack', 'consumable']

export const GEAR_STATUS_LABELS: Record<GearStatus, string> = {
  active: '在用',
  idle: '闲置',
  sold: '已出售',
}

export const GEAR_STATUS_OPTIONS: GearStatus[] = ['active', 'idle', 'sold']

export const SOURCE_LABELS: Record<'catalog' | 'custom', string> = {
  catalog: '种子库',
  custom: '自定义',
}
