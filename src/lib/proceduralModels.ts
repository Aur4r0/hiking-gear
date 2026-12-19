import * as THREE from 'three'
import type { Model3DVariant } from '../data/types'
import { isLightHex } from './brandColor'

type Palette = {
  main: THREE.MeshStandardMaterial
  accent: THREE.MeshStandardMaterial
  strap: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  floor: THREE.MeshStandardMaterial
  edge: THREE.LineBasicMaterial
  shadow: THREE.MeshBasicMaterial
}

function makePalette(primaryHex: string): Palette {
  const light = isLightHex(primaryHex)
  const accentColor = light
    ? new THREE.Color('#3b4440')
    : new THREE.Color(primaryHex).multiplyScalar(0.68)

  return {
    main: new THREE.MeshStandardMaterial({
      color: primaryHex,
      roughness: 0.78,
      metalness: 0.04,
      flatShading: true,
    }),
    accent: new THREE.MeshStandardMaterial({
      color: accentColor,
      roughness: 0.84,
      metalness: 0.04,
      flatShading: true,
    }),
    strap: new THREE.MeshStandardMaterial({
      color: '#2a312e',
      roughness: 0.88,
      metalness: 0.05,
      flatShading: true,
    }),
    metal: new THREE.MeshStandardMaterial({
      color: '#a3ada8',
      roughness: 0.36,
      metalness: 0.65,
      flatShading: true,
    }),
    floor: new THREE.MeshStandardMaterial({
      color: '#343c39',
      roughness: 0.9,
      metalness: 0.03,
      flatShading: true,
    }),
    edge: new THREE.LineBasicMaterial({
      color: '#242c28',
      transparent: true,
      opacity: light ? 0.36 : 0.14,
    }),
    shadow: new THREE.MeshBasicMaterial({
      color: '#d8d5ca',
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
  }
}

type AddMeshOpts = {
  pos?: [number, number, number]
  rot?: [number, number, number]
  scale?: [number, number, number]
  edgeMat?: THREE.LineBasicMaterial
  edgeAngle?: number
}

function addMesh(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  opts: AddMeshOpts = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material)
  if (opts.pos) mesh.position.set(...opts.pos)
  if (opts.rot) mesh.rotation.set(...opts.rot)
  if (opts.scale) mesh.scale.set(...opts.scale)
  if (opts.edgeMat) {
    const edges = new THREE.EdgesGeometry(geometry, opts.edgeAngle ?? 24)
    const lines = new THREE.LineSegments(edges, opts.edgeMat)
    mesh.add(lines)
  }
  parent.add(mesh)
  return mesh
}

function addGroundDisc(group: THREE.Group, radiusX: number, radiusZ: number, mat: THREE.Material) {
  const disc = new THREE.CircleGeometry(1, 20)
  addMesh(group, disc, mat, {
    pos: [0, 0.002, 0],
    rot: [-Math.PI / 2, 0, 0],
    scale: [radiusX, radiusZ, 1],
  })
}

/** 构造背包主仓的圆角前视图轮廓并拉伸，比纯方盒更有背包辨识度。 */
function createPackBodyGeometry(
  width: number,
  height: number,
  depth: number,
  topTaper: number,
  bevel: number,
): THREE.ExtrudeGeometry {
  const hw = width / 2
  const tw = hw * topTaper
  const rBot = Math.min(0.11, hw * 0.35)
  const rTop = Math.min(0.14, tw * 0.5)

  const shape = new THREE.Shape()
  shape.moveTo(-hw + rBot, 0)
  shape.lineTo(hw - rBot, 0)
  shape.quadraticCurveTo(hw, 0, hw, rBot)
  shape.lineTo(tw, height - rTop)
  shape.quadraticCurveTo(tw, height, tw - rTop, height)
  shape.lineTo(-tw + rTop, height)
  shape.quadraticCurveTo(-tw, height, -tw, height - rTop)
  shape.lineTo(-hw, rBot)
  shape.quadraticCurveTo(-hw, 0, -hw + rBot, 0)

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 3,
  })
  // 沿 Z 居中，底部落在 y = 0
  geo.translate(0, bevel, -depth / 2)
  return geo
}

