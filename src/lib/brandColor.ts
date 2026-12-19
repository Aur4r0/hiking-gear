const BRAND_COLORS: Record<string, string> = {
  Osprey: '#2f4f4a',
  Gregory: '#1f3a2e',
  'Hyperlite Mountain Gear': '#e8e4da',
  MSR: '#c94f2e',
  'Big Agnes': '#3a5f7d',
  NEMO: '#3c6e52',
  Naturehike: '#8a6d3b',
  "Arc'teryx": '#2c3d4f',
  Patagonia: '#355c7d',
  Montbell: '#2b5876',
  Kailas: '#b8422b',
  'The North Face': '#262b2f',
  Decathlon: '#2d6a8e',
  'Black Diamond': '#343a40',
  LEKI: '#a8322d',
  HOKA: '#2c6e91',
  Salomon: '#37474f',
  Altra: '#b55239',
}

const FALLBACK_BRAND_COLOR = '#7b8781'

export function brandColor(brand?: string): string {
  const key = brand?.trim()
  if (!key) return FALLBACK_BRAND_COLOR
  if (BRAND_COLORS[key]) return BRAND_COLORS[key]
  const lower = key.toLowerCase()
  const matched = Object.entries(BRAND_COLORS).find(([name]) => name.toLowerCase() === lower)
  return matched ? matched[1] : FALLBACK_BRAND_COLOR
}

/** 粗略判断十六进制颜色是否偏浅（如 Hyperlite 白色 Dyneema），用于自动增强描边和对比度。 */
export function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return false
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  // Rec. 709 相对亮度
  const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return luma > 0.72
}
