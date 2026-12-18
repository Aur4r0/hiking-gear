# hiking-gear

个人户外装备台账 + 走线打包清单。纯前端，数据存在浏览器 IndexedDB，没有后端、没有账号、不发网络请求。

当前版本只做「我的装备」这一条路径：录入、按品类统计、三类重量核算、JSON 备份。

## 本地运行

```sh
npm install
npm run dev          # http://localhost:5173
npm run build        # 类型检查 + 产物到 dist/
npm run preview      # 预览 dist/
```

## 功能

- **按品类分组的清单**：每组显示件数和小计重量，底部固定条同时给出穿戴 / 背负 / 基础 / 总重四个数字。
- **搜索联想**：输入名称或品牌，从种子库（34 件真实装备）里模糊匹配；选中即加入，重量、品牌、品类、规格一并带过来。已在清单里的装备会提示「已在你的装备里」，不会重复插入。
- **自定义装备**：搜不到时原地展开表单（名称、品牌、品类、克重、价格、重量分类、备注），保存后 `source` 为 `custom`。
- **行内编辑 / 删除 / 数量**：数量影响小计与总重；点一行展开详情面板（规格、备注、入手价、使用状态），不跳页。
- **三类重量**：`worn` 穿戴、`pack` 背负、`consumable` 消耗品。基础重量 = 穿戴 + 背负，总重 = 基础 + 消耗品。已出售（`sold`）的装备保留在列表里但不计入任何合计。
- **导出 / 导入 JSON**：首页底部「数据备份」区。导出带 `schema_version: 1`；导入按 id 合并，同 id 以文件为准，写入前会弹确认。

## 项目结构

```
src/
  data/
    types.ts            Gear / InventoryItem / ExportBundle 等类型
    categories.ts       品类中文名 + specSchema（加新品类只改这里）
    seed-gear.json      种子库，34 件装备
    repository.ts       数据层接口（页面只 import 这个）
    idb-repository.ts   IndexedDB 实现
  lib/
    weights.ts          三类重量 / 分组小计的唯一计算入口
    search.ts           种子库模糊联想
    format.ts           克→千克、价格、日期格式化
    id.ts               id 生成
  state/
    GearStore.tsx       React 状态层，只调用 Repository
  components/
    GearRow.tsx         列表行 + 数量控件
    DetailPanel.tsx     展开详情 + 行内编辑
    CustomGearForm.tsx  自定义装备表单
    SearchSuggestions.tsx 搜索候选
    WeightBar.tsx       底部总重条 + 品类标题
    DataSettings.tsx    导出 / 导入
  pages/
    GearPage.tsx        首页
  App.tsx               HashRouter 路由
  main.tsx              入口
```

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
