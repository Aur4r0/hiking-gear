import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/** 切换视图时回到页面顶部，避免沿用上一个页面的滚动位置。 */
export default function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return null
}
