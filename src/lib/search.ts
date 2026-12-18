import { getCategory } from '../data/categories'
import type { Gear } from '../data/types'

export type SearchHit = {
  gear: Gear
  score: number
}

function subsequenceScore(needle: string, haystack: string, maxGap = 2): number {
  let best = 0
  for (let start = 0; start < haystack.length; start++) {
    if (haystack[start] !== needle[0]) continue
    let i = 1
    let last = start
    let score = 1
    for (let j = start + 1; j < haystack.length && i < needle.length; j++) {
      if (j - last - 1 > maxGap) break
      if (haystack[j] === needle[i]) {
        score += 1
        // 连续命中加权
        if (j === last + 1) score += 2
        last = j
        i++
      }
    }
    if (i === needle.length && score > best) best = score
  }
  return best
}

function findTokenOrSubstring(text: string, q: string): number {
  // 1-2 位英文/数字短词在规格或简介里按词边界匹配，避免「R1」误命中「CR123A」
  if (/^[a-z0-9]{1,2}$/.test(q)) {
    const match = new RegExp(`(?<![a-z0-9])${q}(?![a-z0-9])`).exec(text)
    return match ? match.index : -1
  }
  return text.indexOf(q)
}

function scoreOne(query: string, gear: Gear): number {
  const name = gear.name.toLowerCase()
  const brand = gear.brand.toLowerCase()
  const categoryLabel = getCategory(gear.category).label.toLowerCase()
  const summary = (gear.summary ?? gear.note ?? '').toLowerCase()
  const specText = gear.spec
    ? Object.values(gear.spec)
        .map((value) => String(value).toLowerCase())
        .join(' ')
    : ''
  const q = query.toLowerCase()

  if (name === q) return 1000
  if (name.startsWith(q)) return 800 - name.length
  if (brand.startsWith(q)) return 700 - brand.length
  if (name.includes(q)) return 600 - name.indexOf(q)
  if (brand.includes(q)) return 500 - brand.indexOf(q)
  if (categoryLabel.includes(q)) return 450 - categoryLabel.indexOf(q)
  const specIdx = findTokenOrSubstring(specText, q)
  if (specIdx !== -1) return 400 - Math.min(specIdx, 100)
  const summaryIdx = findTokenOrSubstring(summary, q)
  if (summaryIdx !== -1) return 350 - Math.min(summaryIdx, 100)

  // 短查询（≤ 2 字符）不做子序列模糊匹配，避免「R1」误命中无关型号
  if (q.length <= 2) return 0
  const sub = Math.max(subsequenceScore(q, name), subsequenceScore(q, brand) - 5)
  return sub > 0 ? 300 + sub : 0
}

/** 本地模糊检索，支持按名称、品牌、中文品类、规格与简介匹配。 */
export function searchSeed(
  seed: Gear[],
  query: string,
  excludeIds: Set<string> = new Set(),
  limit = 8,
): SearchHit[] {
  const trimmed = query.trim()
  if (!trimmed) return []
  return seed
    .filter((gear) => !excludeIds.has(gear.id))
    .map((gear) => ({ gear, score: scoreOne(trimmed, gear) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.gear.name.localeCompare(b.gear.name))
    .slice(0, limit)
}
