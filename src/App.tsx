import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { GearStoreProvider } from './state/GearStore'
import GearPage from './pages/GearPage'

export default function App() {
  return (
    <GearStoreProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<GearPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </GearStoreProvider>
  )
}
