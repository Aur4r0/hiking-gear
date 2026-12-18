import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useLocation } from 'react-router-dom'
import CompareModal from '../components/CompareModal'
import type { Gear } from '../data/types'
import { SEED_GEAR, useGearStore } from '../state/GearStore'

type CompareValue = {
  ids: string[]
  toggle: (gearId: string) => { ok: boolean; message?: string }
  remove: (gearId: string) => void
  clear: () => void
  open: boolean
  setOpen: (open: boolean) => void
}

const MAX_COMPARE = 4
const CompareContext = createContext<CompareValue | null>(null)

/** 横向对比：纯 UI 状态，不写入 IndexedDB，刷新即清空。 */
export function CompareProvider({ children }: { children: ReactNode }) {
  const { gear } = useGearStore()
  const { pathname } = useLocation()
  const [ids, setIds] = useState<string[]>([])
  const [open, setOpen] = useState(false)

  const toggle = useCallback((gearId: string) => {
    let result: { ok: boolean; message?: string } = { ok: true }
    setIds((previous) => {
      if (previous.includes(gearId)) return previous.filter((id) => id !== gearId)
      if (previous.length >= MAX_COMPARE) {
        result = { ok: false, message: `最多同时对比 ${MAX_COMPARE} 件装备` }
        return previous
      }
      return [...previous, gearId]
    })
    return result
  }, [])

  const remove = useCallback((gearId: string) => {
    setIds((previous) => previous.filter((id) => id !== gearId))
  }, [])

  const clear = useCallback(() => setIds([]), [])

  const selected = useMemo<Gear[]>(() => {
    const byId = new Map<string, Gear>(SEED_GEAR.map((item) => [item.id, item]))
    for (const item of gear) byId.set(item.id, item)
    return ids.map((id) => byId.get(id)).filter((item): item is Gear => item != null)
  }, [gear, ids])

  const value = useMemo<CompareValue>(
    () => ({ ids, toggle, remove, clear, open, setOpen }),
    [ids, toggle, remove, clear, open],
  )

  return (
    <CompareContext.Provider value={value}>
      {children}

      {ids.length > 0 && pathname === '/catalog' ? (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-ink px-5 py-3 text-white shadow-[0_-8px_28px_rgba(0,0,0,0.18)]">
          <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {selected.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 rounded bg-white/10 px-2.5 py-1 text-[13px]"
                >
                  {item.brand ? `${item.brand.split(' ')[0]} · ` : ''}
                  {item.name}
                  <button
                    type="button"
                    className="text-white/60 hover:text-white"
                    onClick={() => remove(item.id)}
                    aria-label={`从对比中移除 ${item.name}`}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="rounded bg-white/10 px-3 py-1.5 text-[13px] text-white/90 hover:bg-white/20"
                onClick={clear}
              >
                清空
              </button>
              <button
                type="button"
                className="btn-accent btn-sm"
                onClick={() => setOpen(true)}
              >
                开始对比 ({ids.length}/{MAX_COMPARE})
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <CompareModal open={open && selected.length >= 2} gears={selected} onClose={() => setOpen(false)} />
    </CompareContext.Provider>
  )
}

export function useCompare(): CompareValue {
  const value = useContext(CompareContext)
  if (!value) throw new Error('useCompare 必须在 CompareProvider 内使用')
  return value
}
