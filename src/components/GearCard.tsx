import { formatPrice, formatWeight } from '../lib/format'
import { keySpec, scenarioTags } from '../lib/presentation'
import type { WeightRow } from '../lib/weights'
import { WEIGHT_CLASS_LABELS, getCategory } from '../data/categories'
import type { Gear } from '../data/types'
import { useCompare } from '../ui/CompareProvider'

type Props = {
  gear: Gear
  row?: WeightRow
  onOpen: () => void
  onAdd?: () => void
}

export default function GearCard({ gear, row, onOpen, onAdd }: Props) {
  const compare = useCompare()
  const category = getCategory(gear.category)
  const key = keySpec(gear)
  const tags = scenarioTags(gear)
  const comparing = compare.ids.includes(gear.id)
  const owned = row != null

  return (
    <article className="gear-card">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <span className="gear-brand">{gear.brand || '未填写品牌'}</span>
            <span className="tag-cat">{category.label}</span>
            {gear.source === 'custom' ? <span className="tag-custom">自定义</span> : null}
          </div>
          <h3 className="gear-name">
            <button type="button" className="text-left hover:text-forest" onClick={onOpen}>
              {gear.name}
            </button>
          </h3>
        </div>
        <button
          type="button"
          aria-pressed={comparing}
          onClick={() => compare.toggle(gear.id)}
          className={`shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs transition-colors ${
            comparing
              ? 'border-ember bg-ember text-white'
              : 'border-line-strong bg-surface text-ink-2 hover:border-forest hover:text-forest'
          }`}
        >
          {comparing ? '✓ 对比' : '对比'}
        </button>
      </div>

      <div className="gear-specs">
        <div className="flex flex-col">
          <span className="spec-label">参考价</span>
          <span className="spec-val">{formatPrice(gear.price)}</span>
        </div>
        <div className="flex flex-col">
          <span className="spec-label">单件重量</span>
          <span className="font-mono text-[17px] font-semibold leading-tight text-forest">
            {formatWeight(gear.weight_g)}
          </span>
        </div>
        <div className="flex flex-col">
          <span className="spec-label">计入</span>
          <span className="spec-val text-[13px]">{WEIGHT_CLASS_LABELS[gear.weight_class]}</span>
        </div>
      </div>

      {key ? <div className="gear-key-spec">{key}</div> : null}

      {gear.summary ? (
        <p className="flex-1 text-sm leading-[1.5] text-ink-2">{gear.summary}</p>
      ) : gear.note ? (
        <p className="flex-1 text-sm leading-[1.5] text-ink-2">{gear.note}</p>
      ) : (
        <p className="flex-1 text-sm leading-[1.5] text-ink-3">还没有写简介或备注。</p>
      )}

      {tags.length ? (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span key={tag} className="scenario-tag">
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      <div className="gear-footer">
        <button type="button" className="btn-ghost btn-sm px-1.5 text-[13px]" onClick={onOpen}>
          查看详情
        </button>
        {owned ? (
          <span className="flex items-center gap-1.5">
            {row.item.status === 'idle' ? (
              <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-ink-3">闲置</span>
            ) : row.item.status === 'sold' ? (
              <span className="rounded bg-muted/80 px-1.5 py-0.5 text-[11px] text-ink-3/80 line-through">
                已出售
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 rounded bg-[#e6f4ec] px-2 py-1 text-[11px] font-semibold text-ok">
              <span aria-hidden>✓</span> 已拥有
              {row.item.qty > 1 ? (
                <span className="font-mono text-ink-2">× {row.item.qty}</span>
              ) : null}
            </span>
          </span>
        ) : (
          <button type="button" className="btn-primary btn-sm" onClick={onAdd}>
            加入
          </button>
        )}
      </div>
    </article>
  )
}
