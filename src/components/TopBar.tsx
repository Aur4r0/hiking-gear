import { NavLink, Link } from 'react-router-dom'
import { TRAILS } from '../data/trails'
import { useGearStore } from '../state/GearStore'
import { useUi } from '../ui/UiProvider'

export default function TopBar() {
  const { rows, gear } = useGearStore()
  const { openCustom } = useUi()

  return (
    <header className="topbar">
      <div className="mx-auto flex min-h-16 max-w-page flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-2.5 md:flex-nowrap md:py-0">
        <Link to="/catalog" className="flex items-center gap-2.5 text-ink">
          <span className="brand-mark" aria-hidden>
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none">
              <path
                d="M3 19.5 9.2 7.2l3.4 6.3 2.2-3.6L21 19.5H3Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="flex flex-col leading-[1.15]">
            <strong className="text-base font-semibold tracking-[0.02em]">我的装备</strong>
            <small className="text-[10px] tracking-[0.08em] text-ink-3">
              TRAILGEAR · 装备库与清单
            </small>
          </span>
        </Link>

        <nav className="nav-tabs order-3 w-full justify-between md:order-none md:w-auto" aria-label="主导航">
          <NavLink
            to="/catalog"
            className={({ isActive }) => `nav-tab flex-1 justify-center md:flex-none ${isActive ? 'nav-tab-active' : ''}`}
          >
            装备库
            <span className="nav-badge">{gear.length}</span>
          </NavLink>
          <NavLink
            to="/trails"
            className={({ isActive }) => `nav-tab flex-1 justify-center md:flex-none ${isActive ? 'nav-tab-active' : ''}`}
          >
            走线清单
            <span className="nav-badge">{TRAILS.length}</span>
          </NavLink>
          <NavLink
            to="/pack"
            className={({ isActive }) => `nav-tab flex-1 justify-center md:flex-none ${isActive ? 'nav-tab-active' : ''}`}
          >
            我的清单
            <span className="nav-badge">{rows.length}</span>
          </NavLink>
        </nav>

        <button type="button" className="btn-outline btn-sm" onClick={() => openCustom()}>
          <span aria-hidden>＋</span> 自定义装备
        </button>
      </div>
    </header>
  )
}
