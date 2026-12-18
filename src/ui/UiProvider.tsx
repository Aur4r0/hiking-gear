import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Gear, InventoryItem } from '../data/types'
import { SEED_GEAR, useGearStore } from '../state/GearStore'
import CustomGearModal from '../components/CustomGearModal'
import GearDetailModal from '../components/GearDetailModal'

type DetailTarget = { gear: Gear; item: InventoryItem | null }

type UiValue = {
  openDetail: (gearId: string) => void
  openCustom: (name?: string) => void
  flash: (message: string) => void
}

const UiContext = createContext<UiValue | null>(null)

export function UiProvider({ children }: { children: ReactNode }) {
  const { rows, addCustom, addFromSeed } = useGearStore()
  const [detailId, setDetailId] = useState<string | null>(null)
  const [custom, setCustom] = useState<{ name: string } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | null>(null)

  const flash = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2400)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  const detail: DetailTarget | null = useMemo(() => {
    if (!detailId) return null
    const row = rows.find((item) => item.gear.id === detailId)
    if (row) return { gear: row.gear, item: row.item }
    const seed = SEED_GEAR.find((item) => item.id === detailId)
    return seed ? { gear: seed, item: null } : null
  }, [detailId, rows])

  const value = useMemo<UiValue>(
    () => ({
      openDetail: (gearId: string) => setDetailId(gearId),
      openCustom: (name?: string) => setCustom({ name: name ?? '' }),
      flash,
    }),
    [flash],
  )

  return (
    <UiContext.Provider value={value}>
      {children}

      <GearDetailModal
        target={detail}
        onClose={() => setDetailId(null)}
        onRemoved={() => {
          setDetailId(null)
          flash('已从清单中移除')
        }}
        onAdd={async (seedId) => {
          await addFromSeed(seedId)
          const item = SEED_GEAR.find((seed) => seed.id === seedId)
          flash(`已加入清单${item ? `：${item.name}` : ''}`)
        }}
      />

      <CustomGearModal
        open={custom !== null}
        initialName={custom?.name ?? ''}
        onClose={() => setCustom(null)}
        onSave={async (input) => {
          await addCustom(input)
          setCustom(null)
          flash(`已加入：${input.name}`)
        }}
      />

      {toast ? (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </UiContext.Provider>
  )
}

export function useUi(): UiValue {
  const value = useContext(UiContext)
  if (!value) throw new Error('useUi 必须在 UiProvider 内使用')
  return value
}
