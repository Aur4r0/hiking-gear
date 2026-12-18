import type { Gear } from '../data/types'

/**
 * 品类配色。与参考原型一致：每个品类一个固定颜色，
 * 用于类别重量占比条和图例，保证同一品类在页面任何地方颜色相同。
 */
const CATEGORY_COLORS: Record<string, string> = {
  backpack: '#1e3a2f',
  tent: '#3b6e8c',
  'sleeping-bag': '#6c5b7b',
  'sleeping-pad': '#8c6d46',
  'trail-shoes': '#9c6644',
  softshell: '#4f6d7a',
  fleece: '#5a6e4c',
  hardshell: '#d95d39',
  'down-jacket': '#b8533a',
  stove: '#7b8781',
  water: '#2e7d52',
  cookware: '#5c6b73',
  'base-layer': '#7a3e48',
  headlamp: '#b86e00',
  'trekking-poles': '#4e5d78',
}

const FALLBACK_COLOR = '#7b8781'

export function categoryColor(categoryId: string): string {
  return CATEGORY_COLORS[categoryId] ?? FALLBACK_COLOR
}

export type WeightTier = {
  label: string
  hint: string
  tone: 'empty' | 'ul' | 'lw' | 'regular' | 'heavy'
}

/**
 * 基础背负的定性评价。阈值按任务约定：
 * < 5kg 超轻 / < 8kg 轻量 / < 12kg 常规 / ≥ 12kg 重装。
 */
export function weightTier(baseGrams: number): WeightTier {
  if (baseGrams <= 0) {
    return { label: '还没有装备', hint: '从装备库挑几件开始', tone: 'empty' }
  }
  if (baseGrams < 5000) {
    return { label: '超轻量化 UL', hint: '适合 2–3 天轻装快走', tone: 'ul' }
  }
  if (baseGrams < 8000) {
    return { label: '轻量化 LW', hint: '适合 1–3 天轻重装徒步', tone: 'lw' }
  }
  if (baseGrams < 12000) {
    return { label: '常规背负', hint: '适合多日自背露营', tone: 'regular' }
  }
  return { label: '重装', hint: '建议检查有没有可以精简的装备', tone: 'heavy' }
}

function specText(gear: Gear, key: string): string {
  const value = gear.spec?.[key]
  return value == null || value === '' ? '' : String(value)
}

/**
 * 卡片中间那条浅灰底的「核心规格」。
 * 只从已有 spec 拼，没有的字段直接跳过，不补默认值。
 */
export function keySpec(gear: Gear): string | undefined {
  const parts: string[] = []

  switch (gear.category) {
    case 'backpack':
      if (specText(gear, 'capacity_l')) parts.push(`${specText(gear, 'capacity_l')}L`)
      if (specText(gear, 'material')) parts.push(specText(gear, 'material'))
      break
    case 'tent':
      if (specText(gear, 'capacity_p')) parts.push(`${specText(gear, 'capacity_p')} 人`)
      if (specText(gear, 'seasons')) parts.push(specText(gear, 'seasons'))
      if (specText(gear, 'material')) parts.push(specText(gear, 'material'))
      break
    case 'sleeping-bag':
      if (specText(gear, 'temp_c')) parts.push(`${specText(gear, 'temp_c')}°C 舒适`)
      if (specText(gear, 'fill')) parts.push(specText(gear, 'fill'))
      break
    case 'sleeping-pad':
      if (specText(gear, 'r_value')) parts.push(`R 值 ${specText(gear, 'r_value')}`)
      if (specText(gear, 'material')) parts.push(specText(gear, 'material'))
      break
    case 'trail-shoes':
      if (specText(gear, 'weight_per_shoe_g')) {
        parts.push(`单只 ${specText(gear, 'weight_per_shoe_g')}g`)
      }
      if (specText(gear, 'outsole')) parts.push(specText(gear, 'outsole'))
      break
    case 'hardshell':
      if (specText(gear, 'material')) parts.push(specText(gear, 'material'))
      if (specText(gear, 'waterproof')) parts.push(`防水 ${specText(gear, 'waterproof')}`)
      break
    case 'softshell':
    case 'base-layer':
    case 'cookware':
      if (specText(gear, 'material')) parts.push(specText(gear, 'material'))
      if (specText(gear, 'fit')) parts.push(specText(gear, 'fit'))
      break
    case 'fleece':
      if (specText(gear, 'weight_gsm')) parts.push(`${specText(gear, 'weight_gsm')} g/m²`)
      if (specText(gear, 'material')) parts.push(specText(gear, 'material'))
      break
    case 'down-jacket': {
      if (specText(gear, 'fill')) parts.push(specText(gear, 'fill'))
      if (specText(gear, 'fill_weight_g')) {
        parts.push(`充绒 ${specText(gear, 'fill_weight_g')}g`)
      }
      break
    }
    case 'stove':
      if (specText(gear, 'fuel')) parts.push(specText(gear, 'fuel'))
      if (specText(gear, 'boil_time_min')) {
        parts.push(`煮沸 ${specText(gear, 'boil_time_min')} min`)
      }
      break
    case 'water':
      if (specText(gear, 'filter_um')) parts.push(`过滤 ${specText(gear, 'filter_um')}`)
      if (specText(gear, 'material')) parts.push(specText(gear, 'material'))
      break
    case 'headlamp':
      if (specText(gear, 'lumens')) parts.push(`${specText(gear, 'lumens')} lm`)
      if (specText(gear, 'battery')) parts.push(specText(gear, 'battery'))
      break
    case 'trekking-poles':
      if (specText(gear, 'weight_per_pole_g')) {
        parts.push(`单支 ${specText(gear, 'weight_per_pole_g')}g`)
      }
      if (specText(gear, 'collapsed_cm')) {
        parts.push(`折叠 ${specText(gear, 'collapsed_cm')}cm`)
      }
      break
    default:
      break
  }

  return parts.length ? parts.join(' · ') : undefined
}

