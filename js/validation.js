/**
 * TrailGear v0.3 — Schema Validation & Normalization Module (FR-01 / FR-02)
 * Pure functions; zero DOM dependency; works in Browser and Node.js.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGValidation = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const VALID_CATEGORIES = ["shell", "insulation", "pack", "footwear", "sleep", "accessories"];
  const VALID_WEIGHT_BASIS = ["single", "pair", "set", "complete", "minimum"];
  const VALID_SOURCE_TYPES = ["official", "tested", "third_party", "editorial", "unverified"];
  const VALID_PERSONAL_STATUS = ["owned", "wishlist", "repair", "sold", "retired"];
  const VALID_CARRY_TYPES = ["base", "worn", "consumable"];
  const VALID_PACK_ITEM_STATUS = ["ready", "packed", "wishlist", "excluded"];

  const WEIGHT_BASIS_LABELS = {
    single: "单件",
    pair: "一对/一双",
    set: "一套",
    complete: "完整包装重",
    minimum: "最小使用重"
  };

  const SOURCE_TYPE_LABELS = {
    official: "官方参数",
    tested: "个人实测",
    third_party: "第三方测评",
    editorial: "编辑评价",
    unverified: "待核实"
  };

  const PERSONAL_STATUS_LABELS = {
    owned: "已拥有",
    wishlist: "想购买",
    repair: "待维修",
    sold: "已出售",
    retired: "已淘汰"
  };

  const PACK_ITEM_STATUS_LABELS = {
    ready: "已准备",
    packed: "✓ 已装包",
    wishlist: "待购买",
    excluded: "不携带"
  };

  function toFinitePositiveOrNull(val) {
    if (val === null || val === undefined || val === "") return null;
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return null;
    return Math.round(n * 100) / 100;
  }

  function toFiniteNonNegativeOrNull(val) {
    if (val === null || val === undefined || val === "") return null;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return null;
    return Math.round(n * 100) / 100;
  }

  function sanitizeText(val, fallback = "") {
    if (val === null || val === undefined) return fallback;
    return String(val).trim();
  }

  /**
   * Normalize a catalog gear item into v0.3 standard schema while keeping
   * v0.2 read-compatibility fields (weightG, price) derived safely.
   */
  function normalizeCatalogGear(raw) {
    if (!raw || typeof raw !== "object") return null;
    const id = sanitizeText(raw.id);
    const name = sanitizeText(raw.name);
    if (!id || !name) return null;

    const category = VALID_CATEGORIES.includes(raw.category) ? raw.category : "accessories";

    // Weight object (FR-01 6.3)
    const rawWeightObj = raw.weight && typeof raw.weight === "object" ? raw.weight : null;
    const weightVal = toFinitePositiveOrNull(
      rawWeightObj ? rawWeightObj.value : raw.weightG
    );
    const basis =
      rawWeightObj && VALID_WEIGHT_BASIS.includes(rawWeightObj.basis)
        ? rawWeightObj.basis
        : category === "footwear"
        ? "pair"
        : "single";
    const weight = {
      value: weightVal,
      unit: "g",
      basis,
      size: rawWeightObj && rawWeightObj.size ? sanitizeText(rawWeightObj.size) : null,
      includesPackaging: Boolean(rawWeightObj && rawWeightObj.includesPackaging),
      sourceType:
        rawWeightObj && VALID_SOURCE_TYPES.includes(rawWeightObj.sourceType)
          ? rawWeightObj.sourceType
          : "unverified"
    };

    const referencePrice = toFiniteNonNegativeOrNull(
      raw.referencePrice !== undefined ? raw.referencePrice : raw.price
    );

    const sources = Array.isArray(raw.sources)
      ? raw.sources
          .filter((s) => s && typeof s === "object")
          .map((s) => ({
            type: VALID_SOURCE_TYPES.includes(s.type) ? s.type : "unverified",
            name: sanitizeText(s.name, "未注明来源"),
            url: sanitizeText(s.url) || null,
            checkedAt: sanitizeText(s.checkedAt) || null,
            fields: Array.isArray(s.fields) ? s.fields.map((f) => sanitizeText(f)).filter(Boolean) : [],
            note: sanitizeText(s.note)
          }))
      : [];

    const evaluation =
      raw.evaluation && typeof raw.evaluation === "object"
        ? {
            sourceType: VALID_SOURCE_TYPES.includes(raw.evaluation.sourceType)
              ? raw.evaluation.sourceType
              : "editorial",
            summary: sanitizeText(raw.evaluation.summary || raw.summary),
            pros: Array.isArray(raw.evaluation.pros) ? raw.evaluation.pros : Array.isArray(raw.pros) ? raw.pros : [],
            cons: Array.isArray(raw.evaluation.cons) ? raw.evaluation.cons : Array.isArray(raw.cons) ? raw.cons : [],
            buyingAdvice: sanitizeText(raw.evaluation.buyingAdvice || raw.buyingAdvice)
          }
        : {
            sourceType: "editorial",
            summary: sanitizeText(raw.summary),
            pros: Array.isArray(raw.pros) ? raw.pros : [],
            cons: Array.isArray(raw.cons) ? raw.cons : [],
            buyingAdvice: sanitizeText(raw.buyingAdvice)
          };

    const brand = sanitizeText(raw.brand, "未注明品牌");
    const brandEn = sanitizeText(raw.brandEn) || brand.split(/\s+/)[0] || brand;
    const brandZh = sanitizeText(raw.brandZh) || null;

    return {
      ...raw,
      id,
      name,
      brand,
      brandEn,
      brandZh,
      category,
      defaultCarry: VALID_CARRY_TYPES.includes(raw.defaultCarry) ? raw.defaultCarry : "base",
      modelYear: Number.isInteger(raw.modelYear) ? raw.modelYear : null,
      referencePrice,
      currency: sanitizeText(raw.currency, "CNY"),
      // v0.2 backward-compatible aliases (never silently convert null to 0)
      price: referencePrice,
      weight,
      weightG: weight.value,
      specs: raw.specs && typeof raw.specs === "object" ? { ...raw.specs } : {},
      scenarios: Array.isArray(raw.scenarios) ? raw.scenarios : [],
      tags: Array.isArray(raw.tags) ? raw.tags : [],
      description: sanitizeText(raw.description || evaluation.summary),
      evaluation,
      sources,
      verifiedAt: sanitizeText(raw.verifiedAt) || null,
      testLogs: Array.isArray(raw.testLogs) ? raw.testLogs : [],
      image: sanitizeText(raw.image) || null
    };
  }

  /**
   * Validate a catalog gear list (FR-01 6.5):
   * - Unique IDs
   * - Weight must be > 0 or null (never <= 0)
   * - Price must be >= 0 or null (never < 0)
   */
  function validateCatalogGears(gears) {
    const errors = [];
    const seen = new Set();

    if (!Array.isArray(gears)) {
      return { valid: false, errors: ["gears 必须是数组"] };
    }

    gears.forEach((g, idx) => {
      if (!g || typeof g !== "object") {
        errors.push(`第 ${idx} 项不是合法对象`);
        return;
      }
      if (!g.id || typeof g.id !== "string") {
        errors.push(`第 ${idx} 项缺少唯一 id`);
      } else if (seen.has(g.id)) {
        errors.push(`发现重复装备 id: ${g.id}`);
      } else {
        seen.add(g.id);
      }

      if (!g.name || typeof g.name !== "string") {
        errors.push(`${g.id || idx}: 缺少装备名称 name`);
      }

      if (!VALID_CATEGORIES.includes(g.category)) {
        errors.push(`${g.id || idx}: 非法分类 ${g.category}`);
      }

      const wVal = g.weight && typeof g.weight === "object" ? g.weight.value : g.weightG;
      if (wVal !== null && wVal !== undefined) {
        if (typeof wVal !== "number" || !Number.isFinite(wVal) || wVal <= 0) {
          errors.push(`${g.id || idx}: 重量必须大于 0 或为 null，当前为 ${wVal}`);
        }
      }

      const pVal = g.referencePrice !== undefined ? g.referencePrice : g.price;
      if (pVal !== null && pVal !== undefined) {
        if (typeof pVal !== "number" || !Number.isFinite(pVal) || pVal < 0) {
          errors.push(`${g.id || idx}: 价格不能为负数，当前为 ${pVal}`);
        }
      }

      if (g.weight && g.weight.basis && !VALID_WEIGHT_BASIS.includes(g.weight.basis)) {
        errors.push(`${g.id || idx}: 非法重量基准 ${g.weight.basis}`);
      }
    });

    return { valid: errors.length === 0, errors };
  }

  /**
   * Validate a personal gear item before saving (FR-03).
   */
  function validatePersonalGearInput(input) {
    const errors = [];
    if (!input || typeof input !== "object") {
      return { valid: false, errors: ["输入数据为空"] };
    }
    if (!sanitizeText(input.name)) errors.push("请填写装备名称");
    if (!sanitizeText(input.brand)) errors.push("请填写品牌名称");
    if (!VALID_CATEGORIES.includes(input.category)) errors.push("请选择有效的装备分类");
    if (input.status && !VALID_PERSONAL_STATUS.includes(input.status)) {
      errors.push("请选择有效的装备状态");
    }

    if (input.actualWeight !== null && input.actualWeight !== undefined && input.actualWeight !== "") {
      const w = Number(input.actualWeight);
      if (!Number.isFinite(w) || w <= 0) errors.push("实称重量必须大于 0 克（未知请留空）");
    }

    if (input.purchasePrice !== null && input.purchasePrice !== undefined && input.purchasePrice !== "") {
      const p = Number(input.purchasePrice);
      if (!Number.isFinite(p) || p < 0) errors.push("购买价格不能为负数（未知请留空）");
    }

    const qty = Number(input.quantity === undefined ? 1 : input.quantity);
    if (!Number.isInteger(qty) || qty < 1) {
      errors.push("数量必须为大于等于 1 的整数");
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Validate a packing list item input (FR-04 / FR-05).
   */
  function validatePackItemInput(input) {
    const errors = [];
    if (!input || typeof input !== "object") {
      return { valid: false, errors: ["清单项为空"] };
    }
    const qty = Number(input.qty);
    if (!Number.isInteger(qty) || qty < 1) {
      errors.push("数量必须为正整数");
    }
    if (input.overrideWeightG !== null && input.overrideWeightG !== undefined && input.overrideWeightG !== "") {
      const w = Number(input.overrideWeightG);
      if (!Number.isFinite(w) || w <= 0) {
        errors.push("单件重量必须大于 0 克（留空则使用默认重量）");
      }
    }
    if (input.carryType && !VALID_CARRY_TYPES.includes(input.carryType)) {
      errors.push("无效的重量分类");
    }
    if (input.status && !VALID_PACK_ITEM_STATUS.includes(input.status)) {
      errors.push("无效的准备状态");
    }
    return { valid: errors.length === 0, errors };
  }

  /**
   * Get trustworthiness badge info for a catalog gear item (FR-02).
   */
  function getTrustStatus(gear) {
    const sources = Array.isArray(gear?.sources) ? gear.sources : [];
    const hasOfficial = sources.some((s) => s.type === "official");
    const hasTested = sources.some((s) => s.type === "tested") || (Array.isArray(gear?.testLogs) && gear.testLogs.length > 0);
    const hasThirdParty = sources.some((s) => s.type === "third_party");
    const weightSource = gear?.weight?.sourceType || "unverified";

    if (hasTested && hasOfficial) {
      return { level: "verified", label: "官方参数 + 实测记录", badgeClass: "trust-verified" };
    }
    if (hasOfficial && gear?.verifiedAt) {
      return { level: "official", label: "官方参考参数", badgeClass: "trust-official" };
    }
    if (hasThirdParty) {
      return { level: "third_party", label: "第三方参考参数", badgeClass: "trust-third" };
    }
    if (weightSource === "unverified" || sources.length === 0 || !gear?.verifiedAt) {
      return { level: "unverified", label: "参数待核实", badgeClass: "trust-unverified" };
    }
    return { level: "editorial", label: "编辑整理参考", badgeClass: "trust-editorial" };
  }

  return {
    VALID_CATEGORIES,
    VALID_WEIGHT_BASIS,
    VALID_SOURCE_TYPES,
    VALID_PERSONAL_STATUS,
    VALID_CARRY_TYPES,
    VALID_PACK_ITEM_STATUS,
    WEIGHT_BASIS_LABELS,
    SOURCE_TYPE_LABELS,
    PERSONAL_STATUS_LABELS,
    PACK_ITEM_STATUS_LABELS,
    toFinitePositiveOrNull,
    toFiniteNonNegativeOrNull,
    sanitizeText,
    normalizeCatalogGear,
    validateCatalogGears,
    validatePersonalGearInput,
    validatePackItemInput,
    getTrustStatus
  };
});
