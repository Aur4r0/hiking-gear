import { useRef, useState } from 'react'
import { todayStamp } from '../lib/format'
import type { ExportBundle, Gear, InventoryItem } from '../data/types'

type Props = {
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
    exported_at:
      typeof bundle.exported_at === 'string' ? bundle.exported_at : new Date().toISOString(),
    gear,
    inventory,
  }
}

/** 页面底部的数据备份区。功能与 v1 完全一致：导出 JSON / 合并导入 JSON。 */
export default function DataSettings({ exportAll, importAll }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [expanded, setExpanded] = useState(false)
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
    <section className="card overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-canvas"
        aria-expanded={expanded}
      >
        <span>
          <span className="block text-[13px] font-semibold text-ink">数据备份</span>
          <span className="block text-[11px] text-ink-3">
            导出 / 导入 JSON · 换设备或清缓存前先导出
          </span>
        </span>
        <span
          className={`shrink-0 text-[10px] text-ink-3 transition-transform ${expanded ? 'rotate-90' : ''}`}
          aria-hidden
        >
          ▶
        </span>
      </button>

      {expanded ? (
        <div className="border-t border-line px-4 py-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={handleExport}
              disabled={busy}
            >
              导出 JSON
            </button>
            <button
              type="button"
              className="btn-outline btn-sm"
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
            <div className="mt-3 rounded border border-[#f0d7a6] bg-[#fdf2dc] p-3">
              <p className="text-xs leading-relaxed text-ink">
                即将合并导入 <span className="font-semibold">{pending.fileName}</span>：
                {pending.bundle.gear.length} 件装备 / {pending.bundle.inventory.length} 条清单记录。
                <br />
                <span className="text-ink-2">同 id 的条目会被文件里的内容覆盖。</span>
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={confirmImport}
                  disabled={busy}
                >
                  确认导入
                </button>
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => setPending(null)}
                  disabled={busy}
                >
                  取消
                </button>
              </div>
            </div>
          ) : null}

          {status ? <p className="mt-2 text-[11px] text-ok">{status}</p> : null}
          {error ? <p className="mt-2 text-[11px] text-danger">{error}</p> : null}
        </div>
      ) : null}
    </section>
  )
}
