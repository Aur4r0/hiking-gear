import type { ExportBundle, Gear, ImportResult, InventoryItem } from './types'

/**
 * 数据层唯一入口。页面组件只依赖这个接口，不直接碰 IndexedDB。
 * 将来换后端（HTTP / SQLite / 同步服务）时只换实现。
 */
export type Repository = {
  listGear(): Promise<Gear[]>
  getGear(id: string): Promise<Gear | undefined>
  saveGear(gear: Gear): Promise<void>
  deleteGear(id: string): Promise<void>

  listInventory(): Promise<InventoryItem[]>
  saveInventoryItem(item: InventoryItem): Promise<void>
  removeInventoryItem(id: string): Promise<void>

  exportAll(): Promise<ExportBundle>
  importAll(bundle: ExportBundle): Promise<ImportResult>
}
