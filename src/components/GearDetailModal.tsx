import { Suspense, lazy, useEffect, useState } from 'react'
import Modal from './Modal'
import DetailPanel from './DetailPanel'
import { formatPrice, formatWeight } from '../lib/format'
import { resolveModel3D } from '../lib/model3d'
import { keySpec } from '../lib/presentation'
import { WEIGHT_CLASS_LABELS, getCategory } from '../data/categories'
import type { Gear, InventoryItem } from '../data/types'
import { useGearStore } from '../state/GearStore'

const GearPreview3D = lazy(() => import('./GearPreview3D'))

type Props = {
  target: { gear: Gear; item: InventoryItem | null } | null
  onClose: () => void
  onRemoved: () => void
  onAdd?: (seedId: string) => Promise<void>
}

export default function GearDetailModal({ target, onClose, onRemoved, onAdd }: Props) {
  const { updateGear, updateItem, deleteGear } = useGearStore()
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d')

  const gearId = target?.gear.id ?? null
  useEffect(() => {
    setViewMode('2d')
  }, [gearId])

  if (!target) return null
  const { gear, item } = target
  const category = getCategory(gear.category)
  const key = keySpec(gear)
  const model3d = resolveModel3D(gear)
  const specEntries = category.specSchema.filter(
    (field) => gear.spec?.[field.key] != null && gear.spec?.[field.key] !== '',
  )

  return (
    <Modal open onClose={onClose} title={gear.name} size="lg">
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <span className="gear-brand">{gear.brand || '未填写品牌'}</span>
        <span className="tag-cat">{category.label}</span>
        {gear.source === 'custom' ? <span className="tag-custom">自定义</span> : null}
        <span className="chip bg-muted text-ink-2">{WEIGHT_CLASS_LABELS[gear.weight_class]}</span>
      </div>

      {item ? (
        <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Kpi label="单件重量" value={formatWeight(gear.weight_g)} strong />
          <Kpi label="参考价" value={formatPrice(gear.price)} />
          <Kpi label="数量" value={`× ${item.qty}`} />
          <Kpi label="小计重量" value={formatWeight(gear.weight_g * item.qty)} strong />
        </div>
      ) : (
        <div className="mb-4 grid grid-cols-3 gap-2.5">
          <Kpi label="单件重量" value={formatWeight(gear.weight_g)} strong />
          <Kpi label="参考价" value={formatPrice(gear.price)} />
          <Kpi label="计入" value={WEIGHT_CLASS_LABELS[gear.weight_class]} />
        </div>
      )}

      {model3d ? (
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-ink-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                style={{ backgroundColor: model3d.color }}
                aria-hidden
              />
              <span className="font-medium text-ink">{model3d.label}</span>
              <span className="text-ink-3">· 程序化低模示意</span>
            </div>
            <div
              className="inline-flex rounded-md border border-line bg-canvas p-0.5 text-xs"
              role="group"
              aria-label="预览模式切换"
            >
              <button
                type="button"
                aria-pressed={viewMode === '2d'}
                onClick={() => setViewMode('2d')}
                className={`rounded px-2.5 py-1 font-medium transition-colors ${
                  viewMode === '2d' ? 'bg-surface text-forest shadow-card' : 'text-ink-3 hover:text-ink'
                }`}
              >
                2D
              </button>
              <button
                type="button"
                aria-pressed={viewMode === '3d'}
                onClick={() => setViewMode('3d')}
                className={`rounded px-2.5 py-1 font-medium transition-colors ${
                  viewMode === '3d' ? 'bg-forest text-white shadow-card' : 'text-ink-3 hover:text-ink'
                }`}
              >
                3D 预览
              </button>
            </div>
          </div>

          {viewMode === '3d' ? (
            <Suspense
              fallback={
                <div className="flex h-[240px] items-center justify-center rounded-md border border-line bg-canvas text-xs text-ink-3 md:h-[320px]">
                  正在加载 3D 引擎…
                </div>
              }
            >
              <GearPreview3D
                variant={model3d.variant}
                color={model3d.color}
                label={model3d.label}
              />
            </Suspense>
          ) : null}
        </div>
      ) : null}

      {key ? <div className="gear-key-spec mb-4">{key}</div> : null}
      {gear.summary ? (
        <p className="mb-4 text-sm leading-relaxed text-ink-2">{gear.summary}</p>
      ) : null}

      {item ? (
        <div className="overflow-hidden rounded-md border border-line">
          <DetailPanel
            gear={gear}
            item={item}
            onSaveGear={updateGear}
            onSaveItem={updateItem}
            onDelete={() => {
              void deleteGear(gear.id).then(onRemoved)
            }}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {specEntries.length > 0 ? (
            <dl className="grid grid-cols-2 gap-2.5 rounded-md border border-line bg-canvas p-3.5 text-sm sm:grid-cols-3">
              {specEntries.map((field) => (
                <div key={field.key}>
                  <dt className="text-[11px] text-ink-3">{field.label}</dt>
                  <dd className="mt-0.5 font-medium text-ink">
                    {gear.spec?.[field.key]}
                    {field.unit ? ` ${field.unit}` : ''}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-canvas px-4 py-3">
            <span className="text-xs text-ink-3">加入我的清单后，可以调整数量、状态或自定义参数。</span>
            {onAdd ? (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => void onAdd(gear.id)}
              >
                ＋ 加入我的清单
              </button>
            ) : null}
          </div>
        </div>
      )}
    </Modal>
  )
}

function Kpi({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded border border-line bg-canvas px-3 py-2.5">
      <span className="block text-[11px] text-ink-3">{label}</span>
      <strong
        className={`font-mono tabular-nums ${strong ? 'text-base text-forest' : 'text-sm text-ink'}`}
      >
        {value}
      </strong>
    </div>
  )
}
