import Modal from './Modal'
import DetailPanel from './DetailPanel'
import { formatPrice, formatWeight } from '../lib/format'
import { keySpec } from '../lib/presentation'
import { WEIGHT_CLASS_LABELS, getCategory } from '../data/categories'
import type { Gear, InventoryItem } from '../data/types'
import { useGearStore } from '../state/GearStore'

type Props = {
  target: { gear: Gear; item: InventoryItem | null } | null
  onClose: () => void
  onRemoved: () => void
  onAdd?: (seedId: string) => Promise<void>
}

export default function GearDetailModal({ target, onClose, onRemoved, onAdd }: Props) {
  const { updateGear, updateItem, deleteGear } = useGearStore()

  if (!target) return null
  const { gear, item } = target
  const category = getCategory(gear.category)
  const key = keySpec(gear)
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
