import type { ReactNode } from 'react'
import Modal from './Modal'
import { categoryColor, keySpec, scenarioTags } from '../lib/presentation'
import { WEIGHT_CLASS_LABELS, getCategory } from '../data/categories'
import { formatPrice, formatWeight } from '../lib/format'
import type { Gear } from '../data/types'

type Props = {
  open: boolean
  gears: Gear[]
  onClose: () => void
}

/** 横向参数对比。只读现有字段，不引入任何新的装备数据。 */
export default function CompareModal({ open, gears, onClose }: Props) {
  if (!open) return null

  const minWeight = Math.min(...gears.map((gear) => gear.weight_g))
  const prices = gears.map((gear) => gear.price).filter((price): price is number => price != null)
  const minPrice = prices.length ? Math.min(...prices) : null

  return (
    <Modal open={open} onClose={onClose} title="装备横向对比" size="lg">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[13px]">
          <tbody>
            <Row label="品牌与型号">
              {gears.map((gear) => (
                <Cell key={gear.id}>
                  <strong className="block text-sm font-semibold text-ink">{gear.name}</strong>
                  <span className="text-xs text-ink-3">{gear.brand || '未填写品牌'}</span>
                </Cell>
              ))}
            </Row>
            <Row label="品类">
              {gears.map((gear) => (
                <Cell key={gear.id}>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="legend-dot"
                      style={{ background: categoryColor(gear.category) }}
                    />
                    {getCategory(gear.category).label}
                  </span>
                </Cell>
              ))}
            </Row>
            <Row label="参考价">
              {gears.map((gear) => (
                <Cell key={gear.id}>
                  <span
                    className={`font-mono tabular-nums ${
                      gear.price != null && gear.price === minPrice
                        ? 'font-bold text-ok'
                        : 'text-ink'
                    }`}
                  >
                    {formatPrice(gear.price)}
                    {gear.price != null && gear.price === minPrice ? ' (最低)' : ''}
                  </span>
                </Cell>
              ))}
            </Row>
            <Row label="单件重量">
              {gears.map((gear) => (
                <Cell key={gear.id}>
                  <span
                    className={`font-mono text-[15px] tabular-nums ${
                      gear.weight_g === minWeight ? 'font-bold text-ok' : 'font-semibold text-ink'
                    }`}
                  >
                    {formatWeight(gear.weight_g)}
                    {gear.weight_g === minWeight ? ' (最轻)' : ''}
                  </span>
                </Cell>
              ))}
            </Row>
            <Row label="重量分类">
              {gears.map((gear) => (
                <Cell key={gear.id}>{WEIGHT_CLASS_LABELS[gear.weight_class]}</Cell>
              ))}
            </Row>
            <Row label="核心规格">
              {gears.map((gear) => (
                <Cell key={gear.id}>{keySpec(gear) ?? '—'}</Cell>
              ))}
            </Row>
            <Row label="适用场景">
              {gears.map((gear) => (
                <Cell key={gear.id}>
                  <span className="flex flex-wrap gap-1">
                    {scenarioTags(gear).map((tag) => (
                      <span key={tag} className="scenario-tag">
                        {tag}
                      </span>
                    ))}
                  </span>
                </Cell>
              ))}
            </Row>
            <Row label="一句话说明">
              {gears.map((gear) => (
                <Cell key={gear.id}>
                  <span className="text-ink-2">{gear.summary || gear.note || '—'}</span>
                </Cell>
              ))}
            </Row>
          </tbody>
        </table>
      </div>
    </Modal>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <tr>
      <th className="w-[110px] border border-line bg-canvas px-3 py-2.5 text-left align-top font-semibold text-ink-2">
        {label}
      </th>
      {children}
    </tr>
  )
}

function Cell({ children }: { children: ReactNode }) {
  return <td className="border border-line px-3 py-2.5 align-top text-ink">{children}</td>
}
