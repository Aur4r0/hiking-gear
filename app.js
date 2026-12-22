/**
 * TrailGear v0.2 — Client-side interactive state, multi-pack manager,
 * 30s shell finder, JSON backup/restore, and Canvas PNG share-card exporter.
 * Zero backend / zero build required; persists in localStorage.
 */

(function () {
  "use strict";

  const STORAGE_KEYS = {
    LEGACY_PACK_V1: "trailgear_my_pack_v1",
    PACKS_V2: "trailgear_packs_v2",
    ACTIVE_PACK_V2: "trailgear_active_pack_v2",
    CUSTOM_GEARS: "trailgear_custom_gears_v1"
  };

  const CATEGORY_COLORS = {
    shell: "#1e3a2f",
    insulation: "#d95d39",
    pack: "#3b6e8c",
    footwear: "#8c6d46",
    sleep: "#6c5b7b",
    accessories: "#7b8781"
  };

  const CARRY_TYPES = {
    base: "基础背负",
    worn: "穿戴在身",
    consumable: "消耗品"
  };

  const STATUS_LABELS = {
    owned: "已拥有",
    packed: "✓ 已装包",
    wishlist: "计划购入"
  };

  // ---------- Storage & Migration ----------
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function inferDefaultCarry(gearId, customGears) {
    const all = [...(customGears || []), ...(window.OUTDOOR_DATA?.gears || [])];
    const g = all.find((x) => x.id === gearId);
    if (!g) return "base";
    if (g.defaultCarry && CARRY_TYPES[g.defaultCarry]) return g.defaultCarry;
    if (g.category === "footwear") return "worn";
    return "base";
  }

  function normalizePackItem(item, customGears) {
    if (!item || !item.gearId) return null;
    const carryType = CARRY_TYPES[item.carryType]
      ? item.carryType
      : inferDefaultCarry(item.gearId, customGears);
    const status = STATUS_LABELS[item.status] ? item.status : "wishlist";
    return {
      gearId: String(item.gearId),
      qty: Math.max(1, Number(item.qty) || 1),
      status,
      carryType
    };
  }

  function initPacksState(customGears) {
    const savedV2 = loadJSON(STORAGE_KEYS.PACKS_V2, null);
    if (Array.isArray(savedV2) && savedV2.length > 0) {
      const packs = savedV2.map((p, idx) => ({
        id: String(p.id || `pack-${Date.now()}-${idx}`),
        name: String(p.name || `行程清单 ${idx + 1}`),
        trailId: p.trailId || null,
        items: Array.isArray(p.items)
          ? p.items.map((i) => normalizePackItem(i, customGears)).filter(Boolean)
          : []
      }));
      const savedActive = loadJSON(STORAGE_KEYS.ACTIVE_PACK_V2, null);
      const activePackId = packs.some((p) => p.id === savedActive) ? savedActive : packs[0].id;
      return { packs, activePackId };
    }

    // Seamless migration from v0.1 single-pack storage
    const legacyItems = loadJSON(STORAGE_KEYS.LEGACY_PACK_V1, []);
    const defaultPack = {
      id: "pack-default",
      name: "默认徒步背包",
      trailId: null,
      items: Array.isArray(legacyItems)
        ? legacyItems.map((i) => normalizePackItem(i, customGears)).filter(Boolean)
        : []
    };
    return { packs: [defaultPack], activePackId: defaultPack.id };
  }

  const initialCustomGears = loadJSON(STORAGE_KEYS.CUSTOM_GEARS, []);
  const initialPackData = initPacksState(initialCustomGears);

  const state = {
    activeView: "catalog",
    category: "all",
    search: "",
    priceRange: "all",
    sortBy: "rating-desc",
    compareIds: [],
    customGears: initialCustomGears,
    packs: initialPackData.packs,
    activePackId: initialPackData.activePackId,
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
    shareTheme: "editorial"
  };

  let terrainViewer = null;
  let pack3dViewer = null;
  let membrane3dViewer = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEYS.PACKS_V2, JSON.stringify(state.packs));
      localStorage.setItem(STORAGE_KEYS.ACTIVE_PACK_V2, JSON.stringify(state.activePackId));
      localStorage.setItem(STORAGE_KEYS.CUSTOM_GEARS, JSON.stringify(state.customGears));
    } catch {
      // Ignore quota errors in private browsing modes
    }
  }

  // ---------- Helpers ----------
  function getActivePack() {
    let pack = state.packs.find((p) => p.id === state.activePackId);
    if (!pack && state.packs.length > 0) {
      pack = state.packs[0];
      state.activePackId = pack.id;
    }
    return pack;
  }

  function getAllGears() {
    return [...state.customGears, ...window.OUTDOOR_DATA.gears];
  }

  function getCatalogGears() {
    return getAllGears().filter((g) => !g.isCustom || g.showInCatalog !== false);
  }

  function findGearById(id) {
    return getAllGears().find((g) => g.id === id);
  }

  function getCategoryLabel(catId) {
    const found = window.OUTDOOR_DATA.categories.find((c) => c.id === catId);
    return found ? found.label : "其他";
  }

  function formatWeight(grams) {
    const n = Number(grams) || 0;
    if (n >= 1000) {
      return `${(n / 1000).toFixed(2)} kg`;
    }
    return `${Math.round(n)} g`;
  }

  function formatPrice(price) {
    if (!price) return "未填写";
    return `¥${Number(price).toLocaleString("zh-CN")}`;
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

  const CATEGORY_ICONS = {
    shell: "🧥",
    insulation: "🧣",
    pack: "🎒",
    footwear: "🥾",
    sleep: "⛺",
    accessories: "🔦"
  };

  function gearPhotoHTML(gear, variant = "card") {
    const catColor = CATEGORY_COLORS[gear.category] || "#1e3a2f";
    const catIcon = CATEGORY_ICONS[gear.category] || "⛰";
    const catLabel = escapeHTML(getCategoryLabel(gear.category));
    const altText = escapeHTML(`${gear.brand || ""} ${gear.name || ""}`.trim());
    const hasImg = Boolean(gear.image);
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
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  function isInActivePack(gearId) {
    const pack = getActivePack();
    return pack ? pack.items.some((item) => item.gearId === gearId) : false;
  }

  function computePackMetrics(pack) {
    const rows = (pack?.items || [])
      .map((item) => {
        const gear = findGearById(item.gearId);
        return gear ? { ...item, gear } : null;
      })
      .filter(Boolean);

    let baseWeightG = 0;
    let wornWeightG = 0;
    let consumableWeightG = 0;
    let totalPrice = 0;
    let ownedCount = 0;
    let wishCount = 0;
    const baseByCat = {};

    rows.forEach((r) => {
      const w = (Number(r.gear.weightG) || 0) * r.qty;
      const p = (Number(r.gear.price) || 0) * r.qty;
      totalPrice += p;

      if (r.status === "owned" || r.status === "packed") ownedCount++;
      if (r.status === "wishlist") wishCount++;

      if (r.carryType === "worn") {
        wornWeightG += w;
      } else if (r.carryType === "consumable") {
        consumableWeightG += w;
      } else {
        baseWeightG += w;
        baseByCat[r.gear.category] = (baseByCat[r.gear.category] || 0) + w;
      }
    });

    const totalWeightG = baseWeightG + wornWeightG + consumableWeightG;
    return {
      rows,
      baseWeightG,
      wornWeightG,
      consumableWeightG,
      totalWeightG,
      totalPrice,
      ownedCount,
      wishCount,
      baseByCat
    };
  }

  function getWeightTierText(baseGrams, totalGrams) {
    if (totalGrams === 0) return "还没有添加装备";
    if (baseGrams === 0) return "当前均为穿戴或消耗品";
    if (baseGrams < 4500) return "超轻量化 (UL) · 极佳行进体验";
    if (baseGrams < 8000) return "轻量化 (LW) · 适合 1–3 日轻重装徒步";
    if (baseGrams < 12000) return "常规重装 · 适合多日自背露营";
    return "重装负重 · 建议检查大件是否有减重空间";
  }

  // ---------- Navigation ----------
  function switchView(viewName, options = {}) {
    state.activeView = viewName;
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewName);
    });
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${viewName}`);
    });
    const hero = document.getElementById("heroSection");
    hero.classList.toggle("hidden", viewName !== "catalog");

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
    if (viewName === "catalog") renderCatalog();
  }

  function updateStaticCountsAndBadges() {
    document.getElementById("navCatalogCount").textContent = getCatalogGears().length;
    document.getElementById("navTrailsCount").textContent = window.OUTDOOR_DATA.trails.length;
    const pack = getActivePack();
    const totalCount = (pack?.items || []).reduce((sum, item) => sum + item.qty, 0);
    document.getElementById("navPackCount").textContent = totalCount;

    const shellCount = window.OUTDOOR_DATA.gears.filter((g) => g.category === "shell").length;
    const heroShell = document.getElementById("heroShellCount");
    const heroTrail = document.getElementById("heroTrailCount");
    if (heroShell) heroShell.textContent = shellCount;
    if (heroTrail) heroTrail.textContent = window.OUTDOOR_DATA.trails.length;
  }

  // ---------- Catalog Rendering ----------
  function renderCategoryPills() {
    const wrap = document.getElementById("categoryPills");
    const all = getCatalogGears();
    wrap.innerHTML = window.OUTDOOR_DATA.categories
      .map((cat) => {
        const count =
          cat.id === "all"
            ? all.length
            : all.filter((g) => g.category === cat.id).length;
        const active = state.category === cat.id ? "active" : "";
        return `<button class="pill ${active}" data-cat="${cat.id}">${escapeHTML(cat.label)} (${count})</button>`;
      })
      .join("");
  }

  function getFilteredGears() {
    const kw = state.search.trim().toLowerCase();
    const list = getCatalogGears().filter((g) => {
      if (state.category !== "all" && g.category !== state.category) return false;

      if (state.priceRange === "under1000" && g.price >= 1000) return false;
      if (state.priceRange === "1000-2000" && (g.price < 1000 || g.price > 2000)) return false;
      if (state.priceRange === "2000-3500" && (g.price <= 2000 || g.price > 3500)) return false;
      if (state.priceRange === "over3500" && g.price <= 3500) return false;

      if (kw) {
        const trailNames = (g.trails || [])
          .map((tid) => {
            const t = window.OUTDOOR_DATA.trails.find((x) => x.id === tid);
            return t ? t.title : "";
          })
          .join(" ");
        const haystack = [
          g.name,
          g.brand,
          getCategoryLabel(g.category),
          g.membrane,
          g.summary,
          g.buyingAdvice,
          ...(g.scenarios || []),
          trailNames
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(kw)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (state.sortBy === "weight-asc") return a.weightG - b.weightG;
      if (state.sortBy === "price-asc") return a.price - b.price;
      if (state.sortBy === "price-desc") return b.price - a.price;
      return (b.rating || 0) - (a.rating || 0);
    });
    return list;
  }

  function renderCatalog() {
    renderCategoryPills();
    const list = getFilteredGears();
    document.getElementById("resultsCount").textContent = `共找到 ${list.length} 件装备`;

    const grid = document.getElementById("gearGrid");
    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>没有找到符合条件的装备</h3>
          <p>试试清空搜索关键词，或者直接点击右上角「添加自定义装备」录入你想找的款式。</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = list
      .map((g) => {
        const compared = state.compareIds.includes(g.id);
        const inPack = isInActivePack(g.id);
        const customBadge = g.isCustom ? `<span class="tag-custom">我的收录</span>` : "";

        return `
          <article class="gear-card">
            <div class="gear-card-media" data-action="detail" data-id="${g.id}" title="点击查看详情与实测">
              ${gearPhotoHTML(g, "card")}
              <span class="gear-media-weight num">${formatWeight(g.weightG)}</span>
              ${g.rating ? `<span class="gear-media-rating num">★ ${g.rating.toFixed(1)}</span>` : ""}
            </div>

            <div class="gear-card-top">
              <div>
                <div class="gear-brand-row">
                  ${brandLogo(g.brand, "sm")}
                  <span class="gear-brand">${escapeHTML(g.brand)}</span>
                  <span class="tag-cat">${escapeHTML(getCategoryLabel(g.category))}</span>
                  ${customBadge}
                </div>
                <h3 class="gear-name" data-action="detail" data-id="${g.id}">${escapeHTML(g.name)}</h3>
              </div>
              <button class="compare-toggle ${compared ? "selected" : ""}" data-action="compare" data-id="${g.id}">
                ${compared ? "✓ 已选对比" : "+ 对比"}
              </button>
            </div>

            <div class="gear-specs">
              <div class="spec-cell">
                <span class="spec-label">参考价</span>
                <span class="spec-val">${formatPrice(g.price)}</span>
              </div>
              <div class="spec-cell">
                <span class="spec-label">重量</span>
                <span class="spec-val">${formatWeight(g.weightG)}</span>
              </div>
              <div class="spec-cell">
                <span class="spec-label">推荐度</span>
                <span class="spec-val">${g.rating ? `★ ${g.rating.toFixed(1)}` : "自录入"}</span>
              </div>
            </div>

            <div class="gear-membrane">${escapeHTML(g.membrane || "用户自定义装备")}</div>

            <p class="gear-summary">${escapeHTML(g.summary || "暂无实测备注")}</p>

            <div class="gear-tags">
              ${(g.scenarios || []).map((s) => `<span class="scenario-tag">${escapeHTML(s)}</span>`).join("")}
            </div>

            <div class="gear-card-footer">
              <div class="gear-footer-left">
                <button class="btn btn-ghost btn-sm" data-action="detail" data-id="${g.id}">详情与实测 →</button>
                ${
                  g.isCustom
                    ? `<button class="btn btn-ghost btn-xs" data-action="edit-custom" data-id="${g.id}">编辑</button>`
                    : ""
                }
              </div>
              <button class="btn btn-sm ${inPack ? "btn-in-pack" : "btn-primary"}" data-action="add-pack" data-id="${g.id}">
                ${inPack ? "✓ 已在清单" : "+ 加入清单"}
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  // ---------- Gear Detail Modal ----------
  function openDetailModal(gearId) {
    const g = findGearById(gearId);
    if (!g) return;

    const inPack = isInActivePack(g.id);
    const matchingTrails = window.OUTDOOR_DATA.trails.filter((t) =>
      (g.trails || []).includes(t.id)
    );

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
            <span class="tag-carry">${escapeHTML(CARRY_TYPES[g.defaultCarry || "base"])}</span>
            ${g.isCustom ? `<span class="tag-custom">我的收录</span>` : ""}
          </div>
          <h2 id="detailTitle">${escapeHTML(g.name)}</h2>
          <p class="gear-summary">${escapeHTML(g.summary)}</p>
        </div>
      </div>

      <div class="detail-kpis">
        <div class="kpi-box">
          <span>参考价</span>
          <strong class="num">${formatPrice(g.price)}</strong>
        </div>
        <div class="kpi-box">
          <span>重量</span>
          <strong class="num">${formatWeight(g.weightG)}</strong>
        </div>
        <div class="kpi-box">
          <span>防水/防护</span>
          <strong>${escapeHTML(g.waterproof || "—")}</strong>
        </div>
        <div class="kpi-box">
          <span>透气/温标</span>
          <strong>${escapeHTML(g.breathability || "—")}</strong>
        </div>
      </div>

      <div class="gear-membrane" style="margin-bottom: 14px;">核心材质 / 结构：${escapeHTML(g.membrane || "用户自定义")}</div>

      ${
        g.category === "shell" && !g.isCustom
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
        g.pros?.length || g.cons?.length
          ? `
        <div class="pros-cons">
          <div class="pc-box pc-pros">
            <h4>✓ 实测亮点</h4>
            <ul>${(g.pros || []).map((p) => `<li>${escapeHTML(p)}</li>`).join("")}</ul>
          </div>
          <div class="pc-box pc-cons">
            <h4>! 需要注意的短板</h4>
            <ul>${(g.cons || []).map((c) => `<li>${escapeHTML(c)}</li>`).join("")}</ul>
          </div>
        </div>`
          : ""
      }

      ${
        g.buyingAdvice
          ? `<div class="advice-box"><strong>选购建议：</strong>${escapeHTML(g.buyingAdvice)}</div>`
          : ""
      }

      ${
        matchingTrails.length
          ? `
        <div style="margin: 14px 0;">
          <div style="font-size: 12px; color: var(--ink-muted); margin-bottom: 6px;">适合以下实测线路（点击直达）：</div>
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
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          ${
            g.isCustom
              ? `<button class="btn btn-outline btn-sm" data-action="edit-custom" data-id="${g.id}">编辑自录信息</button>`
              : `<button class="btn btn-outline btn-sm" id="detailBuyDemoBtn">查看官方/参考购买渠道 (演示占位)</button>`
          }
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-outline btn-sm" data-action="compare" data-id="${g.id}">
            ${state.compareIds.includes(g.id) ? "✓ 已在对比栏" : "+ 加入横向对比"}
          </button>
          <button class="btn btn-sm ${inPack ? "btn-in-pack" : "btn-primary"}" data-action="add-pack" data-id="${g.id}">
            ${inPack ? "✓ 已加入当前清单" : "+ 加入当前清单"}
          </button>
        </div>
      </div>
    `;

    const demoBtn = document.getElementById("detailBuyDemoBtn");
    if (demoBtn) {
      demoBtn.addEventListener("click", () => {
        showToast("原型提示：此处为后续导购/官方链接占位，当前版本暂未接入外部电商");
      });
    }

    body.querySelectorAll("[data-jump-trail]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const trailId = btn.dataset.jumpTrail;
        closeModal("detailModal");
        switchView("trails", { highlightTrailId: trailId });
      });
    });

    openModal("detailModal");

    if (membrane3dViewer) {
      membrane3dViewer.dispose();
      membrane3dViewer = null;
    }
    if (g.category === "shell" && !g.isCustom && window.TrailGear3D?.createMembrane3DViewer) {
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
    // Prune deleted custom gears from compare tray
    state.compareIds = state.compareIds.filter((id) => Boolean(findGearById(id)));
    document.getElementById("compareCount").textContent = state.compareIds.length;

    if (state.compareIds.length === 0) {
      tray.classList.add("hidden");
      return;
    }

    tray.classList.remove("hidden");
    preview.innerHTML = state.compareIds
      .map((id) => {
        const g = findGearById(id);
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
    state.compareIds = state.compareIds.filter((id) => Boolean(findGearById(id)));
    if (state.compareIds.length < 2) {
      showToast("请至少选择 2 款装备进行横向对比");
      return;
    }

    const items = state.compareIds.map(findGearById).filter(Boolean);
    const minWeight = Math.min(...items.map((i) => i.weightG));
    const pricedItems = items.filter((i) => i.price > 0);
    const minPrice = pricedItems.length ? Math.min(...pricedItems.map((i) => i.price)) : null;

    const rows = [
      {
        label: "实物与型号",
        render: (g) =>
          `<div class="compare-gear-cell">${gearPhotoHTML(g, "compare")}<div class="brand-inline-cell">${brandLogo(g.brand, "sm")}<div><strong>${escapeHTML(g.name)}</strong><div style="font-size:12px;color:var(--ink-muted)">${escapeHTML(g.brand)}</div></div></div></div>`
      },
      {
        label: "参考价",
        render: (g) => {
          const isBest = minPrice !== null && g.price === minPrice;
          return `<span class="num ${isBest ? "best-highlight" : ""}">${formatPrice(g.price)}${isBest ? " (最低)" : ""}</span>`;
        }
      },
      {
        label: "重量",
        render: (g) =>
          `<span class="num ${g.weightG === minWeight ? "best-highlight" : ""}">${formatWeight(g.weightG)}${g.weightG === minWeight ? " (最轻)" : ""}</span>`
      },
      {
        label: "核心面料/结构",
        render: (g) => escapeHTML(g.membrane || "—")
      },
      {
        label: "防水 / 透气",
        render: (g) => `${escapeHTML(g.waterproof || "—")} / ${escapeHTML(g.breathability || "—")}`
      },
      {
        label: "适用场景",
        render: (g) =>
          (g.scenarios || []).map((s) => `<span class="scenario-tag">${escapeHTML(s)}</span>`).join(" ")
      },
      {
        label: "一句话实测",
        render: (g) => escapeHTML(g.summary || "—")
      },
      {
        label: "选购建议",
        render: (g) => escapeHTML(g.buyingAdvice || "—")
      },
      {
        label: "操作",
        render: (g) =>
          `<button class="btn btn-sm ${isInActivePack(g.id) ? "btn-in-pack" : "btn-primary"}" data-action="add-pack" data-id="${g.id}">
            ${isInActivePack(g.id) ? "✓ 已在当前清单" : "+ 加入当前清单"}
          </button>`
      }
    ];

    const html = `
      <table class="compare-table">
        <tbody>
          ${rows
            .map(
              (r) => `
            <tr>
              <th>${r.label}</th>
              ${items.map((g) => `<td>${r.render(g)}</td>`).join("")}
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    `;

    document.getElementById("compareModalBody").innerHTML = html;
    openModal("compareModal");
  }

  // ---------- 30s Shell Finder Wizard ----------
  function scoreShellForFinder(g, prefs) {
    let score = (g.rating || 4.5) * 10;
    const reasons = [];

    // Budget fit
    const p = g.price || 0;
    if (prefs.budget === "under1000") {
      if (p <= 1000) {
        score += 35;
        reasons.push("预算高度契合（千元内）");
      } else if (p <= 1500) {
        score += 10;
        reasons.push("略超千元但耐用度跨级");
      } else {
        score -= 35;
      }
    } else if (prefs.budget === "1000-2000") {
      if (p >= 1000 && p <= 2000) {
        score += 32;
        reasons.push("稳稳落在 1k–2k 黄金预算带");
      } else if (p < 1000) {
        score += 16;
        reasons.push("低于预算，省钱入门");
      } else if (p <= 2700) {
        score += 5;
      } else {
        score -= 22;
      }
    } else if (prefs.budget === "2000-3500") {
      if (p >= 1800 && p <= 3500) {
        score += 30;
        reasons.push("中高端性能与价格平衡");
      } else if (p < 1800) {
        score += 14;
      } else {
        score -= 10;
      }
    } else {
      if (p >= 2500) {
        score += 20;
        reasons.push("预算充足可一步到位");
      }
    }

    // Scene fit
    const trailIds = g.trails || [];
    const scenarioText = (g.scenarios || []).join(" ");
    if (prefs.scene === "light") {
      if (trailIds.includes("hutiaoxia")) {
        score += 22;
        reasons.push("适配虎跳峡/轻装客栈节奏");
      }
      if (g.weightG <= 350) score += 12;
    } else if (prefs.scene === "ridge") {
      if (trailIds.includes("wugongshan")) {
        score += 24;
        reasons.push("经得住武功山山脊大风与雷阵雨");
      }
      if (/3L/i.test(g.membrane || "")) score += 10;
    } else if (prefs.scene === "alpine") {
      if (trailIds.includes("yubeng")) {
        score += 26;
        reasons.push("胜任雨崩/高海拔恶劣天气");
      }
      if (/高海拔|雪山|重装/.test(scenarioText)) score += 14;
    }

    // Priority fit
    if (prefs.priority === "lightweight") {
      if (g.weightG <= 280) {
        score += 28;
        reasons.push(`仅 ${g.weightG}g，轻量好收纳`);
      } else if (g.weightG <= 360) {
        score += 16;
        reasons.push(`${g.weightG}g 轻量表现优秀`);
      }
    } else if (prefs.priority === "breathable") {
      if (/极高|动态透气|空气可穿透/.test(g.breathability || "")) {
        score += 30;
        reasons.push("爬升主动透气体感突出");
      } else if (/腋下拉链/.test(g.breathability || "")) {
        score += 14;
        reasons.push("带腋下拉链方便散热");
      }
    } else if (prefs.priority === "durable") {
      if (/75D|50D|40D/.test(g.membrane || "") || /耐磨|重装/.test(scenarioText)) {
        score += 28;
        reasons.push("高旦数 3L 面料耐磨扛造");
      }
    } else if (prefs.priority === "value") {
      if (p <= 1850 && g.rating >= 4.5) {
        score += 26;
        reasons.push("同价位配置与口碑性价比拉满");
      }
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

    const shells = window.OUTDOOR_DATA.gears.filter((g) => g.category === "shell");
    const ranked = shells
      .map((g) => scoreShellForFinder(g, state.finder))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const wrap = document.getElementById("shellFinderResults");
    wrap.innerHTML = `
      <div class="finder-results-head">
        <h4>为你匹配的最优 Top 3</h4>
        <button type="button" class="btn btn-outline btn-xs" id="compareFinderTop3Btn">一键把这 3 款加入横向对比</button>
      </div>
      <div class="finder-cards">
        ${ranked
          .map((item, idx) => {
            const g = item.gear;
            const inPack = isInActivePack(g.id);
            const rankLabels = ["首选推荐", "强力备选", "差异化之选"];
            return `
              <div class="finder-card ${idx === 0 ? "finder-card-top" : ""}">
                <div class="finder-card-head">
                  <span class="finder-rank">${rankLabels[idx]}</span>
                  <span class="num finder-meta">${formatPrice(g.price)} · ${formatWeight(g.weightG)}</span>
                </div>
                <div class="finder-media-row">
                  ${gearPhotoHTML(g, "finder")}
                  <div class="finder-media-text">
                    <h5 class="finder-brand-title">${brandLogo(g.brand, "xs")}<span>${escapeHTML(g.brand)} · ${escapeHTML(g.name)}</span></h5>
                    <p class="finder-summary">${escapeHTML(g.summary)}</p>
                  </div>
                </div>
                <ul class="finder-reasons">
                  ${item.reasons.map((r) => `<li>${escapeHTML(r)}</li>`).join("")}
                </ul>
                <div class="finder-card-actions">
                  <button type="button" class="btn btn-ghost btn-xs" data-action="detail" data-id="${g.id}">查看详情</button>
                  <button type="button" class="btn btn-xs ${inPack ? "btn-in-pack" : "btn-primary"}" data-action="add-pack" data-id="${g.id}">
                    ${inPack ? "✓ 已在当前清单" : "+ 加入清单"}
                  </button>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;

    document.getElementById("compareFinderTop3Btn").addEventListener("click", () => {
      state.compareIds = ranked.map((r) => r.gear.id);
      renderCompareTray();
      renderCatalog();
      closeModal("shellFinderModal");
      openCompareModal();
    });
  }

  // ---------- Concrete 3D Terrain Sandbox Controller ----------
  function renderTerrainTrailPills() {
    const wrap = document.getElementById("terrainTrailPills");
    if (!wrap) return;
    wrap.innerHTML = window.OUTDOOR_DATA.trails
      .map((t) => {
        const active = t.id === state.activeTerrainTrailId ? "active" : "";
        return `<button type="button" class="pill ${active}" data-terrain-trail="${t.id}">${escapeHTML(t.title.split("（")[0])}</button>`;
      })
      .join("");
  }

  function renderTerrainHud(wpIdx, progress) {
    const trail = window.OUTDOOR_DATA.trails.find((t) => t.id === state.activeTerrainTrailId);
    if (!trail || !trail.topo?.waypoints?.length) return;
    const wps = trail.topo.waypoints;
    const idx = Math.max(0, Math.min(wps.length - 1, wpIdx));
    state.activeTerrainWpIdx = idx;
    const wp = wps[idx];

    const slider = document.getElementById("terrainProgressSlider");
    if (slider) slider.value = String(Math.round((progress ?? idx / Math.max(1, wps.length - 1)) * 100));

    const label = document.getElementById("terrainProgressLabel");
    if (label) label.textContent = `${wp.name} · 海拔 ${wp.altM}m`;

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
      const focusGears = (wp.focusGears || []).map(findGearById).filter(Boolean);
      card.innerHTML = `
        <div class="hud-wp-head">
          <div>
            <span class="hud-badge-alt">海拔 ${wp.altM}m</span>
            <h4>${escapeHTML(wp.name)}</h4>
          </div>
        </div>
        <div class="hud-env-row">
          <span class="hud-env-chip">🌡 ${escapeHTML(wp.temp)}</span>
          <span class="hud-env-chip">💨 ${escapeHTML(wp.wind)}</span>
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
                <small>${formatWeight(g.weightG)}</small>
              </button>`
              )
              .join("")}
          </div>
        </div>
      `;
    }
  }

  function ensureTerrainViewer() {
    if (!window.TrailGear3D) return;
    renderTerrainTrailPills();
    const canvas = document.getElementById("trailTerrainCanvas");
    if (!canvas) return;
    if (!terrainViewer) {
      terrainViewer = window.TrailGear3D.createTrailTerrainViewer(canvas, {
        onWaypointChange: (wpIdx, progress) => renderTerrainHud(wpIdx, progress)
      });
    }
    const trail =
      window.OUTDOOR_DATA.trails.find((t) => t.id === state.activeTerrainTrailId) ||
      window.OUTDOOR_DATA.trails[0];
    if (trail) {
      terrainViewer.setTrail(trail);
    }
  }

  // ---------- Concrete 3D Backpack Packing Controller ----------
  function renderPack3dHud(analysis) {
    const hud = document.getElementById("pack3dHud");
    if (!hud || !window.TrailGear3D) return;
    const metaMap = window.TrailGear3D.ZONE_META;
    const statusMap = {
      ideal: { cls: "hud-status-ok", title: "✓ 重心分布理想" },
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
              ${
                items.length
                  ? items.map((r) => escapeHTML(r.gear.name.split(" ")[0])).join(" · ")
                  : "暂无装填"
              }
            </div>
          </button>`;
      })
      .join("");

    const focusRule =
      state.pack3dZone !== "all" && metaMap[state.pack3dZone]
        ? `<div class="hud-rule-tip"><strong>${escapeHTML(metaMap[state.pack3dZone].label)}：</strong>${escapeHTML(metaMap[state.pack3dZone].rule)}</div>`
        : `<div class="hud-rule-tip"><strong>打包法则：</strong>点击下方任意仓位可在 3D 背包中单独高亮该层装备，也可切换「爆炸拆解」查看内部排布。</div>`;

    const wornSummary = analysis.wornList.length
      ? `<div class="hud-worn-note">穿戴在身（不入包）：${analysis.wornList.map((r) => `${escapeHTML(r.gear.name)} (${formatWeight(r.gear.weightG * r.qty)})`).join("、")}</div>`
      : "";

    hud.innerHTML = `
      <div class="hud-balance-box ${st.cls}">
        <div class="hud-balance-head">
          <strong>${st.title}</strong>
          <span class="num">背负模拟 ${(analysis.totalPackedG / 1000).toFixed(2)} kg</span>
        </div>
        <p>${escapeHTML(analysis.balanceMsg)}</p>
      </div>

      ${focusRule}

      <div class="zone-grid-head">
        <span>按仓位高亮透视</span>
        ${
          state.pack3dZone !== "all"
            ? `<button type="button" class="btn btn-ghost btn-xs" data-pack3d-zone="all">显示全部仓位</button>`
            : ""
        }
      </div>
      <div class="zone-grid">${zoneButtons}</div>
      ${wornSummary}
    `;
  }

  function ensurePack3DViewer() {
    if (!window.TrailGear3D) return;
    const canvas = document.getElementById("pack3dCanvas");
    if (!canvas) return;
    if (!pack3dViewer) {
      pack3dViewer = window.TrailGear3D.createPack3DViewer(canvas, {
        onAnalysisUpdate: (analysis) => renderPack3dHud(analysis),
        onGearClick: (gearId) => openDetailModal(gearId)
      });
    }
    const pack = getActivePack();
    const m = computePackMetrics(pack);
    pack3dViewer.setViewMode(state.pack3dMode);
    pack3dViewer.setActiveZone(state.pack3dZone);
    pack3dViewer.setPackRows(m.rows);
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
    container.innerHTML = window.OUTDOOR_DATA.trails
      .map((trail) => {
        const { gearIds, variant } = getTrailActiveGearIds(trail);
        const gears = gearIds.map(findGearById).filter(Boolean);
        const baseWeight = gears
          .filter((g) => (g.defaultCarry || "base") === "base")
          .reduce((s, g) => s + g.weightG, 0);
        const totalWeight = gears.reduce((s, g) => s + g.weightG, 0);
        const totalPrice = gears.reduce((s, g) => s + (g.price || 0), 0);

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
                </div>
              </div>
              <div class="trail-import-col">
                <div class="trail-import-btns">
                  <button class="btn btn-primary btn-sm" data-import-trail="${trail.id}" data-import-mode="new">
                    导入为独立清单 (${gears.length}件)
                  </button>
                  <button class="btn btn-outline btn-sm" data-import-trail="${trail.id}" data-import-mode="merge">
                    合并到当前清单
                  </button>
                </div>
                <span style="font-size:12px; color:var(--ink-muted);" class="num">
                  基础背负 ${formatWeight(baseWeight)} · 总重 ${formatWeight(totalWeight)} · 预算约 ${formatPrice(totalPrice)}
                </span>
              </div>
            </div>

            ${variantSwitcher}

            <div class="trail-author-note">
              <strong>真实上山心得：</strong>${escapeHTML(trail.authorNote)}
            </div>

            <div class="trail-gear-grid">
              ${gears
                .map(
                  (g) => `
                <div class="trail-gear-mini" data-action="detail" data-id="${g.id}">
                  <div class="brand-inline-cell">
                    ${gearPhotoHTML(g, "mini")}
                    <div class="trail-gear-meta">
                      <strong>${escapeHTML(g.name)}</strong>
                      <small class="inline-brand-meta">${brandLogo(g.brand, "xs")}<span>${escapeHTML(g.brand)} · ${escapeHTML(getCategoryLabel(g.category))}</span></small>
                    </div>
                  </div>
                  <span class="trail-gear-weight">${formatWeight(g.weightG)}</span>
                </div>`
                )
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

  function importTrailToPack(trailId, mode = "new") {
    const trail = window.OUTDOOR_DATA.trails.find((t) => t.id === trailId);
    if (!trail) return;

    const { gearIds, variant } = getTrailActiveGearIds(trail);
    const shortTitle = trail.title.split("（")[0];
    const variantSuffix = variant ? `·${variant.label.split("（")[0]}` : "";
    const packName = `${shortTitle}${variantSuffix}`;

    if (mode === "new") {
      const newPack = {
        id: `pack-${Date.now()}`,
        name: packName,
        trailId: trail.id,
        items: gearIds.map((gearId) => ({
          gearId,
          qty: 1,
          status: "wishlist",
          carryType: inferDefaultCarry(gearId, state.customGears)
        }))
      };
      state.packs.push(newPack);
      state.activePackId = newPack.id;
      saveState();
      updateStaticCountsAndBadges();
      showToast(`已创建专属行程清单「${packName}」（${gearIds.length} 件装备）`);
      switchView("mypack");
      return;
    }

    const pack = getActivePack();
    if (!pack) return;
    let addedCount = 0;
    gearIds.forEach((gearId) => {
      if (!pack.items.some((i) => i.gearId === gearId)) {
        pack.items.push({
          gearId,
          qty: 1,
          status: "wishlist",
          carryType: inferDefaultCarry(gearId, state.customGears)
        });
        addedCount++;
      }
    });

    saveState();
    updateStaticCountsAndBadges();
    showToast(
      addedCount > 0
        ? `已将 ${addedCount} 件装备合并到「${pack.name}」`
        : `该线路装备均已在「${pack.name}」中`
    );
    switchView("mypack");
  }

  // ---------- My Pack & Multi-Pack Logic ----------
  function addToPack(gearId, status = "wishlist", carryTypeOverride = null) {
    const pack = getActivePack();
    if (!pack) return;
    const existing = pack.items.find((i) => i.gearId === gearId);
    if (existing) {
      showToast(`该装备已在「${pack.name}」中，可在清单页调整数量`);
      return;
    }
    const carryType = carryTypeOverride || inferDefaultCarry(gearId, state.customGears);
    pack.items.push({ gearId, qty: 1, status, carryType });
    saveState();
    updateStaticCountsAndBadges();
    renderCatalog();
    showToast(`已加入「${pack.name}」`);
  }

  function createNewPack() {
    const name = prompt("给新的行程清单起个名字（例如：国庆雨崩轻装、周末清凉峰）：", `新行程清单 ${state.packs.length + 1}`);
    if (name === null) return;
    const trimmed = name.trim();
    if (!trimmed) return;

    const newPack = {
      id: `pack-${Date.now()}`,
      name: trimmed,
      trailId: null,
      items: []
    };
    state.packs.push(newPack);
    state.activePackId = newPack.id;
    saveState();
    updateStaticCountsAndBadges();
    renderPack();
    showToast(`已新建行程清单「${trimmed}」`);
  }

  function renameActivePack() {
    const pack = getActivePack();
    if (!pack) return;
    const name = prompt("输入新的清单名称：", pack.name);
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
    const copy = {
      id: `pack-${Date.now()}`,
      name: `${pack.name} (副本)`,
      trailId: pack.trailId,
      items: pack.items.map((i) => ({ ...i }))
    };
    state.packs.push(copy);
    state.activePackId = copy.id;
    saveState();
    updateStaticCountsAndBadges();
    renderPack();
    showToast(`已复制行程清单「${copy.name}」`);
  }

  function deleteActivePack() {
    if (state.packs.length <= 1) {
      showToast("至少保留一个行程清单，如需重置请点「清空装备」");
      return;
    }
    const pack = getActivePack();
    if (!pack) return;
    if (!confirm(`确定要删除行程清单「${pack.name}」吗？（自定义收录的装备会保留在装备库中）`)) return;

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
        const count = p.items.reduce((s, i) => s + i.qty, 0);
        const active = p.id === state.activePackId ? "active" : "";
        return `
          <button class="pack-tab ${active}" data-switch-pack="${p.id}">
            <span>${escapeHTML(p.name)}</span>
            <span class="pack-tab-count">${count}</span>
          </button>`;
      })
      .join("");

    const delBtn = document.getElementById("deletePackBtn");
    delBtn.disabled = state.packs.length <= 1;
  }

  function renderPack() {
    renderPackTabs();
    const pack = getActivePack();
    const m = computePackMetrics(pack);

    if (pack3dViewer) {
      pack3dViewer.setPackRows(m.rows);
    }

    document.getElementById("packBaseWeight").textContent = `${(m.baseWeightG / 1000).toFixed(2)} kg`;
    document.getElementById("packWeightTier").textContent = getWeightTierText(m.baseWeightG, m.totalWeightG);
    document.getElementById("packTotalWeight").textContent = `${(m.totalWeightG / 1000).toFixed(2)} kg`;
    document.getElementById("packCarrySplit").textContent =
      `穿戴 ${formatWeight(m.wornWeightG)} · 消耗品 ${formatWeight(m.consumableWeightG)}`;
    document.getElementById("packTotalPrice").textContent = `¥${m.totalPrice.toLocaleString("zh-CN")}`;
    document.getElementById("packOwnedSummary").textContent =
      `已拥有/已装包 ${m.ownedCount} 项 · 计划购入 ${m.wishCount} 项`;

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
    if (!m.rows.length) {
      tableWrap.innerHTML = `
        <div class="empty-state">
          <h3>「${escapeHTML(pack.name)}」还是空的</h3>
          <p>可以从「装备库」挑选装备、从「线路清单」一键导入整套方案，或者直接录入你自己的装备与水/路餐消耗品。</p>
          <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" id="emptyGoTrails">去线路清单一键导入</button>
            <button class="btn btn-outline btn-sm" id="emptyAddCustom">+ 录入我的第一件装备</button>
          </div>
        </div>
      `;
      document.getElementById("emptyGoTrails").addEventListener("click", () => switchView("trails"));
      document.getElementById("emptyAddCustom").addEventListener("click", () => openCustomGearModal(null));
      return;
    }

    tableWrap.innerHTML = `
      <table class="pack-table">
        <thead>
          <tr>
            <th>装备</th>
            <th>分类</th>
            <th>携带属性</th>
            <th>状态</th>
            <th>数量</th>
            <th>小计重量</th>
            <th>小计参考价</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          ${m.rows
            .map(
              (r) => `
            <tr>
              <td>
                <div class="brand-inline-cell">
                  ${gearPhotoHTML(r.gear, "mini")}
                  <div>
                    <strong style="cursor:pointer;" data-action="detail" data-id="${r.gear.id}">${escapeHTML(r.gear.name)}</strong>
                    <div class="inline-brand-meta" style="font-size:12px; color:var(--ink-muted);">
                      ${brandLogo(r.gear.brand, "xs")}<span>${escapeHTML(r.gear.brand)} ${r.gear.isCustom ? "· 我的收录" : ""}</span>
                    </div>
                  </div>
                </div>
              </td>
              <td><span class="tag-cat">${escapeHTML(getCategoryLabel(r.gear.category))}</span></td>
              <td>
                <select class="status-select carry-select carry-${r.carryType}" data-pack-carry="${r.gear.id}">
                  <option value="base" ${r.carryType === "base" ? "selected" : ""}>基础背负</option>
                  <option value="worn" ${r.carryType === "worn" ? "selected" : ""}>穿戴在身</option>
                  <option value="consumable" ${r.carryType === "consumable" ? "selected" : ""}>消耗品</option>
                </select>
              </td>
              <td>
                <select class="status-select" data-pack-status="${r.gear.id}">
                  <option value="owned" ${r.status === "owned" ? "selected" : ""}>已拥有</option>
                  <option value="packed" ${r.status === "packed" ? "selected" : ""}>✓ 已装包</option>
                  <option value="wishlist" ${r.status === "wishlist" ? "selected" : ""}>计划购入</option>
                </select>
              </td>
              <td>
                <div class="qty-control">
                  <button class="qty-btn" data-qty-delta="-1" data-id="${r.gear.id}">−</button>
                  <span class="num">${r.qty}</span>
                  <button class="qty-btn" data-qty-delta="1" data-id="${r.gear.id}">+</button>
                </div>
              </td>
              <td class="num">${formatWeight(r.gear.weightG * r.qty)}</td>
              <td class="num">${formatPrice((r.gear.price || 0) * r.qty)}</td>
              <td>
                <div class="table-row-actions">
                  ${
                    r.gear.isCustom
                      ? `<button class="btn btn-ghost btn-xs" data-action="edit-custom" data-id="${r.gear.id}">编辑</button>`
                      : ""
                  }
                  <button class="btn btn-ghost btn-xs danger-text" data-pack-remove="${r.gear.id}">移除</button>
                </div>
              </td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    `;
  }

  // ---------- Markdown & JSON Export / Import ----------
  function exportPackMarkdown() {
    const pack = getActivePack();
    const m = computePackMetrics(pack);
    if (!m.rows.length) {
      showToast("当前清单为空，请先添加装备");
      return;
    }

    const lines = [
      `## ${pack.name} — 徒步装备清单（山径装备志）`,
      "",
      `- **基础背负 (Base Weight)**：${(m.baseWeightG / 1000).toFixed(2)} kg（${m.baseWeightG} g）`,
      `- **穿戴在身**：${formatWeight(m.wornWeightG)} · **消耗品**：${formatWeight(m.consumableWeightG)}`,
      `- **出发总重**：${(m.totalWeightG / 1000).toFixed(2)} kg · **参考总预算**：¥${m.totalPrice.toLocaleString("zh-CN")}`,
      "",
      "| 装备 | 品牌 | 分类 | 携带属性 | 状态 | 数量 | 重量 | 参考价 |",
      "| --- | --- | --- | --- | --- | --- | --- | --- |"
    ];

    m.rows.forEach((r) => {
      lines.push(
        `| ${r.gear.name} | ${r.gear.brand} | ${getCategoryLabel(r.gear.category)} | ${CARRY_TYPES[r.carryType]} | ${STATUS_LABELS[r.status] || r.status} | ${r.qty} | ${formatWeight(r.gear.weightG * r.qty)} | ${formatPrice((r.gear.price || 0) * r.qty)} |`
      );
    });

    const md = lines.join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(md)
        .then(() => showToast("已复制 Markdown 清单到剪贴板，可直接粘贴到小红书/知乎/笔记！"))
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
      version: 2,
      exportedAt: new Date().toISOString(),
      activePackId: state.activePackId,
      packs: state.packs,
      customGears: state.customGears
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `trailgear-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("已下载本地 JSON 备份文件");
  }

  function handleImportBackupJSON(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!parsed || !Array.isArray(parsed.packs) || parsed.packs.length === 0) {
          showToast("备份文件格式无效：缺少 packs 数据");
          return;
        }
        if (!confirm(`确认导入备份吗？将覆盖当前的 ${state.packs.length} 个行程清单与自录装备。`)) {
          return;
        }
        const incomingCustom = Array.isArray(parsed.customGears) ? parsed.customGears : [];
        const incomingPacks = parsed.packs.map((p, idx) => ({
          id: String(p.id || `pack-imp-${Date.now()}-${idx}`),
          name: String(p.name || `导入清单 ${idx + 1}`),
          trailId: p.trailId || null,
          items: Array.isArray(p.items)
            ? p.items.map((i) => normalizePackItem(i, incomingCustom)).filter(Boolean)
            : []
        }));

        state.customGears = incomingCustom;
        state.packs = incomingPacks;
        state.activePackId = incomingPacks.some((p) => p.id === parsed.activePackId)
          ? parsed.activePackId
          : incomingPacks[0].id;

        saveState();
        updateStaticCountsAndBadges();
        renderCompareTray();
        renderPack();
        renderCatalog();
        showToast(`导入成功：已恢复 ${incomingPacks.length} 个行程清单与 ${incomingCustom.length} 件自录装备`);
      } catch {
        showToast("解析 JSON 文件失败，请检查文件是否损坏");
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
    const m = computePackMetrics(pack);
    const canvas = document.getElementById("shareCardCanvas");
    const ctx = canvas.getContext("2d");

    const isDark = state.shareTheme === "alpine";
    const palette = isDark
      ? {
          bg: "#15251f",
          card: "#1e332b",
          cardBorder: "#2d4a3f",
          ink: "#f4f3ee",
          inkSub: "#b8c7bf",
          inkMuted: "#879c92",
          accent: "#e8704c",
          accentBg: "rgba(232, 112, 76, 0.16)",
          barBg: "#2a4138",
          divider: "#2b453b"
        }
      : {
          bg: "#f6f5f0",
          card: "#ffffff",
          cardBorder: "#e2dfd5",
          ink: "#1b2420",
          inkSub: "#53605a",
          inkMuted: "#7b8781",
          accent: "#d95d39",
          accentBg: "#fbece7",
          barBg: "#eae7de",
          divider: "#ece9e0"
        };

    const W = 900;
    const P = 48;
    const rowH = 54;
    const headerH = 210;
    const kpiH = 116;
    const barBoxH = 110;
    const tableHeadH = 44;
    const footerH = 74;
    const rowsCount = Math.max(1, m.rows.length);
    const H = Math.max(1200, headerH + kpiH + barBoxH + tableHeadH + rowsCount * rowH + footerH + 72);

    const dpr = 2;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = "100%";
    canvas.style.height = "auto";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle top accent bar
    ctx.fillStyle = palette.accent;
    ctx.fillRect(0, 0, W, 8);

    // Brand eyebrow
    ctx.fillStyle = palette.accentBg;
    roundRect(ctx, P, 40, 236, 32, 16);
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.font = '600 14px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText("▲ 山径装备志 · 徒步实战清单", P + 16, 61);

    // Date stamp
    const today = new Date().toLocaleDateString("zh-CN");
    ctx.fillStyle = palette.inkMuted;
    ctx.font = '500 14px -apple-system, "PingFang SC", sans-serif';
    const dateLabel = `生成于 ${today}`;
    ctx.fillText(dateLabel, W - P - ctx.measureText(dateLabel).width, 61);

    // Pack Title
    ctx.fillStyle = palette.ink;
    ctx.font = '700 38px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(truncateCanvasText(ctx, pack.name, W - P * 2), P, 126);

    // Subtitle / Tier
    ctx.fillStyle = palette.inkSub;
    ctx.font = '500 17px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(
      `共 ${m.rows.length} 项装备 · ${getWeightTierText(m.baseWeightG, m.totalWeightG)}`,
      P,
      162
    );

    // KPI Cards Row
    const kpiY = 192;
    const gap = 16;
    const cardW = (W - P * 2 - gap * 2) / 3;
    const kpis = [
      {
        label: "基础背负 (Base Weight)",
        val: `${(m.baseWeightG / 1000).toFixed(2)} kg`,
        sub: `${m.baseWeightG} g · 不含穿戴与消耗品`,
        highlight: true
      },
      {
        label: "出发总重量",
        val: `${(m.totalWeightG / 1000).toFixed(2)} kg`,
        sub: `穿戴 ${formatWeight(m.wornWeightG)} / 消耗 ${formatWeight(m.consumableWeightG)}`
      },
      {
        label: "参考总预算",
        val: `¥${m.totalPrice.toLocaleString("zh-CN")}`,
        sub: `已备 ${m.ownedCount} 项 · 待购 ${m.wishCount} 项`
      }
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

    // Weight Breakdown Bar Card
    const barY = kpiY + kpiH + 18;
    ctx.fillStyle = palette.card;
    ctx.strokeStyle = palette.cardBorder;
    roundRect(ctx, P, barY, W - P * 2, barBoxH, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.inkMuted;
    ctx.font = '600 13px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText("基础背负 · 各类别重量占比", P + 20, barY + 28);

    const innerBarW = W - P * 2 - 40;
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
    } else {
      ctx.fillStyle = palette.inkMuted;
      ctx.font = '400 13px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText("暂无基础背负类装备", innerBarX, barY + 84);
    }

    // Gear Table Card
    const tableY = barY + barBoxH + 18;
    const tableH = tableHeadH + rowsCount * rowH + 12;
    ctx.fillStyle = palette.card;
    ctx.strokeStyle = palette.cardBorder;
    roundRect(ctx, P, tableY, W - P * 2, tableH, 14);
    ctx.fill();
    ctx.stroke();

    // Table Header
    ctx.fillStyle = palette.inkMuted;
    ctx.font = '600 13px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText("装备 / 品牌", P + 20, tableY + 29);
    ctx.fillText("分类与属性", P + 460, tableY + 29);
    ctx.fillText("重量", P + 650, tableY + 29);
    ctx.fillText("参考价", P + 732, tableY + 29);

    ctx.strokeStyle = palette.divider;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(P + 16, tableY + tableHeadH);
    ctx.lineTo(W - P - 16, tableY + tableHeadH);
    ctx.stroke();

    // Rows
    m.rows.forEach((r, idx) => {
      const y = tableY + tableHeadH + idx * rowH;
      if (idx > 0) {
        ctx.strokeStyle = palette.divider;
        ctx.beginPath();
        ctx.moveTo(P + 16, y);
        ctx.lineTo(W - P - 16, y);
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

      // Category & carry badge
      ctx.fillStyle = palette.inkSub;
      ctx.font = '500 13px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(
        `${getCategoryLabel(r.gear.category)} · ${CARRY_TYPES[r.carryType]}`,
        P + 460,
        y + 33
      );

      // Weight
      ctx.fillStyle = palette.ink;
      ctx.font = '600 14px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(formatWeight(r.gear.weightG * r.qty), P + 650, y + 33);

      // Price
      ctx.fillStyle = palette.inkSub;
      ctx.font = '500 14px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(formatPrice((r.gear.price || 0) * r.qty), P + 732, y + 33);
    });

    // Footer
    const footY = H - 30;
    ctx.fillStyle = palette.inkMuted;
    ctx.font = '500 13px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText("山径装备志 · TrailGear — 挑对一件装备，少背两斤弯路", P, footY);
    const footRight = "实测装备库 · 线路清单 · 轻量化计重";
    ctx.fillText(footRight, W - P - ctx.measureText(footRight).width, footY);
  }

  function openShareCardModal() {
    const pack = getActivePack();
    const m = computePackMetrics(pack);
    if (!m.rows.length) {
      showToast("当前清单为空，请先添加装备再生成长图");
      return;
    }
    openModal("shareCardModal");
    renderShareCardCanvas();
  }

  function downloadShareCardPNG() {
    const pack = getActivePack();
    const canvas = document.getElementById("shareCardCanvas");
    const link = document.createElement("a");
    const safeName = (pack?.name || "pack").replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, "_");
    link.download = `山径装备志-${safeName}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("已保存高清 PNG 清单长图！");
  }

  // ---------- Custom Gear Create / Edit / Delete ----------
  function openCustomGearModal(editGearId = null) {
    const form = document.getElementById("customGearForm");
    const titleEl = document.getElementById("customGearTitle");
    const submitBtn = document.getElementById("customGearSubmitBtn");
    const deleteBtn = document.getElementById("deleteCustomGearBtn");
    const statusField = document.getElementById("customStatusField");

    form.reset();
    form.elements.editId.value = "";

    if (editGearId) {
      const g = state.customGears.find((x) => x.id === editGearId);
      if (!g) return;

      titleEl.textContent = "编辑自定义装备";
      submitBtn.textContent = "保存修改";
      deleteBtn.classList.remove("hidden");
      statusField.classList.add("hidden");

      form.elements.editId.value = g.id;
      form.elements.name.value = g.name;
      form.elements.brand.value = g.brand;
      form.elements.category.value = g.category;
      form.elements.carryType.value = g.defaultCarry || "base";
      form.elements.weightG.value = g.weightG;
      form.elements.price.value = g.price || 0;
      form.elements.membrane.value = g.membrane && g.membrane !== "用户自定义收录" ? g.membrane : "";
      form.elements.notes.value = g.buyingAdvice || g.summary || "";
      form.elements.alsoAddToCatalog.checked = g.showInCatalog !== false;
    } else {
      titleEl.textContent = "添加我的自定义装备";
      submitBtn.textContent = "保存到当前清单";
      deleteBtn.classList.add("hidden");
      statusField.classList.remove("hidden");
    }

    openModal("customGearModal");
  }

  function handleCustomGearSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const editId = String(fd.get("editId") || "").trim();
    const name = String(fd.get("name") || "").trim();
    const brand = String(fd.get("brand") || "").trim();
    const category = String(fd.get("category") || "accessories");
    const carryType = String(fd.get("carryType") || "base");
    const status = String(fd.get("status") || "owned");
    const weightG = Math.max(1, Number(fd.get("weightG") || 0));
    const price = Math.max(0, Number(fd.get("price") || 0));
    const membrane = String(fd.get("membrane") || "").trim() || "用户自定义收录";
    const notes = String(fd.get("notes") || "").trim();
    const alsoAddToCatalog = fd.get("alsoAddToCatalog") === "on";

    if (!name || !brand || !weightG) return;

    if (editId) {
      const existing = state.customGears.find((g) => g.id === editId);
      if (existing) {
        existing.name = name;
        existing.brand = brand;
        existing.category = category;
        existing.defaultCarry = carryType;
        existing.weightG = weightG;
        existing.price = price;
        existing.membrane = membrane;
        existing.summary = notes || "由用户手动添加的个人装备。";
        existing.buyingAdvice = notes || "";
        existing.showInCatalog = alsoAddToCatalog;
      }
      saveState();
      updateStaticCountsAndBadges();
      closeModal("customGearModal");
      renderCatalog();
      renderCompareTray();
      if (state.activeView === "mypack") renderPack();
      showToast(`已更新自录装备「${name}」`);
      return;
    }

    const newId = `custom-${Date.now()}`;
    const newGear = {
      id: newId,
      name,
      brand,
      category,
      defaultCarry: carryType,
      price,
      weightG,
      rating: null,
      membrane,
      waterproof: "—",
      breathability: "—",
      scenarios: ["个人私藏"],
      trails: [],
      summary: notes || "由用户手动添加的个人装备。",
      pros: [],
      cons: [],
      buyingAdvice: notes || "",
      isCustom: true,
      showInCatalog: alsoAddToCatalog
    };

    state.customGears.unshift(newGear);
    const pack = getActivePack();
    if (pack) {
      pack.items.unshift({ gearId: newId, qty: 1, status, carryType });
    }
    saveState();
    updateStaticCountsAndBadges();

    e.target.reset();
    closeModal("customGearModal");
    showToast(`已保存「${name}」到「${pack ? pack.name : "我的清单"}」`);
    renderCatalog();
    if (state.activeView === "mypack") renderPack();
  }

  function handleDeleteCustomGear() {
    const form = document.getElementById("customGearForm");
    const editId = form.elements.editId.value;
    if (!editId) return;
    const g = state.customGears.find((x) => x.id === editId);
    if (!g) return;
    if (!confirm(`确定彻底删除自录装备「${g.name}」吗？它将同时从所有行程清单和对比栏中移除。`)) {
      return;
    }

    state.customGears = state.customGears.filter((x) => x.id !== editId);
    state.packs.forEach((p) => {
      p.items = p.items.filter((i) => i.gearId !== editId);
    });
    state.compareIds = state.compareIds.filter((id) => id !== editId);

    saveState();
    updateStaticCountsAndBadges();
    closeModal("customGearModal");
    closeModal("detailModal");
    renderCompareTray();
    renderCatalog();
    if (state.activeView === "mypack") renderPack();
    showToast(`已删除自录装备「${g.name}」`);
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
    // Top navigation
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
          state.category = "shell";
          switchView("catalog");
          document.getElementById("view-catalog").scrollIntoView({ behavior: "smooth" });
        } else {
          switchView(target);
        }
      });
    });

    // 30s Shell Finder modal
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

    // Category filter pills
    document.getElementById("categoryPills").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      state.category = btn.dataset.cat;
      renderCatalog();
    });

    // Search & filters
    document.getElementById("searchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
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

    // Global delegated clicks
    document.addEventListener("click", (e) => {
      const actionEl = e.target.closest("[data-action]");
      if (actionEl) {
        const { action, id } = actionEl.dataset;
        if (action === "detail") openDetailModal(id);
        if (action === "edit-custom") {
          closeModal("detailModal");
          openCustomGearModal(id);
        }
        if (action === "compare") {
          toggleCompare(id);
          if (!document.getElementById("detailModal").classList.contains("hidden")) {
            openDetailModal(id);
          }
        }
        if (action === "add-pack") {
          addToPack(id);
          if (!document.getElementById("detailModal").classList.contains("hidden")) {
            openDetailModal(id);
          }
          if (!document.getElementById("compareModal").classList.contains("hidden")) {
            openCompareModal();
          }
          if (!document.getElementById("shellFinderModal").classList.contains("hidden")) {
            renderShellFinder();
          }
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

    // Compare tray buttons
    document.getElementById("clearCompareBtn").addEventListener("click", () => {
      state.compareIds = [];
      renderCompareTray();
      renderCatalog();
    });
    document.getElementById("openCompareModalBtn").addEventListener("click", openCompareModal);

    // Custom gear modal openers, submit, delete
    document.getElementById("openCustomGearBtn").addEventListener("click", () => openCustomGearModal(null));
    document.getElementById("packAddCustomBtn").addEventListener("click", () => openCustomGearModal(null));
    document.getElementById("customGearForm").addEventListener("submit", handleCustomGearSubmit);
    document.getElementById("deleteCustomGearBtn").addEventListener("click", handleDeleteCustomGear);

    // Multi-pack switcher & management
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

    // Pack table interactions
    document.getElementById("packTableWrap").addEventListener("change", (e) => {
      const pack = getActivePack();
      if (!pack) return;

      const statusSel = e.target.closest("[data-pack-status]");
      if (statusSel) {
        const item = pack.items.find((i) => i.gearId === statusSel.dataset.packStatus);
        if (item) {
          item.status = statusSel.value;
          saveState();
          renderPack();
        }
        return;
      }

      const carrySel = e.target.closest("[data-pack-carry]");
      if (carrySel) {
        const item = pack.items.find((i) => i.gearId === carrySel.dataset.packCarry);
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

      const qtyBtn = e.target.closest("[data-qty-delta]");
      if (qtyBtn) {
        const delta = Number(qtyBtn.dataset.qtyDelta);
        const item = pack.items.find((i) => i.gearId === qtyBtn.dataset.id);
        if (item) {
          item.qty = Math.max(1, item.qty + delta);
          saveState();
          updateStaticCountsAndBadges();
          renderPack();
        }
        return;
      }

      const removeBtn = e.target.closest("[data-pack-remove]");
      if (removeBtn) {
        pack.items = pack.items.filter((i) => i.gearId !== removeBtn.dataset.packRemove);
        saveState();
        updateStaticCountsAndBadges();
        renderPack();
        renderCatalog();
        showToast("已从当前清单移除");
      }
    });

    // Pack header actions: Share Card, Markdown, JSON Export/Import, Clear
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
    document.getElementById("exportJsonBtn").addEventListener("click", exportBackupJSON);
    document.getElementById("importJsonBtn").addEventListener("click", () => {
      document.getElementById("importJsonInput").click();
    });
    document.getElementById("importJsonInput").addEventListener("change", handleImportBackupJSON);

    document.getElementById("clearPackBtn").addEventListener("click", () => {
      const pack = getActivePack();
      if (!pack || !pack.items.length) return;
      if (confirm(`确定要清空「${pack.name}」中的所有装备吗？（自定义收录的装备不会丢失）`)) {
        pack.items = [];
        saveState();
        updateStaticCountsAndBadges();
        renderPack();
        renderCatalog();
        showToast("当前清单已清空");
      }
    });

    // 3D Terrain Sandbox controls
    document.getElementById("terrainTrailPills")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-terrain-trail]");
      if (!btn) return;
      state.activeTerrainTrailId = btn.dataset.terrainTrail;
      ensureTerrainViewer();
    });

    document.getElementById("terrainProgressSlider")?.addEventListener("input", (e) => {
      if (!terrainViewer) return;
      terrainViewer.setProgress(Number(e.target.value) / 100);
    });

    document.getElementById("terrainWaypointPills")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-terrain-wp]");
      if (!btn || !terrainViewer) return;
      terrainViewer.selectWaypoint(Number(btn.dataset.terrainWp));
    });

    document.querySelectorAll("[data-terrain-cam]").forEach((btn) => {
      btn.addEventListener("click", () => {
        terrainViewer?.setCameraPreset(btn.dataset.terrainCam);
      });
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

    // 3D Backpack Packing controls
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

    document.getElementById("pack3dResetBtn")?.addEventListener("click", () => {
      pack3dViewer?.resetCamera();
    });

    document.getElementById("pack3dSpinBtn")?.addEventListener("click", (e) => {
      if (!pack3dViewer) return;
      const spinning = pack3dViewer.toggleSpin();
      e.currentTarget.classList.toggle("active", spinning);
      e.currentTarget.textContent = spinning ? "⏸ 停止旋转" : "⟳ 自动旋转";
    });

    // Keep 3D canvases crisp on viewport resize
    window.addEventListener("resize", () => {
      if (state.activeView === "trails") terrainViewer?.resize();
      if (state.activeView === "mypack") pack3dViewer?.resize();
    });

    // Esc key closes open modals
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach((m) => closeModal(m.id));
      }
    });
  }

  // ---------- Init ----------
  function init() {
    saveState(); // Persist any v1 -> v2 migration
    bindEvents();
    updateStaticCountsAndBadges();
    renderCatalog();
    renderCompareTray();
  }

  init();
})();
