import { useRef, useState } from 'react'
import { todayStamp } from '../lib/format'
import type { ExportBundle, Gear, InventoryItem } from '../data/types'

type Props = {
  collapsed: boolean
  onToggle: () => void
  exportAll: () => Promise<ExportBundle>
  importAll: (bundle: ExportBundle) => Promise<{ gear: number; inventory: number }>
}

/** 最小限度的导入校验：结构不对就整体拒绝，避免写坏本地数据。 */
function validateBundle(raw: unknown): ExportBundle {
  if (!raw || typeof raw !== 'object') throw new Error('文件内容不是 JSON 对象')
  const bundle = raw as Partial<ExportBundle>
  if (bundle.schema_version !== 1) {
    throw new Error(`不支持的 schema_version：${String(bundle.schema_version ?? '缺失')}`)
  }
  if (!Array.isArray(bundle.gear)) throw new Error('缺少 gear 数组')
  if (!Array.isArray(bundle.inventory)) throw new Error('缺少 inventory 数组')
  const gear = bundle.gear as Gear[]
  const inventory = bundle.inventory as InventoryItem[]
  for (const item of gear) {
    if (!item || typeof item.id !== 'string' || !item.id) throw new Error('gear 中存在无 id 的条目')
    if (typeof item.name !== 'string') throw new Error(`gear ${item.id} 缺少 name`)
    if (typeof item.weight_g !== 'number' || !Number.isFinite(item.weight_g)) {
      throw new Error(`gear ${item.id} 的 weight_g 不是数字`)
    }
  }
  for (const item of inventory) {
    if (!item || typeof item.id !== 'string' || !item.id) {
      throw new Error('inventory 中存在无 id 的条目')
    }
    if (typeof item.gear_id !== 'string' || !item.gear_id) {
      throw new Error(`inventory ${item.id} 缺少 gear_id`)
    }
  }
  return {
    schema_version: 1,
    exported_at: typeof bundle.exported_at === 'string' ? bundle.exported_at : new Date().toISOString(),
    gear,
    inventory,
  }
}

export default function DataSettings({ collapsed, onToggle, exportAll, importAll }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ bundle: ExportBundle; fileName: string } | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleExport() {
    setError(null)
    setStatus(null)
    setBusy(true)
    try {
      const bundle = await exportAll()
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: 'application/json;charset=utf-8',
      })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `hiking-gear-${todayStamp()}.json`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      setStatus(`已导出 ${bundle.gear.length} 件装备 / ${bundle.inventory.length} 条清单记录`)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError(null)
    setStatus(null)
    try {
      const text = await file.text()
      const bundle = validateBundle(JSON.parse(text))
      setPending({ bundle, fileName: file.name })
    } catch (err) {
      setError(`导入失败：${err instanceof Error ? err.message : String(err)}`)
    }
  }

  async function confirmImport() {
    if (!pending) return
    setBusy(true)
    try {
      const result = await importAll(pending.bundle)
      setStatus(`已合并导入 ${result.gear} 件装备 / ${result.inventory} 条清单记录`)
      setPending(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-lg border border-stone-200 bg-white">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between px-3 py-2 text-left"
        aria-expanded={!collapsed}
      >
        <span className="text-xs font-semibold uppercase tracking-wide text-stone-500">
          数据备份
          <span className="ml-1.5 font-normal normal-case text-stone-400">
            导出 / 导入 JSON
          </span>
        </span>
        <span className={`text-[10px] text-stone-400 transition-transform ${collapsed ? '' : 'rotate-90'}`}>
          ▶
        </span>
      </button>

      {!collapsed ? (
        <div className="border-t border-stone-100 px-3 py-2.5">
          <p className="mb-2 text-[11px] leading-relaxed text-stone-500">
            数据只存在这台设备的浏览器里。换设备或清缓存前先导出，这是唯一的备份手段。
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className="btn-outline h-8 text-xs" onClick={handleExport} disabled={busy}>
              导出 JSON
            </button>
            <button
              type="button"
              className="btn-outline h-8 text-xs"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
            >
              导入 JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleFile}
            />
          </div>

          {pending ? (
            <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2">
              <p className="text-xs text-stone-700">
                即将合并导入{' '}
                <span className="font-semibold">{pending.fileName}</span>：
                {pending.bundle.gear.length} 件装备 / {pending.bundle.inventory.length} 条清单记录。
                <br />
                <span className="text-stone-500">同 id 的条目会被文件里的内容覆盖。</span>
              </p>
              <div className="mt-1.5 flex gap-1.5">
                <button
                  type="button"
                  className="btn-primary h-7 text-xs"
                  onClick={confirmImport}
                  disabled={busy}
                >
                  确认导入
                </button>
                <button
                  type="button"
                  className="btn-ghost h-7 text-xs"
                  onClick={() => setPending(null)}
                  disabled={busy}
                >
                  取消
                </button>
              </div>
            </div>
          ) : null}

          {status ? <p className="mt-2 text-[11px] text-moss-700">{status}</p> : null}
          {error ? <p className="mt-2 text-[11px] text-red-600">{error}</p> : null}
        </div>
      ) : null}
    </section>
  )
}
