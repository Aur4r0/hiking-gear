import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Repository } from './repository'
import type { ExportBundle, Gear, ImportResult, InventoryItem } from './types'

const DB_NAME = 'hiking-gear'
const DB_VERSION = 1

interface GearDB extends DBSchema {
  gear: {
    key: string
    value: Gear
  }
  inventory: {
    key: string
    value: InventoryItem
    indexes: { 'by-gear': string }
  }
}

async function openGearDB(): Promise<IDBPDatabase<GearDB>> {
  return openDB<GearDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('gear')) {
        db.createObjectStore('gear', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('inventory')) {
        const store = db.createObjectStore('inventory', { keyPath: 'id' })
        store.createIndex('by-gear', 'gear_id')
      }
    },
  })
}

export function createIDBRepository(): Repository {
  let dbPromise: Promise<IDBPDatabase<GearDB>> | null = null
  const db = () => {
    dbPromise ??= openGearDB()
    return dbPromise
  }

  return {
    async listGear() {
      return (await db()).getAll('gear')
    },

    async getGear(id) {
      return (await db()).get('gear', id)
    },

    async saveGear(gear) {
      const database = await db()
      const tx = database.transaction(['gear', 'inventory'], 'readwrite')
      await tx.objectStore('gear').put(gear)
      // 新装备入列时自动建一条 inventory，保证列表里立刻可见
      const index = tx.objectStore('inventory').index('by-gear')
      const existing = await index.getAllKeys(gear.id)
      if (existing.length === 0) {
        await tx.objectStore('inventory').put({
          id: `inv-${gear.id}`,
          gear_id: gear.id,
          qty: 1,
          status: 'active',
        })
      }
      await tx.done
    },

    async deleteGear(id) {
      const database = await db()
      const tx = database.transaction(['gear', 'inventory'], 'readwrite')
      await tx.objectStore('gear').delete(id)
      const index = tx.objectStore('inventory').index('by-gear')
      for (const key of await index.getAllKeys(id)) {
        await tx.objectStore('inventory').delete(key)
      }
      await tx.done
    },

    async listInventory() {
      return (await db()).getAll('inventory')
    },

    async saveInventoryItem(item) {
      await (await db()).put('inventory', item)
    },

    async removeInventoryItem(id) {
      await (await db()).delete('inventory', id)
    },

    async exportAll(): Promise<ExportBundle> {
      const database = await db()
      const [gear, inventory] = await Promise.all([
        database.getAll('gear'),
        database.getAll('inventory'),
      ])
      return {
        schema_version: 1,
        exported_at: new Date().toISOString(),
        gear,
        inventory,
      }
    },

    async importAll(bundle): Promise<ImportResult> {
      const database = await db()
      const tx = database.transaction(['gear', 'inventory'], 'readwrite')
      const gearStore = tx.objectStore('gear')
      const inventoryStore = tx.objectStore('inventory')

      let gearCount = 0
      for (const gear of bundle.gear) {
        if (!gear || typeof gear.id !== 'string' || !gear.id) continue
        await gearStore.put(gear)
        gearCount += 1
        // 导入后如果没有任何 inventory 指向这件装备，补一条
        if (!bundle.inventory.some((item) => item.gear_id === gear.id)) {
          const existing = await inventoryStore.index('by-gear').getAllKeys(gear.id)
          if (existing.length === 0) {
            await inventoryStore.put({
              id: `inv-${gear.id}`,
              gear_id: gear.id,
              qty: 1,
              status: 'active',
            })
          }
        }
      }

      let inventoryCount = 0
      for (const item of bundle.inventory) {
        if (!item || typeof item.id !== 'string' || !item.id) continue
        await inventoryStore.put(item)
        inventoryCount += 1
      }

      await tx.done
      return { gear: gearCount, inventory: inventoryCount }
    },
  }
}
