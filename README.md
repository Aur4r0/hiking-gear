# hiking-gear

个人户外装备台账 + 走线打包清单。纯前端，数据存在浏览器 IndexedDB，没有后端、没有账号、不发网络请求。

当前版本有三个视图：**装备库**（搜索种子库、卡片式装备台账）、**走线清单**（三条实测线路的推荐装备，可一键导入）和 **我的清单**（仪表盘 + 表格、三类重量核算）。视觉语言来自「山径装备志 TrailGear」原型的设计系统。

## 本地运行

```sh
npm install
npm run dev          # http://localhost:5173
npm run build        # 类型检查 + 产物到 dist/
npm run preview      # 预览 dist/
```

## 功能

- **装备库**：顶部搜索框从种子库（34 件真实装备）模糊联想，选中即加入清单；下方是我已有的装备，以卡片网格呈现（品牌 / 品类 / 参考价 / 单件重量 / 核心规格 / 简介 / 场景标签）。
- **我的清单**：三张仪表卡并排 —— 基础背负总重 + 定性评价（超轻 / 轻量 / 常规 / 重装）、装备总预算、各类别重量占比分段条与图例；下方表格可改状态、数量、查看详情、移除。
- **走线清单**：三条实测线路（武功山 / 虎跳峡 / 雨崩）的完整叙事卡 —— 地域、难度、里程、季节、天气警示胶囊、真实上山心得、推荐装备小卡与实战提示。推荐装备总重按「穿戴 + 背负」口径计算，消耗品单独标注；「一键导入我的清单」弹确认框列出会加入与会跳过的装备，写入后跳转清单页。
- **底部三类重量条**：穿戴 / 背负 / 消耗品 / 基础 / 总重五格，配彩色分段条。
- **搜索联想**：输入名称或品牌从种子库匹配，已在清单里的会提示「已在你的清单里」，不会重复插入。
- **自定义装备**：顶栏「+ 自定义装备」弹模态框（名称、品牌、品类、克重、价格、重量分类、备注），保存后 `source` 为 `custom`。
- **行内编辑 / 删除 / 数量**：点名称打开详情模态框，可看规格、改状态、编辑、从清单移除。
- **三类重量**：`worn` 穿戴、`pack` 背负、`consumable` 消耗品。基础重量 = 穿戴 + 背负，总重 = 基础 + 消耗品。已出售（`sold`）的装备保留在列表里但不计入任何合计。
- **导出 / 导入 JSON**：清单页底部「数据备份」区。导出带 `schema_version: 1`；导入按 id 合并，同 id 以文件为准，写入前会弹确认。

## 项目结构

```
src/
  data/
    types.ts            Gear / InventoryItem / ExportBundle 等类型
    categories.ts       品类中文名 + specSchema（加新品类只改这里）
    seed-gear.json      种子库，34 件装备
    trails.ts           走线清单的静态内容（线路文案 + gearIds），不进 IndexedDB
    repository.ts       数据层接口（页面只 import 这个）
    idb-repository.ts   IndexedDB 实现
  lib/
    weights.ts          三类重量 / 分组小计的唯一计算入口
    trail-loadout.ts    把线路 gearIds 解析成装备并复用 computeWeights 算总重
    search.ts           种子库模糊联想
    format.ts           克→千克、价格、日期格式化
    presentation.ts     品类配色 / 定性评价 / 核心规格与场景标签推导
    id.ts               id 生成
  state/
    GearStore.tsx       React 状态层，只调用 Repository
  ui/
    UiProvider.tsx      模态框与 toast 的全局状态
  components/
    TopBar.tsx          品牌区 + 导航 tab + 自定义装备按钮
    GearCard.tsx        装备库卡片
    Modal.tsx           模态框外壳
    GearDetailModal.tsx 装备详情模态框
    DetailPanel.tsx     详情规格面板 + 行内编辑
    CustomGearModal.tsx 自定义装备表单模态框
    SearchSuggestions.tsx 搜索候选
    WeightBar.tsx       分段重量条 / 底部三类重量条
    DataSettings.tsx    导出 / 导入
  pages/
    CatalogPage.tsx     装备库
    TrailsPage.tsx      走线清单
    PackPage.tsx        我的清单
  App.tsx               HashRouter 路由 + 顶栏 + 页脚
  main.tsx              入口
```

## 设计系统

视觉语言移植自「山径装备志 TrailGear」原型（原生 JS + 手写 CSS），在 `tailwind.config.js` 里落成语义 token，在 `src/index.css` 的 `@layer components` 里落成组件类：

| 类别 | Token |
| --- | --- |
| 背景 / 表面 | `canvas` `#f6f5f0`、`surface` `#ffffff`、`muted` `#efede6` |
| 边框 | `line` `#e2dfd5`、`line-strong` `#cfc9bc` |
| 文字 | `ink` `#1b2420`、`ink-2` `#53605a`、`ink-3` `#7b8781` |
| 主色 | `forest` `#1e3a2f` / `forest-hover` / `forest-soft` |
| 强调 | `ember` `#d95d39` / `ember-hover` / `ember-soft` |
| 状态 | `ok` `#2e7d52`、`warn` `#b86e00`、`danger` `#b83227` |
| 圆角 / 阴影 | 卡片 12px、小元素与按钮 8px；`shadow-card` / `shadow-lift` / `shadow-modal` |

数字（重量、价格）统一用 `font-mono tabular-nums`（`.tnum`），保证列对齐。总重定性阈值：`< 5kg` 超轻量化 UL、`< 8kg` 轻量化 LW、`< 12kg` 常规背负、`≥ 12kg` 重装。

## 数据层

页面组件只依赖 `src/data/repository.ts` 里的 `Repository` 接口：

```ts
listGear / getGear / saveGear / deleteGear
listInventory / saveInventoryItem / removeInventoryItem
exportAll / importAll
```

IndexedDB 实现是 `createIDBRepository()`。将来要换后端（HTTP、SQLite、同步服务）只换实现，组件不用动。

## 重量计算

唯一实现在 `src/lib/weights.ts`：

```ts
base  = worn + pack
total = base + consumable
```

每个 `WeightRow` 带 `subtotal = weight_g × qty` 和 `counted`（`status === 'sold'` 时为 false）。底部总重条和每个品类的小计都从 `computeWeights` / `groupRowsByCategory` 取数，不存在第二套算法。

显示统一用 `formatKg`（克 / 1000，保留两位小数）。

## 部署到 GitHub Pages

仓库已带 `.github/workflows/deploy.yml`，推 `main` 自动构建并发布。

**首次部署**需要在 GitHub 仓库里：Settings → Pages → Build and deployment → Source 选 **GitHub Actions**。

`vite.config.ts` 的 `base` 从环境变量 `VITE_BASE` 读取，默认 `/`。workflow 默认把 `base` 设为 `/<仓库名>/`，所以放在 `https://<user>.github.io/<repo>/` 不用改任何东西。

两种需要手动处理的情况：

| 场景 | 做法 |
| --- | --- |
| 绑了自定义域名（根路径访问） | 在仓库 Settings → Variables 里加 `PAGES_BASE_PATH` = `/` |
| 不用 Actions、本地手动构建子路径 | `VITE_BASE=/<repo>/ npm run build` |

路由用 `HashRouter`，地址形如 `https://<user>.github.io/<repo>/#/`，刷新不会 404，不需要 404.html 兜底。

## 说明

- 数据只存在当前浏览器。换设备或清缓存前请先导出 JSON —— 这是唯一的备份手段。
- 首版 `visibility` 一律为 `private`，字段先留着，还没有公开分享功能。