function addShoulderStraps(
  group: THREE.Group,
  palette: Palette,
  opts: {
    spreadX: number
    topY: number
    midY: number
    botY: number
    backZ: number
    radius: number
    loadLifters?: boolean
  },
) {
  const { spreadX, topY, midY, botY, backZ, radius, loadLifters } = opts

  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * spreadX * 0.68, topY, backZ + 0.01),
      new THREE.Vector3(side * spreadX * 1.04, topY - 0.03, backZ - 0.13),
      new THREE.Vector3(side * spreadX * 1.12, midY, backZ - 0.17),
      new THREE.Vector3(side * spreadX * 1.05, botY + 0.08, backZ - 0.08),
      new THREE.Vector3(side * spreadX * 0.92, botY, backZ + 0.03),
    ])
    const tube = new THREE.TubeGeometry(curve, 10, radius, 5, false)
    addMesh(group, tube, palette.strap)

    if (loadLifters) {
      const lifterCurve = new THREE.LineCurve3(
        new THREE.Vector3(side * spreadX * 0.85, topY + 0.14, backZ + 0.02),
        new THREE.Vector3(side * spreadX * 1.04, topY - 0.03, backZ - 0.12),
      )
      const lifter = new THREE.TubeGeometry(lifterCurve, 2, 0.012, 4, false)
      addMesh(group, lifter, palette.strap)
    }
  }

  // 胸带横扣
  const sternumY = midY + (topY - midY) * 0.34
  addMesh(group, new THREE.BoxGeometry(spreadX * 2.1, 0.032, 0.02), palette.strap, {
    pos: [0, sternumY, backZ - 0.155],
  })
  addMesh(group, new THREE.BoxGeometry(0.055, 0.044, 0.028), palette.metal, {
    pos: [0, sternumY, backZ - 0.16],
  })
}

function addHipbelt(
  group: THREE.Group,
  palette: Palette,
  opts: {
    width: number
    y: number
    backZ: number
    bandHeight: number
    withPockets?: boolean
  },
) {
  const { width, y, backZ, bandHeight, withPockets } = opts
  const halfW = width / 2

  for (const side of [-1, 1]) {
    // 环绕腰部两侧的腰带翼片
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * halfW * 0.55, y, backZ + 0.02),
      new THREE.Vector3(side * (halfW + 0.05), y, backZ - 0.08),
      new THREE.Vector3(side * (halfW * 0.82), y, backZ - 0.27),
      new THREE.Vector3(side * 0.06, y, backZ - 0.33),
    ])
    const beltGeo = new THREE.TubeGeometry(curve, 8, bandHeight * 0.48, 4, false)
    beltGeo.scale(1, 1.35, 1)
    addMesh(group, beltGeo, palette.strap)

    if (withPockets) {
      addMesh(group, new THREE.BoxGeometry(0.05, bandHeight * 1.05, 0.16), palette.accent, {
        pos: [side * (halfW + 0.03), y, backZ - 0.14],
        rot: [0, side * -0.22, 0],
        edgeMat: palette.edge,
      })
    }
  }

  // 腰带前扣
  addMesh(group, new THREE.BoxGeometry(0.09, bandHeight * 0.9, 0.035), palette.metal, {
    pos: [0, y, backZ - 0.33],
  })
}

function addSidePockets(
  group: THREE.Group,
  palette: Palette,
  opts: { bodyHalfW: number; height: number; y: number; depth: number },
) {
  for (const side of [-1, 1]) {
    const pocket = new THREE.CylinderGeometry(0.11, 0.1, opts.height, 6)
    addMesh(group, pocket, palette.accent, {
      pos: [side * (opts.bodyHalfW + 0.02), opts.y, 0.01],
      scale: [0.46, 1, opts.depth / 0.22],
      edgeMat: palette.edge,
    })
  }
}

function buildBackpackDaypack(palette: Palette): THREE.Group {
  const group = new THREE.Group()
  // 日包：紧凑、矮胖、单主仓、细肩带
  const body = createPackBodyGeometry(0.56, 0.88, 0.24, 0.76, 0.055)
  addMesh(group, body, palette.main, { edgeMat: palette.edge })

  // 底部加固耐磨片
  addMesh(group, new THREE.BoxGeometry(0.58, 0.11, 0.34), palette.accent, {
    pos: [0, 0.06, 0],
    edgeMat: palette.edge,
  })

  // 前置拉链小袋 + 暗色拉链条
  addMesh(group, new THREE.BoxGeometry(0.42, 0.42, 0.08), palette.accent, {
    pos: [0, 0.34, 0.18],
    edgeMat: palette.edge,
  })
  addMesh(group, new THREE.BoxGeometry(0.36, 0.022, 0.02), palette.strap, {
    pos: [0, 0.56, 0.22],
  })

  // 顶部提手环
  addMesh(group, new THREE.TorusGeometry(0.075, 0.016, 4, 8, Math.PI), palette.strap, {
    pos: [0, 0.98, -0.02],
  })

  // 背板透气垫
  addMesh(group, new THREE.BoxGeometry(0.44, 0.72, 0.035), palette.floor, {
    pos: [0, 0.47, -0.175],
  })

  addShoulderStraps(group, palette, {
    spreadX: 0.17,
    topY: 0.82,
    midY: 0.48,
    botY: 0.14,
    backZ: -0.18,
    radius: 0.028,
  })

  addGroundDisc(group, 0.58, 0.48, palette.shadow)
  return group
}

