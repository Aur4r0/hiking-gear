import { useState, type FormEvent } from 'react'
import {
  CATEGORIES,
  WEIGHT_CLASS_LABELS,
  WEIGHT_CLASS_OPTIONS,
  getCategory,
} from '../data/categories'
import type { WeightClass } from '../data/types'
import type { CustomGearInput } from '../state/GearStore'

type Props = {
  initialName: string
  onSave: (input: CustomGearInput) => Promise<void>
  onCancel: () => void
}

export default function CustomGearForm({ initialName, onSave, onCancel }: Props) {
  const [name, setName] = useState(initialName)
  const [brand, setBrand] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0].id)
  const [weightG, setWeightG] = useState('')
  const [price, setPrice] = useState('')
  const [weightClass, setWeightClass] = useState<WeightClass>('pack')
  const [note, setNote] = useState('')
  const [spec, setSpec] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const fields = getCategory(category).specSchema

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmedName = name.trim()
    const gram = Number(weightG)
    if (!trimmedName) return setError('名称必填')
    if (!weightG.trim()) return setError('重量必填，单位克')
    if (!Number.isFinite(gram) || gram <= 0) return setError('重量必须是大于 0 的数字（克）')

    const nextSpec: Record<string, string | number> = {}
    for (const field of fields) {
      const raw = (spec[field.key] ?? '').trim()
      if (!raw) continue
      nextSpec[field.key] =
        field.kind === 'number' && Number.isFinite(Number(raw)) ? Number(raw) : raw
    }

    setBusy(true)
    setError(null)
    try {
      await onSave({
        name: trimmedName,
        brand: brand.trim(),
        category,
        weight_g: Math.round(gram),
        price: price.trim() === '' ? undefined : Number(price),
        weight_class: weightClass,
        spec: nextSpec,
        note: note.trim() || undefined,
      })
      setName('')
      setBrand('')
      setWeightG('')
      setPrice('')
      setNote('')
      setSpec({})
      onCancel()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-moss-200 bg-moss-50/60 p-3"
      noValidate
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-stone-800">自定义装备</h2>
        <button type="button" className="btn-ghost h-7 px-2 text-xs" onClick={onCancel}>
          收起
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="col-span-2">
          <span className="label">名称 *</span>
          <input
            className="field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：露营椅"
            autoFocus={!initialName}
          />
        </label>
        <label>
          <span className="label">品牌</span>
          <input
            className="field"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="可不填"
          />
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
          <span className="label">重量（克） *</span>
          <input
            className="field tnum"
            type="number"
            inputMode="numeric"
            min={1}
            value={weightG}
            onChange={(e) => setWeightG(e.target.value)}
            placeholder="如 350"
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
            placeholder="可不填"
          />
        </label>
        <label className="col-span-2">
          <span className="label">重量分类 *</span>
          <div className="flex gap-1.5">
            {WEIGHT_CLASS_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setWeightClass(option)}
                className={`flex-1 rounded-md border px-2 py-1.5 text-xs font-medium ${
                  weightClass === option
                    ? 'border-moss-600 bg-moss-600 text-white'
                    : 'border-stone-300 bg-white text-stone-600 hover:border-stone-400'
                }`}
              >
                {WEIGHT_CLASS_LABELS[option]}
              </button>
            ))}
          </div>
        </label>
        {fields.map((field) => (
          <label key={field.key}>
            <span className="label">
              {field.label}
              {field.unit ? `（${field.unit}）` : ''}
            </span>
            <input
              className={`field ${field.kind === 'number' ? 'tnum' : ''}`}
              type={field.kind === 'number' ? 'number' : 'text'}
              value={spec[field.key] ?? ''}
              onChange={(e) => setSpec((previous) => ({ ...previous, [field.key]: e.target.value }))}
            />
          </label>
        ))}
        <label className="col-span-2">
          <span className="label">备注</span>
          <textarea
            className="field min-h-[48px] resize-y"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="尺码、购买渠道、使用感受…"
          />
        </label>
      </div>
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      <div className="mt-2 flex justify-end gap-1.5">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          取消
        </button>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? '保存中…' : '保存到我的装备'}
        </button>
      </div>
    </form>
  )
}
