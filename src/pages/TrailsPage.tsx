import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Modal from '../components/Modal'
import { getCategory } from '../data/categories'
import { TRAILS, type Trail } from '../data/trails'
import { formatKg, formatPrice, formatWeight } from '../lib/format'
import { resolveTrail, type TrailLoadout } from '../lib/trail-loadout'
import { SEED_GEAR, useGearStore } from '../state/GearStore'
import { useUi } from '../ui/UiProvider'

/** 种子库按 id 建索引；线路的 gearIds 只在这里解析一次。 */
const SEED_BY_ID = new Map(SEED_GEAR.map((gear) => [gear.id, gear]))

/** 「武功山两日反穿（…）」→「武功山两日反穿」，只用于按钮和 toast 文案。 */
function shortTitle(title: string): string {
  return title.split('（')[0]?.trim() || title
}

export default function TrailsPage() {
  const { gear, addManyFromSeed } = useGearStore()
  const { flash } = useUi()
  const navigate = useNavigate()

  const [pending, setPending] = useState<Trail | null>(null)
  const [busy, setBusy] = useState(false)

  const ownedIds = useMemo(() => new Set(gear.map((item) => item.id)), [gear])
  const loadouts = useMemo(
    () => new Map(TRAILS.map((trail) => [trail.id, resolveTrail(trail, SEED_BY_ID)])),
    [],
  )

  const pendingLoadout = pending ? loadouts.get(pending.id) : undefined
  const pendingRows = pendingLoadout
    ? pendingLoadout.gears.map((item) => ({ gear: item, owned: ownedIds.has(item.id) }))
    : []
  const pendingNew = pendingRows.filter((row) => !row.owned)

  async function confirmImport() {
    if (!pending || !pendingLoadout) return
    const ids = pendingNew.map((row) => row.gear.id)
    if (ids.length === 0) {
      setPending(null)
      return
    }
    setBusy(true)
    try {
      const result = await addManyFromSeed(ids)
      setBusy(false)
      setPending(null)
      flash(`已从「${shortTitle(pending.title)}」导入 ${result.added} 件装备`)
      navigate('/pack')
    } catch {
      setBusy(false)
      flash('导入失败，请稍后重试')
    }
  }

  return (
    <main className="mx-auto max-w-page px-5 pb-24 pt-7">
      <div className="section-head">
        <div>
          <h1 className="section-title">走线清单</h1>
          <p className="section-sub">
            先看线路的海拔、天气与补给条件，再决定带什么。每条都是实战跑过的配置，
            一键导入后可以在「我的清单」里按自己的情况微调。
          </p>
        </div>
        <span className="eyebrow">{TRAILS.length} 条线路 · 实测配置</span>
      </div>

      <div className="flex flex-col gap-4">
        {TRAILS.map((trail) => {
          const loadout = loadouts.get(trail.id)
          if (!loadout) return null
          return (
            <TrailCard
              key={trail.id}
              trail={trail}
              loadout={loadout}
              ownedIds={ownedIds}
              onImport={() => setPending(trail)}
            />
          )
        })}
      </div>

      <p className="mt-5 text-center text-[11px] leading-relaxed text-ink-3">
        线路与心得来自主人自己的实测记录；推荐装备与参考价取自装备库种子库，仅供打包参考。
      </p>

      <Modal
        open={pending !== null}
        onClose={() => {
          if (!busy) setPending(null)
        }}
        title={pending ? `导入「${shortTitle(pending.title)}」的推荐装备` : '导入推荐装备'}
      >
        {pending && pendingLoadout ? (
          <div>
            <p className="mb-3 text-sm text-ink-2">
              下面这些装备会以「1 件」加入我的清单。已经在清单里的会自动跳过，不会重复添加，
              也不会改动你原来的数量。
            </p>

            <ul className="mb-4 divide-y divide-line rounded-md border border-line">
              {pendingRows.map(({ gear: item, owned }) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-ink">{item.name}</div>
                    <div className="mt-0.5 text-[11px] text-ink-3">
                      {item.brand || '未填写品牌'} · {getCategory(item.category).label} ·{' '}
                      {formatWeight(item.weight_g)}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 ${
                      owned ? 'tag-owned' : 'tag-missing'
                    }`}
                  >
                    {owned ? '已在清单 · 跳过' : '将加入'}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mb-4 rounded bg-canvas px-3.5 py-2.5 text-[13px] text-ink-2">
              将加入 <strong className="text-ink">{pendingNew.length}</strong> 件
              {pendingRows.length - pendingNew.length > 0
                ? `，跳过 ${pendingRows.length - pendingNew.length} 件已拥有`
                : null}
              {' · '}
              合计增重{' '}
              <strong className="tnum text-ink">
                {formatKg(pendingNew.reduce((sum, row) => sum + row.gear.weight_g, 0))} kg
              </strong>
              {' · '}
              参考价{' '}
              <strong className="tnum text-ink">
                {formatPrice(pendingNew.reduce((sum, row) => sum + (row.gear.price ?? 0), 0))}
              </strong>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => setPending(null)}
                disabled={busy}
              >
                取消
              </button>
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => void confirmImport()}
                disabled={busy || pendingNew.length === 0}
              >
                {busy
                  ? '正在写入…'
                  : pendingNew.length === 0
                    ? '没有需要导入的装备'
                    : `确认导入 ${pendingNew.length} 件`}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </main>
  )
}

function TrailCard({
  trail,
  loadout,
  ownedIds,
  onImport,
}: {
  trail: Trail
  loadout: TrailLoadout
  ownedIds: Set<string>
  onImport: () => void
}) {
  const { weights } = loadout
  const ownedCount = loadout.gears.filter((item) => ownedIds.has(item.id)).length
  const allOwned = loadout.gears.length > 0 && ownedCount === loadout.gears.length

  return (
    <article className="trail-card">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="trail-region">{trail.region}</div>
          <h2 className="trail-title">{trail.title}</h2>
          <div className="trail-meta-row">
            <span className="meta-chip">{trail.difficulty}</span>
            <span className="meta-chip">{trail.distance}</span>
            <span className="meta-chip">推荐季节：{trail.season}</span>
          </div>
          <div className="mt-2">
            <span className="meta-chip meta-chip-warn">⚠ {trail.weatherAlert}</span>
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-1.5 md:w-[320px] md:items-end">
          <button
            type="button"
            className="btn-primary btn-sm w-full md:w-auto"
            onClick={onImport}
            disabled={allOwned}
          >
            {allOwned
              ? '这些装备都在你的清单里了'
              : `一键导入我的清单（${loadout.gears.length} 件）`}
          </button>
          <div className="text-left text-[12px] leading-relaxed text-ink-3 md:text-right">
            <div className="tnum">
              推荐装备总重{' '}
              <strong className="text-[13px] font-semibold text-ink">
                {formatKg(weights.base)} kg
              </strong>
              {' · '}约{' '}
              <strong className="text-[13px] font-semibold text-ink">
                {formatPrice(loadout.price)}
              </strong>
            </div>
            <div className="tnum">
              穿戴 {formatKg(weights.worn)} + 背负 {formatKg(weights.pack)} kg
              {' · '}消耗品 {formatKg(weights.consumable)} kg 另计
            </div>
            {!allOwned && ownedCount > 0 ? (
              <div>
                其中 {ownedCount} 件已在你的清单里，导入时自动跳过
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <blockquote className="trail-author-note">
        <strong className="font-semibold text-ink">真实上山心得：</strong>
        {trail.authorNote}
      </blockquote>

      <div className="trail-gear-grid">
        {loadout.gears.map((item) => {
          const owned = ownedIds.has(item.id)
          return (
            <div key={item.id} className="trail-gear-mini">
              <div className="min-w-0">
                <strong className="block text-[13px] font-semibold leading-snug text-ink">
                  {item.name}
                </strong>
                <small className="mt-0.5 block text-[11px] text-ink-3">
                  {item.brand || '未填写品牌'} · {getCategory(item.category).label}
                </small>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="trail-gear-weight">{formatWeight(item.weight_g)}</span>
                <span className={owned ? 'tag-owned' : 'tag-missing'}>
                  {owned ? '✓ 已拥有' : '待加入'}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <ul className="trail-tips">
        {trail.tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
    </article>
  )
}
