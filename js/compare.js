/**
 * TrailGear v0.3 — Side-by-Side Comparison & Weight-Savings Cost Engine (FR-07)
 * Pure functions; zero DOM dependency; works in Browser and Node.js.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGCompare = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  /**
   * Calculate weight-savings cost when upgrading from baseGear (heavier) to altGear (lighter).
   * Formula (FR-07 6.49):
   *   costPerGram = (altPrice - basePrice) / (baseWeight - altWeight)
   *   costPer100g = costPerGram * 100
   * Only calculated when altGear is strictly lighter and both have compatible weight basis.
   */
  function calculateWeightSavingsCost(baseGear, altGear) {
    const bw = baseGear?.weight?.value ?? baseGear?.weightG ?? null;
    const aw = altGear?.weight?.value ?? altGear?.weightG ?? null;
    const bp = baseGear?.referencePrice ?? baseGear?.price ?? null;
    const ap = altGear?.referencePrice ?? altGear?.price ?? null;
    const bBasis = baseGear?.weight?.basis || "single";
    const aBasis = altGear?.weight?.basis || "single";

    if (bBasis !== aBasis) {
      return {
        comparable: false,
        reason: `重量基准不同（${bBasis} vs ${aBasis}），不可直接计算减重成本`
      };
    }
    if (bw === null || aw === null || bw <= 0 || aw <= 0) {
      return { comparable: false, reason: "存在缺失重量数据，无法计算减重成本" };
    }
    if (bp === null || ap === null) {
      return { comparable: false, reason: "存在缺失价格数据，无法计算减重成本" };
    }

    const savedGrams = Math.round(bw - aw);
    const priceDiff = Math.round(ap - bp);

    if (savedGrams <= 0) {
      return {
        comparable: false,
        savedGrams,
        priceDiff,
        reason: savedGrams === 0 ? "两款重量相同" : "替代装备未更轻，不适用减重成本计算"
      };
    }

    if (priceDiff <= 0) {
      return {
        comparable: true,
        isDominant: true,
        savedGrams,
        priceDiff,
        costPerGram: 0,
        costPer100g: 0,
        summary: `${altGear.name} 比 ${baseGear.name} 轻 ${savedGrams}g 且价格便宜 ¥${Math.abs(priceDiff)}（价格与重量均有优势）`
      };
    }

    const costPerGram = Math.round((priceDiff / savedGrams) * 100) / 100;
    const costPer100g = Math.round((priceDiff / savedGrams) * 100);

    return {
      comparable: true,
      isDominant: false,
      savedGrams,
      priceDiff,
      costPerGram,
      costPer100g,
      summary: `${altGear.name} 比 ${baseGear.name} 轻 ${savedGrams}g、贵 ¥${priceDiff}，每减重 100g 需额外支出约 ¥${costPer100g}（${costPerGram} 元/g）`
    };
  }

  /**
   * Analyze 2-4 gears for side-by-side comparison (FR-07 6.46 - 6.50).
   */
  function analyzeComparison(items) {
    const list = Array.isArray(items) ? items.filter(Boolean) : [];
    const categories = Array.from(new Set(list.map((g) => g.category)));
    const sameCategory = categories.length <= 1;

    const bases = Array.from(new Set(list.map((g) => g.weight?.basis || "single")));
    const sameWeightBasis = bases.length <= 1;

    const validPrices = list
      .map((g) => ({ id: g.id, name: g.name, val: g.referencePrice ?? g.price }))
      .filter((x) => x.val !== null && x.val !== undefined && Number.isFinite(Number(x.val)));

    const validWeights = list
      .map((g) => ({ id: g.id, name: g.name, val: g.weight?.value ?? g.weightG }))
      .filter((x) => x.val !== null && x.val !== undefined && Number(x.val) > 0);

    const minPrice = validPrices.length ? Math.min(...validPrices.map((x) => x.val)) : null;
    const maxPrice = validPrices.length ? Math.max(...validPrices.map((x) => x.val)) : null;
    const maxPriceDiff = minPrice !== null && maxPrice !== null ? Math.round(maxPrice - minPrice) : null;

    // Only judge lightest weight & max weight diff when weight basis is comparable!
    const minWeight =
      sameWeightBasis && validWeights.length ? Math.min(...validWeights.map((x) => x.val)) : null;
    const maxWeight =
      sameWeightBasis && validWeights.length ? Math.max(...validWeights.map((x) => x.val)) : null;
    const maxWeightDiff =
      minWeight !== null && maxWeight !== null ? Math.round(maxWeight - minWeight) : null;

    const warnings = [];
    if (!sameCategory) {
      warnings.push("当前包含不同装备分类，专属技术参数不可直接横向对比，仅展示通用指标。");
    }
    if (!sameWeightBasis) {
      warnings.push(`所选装备重量基准不一致（${bases.join(" / ")}），已禁用「最轻」与减重成本直接对比。`);
    }
    const missingDataItems = list
      .filter((g) => (g.weight?.value ?? g.weightG) == null || (g.referencePrice ?? g.price) == null)
      .map((g) => g.name);
    if (missingDataItems.length > 0) {
      warnings.push(`以下装备存在缺失价格或重量数据，不参与最优值判定：${missingDataItems.join("、")}`);
    }

    // Weight-savings analyses using the heaviest valid item as baseline
    const weightSavings = [];
    if (sameCategory && sameWeightBasis && validWeights.length >= 2) {
      const sortedByWeightDesc = [...list]
        .filter((g) => (g.weight?.value ?? g.weightG) > 0)
        .sort((a, b) => (b.weight?.value ?? b.weightG) - (a.weight?.value ?? a.weightG));
      const heaviest = sortedByWeightDesc[0];
      for (let i = 1; i < sortedByWeightDesc.length; i++) {
        const lighter = sortedByWeightDesc[i];
        const calc = calculateWeightSavingsCost(heaviest, lighter);
        if (calc.comparable) {
          weightSavings.push({
            fromId: heaviest.id,
            toId: lighter.id,
            ...calc
          });
        }
      }
    }

    return {
      count: list.length,
      sameCategory,
      sameWeightBasis,
      minPrice,
      maxPrice,
      maxPriceDiff,
      minWeight,
      maxWeight,
      maxWeightDiff,
      warnings,
      weightSavings
    };
  }

  return {
    calculateWeightSavingsCost,
    analyzeComparison
  };
});
