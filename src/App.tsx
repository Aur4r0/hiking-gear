import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { GearStoreProvider } from './state/GearStore'
import { UiProvider } from './ui/UiProvider'
import { CompareProvider } from './ui/CompareProvider'
import ScrollToTop from './ui/ScrollToTop'
import TopBar from './components/TopBar'
import CatalogPage from './pages/CatalogPage'
import PackPage from './pages/PackPage'
import TrailsPage from './pages/TrailsPage'

export default function App() {
  return (
    <GearStoreProvider>
      <HashRouter>
        <UiProvider>
          <CompareProvider>
            <ScrollToTop />
            <div className="flex min-h-screen flex-col">
              <TopBar />
              <div className="flex-1">
                <Routes>
                  <Route path="/" element={<Navigate to="/catalog" replace />} />
                  <Route path="/catalog" element={<CatalogPage />} />
                  <Route path="/trails" element={<TrailsPage />} />
                  <Route path="/pack" element={<PackPage />} />
                  <Route path="*" element={<Navigate to="/catalog" replace />} />
                </Routes>
              </div>
              <footer className="border-t border-line bg-surface py-5">
                <div className="mx-auto max-w-page px-5 text-[12px] leading-relaxed text-ink-3">
                  <p className="mb-1">
                    <strong className="text-ink-2">我的装备 · 本地原型</strong> — 所有装备与清单只保存在
                    这台设备的浏览器 IndexedDB 中，没有后端、不发网络请求。
                  </p>
                  <p>免责提示：参考价与重量来自公开资料，选购请以品牌官方最新参数为准。</p>
                </div>
              </footer>
            </div>
          </CompareProvider>
        </UiProvider>
      </HashRouter>
    </GearStoreProvider>
  )
}
