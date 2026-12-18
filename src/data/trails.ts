/**
 * 走线清单的静态内容。
 *
 * 这些是「内容」而不是用户数据：三条线路的地域、难度、天气提示、真实上山心得
 * 与实战提示全部来自主人自己写的实测记录（参考原型 data.js 的 trails 数组），
 * 一字未改。只有 gearIds 换成了本仓库种子库里真实存在的装备 id。
 * 因此这里不走 IndexedDB、不进导出备份。
 */
export type Trail = {
  id: string
  title: string
  region: string
  difficulty: string
  distance: string
  season: string
  /** 天气 / 风险提示，界面上用醒目的警示胶囊呈现 */
  weatherAlert: string
  /** 真实上山心得，第一人称 */
  authorNote: string
  /** 指向 seed-gear.json 里的装备 id */
  gearIds: string[]
  tips: string[]
}

export const TRAILS: Trail[] = [
  {
    id: 'wugongshan',
    title: '武功山两日反穿（沈子村 — 金顶 — 龙山村）',
    region: '江西萍乡 · 华东高山草甸',
    difficulty: '进阶 · 累计爬升 1800m',
    distance: '约 24 km / 2 天',
    season: '4–6 月（绿草）/ 9–11 月（金草）',
    weatherAlert: '山脊无遮挡、阵风常达 7 级、午后极易突发雷阵雨',
    authorNote:
      '走过两次武功山，最深的体会是：天气预报在山脊上基本失效。山下大太阳，上到绝望坡可能瞬间起雾下雨降温 10°C。核心原则是【可靠 3L 冲锋衣 + 抓绒行进 + 轻量羽绒营地保命 + 湿地止滑鞋】。',
    gearIds: [
      'montbell-storm-cruiser-jacket',
      'patagonia-r1-air-full-zip',
      'montbell-ex-light-down-jacket',
      'gregory-zulu-55',
      'hoka-anacapa-2-mid-gtx',
      'black-diamond-distance-carbon-z',
      'black-diamond-spot-400',
    ],
    tips: [
      '不要穿棉质卫衣或牛仔裤，绝望坡出一身汗遇山脊大风极易失温。',
      '如果住金顶/吊马桩客栈不背帐篷，背包换成 33L 魔爪即可，总重立减 3kg。',
      '发云界到金顶段全线暴晒+大风，冲锋衣防风比防雨用得更频繁。',
    ],
  },
  {
    id: 'hutiaoxia',
    title: '虎跳峡高路两日轻装（纳西雅阁 — 28 道拐 — Halfway）',
    region: '云南香格里拉 · 峡谷经典线',
    difficulty: '入门友好 · 累计爬升 900m',
    distance: '约 26 km / 2 天',
    season: '10 月 – 次年 5 月（旱季视野绝佳）',
    weatherAlert: '紫外线极强、28 道拐暴晒干热、早晚峡谷风冷',
    authorNote:
      '非常适合作为人生第一条多日徒步线！沿途客栈成熟，完全不需要背帐篷和炉具。装备思路就是【做减法】：轻量化 30L 包 + 透气防风雨壳 + 抓绒，把负重压到 6kg 以内，才能在 Halfway 爽看玉龙雪山。',
    gearIds: [
      'tnf-summit-papsura-futurelight',
      'patagonia-r1-air-full-zip',
      'mountain-hardwear-ghost-whisperer-2',
      'osprey-talon-33',
      'hoka-anacapa-2-mid-gtx',
      'black-diamond-distance-carbon-z',
    ],
    tips: [
      '28 道拐非常晒且干燥，带足 1.5L 水+电解质粉，轻壳收包里防午后变天即可。',
      '大件行李可以直接寄存在茶马客栈或中虎跳，轻装上阵体验翻倍。',
      '预算有限的新手，把冲锋衣换成迪卡侬 MH500 或土拨鼠 PreCip 完全够用。',
    ],
  },
  {
    id: 'yubeng',
    title: '雨崩村四日深度徒步（冰湖 + 神瀑 + 尼农大峡谷）',
    region: '云南梅里雪山 · 藏区高海拔线',
    difficulty: '中高级 · 最高海拔 3900m',
    distance: '约 48 km / 4 天',
    season: '5–6 月 / 9–11 月（避开7-8月雨季塌方）',
    weatherAlert: '3800m+ 垭口风雪突袭、马道泥泞湿滑、昼夜温差超 15°C',
    authorNote:
      '雨崩不是休闲古镇，冰湖线单日往返 14km 且海拔爬升到 3900m，最后一段笑农垭口风雪说来就来。装备不能省在【冲锋衣耐磨防风】和【鞋子防水防滑】上——踩进 10 厘米马粪泥坑时，你会感谢 GTX 中帮鞋。',
    gearIds: [
      'kailas-mont-x',
      'patagonia-r1-air-full-zip',
      'montbell-ex-light-down-jacket',
      'osprey-talon-33',
      'hoka-anacapa-2-mid-gtx',
      'black-diamond-distance-carbon-z',
    ],
    tips: [
      '住上下雨崩村客栈，每天背 33L 轻装包出发即可，重装包留客栈。',
      '冰湖线笑农大本营风极大，羽绒服必须装包带走，停下来拍照立刻套上。',
      '尼农大峡谷出村段全程下坡且临崖，双杖稳住节奏能保住膝盖。',
    ],
  },
]
