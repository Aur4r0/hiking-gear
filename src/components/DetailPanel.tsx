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
    <div className="border-t border-stone-100 bg-stone-50 px-3 py-2.5">
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
        {gear.summary ? <div className="col-span-2 text-stone-600">{gear.summary}</div> : null}
        {category.specSchema.map((field) => {
          const value = gear.spec?.[field.key]
          if (value == null || value === '') return null
          return (
            <div key={field.key} className="flex gap-1.5">
              <span className="shrink-0 text-stone-400">{field.label}</span>
              <span className="text-stone-700">
                {value}
                {field.unit && field.unit !== '—' ? (
                  <span className="ml-0.5 text-stone-400">{field.unit}</span>
                ) : null}
              </span>
            </div>
          )
        })}
        <div className="flex gap-1.5">
          <span className="shrink-0 text-stone-400">标价</span>
          <span className="tnum text-stone-700">{formatPrice(gear.price)}</span>
        </div>
        <div className="flex gap-1.5">
          <span className="shrink-0 text-stone-400">入手价</span>
          <span className="tnum text-stone-700">{formatPrice(item.acquired_price)}</span>
        </div>
        <div className="flex gap-1.5">
          <span className="shrink-0 text-stone-400">单件重量</span>
          <span className="tnum text-stone-700">
            {formatWeight(gear.weight_g)} · {WEIGHT_CLASS_LABELS[gear.weight_class]}
          </span>
        </div>
        <div className="flex gap-1.5">
          <span className="shrink-0 text-stone-400">使用状态</span>
          <span className="text-stone-700">{GEAR_STATUS_LABELS[item.status]}</span>
        </div>
        {gear.note ? (
          <div className="col-span-2 flex gap-1.5">
            <span className="shrink-0 text-stone-400">备注</span>
            <span className="whitespace-pre-wrap text-stone-700">{gear.note}</span>
          </div>
        ) : null}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button type="button" className="btn-outline h-7 text-xs" onClick={() => setEditing(true)}>
          编辑
        </button>
        <label className="flex items-center gap-1 text-xs text-stone-500">
          状态
          <select
            className="rounded border border-stone-300 bg-white px-1 py-0.5 text-xs text-stone-700"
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
            <span className="text-xs text-stone-500">确认删除？</span>
            <button
              type="button"
              className="btn h-7 bg-red-600 text-xs text-white hover:bg-red-700"
              onClick={onDelete}
            >
              删除
            </button>
            <button
              type="button"
              className="btn-ghost h-7 text-xs"
              onClick={() => setConfirmDelete(false)}
            >
              取消
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="btn-ghost h-7 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
            onClick={() => setConfirmDelete(true)}
          >
            删除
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
        acquired_price:
          acquiredPrice.trim() === '' ? undefined : Number(acquiredPrice),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border-t border-stone-200 bg-white px-3 py-3" noValidate>
      <div className="grid grid-cols-2 gap-2">
        <label className="col-span-2">
          <span className="label">名称</span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          <span className="label">品牌</span>
          <input className="field" value={brand} onChange={(e) => setBrand(e.target.value)} />
        </label>
        <label>
          <span className="label">品类</span>
          <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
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
            onChange={(e) => setWeightG(e.target.value)}
          />
        </label>
        <label>
          <span className="label">价格（元）</span>
          <input
            className="field tnum"
            type="number"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </label>
        <label>
          <span className="label">重量分类</span>
          <select
            className="field"
            value={weightClass}
            onChange={(e) => setWeightClass(e.target.value as WeightClass)}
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
            onChange={(e) => setAcquiredPrice(e.target.value)}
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
              onChange={(e) =>
                setSpec((previous) => ({ ...previous, [field.key]: e.target.value }))
              }
            />
          </label>
        ))}
        <label className="col-span-2">
          <span className="label">备注</span>
          <textarea
            className="field min-h-[52px] resize-y"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      </div>
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      <div className="mt-2 flex justify-end gap-1.5">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          取消
        </button>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? '保存中…' : '保存'}
        </button>
      </div>
    </form>
  )
}
