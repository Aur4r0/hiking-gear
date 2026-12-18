import type { Gear } from '../data/types'

export type SearchHit = {
  gear: Gear
  score: number
}

function subsequenceScore(needle: string, haystack: string): number {
  let i = 0
  let score = 0
  for (let j = 0; j < haystack.length && i < needle.length; j++) {
    if (haystack[j] === needle[i]) {
      score += 1
      // 连续命中加权
      if (j > 0 && haystack[j - 1] === needle[i - 1]) score += 2
      i++
    }
  }
  return i === needle.length ? score : 0
}

function scoreOne(query: string, gear: Gear): number {
  const name = gear.name.toLowerCase()
  const brand = gear.brand.toLowerCase()
  const q = query.toLowerCase()
  let best = 0

  if (name === q) best = 1000
  else if (name.startsWith(q)) best = 800 - name.length
  else if (brand.startsWith(q)) best = 700 - brand.length
  else if (name.includes(q)) best = 600 - name.indexOf(q)
  else if (brand.includes(q)) best = 500 - brand.indexOf(q)
  else {
    const sub = Math.max(subsequenceScore(q, name), subsequenceScore(q, brand) - 5)
    best = sub > 0 ? 300 + sub : 0
  }

  // 中文品类名也参与匹配，比如输入「帐篷」能联想出帐篷类
  return best
}

/** 从种子库做本地模糊联想，只返回未加入我的装备的候选。 */
export function searchSeed(
  seed: Gear[],
  query: string,
  excludeIds: Set<string>,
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
