import { useEffect, useState, type FormEvent } from 'react'
import Modal from './Modal'
import {
  CATEGORIES,
  WEIGHT_CLASS_LABELS,
  WEIGHT_CLASS_OPTIONS,
  getCategory,
} from '../data/categories'
import type { WeightClass } from '../data/types'
import type { CustomGearInput } from '../state/GearStore'

type Props = {
  open: boolean
  initialName: string
  onSave: (input: CustomGearInput) => Promise<void>
  onClose: () => void
}

/** 顶栏「+ 自定义装备」弹出的表单。字段与 v1 的自定义逻辑完全一致。 */
export default function CustomGearModal({ open, initialName, onSave, onClose }: Props) {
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

  // 每次打开时把预填名称和表单状态重置
  useEffect(() => {
    if (!open) return
    setName(initialName)
    setBrand('')
    setCategory(CATEGORIES[0].id)
    setWeightG('')
    setPrice('')
    setWeightClass('pack')
    setNote('')
    setSpec({})
    setError(null)
  }, [open, initialName])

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
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="添加我的自定义装备" size="md">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="label">装备名称 *</span>
            <input
              className="field"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="例如：黑钻 Spot 400 头灯"
              autoFocus
            />
          </label>
          <label>
            <span className="label">品牌</span>
            <input
              className="field"
              value={brand}
              onChange={(event) => setBrand(event.target.value)}
              placeholder="可不填"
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
            <span className="label">实称重量（克）*</span>
            <input
              className="field tnum"
              type="number"
              inputMode="numeric"
              min={1}
              value={weightG}
              onChange={(event) => setWeightG(event.target.value)}
              placeholder="如 350"
            />
          </label>
          <label>
            <span className="label">参考价格（元）</span>
            <input
              className="field tnum"
              type="number"
              inputMode="numeric"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="可不填"
            />
          </label>
        </div>

        <fieldset>
          <legend className="label">重量分类 *</legend>
          <div className="flex gap-1.5">
            {WEIGHT_CLASS_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setWeightClass(option)}
                className={`flex-1 rounded border px-2 py-2 text-[13px] font-medium transition-colors ${
                  weightClass === option
                    ? 'border-forest bg-forest text-white'
                    : 'border-line-strong bg-surface text-ink-2 hover:border-forest hover:text-forest'
                }`}
              >
                {WEIGHT_CLASS_LABELS[option]}
              </button>
            ))}
          </div>
        </fieldset>

        {fields.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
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
                  onChange={(event) =>
                    setSpec((previous) => ({ ...previous, [field.key]: event.target.value }))
                  }
                />
              </label>
            ))}
          </div>
        ) : null}

        <label>
          <span className="label">使用体验 / 备注</span>
          <textarea
            className="field min-h-[72px] resize-y"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="尺码、购买渠道、打算带去哪条线…"
          />
        </label>

        {error ? <p className="text-xs text-danger">{error}</p> : null}

        <div className="flex justify-end gap-2 border-t border-line pt-3.5">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? '保存中…' : '保存到我的清单'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
