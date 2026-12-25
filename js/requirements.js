/**
 * TrailGear v0.3 — Trip Gear Requirements & Missing Check Engine (FR-06)
 * Pure functions; zero DOM dependency; works in Browser and Node.js.
 *
 * Safety Principles (FR-06 6.42):
 * - Never judge safety purely by item name.
 * - Never treat unknown temperature rating as satisfying cold requirements.
 * - Never equate limit temperature (limitTempC) with comfort temperature (comfortTempC).
 * - Needs-confirmation items NEVER count as satisfied in readiness progress.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGRequirements = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const PRIORITY_LABELS = {
    required: "必需装备",
    recommended: "推荐装备",
    optional: "可选装备"
  };

  const STATUS_META = {
    satisfied: { label: "已满足", cls: "req-ok", icon: "✓" },
    in_pack_wishlist: { label: "已加入但待购买", cls: "req-warn", icon: "◐" },
    owned_not_in_pack: { label: "已拥有但未加入", cls: "req-info", icon: "+" },
    needs_confirm: { label: "参数待确认", cls: "req-warn", icon: "?" },
    missing: { label: "缺少装备", cls: "req-danger", icon: "!" },
    not_applicable: { label: "本次不适用", cls: "req-muted", icon: "—" }
  };

  function isTentItem(item, catalog) {
    const cat = item.category || catalog?.category;
    if (cat !== "sleep") return false;
    if (catalog?.specs && catalog.specs.capacityPersons !== undefined) return true;
    return /帐|tent|bivy|tarp|天幕/i.test(item.name || "");
  }

  function isSleepingBagItem(item, catalog) {
    const cat = item.category || catalog?.category;
    if (cat !== "sleep") return false;
    if (catalog?.specs && catalog.specs.fillWeightG !== undefined) return true;
    return /睡袋|sleeping\s*bag|quilt|被/i.test(item.name || "");
  }

  function isSleepingPadItem(item, catalog) {
    const cat = item.category || catalog?.category;
    if (cat !== "sleep") return false;
    if (catalog?.specs && catalog.specs.rValue !== undefined) return true;
    return /防潮垫|蛋槽|充气垫|pad|mat/i.test(item.name || "");
  }

  function isHeadlampItem(item, catalog) {
    const cat = item.category || catalog?.category;
    if (cat !== "accessories") return false;
    if (catalog?.specs && catalog.specs.maxLumens !== undefined) return true;
    return /头灯|headlamp|灯|nu25|spot/i.test(item.name || "");
  }

  function isTrekkingPoleItem(item, catalog) {
    const cat = item.category || catalog?.category;
    if (cat !== "accessories") return false;
    if (catalog?.specs && catalog.specs.lockType !== undefined) return true;
    return /登山杖|手杖|pole|杖/i.test(item.name || "");
  }

  /**
   * Build dynamic requirement definitions based on trip metadata (FR-06 6.38 & 6.41).
   */
  function buildTripRequirements(pack) {
    const lodging = pack?.lodging || "camp";
    const isCamp = lodging === "camp";
    const rainRisk = pack?.rainRisk || "medium";
    const minTemp =
      pack?.minTempC !== null && pack?.minTempC !== undefined && pack?.minTempC !== ""
        ? Number(pack.minTempC)
        : null;
    const days = Math.max(1, Number(pack?.days || 1));

    return [
      {
        requirementId: "rain-protection",
        name: "防雨外层（冲锋衣/雨壳）",
        priority: rainRisk === "low" ? "recommended" : "required",
        applicable: true,
        category: "shell",
        reason:
          rainRisk === "high"
            ? "行程降水风险高（山脊阵雨/持续降雨），必须携带可靠防水外层防失温"
            : rainRisk === "medium"
            ? "山地天气多变存在局地阵雨或强风风险，建议必带防风雨外层"
            : "晴朗天气为主，可作为应急防风外层",
        match: (item, catalog) => (item.category || catalog?.category) === "shell"
      },
      {
        requirementId: "backpack",
        name: "徒步背包",
        priority: "required",
        applicable: true,
        category: "pack",
        reason: isCamp ? "自背露营需要合适容量的重装背负系统" : "需要背包收纳衣物、补水与应急装备",
        match: (item, catalog) => (item.category || catalog?.category) === "pack"
      },
      {
        requirementId: "footwear",
        name: "徒步鞋",
        priority: "required",
        applicable: true,
        category: "footwear",
        reason: "山地碎石、泥泞或连续下坡需要可靠抓地与脚踝/缓震保护",
        match: (item, catalog) => (item.category || catalog?.category) === "footwear"
      },
      {
        requirementId: "insulation",
        name: "保暖中层 / 静态羽绒",
        priority: (minTemp !== null && minTemp <= 10) || isCamp || days >= 2 ? "required" : "recommended",
        applicable: true,
        category: "insulation",
        reason:
          minTemp !== null && minTemp <= 10
            ? `预计最低温 ${minTemp}°C，停歇或营地极易失温，必须准备动态抓绒或静态羽绒`
            : "多日山地早晚温差大，建议携带保暖层",
        match: (item, catalog) => (item.category || catalog?.category) === "insulation"
      },
      {
        requirementId: "headlamp",
        name: "照明头灯",
        priority: days >= 2 || isCamp ? "required" : "recommended",
        applicable: true,
        category: "accessories",
        reason: "营地照明、夜爬或下撤延误时的强制安全底线（不可仅依赖手机手电筒）",
        match: (item, catalog) => isHeadlampItem(item, catalog)
      },
      {
        requirementId: "shelter",
        name: "庇护帐篷",
        priority: "required",
        applicable: isCamp,
        category: "sleep",
        reason: "自背露营行程必须携带完整帐篷与地钉风绳",
        match: (item, catalog) => isTentItem(item, catalog)
      },
      {
        requirementId: "sleeping-bag",
        name: "睡袋（核对舒适温标）",
        priority: "required",
        applicable: isCamp,
        category: "sleep",
        requiresTempCheck: true,
        reason:
          minTemp !== null
            ? `自背露营预计最低温 ${minTemp}°C，须核对睡袋「舒适温标」是否覆盖该温度（不可用极限温标替代）`
            : "自背露营必须携带合适温标的睡袋，建议填写预计最低温以校核舒适温标",
        match: (item, catalog) => isSleepingBagItem(item, catalog)
      },
      {
        requirementId: "sleeping-pad",
        name: "防潮垫",
        priority: "required",
        applicable: isCamp,
        category: "sleep",
        reason: "隔绝地面传导散热的关键睡眠装备（不可仅靠睡袋保暖）",
        match: (item, catalog) => isSleepingPadItem(item, catalog)
      },
      {
        requirementId: "water-supply",
        name: "饮用水补给",
        priority: "required",
        applicable: true,
        category: "consumable",
        isConsumableCheck: true,
        reason: "出发前务必规划饮水量并在消耗品面板计入重量",
        match: () => false
      },
      {
        requirementId: "trekking-poles",
        name: "登山杖",
        priority: "recommended",
        applicable: true,
        category: "accessories",
        reason: "爬升省力并显著降低连续下坡对膝盖的冲击",
        match: (item, catalog) => isTrekkingPoleItem(item, catalog)
      }
    ];
  }

  /**
   * Evaluate all requirements against a trip's resolved weight rows and personal gear library.
   */
  function evaluateTripRequirements(pack, resolvedMetrics, personalGears = [], catalogById = new Map()) {
    const reqs = buildTripRequirements(pack);
    const activeRows = resolvedMetrics?.activeRows || [];
    const ownedPersonal = (personalGears || []).filter((g) => g.status === "owned");
    const minTemp =
      pack?.minTempC !== null && pack?.minTempC !== undefined && pack?.minTempC !== ""
        ? Number(pack.minTempC)
        : null;

    const results = reqs.map((req) => {
      if (!req.applicable) {
        return {
          ...req,
          status: "not_applicable",
          statusMeta: STATUS_META.not_applicable,
          detail: "当前住宿方式无需此项",
          matchedRows: [],
          ownedSuggestions: []
        };
      }

      // Special check for water supply consumable
      if (req.isConsumableCheck) {
        const waterMl = Number(pack?.consumables?.waterMl || 0);
        const filled = Number.isFinite(waterMl) && waterMl > 0;
        const confirmed = filled && pack.waterConfirmedMl === waterMl;
        const status = !filled ? "missing" : confirmed ? "satisfied" : "needs_confirm";
        const label = !filled ? "未填写" : confirmed ? "已确认补给计划" : "已填，待确认";
        return {
          ...req, status,
          statusMeta: { ...STATUS_META[status], label },
          detail: filled
            ? `携带 ${waterMl} ml · ${pack.waterPlan || "请结合路况核对补水安排"}`
            : "请在消耗品面板填写携带水量",
          matchedRows: [],
          ownedSuggestions: []
        };
      }

      const matchedRows = activeRows.filter((r) => req.match(r.gear, r.catalog));

      if (matchedRows.length > 0) {
        // Check if all matched items are still wishlist (not yet owned/ready/packed)
        const allWishlist = matchedRows.every((r) => r.status === "wishlist");
        if (allWishlist) {
          return {
            ...req,
            status: "in_pack_wishlist",
            statusMeta: STATUS_META.in_pack_wishlist,
            detail: `已加入清单（${matchedRows.map((r) => r.gear.name).join("、")}），但状态仍为「待购买」`,
            matchedRows,
            ownedSuggestions: []
          };
        }

        // Check for unknown weight -> parameter needs confirmation
        const anyUnknownWeight = matchedRows.some((r) => r.unitWeightG === null);
        if (anyUnknownWeight) {
          return {
            ...req,
            status: "needs_confirm",
            statusMeta: STATUS_META.needs_confirm,
            detail: `已加入「${matchedRows[0].gear.name}」，但重量未知，请先补充实际重量`,
            matchedRows,
            ownedSuggestions: []
          };
        }

        // Strict sleeping bag comfort temperature safety check (FR-06 6.42)
        if (req.requiresTempCheck) {
          const bagRow = matchedRows[0];
          const comfortC = bagRow.catalog?.specs?.comfortTempC;
          const isUnverified =
            !bagRow.catalog ||
            bagRow.catalog.weight?.sourceType === "unverified" ||
            (bagRow.catalog.sources || []).some((s) => s.type === "unverified");

          if (comfortC === null || comfortC === undefined) {
            return {
              ...req,
              status: "needs_confirm",
              statusMeta: STATUS_META.needs_confirm,
              detail: `「${bagRow.gear.name}」缺少舒适温标数据，无法确认是否满足保暖需求`,
              matchedRows,
              ownedSuggestions: []
            };
          }
          if (minTemp !== null && comfortC > minTemp) {
            return {
              ...req,
              status: "needs_confirm",
              statusMeta: STATUS_META.needs_confirm,
              detail: `⚠ 「${bagRow.gear.name}」标称舒适温标 ${comfortC}°C 高于行程预计最低温 ${minTemp}°C，存在失温风险（严禁以极限温标替代舒适温标）`,
              matchedRows,
              ownedSuggestions: []
            };
          }
          if (isUnverified) {
            return {
              ...req,
              status: "needs_confirm",
              statusMeta: STATUS_META.needs_confirm,
              detail: `「${bagRow.gear.name}」舒适温标 (${comfortC}°C) 尚未经 EN/ISO 独立核验，请结合实际体感保守确认`,
              matchedRows,
              ownedSuggestions: []
            };
          }
        }

        return {
          ...req,
          status: "satisfied",
          statusMeta: STATUS_META.satisfied,
          detail: `已配置：${matchedRows.map((r) => r.gear.name).join("、")}`,
          matchedRows,
          ownedSuggestions: []
        };
      }

      // Not in pack -> check if user already owns matching personal gear (FR-06 6.41)
      const ownedSuggestions = ownedPersonal.filter((pg) => {
        const cat = pg.gearId ? catalogById.get(pg.gearId) : null;
        return req.match(pg, cat);
      });

      if (ownedSuggestions.length > 0) {
        return {
          ...req,
          status: "owned_not_in_pack",
          statusMeta: STATUS_META.owned_not_in_pack,
          detail: `你的个人装备库中已有「${ownedSuggestions[0].name}」，建议直接加入本行程`,
          matchedRows: [],
          ownedSuggestions
        };
      }

      return {
        ...req,
        status: "missing",
        statusMeta: STATUS_META.missing,
        detail: req.reason,
        matchedRows: [],
        ownedSuggestions: []
      };
    });

    // Readiness calculation (FR-06 6.43): ONLY satisfied applicable required items count!
    const applicableRequired = results.filter((r) => r.applicable && r.priority === "required");
    const satisfiedRequired = applicableRequired.filter((r) => r.status === "satisfied");
    const missingRequired = applicableRequired.filter((r) => r.status === "missing" || r.status === "owned_not_in_pack");
    const confirmRequired = applicableRequired.filter((r) => r.status === "needs_confirm" || r.status === "in_pack_wishlist");

    const readinessPct =
      applicableRequired.length === 0
        ? 100
        : Math.round((satisfiedRequired.length / applicableRequired.length) * 100);

    const applicableRecommended = results.filter((r) => r.applicable && r.priority === "recommended");
    const satisfiedRecommended = applicableRecommended.filter((r) => r.status === "satisfied");

    return {
      results,
      readinessPct,
      requiredTotal: applicableRequired.length,
      requiredSatisfied: satisfiedRequired.length,
      requiredMissingCount: missingRequired.length,
      requiredConfirmCount: confirmRequired.length,
      recommendedTotal: applicableRecommended.length,
      recommendedSatisfied: satisfiedRecommended.length
    };
  }

  return {
    PRIORITY_LABELS,
    STATUS_META,
    buildTripRequirements,
    evaluateTripRequirements
  };
});
