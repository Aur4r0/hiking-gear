/**
 * TrailGear v0.3 (Sprint 1–3) — Application Controller
 * Orchestrates standardized catalog, personal gear inventory (FR-03),
 * independent trip packing lists (FR-04), dynamic weight engine (FR-05),
 * 3D terrain/pack/membrane views, 30s shell finder, comparison, and export.
 */

(function () {
  "use strict";

  const V = window.TGValidation;
  const W = window.TGWeight;
  const S = window.TGStorage;
  const M = window.TGMigration;
  const PG = window.TGPersonalGear;
  const PL = window.TGPackingList;
  const REQ = window.TGRequirements;
  const CMP = window.TGCompare;
  const EXP = window.TGExport;
  const REC = window.TGRecommendation;
  const SH = window.TGSharedGear;
  const GPX = window.TGGpx;
  const DEC = window.TGDecision;
  const LC = window.TGLifecycle;

  const storage = S.createStorageAdapter();

  const CATEGORY_COLORS = {
    shell: "#1e3a2f",
    insulation: "#d95d39",
    pack: "#3b6e8c",
    footwear: "#8c6d46",
    sleep: "#6c5b7b",
    accessories: "#7b8781"
  };

  const CATEGORY_ICONS = {
    shell: "🧥",
    insulation: "🧣",
    pack: "🎒",
    footwear: "🥾",
    sleep: "⛺",
    accessories: "🔦"
  };

  const CARRY_TYPES = {
    base: "基础背负",
    worn: "穿戴在身",
    consumable: "消耗品"
  };

  const LODGING_LABELS = {
    camp: "自背露营",
    inn: "轻装客栈",
    dayhike: "一日轻徒"
  };

  const WEIGHT_SOURCE_LABELS = {
    override: { text: "手动覆盖", cls: "weight-src-override" },
    personal: { text: "个人实称", cls: "weight-src-personal" },
    catalog: { text: "公共参考", cls: "" },
    unknown: { text: "未知重量", cls: "weight-src-unknown" }
  };

  const SPEC_LABELS = {
    membraneTech: "面料技术",
    layers: "面料层数",
    denier: "面料旦数",
    waterproofMm: "防水指数 (mm)",
    breathabilityNote: "透气表现",
    pitZips: "腋下拉链",
    helmetCompatible: "兼容头盔",
    harnessPackCompatible: "兼容背包腰带",
    hoodAdjust: "帽兜调节",
    insulationType: "保暖材质",
    fillPower: "蓬松度 (FP)",
    faceDenier: "表布旦数",
    windproof: "防风性",
    activityType: "适用活动",
    capacityL: "容量 (L)",
    torsoRange: "背长范围",
    torsoAdjustable: "背长可调",
    recommendedLoadKg: "推荐负重",
    suspensionSystem: "背负系统",
    emptyWeightG: "空包参考重 (g)",
    cuffHeight: "鞋帮高度",
    waterproofTech: "防水技术",
    outsoleTech: "大底技术",
    weightBasisNote: "重量说明",
    referenceSize: "参考尺码",
    capacityPersons: "适用人数",
    pitchType: "搭建方式",
    minimumWeightG: "最小使用重 (g)",
    packedWeightG: "完整打包重 (g)",
    flyWaterproofMm: "外帐防水 (mm)",
    packedSizeCm: "收纳尺寸",
    fillWeightG: "充绒量 (g)",
    comfortTempC: "舒适温标 (°C)",
    limitTempC: "极限温标 (°C)",
    tempStandard: "温标标准",
    totalWeightG: "参考总重 (g)",
    packedVolume: "收纳体积",
    rValue: "R 值",
    thicknessCm: "厚度 (cm)",
    dimensionsCm: "展开尺寸",
    padType: "防潮垫类型",
    material: "主体材质",
    lockType: "锁紧结构",
    packedLengthCm: "收纳长度 (cm)",
    maxLumens: "最大流明",
    waterproofRating: "防护等级",
    batteryType: "供电方式",
    lightModes: "照明模式"
  };

  // ---------- Startup Migration & State ----------
  const catalogGears = window.OUTDOOR_DATA.gears || [];
  const migrationResult = M.runMigrationIfNeeded(storage, catalogGears);
  const loaded = storage.loadAllV03();

  if (!Array.isArray(loaded.packingLists) || loaded.packingLists.length === 0) {
    const fallbackTrip = PL.createTripPack({ name: "默认徒步行程" });
    loaded.packingLists = [fallbackTrip];
    loaded.activePackId = fallbackTrip.id;
  }

  const state = {
    activeView: "catalog",
    category: "all",
    scenarioId: "balanced",
    brandFilter: "all",
    ownedFilter: "all",
    search: "",
    priceRange: "all",
    sortBy: "rating-desc",
    compareIds: [],
    customTrails: loaded.customTrails,
    priceHistory: loaded.priceHistory,
    testLogs: loaded.testLogs,
    personalGear: Array.isArray(loaded.personalGear) ? loaded.personalGear : [],
    personalFilters: {
      search: "",
      category: "all",
      status: "all",
      sortBy: "recent"
    },
    personalSelectedIds: new Set(),
    packs: loaded.packingLists,
    activePackId: loaded.packingLists.some((p) => p.id === loaded.activePackId)
      ? loaded.activePackId
      : loaded.packingLists[0].id,
    settings: loaded.settings || {},
    trailVariants: { wugongshan: "camp" },
    activeTerrainTrailId: "wugongshan",
    activeTerrainWpIdx: 1,
    pack3dMode: "xray",
    pack3dZone: "all",
    finder: {
      budget: "1000-2000",
      scene: "ridge",
      priority: "lightweight"
    },
    shareTheme: "editorial",
    pendingMerge: null,
    pendingPicker: null
  };

  const compactPack = matchMedia("(max-width: 834px)");
  const viewKey = "trailgear:packing:" + location.pathname;
  let quickPackId = null;
  let editingRow = null;
  let terrainViewer = null;
  let pack3dViewer = null;
  let membrane3dViewer = null;

  function saveState(next = state) {
    const res = storage.saveAllV03(S.snapshot(next));
    if (!res.ok) showToast(`⚠ ${res.error}`);
    return res.ok;
  }

  function saveTrail(trail) {
    const customTrails = [trail, ...state.customTrails];
    if (!saveState({ ...state, customTrails })) return false;
    state.customTrails = customTrails;
    state.activeTerrainTrailId = trail.id;
    return true;
  }

  function getAllTrails() {
    return [...(state.customTrails || []), ...(window.OUTDOOR_DATA.trails || [])];
  }

  // ---------- Lookups & Formatting Helpers ----------
  function getCatalogMap() {
    return new Map(catalogGears.map((g) => [g.id, g]));
  }

  function getPersonalMap() {
    return new Map(state.personalGear.map((g) => [g.id, g]));
  }

  function findCatalogGearById(id) {
    return catalogGears.find((g) => g.id === id) || null;
  }

  function getActivePack() {
    let pack = state.packs.find((p) => p.id === state.activePackId);
    if (!pack && state.packs.length > 0) {
      pack = state.packs[0];
      state.activePackId = pack.id;
    }
    return pack;
  }

  function getCategoryLabel(catId) {
    const found = window.OUTDOOR_DATA.categories.find((c) => c.id === catId);
    return found ? found.label : "其他";
  }

  function formatWeight(grams, unknownText = "未知") {
    return W.formatWeightG(grams, unknownText);
  }

  function formatPrice(price, unknownText = "未知") {
    if (price === null || price === undefined || price === "") return unknownText;
    const n = Number(price);
    if (!Number.isFinite(n)) return unknownText;
    return `¥${Math.round(n).toLocaleString("zh-CN")}`;
  }

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function brandLogo(brandName, size = "sm") {
    return window.BrandLogos ? window.BrandLogos.renderBrandLogoHTML(brandName, size) : "";
  }

  function gearPhotoHTML(gear, variant = "card") {
    const catColor = CATEGORY_COLORS[gear?.category] || "#1e3a2f";
    const catIcon = CATEGORY_ICONS[gear?.category] || "⛰";
    const catLabel = escapeHTML(getCategoryLabel(gear?.category));
    const altText = escapeHTML(`${gear?.brand || ""} ${gear?.name || ""}`.trim());
    const hasImg = Boolean(gear?.image);
    const imgMarkup = hasImg
      ? `<img src="${escapeHTML(gear.image)}" alt="${altText}" loading="lazy" decoding="async" onerror="this.parentElement.classList.add('gear-photo-fallback');this.remove();" />`
      : "";
    const fbClass = hasImg ? "" : " gear-photo-fallback";
    const fallbackLabel =
      variant === "card" || variant === "detail"
        ? `<span class="gear-photo-fb-label">${catLabel}</span>`
        : "";
    return `
      <div class="gear-photo gear-photo-${variant}${fbClass}" style="--cat-tint:${catColor}">
        ${imgMarkup}
        <span class="gear-photo-fb" aria-hidden="true">
          <span class="gear-photo-fb-icon">${catIcon}</span>
          ${fallbackLabel}
        </span>
      </div>
    `;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 3200);
  }

  function isCatalogInActivePack(gearId) {
    const pack = getActivePack();
    return pack ? pack.items.some((item) => item.gearId === gearId && item.status !== "excluded") : false;
  }

  function getOwnedCountForCatalog(gearId) {
    return state.personalGear.filter((p) => p.gearId === gearId && p.status === "owned").length;
  }

  function computeActivePackMetrics(pack = getActivePack()) {
    return W.calculatePackWeights(pack, {
      personalById: getPersonalMap(),
      catalogById: getCatalogMap()
    });
  }

  // ---------- Navigation ----------
  function switchView(viewName, options = {}) {
    state.activeView = viewName;
    try {
      if (viewName === "mypack") sessionStorage.setItem(viewKey, "1");
      else sessionStorage.removeItem(viewKey);
    } catch { /* 禁用会话存储时仍可切换页面 */ }
    window.scrollTo({ top: 0, behavior: "instant" });
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${viewName}`);
    });
    const hero = document.getElementById("heroSection");
    hero.classList.toggle("hidden", viewName !== "catalog");

    if (viewName === "mygear") {
      renderPersonalGearView();
    }
    if (viewName === "decision") {
      renderDecisionView();
    }
    if (viewName === "mypack") {
      renderPack();
      requestAnimationFrame(() => ensurePack3DViewer());
    }
    if (viewName === "trails") {
      renderTrails();
      if (options.highlightTrailId) {
        state.activeTerrainTrailId = options.highlightTrailId;
      }
      requestAnimationFrame(() => {
        ensureTerrainViewer();
        if (options.highlightTrailId) {
          const card = document.getElementById(`trail-card-${options.highlightTrailId}`);
          if (card) {
            card.scrollIntoView({ behavior: "smooth", block: "start" });
            card.classList.add("trail-card-highlight");
            setTimeout(() => card.classList.remove("trail-card-highlight"), 1800);
          }
        }
      });
    }
    if (viewName === "catalog") {
      updateStaticCountsAndBadges();
      renderCatalog();
    }
  }

  function updateStaticCountsAndBadges() {
    document.getElementById("navCatalogCount").textContent = catalogGears.length + " 件";
    document.getElementById("navTrailsCount").textContent = getAllTrails().length + " 条";
    const ownedCount = state.personalGear.filter((g) => g.status === "owned").length;
    const navPersonal = document.getElementById("navPersonalCount");
    if (navPersonal) navPersonal.textContent = ownedCount + " 件";

    const pack = getActivePack();
    document.getElementById("navPackCount").textContent = PL.packingProgress(pack?.items).total + " 件";
    const resume = document.getElementById("resumePack");
    const next = PL.unfinishedPack(state.packs, state.activePackId);
    resume.classList.toggle("hidden", !next);
    if (next) resume.title = next.name;

    const shellCount = catalogGears.filter((g) => g.category === "shell").length;
    const heroShell = document.getElementById("heroShellCount");
    const heroTrail = document.getElementById("heroTrailCount");
    if (heroShell) heroShell.textContent = shellCount;
    if (heroTrail) heroTrail.textContent = getAllTrails().length;
  }

  // ---------- Catalog Rendering (FR-01 / FR-02 / FR-03 entry) ----------
  function populateBrandFilter() {
    const sel = document.getElementById("brandFilter");
    if (!sel) return;
    const brands = Array.from(new Set(catalogGears.map((g) => g.brand))).sort();
    sel.innerHTML = `<option value="all">全部品牌 (${brands.length})</option>` +
      brands.map((b) => `<option value="${escapeHTML(b)}">${escapeHTML(b)}</option>`).join("");
    sel.value = state.brandFilter;
  }

  function renderCategoryPills() {
    const wrap = document.getElementById("categoryPills");
    wrap.innerHTML = window.OUTDOOR_DATA.categories
      .map((cat) => {
        const count =
          cat.id === "all"
            ? catalogGears.length
            : catalogGears.filter((g) => g.category === cat.id).length;
        const active = state.category === cat.id ? "active" : "";
        return `<button class="pill ${active}" data-cat="${cat.id}">${escapeHTML(cat.label)} (${count})</button>`;
      })
      .join("");
  }

  function getFilteredGears(matches) {
    const kw = state.search.trim().toLowerCase();
    const list = catalogGears.filter((g) => {
      if (state.category !== "all" && g.category !== state.category) return false;
      if (state.brandFilter !== "all" && g.brand !== state.brandFilter) return false;

      const ownedN = getOwnedCountForCatalog(g.id);
      if (state.ownedFilter === "owned" && ownedN === 0) return false;
      if (state.ownedFilter === "not-owned" && ownedN > 0) return false;

      const price = DEC.priceOf(g);
      if (state.priceRange === "under1000" && !DEC.withinCap(g, 1000)) return false;
      if (state.priceRange === "1000-2000" && (price === null || price <= 1000 || price > 2000)) return false;
      if (state.priceRange === "2000-3500" && (price === null || price <= 2000 || price > 3500)) return false;
      if (state.priceRange === "over3500" && (price === null || price <= 3500)) return false;

      if (kw) {
        const trailNames = (g.trails || [])
          .map((tid) => {
            const t = window.OUTDOOR_DATA.trails.find((x) => x.id === tid);
            return t ? t.title : "";
          })
          .join(" ");
        const match = REC.catalogMatch(g, kw, getCategoryLabel(g.category) + " " + trailNames);
        if (!match) return false;
        matches.set(g.id, match);
      }
      return true;
    });

    list.sort((a, b) => {
      const wa = a.weight?.value ?? Number.POSITIVE_INFINITY;
      const wb = b.weight?.value ?? Number.POSITIVE_INFINITY;
      const pa = a.referencePrice ?? Number.POSITIVE_INFINITY;
      const pb = b.referencePrice ?? Number.POSITIVE_INFINITY;
      if (state.sortBy === "weight-asc") return wa - wb;
      if (state.sortBy === "price-asc") return pa - pb;
      if (state.sortBy === "price-desc") return (b.referencePrice ?? -1) - (a.referencePrice ?? -1);
      return (b.rating || 0) - (a.rating || 0);
    });
    return list;
  }

  function renderScenarioBar() {
    const wrap = document.getElementById("scenarioPills");
    const desc = document.getElementById("scenarioDesc");
    if (!wrap || !REC) return;
    const list = Object.values(REC.SCENARIOS);
    wrap.innerHTML = list
      .map(
        (sc) => `
        <button type="button" class="pill ${sc.id === state.scenarioId ? "active" : ""}" data-scenario-id="${sc.id}">
          ${escapeHTML(sc.label)}
        </button>`
      )
      .join("");
    const active = REC.SCENARIOS[state.scenarioId] || REC.SCENARIOS.balanced;
    if (desc) desc.textContent = active.desc;
  }

  function renderCatalog() {
    renderCategoryPills();
    renderScenarioBar();
    const matches = new Map();
    let list = getFilteredGears(matches);

    // Compute scenario match evaluations for every displayed item (FR-08)
    const evalMap = new Map();
    if (REC) {
      const ranked = REC.rankGearsByScenario(list, state.scenarioId);
      ranked.forEach((ev) => evalMap.set(ev.gear.id, ev));
      if (state.sortBy === "rating-desc") {
        list = ranked.map((ev) => ev.gear);
      }
    }

    // 同类命中保留用户选择的排序；仅编辑文案命中的结果排在规格和型号之后。
    const matchOrder = { material: 0, model: 1, context: 2, mention: 3 };
    if (matches.size) list.sort((a,b) => matchOrder[matches.get(a.id)] - matchOrder[matches.get(b.id)]);
    document.getElementById("resultsCount").textContent = `共找到 ${list.length} 件公共装备`;

    const grid = document.getElementById("gearGrid");
    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>没有找到符合条件的装备</h3>
          <p>试试清空搜索或切换筛选条件，或者点击右上角「录入我的装备」添加个人自定义装备。</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = list
      .map((g) => {
        const compared = state.compareIds.includes(g.id);
        const inPack = isCatalogInActivePack(g.id);
        const ownedN = getOwnedCountForCatalog(g.id);
        const trust = V.getTrustStatus(g);
        const basisLabel =
          g.weight?.basis && g.weight.basis !== "single"
            ? ` (${V.WEIGHT_BASIS_LABELS[g.weight.basis] || g.weight.basis})`
            : "";

        const ev = evalMap.get(g.id);
        const scoreMeta = ev
          ? ev.disqualifiedReason
            ? `<span class="card-score-warn" title="${escapeHTML(ev.disqualifiedReason)}">⚠ 未达安全门槛</span>`
            : ev.score !== null
            ? `<span class="card-score-pill num">${ev.score} 分</span>`
            : ""
          : "";

        return `
          <article class="gear-card">
            <div class="gear-card-media" data-action="detail" data-id="${g.id}" title="点击查看完整参数、来源与评分依据">
              ${gearPhotoHTML(g, "card")}
              <button class="compare-toggle card-compare-float ${compared ? "selected" : ""}" data-action="compare" data-id="${g.id}" onclick="event.stopPropagation()">
                ${compared ? "✓ 已选对比" : "+ 对比"}
              </button>
              ${ownedN > 0 ? `<span class="card-owned-float">已拥有${ownedN > 1 ? ` ×${ownedN}` : ""}</span>` : ""}
            </div>

            <div class="gear-card-body">
              <div class="gear-brand-row">
                ${brandLogo(g.brand, "xs")}
                <span class="gear-brand">${escapeHTML(g.brand)}</span>
                ${scoreMeta}
                ${trust.level === "unverified" ? `<span class="card-score-warn">待核实</span>` : ""}
              </div>

              <h3 class="gear-name" data-action="detail" data-id="${g.id}">${escapeHTML(g.name)}</h3>

              <div class="gear-meta-line num">
                <span>${formatWeight(g.weight?.value)}${escapeHTML(basisLabel)}</span>
                <span class="meta-dot">·</span>
                <span>${escapeHTML(g.membrane || getCategoryLabel(g.category))}</span>
              </div>

              ${matches.get(g.id) === "mention" ? '<small class="card-score-warn">仅文案提及 · 非规格命中</small>' : ""}
              ${matches.get(g.id) === "material" ? '<small class="tag-owned">材质规格匹配</small>' : ""}
              <p class="gear-summary">编辑意见 · ${escapeHTML(g.evaluation?.summary || g.summary || "")}</p>
            </div>

            <div class="gear-card-footer">
              <div class="gear-price-block">
                <strong class="gear-price-val num">${formatPrice(g.referencePrice)}</strong>
                <button class="card-detail-link" data-action="detail" data-id="${g.id}">参数与来源 ›</button>
              </div>
              <div class="gear-footer-actions">
                <button class="btn btn-ghost btn-xs" data-action="add-personal" data-id="${g.id}" title="录入到我的装备库">
                  ${ownedN > 0 ? "+ 再录" : "收入装备"}
                </button>
                <button class="btn btn-xs ${inPack ? "btn-in-pack" : "btn-primary"}" data-action="add-pack" data-id="${g.id}">
                  ${inPack ? "✓ 已在行程" : "+ 加入行程"}
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // ---------- Gear Detail Modal (FR-01 & FR-02 Sources / Credibility) ----------
  function formatSpecValue(val) {
    if (val === null || val === undefined || val === "") return "待核实";
    if (typeof val === "boolean") return val ? "支持" : "不支持";
    return String(val);
  }

  function evidenceBadge(gear) {
    if (!gear) return '<small class="trust-badge trust-editorial">个人录入</small>';
    const trust = V.getTrustStatus(gear);
    return `<small class="trust-badge ${trust.badgeClass}">${trust.level === "unverified" ? "待核实" : "部分已核实"}</small>`;
  }

  function openDetailModal(gearId) {
    const g = findCatalogGearById(gearId);
    if (!g) return;

    const inPack = isCatalogInActivePack(g.id);
    const ownedN = getOwnedCountForCatalog(g.id);
    const userLogs = state.testLogs[g.id] || [];
    const priceRecs = state.priceHistory[g.id] || [];
    const trust = V.getTrustStatus(g);
    const basisText = V.WEIGHT_BASIS_LABELS[g.weight?.basis] || "单件";
    const weightDetail = `${formatWeight(g.weight?.value)} · ${basisText}${g.weight?.size ? ` (${g.weight.size})` : ""}${g.weight?.includesPackaging ? " · 含包装" : ""}`;

    const matchingTrails = window.OUTDOOR_DATA.trails.filter((t) =>
      (g.trails || []).includes(t.id)
    );

    const specEntries = Object.entries(g.specs || {}).filter(([k]) => k !== "waterproofMinimum");
    const specsHTML = specEntries.length
      ? `
        <div class="detail-specs-grid">
          ${specEntries
            .map(
              ([k, val]) => `
            <div class="detail-spec-item">
              <span>${escapeHTML(SPEC_LABELS[k] || k)}</span>
              <strong>${k === "waterproofMm" && g.specs.waterproofMinimum ? "≥ " : ""}${escapeHTML(formatSpecValue(val))}</strong>
              <small class="field-origin">${trust.fields.includes(k) ? "型号资料" : "待核实"}</small>
            </div>`
            )
            .join("")}
        </div>`
      : "";

    const sourcesHTML = (g.sources || []).length
      ? `<ul class="source-list">
          ${g.sources
            .map((src) => {
              const direct = V.isModelSource(src);
              const editorial = src.type === "editorial";
              const related = src.scope === "related";
              const label = direct ? "同款资料" : related ? "同系列 · 非同款凭据" :
                editorial ? "编辑意见" : src.type === "official" ? "品牌入口 · 待核实" : "待核实";
              const name = src.type === "official" && !direct && !related ? g.brand + " 官网" : src.name;
              const link = src.url ? `<a href="${escapeHTML(src.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(name)} ↗</a>` : escapeHTML(name);
              const labels = { weight: "重量", evaluation: "编辑评价", referencePrice: "参考价", ...SPEC_LABELS };
              const fields = src.fields.map(field => labels[field] || field).join("、");
              const date = src.checkedAt ? (direct || related ? "查阅 " : "登记 ") + src.checkedAt : "日期未记录";
              return `<li><strong>${label}</strong> · ${link}
                <div>${escapeHTML(date)} · ${direct ? "引用" : editorial ? "整理" : "待核对"}：${escapeHTML(fields || "未注明字段")}</div>
                ${src.note ? `<div>${escapeHTML(src.note)}</div>` : ""}</li>`;
            })
            .join("")}
        </ul>`
      : `<p style="margin:0;color:var(--ink-muted);">暂无可核对的型号资料。</p>`;

    const body = document.getElementById("detailModalBody");
    body.innerHTML = `
      <div class="detail-top detail-hero">
        <div class="detail-hero-media">
          ${gearPhotoHTML(g, "detail")}
        </div>
        <div class="detail-hero-info">
          <div class="gear-brand-row">
            ${brandLogo(g.brand, "md")}
            <span class="gear-brand">${escapeHTML(g.brand)}</span>
            <span class="tag-cat">${escapeHTML(getCategoryLabel(g.category))}</span>
            <span class="trust-badge ${trust.badgeClass}">${escapeHTML(trust.label)}</span>
            ${ownedN > 0 ? `<span class="tag-owned">我已拥有 ×${ownedN}</span>` : ""}
          </div>
          <h2 id="detailTitle">${escapeHTML(g.name)}</h2>
          <p class="gear-summary">编辑意见 · ${escapeHTML(g.evaluation?.summary || g.summary)}</p>
        </div>
      </div>

      <div class="detail-kpis">
        <div class="kpi-box">
          <span>参考价 (${escapeHTML(g.currency || "CNY")})</span>
          <strong class="num">${formatPrice(g.referencePrice)}</strong>
        </div>
        <div class="kpi-box">
          <span>参考重量与基准</span>
          <strong class="num" style="font-size:13.5px;">${escapeHTML(weightDetail)}</strong>
        </div>
        <div class="kpi-box">
          <span>资料年份 / 型号核对</span>
          <strong class="num" style="font-size:13.5px;">${g.modelYear || "未注明"} / ${trust.level === "official" ? g.verifiedAt : "待核实"}</strong>
        </div>
        <div class="kpi-box">
          <span>默认携带属性</span>
          <strong>${escapeHTML(CARRY_TYPES[g.defaultCarry || "base"])}</strong>
        </div>
      </div>

      <section class="detail-sources-box" id="gearEvidence">
        <div class="detail-sources-head">
          <strong>参数来源与适用范围</strong>
          <span class="trust-badge ${trust.badgeClass}">${escapeHTML(trust.label)}</span>
        </div>
        ${sourcesHTML}
        <small>仅列出的同款引用字段有官方依据。编辑意见、参考价和个人记录不参与规格核验。</small>
      </section>
      ${specsHTML}

      ${(() => {
        if (!REC) return "";
        const ev = REC.scoreGearForScenario(g, state.scenarioId);
        const scLabel = REC.SCENARIOS[state.scenarioId]?.label || "综合推荐";
        const dimRows = Object.entries(ev.dimensions)
          .map(
            ([k, d]) =>
              `<div class="detail-spec-item"><span>${escapeHTML(REC.DIMENSION_LABELS[k] || k)}</span><strong>${d.score} 分 · ${escapeHTML(d.basis)}</strong></div>`
          )
          .join("");
        return `
          <div class="detail-sources-box">
            <div class="detail-sources-head">
              <strong>✦ 场景评分依据（当前：${escapeHTML(scLabel)}）</strong>
              <span class="trust-badge ${ev.disqualifiedReason ? "trust-unverified" : "trust-official"}">
                ${ev.disqualifiedReason ? "未通过安全门槛" : ev.score !== null ? `匹配 ${ev.score} 分 · 评分维度覆盖 ${ev.completenessPct}%` : "数据不足"}
              </span>
            </div>
            <small>评分使用库内参考值与编辑评价，维度覆盖率不代表参数已核实。</small>
            ${ev.disqualifiedReason ? `<div class="compare-warning">⚠ ${escapeHTML(ev.disqualifiedReason)}</div>` : ""}
            <div class="detail-specs-grid" style="margin:6px 0 0;">${dimRows}</div>
          </div>`;
      })()}

      ${(() => {
        if (!LC) return "";
        const ph = LC.analyzePriceHistory(priceRecs, g.referencePrice);
        const svg = LC.buildPriceSparklineSVG(priceRecs);
        const testSum = LC.summarizeTestLogs(userLogs);
        return `
          <div class="detail-sources-box">
            <div class="detail-sources-head">
              <strong>历史价格追踪与好价分析 (v0.6)</strong>
              <span class="num" style="font-size:12px;color:var(--ink-muted);">${ph.count ? `史低 ¥${ph.minPrice} · 均价 ¥${ph.avgPrice} · 最高 ¥${ph.maxPrice}` : "暂无记录"}</span>
            </div>
            <div style="font-size:12.5px;color:var(--primary);font-weight:600;">${escapeHTML(ph.verdict)}</div>
            ${svg}
            ${
              ph.sorted.length
                ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
                    ${ph.sorted
                      .slice(-6)
                      .map(
                        (r) =>
                          `<span class="meta-chip num">${escapeHTML(r.date)} · ${escapeHTML(r.channel)} · <strong>¥${r.price}</strong></span>`
                      )
                      .join("")}
                  </div>`
                : ""
            }
            <form id="addPriceRecordForm" class="inline-mini-form">
              <input type="date" name="date" value="${new Date().toISOString().slice(0, 10)}" required />
              <input type="text" name="channel" placeholder="渠道（如 618 / 日亚）" required />
              <input type="number" name="price" min="1" placeholder="价格 (¥)" required />
              <button type="submit" class="btn btn-outline btn-xs">+ 记一笔价格</button>
            </form>
          </div>

          <div class="detail-sources-box">
            <div class="detail-sources-head">
              <strong>我的实测与个人评分</strong>
              <span class="num" style="font-size:12px;color:var(--ok);font-weight:600;">
                ${testSum.count ? `已录入 ${testSum.count} 条 · 实测均分 ★ ${testSum.avgRating}` : "暂无个人记录"}
              </span>
            </div>
            ${userLogs
              .map(
                (lg) => `
              <div class="test-log-item">
                <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:4px;">
                  <strong>${escapeHTML(lg.trail)} · ${escapeHTML(lg.weather)} · ${escapeHTML(lg.duration || "时长未记录")}</strong>
                  <span class="num" style="color:var(--primary);font-weight:600;">★ ${lg.rating} · ${escapeHTML(lg.date)}</span>
                </div>
                <div>${escapeHTML(lg.experience)}</div>
                ${lg.issues ? `<div style="font-size:12px;color:var(--warn);margin-top:3px;">发现问题：${escapeHTML(lg.issues)}</div>` : ""}
              </div>`
              )
              .join("")}
            <form id="addTestLogForm" class="inline-mini-form">
              <input type="date" name="date" aria-label="体验日期" value="${new Date().toISOString().slice(0,10)}" required />
              <input type="text" name="duration" placeholder="使用时长（选填）" />
              <input type="text" name="trail" placeholder="线路（如 武功山）" required />
              <input type="text" name="weather" placeholder="天气（如 中雨大风）" required />
              <input type="number" name="rating" min="1" max="5" step="0.1" value="4.8" required />
              <input type="text" name="experience" placeholder="真实上山体感（必填）" required style="grid-column:1/-1;" />
              <button type="submit" class="btn btn-primary btn-xs">+ 保存个人记录</button>
            </form>
          </div>
        `;
      })()}

      ${
        g.category === "shell"
          ? `
        <div class="membrane-3d-box">
          <div class="membrane-3d-head">
            <div>
              <span class="studio-3d-kicker" style="margin-bottom:0;">WebGL 3D 面料剖面演示</span>
              <strong style="font-size:13.5px; margin-left:8px;">实时模拟雨水弹开与汗汽排出</strong>
            </div>
            <button type="button" class="btn btn-outline btn-xs" id="toggleMembraneExplodeBtn">收起压合</button>
          </div>
          <div class="viewport-3d-wrap viewport-membrane-wrap">
            <canvas id="membrane3dCanvas" class="viewport-3d-canvas viewport-membrane-canvas"></canvas>
          </div>
        </div>`
          : ""
      }

      ${
        g.evaluation?.pros?.length || g.evaluation?.cons?.length
          ? `
        <div class="pros-cons">
          <div class="pc-box pc-pros">
            <h4>✓ 编辑评价 · 主要优势</h4>
            <ul>${(g.evaluation.pros || []).map((p) => `<li>${escapeHTML(p)}</li>`).join("")}</ul>
          </div>
          <div class="pc-box pc-cons">
            <h4>! 编辑评价 · 需要注意的不足</h4>
            <ul>${(g.evaluation.cons || []).map((c) => `<li>${escapeHTML(c)}</li>`).join("")}</ul>
          </div>
        </div>`
          : ""
      }

      ${
        g.evaluation?.buyingAdvice
          ? `<div class="advice-box"><strong>编辑选购建议：</strong>${escapeHTML(g.evaluation.buyingAdvice)}</div>`
          : ""
      }

      ${
        matchingTrails.length
          ? `
        <div style="margin: 14px 0;">
          <div style="font-size: 12px; color: var(--ink-muted); margin-bottom: 6px;">关联经典线路（点击直达）：</div>
          <div class="gear-tags">
            ${matchingTrails
              .map(
                (t) =>
                  `<button class="pill" data-jump-trail="${t.id}">${escapeHTML(t.title.split("（")[0])}</button>`
              )
              .join("")}
          </div>
        </div>`
          : ""
      }

      <div class="detail-actions">
        <button class="btn btn-outline btn-sm" data-action="add-personal" data-id="${g.id}">
          ${ownedN > 0 ? `+ 再录入一件到我的装备 (已有 ${ownedN})` : "+ 加入我的装备库"}
        </button>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" data-action="compare" data-id="${g.id}">
            ${state.compareIds.includes(g.id) ? "✓ 已在对比栏" : "+ 加入横向对比"}
          </button>
          <button class="btn btn-sm ${inPack ? "btn-in-pack" : "btn-primary"}" data-action="add-pack" data-id="${g.id}">
            ${inPack ? "✓ 已加入当前行程" : "+ 加入当前行程"}
          </button>
        </div>
      </div>
    `;

    body.querySelectorAll("[data-jump-trail]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const trailId = btn.dataset.jumpTrail;
        closeModal("detailModal");
        switchView("trails", { highlightTrailId: trailId });
      });
    });

    // v0.6 Inline Price Record & Field Test Log handlers
    document.getElementById("addPriceRecordForm")?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (!LC) return;
      const fd = new FormData(ev.target);
      const res = LC.createPriceRecord({
        date: fd.get("date"),
        channel: fd.get("channel"),
        price: fd.get("price")
      });
      if (!res.ok) {
        showToast(`⚠ ${res.error}`);
        return;
      }
      const priceHistory = { ...state.priceHistory, [g.id]: [...(state.priceHistory[g.id] || []), res.record] };
      if (!saveState({ ...state, priceHistory })) return;
      state.priceHistory = priceHistory;
      showToast(`已记录历史价格 ¥${res.record.price}`);
      openDetailModal(g.id);
    });

    document.getElementById("addTestLogForm")?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (!LC) return;
      const fd = new FormData(ev.target);
      const res = LC.createFieldTestLog({
        date: fd.get("date"),
        duration: fd.get("duration") || "未记录",
        trail: fd.get("trail"),
        weather: fd.get("weather"),
        rating: fd.get("rating"),
        experience: fd.get("experience")
      });
      if (!res.ok) {
        showToast(`⚠ ${res.error}`);
        return;
      }
      const testLogs = { ...state.testLogs, [g.id]: [res.log, ...(state.testLogs[g.id] || [])] };
      if (!saveState({ ...state, testLogs })) return;
      state.testLogs = testLogs;
      showToast("已保存个人记录，公共规格核验状态不变");
      openDetailModal(g.id);
    });

    openModal("detailModal");
    document.querySelector("#detailModal .modal-card").scrollTop = 0;

    if (membrane3dViewer) {
      membrane3dViewer.dispose();
      membrane3dViewer = null;
    }
    if (g.category === "shell" && window.TrailGear3D?.createMembrane3DViewer) {
      requestAnimationFrame(() => {
        const mc = document.getElementById("membrane3dCanvas");
        if (!mc) return;
        membrane3dViewer = window.TrailGear3D.createMembrane3DViewer(mc, g);
        const toggleBtn = document.getElementById("toggleMembraneExplodeBtn");
        if (toggleBtn) {
          toggleBtn.addEventListener("click", () => {
            const isExp = membrane3dViewer.toggleExplode();
            toggleBtn.textContent = isExp ? "收起压合" : "分层拆解";
          });
        }
      });
    }
  }

  // ---------- Sprint 2: Personal Gear Inventory View (FR-03) ----------
  function renderPersonalGearView() {
    const stats = PG.computePersonalStats(state.personalGear);
    const statsWrap = document.getElementById("personalStatsGrid");

    const totalUses = state.personalGear.reduce((s, g) => s + (Number(g.usageCount) || 0), 0);
    const bestValueGear = LC
      ? state.personalGear
          .filter((g) => g.status === "owned")
          .map((g) => ({ g, lc: LC.evaluateGearLifecycle(g) }))
          .filter((x) => x.lc.costPerUse !== null)
          .sort((a, b) => a.lc.costPerUse - b.lc.costPerUse)[0]
      : null;

    statsWrap.innerHTML = `
      <div class="dash-metric">
        <span class="dash-label">已拥有装备</span>
        <strong class="dash-value num">${stats.ownedCount}</strong>
        <span class="dash-sub">共 ${stats.ownedUnits} 件实物 · 累计出山 ${totalUses} 次</span>
      </div>
      <div class="dash-metric">
        <span class="dash-label">已拥有总重量</span>
        <strong class="dash-value num">${W.formatKg(stats.ownedTotalWeightG)}</strong>
        <span class="dash-sub">${stats.isWeightComplete ? "全部已称重" : `⚠ 含 ${stats.ownedUnknownWeightCount} 件未填重量`}</span>
      </div>
      <div class="dash-metric">
        <span class="dash-label">已知购买总金额</span>
        <strong class="dash-value num">${formatPrice(stats.ownedKnownSpend)}</strong>
        <span class="dash-sub">${bestValueGear ? `最回本：${escapeHTML(bestValueGear.g.name.split(" ")[0])} (¥${bestValueGear.lc.costPerUse}/次)` : stats.isSpendComplete ? "价格记录完整" : `⚠ 含 ${stats.ownedUnknownPriceCount} 件未知价`}</span>
      </div>
      <div class="dash-metric">
        <span class="dash-label">想购买清单</span>
        <strong class="dash-value num">${stats.wishlistCount}</strong>
        <span class="dash-sub">计划升级或补齐</span>
      </div>
      <div class="dash-metric">
        <span class="dash-label">待维修</span>
        <strong class="dash-value num">${stats.repairCount}</strong>
        <span class="dash-sub">已出售/淘汰 ${stats.soldOrRetiredCount} 件</span>
      </div>
    `;

    // Prune deleted IDs from batch selection
    const validIds = new Set(state.personalGear.map((g) => g.id));
    state.personalSelectedIds.forEach((id) => {
      if (!validIds.has(id)) state.personalSelectedIds.delete(id);
    });
    const batchBtn = document.getElementById("personalBatchAddTripBtn");
    document.getElementById("personalSelectedCount").textContent = state.personalSelectedIds.size;
    batchBtn.disabled = state.personalSelectedIds.size === 0;

    const filtered = PG.filterPersonalGears(state.personalGear, state.personalFilters);
    const wrap = document.getElementById("personalGearListWrap");

    if (state.personalGear.length === 0) {
      wrap.innerHTML = `
        <div class="empty-state">
          <h3>你的个人装备库还是空的</h3>
          <p>可以从「装备库」把你已拥有的装备一键收入个人库，记录真实入手价与实称重量，或手动添加自定义装备。</p>
          <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" id="emptyPersonalGoCatalog">去公共装备库挑选</button>
            <button class="btn btn-outline btn-sm" id="emptyPersonalAddCustom">+ 手动添加自定义装备</button>
          </div>
        </div>
      `;
      document.getElementById("emptyPersonalGoCatalog").addEventListener("click", () => switchView("catalog"));
      document.getElementById("emptyPersonalAddCustom").addEventListener("click", () => openPersonalGearModal({}));
      return;
    }

    if (filtered.length === 0) {
      wrap.innerHTML = `
        <div class="empty-state">
          <h3>没有匹配的个人装备</h3>
          <p>请调整搜索词、分类或状态筛选条件。</p>
        </div>
      `;
      return;
    }

    wrap.innerHTML = `
      <table class="pack-table">
        <thead>
          <tr>
            <th style="width:36px;"><input type="checkbox" id="personalSelectAll" aria-label="全选当前列表" /></th>
            <th>装备 / 规格</th>
            <th>分类</th>
            <th>状态</th>
            <th>实称单重</th>
            <th>入手价 / 单次成本</th>
            <th>生命周期与出山</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          ${filtered
            .map((g) => {
              const checked = state.personalSelectedIds.has(g.id) ? "checked" : "";
              const lc = LC ? LC.evaluateGearLifecycle(g) : { usageCount: g.usageCount || 0, costPerUse: null, status: "good", advice: "" };
              const statusOpts = V.VALID_PERSONAL_STATUS.map(
                (st) =>
                  `<option value="${st}" ${g.status === st ? "selected" : ""}>${escapeHTML(V.PERSONAL_STATUS_LABELS[st])}</option>`
              ).join("");
              return `
                <tr>
                  <td><input type="checkbox" data-personal-check="${g.id}" ${checked} aria-label="选择 ${escapeHTML(g.name)}" /></td>
                  <td>
                    <div class="brand-inline-cell">
                      ${gearPhotoHTML(g, "mini")}
                      <div>
                        <strong>${escapeHTML(g.name)}</strong>
                        ${g.size ? `<span class="tag-cat" style="margin-left:4px;">${escapeHTML(g.size)}</span>` : ""}
                        ${g.gearId === null ? `<span class="tag-custom" style="margin-left:4px;">自定义</span>` : ""}
                        <div class="inline-brand-meta" style="font-size:12px; color:var(--ink-muted);">
                          ${brandLogo(g.brand, "xs")}<span>${escapeHTML(g.brand)} · ×${g.quantity}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td><span class="tag-cat">${escapeHTML(getCategoryLabel(g.category))}</span></td>
                  <td>
                    <select class="status-select status-${g.status}" data-personal-status="${g.id}">
                      ${statusOpts}
                    </select>
                  </td>
                  <td class="num">${g.actualWeight !== null ? formatWeight(g.actualWeight) : `<span class="weight-src-tag weight-src-unknown">未称重</span>`}</td>
                  <td class="num">
                    <div>${g.purchasePrice !== null ? formatPrice(g.purchasePrice) : `<span style="color:var(--ink-muted)">未知</span>`}</div>
                    ${lc.costPerUse !== null ? `<div style="font-size:11.5px;color:var(--ok);">约 ¥${lc.costPerUse}/次</div>` : ""}
                  </td>
                  <td style="font-size:12px; max-width:210px;">
                    <span class="lifecycle-pill lc-${lc.status}">${lc.usageCount} 次出山</span>
                    <div style="color:var(--ink-muted);margin-top:3px;">${escapeHTML(lc.advice)}</div>
                  </td>
                  <td>
                    <div class="table-row-actions">
                      <button class="btn btn-ghost btn-xs" data-personal-log-use="${g.id}" title="记录一次出山使用">+1 打卡</button>
                      <button class="btn btn-outline btn-xs" data-personal-add-trip="${g.id}">+ 行程</button>
                      <button class="btn btn-ghost btn-xs" data-personal-edit="${g.id}">编辑</button>
                      <button class="btn btn-ghost btn-xs danger-text" data-personal-delete="${g.id}">删除</button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join("")}
        </tbody>
      </table>
    `;

    const selectAll = document.getElementById("personalSelectAll");
    if (selectAll) {
      selectAll.checked = filtered.length > 0 && filtered.every((g) => state.personalSelectedIds.has(g.id));
      selectAll.addEventListener("change", () => {
        filtered.forEach((g) => {
          if (selectAll.checked) state.personalSelectedIds.add(g.id);
          else state.personalSelectedIds.delete(g.id);
        });
        renderPersonalGearView();
      });
    }
  }

  function openPersonalGearModal({ editId = null, catalogGearId = null } = {}) {
    const form = document.getElementById("customGearForm");
    const titleEl = document.getElementById("customGearTitle");
    const submitBtn = document.getElementById("customGearSubmitBtn");
    const deleteBtn = document.getElementById("deleteCustomGearBtn");
    const addTripWrap = document.getElementById("alsoAddToTripWrap");

    form.reset();
    form.elements.editId.value = "";
    form.elements.catalogGearId.value = "";

    if (editId) {
      const g = state.personalGear.find((x) => x.id === editId);
      if (!g) return;
      titleEl.textContent = "编辑个人装备";
      submitBtn.textContent = "保存修改";
      deleteBtn.classList.remove("hidden");
      addTripWrap.classList.add("hidden");

      form.elements.editId.value = g.id;
      form.elements.catalogGearId.value = g.gearId || "";
      form.elements.name.value = g.name;
      form.elements.brand.value = g.brand;
      form.elements.category.value = g.category;
      form.elements.status.value = g.status;
      form.elements.actualWeight.value = g.actualWeight ?? "";
      form.elements.purchasePrice.value = g.purchasePrice ?? "";
      form.elements.quantity.value = g.quantity || 1;
      form.elements.size.value = g.size || "";
      form.elements.purchaseDate.value = g.purchaseDate || "";
      form.elements.defaultCarry.value = g.defaultCarry || "base";
      form.elements.notes.value = g.notes || "";
    } else if (catalogGearId) {
      const cat = findCatalogGearById(catalogGearId);
      if (!cat) return;
      titleEl.textContent = `收入我的装备库 · ${cat.name}`;
      submitBtn.textContent = "保存到我的装备库";
      deleteBtn.classList.add("hidden");
      addTripWrap.classList.remove("hidden");

      form.elements.catalogGearId.value = cat.id;
      form.elements.name.value = cat.name;
      form.elements.brand.value = cat.brand;
      form.elements.category.value = cat.category;
      form.elements.status.value = "owned";
      form.elements.actualWeight.value = cat.weight?.value ?? "";
      form.elements.purchasePrice.value = cat.referencePrice ?? "";
      form.elements.quantity.value = 1;
      form.elements.size.value = cat.weight?.size || "";
      form.elements.defaultCarry.value = cat.defaultCarry || "base";
    } else {
      titleEl.textContent = "手动添加自定义装备";
      submitBtn.textContent = "保存到我的装备库";
      deleteBtn.classList.add("hidden");
      addTripWrap.classList.remove("hidden");
      form.elements.status.value = "owned";
      form.elements.quantity.value = 1;
    }

    openModal("customGearModal");
  }

  function handlePersonalGearSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const editId = String(fd.get("editId") || "").trim();
    const catalogGearId = String(fd.get("catalogGearId") || "").trim() || null;

    const payload = {
      name: String(fd.get("name") || "").trim(),
      brand: String(fd.get("brand") || "").trim(),
      category: String(fd.get("category") || "accessories"),
      status: String(fd.get("status") || "owned"),
      actualWeight: fd.get("actualWeight") === "" ? null : Number(fd.get("actualWeight")),
      purchasePrice: fd.get("purchasePrice") === "" ? null : Number(fd.get("purchasePrice")),
      quantity: Number(fd.get("quantity") || 1),
      size: String(fd.get("size") || "").trim(),
      purchaseDate: String(fd.get("purchaseDate") || "").trim(),
      defaultCarry: String(fd.get("defaultCarry") || "base"),
      notes: String(fd.get("notes") || "").trim()
    };

    const check = V.validatePersonalGearInput(payload);
    if (!check.valid) {
      showToast(`⚠ ${check.errors[0]}`);
      return;
    }

    if (editId) {
      const res = PG.updatePersonalGear(state.personalGear, editId, payload);
      if (!res.ok) {
        showToast(`⚠ ${res.error}`);
        return;
      }
      state.personalGear = res.list;
      saveState();
      updateStaticCountsAndBadges();
      closeModal("customGearModal");
      renderPersonalGearView();
      renderCatalog();
      if (state.activeView === "mypack") renderPack();
      showToast(`已更新个人装备「${res.item.name}」`);
      return;
    }

    let created;
    if (catalogGearId) {
      const cat = findCatalogGearById(catalogGearId);
      created = PG.createPersonalGearFromCatalog(cat, payload);
    } else {
      created = PG.createCustomPersonalGear(payload);
    }

    state.personalGear.unshift(created);
    const alsoAddToTrip = fd.get("alsoAddToTrip") === "on";
    if (alsoAddToTrip) {
      const pack = getActivePack();
      if (pack) {
        const cat = created.gearId ? findCatalogGearById(created.gearId) : null;
        pack.items.unshift(
          PL.makePackItemFromGear({
            catalogGear: cat,
            personalGear: created,
            status: created.status === "owned" ? "ready" : "wishlist"
          })
        );
      }
    }

    saveState();
    updateStaticCountsAndBadges();
    closeModal("customGearModal");
    renderCatalog();
    if (state.activeView === "mygear") renderPersonalGearView();
    if (state.activeView === "mypack") renderPack();
    showToast(
      alsoAddToTrip
        ? `已收录「${created.name}」并加入当前行程`
        : `已收录「${created.name}」到我的装备库`
    );
  }

  function deletePersonalGearById(id) {
    const g = state.personalGear.find((x) => x.id === id);
    if (!g) return;
    if (!confirm(`确定删除个人装备「${g.name}」吗？（已有行程中引用的条目会保留名称快照，不会崩溃）`)) {
      return;
    }
    state.personalGear = PG.deletePersonalGear(state.personalGear, id);
    state.personalSelectedIds.delete(id);
    saveState();
    updateStaticCountsAndBadges();
    closeModal("customGearModal");
    renderCatalog();
    if (state.activeView === "mygear") renderPersonalGearView();
    if (state.activeView === "mypack") renderPack();
    showToast(`已删除个人装备「${g.name}」`);
  }

  // ---------- Compare Logic ----------
  function toggleCompare(gearId) {
    const idx = state.compareIds.indexOf(gearId);
    if (idx >= 0) {
      state.compareIds.splice(idx, 1);
    } else {
      if (state.compareIds.length >= 4) {
        showToast("最多同时对比 4 款装备，请先移除一款");
        return;
      }
      state.compareIds.push(gearId);
    }
    renderCompareTray();
    renderCatalog();
  }

  function renderCompareTray() {
    const tray = document.getElementById("compareTray");
    const preview = document.getElementById("comparePreview");
    state.compareIds = state.compareIds.filter((id) => Boolean(findCatalogGearById(id)));
    document.getElementById("compareCount").textContent = state.compareIds.length;

    if (state.compareIds.length === 0) {
      tray.classList.add("hidden");
      return;
    }

    tray.classList.remove("hidden");
    preview.innerHTML = state.compareIds
      .map((id) => {
        const g = findCatalogGearById(id);
        if (!g) return "";
        return `
          <span class="compare-chip">
            ${brandLogo(g.brand, "xs")}
            ${escapeHTML(g.brand.split(" ")[0])} · ${escapeHTML(g.name)}
            <button data-remove-compare="${g.id}" aria-label="移除">✕</button>
          </span>
        `;
      })
      .join("");
  }

  function openCompareModal() {
    state.compareIds = state.compareIds.filter((id) => Boolean(findCatalogGearById(id)));
    if (state.compareIds.length < 2) {
      showToast("请至少选择 2 款装备进行横向对比");
      return;
    }

    const items = state.compareIds.map(findCatalogGearById).filter(Boolean);
    const analysis = CMP.analyzeComparison(items);

    const warningsHTML = analysis.warnings
      .map((w) => `<div class="compare-warning">⚠ ${escapeHTML(w)}</div>`)
      .join("");

    const savingsHTML = analysis.weightSavings.length
      ? `
        <div style="margin-top:8px;">
          <strong style="font-size:13px;">减重成本分析（以最重款为基准）：</strong>
          <ul class="savings-list">
            ${analysis.weightSavings.map((s) => `<li>${escapeHTML(s.summary)}</li>`).join("")}
          </ul>
          <p style="margin:6px 0 0; font-size:11.5px; color:var(--ink-muted);">
            提示：减重成本基于参考参数估算，实际选购仍需综合防护性能、耐磨性与使用场景。
          </p>
        </div>`
      : "";

    const analysisBoxHTML = `
      <div class="compare-analysis-box">
        <div class="compare-analysis-kpis">
          <div class="compare-kpi-chip">对比数量：<strong>${analysis.count} 款</strong></div>
          <div class="compare-kpi-chip">最低参考价：<strong class="num">${formatPrice(analysis.minPrice)}</strong>${analysis.maxPriceDiff !== null ? `（最大价差 ¥${analysis.maxPriceDiff}）` : ""}</div>
          <div class="compare-kpi-chip">最轻重量：<strong class="num">${analysis.sameWeightBasis ? formatWeight(analysis.minWeight) : "基准不同不可比"}</strong>${analysis.maxWeightDiff !== null ? `（最大重量差 ${formatWeight(analysis.maxWeightDiff)}）` : ""}</div>
        </div>
        ${warningsHTML}
        ${savingsHTML}
      </div>
    `;

    const rows = [
      {
        label: "实物与型号",
        render: (g) =>
          `<div class="compare-gear-cell">${gearPhotoHTML(g, "compare")}<div class="brand-inline-cell">${brandLogo(g.brand, "sm")}<div><strong>${escapeHTML(g.name)}</strong><div style="font-size:12px;color:var(--ink-muted)">${escapeHTML(g.brand)}</div></div></div></div>`
      },
      {
        label: "参考价",
        render: (g) => {
          const isBest = analysis.minPrice !== null && g.referencePrice === analysis.minPrice;
          return `<span class="num ${isBest ? "best-highlight" : ""}">${formatPrice(g.referencePrice)}${isBest ? " (最低)" : ""}</span>`;
        }
      },
      {
        label: "重量与基准",
        render: (g) => {
          const w = g.weight?.value;
          const isBest = analysis.minWeight !== null && w === analysis.minWeight;
          const basis = V.WEIGHT_BASIS_LABELS[g.weight?.basis] || "单件";
          return `<span class="num ${isBest ? "best-highlight" : ""}">${formatWeight(w)} (${escapeHTML(basis)})${isBest ? " (最轻)" : ""}</span>`;
        }
      },
      {
        label: "产品年份 / 可信度",
        render: (g) => {
          const t = V.getTrustStatus(g);
          return `<div>${g.modelYear || "未注明"}</div><span class="trust-badge ${t.badgeClass}" style="margin-top:4px;">${escapeHTML(t.label)}</span>`;
        }
      },
      {
        label: "核心面料/结构",
        render: (g) => escapeHTML(g.membrane || "—")
      }
    ];

    // Add category-specific technical spec rows when all compared items share one category (FR-07 6.47)
    if (analysis.sameCategory) {
      const specKeys = Array.from(
        new Set(items.flatMap((g) => Object.keys(g.specs || {})))
      ).slice(0, 6);
      specKeys.forEach((key) => {
        rows.push({
          label: SPEC_LABELS[key] || key,
          render: (g) => escapeHTML(formatSpecValue(g.specs?.[key]))
        });
      });
    }

    rows.push(
      {
        label: "适用场景",
        render: (g) =>
          (g.scenarios || []).map((s) => `<span class="scenario-tag">${escapeHTML(s)}</span>`).join(" ")
      },
      {
        label: "编辑评价",
        render: (g) => escapeHTML(g.evaluation?.summary || g.summary || "—")
      },
      {
        label: "操作",
        render: (g) =>
          `<button class="btn btn-sm ${isCatalogInActivePack(g.id) ? "btn-in-pack" : "btn-primary"}" data-action="add-pack" data-id="${g.id}">
            ${isCatalogInActivePack(g.id) ? "✓ 已在当前行程" : "+ 加入当前行程"}
          </button>`
      }
    );

    document.getElementById("compareModalBody").innerHTML = `
      ${analysisBoxHTML}
      <table class="compare-table">
        <tbody>
          ${rows
            .map(
              (r) => `
            <tr>
              <th>${escapeHTML(r.label)}</th>
              ${items.map((g) => `<td>${r.render(g)}</td>`).join("")}
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    `;
    openModal("compareModal");
  }

  // ---------- 30s Shell Finder Wizard ----------
  function scoreShellForFinder(g, prefs) {
    let score = (g.rating || 4.5) * 10;
    const reasons = [];
    const p = DEC.priceOf(g);
    const w = g.weight?.value || 999;

    const trailIds = g.trails || [];
    const scenarioText = (g.scenarios || []).join(" ");
    if (prefs.scene === "light") {
      if (trailIds.includes("hutiaoxia")) { score += 22; reasons.push("适配虎跳峡/轻装客栈节奏"); }
      if (w <= 350) score += 12;
    } else if (prefs.scene === "ridge") {
      if (trailIds.includes("wugongshan")) { score += 24; reasons.push("经得住武功山山脊大风与雷阵雨"); }
      if (/3L/i.test(g.membrane || "")) score += 10;
    } else if (prefs.scene === "alpine") {
      if (trailIds.includes("yubeng")) { score += 26; reasons.push("胜任雨崩/高海拔恶劣天气"); }
      if (/高海拔|雪山|重装/.test(scenarioText)) score += 14;
    }

    if (prefs.priority === "lightweight") {
      if (w <= 280) { score += 28; reasons.push(`仅 ${w}g，轻量好收纳`); }
      else if (w <= 360) { score += 16; reasons.push(`${w}g 轻量表现优秀`); }
    } else if (prefs.priority === "breathable") {
      if (/极高|动态透气|空气可穿透/.test(g.breathability || "")) { score += 30; reasons.push("爬升主动透气体感突出"); }
      else if (/腋下拉链/.test(g.breathability || "")) { score += 14; reasons.push("带腋下拉链方便散热"); }
    } else if (prefs.priority === "durable") {
      if (/75D|50D|40D/.test(g.membrane || "") || /耐磨|重装/.test(scenarioText)) { score += 28; reasons.push("偏重耐磨防护"); }
    } else if (prefs.priority === "value") {
      if (p <= 1850 && g.rating >= 4.5) { score += 26; reasons.push("价格与评分均有优势"); }
      if (/通勤|性价比/.test(scenarioText)) score += 12;
    }

    return { gear: g, score, reasons: reasons.slice(0, 3) };
  }

  function renderShellFinder() {
    const modal = document.getElementById("shellFinderModal");
    modal.querySelectorAll("[data-finder-key]").forEach((group) => {
      const key = group.dataset.finderKey;
      group.querySelectorAll(".pill").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.val === state.finder[key]);
      });
    });

    const cap = { under1000: 1000, "1000-2000": 2000, "2000-3500": 3500 }[state.finder.budget] ?? null;
    const { eligible, over, unknown } = DEC.shellCandidates(catalogGears, state.finder.scene, cap);
    const ranked = eligible
      .map((g) => scoreShellForFinder(g, state.finder))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const wrap = document.getElementById("shellFinderResults");
    wrap.innerHTML = `
      <div class="finder-results-head">
        <h4>符合条件的推荐 · ${ranked.length} 款</h4>
        <button type="button" class="btn btn-outline btn-xs" id="compareFinderTop3Btn" ${ranked.length < 2 ? "disabled" : ""}>${ranked.length < 2 ? `仅 ${ranked.length} 款，无法对比` : `对比这 ${ranked.length} 款`}</button>
      </div>
      ${ranked.length ? "" : "<p>当前场景与预算下没有符合条件且价格已知的冲锋衣。可调整预算或场景。</p>"}
      <div class="finder-cards">
        ${ranked
          .map((item, idx) => {
            const g = item.gear;
            const inPack = isCatalogInActivePack(g.id);
            const rankLabels = ["首选推荐", "强力备选", "差异化之选"];
            return `
              <div class="finder-card ${idx === 0 ? "finder-card-top" : ""}">
                <div class="finder-card-head">
                  <span class="finder-rank">${rankLabels[idx]}</span>
                  <span class="num finder-meta">${formatPrice(DEC.priceOf(g))} · ${formatWeight(g.weight?.value)}</span>
                </div>
                <div class="finder-media-row">
                  ${gearPhotoHTML(g, "finder")}
                  <div class="finder-media-text">
                    <h5 class="finder-brand-title">${brandLogo(g.brand, "xs")}<span>${escapeHTML(g.brand)} · ${escapeHTML(g.name)}</span></h5>
                    ${evidenceBadge(g)}<p class="finder-summary">编辑意见 · ${escapeHTML(g.summary)}</p>
                  </div>
                </div>
                <ul class="finder-reasons">
                  ${item.reasons.map((r) => `<li>${escapeHTML(r)}</li>`).join("")}
                </ul>
                <div class="finder-card-actions">
                  <button type="button" class="btn btn-ghost btn-xs" data-action="detail" data-id="${g.id}">查看详情</button>
                  <button type="button" class="btn btn-xs ${inPack ? "btn-in-pack" : "btn-primary"}" data-action="add-pack" data-id="${g.id}">
                    ${inPack ? "✓ 已在行程" : "+ 加入行程"}
                  </button>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
      ${over.length ? `<details class="finder-more"><summary>放宽预算 · ${over.length} 款</summary>
        ${over.map(({gear,extra}) => `<button class="btn btn-ghost btn-sm" data-action="detail" data-id="${gear.id}">
          ${escapeHTML(gear.name)} · ${formatPrice(DEC.priceOf(gear))} · 多花 ${formatPrice(extra)}
        </button>`).join("")}</details>` : ""}
      ${unknown.length ? `<p>价格未知，未参与推荐：${unknown.map(g=>escapeHTML(g.name)).join("、")}</p>` : ""}
    `;

    document.getElementById("compareFinderTop3Btn").addEventListener("click", () => {
      state.compareIds = ranked.map((r) => r.gear.id);
      renderCompareTray();
      renderCatalog();
      closeModal("shellFinderModal");
      openCompareModal();
    });
  }

  // ---------- 3D Terrain & 3D Backpack Controllers ----------
  function renderTerrainTrailPills() {
    const wrap = document.getElementById("terrainTrailPills");
    if (!wrap) return;
    wrap.innerHTML = getAllTrails()
      .map((t) => {
        const active = t.id === state.activeTerrainTrailId ? "active" : "";
        return `<button type="button" class="pill ${active}" data-terrain-trail="${t.id}">${escapeHTML(t.title.split("（")[0])}</button>`;
      })
      .join("");
  }

  function renderTerrainHud(wpIdx, progress) {
    const trail = getAllTrails().find((t) => t.id === state.activeTerrainTrailId);
    if (!trail || !trail.topo?.waypoints?.length) return;
    const wps = trail.topo.waypoints;
    const idx = Math.max(0, Math.min(wps.length - 1, wpIdx));
    state.activeTerrainWpIdx = idx;
    const wp = wps[idx];

    const slider = document.getElementById("terrainProgressSlider");
    if (slider) slider.value = String(Math.round((progress ?? idx / Math.max(1, wps.length - 1)) * 100));

    const label = document.getElementById("terrainProgressLabel");
    if (label) label.textContent = `${wp.name} · ${GPX.altitudeLabel(trail, wp)}`;

    const wpPills = document.getElementById("terrainWaypointPills");
    if (wpPills) {
      wpPills.innerHTML = wps
        .map(
          (item, i) => `
          <button type="button" class="hud-wp-btn ${i === idx ? "active" : ""}" data-terrain-wp="${i}">
            ${escapeHTML(item.name)}
          </button>`
        )
        .join("");
    }

    const card = document.getElementById("terrainWaypointCard");
    if (card) {
      const focusGears = (wp.focusGears || []).map(findCatalogGearById).filter(Boolean);
      card.innerHTML = `
        <div class="hud-wp-head">
          <div>
            <span class="hud-badge-alt">${GPX.altitudeLabel(trail, wp)}</span>
            <h4>${escapeHTML(wp.name)}</h4>
          </div>
        </div>
        <div class="hud-env-row">
          <span class="hud-env-chip">🌡 示例温度 ${escapeHTML(wp.temp)}</span>
          <span class="hud-env-chip">💨 示例风力 ${escapeHTML(wp.wind)}</span>
        </div>
        <div class="hud-action-box">
          <strong>此处穿脱 / 装备要点：</strong>
          <p>${escapeHTML(wp.gearAction)}</p>
        </div>
        <div class="hud-gear-list">
          <div class="hud-gear-title">该路段核心依赖装备（点击看详情）：</div>
          <div class="hud-gear-chips">
            ${focusGears
              .map(
                (g) => `
              <button type="button" class="hud-gear-chip" data-action="detail" data-id="${g.id}">
                <span>${escapeHTML(g.name)}</span>
                <small>${formatWeight(g.weight?.value)}</small>
              </button>`
              )
              .join("")}
          </div>
        </div>
      `;
    }
  }

  let webglSupportedCache = null;
  function isWebGLAvailable() {
    if (webglSupportedCache !== null) return webglSupportedCache;
    try {
      const c = document.createElement("canvas");
      webglSupportedCache = Boolean(c.getContext("webgl") || c.getContext("experimental-webgl"));
    } catch {
      webglSupportedCache = false;
    }
    return webglSupportedCache;
  }

  function ensureTerrainViewer() {
    renderTerrainTrailPills();
    const allTrails = getAllTrails();
    const trail =
      allTrails.find((t) => t.id === state.activeTerrainTrailId) ||
      allTrails[0];
    const canvas = document.getElementById("trailTerrainCanvas");
    if (!isWebGLAvailable() || !window.TrailGear3D) {
      const wrap = document.getElementById("terrainFallback") || canvas?.parentElement;
      if (wrap && trail) {
        wrap.id = "terrainFallback";
        const wps = trail.topo?.waypoints || [];
        wrap.innerHTML = `
          <div class="webgl-fallback-card">
            <h4>⛰ 文字降级视图 · ${escapeHTML(trail.title)}</h4>
            <p>当前浏览器未启用 WebGL，已自动降级为线路海拔节点概览（不影响右侧交互与清单导入）：</p>
            <ul style="margin:0;padding-left:18px;font-size:13px;color:#dce8e1;">
              ${wps.map((wp) => `<li><strong>${escapeHTML(wp.name)}</strong>（${GPX.altitudeLabel(trail, wp)} · 示例温度 ${escapeHTML(wp.temp)}）— ${escapeHTML(wp.gearAction)}</li>`).join("")}
            </ul>
          </div>`;
        renderTerrainHud(0, 0);
      }
      return;
    }

    if (!canvas) return;
    if (!terrainViewer) {
      terrainViewer = window.TrailGear3D.createTrailTerrainViewer(canvas, {
        onWaypointChange: (wpIdx, progress) => renderTerrainHud(wpIdx, progress)
      });
    }
    if (trail) terrainViewer.setTrail(trail);
  }

  function renderPack3dHud(analysis) {
    const hud = document.getElementById("pack3dHud");
    if (!hud || !window.TrailGear3D) return;
    const metaMap = window.TrailGear3D.ZONE_META;
    const statusMap = {
      incomplete: { cls: "hud-status-warn", title: "重量待确认" },
      ideal: { cls: "hud-status-ok", title: "模拟重心居中" },
      warn: { cls: "hud-status-warn", title: "⚠ 重心建议微调" },
      empty: { cls: "hud-status-empty", title: "等待装填装备" }
    };
    const st = statusMap[analysis.balanceStatus] || statusMap.empty;

    const zoneOrder = ["core", "outer", "bottom", "lid", "external"];
    const zoneButtons = zoneOrder
      .map((zId) => {
        const meta = metaMap[zId];
        const items = analysis.zones[zId] || [];
        const w = analysis.zoneWeights[zId] || 0;
        const active = state.pack3dZone === zId ? "active" : "";
        const swatch = `rgb(${meta.color.join(",")})`;
        return `
          <button type="button" class="zone-card-btn ${active}" data-pack3d-zone="${zId}">
            <div class="zone-card-top">
              <span class="zone-swatch" style="background:${swatch}"></span>
              <strong>${escapeHTML(meta.short)}</strong>
              <span class="num zone-weight">${formatWeight(w)}</span>
            </div>
            <div class="zone-card-items">
              ${items.length ? items.map((r) => escapeHTML(r.gear.name.split(" ")[0])).join(" · ") : "暂无装填"}
            </div>
          </button>`;
      })
      .join("");

    const focusRule =
      state.pack3dZone !== "all" && metaMap[state.pack3dZone]
        ? `<div class="hud-rule-tip"><strong>${escapeHTML(metaMap[state.pack3dZone].label)}：</strong>${escapeHTML(metaMap[state.pack3dZone].rule)}</div>`
        : `<div class="hud-rule-tip"><strong>打包法则：</strong>点击下方任意仓位可在 3D 背包中单独高亮该层装备，也可切换「爆炸拆解」查看内部排布。</div>`;

    const wornSummary = analysis.wornList.length
      ? `<div class="hud-worn-note">穿戴在身（不入包）：${analysis.wornList.map((r) => `${escapeHTML(r.gear.name)} (${formatWeight(r.subtotalWeightG)})`).join("、")}</div>`
      : "";

    hud.innerHTML = `
      <div class="hud-balance-box ${st.cls}">
        <div class="hud-balance-head">
          <strong>${st.title}</strong>
          <span class="num">包内模拟 ${(analysis.totalPackedG / 1000).toFixed(2)} kg</span>
        </div>
        <p>${escapeHTML(analysis.balanceMsg)}</p>
      </div>
      ${focusRule}
      <div class="zone-grid-head">
        <span>按仓位高亮透视</span>
        ${state.pack3dZone !== "all" ? `<button type="button" class="btn btn-ghost btn-xs" data-pack3d-zone="all">显示全部仓位</button>` : ""}
      </div>
      <div class="zone-grid">${zoneButtons}</div>
      ${wornSummary}
    `;
  }

  function ensurePack3DViewer() {
    if (compactPack.matches && !document.getElementById("packModel").classList.contains("expanded")) return;
    const canvas = document.getElementById("pack3dCanvas");
    const m = computeActivePackMetrics();
    if (!isWebGLAvailable() || !window.TrailGear3D) {
      const wrap = document.getElementById("packFallback") || canvas?.parentElement;
      if (wrap) {
        wrap.id = "packFallback";
        wrap.innerHTML = `
          <div class="webgl-fallback-card">
            <h4>🎒 背包打包降级视图</h4>
            <p>当前环境不支持 WebGL 3D 渲染，已自动切换为文字重量概览：基础重量 ${W.formatKg(m.baseWeightG)} · 本人出发负重 ${W.formatKg(m.packWeightG)}。${m.unknownWeightCount || m.unallocatedG ? "重量或分摊待确认。" : ""}</p>
          </div>`;
      }
      return;
    }
    if (!pack3dViewer) {
      pack3dViewer = window.TrailGear3D.createPack3DViewer(canvas, {
        onAnalysisUpdate: (analysis) => renderPack3dHud(analysis),
        onGearClick: (gearId) => {
          if (findCatalogGearById(gearId)) openDetailModal(gearId);
        }
      });
    }
    pack3dViewer.setViewMode(state.pack3dMode);
    pack3dViewer.setActiveZone(state.pack3dZone);
    pack3dViewer.setPackRows(m.packingRows, m.unallocatedG);
  }

  // ---------- Trail Guides Rendering ----------
  function getTrailActiveGearIds(trail) {
    if (Array.isArray(trail.variants) && trail.variants.length > 0) {
      const selectedId = state.trailVariants[trail.id] || trail.variants[0].id;
      const found = trail.variants.find((v) => v.id === selectedId) || trail.variants[0];
      return { gearIds: found.gearIds, variant: found };
    }
    return { gearIds: trail.gearIds, variant: null };
  }

  function renderTrails() {
    const container = document.getElementById("trailsList");
    container.innerHTML = getAllTrails()
      .map((trail) => {
        const { gearIds, variant } = getTrailActiveGearIds(trail);
        const gears = gearIds.map(findCatalogGearById).filter(Boolean);
        const baseWeight = gears
          .filter((g) => (g.defaultCarry || "base") === "base")
          .reduce((s, g) => s + (g.weight?.value || 0), 0);
        const totalWeight = gears.reduce((s, g) => s + (g.weight?.value || 0), 0);
        const totalPrice = gears.reduce((s, g) => s + (g.referencePrice || 0), 0);
        const ownedMatchCount = gears.filter((g) => getOwnedCountForCatalog(g.id) > 0).length;

        const variantSwitcher = trail.variants?.length
          ? `
            <div class="trail-variants">
              <div class="trail-variant-pills">
                ${trail.variants
                  .map(
                    (v) => `
                  <button class="pill ${v.id === variant.id ? "active" : ""}" data-trail-variant="${trail.id}:${v.id}">
                    ${escapeHTML(v.label)}
                  </button>`
                  )
                  .join("")}
              </div>
              <p class="trail-variant-desc">${escapeHTML(variant.desc)}</p>
            </div>`
          : "";

        return `
          <article class="trail-card" id="trail-card-${trail.id}">
            <div class="trail-header">
              <div>
                <div class="trail-region">${escapeHTML(trail.region)}</div>
                <h3 class="trail-title">${escapeHTML(trail.title)}</h3>
                <div class="trail-meta-row">
                  <span class="meta-chip">${escapeHTML(trail.difficulty)}</span>
                  <span class="meta-chip">${escapeHTML(trail.distance)}</span>
                  <span class="meta-chip">推荐季节：${escapeHTML(trail.season)}</span>
                  <span class="meta-chip meta-chip-warn">⚠ ${escapeHTML(trail.weatherAlert)}</span>
                  ${ownedMatchCount > 0 ? `<span class="meta-chip" style="background:var(--ok-soft);color:var(--ok);border-color:#c2e3d0;">✓ 已匹配你的装备 ${ownedMatchCount}/${gears.length}</span>` : ""}
                </div>
              </div>
              <div class="trail-import-col">
                <div class="trail-import-btns">
                  <button class="btn btn-primary btn-sm" data-import-trail="${trail.id}" data-import-mode="new">
                    创建独立行程 (${gears.length}件)
                  </button>
                  <button class="btn btn-outline btn-sm" data-import-trail="${trail.id}" data-import-mode="merge">
                    合并到当前行程
                  </button>
                  <button class="btn btn-ghost btn-sm" data-export-gpx="${trail.id}" ${GPX.exportTrailToGPX(trail) ? "" : "disabled"}>导出 GPX</button>
                  ${GPX.exportTrailToGPX(trail) ? "" : '<small>仅有示意点，请导入原始轨迹</small>'}
                  ${trail.isCustomTrail ? `<button class="btn btn-ghost btn-sm danger-text" data-delete-trail="${trail.id}">删除线路</button>` : ""}
                </div>
                <span style="font-size:12px; color:var(--ink-muted);" class="num">
                  基础背负 ${formatWeight(baseWeight)} · 总重 ${formatWeight(totalWeight)} · 预算约 ${formatPrice(totalPrice)}
                </span>
              </div>
            </div>

            ${variantSwitcher}

            <div class="trail-author-note">
              <strong>线路配装思路：</strong>${escapeHTML(trail.authorNote)}
            </div>

            <div class="trail-gear-grid">
              ${gears
                .map((g) => {
                  const isOwned = getOwnedCountForCatalog(g.id) > 0;
                  return `
                    <div class="trail-gear-mini" data-action="detail" data-id="${g.id}">
                      <div class="brand-inline-cell">
                        ${gearPhotoHTML(g, "mini")}
                        <div class="trail-gear-meta">
                          <strong>${escapeHTML(g.name)} ${evidenceBadge(g)} ${isOwned ? `<span class="tag-owned">已有</span>` : ""}</strong>
                          <small class="inline-brand-meta">${brandLogo(g.brand, "xs")}<span>${escapeHTML(g.brand)} · ${escapeHTML(getCategoryLabel(g.category))}</span></small>
                        </div>
                      </div>
                      <span class="trail-gear-weight">${formatWeight(g.weight?.value)}</span>
                    </div>`;
                })
                .join("")}
            </div>

            <ul class="trail-tips">
              ${trail.tips.map((tip) => `<li>${escapeHTML(tip)}</li>`).join("")}
            </ul>
          </article>
        `;
      })
      .join("");
  }

  // ---------- Sprint 3: Trip Management, Merge Conflict & Dynamic Weight (FR-04 / FR-05) ----------
  function initiateMergeIntoActivePack(incomingItems, sourceLabel) {
    const pack = getActivePack();
    if (!pack || !incomingItems.length) return;

    const { nonConflicts, conflicts } = PL.detectMergeConflicts(pack, incomingItems);
    if (conflicts.length === 0) {
      const updated = PL.applyMergeResolutions(pack, nonConflicts, [], {});
      const idx = state.packs.findIndex((p) => p.id === pack.id);
      state.packs[idx] = updated;
      saveState();
      updateStaticCountsAndBadges();
      renderCatalog();
      renderPack();
      showToast(`已将 ${nonConflicts.length} 件装备合并到「${pack.name}」`);
      return;
    }

    // Open interactive conflict resolution modal (FR-04 6.26: never silently duplicate/overwrite)
    state.pendingMerge = { packId: pack.id, nonConflicts, conflicts, sourceLabel };
    const body = document.getElementById("mergeConflictBody");
    body.innerHTML = `
      <p style="margin:0 0 12px; font-size:13.5px; color:var(--ink-secondary);">
        将「${escapeHTML(sourceLabel)}」合并到「${escapeHTML(pack.name)}」时，发现 <strong>${conflicts.length}</strong> 项重复装备（另有 ${nonConflicts.length} 项无冲突将直接加入）。请选择每项的处理方式：
      </p>
      <div id="mergeConflictRows">
        ${conflicts
          .map(
            ({ existing, incoming }) => `
          <div class="conflict-item">
            <div>
              <strong>${escapeHTML(incoming.nameSnapshot)}</strong>
              <div style="font-size:12px; color:var(--ink-muted);">
                当前清单已有：数量 ×${existing.qty} · 状态 ${escapeHTML(V.PACK_ITEM_STATUS_LABELS[existing.status] || existing.status)}${existing.overrideWeightG ? ` · 手动重 ${existing.overrideWeightG}g` : ""}
              </div>
            </div>
            <select class="status-select" data-conflict-id="${escapeHTML(incoming.id)}">
              <option value="keep" selected>保留现有（不覆盖手动修改）</option>
              <option value="increment">增加数量 (+${incoming.qty || 1})</option>
              <option value="replace">替换为新导入项</option>
            </select>
          </div>`
          )
          .join("")}
      </div>
      <div class="form-actions" style="margin-top:14px;">
        <button type="button" class="btn btn-ghost" data-close="mergeConflictModal">取消合并</button>
        <button type="button" class="btn btn-primary" id="confirmMergeBtn">确认并应用合并</button>
      </div>
    `;

    document.getElementById("confirmMergeBtn").addEventListener("click", () => {
      if (!state.pendingMerge) return;
      const resolutions = {};
      body.querySelectorAll("[data-conflict-id]").forEach((sel) => {
        resolutions[sel.dataset.conflictId] = sel.value;
      });
      const idx = state.packs.findIndex((p) => p.id === state.pendingMerge.packId);
      if (idx >= 0) {
        state.packs[idx] = PL.applyMergeResolutions(
          state.packs[idx],
          state.pendingMerge.nonConflicts,
          state.pendingMerge.conflicts,
          resolutions
        );
      }
      state.pendingMerge = null;
      saveState();
      updateStaticCountsAndBadges();
      closeModal("mergeConflictModal");
      renderCatalog();
      switchView("mypack");
      showToast("合并完成，已按你的选择处理重复装备");
    });

    openModal("mergeConflictModal");
  }

  function importTrailToPack(trailId, mode = "new") {
    const trail = getAllTrails().find((t) => t.id === trailId);
    if (!trail) return;
    const { gearIds, variant } = getTrailActiveGearIds(trail);
    const catalogMap = getCatalogMap();

    if (mode === "new") {
      const newTrip = PL.createTripFromTrail(trail, variant, catalogMap, state.personalGear);
      state.packs.push(newTrip);
      state.activePackId = newTrip.id;
      saveState();
      updateStaticCountsAndBadges();
      const matchedOwned = newTrip.items.filter((i) => Boolean(i.personalGearId)).length;
      showToast(
        matchedOwned > 0
          ? `已创建行程「${newTrip.name}」（自动匹配 ${matchedOwned} 件你已拥有的装备）`
          : `已创建独立行程「${newTrip.name}」（${newTrip.items.length} 件装备）`
      );
      switchView("mypack");
      return;
    }

    const incomingItems = PL.buildTrailPackItems(gearIds, catalogMap, state.personalGear);
    initiateMergeIntoActivePack(incomingItems, trail.title.split("（")[0]);
  }

  function addCatalogGearToActivePack(gearId) {
    const cat = findCatalogGearById(gearId);
    if (!cat) return;
    const ownedPersonal = PG.findOwnedInstanceByGearId(state.personalGear, gearId);
    const item = PL.makePackItemFromGear({ catalogGear: cat, personalGear: ownedPersonal });
    initiateMergeIntoActivePack([item], cat.name);
  }

  function addPersonalGearsToActivePack(personalIds) {
    const pMap = getPersonalMap();
    const cMap = getCatalogMap();
    const items = [];
    personalIds.forEach((pid) => {
      const pg = pMap.get(pid);
      if (!pg) return;
      const cat = pg.gearId ? cMap.get(pg.gearId) : null;
      items.push(
        PL.makePackItemFromGear({
          catalogGear: cat,
          personalGear: pg,
          qty: 1,
          status: pg.status === "owned" ? "ready" : "wishlist"
        })
      );
    });
    if (!items.length) return;
    initiateMergeIntoActivePack(items, `个人装备 (${items.length} 件)`);
  }

  function openTripPickerModal({ mode = "add", replaceItemId = null } = {}) {
    const pack = getActivePack();
    if (!pack) return;
    state.pendingPicker = { mode, replaceItemId };
    document.getElementById("tripPickerTitle").textContent =
      mode === "replace" ? "选择替代装备（优先推荐已拥有）" : `添加装备到「${pack.name}」`;

    const ownedPersonal = state.personalGear.filter((g) => g.status === "owned");
    const body = document.getElementById("tripPickerBody");

    body.innerHTML = `
      <div class="search-box" style="margin-bottom:10px;">
        <span class="search-icon" aria-hidden="true">⌕</span>
        <input type="text" id="tripPickerSearch" placeholder="搜索个人装备或公共装备库..." />
      </div>
      <div id="tripPickerResults"></div>
    `;

    function renderPickerResults(kw = "") {
      const q = kw.trim().toLowerCase();

      // FR-09 Smart Replacement & Weight-Savings Analysis mode
      if (mode === "replace" && replaceItemId && REC) {
        const m = computeActivePackMetrics(pack);
        const curRow = m.rows.find((r) => r.id === replaceItemId);
        if (curRow) {
          const suggestions = REC.suggestReplacements(curRow, state.personalGear, catalogGears, pack.budget)
            .filter((s) => !q || `${s.name} ${s.brand} ${s.note}`.toLowerCase().includes(q));
          document.getElementById("tripPickerResults").innerHTML = `
            <div class="compare-analysis-box" style="margin-bottom:10px;">
              <strong>当前装备：</strong>${escapeHTML(curRow.gear.name)}（单重 ${formatWeight(curRow.unitWeightG)}）— 优先展示已拥有装备与轻量化减重方案：
            </div>
            <div class="picker-grid">
              ${suggestions
                .map((s) => {
                  const attr = s.type === "personal" ? `data-pick-personal="${s.id}"` : `data-pick-catalog="${s.id}"`;
                  const gearObj = s.personalGear || s.catalogGear;
                  return `
                    <button type="button" class="picker-item" ${attr} style="flex-direction:column;align-items:stretch;">
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                        <span class="replace-tier-badge">${escapeHTML(s.tierLabel)}</span>
                        <span class="num" style="font-size:12px;font-weight:700;color:var(--primary);">${formatWeight(s.weightG)}</span>
                      </div>
                      <div class="brand-inline-cell" style="margin-top:4px;">
                        ${gearPhotoHTML(gearObj, "mini")}
                        <div>
                          <strong style="font-size:13px;">${escapeHTML(s.name)}</strong>
                          <div style="font-size:11.5px;color:var(--ink-muted);">${escapeHTML(s.brand)}</div>
                        </div>
                      </div>
                      <div style="font-size:11.5px;color:var(--ink-secondary);margin-top:4px;">${escapeHTML(s.note)}</div>
                    </button>`;
                })
                .join("")}
            </div>
          `;
          return;
        }
      }

      const pFiltered = ownedPersonal.filter((g) =>
        !q || `${g.name} ${g.brand} ${g.size}`.toLowerCase().includes(q)
      );
      const cFiltered = catalogGears.filter((g) =>
        !q || `${g.name} ${g.brand} ${getCategoryLabel(g.category)}`.toLowerCase().includes(q)
      );

      document.getElementById("tripPickerResults").innerHTML = `
        <div class="picker-section-title">★ 我的已拥有装备（优先复用 · ${pFiltered.length} 件）</div>
        ${
          pFiltered.length
            ? `<div class="picker-grid">
                ${pFiltered
                  .map(
                    (g) => `
                  <button type="button" class="picker-item" data-pick-personal="${g.id}">
                    <div class="brand-inline-cell">
                      ${gearPhotoHTML(g, "mini")}
                      <div>
                        <strong style="font-size:13px;">${escapeHTML(g.name)}</strong>
                        <div style="font-size:11.5px;color:var(--ink-muted);">${escapeHTML(g.brand)}${g.size ? ` · ${escapeHTML(g.size)}` : ""}</div>
                      </div>
                    </div>
                    <span class="num" style="font-size:12px;color:var(--ok);font-weight:600;">${formatWeight(g.actualWeight)}</span>
                  </button>`
                  )
                  .join("")}
              </div>`
            : `<p style="font-size:12.5px;color:var(--ink-muted);margin:0 0 8px;">暂无匹配的已拥有个人装备</p>`
        }

        <div class="picker-section-title">公共装备库（${cFiltered.length} 件）</div>
        <div class="picker-grid">
          ${cFiltered
            .map(
              (g) => `
            <button type="button" class="picker-item" data-pick-catalog="${g.id}">
              <div class="brand-inline-cell">
                ${gearPhotoHTML(g, "mini")}
                <div>
                  <strong style="font-size:13px;">${escapeHTML(g.name)}</strong>
                  <div style="font-size:11.5px;color:var(--ink-muted);">${escapeHTML(g.brand)}</div>
                </div>
              </div>
              <span class="num" style="font-size:12px;color:var(--primary);font-weight:600;">${formatWeight(g.weight?.value)}</span>
            </button>`
            )
            .join("")}
        </div>
      `;
    }

    renderPickerResults("");
    document.getElementById("tripPickerSearch").addEventListener("input", (e) => {
      renderPickerResults(e.target.value);
    });

    body.onclick = (e) => {
      const pBtn = e.target.closest("[data-pick-personal]");
      const cBtn = e.target.closest("[data-pick-catalog]");
      if (!pBtn && !cBtn) return;

      const pMap = getPersonalMap();
      const cMap = getCatalogMap();
      let newItem;
      if (pBtn) {
        const pg = pMap.get(pBtn.dataset.pickPersonal);
        const cat = pg?.gearId ? cMap.get(pg.gearId) : null;
        newItem = PL.makePackItemFromGear({ catalogGear: cat, personalGear: pg, status: "ready" });
      } else {
        const cat = cMap.get(cBtn.dataset.pickCatalog);
        const owned = PG.findOwnedInstanceByGearId(state.personalGear, cat.id);
        newItem = PL.makePackItemFromGear({ catalogGear: cat, personalGear: owned });
      }

      closeModal("tripPickerModal");
      if (state.pendingPicker?.mode === "replace" && state.pendingPicker.replaceItemId) {
        const idx = pack.items.findIndex((i) => i.id === state.pendingPicker.replaceItemId);
        if (idx >= 0) {
          pack.items[idx] = {
            ...newItem,
            id: pack.items[idx].id,
            carryType: pack.items[idx].carryType
          };
          saveState();
          updateStaticCountsAndBadges();
          renderPack();
          showToast(`已替换为「${newItem.nameSnapshot}」`);
        }
      } else {
        initiateMergeIntoActivePack([newItem], newItem.nameSnapshot);
      }
      state.pendingPicker = null;
    };

    openModal("tripPickerModal");
  }

  function createNewPack() {
    const name = prompt("给新的徒步行程起个名字（例如：国庆武功山露营、周末清凉峰）：", `新行程 ${state.packs.length + 1}`);
    if (name === null) return;
    const trimmed = name.trim();
    if (!trimmed) return;

    const newPack = PL.createTripPack({ name: trimmed });
    state.packs.push(newPack);
    state.activePackId = newPack.id;
    saveState();
    updateStaticCountsAndBadges();
    renderPack();
    showToast(`已新建行程「${trimmed}」`);
  }

  function renameActivePack() {
    const pack = getActivePack();
    if (!pack) return;
    const name = prompt("输入新的行程名称：", pack.name);
    if (name === null) return;
    const trimmed = name.trim();
    if (!trimmed) return;
    pack.name = trimmed;
    saveState();
    renderPack();
    showToast(`已重命名为「${trimmed}」`);
  }

  function duplicateActivePack() {
    const pack = getActivePack();
    if (!pack) return;
    const copy = PL.duplicateTripPack(pack);
    state.packs.push(copy);
    state.activePackId = copy.id;
    saveState();
    updateStaticCountsAndBadges();
    renderPack();
    showToast(`已复制行程「${copy.name}」`);
  }

  function deleteActivePack() {
    if (state.packs.length <= 1) {
      showToast("至少保留一个行程，如需重置请点「清空装备」");
      return;
    }
    const pack = getActivePack();
    if (!pack) return;
    if (!confirm(`确定要删除行程「${pack.name}」吗？（不会影响你的个人装备库）`)) return;

    state.packs = state.packs.filter((p) => p.id !== pack.id);
    state.activePackId = state.packs[0].id;
    saveState();
    updateStaticCountsAndBadges();
    renderPack();
    renderCatalog();
    showToast(`已删除「${pack.name}」`);
  }

  function renderPackTabs() {
    const wrap = document.getElementById("packTabs");
    wrap.innerHTML = state.packs
      .map((p) => {
        const count = (p.items || [])
          .filter((i) => i.status !== "excluded")
          .reduce((s, i) => s + (i.qty || 1), 0);
        const active = p.id === state.activePackId ? "active" : "";
        return `
          <button class="pack-tab ${active}" data-switch-pack="${p.id}">
            <span>${escapeHTML(p.name)}</span>
            <span class="pack-tab-count">${count}</span>
          </button>`;
      })
      .join("");

    document.getElementById("deletePackBtn").disabled = state.packs.length <= 1;
  }

  function syncTripMetaAndConsumablesUI(pack, m) {
    document.getElementById("tripDateInput").value = pack.tripDate || "";
    document.getElementById("tripDaysInput").value = pack.days || 2;
    document.getElementById("tripLodgingInput").value = pack.lodging || "camp";
    document.getElementById("tripTargetKgInput").value = pack.targetWeightG
      ? Number((pack.targetWeightG / 1000).toFixed(2))
      : 8;
    document.getElementById("tripMinTempInput").value = pack.minTempC ?? "";
    document.getElementById("tripMaxTempInput").value = pack.maxTempC ?? "";
    document.getElementById("tripRainInput").value = pack.rainRisk || "medium";
    document.getElementById("tripWindInput").value = pack.windLevel || "medium";
    document.getElementById("tripNotesInput").value = pack.notes || "";

    const tempStr =
      pack.minTempC !== null && pack.minTempC !== undefined
        ? `${pack.minTempC}°C${pack.maxTempC !== null && pack.maxTempC !== undefined ? `～${pack.maxTempC}°C` : ""}`
        : "温度未设";
    document.getElementById("tripMetaBrief").textContent =
      `${pack.tripDate || "未定日期"} · ${pack.days || 2} 天 · ${LODGING_LABELS[pack.lodging] || "露营"} · ${tempStr}`;

    const c = pack.consumables || { waterMl: 0, foodG: 0, fuelG: 0, otherG: 0 };
    document.getElementById("consWaterMl").value = c.waterMl || 0;
    document.getElementById("waterPlan").value = pack.waterPlan || "";
    const confirmed = document.getElementById("waterConfirmed");
    confirmed.disabled = !(c.waterMl > 0);
    confirmed.checked = !confirmed.disabled && pack.waterConfirmedMl === c.waterMl;
    document.getElementById("consFoodG").value = c.foodG || 0;
    document.getElementById("consFuelG").value = c.fuelG || 0;
    document.getElementById("consOtherG").value = c.otherG || 0;
    document.getElementById("quickConsumablesTotal").textContent = `小计 ${formatWeight(m.quickConsumables.totalG)}`;
  }

  function renderTripRequirementsCard(pack, m) {
    const card = document.getElementById("tripRequirementsCard");
    if (!card || !REQ) return;

    const report = REQ.evaluateTripRequirements(pack, m, state.personalGear, getCatalogMap());
    const { packed, total } = PL.packingProgress(pack.items);
    const target = m.targetWeightG ? " / " + m.targetWeightG / 1000 + " kg" : "";
    const pending = report.requiredTotal - report.requiredSatisfied;
    document.getElementById("quickName").textContent = pack.name;
    document.getElementById("mobilePackSummary").innerHTML = `
      <div class="quick-metrics">
        <span>出发负重<strong class="${m.isOverTarget ? "danger-text" : ""}">${W.formatKg(m.packWeightG)}${target}</strong></span>
        <span>已装包<strong>${packed} / ${total} 件</strong></span>
      </div>
      <progress value="${packed}" max="${total || 1}" aria-label="装包进度"></progress>
      ${!m.isWeightComplete || m.unallocatedG ? "<small>重量或分摊待确认</small>" : ""}
      <button data-show-checks>${pending ? pending + " 项必需项待处理" : "必需项已确认"} · 查看检查 ›</button>`;
    const visibleItems = report.results.filter((r) => r.applicable);

    card.innerHTML = `
      <div class="req-header">
        <div>
          <h3>装备缺失与安全检查 · 准备进度 <span class="num" style="color:var(--primary);">${report.readinessPct}%</span></h3>
        </div>
        <div class="req-summary-pills">
          <span class="meta-chip">必需满足 ${report.requiredSatisfied}/${report.requiredTotal}</span>
          ${report.requiredMissingCount > 0 ? `<span class="meta-chip meta-chip-warn">缺少必需 ${report.requiredMissingCount} 项</span>` : ""}
          ${report.requiredConfirmCount > 0 ? `<span class="meta-chip meta-chip-warn">待确认/待购 ${report.requiredConfirmCount} 项</span>` : ""}
          <span class="meta-chip">推荐 ${report.recommendedSatisfied}/${report.recommendedTotal}</span>
        </div>
      </div>
      <div class="req-progress-track">
        <div class="req-progress-fill" style="width:${report.readinessPct}%"></div>
      </div>
      <div class="req-grid">
        ${visibleItems
          .map((item) => {
            let actionBtn = "";
            if (item.status === "owned_not_in_pack" && item.ownedSuggestions.length > 0) {
              actionBtn = `<button type="button" class="btn btn-primary btn-xs" data-req-add-owned="${item.ownedSuggestions[0].id}">+ 加入我的装备</button>`;
            } else if (item.status === "missing" && !item.isConsumableCheck) {
              actionBtn = `<button type="button" class="btn btn-outline btn-xs" data-req-pick-open="1">+ 去挑选</button>`;
            }
            return `
              <div class="req-row ${item.statusMeta.cls}">
                <div style="min-width:0;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:3px;">
                    <span class="req-status-badge">${item.statusMeta.icon} ${escapeHTML(item.statusMeta.label)}</span>
                    <strong style="font-size:13px;">${escapeHTML(item.name)}</strong>
                    <span style="font-size:11px;color:var(--ink-muted);">${escapeHTML(REQ.PRIORITY_LABELS[item.priority])}</span>
                  </div>
                  <div style="font-size:12px;color:var(--ink-secondary);">${escapeHTML(item.detail)}</div>
                </div>
                ${actionBtn}
              </div>`;
          })
          .join("")}
      </div>
      <p class="req-safety-note">
        安全提示：准备进度仅统计适用必需项中已明确满足的条目（待确认/待购买项不计入）；装备齐全不等同于线路安全可行，请务必结合实时天气、路况与个人体能决策。
      </p>
    `;
  }

  // ---------- FR-10: Multi-Person Shared Gear Splitting UI ----------
  function renderTeamSplitCard(pack, m) {
    const card = document.getElementById("teamSplitCard");
    if (!card || !SH) return;
    const team = SH.normalizeMembers(pack.teamMembers);
    const calc = SH.calculateTeamLoads(m.activeRows, team, m.quickConsumables.totalG);

    card.innerHTML = `
      <div class="team-split-head">
        <div>
          <strong>多人装备分摊（FR-10）</strong>
          <span style="font-size:12px;color:var(--ink-muted);margin-left:8px;">
            当前队伍 ${team.length} 人 · 摘要与模拟按本人分摊后计算 · 共享装备总重 ${formatWeight(calc.totalSharedG)}${calc.totalUnallocatedG > 0 ? ` · <span style="color:var(--warn);font-weight:600;">⚠ 未分配 ${formatWeight(calc.totalUnallocatedG)}</span>` : ""}
          </span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline btn-xs" id="addTeamMemberBtn">+ 添加同行成员</button>
          ${team.length > 1 ? `<button type="button" class="btn btn-ghost btn-xs danger-text" id="removeLastMemberBtn">移除末位成员</button>` : ""}
        </div>
      </div>
      ${
        team.length > 1
          ? `<div class="team-member-cards">
              ${calc.memberLoads
                .map(
                  (ml) => `
                <div class="member-load-card">
                  <div class="member-load-head">
                    <strong>${escapeHTML(ml.member.name)}</strong>
                    <span class="num" style="font-weight:700;color:var(--primary);">出发 ${W.formatKg(ml.packWeightG)}</span>
                  </div>
                  <div style="font-size:11.5px;color:var(--ink-secondary);">
                    个人基础 ${formatWeight(ml.personalBaseG)} · 共享分摊 ${formatWeight(ml.sharedCarryG)} · 消耗 ${formatWeight(ml.consumableG)}
                  </div>
                  ${ml.sharedItems.length ? `<div style="font-size:11px;color:var(--ink-muted);margin-top:4px;">分摊：${ml.sharedItems.map((si) => `${escapeHTML(si.name)} (${si.grams}g)`).join("、")}</div>` : ""}
                </div>`
                )
                .join("")}
            </div>`
          : `<p style="margin:0;font-size:12.5px;color:var(--ink-muted);">当前为单人行程。点击右上角「+ 添加同行成员」后，可在下方表格点击任意装备的「分摊」按钮进行平均/手动按克分配（如帐篷主体与帐杆拆分）。</p>`
      }
    `;

    document.getElementById("addTeamMemberBtn").addEventListener("click", () => {
      const name = prompt("输入同行队友昵称（例如：成员 B / 小王）：", `成员 ${String.fromCharCode(65 + team.length)}`);
      if (!name || !name.trim()) return;
      pack.teamMembers = [...team, { id: `m-${Date.now()}`, name: name.trim() }];
      saveState();
      renderPack();
    });

    const remBtn = document.getElementById("removeLastMemberBtn");
    if (remBtn) {
      remBtn.addEventListener("click", () => {
        if (team.length <= 1) return;
        pack.teamMembers = team.slice(0, -1);
        saveState();
        renderPack();
      });
    }
  }

  function openSharedSplitModal(itemId) {
    const pack = getActivePack();
    if (!pack || !SH) return;
    const team = SH.normalizeMembers(pack.teamMembers);
    if (team.length < 2) {
      showToast("请先在「多人装备分摊」面板添加至少 1 位同行成员");
      return;
    }
    const m = computeActivePackMetrics(pack);
    const row = m.rows.find((r) => r.id === itemId);
    const item = pack.items.find((i) => i.id === itemId);
    if (!row || !item) return;

    if (row.subtotalWeightG === null) return showToast("请先补充重量，再进行分摊");
    const totalW = row.subtotalWeightG;
    const curSplit = item.sharedSplit || { enabled: true, mode: "equal", allocations: {}, assignedTo: team[0].id };
    const resolved = SH.buildSplitAllocations(curSplit, team, totalW);

    const body = document.getElementById("sharedSplitBody");
    body.innerHTML = `
      <p style="margin:0 0 12px;font-size:13.5px;color:var(--ink-secondary);">
        装备：<strong>${escapeHTML(row.gear.name)}</strong> · 总重 <strong class="num">${formatWeight(totalW)}</strong>
      </p>
      <div class="custom-form">
        <label class="checkbox-row">
          <input type="checkbox" id="splitEnabledChk" ${curSplit.enabled !== false ? "checked" : ""} />
          <span>启用多人共享分摊（关闭则全额归属「${escapeHTML(team[0].name)}」）</span>
        </label>
        <label>
          分摊方式
          <select id="splitModeSel">
            <option value="equal" ${resolved.mode === "equal" ? "selected" : ""}>平均分摊</option>
            <option value="manual" ${resolved.mode === "manual" ? "selected" : ""}>手动按克分配（如拆帐篷主体/帐杆）</option>
            <option value="assign" ${resolved.mode === "assign" ? "selected" : ""}>指定单人全额携带</option>
          </select>
        </label>
        <div id="splitAssignWrap" class="${resolved.mode === "assign" ? "" : "hidden"}">
          <label>指定携带成员
            <select id="splitAssignSel">
              ${team.map((tm) => `<option value="${tm.id}" ${resolved.assignedTo === tm.id ? "selected" : ""}>${escapeHTML(tm.name)}</option>`).join("")}
            </select>
          </label>
        </div>
        <div id="splitManualWrap" class="${resolved.mode === "manual" ? "" : "hidden"}">
          ${team
            .map(
              (tm) => `
            <label style="margin-bottom:6px;">
              ${escapeHTML(tm.name)} 承担重量 (g)
              <input type="number" min="0" max="${totalW}" data-split-member="${tm.id}" value="${resolved.allocations[tm.id] || 0}" />
            </label>`
            )
            .join("")}
          <div id="splitLiveHint" style="font-size:12px;color:var(--ink-secondary);"></div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-ghost" data-close="sharedSplitModal">取消</button>
          <button type="button" class="btn btn-primary" id="saveSplitBtn">保存分摊方案</button>
        </div>
      </div>
    `;

    const modeSel = document.getElementById("splitModeSel");
    const assignWrap = document.getElementById("splitAssignWrap");
    const manualWrap = document.getElementById("splitManualWrap");
    const hintEl = document.getElementById("splitLiveHint");

    function updateHint() {
      const allocs = {};
      body.querySelectorAll("[data-split-member]").forEach((inp) => {
        allocs[inp.dataset.splitMember] = Number(inp.value) || 0;
      });
      const v = SH.validateSplit(allocs, totalW);
      if (!v.valid) {
        hintEl.style.color = "var(--danger)";
        hintEl.textContent = `⚠ ${v.error}`;
      } else if (v.warning) {
        hintEl.style.color = "var(--warn)";
        hintEl.textContent = `⚠ ${v.warning}`;
      } else {
        hintEl.style.color = "var(--ok)";
        hintEl.textContent = `✓ 已完整分配 ${v.allocatedG}g / ${totalW}g`;
      }
      return { allocs, v };
    }

    modeSel.addEventListener("change", () => {
      assignWrap.classList.toggle("hidden", modeSel.value !== "assign");
      manualWrap.classList.toggle("hidden", modeSel.value !== "manual");
      if (modeSel.value === "manual") updateHint();
    });
    body.querySelectorAll("[data-split-member]").forEach((inp) => inp.addEventListener("input", updateHint));
    if (resolved.mode === "manual") updateHint();

    document.getElementById("saveSplitBtn").addEventListener("click", () => {
      const enabled = document.getElementById("splitEnabledChk").checked;
      if (!enabled) {
        item.sharedSplit = null;
      } else {
        const mode = modeSel.value;
        if (mode === "manual") {
          const { allocs, v } = updateHint();
          if (!v.valid) {
            showToast(`⚠ ${v.error}`);
            return;
          }
          item.sharedSplit = { enabled: true, mode: "manual", allocations: allocs };
        } else if (mode === "assign") {
          item.sharedSplit = { enabled: true, mode: "assign", assignedTo: document.getElementById("splitAssignSel").value };
        } else {
          item.sharedSplit = { enabled: true, mode: "equal" };
        }
      }
      saveState();
      closeModal("sharedSplitModal");
      renderPack();
      showToast("已更新多人分摊方案");
    });

    openModal("sharedSplitModal");
  }

  function renderPack() {
    renderPackTabs();
    const pack = getActivePack();
    const m = computeActivePackMetrics(pack);
    if (quickPackId !== pack.id) {
      quickPackId = pack.id;
      editingRow = null;
      document.getElementById("unfinishedOnly").setAttribute("aria-pressed", "false");
      document.getElementById("packMoreBtn").setAttribute("aria-expanded", "false");
      document.getElementById("packTools").classList.remove("expanded");
    }
    syncTripMetaAndConsumablesUI(pack, m);
    renderTripRequirementsCard(pack, m);
    renderTeamSplitCard(pack, m);

    if (pack3dViewer) {
      pack3dViewer.setPackRows(m.packingRows, m.unallocatedG);
    } else if (document.getElementById("packFallback")) ensurePack3DViewer();

    // 4 KPI Cards (FR-05)
    document.getElementById("packBaseWeight").textContent = W.formatKg(m.baseWeightG);
    document.getElementById("packWeightTier").textContent = W.getWeightTierText(
      m.baseWeightG,
      m.totalCarryWeightG
    );

    document.getElementById("packDepartWeight").textContent = W.formatKg(m.packWeightG);
    const targetCard = document.getElementById("packWeightTargetCard");
    const targetBar = document.getElementById("packTargetBar");
    const targetHint = document.getElementById("packTargetHint");
    targetCard.classList.toggle("dash-metric-over", m.isOverTarget);

    if (m.targetWeightG) {
      const pct = Math.min(100, Math.round((m.packWeightG / m.targetWeightG) * 100));
      targetBar.style.width = `${pct}%`;
      targetBar.classList.toggle("over", m.isOverTarget);
      targetHint.textContent = m.isOverTarget
        ? `⚠ 超出目标 ${formatWeight(m.overTargetG)}（目标 ${W.formatKg(m.targetWeightG)}）`
        : `目标 ${W.formatKg(m.targetWeightG)} · 剩余余量 ${formatWeight(m.targetWeightG - m.packWeightG)}`;
    } else {
      targetBar.style.width = "0%";
      targetHint.textContent = "未设置目标负重";
    }

    document.getElementById("packTotalWeight").textContent = W.formatKg(m.totalCarryWeightG);
    document.getElementById("packCarrySplit").textContent =
      `穿戴 ${formatWeight(m.wornWeightG)} · 消耗品 ${formatWeight(m.consumableWeightG)}`;

    document.getElementById("packTotalPrice").textContent = formatPrice(m.totalPrice);
    document.getElementById("packOwnedSummary").textContent =
      `已装包 ${m.packedCount} · 已准备 ${m.readyCount} · 待购 ${m.wishlistCount}${m.excludedItemCount ? ` · 不携带 ${m.excludedItemCount}` : ""}`;

    // Completeness badge (FR-05 6.35)
    const compBadge = document.getElementById("weightCompletenessBadge");
    compBadge.classList.toggle("incomplete", !m.isWeightComplete || m.unallocatedG > 0);
    compBadge.textContent = m.isWeightComplete
      ? `重量完整度 ${m.weightCompletenessPct}%`
      : `⚠ 重量统计不完整（${m.unknownWeightCount} 项未知 · ${m.weightCompletenessPct}%）`;

    if (m.unallocatedG) compBadge.textContent += ` · 尚有 ${formatWeight(m.unallocatedG)} 未分配`;

    // Category Weight Breakdown Bar
    const barEl = document.getElementById("weightBar");
    const legendEl = document.getElementById("weightLegend");
    if (m.baseWeightG === 0) {
      barEl.innerHTML = "";
      legendEl.innerHTML = `<span style="color:var(--ink-muted)">添加「基础背负」装备后自动展示各类别重量占比</span>`;
    } else {
      const entries = Object.entries(m.baseByCat).sort((a, b) => b[1] - a[1]);
      barEl.innerHTML = entries
        .map(([cat, w]) => {
          const pct = (w / m.baseWeightG) * 100;
          return `<div class="weight-seg" style="width:${pct.toFixed(1)}%; background:${CATEGORY_COLORS[cat] || "#888"}" title="${getCategoryLabel(cat)} ${formatWeight(w)}"></div>`;
        })
        .join("");
      legendEl.innerHTML = entries
        .map(([cat, w]) => {
          const pct = Math.round((w / m.baseWeightG) * 100);
          return `
            <span class="legend-item">
              <span class="legend-dot" style="background:${CATEGORY_COLORS[cat] || "#888"}"></span>
              ${escapeHTML(getCategoryLabel(cat))} ${pct}% (${formatWeight(w)})
            </span>`;
        })
        .join("");
    }

    const tableWrap = document.getElementById("packTableWrap");
    const onlyPending = document.getElementById("unfinishedOnly").getAttribute("aria-pressed") === "true";
    if (!m.rows.length) {
      tableWrap.innerHTML = `
        <div class="empty-state">
          <h3>「${escapeHTML(pack.name)}」还没有装备</h3>
          <p>可以从「线路清单」一键导入整套方案，从你的个人装备库直接勾选，或点下方按钮快速添加。</p>
          <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" id="emptyGoTrails">从线路生成</button>
            <button class="btn btn-outline btn-sm" id="emptyPickGear">+ 从个人库/装备库添加</button>
          </div>
        </div>
      `;
      document.getElementById("emptyGoTrails").addEventListener("click", () => switchView("trails"));
      document.getElementById("emptyPickGear").addEventListener("click", () => openTripPickerModal({ mode: "add" }));
      return;
    }

    tableWrap.innerHTML = `
      <table class="pack-table">
        <thead>
          <tr>
            <th>装备</th>
            <th>携带分类</th>
            <th>准备状态</th>
            <th>数量</th>
            <th>单件重量（点击可覆盖）</th>
            <th>小计重量</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          ${m.rows
            .map((r) => {
              const srcMeta = WEIGHT_SOURCE_LABELS[r.weightSource] || WEIGHT_SOURCE_LABELS.unknown;
              const personalBadge = r.personal
                ? `<span class="tag-owned" style="margin-left:4px;">我的装备${r.personal.size ? `·${escapeHTML(r.personal.size)}` : ""}</span>`
                : "";
              const statusOpts = V.VALID_PACK_ITEM_STATUS.map(
                (st) =>
                  `<option value="${st}" ${r.status === st ? "selected" : ""}>${escapeHTML(V.PACK_ITEM_STATUS_LABELS[st])}</option>`
              ).join("");
              return `
                <tr class="${r.isExcluded ? "row-excluded" : ""} ${editingRow === r.id ? "editing" : ""} ${onlyPending && (r.isExcluded || r.status === "packed") ? "quick-filtered" : ""}">
                  <td>
                    <div class="pack-mobile compact-row">
                      <button data-pack-edit="${escapeHTML(r.id)}" aria-expanded="${editingRow === r.id}">
                        <strong>${escapeHTML(r.gear.name)}</strong>
                        <small>× ${r.qty} · ${r.isExcluded ? "不计重" : r.subtotalWeightG === null ? "重量未知" : r.subtotalWeightG + " g"}${r.carriedG !== r.subtotalWeightG ? " · 本人 " + r.carriedG + " g" : ""} · ${escapeHTML(V.PACK_ITEM_STATUS_LABELS[r.status] || "待确认")} ${editingRow === r.id ? "▴" : "▾"}</small>
                      </button>
                      <button data-pack-toggle="${escapeHTML(r.id)}" aria-label="装包：${escapeHTML(r.gear.name)}" aria-pressed="${r.status === "packed"}" ${r.isExcluded ? "disabled" : ""}>
                        ${r.isExcluded ? "不带" : r.status === "packed" ? "✓ 已装" : "装包"}
                      </button>
                    </div>
                    <div class="brand-inline-cell">
                      ${gearPhotoHTML(r.gear, "mini")}
                      <div>
                        <strong ${r.catalog ? `style="cursor:pointer;" data-action="detail" data-id="${r.catalog.id}"` : ""}>${escapeHTML(r.gear.name)}</strong>
                        ${personalBadge}
                        <div class="inline-brand-meta" style="font-size:12px; color:var(--ink-muted);">
                          ${brandLogo(r.gear.brand, "xs")}<span>${escapeHTML(r.gear.brand)} · ${escapeHTML(getCategoryLabel(r.gear.category))}</span>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <select class="status-select carry-select carry-${r.carryType}" data-pack-carry="${r.id}">
                      <option value="base" ${r.carryType === "base" ? "selected" : ""}>基础背负</option>
                      <option value="worn" ${r.carryType === "worn" ? "selected" : ""}>穿戴在身</option>
                      <option value="consumable" ${r.carryType === "consumable" ? "selected" : ""}>消耗品</option>
                    </select>
                  </td>
                  <td>
                    <select class="status-select" data-pack-status="${r.id}">
                      ${statusOpts}
                    </select>
                  </td>
                  <td>
                    <div class="qty-control">
                      <button class="qty-btn" data-qty-delta="-1" data-item-id="${r.id}">−</button>
                      <span class="num">${r.qty}</span>
                      <button class="qty-btn" data-qty-delta="1" data-item-id="${r.id}">+</button>
                    </div>
                  </td>
                  <td class="num">
                    <button type="button" class="btn btn-ghost btn-xs" data-override-weight="${r.id}" title="点击手动覆盖该行程单件重量">
                      ${formatWeight(r.unitWeightG)}
                      <span class="weight-src-tag ${srcMeta.cls}">${srcMeta.text}</span>
                    </button>
                  </td>
                  <td class="num">${r.isExcluded ? "不计入" : formatWeight(r.subtotalWeightG)}
                    ${!r.isExcluded && r.carriedG !== r.subtotalWeightG ? `<small>本人 ${formatWeight(r.carriedG)}</small>` : ""}
                  </td>
                  <td>
                    <div class="table-row-actions">
                      <button class="btn btn-ghost btn-xs" data-pack-split="${r.id}" ${r.carryType === "worn" ? "disabled" : ""}>${r.carryType === "worn" ? "不分摊" : r.sharedSplit?.enabled ? "已分摊" : "分摊"}</button>
                      <button class="btn btn-ghost btn-xs" data-pack-replace="${r.id}">替换</button>
                      <button class="btn btn-ghost btn-xs danger-text" data-pack-remove="${r.id}">移除</button>
                    </div>
                  </td>
                </tr>`;
            })
            .join("")}
        </tbody>
      </table>
      ${onlyPending && !m.activeRows.some(row => row.status !== "packed") ? '<p class="pack-mobile quick-empty">没有未完成的装备，取消筛选可查看全部。</p>' : ""}
    `;
  }

  // ---------- Export (Markdown / JSON v0.3 / Print / Share Card PNG) ----------
  function exportPackMarkdown() {
    const pack = getActivePack();
    const m = computeActivePackMetrics(pack);
    if (!m.rows.length && m.quickConsumables.totalG === 0) {
      showToast("当前行程为空，请先添加装备");
      return;
    }

    const reqReport = REQ.evaluateTripRequirements(pack, m, state.personalGear, getCatalogMap());
    const md = EXP.buildTripMarkdown({
      pack,
      metrics: m,
      reqReport,
      lodgingLabels: LODGING_LABELS,
      statusLabels: V.PACK_ITEM_STATUS_LABELS,
      formatWeight,
      formatKg: W.formatKg
    });

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(md)
        .then(() => showToast("已复制 Markdown 行程清单（含缺失检查）到剪贴板！"))
        .catch(() => fallbackCopy(md));
    } else {
      fallbackCopy(md);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    showToast("已复制 Markdown 清单到剪贴板");
  }

  function exportBackupJSON() {
    const payload = {
      app: "TrailGear",
      schemaVersion: S.BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      ...S.snapshot(state)
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `trailgear-v061-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已下载备份（格式 v${S.BACKUP_VERSION}，含已保存的 GPX 原文）`);
  }

  function handleImportBackupJSON(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const check = EXP.validateBackupPayload(parsed);
        if (!check.valid) {
          showToast(`⚠ 备份校验失败：${check.errors[0]}（现有数据未受影响）`);
          return;
        }

        let incoming;
        if (check.version !== "0.2") {
          incoming = {
            ...parsed,
            packingLists: parsed.packingLists.map(p => ({ ...PL.createTripPack(p), ...p }))
          };
        } else {
          const tmpStore = new Map();
          tmpStore.set(S.LEGACY_KEYS.PACKS_V2, JSON.stringify(parsed.packs));
          tmpStore.set(S.LEGACY_KEYS.CUSTOM_GEARS_V1, JSON.stringify(parsed.customGears || []));
          tmpStore.set(S.LEGACY_KEYS.ACTIVE_PACK_V2, JSON.stringify(parsed.activePackId || null));
          const tmpAdapter = S.createStorageAdapter({
            getItem: (k) => (tmpStore.has(k) ? tmpStore.get(k) : null),
            setItem: (k, v) => tmpStore.set(k, String(v)),
            removeItem: (k) => tmpStore.delete(k)
          });
          const res = M.runMigrationIfNeeded(tmpAdapter, catalogGears);
          if (res.status === "failed") {
            showToast(`⚠ 旧版备份迁移失败：${res.error}`);
            return;
          }
          const migrated = tmpAdapter.loadAllV03();
          incoming = { personalGear: migrated.personalGear, packingLists: migrated.packingLists, activePackId: migrated.activePackId };
        }

        // Open Backup Import Mode & Conflict Strategy Modal (FR-11 6.72 - 6.73)
        const count = field => {
          const value = incoming[field];
          if (value === undefined) return "该版本未包含";
          return Array.isArray(value) ? value.length : Object.values(value).reduce((n, rows) => n + rows.length, 0);
        };
        const body = document.getElementById("backupImportBody");
        body.innerHTML = `
          <p style="margin:0 0 12px;font-size:13.5px;color:var(--ink-secondary);">
            已通过校验（v${escapeHTML(check.version)} 备份）：包含 <strong>${count("personalGear")}</strong> 件个人装备与 <strong>${incoming.packingLists.length}</strong> 个行程清单。<br>
            自定义线路：${count("customTrails")} · 历史价格：${count("priceHistory")} · 实测记录：${count("testLogs")}。<br>
            GPX 原文：${incoming.customTrails?.filter(t => t.originalGpx).length ?? "该版本未包含"}。旧版未包含的类别保留本地数据。
          </p>
          <div class="custom-form">
            <label>
              导入模式
              <select id="backupImportMode">
                <option value="merge" selected>合并导入（保留当前数据并并入备份）</option>
                <option value="overwrite">覆盖恢复（仅替换备份包含的类别）</option>
              </select>
            </label>
            <label id="backupConflictWrap">
              ID 重复时的冲突处理策略
              <select id="backupConflictStrategy">
                <option value="keep_local" selected>保留本地数据（不覆盖现有记录）</option>
                <option value="use_import">使用导入数据覆盖同 ID 记录</option>
                <option value="keep_both">保留两份（导入项生成新 ID）</option>
              </select>
            </label>
            <div class="form-actions">
              <button type="button" class="btn btn-ghost" data-close="backupImportModal">取消</button>
              <button type="button" class="btn btn-primary" id="confirmBackupImportBtn">确认恢复</button>
            </div>
          </div>
        `;

        const modeSel = document.getElementById("backupImportMode");
        const conflictWrap = document.getElementById("backupConflictWrap");
        modeSel.addEventListener("change", () => {
          conflictWrap.classList.toggle("hidden", modeSel.value === "overwrite");
        });

        document.getElementById("confirmBackupImportBtn").addEventListener("click", () => {
          const mode = modeSel.value;
          const next = { ...state };
          if (mode === "overwrite" && !confirm("将替换备份包含的本地记录，确定继续吗？")) return;
          const restored = mode === "overwrite" ? incoming : EXP.mergeBackupIntoState(
            S.snapshot(state), incoming, document.getElementById("backupConflictStrategy").value
          );
          for (const field of Object.keys(S.FIELDS)) {
            if (field === "customGear" || restored[field] === undefined) continue;
            next[field === "packingLists" ? "packs" : field] = restored[field];
          }
          if (!next.packs.length) next.packs = [PL.createTripPack({ name: "默认徒步行程" })];
          if (!next.packs.some(p => p.id === next.activePackId)) next.activePackId = next.packs[0].id;
          if (!saveState(next)) return;
          Object.assign(state, next);
          if (!getAllTrails().some(t => t.id === state.activeTerrainTrailId)) state.activeTerrainTrailId = "wugongshan";
          updateStaticCountsAndBadges();
          renderCompareTray();
          renderCatalog();
          if (state.activeView === "mygear") renderPersonalGearView();
          renderPack();
          closeModal("backupImportModal");
          showToast(
            mode === "overwrite"
              ? `覆盖恢复完成：${state.personalGear.length} 件个人装备，${state.packs.length} 个行程`
              : `合并导入完成：当前共 ${state.personalGear.length} 件个人装备，${state.packs.length} 个行程`
          );
        });

        openModal("backupImportModal");
      } catch {
        showToast("解析 JSON 文件失败，现有数据保持完整");
      }
    };
    reader.readAsText(file);
  }

  // ---------- Share Card Canvas PNG Renderer ----------
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function truncateCanvasText(ctx, text, maxWidth) {
    const str = String(text || "");
    if (ctx.measureText(str).width <= maxWidth) return str;
    let out = str;
    while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
      out = out.slice(0, -1);
    }
    return `${out}…`;
  }

  function renderShareCardCanvas() {
    const pack = getActivePack();
    const m = computeActivePackMetrics(pack);
    const rows = m.packingRows;
    const canvas = document.getElementById("shareCardCanvas");
    const ctx = canvas.getContext("2d");

    const isDark = state.shareTheme === "alpine";
    const palette = isDark
      ? {
          bg: "#15251f", card: "#1e332b", cardBorder: "#2d4a3f",
          ink: "#f4f3ee", inkSub: "#b8c7bf", inkMuted: "#879c92",
          accent: "#e8704c", accentBg: "rgba(232, 112, 76, 0.16)",
          barBg: "#2a4138", divider: "#2b453b"
        }
      : {
          bg: "#f6f5f0", card: "#ffffff", cardBorder: "#e2dfd5",
          ink: "#1b2420", inkSub: "#53605a", inkMuted: "#7b8781",
          accent: "#d95d39", accentBg: "#fbece7",
          barBg: "#eae7de", divider: "#ece9e0"
        };

    const W_CANVAS = 900;
    const P = 48;
    const rowH = 54;
    const headerH = 210;
    const kpiH = 116;
    const barBoxH = 110;
    const tableHeadH = 44;
    const footerH = 74;
    const rowsCount = Math.max(1, rows.length);
    const H = Math.max(1200, headerH + kpiH + barBoxH + tableHeadH + rowsCount * rowH + footerH + 72);

    const dpr = 2;
    canvas.width = W_CANVAS * dpr;
    canvas.height = H * dpr;
    canvas.style.width = "100%";
    canvas.style.height = "auto";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, W_CANVAS, H);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(0, 0, W_CANVAS, 8);

    ctx.fillStyle = palette.accentBg;
    roundRect(ctx, P, 40, 250, 32, 16);
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.font = '600 14px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText("▲ 山径装备志 · 行程配装", P + 16, 61);

    const dateLabel = `生成于 ${new Date().toLocaleDateString("zh-CN")}`;
    ctx.fillStyle = palette.inkMuted;
    ctx.font = '500 14px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(dateLabel, W_CANVAS - P - ctx.measureText(dateLabel).width, 61);

    ctx.fillStyle = palette.ink;
    ctx.font = '700 38px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(truncateCanvasText(ctx, pack.name, W_CANVAS - P * 2), P, 126);

    ctx.fillStyle = palette.inkSub;
    ctx.font = '500 17px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(
      `${pack.days || 2} 天 · ${LODGING_LABELS[pack.lodging] || "露营"} · 携带 ${rows.length} 项 · ${m.unallocatedG ? "未分配 " + formatWeight(m.unallocatedG) : W.getWeightTierText(m.baseWeightG, m.totalCarryWeightG)}`,
      P,
      162
    );

    const kpiY = 192;
    const gap = 16;
    const cardW = (W_CANVAS - P * 2 - gap * 2) / 3;
    const kpis = [
      { label: "基础重量 (Base Weight)", val: W.formatKg(m.baseWeightG), sub: `${m.baseWeightG} g · 不含穿戴与消耗品`, highlight: true },
      { label: "出发负重 (基础+消耗品)", val: W.formatKg(m.packWeightG), sub: `消耗品 ${formatWeight(m.consumableWeightG)} · 目标 ${m.targetWeightG ? W.formatKg(m.targetWeightG) : "未设"}` },
      { label: "总携行重 / 参考预算", val: W.formatKg(m.totalCarryWeightG), sub: `穿戴 ${formatWeight(m.wornWeightG)} · 预算 ${formatPrice(m.totalPrice)}` }
    ];

    kpis.forEach((k, idx) => {
      const x = P + idx * (cardW + gap);
      ctx.fillStyle = palette.card;
      ctx.strokeStyle = palette.cardBorder;
      ctx.lineWidth = 1.5;
      roundRect(ctx, x, kpiY, cardW, kpiH, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = palette.inkMuted;
      ctx.font = '500 13px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(k.label, x + 18, kpiY + 30);

      ctx.fillStyle = k.highlight ? palette.accent : palette.ink;
      ctx.font = '700 30px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(k.val, x + 18, kpiY + 72);

      ctx.fillStyle = palette.inkSub;
      ctx.font = '400 12px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(truncateCanvasText(ctx, k.sub, cardW - 32), x + 18, kpiY + 98);
    });

    const barY = kpiY + kpiH + 18;
    ctx.fillStyle = palette.card;
    ctx.strokeStyle = palette.cardBorder;
    roundRect(ctx, P, barY, W_CANVAS - P * 2, barBoxH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.inkMuted;
    ctx.font = '600 13px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText("基础背负 · 各类别重量占比", P + 20, barY + 28);

    const innerBarW = W_CANVAS - P * 2 - 40;
    const innerBarX = P + 20;
    const innerBarY = barY + 42;
    ctx.fillStyle = palette.barBg;
    roundRect(ctx, innerBarX, innerBarY, innerBarW, 14, 7);
    ctx.fill();

    const entries = Object.entries(m.baseByCat).sort((a, b) => b[1] - a[1]);
    if (m.baseWeightG > 0 && entries.length > 0) {
      ctx.save();
      roundRect(ctx, innerBarX, innerBarY, innerBarW, 14, 7);
      ctx.clip();
      let curX = innerBarX;
      entries.forEach(([cat, w]) => {
        const segW = (w / m.baseWeightG) * innerBarW;
        ctx.fillStyle = CATEGORY_COLORS[cat] || "#888";
        ctx.fillRect(curX, innerBarY, segW + 0.5, 14);
        curX += segW;
      });
      ctx.restore();

      let legX = innerBarX;
      const legY = barY + 84;
      ctx.font = '500 13px -apple-system, "PingFang SC", sans-serif';
      entries.forEach(([cat, w]) => {
        const pct = Math.round((w / m.baseWeightG) * 100);
        const label = `${getCategoryLabel(cat)} ${pct}%`;
        const tw = ctx.measureText(label).width;
        if (legX + tw + 26 > innerBarX + innerBarW) return;
        ctx.fillStyle = CATEGORY_COLORS[cat] || "#888";
        ctx.beginPath();
        ctx.arc(legX + 5, legY - 4, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.inkSub;
        ctx.fillText(label, legX + 16, legY);
        legX += tw + 30;
      });
    }

    const tableY = barY + barBoxH + 18;
    const tableH = tableHeadH + rowsCount * rowH + 12;
    ctx.fillStyle = palette.card;
    ctx.strokeStyle = palette.cardBorder;
    roundRect(ctx, P, tableY, W_CANVAS - P * 2, tableH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.inkMuted;
    ctx.font = '600 13px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText("装备 / 品牌", P + 20, tableY + 29);
    ctx.fillText("分类与属性", P + 460, tableY + 29);
    ctx.fillText("本人携带", P + 660, tableY + 29);
    ctx.fillText("状态", P + 742, tableY + 29);

    ctx.strokeStyle = palette.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(P + 16, tableY + tableHeadH);
    ctx.lineTo(W_CANVAS - P - 16, tableY + tableHeadH);
    ctx.stroke();

    rows.forEach((r, idx) => {
      const y = tableY + tableHeadH + idx * rowH;
      if (idx > 0) {
        ctx.strokeStyle = palette.divider;
        ctx.beginPath();
        ctx.moveTo(P + 16, y);
        ctx.lineTo(W_CANVAS - P - 16, y);
        ctx.stroke();
      }
      if (window.BrandLogos) {
        window.BrandLogos.drawBrandBadgeCanvas(ctx, r.gear.brand, P + 18, y + 12, 30);
      }
      const qtySuffix = r.qty > 1 ? ` ×${r.qty}` : "";
      ctx.fillStyle = palette.ink;
      ctx.font = '600 15px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(truncateCanvasText(ctx, `${r.gear.name}${qtySuffix}`, 380), P + 58, y + 24);

      ctx.fillStyle = palette.inkMuted;
      ctx.font = '400 12px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(truncateCanvasText(ctx, r.gear.brand, 380), P + 58, y + 43);

      ctx.fillStyle = palette.inkSub;
      ctx.font = '500 13px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(`${getCategoryLabel(r.gear.category)} · ${CARRY_TYPES[r.carryType]}`, P + 460, y + 33);

      ctx.fillStyle = palette.ink;
      ctx.font = '600 14px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(formatWeight(r.subtotalWeightG), P + 660, y + 33);

      ctx.fillStyle = palette.inkSub;
      ctx.font = '500 13px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(V.PACK_ITEM_STATUS_LABELS[r.status] || r.status || "快速计重", P + 742, y + 33);
    });

    const footY = H - 30;
    ctx.fillStyle = palette.inkMuted;
    ctx.font = '500 13px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText("山径装备志 · TrailGear — 智能装备管理与徒步配装决策", P, footY);
  }

  function openShareCardModal() {
    const m = computeActivePackMetrics();
    if (!m.activeRows.length) {
      showToast("当前行程为空，请先添加装备再生成长图");
      return;
    }
    openModal("shareCardModal");
    renderShareCardCanvas();
  }

  function downloadShareCardPNG() {
    const pack = getActivePack();
    const canvas = document.getElementById("shareCardCanvas");
    const link = document.createElement("a");
    const safeName = (pack?.name || "trip").replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, "_");
    link.download = `山径装备志-${safeName}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("已保存高清 PNG 清单长图！");
  }

  // ---------- v0.5: Purchase Decision Studio ----------
  function renderMultiPlans() {
    const wrap = document.getElementById("decPlanCards");
    if (!wrap || !DEC) return;
    const lodging = document.getElementById("decLodgingSel")?.value || "camp";
    const capRaw = document.getElementById("decBudgetCapInput")?.value;
    const budgetCap = capRaw === "" || capRaw === undefined ? null : Math.max(0, Number(capRaw));

    const objective = document.getElementById("decObjective").value;
    const plans = DEC.generateMultiPlanComparison({
      objective,
      lodging,
      budgetCap,
      personalGears: state.personalGear,
      catalogGears
    });
    const [budget, selected] = plans;
    const summary = document.getElementById("decSummary");
    summary.innerHTML = `
      ${budget.shortfall ? `<div class="budget-gap">
        <strong>按当前库补齐至少 ${formatPrice(budget.newSpendCny)}，还差 ${formatPrice(budget.shortfall)}</strong>
        <div>
          <button class="btn btn-outline btn-xs" data-jump="mygear">录入已有装备</button>
          <button class="btn btn-outline btn-xs" id="adjustBudget">调整预算</button>
        </div>
        <details><summary>试算免费借用后的支出</summary>
          <p>勾选可借到的装备，仅用于试算，不改变行程状态。</p>
          ${budget.items.filter(i => !i.isReusedOwned).map(i => `
            <label><input type="checkbox" value="${i.price}"> ${escapeHTML(i.slotLabel)} · ${formatPrice(i.price)}</label>
          `).join("")}
          <output id="borrowResult">预计新增支出 ${formatPrice(budget.newSpendCny)}</output>
        </details>
      </div>` : ""}
      ${budget.warnings.map(w => `<p class="card-score-warn">${escapeHTML(w)}</p>`).join("")}
      <p>重量包含装备和穿戴，不含行程中另加的水、食物及燃料。相同组合仅显示一次。</p>
    `;
    summary.querySelector("[data-jump]")?.addEventListener("click", () => switchView("mygear"));
    summary.querySelector("#adjustBudget")?.addEventListener("click", () => document.getElementById("decBudgetCapInput").focus());
    summary.onchange = () => {
      const saved = [...summary.querySelectorAll("input:checked")].reduce((sum, box) => sum + Number(box.value), 0);
      const spend = budget.newSpendCny - saved;
      document.getElementById("borrowResult").textContent = `预计新增支出 ${formatPrice(spend)} · ${spend > budgetCap ? "还差 " + formatPrice(spend - budgetCap) : "预算内"}`;
    };

    const unique = new Map();
    for (const plan of plans) {
      const key = JSON.stringify(plan.items.map(i => [i.slotId, i.personalGearId, i.gearId]));
      if (!unique.has(key) || (plan === selected && plan.withinBudget && plan.totalWeightG !== null)) {
        if (unique.has(key)) plan.label = "省钱复用 · " + plan.label;
        unique.set(key, plan);
      }
    }
    state.lastDecisionPlans = [...unique.values()];
    wrap.innerHTML = state.lastDecisionPlans
      .map((pl) => {
        const isFeatured = pl.id === "balanced";
        const deltaNote = pl.savedVsBudgetG > 0
          ? `较省钱方案减重 ${pl.savedVsBudgetG} g · 均摊 ¥${pl.costPer100gVsBudget}/100 g`
          : `复用 ${pl.reusedOwnedCount} 件已有装备`;
        const budgetBadge = !pl.complete ? "候选不足" : !pl.withinBudget ? "超预算参考" : budgetCap === null ? "不限预算" : "预算内";

        return `
          <div class="plan-card ${isFeatured ? "plan-featured" : ""}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong style="font-size:17px;">${escapeHTML(pl.label)}</strong>
              <span class="${pl.withinBudget ? "tag-owned" : "card-score-warn"}">${budgetBadge}</span>
            </div>
            <p style="margin:0;font-size:12.5px;color:var(--ink-muted);">${escapeHTML(pl.desc)}</p>
            <div class="plan-kpis">
              <div><span class="spec-label">基础背负</span><strong class="num" style="display:block;font-size:18px;">${W.formatKg(pl.baseWeightG)}</strong></div>
              <div><span class="spec-label">预计新增支出</span><strong class="num" style="display:block;font-size:18px;color:var(--primary);">${formatPrice(pl.newSpendCny)}</strong></div>
            </div>
            <small>总携行：${pl.totalWeightG === null ? "待确认" : W.formatKg(pl.totalWeightG)} · ${deltaNote}</small>
            <ul class="plan-item-list">
              ${pl.items
                .map(
                  (it) => `
                <li>
                  <span>${escapeHTML(it.slotLabel)}：${it.gearId ? `<button type="button" class="plan-source" data-action="detail" data-id="${escapeHTML(it.gearId)}">${escapeHTML(it.name)} ${evidenceBadge(findCatalogGearById(it.gearId))}</button>` : `<strong>${escapeHTML(it.name)}</strong> ${evidenceBadge(null)}`}${it.isReusedOwned ? ` <span class="tag-owned">复用</span>` : ""}</span>
                  <span class="num" style="white-space:nowrap;color:var(--ink-muted);">${formatWeight(it.weightG)} · ${it.isReusedOwned ? "¥0" : formatPrice(it.price)}</span>
                </li>`
                )
                .join("")}
            </ul>
            <button type="button" class="btn ${isFeatured ? "btn-primary" : "btn-outline"} btn-sm" data-apply-plan="${pl.id}" ${!pl.complete ? "disabled" : ""}>
              一键创建为我的行程
            </button>
          </div>
        `;
      })
      .join("");
  }

  function renderTripUpgradeRoadmap() {
    const wrap = document.getElementById("decUpgradeRoadmap");
    if (!wrap || !DEC) return;
    const pack = getActivePack();
    const m = computeActivePackMetrics(pack);
    const budget = Number(document.getElementById("decUpgradeBudgetInput")?.value || 0);

    if (!m.activeRows.length) {
      wrap.innerHTML = `<p style="font-size:13.5px;color:var(--ink-muted);margin:0;">当前激活行程「${escapeHTML(pack?.name || "")}」为空。请先在「线路清单」导入一套行程，即可自动计算最优减重升级路线。</p>`;
      return;
    }

    const opt = DEC.optimizeTripUpgrades({
      activeRows: m.activeRows,
      personalGears: state.personalGear,
      catalogGears,
      upgradeBudget: budget
    });
    state.lastUpgradeRoadmap = opt;

    if (!opt.selected.length) {
      wrap.innerHTML = `<p style="font-size:13.5px;color:var(--ok);margin:0;">✓ 在 ¥${budget.toLocaleString("zh-CN")} 预算内，当前行程「${escapeHTML(pack.name)}」已无性价比更高的减重替换项（可尝试调高升级预算查看进阶方案）。</p>`;
      return;
    }

    wrap.innerHTML = `
      <div class="compare-analysis-box" style="margin-bottom:12px;">
        <div style="font-size:13px;">当前分析行程：<strong>${escapeHTML(pack.name)}</strong></div>
        <div style="font-size:14px;margin-top:4px;">
          按最优「元/100g」推荐 <strong>${opt.selected.length}</strong> 项替换：累计减重 <strong class="num" style="color:var(--ok);">${opt.totalSavedG}g</strong> · 预计支出 <strong class="num" style="color:var(--primary);">${formatPrice(opt.spent)}</strong>${opt.avgCostPer100g !== null ? `（均摊 ¥${opt.avgCostPer100g}/100g）` : ""}
        </div>
      </div>
      ${opt.selected
        .map(
          (item, idx) => `
        <div class="upgrade-row">
          <div>
            <div style="font-size:13.5px;"><strong>${escapeHTML(item.currentName)}</strong> → <strong style="color:var(--primary);">${escapeHTML(item.replacement.name)}</strong></div>
            <div style="font-size:12px;color:var(--ink-muted);">
              减重 <strong class="num">${item.savedGrams}g</strong> · 需支出 ${formatPrice(item.cashNeeded)} · ${item.costPer100g === 0 ? "复用已有装备（¥0）" : `¥${item.costPer100g}/100g`}
            </div>
          </div>
          <button type="button" class="btn btn-outline btn-xs" data-apply-upgrade-idx="${idx}">应用替换</button>
        </div>`
        )
        .join("")}
    `;
  }

  function renderHaitaoCalculator() {
    const box = document.getElementById("haitaoResultBox");
    if (!box || !DEC) return;
    const res = DEC.calculateLandedCost({
      currency: document.getElementById("haitaoCurrency").value,
      foreignPrice: document.getElementById("haitaoForeignPrice").value,
      exchangeRate: document.getElementById("haitaoRate").value,
      shippingForeign: document.getElementById("haitaoShipForeign").value,
      forwardingCny: document.getElementById("haitaoForwarding").value,
      taxRatePct: document.getElementById("haitaoTaxPct").value,
      domesticPrice: document.getElementById("haitaoDomesticPrice").value
    });

    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:8px;">
        <span style="font-size:13px;color:var(--ink-muted);">预计海淘到手总价</span>
        <strong class="num" style="font-size:28px;color:var(--ink);">${formatPrice(res.totalLandedCny)}</strong>
      </div>
      <div style="font-size:12.5px;color:var(--ink-secondary);margin-bottom:8px;" class="num">
        商品折合 ${formatPrice(res.itemCny)} + 海外运费 ${formatPrice(res.foreignShipCny)} + 国际转运 ${formatPrice(res.forwardingCny)} + 预估税费 ${formatPrice(res.taxCny)}
      </div>
      <div style="font-size:13px;font-weight:600;color:${res.savingsVsDomestic !== null && res.savingsVsDomestic >= 200 ? "var(--ok)" : res.savingsVsDomestic !== null && res.savingsVsDomestic < 0 ? "var(--danger)" : "var(--primary)"};">
        ${escapeHTML(res.verdict)}
      </div>
    `;
  }

  function renderMultiObjectiveTuner() {
    const grid = document.getElementById("moResultsGrid");
    if (!grid || !DEC) return;
    const wW = document.getElementById("moWeight").value;
    const wV = document.getElementById("moValue").value;
    const wP = document.getElementById("moProt").value;
    const wD = document.getElementById("moDur").value;
    document.getElementById("moValWeight").textContent = wW;
    document.getElementById("moValValue").textContent = wV;
    document.getElementById("moValProt").textContent = wP;
    document.getElementById("moValDur").textContent = wD;

    const category = document.getElementById("moCategorySel").value;
    const budgetCap = document.getElementById("moBudgetCap").value;
    const ranked = DEC.scoreMultiObjective(
      catalogGears,
      { weight: wW, value: wV, protection: wP, durability: wD },
      { category, budgetCap }
    ).slice(0, 6);

    if (!ranked.length) {
      grid.innerHTML = `<p style="font-size:13.5px;color:var(--ink-muted);margin:0;">当前预算上限下没有符合条件的装备，请适当调高预算。</p>`;
      return;
    }

    grid.innerHTML = ranked
      .map(
        (r, idx) => `
        <div class="mo-rank-card" data-action="detail" data-id="${r.gear.id}">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="tag-cat">Top ${idx + 1}</span>
            <strong class="num" style="color:var(--primary);font-size:14px;">${r.score ?? "—"} 分</strong>
          </div>
          <div class="brand-inline-cell">
            ${gearPhotoHTML(r.gear, "mini")}
            <div>
              <strong style="font-size:13.5px;">${escapeHTML(r.gear.name)}</strong> ${evidenceBadge(r.gear)}
              <div style="font-size:11.5px;color:var(--ink-muted);">${escapeHTML(r.gear.brand)}</div>
            </div>
          </div>
          <div class="num" style="font-size:12.5px;color:var(--ink-secondary);">
            ${formatWeight(r.gear.weight?.value)} · ${formatPrice(r.gear.referencePrice)}
          </div>
        </div>`
      )
      .join("");
  }

  function renderDecisionView() {
    renderMultiPlans();
    renderTripUpgradeRoadmap();
    renderHaitaoCalculator();
    renderMultiObjectiveTuner();
  }

  // ---------- Modal Helpers ----------
  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
    if (id === "detailModal" && membrane3dViewer) {
      membrane3dViewer.dispose();
      membrane3dViewer = null;
    }
    const anyOpen = Array.from(document.querySelectorAll(".modal-backdrop")).some(
      (m) => !m.classList.contains("hidden")
    );
    if (!anyOpen) document.body.style.overflow = "";
  }

  // ---------- Event Binding ----------
  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    document.getElementById("brandHomeBtn").addEventListener("click", (e) => {
      e.preventDefault();
      switchView("catalog");
    });

    document.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.jump;
        if (target === "catalog") {
          state.category = "all";
          for (const key of ["brandFilter", "ownedFilter", "priceFilter"]) {
            document.getElementById(key).value = "all";
          }
          state.brandFilter = state.ownedFilter = state.priceRange = "all";
          document.getElementById("searchInput").value = state.search = "";
          switchView("catalog");
          document.getElementById("view-catalog").scrollIntoView({ behavior: "smooth" });
        } else {
          switchView(target);
        }
      });
    });

    // 30s Shell Finder
    document.getElementById("openShellFinderBtn").addEventListener("click", () => {
      renderShellFinder();
      openModal("shellFinderModal");
    });
    document.getElementById("shellFinderModal").addEventListener("click", (e) => {
      const pill = e.target.closest(".finder-pills .pill");
      if (!pill) return;
      const group = pill.closest("[data-finder-key]");
      if (!group) return;
      state.finder[group.dataset.finderKey] = pill.dataset.val;
      renderShellFinder();
    });

    // Catalog filters & v0.4 scenario bar
    document.getElementById("categoryPills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      state.category = btn.dataset.cat;
      renderCatalog();
    });
    document.getElementById("scenarioPills")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-scenario-id]");
      if (!btn) return;
      state.scenarioId = btn.dataset.scenarioId;
      state.sortBy = "rating-desc";
      document.getElementById("sortSelect").value = "rating-desc";
      renderCatalog();
    });

    // v0.4 GPX Import & Custom Trail creation
    document.getElementById("importGpxBtn")?.addEventListener("click", () => {
      document.getElementById("importGpxInput").click();
    });
    document.getElementById("importGpxInput")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !GPX) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = GPX.parseGPXString(String(reader.result || ""), file.name.replace(/\.gpx$/i, ""));
        if (!res.ok) {
          showToast(`⚠ ${res.error}`);
          return;
        }
        if (!saveTrail(res.trail)) return;
        updateStaticCountsAndBadges();
        renderTrails();
        ensureTerrainViewer();
        showToast(`GPX 导入成功：「${res.trail.title}」（${res.trail.gpxStats.distanceKm}km，爬升 ${res.trail.gpxStats.gainM}m）`);
      };
      reader.readAsText(file);
    });
    document.getElementById("openCustomTrailBtn")?.addEventListener("click", () => {
      document.getElementById("customTrailForm").reset();
      openModal("customTrailModal");
    });
    document.getElementById("customTrailForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!GPX) return;
      const fd = new FormData(e.target);
      const res = GPX.createCustomTrail({
        title: fd.get("title"),
        region: fd.get("region"),
        distanceKm: fd.get("distanceKm"),
        days: fd.get("days"),
        gainM: fd.get("gainM"),
        maxAltM: fd.get("maxAltM"),
        lodging: fd.get("lodging"),
        weatherAlert: fd.get("weatherAlert"),
        notes: fd.get("notes")
      });
      if (!res.ok) {
        showToast(`⚠ ${res.error}`);
        return;
      }
      if (!saveTrail(res.trail)) return;
      updateStaticCountsAndBadges();
      closeModal("customTrailModal");
      renderTrails();
      ensureTerrainViewer();
      showToast(`已创建自定义线路「${res.trail.title}」并加载到 3D 地形沙盘`);
    });
    document.getElementById("searchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderCatalog();
    });
    document.getElementById("brandFilter").addEventListener("change", (e) => {
      state.brandFilter = e.target.value;
      renderCatalog();
    });
    document.getElementById("ownedFilter").addEventListener("change", (e) => {
      state.ownedFilter = e.target.value;
      renderCatalog();
    });
    document.getElementById("priceFilter").addEventListener("change", (e) => {
      state.priceRange = e.target.value;
      renderCatalog();
    });
    document.getElementById("sortSelect").addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderCatalog();
    });

    // Personal Gear filters & batch actions
    document.getElementById("personalSearchInput").addEventListener("input", (e) => {
      state.personalFilters.search = e.target.value;
      renderPersonalGearView();
    });
    document.getElementById("personalCategoryFilter").addEventListener("change", (e) => {
      state.personalFilters.category = e.target.value;
      renderPersonalGearView();
    });
    document.getElementById("personalStatusFilter").addEventListener("change", (e) => {
      state.personalFilters.status = e.target.value;
      renderPersonalGearView();
    });
    document.getElementById("personalSortSelect").addEventListener("change", (e) => {
      state.personalFilters.sortBy = e.target.value;
      renderPersonalGearView();
    });
    document.getElementById("personalAddCustomBtn").addEventListener("click", () => openPersonalGearModal({}));
    document.getElementById("personalBatchAddTripBtn").addEventListener("click", () => {
      const ids = Array.from(state.personalSelectedIds);
      if (!ids.length) return;
      state.personalSelectedIds.clear();
      addPersonalGearsToActivePack(ids);
      renderPersonalGearView();
    });

    document.getElementById("personalGearListWrap").addEventListener("change", (e) => {
      const chk = e.target.closest("[data-personal-check]");
      if (chk) {
        const id = chk.dataset.personalCheck;
        if (chk.checked) state.personalSelectedIds.add(id);
        else state.personalSelectedIds.delete(id);
        document.getElementById("personalSelectedCount").textContent = state.personalSelectedIds.size;
        document.getElementById("personalBatchAddTripBtn").disabled = state.personalSelectedIds.size === 0;
        return;
      }
      const stSel = e.target.closest("[data-personal-status]");
      if (stSel) {
        const res = PG.updatePersonalGear(state.personalGear, stSel.dataset.personalStatus, { status: stSel.value });
        if (res.ok) {
          state.personalGear = res.list;
          saveState();
          updateStaticCountsAndBadges();
          renderPersonalGearView();
          renderCatalog();
        }
      }
    });

    document.getElementById("personalGearListWrap").addEventListener("click", (e) => {
      const logUseBtn = e.target.closest("[data-personal-log-use]");
      if (logUseBtn && LC) {
        const pid = logUseBtn.dataset.personalLogUse;
        const idx = state.personalGear.findIndex((x) => x.id === pid);
        if (idx >= 0) {
          const trailName = prompt(`为「${state.personalGear[idx].name}」记录一次出山打卡（可选填线路名）：`, "周末徒步");
          if (trailName === null) return;
          state.personalGear[idx] = LC.logPersonalGearUsage(state.personalGear[idx], { trailName });
          saveState();
          renderPersonalGearView();
          const lc = LC.evaluateGearLifecycle(state.personalGear[idx]);
          showToast(`已打卡第 ${lc.usageCount} 次出山${lc.costPerUse !== null ? `（单次成本降至 ¥${lc.costPerUse}）` : ""}`);
        }
        return;
      }
      const addTripBtn = e.target.closest("[data-personal-add-trip]");
      if (addTripBtn) {
        addPersonalGearsToActivePack([addTripBtn.dataset.personalAddTrip]);
        return;
      }
      const editBtn = e.target.closest("[data-personal-edit]");
      if (editBtn) {
        openPersonalGearModal({ editId: editBtn.dataset.personalEdit });
        return;
      }
      const delBtn = e.target.closest("[data-personal-delete]");
      if (delBtn) {
        deletePersonalGearById(delBtn.dataset.personalDelete);
      }
    });

    // Global delegated clicks
    document.addEventListener("click", (e) => {
      const actionEl = e.target.closest("[data-action]");
      if (actionEl) {
        const { action, id } = actionEl.dataset;
        if (action === "detail") openDetailModal(id);
        if (action === "add-personal") {
          closeModal("detailModal");
          openPersonalGearModal({ catalogGearId: id });
        }
        if (action === "compare") {
          toggleCompare(id);
          if (!document.getElementById("detailModal").classList.contains("hidden")) {
            openDetailModal(id);
          }
        }
        if (action === "add-pack") {
          addCatalogGearToActivePack(id);
          if (!document.getElementById("detailModal").classList.contains("hidden")) openDetailModal(id);
          if (!document.getElementById("compareModal").classList.contains("hidden")) openCompareModal();
          if (!document.getElementById("shellFinderModal").classList.contains("hidden")) renderShellFinder();
        }
        return;
      }

      const variantBtn = e.target.closest("[data-trail-variant]");
      if (variantBtn) {
        const [trailId, variantId] = variantBtn.dataset.trailVariant.split(":");
        state.trailVariants[trailId] = variantId;
        renderTrails();
        return;
      }

      const importBtn = e.target.closest("[data-import-trail]");
      if (importBtn) {
        importTrailToPack(importBtn.dataset.importTrail, importBtn.dataset.importMode || "new");
        return;
      }

      const expGpxBtn = e.target.closest("[data-export-gpx]");
      if (expGpxBtn && GPX) {
        const trail = getAllTrails().find((t) => t.id === expGpxBtn.dataset.exportGpx);
        if (trail) {
          const xml = GPX.exportTrailToGPX(trail);
          if (!xml) return;
          const blob = new Blob([xml], { type: "application/gpx+xml" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${trail.title.replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, "_")}.gpx`;
          a.click();
          URL.revokeObjectURL(url);
          showToast(`已导出 GPX 轨迹文件「${trail.title}」`);
        }
        return;
      }

      const delTrailBtn = e.target.closest("[data-delete-trail]");
      if (delTrailBtn) {
        const tid = delTrailBtn.dataset.deleteTrail;
        if (!confirm("确定删除这条自定义线路吗？（已基于它创建的行程清单不会被删除）")) return;
        const customTrails = state.customTrails.filter(t => t.id !== tid);
        if (!saveState({ ...state, customTrails })) return;
        state.customTrails = customTrails;
        if (state.activeTerrainTrailId === tid) {
          state.activeTerrainTrailId = window.OUTDOOR_DATA.trails[0].id;
        }
        updateStaticCountsAndBadges();
        renderTrails();
        ensureTerrainViewer();
        showToast("已删除自定义线路");
        return;
      }

      const removeCompare = e.target.closest("[data-remove-compare]");
      if (removeCompare) {
        toggleCompare(removeCompare.dataset.removeCompare);
        return;
      }

      const closeBtn = e.target.closest("[data-close]");
      if (closeBtn) {
        closeModal(closeBtn.dataset.close);
        return;
      }

      if (e.target.classList.contains("modal-backdrop")) {
        closeModal(e.target.id);
      }
    });

    // Compare tray
    document.getElementById("clearCompareBtn").addEventListener("click", () => {
      state.compareIds = [];
      renderCompareTray();
      renderCatalog();
    });
    document.getElementById("openCompareModalBtn").addEventListener("click", openCompareModal);

    // Personal gear modal buttons
    document.getElementById("openCustomGearBtn").addEventListener("click", () => openPersonalGearModal({}));
    document.getElementById("packAddCustomBtn").addEventListener("click", () => openPersonalGearModal({}));
    document.getElementById("tripAddItemBtn").addEventListener("click", () => openTripPickerModal({ mode: "add" }));
    document.getElementById("customGearForm").addEventListener("submit", handlePersonalGearSubmit);
    document.getElementById("deleteCustomGearBtn").addEventListener("click", () => {
      const editId = document.getElementById("customGearForm").elements.editId.value;
      if (editId) deletePersonalGearById(editId);
    });

    document.getElementById("resumePack").onclick = () => {
      const pack = PL.unfinishedPack(state.packs, state.activePackId);
      if (!pack) return;
      state.activePackId = pack.id;
      saveState();
      updateStaticCountsAndBadges();
      switchView("mypack");
    };
    document.getElementById("packMoreBtn").onclick = e => {
      const open = document.getElementById("packTools").classList.toggle("expanded");
      e.currentTarget.setAttribute("aria-expanded", open);
    };
    document.getElementById("togglePackModel").onclick = e => {
      const open = document.getElementById("packModel").classList.toggle("expanded");
      e.currentTarget.setAttribute("aria-expanded", open);
      e.currentTarget.textContent = (open ? "收起" : "展开") + " 3D 背包模拟";
      if (open) requestAnimationFrame(ensurePack3DViewer);
    };
    document.getElementById("quickAdd").onclick = () => openTripPickerModal({mode:"add"});
    document.getElementById("unfinishedOnly").onclick = e => {
      const btn = e.currentTarget;
      btn.setAttribute("aria-pressed", btn.getAttribute("aria-pressed") !== "true");
      renderPack();
    };
    document.getElementById("adjustTrip").onclick = () => {
      const meta = document.getElementById("tripMetaCard");
      meta.open = true;
      meta.scrollIntoView({block:"start"});
    };
    document.getElementById("mobilePackSummary").onclick = e => {
      if (e.target.closest("[data-show-checks]")) document.getElementById("tripRequirementsCard").scrollIntoView();
    };
    compactPack.addEventListener("change", () => {
      if (state.activeView === "mypack") requestAnimationFrame(ensurePack3DViewer);
    });

    // Multi-pack tabs & controls
    document.getElementById("packTabs").addEventListener("click", (e) => {
      const tab = e.target.closest("[data-switch-pack]");
      if (!tab) return;
      state.activePackId = tab.dataset.switchPack;
      saveState();
      updateStaticCountsAndBadges();
      renderPack();
      renderCatalog();
    });
    document.getElementById("newPackBtn").addEventListener("click", createNewPack);
    document.getElementById("renamePackBtn").addEventListener("click", renameActivePack);
    document.getElementById("duplicatePackBtn").addEventListener("click", duplicateActivePack);
    document.getElementById("deletePackBtn").addEventListener("click", deleteActivePack);

    // Trip metadata live updates
    const updateTripMeta = () => {
      const pack = getActivePack();
      if (!pack) return;
      pack.tripDate = document.getElementById("tripDateInput").value;
      pack.days = Math.max(1, Math.floor(Number(document.getElementById("tripDaysInput").value) || 1));
      pack.lodging = document.getElementById("tripLodgingInput").value;
      const tKg = Number(document.getElementById("tripTargetKgInput").value);
      pack.targetWeightG = Number.isFinite(tKg) && tKg > 0 ? Math.round(tKg * 1000) : null;
      const minT = document.getElementById("tripMinTempInput").value;
      const maxT = document.getElementById("tripMaxTempInput").value;
      pack.minTempC = minT === "" ? null : Number(minT);
      pack.maxTempC = maxT === "" ? null : Number(maxT);
      pack.rainRisk = document.getElementById("tripRainInput").value;
      pack.windLevel = document.getElementById("tripWindInput").value;
      pack.notes = document.getElementById("tripNotesInput").value;
      saveState();
      renderPack();
    };
    document.getElementById("tripMetaForm").addEventListener("change", updateTripMeta);

    // Quick consumables live updates (FR-05 6.34)
    const updateConsumables = () => {
      const pack = getActivePack();
      if (!pack) return;
      const previousWater = pack.consumables?.waterMl;
      pack.consumables = {
        waterMl: Math.max(0, Math.round(Number(document.getElementById("consWaterMl").value) || 0)),
        foodG: Math.max(0, Math.round(Number(document.getElementById("consFoodG").value) || 0)),
        fuelG: Math.max(0, Math.round(Number(document.getElementById("consFuelG").value) || 0)),
        otherG: Math.max(0, Math.round(Number(document.getElementById("consOtherG").value) || 0))
      };
      if (previousWater !== pack.consumables.waterMl) pack.waterConfirmedMl = null;
      saveState();
      renderPack();
    };
    document.getElementById("waterPlan").addEventListener("input", (e) => {
      const pack = getActivePack();
      pack.waterPlan = e.target.value;
      pack.waterConfirmedMl = null;
      document.getElementById("waterConfirmed").checked = false;
      saveState();
      renderTripRequirementsCard(pack, computeActivePackMetrics());
    });
    document.getElementById("waterConfirmed").addEventListener("change", (e) => {
      const pack = getActivePack();
      pack.waterConfirmedMl = e.target.checked ? pack.consumables.waterMl : null;
      saveState();
      renderPack();
    });
    ["consWaterMl", "consFoodG", "consFuelG", "consOtherG"].forEach((id) => {
      document.getElementById(id).addEventListener("input", updateConsumables);
    });
    document.querySelectorAll("[data-water-set]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("consWaterMl").value = btn.dataset.waterSet;
        updateConsumables();
      });
    });

    // Pack table interactions
    document.getElementById("packTableWrap").addEventListener("change", (e) => {
      const pack = getActivePack();
      if (!pack) return;
      const statusSel = e.target.closest("[data-pack-status]");
      if (statusSel) {
        const item = pack.items.find((i) => i.id === statusSel.dataset.packStatus);
        if (item) {
          delete item.beforePacked;
          item.status = statusSel.value;
          saveState();
          updateStaticCountsAndBadges();
          renderPack();
        }
        return;
      }
      const carrySel = e.target.closest("[data-pack-carry]");
      if (carrySel) {
        const item = pack.items.find((i) => i.id === carrySel.dataset.packCarry);
        if (item) {
          item.carryType = carrySel.value;
          saveState();
          renderPack();
        }
      }
    });

    document.getElementById("packTableWrap").addEventListener("click", (e) => {
      const pack = getActivePack();
      if (!pack) return;

      const edit = e.target.closest("[data-pack-edit]");
      if (edit) {
        editingRow = editingRow === edit.dataset.packEdit ? null : edit.dataset.packEdit;
        renderPack();
        return;
      }
      const toggle = e.target.closest("[data-pack-toggle]");
      if (toggle) {
        const item = pack.items.find(i => i.id === toggle.dataset.packToggle);
        if (!item) return;
        const previous = { ...item };
        PL.togglePacked(item);
        if (!saveState()) pack.items[pack.items.indexOf(item)] = previous;
        renderPack();
        return;
      }

      const qtyBtn = e.target.closest("[data-qty-delta]");
      if (qtyBtn) {
        const delta = Number(qtyBtn.dataset.qtyDelta);
        const item = pack.items.find((i) => i.id === qtyBtn.dataset.itemId);
        if (item) {
          item.qty = Math.max(1, item.qty + delta);
          saveState();
          updateStaticCountsAndBadges();
          renderPack();
        }
        return;
      }

      const ovBtn = e.target.closest("[data-override-weight]");
      if (ovBtn) {
        const item = pack.items.find((i) => i.id === ovBtn.dataset.overrideWeight);
        if (!item) return;
        const raw = prompt(
          `手动覆盖「${item.nameSnapshot}」在本行程中的单件重量（克 g）。\n留空并确定则恢复自动优先级（个人实称 > 公共参考）：`,
          item.overrideWeightG ?? ""
        );
        if (raw === null) return;
        const trimmed = raw.trim();
        if (trimmed === "") {
          item.overrideWeightG = null;
        } else {
          const val = Number(trimmed);
          if (!Number.isFinite(val) || val <= 0) {
            showToast("⚠ 重量必须为大于 0 的数字");
            return;
          }
          item.overrideWeightG = Math.round(val);
        }
        saveState();
        renderPack();
        return;
      }

      const splitBtn = e.target.closest("[data-pack-split]");
      if (splitBtn) {
        openSharedSplitModal(splitBtn.dataset.packSplit);
        return;
      }

      const repBtn = e.target.closest("[data-pack-replace]");
      if (repBtn) {
        openTripPickerModal({ mode: "replace", replaceItemId: repBtn.dataset.packReplace });
        return;
      }

      const removeBtn = e.target.closest("[data-pack-remove]");
      if (removeBtn) {
        pack.items = pack.items.filter((i) => i.id !== removeBtn.dataset.packRemove);
        saveState();
        updateStaticCountsAndBadges();
        renderPack();
        renderCatalog();
        showToast("已从当前行程移除");
      }
    });

    // Export / Backup / Clear
    document.getElementById("openShareCardBtn").addEventListener("click", openShareCardModal);
    document.getElementById("downloadShareCardBtn").addEventListener("click", downloadShareCardPNG);
    document.getElementById("shareThemePills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-theme]");
      if (!btn) return;
      state.shareTheme = btn.dataset.theme;
      document.querySelectorAll("#shareThemePills .pill").forEach((p) => {
        p.classList.toggle("active", p.dataset.theme === state.shareTheme);
      });
      renderShareCardCanvas();
    });

    document.getElementById("exportMarkdownBtn").addEventListener("click", exportPackMarkdown);
    document.getElementById("printTripBtn").addEventListener("click", () => window.print());
    document.getElementById("exportJsonBtn").addEventListener("click", exportBackupJSON);

    // Requirements check quick action buttons
    document.getElementById("tripRequirementsCard").addEventListener("click", (e) => {
      const addOwned = e.target.closest("[data-req-add-owned]");
      if (addOwned) {
        addPersonalGearsToActivePack([addOwned.dataset.reqAddOwned]);
        return;
      }
      const pickOpen = e.target.closest("[data-req-pick-open]");
      if (pickOpen) {
        openTripPickerModal({ mode: "add" });
      }
    });
    document.getElementById("importJsonBtn").addEventListener("click", () => {
      document.getElementById("importJsonInput").click();
    });
    document.getElementById("importJsonInput").addEventListener("change", handleImportBackupJSON);

    document.getElementById("clearPackBtn").addEventListener("click", () => {
      const pack = getActivePack();
      if (!pack || !pack.items.length) return;
      if (confirm(`确定要清空「${pack.name}」中的所有装备吗？（个人装备库不受影响）`)) {
        pack.items = [];
        saveState();
        updateStaticCountsAndBadges();
        renderPack();
        renderCatalog();
        showToast("当前行程装备已清空");
      }
    });

    // 3D Terrain controls
    document.getElementById("terrainTrailPills")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-terrain-trail]");
      if (!btn) return;
      state.activeTerrainTrailId = btn.dataset.terrainTrail;
      ensureTerrainViewer();
    });
    document.getElementById("terrainProgressSlider")?.addEventListener("input", (e) => {
      const progress = Number(e.target.value) / 100;
      if (terrainViewer) terrainViewer.setProgress(progress);
      else {
        const count = document.querySelectorAll("[data-terrain-wp]").length;
        renderTerrainHud(Math.round(progress * (count - 1)), progress);
      }
    });
    document.getElementById("terrainWaypointPills")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-terrain-wp]");
      if (!btn) return;
      const index = Number(btn.dataset.terrainWp);
      if (terrainViewer) terrainViewer.selectWaypoint(index);
      else renderTerrainHud(index);
    });
    document.querySelectorAll("[data-terrain-cam]").forEach((btn) => {
      btn.addEventListener("click", () => terrainViewer?.setCameraPreset(btn.dataset.terrainCam));
    });
    document.querySelectorAll("[data-terrain-light]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.terrainLight;
        document.querySelectorAll("[data-terrain-light]").forEach((b) => {
          b.classList.toggle("active", b.dataset.terrainLight === key);
        });
        terrainViewer?.setLighting(key);
      });
    });
    document.getElementById("terrainSpinBtn")?.addEventListener("click", (e) => {
      if (!terrainViewer) return;
      const spinning = terrainViewer.toggleSpin();
      e.currentTarget.classList.toggle("active", spinning);
      e.currentTarget.textContent = spinning ? "⏸ 停止旋转" : "⟳ 自动旋转";
    });

    // 3D Pack controls
    document.getElementById("pack3dModePills")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-pack3d-mode]");
      if (!btn) return;
      state.pack3dMode = btn.dataset.pack3dMode;
      document.querySelectorAll("#pack3dModePills .pill").forEach((p) => {
        p.classList.toggle("active", p.dataset.pack3dMode === state.pack3dMode);
      });
      pack3dViewer?.setViewMode(state.pack3dMode);
    });
    document.getElementById("pack3dHud")?.addEventListener("click", (e) => {
      const zoneBtn = e.target.closest("[data-pack3d-zone]");
      if (!zoneBtn) return;
      const next = zoneBtn.dataset.pack3dZone;
      state.pack3dZone = state.pack3dZone === next && next !== "all" ? "all" : next;
      pack3dViewer?.setActiveZone(state.pack3dZone);
    });
    document.getElementById("pack3dResetBtn")?.addEventListener("click", () => pack3dViewer?.resetCamera());
    document.getElementById("pack3dSpinBtn")?.addEventListener("click", (e) => {
      if (!pack3dViewer) return;
      const spinning = pack3dViewer.toggleSpin();
      e.currentTarget.classList.toggle("active", spinning);
      e.currentTarget.textContent = spinning ? "⏸ 停止旋转" : "⟳ 自动旋转";
    });

    window.addEventListener("resize", () => {
      if (state.activeView === "trails") terrainViewer?.resize();
      if (state.activeView === "mypack") pack3dViewer?.resize();
    });

    // v0.5 Purchase Decision controls
    document.getElementById("decObjective").addEventListener("change", renderMultiPlans);
    document.getElementById("decLodgingSel")?.addEventListener("change", renderMultiPlans);
    document.getElementById("decBudgetCapInput")?.addEventListener("input", renderMultiPlans);
    document.getElementById("decUpgradeBudgetInput")?.addEventListener("input", renderTripUpgradeRoadmap);

    document.getElementById("decPlanCards")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-apply-plan]");
      if (!btn || !state.lastDecisionPlans) return;
      const plan = state.lastDecisionPlans.find((p) => p.id === btn.dataset.applyPlan);
      if (!plan) return;
      const lodging = document.getElementById("decLodgingSel")?.value || "camp";
      const cMap = getCatalogMap();
      const pMap = getPersonalMap();
      const newTrip = PL.createTripPack({
        name: `${plan.label} (${LODGING_LABELS[lodging] || "露营"})`,
        lodging,
        targetWeightG: plan.baseWeightG === null ? 8000 : Math.max(4000, Math.round(plan.baseWeightG + 2000)),
        consumables: { waterMl: 1500, foodG: 1000, fuelG: lodging === "camp" ? 230 : 0, otherG: 0 },
        items: plan.items.map((it) =>
          PL.makePackItemFromGear({
            catalogGear: it.gearId ? cMap.get(it.gearId) : null,
            personalGear: it.personalGearId ? pMap.get(it.personalGearId) : null,
            status: it.isReusedOwned ? "ready" : "wishlist",
            carryType: it.carryType
          })
        )
      });
      state.packs.push(newTrip);
      state.activePackId = newTrip.id;
      saveState();
      updateStaticCountsAndBadges();
      showToast(`已按「${plan.label}」创建独立行程，可直接微调与核对`);
      switchView("mypack");
    });

    document.getElementById("decUpgradeRoadmap")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-apply-upgrade-idx]");
      if (!btn || !state.lastUpgradeRoadmap) return;
      const opt = state.lastUpgradeRoadmap.selected[Number(btn.dataset.applyUpgradeIdx)];
      const pack = getActivePack();
      if (!opt || !pack) return;
      const idx = pack.items.findIndex((i) => i.id === opt.itemId);
      if (idx < 0) return;
      const newItem = PL.makePackItemFromGear({
        catalogGear: opt.replacement.catalogGear || null,
        personalGear: opt.replacement.personalGear || null,
        status: opt.replacement.type === "personal" ? "ready" : "wishlist",
        carryType: pack.items[idx].carryType
      });
      pack.items[idx] = { ...newItem, id: pack.items[idx].id };
      saveState();
      updateStaticCountsAndBadges();
      renderTripUpgradeRoadmap();
      showToast(`已将「${opt.currentName}」替换为「${opt.replacement.name}」（减重 ${opt.savedGrams}g）`);
    });

    document.getElementById("haitaoPresetGear")?.addEventListener("change", (e) => {
      const g = findCatalogGearById(e.target.value);
      if (!g) return;
      document.getElementById("haitaoDomesticPrice").value = g.referencePrice ?? 0;
      renderHaitaoCalculator();
    });
    document.getElementById("haitaoCurrency")?.addEventListener("change", (e) => {
      const preset = DEC?.DEFAULT_RATES?.[e.target.value];
      if (preset) {
        document.getElementById("haitaoRate").value = preset.rateToCny;
      }
      renderHaitaoCalculator();
    });
    ["haitaoForeignPrice", "haitaoRate", "haitaoShipForeign", "haitaoForwarding", "haitaoTaxPct", "haitaoDomesticPrice"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", renderHaitaoCalculator);
    });
    ["moCategorySel", "moBudgetCap", "moWeight", "moValue", "moProt", "moDur"].forEach((id) => {
      document.getElementById(id)?.addEventListener("input", renderMultiObjectiveTuner);
      document.getElementById(id)?.addEventListener("change", renderMultiObjectiveTuner);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach((m) => closeModal(m.id));
      }
    });
  }

  // ---------- Init ----------
  function init() {
    populateBrandFilter();
    const haitaoSel = document.getElementById("haitaoPresetGear");
    if (haitaoSel) {
      haitaoSel.innerHTML = `<option value="">快捷代入公共装备国内参考价...</option>` +
        catalogGears.map((g) => `<option value="${g.id}">${escapeHTML(g.brand.split(" ")[0])} · ${escapeHTML(g.name)} (${formatPrice(g.referencePrice)})</option>`).join("");
    }
    bindEvents();
    updateStaticCountsAndBadges();
    renderCatalog();
    renderCompareTray();

    if (!storage.isAvailable()) {
      showToast("⚠ 当前浏览器限制了本地存储，刷新后数据可能无法保留");
    } else if (migrationResult.status === "migrated") {
      showToast(
        `已自动将 v${migrationResult.fromVersion} 数据安全迁移至 v0.3（个人装备 ${migrationResult.summary.personalCount} 件，行程 ${migrationResult.summary.packCount} 个）`
      );
    } else if (migrationResult.status === "failed") {
      showToast(`⚠ 旧版数据迁移失败：${migrationResult.error}（已保留原始旧数据）`);
    }

    let resume = false;
    try { resume = sessionStorage.getItem(viewKey) === "1"; } catch { /* 使用默认首页 */ }
    if (resume) switchView("mypack");
    setupOfflineStatus();
  }

  function setupOfflineStatus() {
    const pageVersion = new URL(document.currentScript.src).searchParams.get("v");
    const label = document.getElementById("offlineStatus");
    const retry = document.getElementById("offlineRetry");
    const sw = navigator.serviceWorker;
    let generation = 0;
    function display(text) {
      label.textContent = text;
      retry.classList.toggle("hidden", text !== "尚未就绪" || !sw);
    }
    if (!sw) return display("尚未就绪");

    function check(repair = false) {
      const worker = sw.controller;
      if (!worker) return display("尚未就绪");
      const id = ++generation;
      const channel = new MessageChannel();
      const timer = setTimeout(() => {
        if (id === generation) display("尚未就绪");
        channel.port1.close();
      }, 8000);
      channel.port1.onmessage = ({ data }) => {
        clearTimeout(timer);
        channel.port1.close();
        if (id !== generation) return;
        display(data.ready && data.version === pageVersion ? "清单已可离线" : "尚未就绪");
      };
      worker.postMessage({ type: "check-shell", retry: repair }, [channel.port2]);
    }
    function watch(worker) {
      ++generation;
      display("正在准备");
      worker.addEventListener("statechange", () => {
        if (worker.state === "redundant") display("尚未就绪");
        if (worker.state === "activated") check();
      });
    }
    sw.addEventListener("controllerchange", () => check());
    async function register(repair = false) {
      display("正在准备");
      try {
        const reg = await sw.register("./sw.js");
        reg.onupdatefound = () => watch(reg.installing);
        if (repair && !reg.installing) await reg.update();
        const pending = reg.installing || reg.waiting;
        if (pending) watch(pending);
        else check(repair);
      } catch {
        display("尚未就绪");
      }
    }
    retry.addEventListener("click", () => register(true));
    register();
  }

  init();
})();