function buildBackpackMulti(palette: Palette): THREE.Group {
  const group = new THREE.Group()
  // 轻量多日包：瘦高、顶部收口/卷口、侧袋、细肩带 + 轻量腰带
  const body = createPackBodyGeometry(0.58, 1.14, 0.28, 0.82, 0.055)
  addMesh(group, body, palette.main, { edgeMat: palette.edge })

  // 底部加固
  addMesh(group, new THREE.BoxGeometry(0.6, 0.13, 0.38), palette.accent, {
    pos: [0, 0.07, 0],
    edgeMat: palette.edge,
  })

  // 顶部卷口收口领 + 压紧带
  addMesh(group, new THREE.CylinderGeometry(0.065, 0.065, 0.56, 6), palette.accent, {
    pos: [0, 1.29, 0],
    rot: [0, 0, Math.PI / 2],
    edgeMat: palette.edge,
  })
  addMesh(group, new THREE.BoxGeometry(0.04, 0.28, 0.36), palette.strap, {
    pos: [0, 1.22, 0.02],
  })
  addMesh(group, new THREE.BoxGeometry(0.06, 0.045, 0.03), palette.metal, {
    pos: [0, 1.07, 0.21],
  })

  // 前置弹力袋鼠袋
  addMesh(group, new THREE.BoxGeometry(0.46, 0.62, 0.065), palette.accent, {
    pos: [0, 0.5, 0.205],
    edgeMat: palette.edge,
  })

  // 两侧水壶袋 + 压缩带
  addSidePockets(group, palette, { bodyHalfW: 0.33, height: 0.34, y: 0.28, depth: 0.22 })
  for (const y of [0.58, 0.88]) {
    addMesh(group, new THREE.BoxGeometry(0.68, 0.024, 0.022), palette.strap, {
      pos: [0, y, 0.14],
    })
  }

  // 背板
  addMesh(group, new THREE.BoxGeometry(0.46, 0.96, 0.04), palette.floor, {
    pos: [0, 0.6, -0.195],
  })

  addShoulderStraps(group, palette, {
    spreadX: 0.18,
    topY: 1.04,
    midY: 0.64,
    botY: 0.22,
    backZ: -0.2,
    radius: 0.033,
  })

  addHipbelt(group, palette, {
    width: 0.56,
    y: 0.19,
    backZ: -0.2,
    bandHeight: 0.055,
  })

  addGroundDisc(group, 0.64, 0.54, palette.shadow)
  return group
}

function buildBackpackHeavy(palette: Palette): THREE.Group {
  const group = new THREE.Group()
  // 重装包：高大、浮动顶盖（lid）、侧袋、粗肩带 + 宽腰带 + 背面双铝条骨架
  const body = createPackBodyGeometry(0.66, 1.32, 0.34, 0.86, 0.06)
  addMesh(group, body, palette.main, { edgeMat: palette.edge })

  // 底部睡袋仓加厚层
  addMesh(group, new THREE.BoxGeometry(0.68, 0.22, 0.45), palette.accent, {
    pos: [0, 0.12, 0],
    edgeMat: palette.edge,
  })

  // 浮动顶盖（头包）+ 两条前扣织带
  const lid = createPackBodyGeometry(0.66, 0.18, 0.38, 0.9, 0.045)
  addMesh(group, lid, palette.accent, {
    pos: [0, 1.42, 0.02],
    edgeMat: palette.edge,
  })
  for (const side of [-1, 1]) {
    addMesh(group, new THREE.BoxGeometry(0.036, 0.44, 0.02), palette.strap, {
      pos: [side * 0.17, 1.32, 0.245],
    })
    addMesh(group, new THREE.BoxGeometry(0.052, 0.042, 0.028), palette.metal, {
      pos: [side * 0.17, 1.15, 0.25],
    })
  }

  // 前置大拉链仓
  addMesh(group, new THREE.BoxGeometry(0.52, 0.72, 0.08), palette.accent, {
    pos: [0, 0.64, 0.24],
    edgeMat: palette.edge,
  })

  // 两侧深侧袋 + 上下两条压缩带
  addSidePockets(group, palette, { bodyHalfW: 0.38, height: 0.42, y: 0.34, depth: 0.26 })
  for (const y of [0.66, 1.02]) {
    addMesh(group, new THREE.BoxGeometry(0.8, 0.028, 0.024), palette.strap, {
      pos: [0, y, 0.18],
    })
  }

  // 背面透气网架 + 双侧竖直铝条骨架 + 顶部横撑
  addMesh(group, new THREE.BoxGeometry(0.52, 1.14, 0.04), palette.floor, {
    pos: [0, 0.72, -0.23],
  })
  for (const side of [-1, 1]) {
    addMesh(group, new THREE.CylinderGeometry(0.014, 0.014, 1.24, 6), palette.metal, {
      pos: [side * 0.21, 0.76, -0.255],
    })
  }
  addMesh(group, new THREE.CylinderGeometry(0.012, 0.012, 0.44, 6), palette.metal, {
    pos: [0, 1.32, -0.255],
    rot: [0, 0, Math.PI / 2],
  })

  addShoulderStraps(group, palette, {
    spreadX: 0.21,
    topY: 1.2,
    midY: 0.72,
    botY: 0.24,
    backZ: -0.245,
    radius: 0.042,
    loadLifters: true,
  })

  addHipbelt(group, palette, {
    width: 0.66,
    y: 0.22,
    backZ: -0.245,
    bandHeight: 0.08,
    withPockets: true,
  })

  addGroundDisc(group, 0.74, 0.62, palette.shadow)
  return group
}

