import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import seedData from '../data/seed-gear.json'
import { createIDBRepository } from '../data/idb-repository'
import type { Repository } from '../data/repository'
import type {
  ExportBundle,
  Gear,
  ImportResult,
  InventoryItem,
  SeedGear,
  WeightClass,
} from '../data/types'
import { makeId } from '../lib/id'
import { subtotalOf, type WeightRow } from '../lib/weights'

// JSON 导入的 spec 会被推断成各品类字段的联合类型，先落到 unknown 再收窄。
const seedRaw = seedData as unknown as SeedGear[]

export const SEED_GEAR: Gear[] = seedRaw.map((item) => ({
  ...item,
  spec: item.spec ? { ...item.spec } : undefined,
  visibility: 'private',
  source: 'catalog',
}))

export type CustomGearInput = {
  name: string
  brand: string
  category: string
  weight_g: number
  price?: number
  weight_class: WeightClass
  spec?: Record<string, string | number>
  note?: string
}

type GearStoreValue = {
  ready: boolean
  rows: WeightRow[]
  gear: Gear[]
  error: string | null
  addFromSeed: (seedId: string) => Promise<void>
  /** 批量加入种子库装备（走线清单一键导入）。已在清单里的跳过，不增数量。 */
  addManyFromSeed: (seedIds: string[]) => Promise<{ added: number; skipped: number }>
  addCustom: (input: CustomGearInput) => Promise<void>
  updateGear: (gear: Gear) => Promise<void>
  deleteGear: (id: string) => Promise<void>
  updateItem: (item: InventoryItem) => Promise<void>
  setQty: (itemId: string, qty: number) => Promise<void>
  exportAll: () => Promise<ExportBundle>
  importAll: (bundle: ExportBundle) => Promise<ImportResult>
}

const GearStoreContext = createContext<GearStoreValue | null>(null)

function defaultItemFor(gearId: string): InventoryItem {
  return { id: `inv-${gearId}`, gear_id: gearId, qty: 1, status: 'active' }
}

export function GearStoreProvider({
  children,
  repository,
}: {
  children: ReactNode
  repository?: Repository
}) {
  const repo = useMemo(() => repository ?? createIDBRepository(), [repository])
  const [gear, setGear] = useState<Gear[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const [nextGear, nextInventory] = await Promise.all([
      repo.listGear(),
      repo.listInventory(),
    ])
    setGear(nextGear)
    setInventory(nextInventory)
  }, [repo])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        await refresh()
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [refresh])

  const addFromSeed = useCallback(
    async (seedId: string) => {
      const seed = SEED_GEAR.find((item) => item.id === seedId)
      if (!seed) throw new Error(`种子库中没有 ${seedId}`)
      const existing = await repo.getGear(seed.id)
      if (existing) {
        // 已经在清单里：把数量 +1，而不是拒绝
        const items = (await repo.listInventory()).filter((item) => item.gear_id === seed.id)
        const target = items[0] ?? defaultItemFor(seed.id)
        await repo.saveInventoryItem({ ...target, qty: target.qty + 1 })
      } else {
        await repo.saveGear({ ...seed, visibility: 'private', source: 'catalog' })
      }
      await refresh()
    },
    [repo, refresh],
  )

  const addManyFromSeed = useCallback(
    async (seedIds: string[]) => {
      // 一次读全，避免在循环里反复查库；已拥有的直接跳过（不叠加数量）
      const owned = new Set((await repo.listGear()).map((item) => item.id))
      let added = 0
      let skipped = 0
      for (const seedId of new Set(seedIds)) {
        if (owned.has(seedId)) {
          skipped += 1
          continue
        }
        const seed = SEED_GEAR.find((item) => item.id === seedId)
        if (!seed) continue
        await repo.saveGear({ ...seed, visibility: 'private', source: 'catalog' })
        owned.add(seedId)
        added += 1
      }
      if (added > 0) await refresh()
      return { added, skipped }
    },
    [repo, refresh],
  )

  const addCustom = useCallback(
    async (input: CustomGearInput) => {
      const gearItem: Gear = {
        id: makeId('custom'),
        name: input.name.trim(),
        brand: input.brand.trim(),
        category: input.category,
        weight_g: Math.max(0, Math.round(input.weight_g)),
        price: input.price,
        weight_class: input.weight_class,
        visibility: 'private',
        source: 'custom',
        spec: input.spec,
        note: input.note?.trim() || undefined,
      }
      await repo.saveGear(gearItem)
      await refresh()
    },
    [repo, refresh],
  )

  const updateGear = useCallback(
    async (next: Gear) => {
      await repo.saveGear(next)
      await refresh()
    },
    [repo, refresh],
  )

  const deleteGear = useCallback(
    async (id: string) => {
      await repo.deleteGear(id)
      await refresh()
    },
    [repo, refresh],
  )

  const updateItem = useCallback(
    async (item: InventoryItem) => {
      await repo.saveInventoryItem(item)
      await refresh()
    },
    [repo, refresh],
  )

  const setQty = useCallback(
    async (itemId: string, qty: number) => {
      const target = inventory.find((item) => item.id === itemId)
      if (!target) return
      const next = Math.max(1, Math.round(qty))
      if (next === target.qty) return
      await repo.saveInventoryItem({ ...target, qty: next })
      await refresh()
    },
    [inventory, repo, refresh],
  )

  const exportAll = useCallback(() => repo.exportAll(), [repo])

  const importAll = useCallback(
    async (bundle: ExportBundle) => {
      const result = await repo.importAll(bundle)
      await refresh()
      return result
    },
    [repo, refresh],
  )

  const rows = useMemo<WeightRow[]>(() => {
    const byGearId = new Map(gear.map((item) => [item.id, item]))
    const result: WeightRow[] = []
    for (const item of inventory) {
      const gearItem = byGearId.get(item.gear_id)
      if (!gearItem) continue
      result.push({
        gear: gearItem,
        item,
        subtotal: subtotalOf(gearItem, item),
        counted: item.status !== 'sold',
      })
    }
    return result
  }, [gear, inventory])

  const value = useMemo<GearStoreValue>(
    () => ({
      ready,
      rows,
      gear,
      error,
      addFromSeed,
      addManyFromSeed,
      addCustom,
      updateGear,
      deleteGear,
      updateItem,
      setQty,
      exportAll,
      importAll,
    }),
    [
      ready,
      rows,
      gear,
      error,
      addFromSeed,
      addManyFromSeed,
      addCustom,
      updateGear,
      deleteGear,
      updateItem,
      setQty,
      exportAll,
      importAll,
    ],
  )

  return <GearStoreContext.Provider value={value}>{children}</GearStoreContext.Provider>
}

export function useGearStore(): GearStoreValue {
  const value = useContext(GearStoreContext)
  if (!value) throw new Error('useGearStore 必须在 GearStoreProvider 内使用')
  return value
}