/**
 * 场景标签：全部由已有字段推导（品类 + spec + 重量分类），
 * 推导不出来的就不显示，不编造使用场景。
 */
export function scenarioTags(gear: Gear): string[] {
  const tags: string[] = []
  const add = (tag: string) => {
    if (tag && !tags.includes(tag) && tags.length < 3) tags.push(tag)
  }

  switch (gear.category) {
    case 'backpack': {
      const capacity = Number(specText(gear, 'capacity_l'))
      if (Number.isFinite(capacity) && capacity >= 40) add('多日负重')
      else if (Number.isFinite(capacity) && capacity <= 25) add('单日往返')
      if (gear.weight_g <= 1000) add('轻量化')
      break
    }
    case 'tent': {
      if (specText(gear, 'capacity_p') === '2') add('双人')
      if (specText(gear, 'capacity_p') === '1') add('单人')
      if (specText(gear, 'seasons')) add(specText(gear, 'seasons'))
      break
    }
    case 'sleeping-bag': {
      const temp = Number(specText(gear, 'temp_c'))
      if (Number.isFinite(temp) && temp <= 0) add('0°C 及以下')
      if (specText(gear, 'fill').includes('鹅绒')) add('鹅绒')
      break
    }
    case 'sleeping-pad': {
      const r = Number(specText(gear, 'r_value'))
      if (Number.isFinite(r) && r >= 3) add('三季以上')
      if (Number.isFinite(r) && r < 3) add('夏季')
      break
    }
    case 'trail-shoes': {
      if (specText(gear, 'upper').includes('GTX')) add('防水')
      if (specText(gear, 'drop_mm') === '0') add('零落差')
      break
    }
    case 'hardshell': {
      if (specText(gear, 'material')) add('3L 硬壳')
      if (specText(gear, 'waterproof')) add('暴雨防护')
      break
    }
    case 'softshell':
      if (gear.weight_g <= 200) add('超轻风衣')
      break
    case 'fleece':
      add('行进保暖')
      if (gear.weight_g <= 300) add('轻量抓绒')
      break
    case 'down-jacket': {
      const fp = Number(specText(gear, 'fill_power'))
      if (Number.isFinite(fp) && fp >= 800) add('800FP+')
      if (gear.weight_g <= 250) add('轻量保暖')
      break
    }
    case 'headlamp':
      if (Number(specText(gear, 'lumens')) >= 400) add('夜间照明')
      break
    case 'water':
      if (specText(gear, 'filter_um')) add('野外取水')
      break
    case 'stove':
      add('野外炊事')
      break
    case 'base-layer':
      if (specText(gear, 'material').includes('美利奴')) add('美利奴')
      break
    case 'trekking-poles':
      if (specText(gear, 'material').includes('碳')) add('碳纤维')
      if (Number(specText(gear, 'collapsed_cm')) <= 45) add('折叠便携')
      break
    default:
      break
  }

  if (tags.length === 0) add(gear.weight_class === 'worn' ? '穿戴' : '背负')

  return tags
}