function addArchPole(
  group: THREE.Group,
  p0: [number, number, number],
  peak: [number, number, number],
  p2: [number, number, number],
  radius: number,
  mat: THREE.Material,
) {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(...p0),
    new THREE.Vector3(...peak),
    new THREE.Vector3(...p2),
  )
  const geo = new THREE.TubeGeometry(curve, 14, radius, 5, false)
  addMesh(group, geo, mat)
}

function buildTent1P(palette: Palette): THREE.Group {
  const group = new THREE.Group()
  // 单人穹顶帐：紧凑底面 + 低多边形半球 + 双交叉外挂铝杆
  const floorW = 1.04
  const floorL = 1.76
  const height = 0.78

  addMesh(group, new THREE.BoxGeometry(floorW, 0.06, floorL), palette.floor, {
    pos: [0, 0.03, 0],
    edgeMat: palette.edge,
  })

  const dome = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)
  addMesh(group, dome, palette.main, {
    pos: [0, 0.05, 0],
    scale: [floorW * 0.55, height, floorL * 0.55],
    edgeMat: palette.edge,
    edgeAngle: 15,
  })

  // 侧面拉链门饰面
  const doorGeo = new THREE.ConeGeometry(0.32, 0.52, 3)
  addMesh(group, doorGeo, palette.accent, {
    pos: [floorW * 0.45, 0.28, 0.06],
    rot: [0, Math.PI / 2, 0.28],
    scale: [1, 1, 0.25],
    edgeMat: palette.edge,
  })

  // 双交叉铝杆（从对角底脚紧贴穹顶外缘跨过顶点）
  const hx = floorW * 0.52
  const hz = floorL * 0.52
  const ctrlY = height * 2.02
  addArchPole(group, [-hx, 0.04, -hz], [0, ctrlY, 0], [hx, 0.04, hz], 0.014, palette.metal)
  addArchPole(group, [hx, 0.04, -hz], [0, ctrlY, 0], [-hx, 0.04, hz], 0.014, palette.metal)

  // 四角地钉固定点
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addMesh(group, new THREE.CylinderGeometry(0.018, 0.008, 0.07, 4), palette.strap, {
        pos: [sx * (hx + 0.04), 0.035, sz * (hz + 0.04)],
      })
    }
  }

  addGroundDisc(group, 1.05, 1.25, palette.shadow)
  return group
}

