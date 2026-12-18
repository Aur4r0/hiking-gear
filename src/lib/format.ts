/** 克 → 千克，保留两位小数。 */
export function formatKg(grams: number): string {
  return (grams / 1000).toFixed(2)
}

export function formatWeight(grams: number): string {
  if (grams >= 1000) return `${formatKg(grams)} kg`
  return `${Math.round(grams)} g`
}

export function formatPrice(price?: number): string {
  if (price == null || Number.isNaN(price)) return '—'
  return `¥${price.toLocaleString('zh-CN')}`
}

export function todayStamp(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
}
