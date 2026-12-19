import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Model3DVariant } from '../data/types'
import { buildProceduralModel } from '../lib/proceduralModels'

type Props = {
  variant: Model3DVariant
  color: string
  label: string
}

/**
 * 原生 Three.js 程序化低模预览组件。
 * 通过 React.lazy 动态加载；卸载时完整 dispose 几何体、材质、控制器与 WebGLRenderer。
 */
export default function GearPreview3D({ variant, color, label }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const [webglError, setWebglError] = useState<string | null>(null)
  const [triCount, setTriCount] = useState<number | null>(null)

  useEffect(() => {
    const container = hostRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      setWebglError('当前浏览器环境不支持 WebGL 3D 渲染')
      return
    }

    setWebglError(null)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.touchAction = 'none'
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const width = Math.max(container.clientWidth, 1)
    const height = Math.max(container.clientHeight, 1)

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30)
    const built = buildProceduralModel(variant, color)
    scene.add(built.group)
    setTriCount(built.triangles)

    // 略带仰角的 3/4 视角，正侧面与轮廓层次最清楚
    const dist = built.cameraDistance
    camera.position.set(dist * 0.72, built.targetY + dist * 0.44, dist * 0.76)

    // 三点暖白柔光，契合「山径装备志」暖白纸张色系
    const hemi = new THREE.HemisphereLight('#fffdf8', '#c9c4b7', 1.2)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight('#fff8ec', 1.45)
    keyLight.position.set(3.2, 5.2, 3.8)
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight('#d8e5ee', 0.55)
    rimLight.position.set(-3.4, 2.4, -3.2)
    scene.add(rimLight)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, built.targetY, 0)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.enablePan = false
    controls.minDistance = 1.6
    controls.maxDistance = 5.6
    controls.maxPolarAngle = Math.PI * 0.49
    // autoRotateSpeed 约 4.5 ≈ 0.47 rad/s 缓慢自转，用户一拖动即停止
    controls.autoRotate = true
    controls.autoRotateSpeed = 4.5
    const stopAutoRotate = () => {
      controls.autoRotate = false
    }
    controls.addEventListener('start', stopAutoRotate)
    controls.update()

    const syncSize = () => {
      const w = Math.max(container.clientWidth, 1)
      const h = Math.max(container.clientHeight, 1)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h, false)
    }
    syncSize()

    const resizeObserver = new ResizeObserver(syncSize)
    resizeObserver.observe(container)

    let rafId = 0
    const tick = () => {
      rafId = window.requestAnimationFrame(tick)
      controls.update()
      renderer.render(scene, camera)
    }
    tick()

    return () => {
      window.cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      controls.removeEventListener('start', stopAutoRotate)
      controls.dispose()
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
          obj.geometry.dispose()
          if (Array.isArray(obj.material)) {
            obj.material.forEach((mat) => mat.dispose())
          } else {
            obj.material.dispose()
          }
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [variant, color])

  if (webglError) {
    return (
      <div className="flex h-[240px] items-center justify-center rounded-md border border-line bg-canvas text-xs text-ink-3 md:h-[320px]">
        {webglError}
      </div>
    )
  }

  return (
    <div
      className="relative h-[240px] w-full overflow-hidden rounded-md border border-line md:h-[320px]"
      style={{
        background: 'radial-gradient(circle at 50% 35%, #faf9f4 0%, #ebe8df 100%)',
      }}
    >
      <div
        ref={hostRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label={`3D 模型预览：${label}`}
      />
      <div className="pointer-events-none absolute bottom-2.5 left-3 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-3">
        <span className="inline-flex items-center gap-1 rounded bg-surface/85 px-2 py-0.5 font-medium text-ink-2 backdrop-blur-sm">
          <span
            className="h-2.5 w-2.5 rounded-full border border-black/15"
            style={{ backgroundColor: color }}
            aria-hidden
          />
          {label}
        </span>
        {triCount != null ? (
          <span className="rounded bg-surface/75 px-1.5 py-0.5 font-mono tabular-nums">
            {triCount} 面
          </span>
        ) : null}
      </div>
      <span className="pointer-events-none absolute bottom-2.5 right-3 rounded bg-surface/80 px-2 py-0.5 text-[11px] text-ink-3 backdrop-blur-sm">
        拖动旋转 · 滚轮缩放
      </span>
    </div>
  )
}