/** 构造帐篷前厅（斜三棱柱/外延三角门厅），由 4 个低多边形三角面组成。 */
function createVestibuleGeometry(): THREE.BufferGeometry {
  const vertices = new Float32Array([
    // 0: 顶部接缝脊点（贴主帐上方）
    0.42, 0.88, 0.0,
    // 1: 外侧拉出地钉尖角
    1.46, 0.04, 0.0,
    // 2: 前侧底角
    0.72, 0.04, 0.72,
    // 3: 后侧底角
    0.72, 0.04, -0.72,
    // 4: 顶部前缘
    0.58, 0.62, 0.42,
    // 5: 顶部后缘
    0.58, 0.62, -0.42,
  ])
  const indices = [
    // 前半前厅斜面
    0, 4, 1,
    4, 2, 1,
    // 后半前厅斜面
    0, 1, 5,
    5, 1, 3,
    // 底部封口（防止旋转到底部穿帮）
    1, 2, 3,
  ]
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function buildTent2P(palette: Palette): THREE.Group {
  const group = new THREE.Group()
  // 双人穹顶帐：更大双人穹顶 + 交叉双杆 + 顶部横杆 + 侧挂斜三棱柱前厅
  const floorW = 1.54
  const floorL = 2.02
  const height = 1.04

  addMesh(group, new THREE.BoxGeometry(floorW, 0.07, floorL), palette.floor, {
    pos: [0, 0.035, 0],
    edgeMat: palette.edge,
  })

  const dome = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)
  addMesh(group, dome, palette.main, {
    pos: [0, 0.06, 0],
    scale: [floorW * 0.56, height, floorL * 0.56],
    edgeMat: palette.edge,
    edgeAngle: 15,
  })

  // 斜三棱柱前厅 + 门厅拉链中缝
  const vestibule = createVestibuleGeometry()
  addMesh(group, vestibule, palette.accent, {
    edgeMat: palette.edge,
    edgeAngle: 12,
  })
  const zipCurve = new THREE.LineCurve3(
    new THREE.Vector3(0.43, 0.88, 0.0),
    new THREE.Vector3(1.46, 0.05, 0.0),
  )
  addMesh(group, new THREE.TubeGeometry(zipCurve, 2, 0.011, 4, false), palette.strap)

  // 双交叉主杆 + 顶部横向短杆（紧贴穹顶外缘撑宽头部空间）
  const hx = floorW * 0.52
  const hz = floorL * 0.52
  const ctrlY = height * 2.04
  addArchPole(group, [-hx, 0.05, -hz], [0, ctrlY, 0], [hx, 0.05, hz], 0.016, palette.metal)
  addArchPole(group, [hx, 0.05, -hz], [0, ctrlY, 0], [-hx, 0.05, hz], 0.016, palette.metal)
  addArchPole(group, [-0.56, height * 0.82, 0], [0, height + 0.32, 0], [0.62, height * 0.82, 0], 0.013, palette.metal)

  // 四角 + 前厅尖角地钉
  const stakes: [number, number][] = [
    [-hx - 0.04, -hz - 0.04],
    [hx + 0.04, -hz - 0.04],
    [-hx - 0.04, hz + 0.04],
    [hx + 0.04, hz + 0.04],
    [1.52, 0],
  ]
  for (const [sx, sz] of stakes) {
    addMesh(group, new THREE.CylinderGeometry(0.02, 0.008, 0.08, 4), palette.strap, {
      pos: [sx, 0.04, sz],
    })
  }

  // 把含前厅的整体轻微左移居中，旋转时视觉重心更稳
  group.position.x = -0.18
  addGroundDisc(group, 1.55, 1.45, palette.shadow)
  return group
}

export type BuiltModel3D = {
  group: THREE.Group
  /** 建议相机观察目标点（Y 高度） */
  targetY: number
  /** 建议相机初始距离（同品类保持一致，让大小差异一眼可见） */
  cameraDistance: number
  triangles: number
}

export function countTriangles(root: THREE.Object3D): number {
  let total = 0
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const geo = obj.geometry
      if (geo.index) total += geo.index.count / 3
      else if (geo.attributes.position) total += geo.attributes.position.count / 3
    }
  })
  return Math.round(total)
}

export function buildProceduralModel(variant: Model3DVariant, colorHex: string): BuiltModel3D {
  const palette = makePalette(colorHex)
  let group: THREE.Group
  let targetY: number
  let cameraDistance: number

  switch (variant) {
    case 'backpack-daypack':
      group = buildBackpackDaypack(palette)
      // 背包品类共享一致的相机距离，使日包 / 多日 / 重装的高度与体量差异直观可见
      targetY = 0.72
      cameraDistance = 2.95
      break
    case 'backpack-multi':
      group = buildBackpackMulti(palette)
      targetY = 0.76
      cameraDistance = 2.95
      break
    case 'backpack-heavy':
      group = buildBackpackHeavy(palette)
      targetY = 0.84
      cameraDistance = 2.95
      break
    case 'tent-1p':
      group = buildTent1P(palette)
      // 帐篷品类共享一致的相机距离，使单人帐与双人带前厅帐的体量差异直观可见
      targetY = 0.42
      cameraDistance = 3.4
      break
    case 'tent-2p':
      group = buildTent2P(palette)
      targetY = 0.5
      cameraDistance = 3.4
      break
  }

  return {
    group,
    targetY,
    cameraDistance,
    triangles: countTriangles(group),
  }
}
