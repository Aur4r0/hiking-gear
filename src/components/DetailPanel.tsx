import { useEffect, useState, type FormEvent } from 'react'
import { formatPrice, formatWeight } from '../lib/format'
import {
  CATEGORIES,
  GEAR_STATUS_LABELS,
  GEAR_STATUS_OPTIONS,
  WEIGHT_CLASS_LABELS,
  WEIGHT_CLASS_OPTIONS,
  getCategory,
} from '../data/categories'
import type { Gear, GearStatus, InventoryItem, WeightClass } from '../data/types'

type Props = {
  gear: Gear
  item: InventoryItem
  onSaveGear: (gear: Gear) => Promise<void>
  onSaveItem: (item: InventoryItem) => Promise<void>
  onDelete: () => void
}

/** 详情模态框里的规格面板 + 行内编辑。逻辑与 v1 一致，只换了皮肤。 */
export default function DetailPanel({ gear, item, onSaveGear, onSaveItem, onDelete }: Props) {
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const category = getCategory(gear.category)

  if (editing) {
    return (
      <GearEditForm
        gear={gear}
        item={item}
        onCancel={() => setEditing(false)}
        onSaveGear={async (next) => {
          await onSaveGear(next)
          setEditing(false)
        }}
        onSaveItem={onSaveItem}
      />
    )
  }

  return (
    <div className="bg-canvas px-4 py-3.5">
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
        {category.specSchema.map((field) => {
          const value = gear.spec?.[field.key]
          if (value == null || value === '') return null
          return (
            <div key={field.key}>
              <span className="block text-[11px] text-ink-3">{field.label}</span>
              <span className="tnum text-[13px] font-medium text-ink">
                {value}
                {field.unit && field.unit !== '—' ? (
                  <span className="ml-0.5 text-ink-3">{field.unit}</span>
                ) : null}
              </span>
            </div>
          )
        })}
        <div>
          <span className="block text-[11px] text-ink-3">标价</span>
          <span className="tnum text-[13px] font-medium text-ink">{formatPrice(gear.price)}</span>
        </div>
        <div>
          <span className="block text-[11px] text-ink-3">入手价</span>
          <span className="tnum text-[13px] font-medium text-ink">
            {formatPrice(item.acquired_price)}
          </span>
        </div>
        <div>
          <span className="block text-[11px] text-ink-3">单件重量</span>
          <span className="tnum text-[13px] font-medium text-ink">
            {formatWeight(gear.weight_g)} · {WEIGHT_CLASS_LABELS[gear.weight_class]}
          </span>
        </div>
        <div>
          <span className="block text-[11px] text-ink-3">使用状态</span>
          <span className="text-[13px] font-medium text-ink">{GEAR_STATUS_LABELS[item.status]}</span>
        </div>
        {gear.note ? (
          <div className="col-span-2 sm:col-span-3">
            <span className="block text-[11px] text-ink-3">备注</span>
            <span className="whitespace-pre-wrap text-[13px] text-ink-2">{gear.note}</span>
          </div>
        ) : null}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <button type="button" className="btn-outline btn-sm" onClick={() => setEditing(true)}>
          编辑规格
        </button>
        <label className="flex items-center gap-1.5 text-xs text-ink-3">
          状态
          <select
            className="status-select"
            value={item.status}
            onChange={(event) =>
              void onSaveItem({ ...item, status: event.target.value as GearStatus })
            }
          >
            {GEAR_STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {GEAR_STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </label>
        <span className="flex-1" />
        {confirmDelete ? (
          <span className="flex items-center gap-1.5">
            <span className="text-xs text-ink-2">确认从清单移除？</span>
            <button type="button" className="btn btn-sm bg-danger text-white hover:bg-[#9c2a21]" onClick={onDelete}>
              移除
            </button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>
              取消
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="btn-ghost btn-sm danger-text"
            onClick={() => setConfirmDelete(true)}
          >
            从清单移除
          </button>
        )}
      </div>
    </div>
  )
}

function GearEditForm({
  gear,
  item,
  onCancel,
  onSaveGear,
  onSaveItem,
}: {
  gear: Gear
  item: InventoryItem
  onCancel: () => void
  onSaveGear: (gear: Gear) => Promise<void>
  onSaveItem: (item: InventoryItem) => Promise<void>
}) {
  const [name, setName] = useState(gear.name)
  const [brand, setBrand] = useState(gear.brand)
  const [category, setCategory] = useState(gear.category)
  const [weightG, setWeightG] = useState(String(gear.weight_g))
  const [price, setPrice] = useState(gear.price != null ? String(gear.price) : '')
  const [acquiredPrice, setAcquiredPrice] = useState(
    item.acquired_price != null ? String(item.acquired_price) : '',
  )
  const [weightClass, setWeightClass] = useState<WeightClass>(gear.weight_class)
  const [note, setNote] = useState(gear.note ?? '')
  const [spec, setSpec] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(gear.spec ?? {}).map(([key, value]) => [key, String(value)])),
  )
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    // 切换品类时只保留新品类声明过的字段
    setSpec((previous) => {
      const next: Record<string, string> = {}
      for (const field of getCategory(category).specSchema) {
        next[field.key] = previous[field.key] ?? ''
      }
      return next
    })
  }, [category])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const gram = Number(weightG)
    if (!name.trim()) {
      setError('请填写名称')
      return
    }
    if (!Number.isFinite(gram) || gram <= 0) {
      setError('重量必须是大于 0 的克数')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const nextSpec: Record<string, string | number> = {}
      for (const field of getCategory(category).specSchema) {
        const raw = (spec[field.key] ?? '').trim()
        if (!raw) continue
        nextSpec[field.key] =
          field.kind === 'number' && Number.isFinite(Number(raw)) ? Number(raw) : raw
      }
      await onSaveGear({
        ...gear,
        name: name.trim(),
        brand: brand.trim(),
        category,
        weight_g: Math.round(gram),
        price: price.trim() === '' ? undefined : Number(price),
        weight_class: weightClass,
        spec: nextSpec,
        note: note.trim() || undefined,
      })
      await onSaveItem({
        ...item,
        acquired_price: acquiredPrice.trim() === '' ? undefined : Number(acquiredPrice),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-surface px-4 py-3.5" noValidate>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className="label">名称</span>
          <input className="field" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          <span className="label">品牌</span>
          <input
            className="field"
            value={brand}
            onChange={(event) => setBrand(event.target.value)}
          />
        </label>
        <label>
          <span className="label">品类</span>
          <select
            className="field"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {CATEGORIES.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">重量（克）</span>
          <input
            className="field tnum"
            type="number"
            inputMode="numeric"
            min={1}
            value={weightG}
            onChange={(event) => setWeightG(event.target.value)}
          />
        </label>
        <label>
          <span className="label">价格（元）</span>
          <input
            className="field tnum"
            type="number"
            inputMode="numeric"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </label>
        <label>
          <span className="label">重量分类</span>
          <select
            className="field"
            value={weightClass}
            onChange={(event) => setWeightClass(event.target.value as WeightClass)}
          >
            {WEIGHT_CLASS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {WEIGHT_CLASS_LABELS[option]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">入手价（元）</span>
          <input
            className="field tnum"
            type="number"
            inputMode="numeric"
            value={acquiredPrice}
            onChange={(event) => setAcquiredPrice(event.target.value)}
          />
        </label>
        {getCategory(category).specSchema.map((field) => (
          <label key={field.key}>
            <span className="label">
              {field.label}
              {field.unit ? `（${field.unit}）` : ''}
            </span>
            <input
              className={`field ${field.kind === 'number' ? 'tnum' : ''}`}
              type={field.kind === 'number' ? 'number' : 'text'}
              value={spec[field.key] ?? ''}
              onChange={(event) =>
                setSpec((previous) => ({ ...previous, [field.key]: event.target.value }))
              }
            />
          </label>
        ))}
        <label className="sm:col-span-2">
          <span className="label">备注</span>
          <textarea
            className="field min-h-[60px] resize-y"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
      </div>
      {error ? <p className="mt-2 text-xs text-danger">{error}</p> : null}
      <div className="mt-3 flex justify-end gap-2 border-t border-line pt-3">
        <button type="button" className="btn-ghost btn-sm" onClick={onCancel}>
          取消
        </button>
        <button type="submit" className="btn-primary btn-sm" disabled={busy}>
          {busy ? '保存中…' : '保存'}
        </button>
      </div>
    </form>
  )
}
