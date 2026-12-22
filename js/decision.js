/**
 * TrailGear v0.5 — Gear Purchase Decision Engine
 * - Multi-objective customizable weighted ranking
 * - Budget-constrained multi-plan loadout generator (with owned-gear reuse)
 * - Existing trip weight-savings upgrade optimizer (lowest CNY/100g first)
 * - Cross-border (Haitao) landed cost calculator
 *
 * Pure functions; zero DOM dependency; works in Browser and Node.js.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGDecision = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function (root) {
  "use strict";

  const rec =
    root.TGRecommendation ||
    (typeof require === "function" ? require("./recommendation.js") : null);
  const cmp =
    root.TGCompare ||
    (typeof require === "function" ? require("./compare.js") : null);

  const DEFAULT_RATES = {
    JPY: { code: "JPY", label: "日元 (JPY)", symbol: "¥", rateToCny: 0.048, defaultTaxPct: 13 },
    USD: { code: "USD", label: "美元 (USD)", symbol: "$", rateToCny: 7.2, defaultTaxPct: 13 },
    EUR: { code: "EUR", label: "欧元 (EUR)", symbol: "€", rateToCny: 7.8, defaultTaxPct: 13 },
    GBP: { code: "GBP", label: "英镑 (GBP)", symbol: "£", rateToCny: 9.15, defaultTaxPct: 13 }
  };

  /**
   * 1. Multi-objective customizable scorer with optional budget cap.
   */
  function scoreMultiObjective(gears, weights = {}, options = {}) {
    const wWeight = Math.max(0, Number(weights.weight ?? 30));
    const wValue = Math.max(0, Number(weights.value ?? 25));
    const wProt = Math.max(0, Number(weights.protection ?? 25));
    const wDur = Math.max(0, Number(weights.durability ?? 20));
    const sumW = wWeight + wValue + wProt + wDur || 1;
    const norm = {
      weight: wWeight / sumW,
      value: wValue / sumW,
      protection: wProt / sumW,
      durability: wDur / sumW
    };

    const budgetCap =
      options.budgetCap !== null && options.budgetCap !== undefined && options.budgetCap !== ""
        ? Number(options.budgetCap)
        : null;
    const category = options.category || "all";

    const filtered = (gears || []).filter((g) => {
      if (category !== "all" && g.category !== category) return false;
      const p = g.referencePrice ?? g.price;
      if (budgetCap !== null && Number.isFinite(budgetCap) && p !== null && p > budgetCap) {
        return false;
      }
      return true;
    });

    return filtered
      .map((g) => {
        const baseEval = rec ? rec.scoreGearForScenario(g, "balanced") : { dimensions: {}, completenessPct: 0 };
        const dims = baseEval.dimensions || {};
        let total = 0;
        let usedW = 0;
        Object.entries(norm).forEach(([k, w]) => {
          if (dims[k] && Number.isFinite(dims[k].score)) {
            total += dims[k].score * w;
            usedW += w;
          }
        });
        const score = usedW > 0 ? Math.round((total / usedW) * 10) / 10 : null;
        return {
          gear: g,
          score,
          dimensions: dims,
          completenessPct: baseEval.completenessPct
        };
      })
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  }

  /**
   * 2. Haitao (cross-border) landed cost calculator.
   */
  function calculateLandedCost(input = {}) {
    const currency = DEFAULT_RATES[input.currency] ? input.currency : "JPY";
    const preset = DEFAULT_RATES[currency];
    const foreignPrice = Math.max(0, Number(input.foreignPrice) || 0);
    const shippingForeign = Math.max(0, Number(input.shippingForeign) || 0);
    const exchangeRate =
      Number(input.exchangeRate) > 0 ? Number(input.exchangeRate) : preset.rateToCny;
    const forwardingCny = Math.max(0, Number(input.forwardingCny) || 0);
    const taxRatePct = Math.max(0, Math.min(100, Number(input.taxRatePct ?? preset.defaultTaxPct)));
    const domesticPrice =
      input.domesticPrice !== null && input.domesticPrice !== undefined && input.domesticPrice !== ""
        ? Math.max(0, Number(input.domesticPrice))
        : null;

    const itemCny = Math.round(foreignPrice * exchangeRate);
    const foreignShipCny = Math.round(shippingForeign * exchangeRate);
    const taxableBase = itemCny + foreignShipCny;
    const taxCny = Math.round((taxableBase * taxRatePct) / 100);
    const totalLandedCny = itemCny + foreignShipCny + Math.round(forwardingCny) + taxCny;

    let savingsVsDomestic = null;
    let savingsPct = null;
    let verdict = "已估算海淘到手总成本（含汇率、运费与预估税费）";

    if (domesticPrice !== null && domesticPrice > 0) {
      savingsVsDomestic = Math.round(domesticPrice - totalLandedCny);
      savingsPct = Math.round((savingsVsDomestic / domesticPrice) * 100);
      if (savingsVsDomestic >= 200) {
        verdict = `海淘明显划算：预计比国内参考价省 ¥${savingsVsDomestic}（约 ${savingsPct}%）`;
      } else if (savingsVsDomestic > 0) {
        verdict = `小幅便宜 ¥${savingsVsDomestic}（约 ${savingsPct}%），但需权衡等待周期与国内质保`;
      } else if (savingsVsDomestic === 0) {
        verdict = "海淘与国内参考价持平，优先建议国内渠道省心售后";
      } else {
        verdict = `国内更划算：海淘预计反而贵 ¥${Math.abs(savingsVsDomestic)}，建议直接国内入手`;
      }
    }

    return {
      currency,
      exchangeRate,
      itemCny,
      foreignShipCny,
      forwardingCny: Math.round(forwardingCny),
      taxCny,
      totalLandedCny,
      domesticPrice,
      savingsVsDomestic,
      savingsPct,
      verdict
    };
  }

  /**
   * Helper: group catalog items by functional slot for a trip kit.
   */
  function getKitSlots(lodging = "camp") {
    const baseSlots = [
      { slotId: "shell", label: "防雨冲锋衣", filter: (g) => g.category === "shell" },
      { slotId: "insulation", label: "保暖层", filter: (g) => g.category === "insulation" },
      { slotId: "pack", label: "徒步背包", filter: (g) => g.category === "pack" && (lodging === "camp" ? (g.specs?.capacityL || 50) >= 45 : true) },
      { slotId: "footwear", label: "徒步鞋", filter: (g) => g.category === "footwear" },
      { slotId: "headlamp", label: "照明头灯", filter: (g) => g.category === "accessories" && /头灯|nu25/i.test(g.name) },
      { slotId: "poles", label: "登山杖", filter: (g) => g.category === "accessories" && /杖|pole/i.test(g.name) }
    ];
    if (lodging === "camp") {
      baseSlots.push(
        { slotId: "tent", label: "露营帐篷", filter: (g) => g.category === "sleep" && /帐|ul2/i.test(g.name) },
        { slotId: "bag", label: "羽绒睡袋", filter: (g) => g.category === "sleep" && /睡袋|g700/i.test(g.name) },
        { slotId: "pad", label: "防潮垫", filter: (g) => g.category === "sleep" && /防潮垫|z lite/i.test(g.name) }
      );
    }
    return baseSlots;
  }

  function summarizePlan(id, label, desc, chosenSlots, budgetCap) {
    let baseWeightG = 0;
    let totalWeightG = 0;
    let newSpendCny = 0;
    let reusedOwnedCount = 0;

    chosenSlots.forEach((entry) => {
      const w = entry.weightG || 0;
      totalWeightG += w;
      if (entry.carryType !== "worn") baseWeightG += w;
      if (entry.isReusedOwned) {
        reusedOwnedCount++;
      } else {
        newSpendCny += entry.price || 0;
      }
    });

    return {
      id,
      label,
      desc,
      items: chosenSlots,
      baseWeightG: Math.round(baseWeightG),
      totalWeightG: Math.round(totalWeightG),
      newSpendCny: Math.round(newSpendCny),
      reusedOwnedCount,
      withinBudget: budgetCap === null || newSpendCny <= budgetCap
    };
  }

  /**
   * 3. Multi-Plan Loadout Comparison under Budget Constraint + Owned Gear Reuse.
   * Generates 3 plans:
   *   - budget: Lowest new spend (maximizing owned reuse)
   *   - balanced: Best weight-savings upgrades within budgetCap (lowest CNY/100g greedy)
   *   - ultralight: Lightest possible safe kit across catalog (benchmark)
   */
  function generateMultiPlanComparison({ lodging = "camp", budgetCap = 4000, personalGears = [], catalogGears = [] }) {
    const slots = getKitSlots(lodging);
    const ownedList = (personalGears || []).filter((g) => g.status === "owned");
    const cap = budgetCap !== null && budgetCap !== undefined && budgetCap !== "" ? Math.max(0, Number(budgetCap)) : null;

    const slotOptions = slots.map((slot) => {
      const ownedMatch = ownedList.find((pg) => {
        const catObj = pg.gearId ? catalogGears.find((c) => c.id === pg.gearId) : null;
        return slot.filter(catObj || pg);
      });
      const catalogCandidates = (catalogGears || [])
        .filter(slot.filter)
        .filter((g) => (g.weight?.value ?? g.weightG) > 0 && (g.referencePrice ?? g.price) !== null);
      return { slot, ownedMatch, catalogCandidates };
    });

    // Plan A: Budget-First (reuse owned at ¥0, otherwise pick cheapest catalog item)
    const budgetSlots = slotOptions.map(({ slot, ownedMatch, catalogCandidates }) => {
      if (ownedMatch) {
        return {
          slotId: slot.slotId,
          slotLabel: slot.label,
          gearId: ownedMatch.gearId || null,
          personalGearId: ownedMatch.id,
          name: ownedMatch.name,
          brand: ownedMatch.brand,
          category: ownedMatch.category,
          carryType: ownedMatch.defaultCarry || (ownedMatch.category === "footwear" ? "worn" : "base"),
          weightG: ownedMatch.actualWeight || 0,
          price: 0,
          isReusedOwned: true
        };
      }
      const cheapest = [...catalogCandidates].sort((a, b) => (a.referencePrice ?? a.price) - (b.referencePrice ?? b.price))[0];
      if (!cheapest) return null;
      return {
        slotId: slot.slotId,
        slotLabel: slot.label,
        gearId: cheapest.id,
        personalGearId: null,
        name: cheapest.name,
        brand: cheapest.brand,
        category: cheapest.category,
        carryType: cheapest.defaultCarry || "base",
        weightG: cheapest.weight?.value ?? cheapest.weightG,
        price: cheapest.referencePrice ?? cheapest.price,
        isReusedOwned: false
      };
    }).filter(Boolean);

    // Plan B: Balanced within budgetCap — start from Plan A, greedily apply best CNY/100g upgrades within remaining budget
    const balancedSlots = budgetSlots.map((s) => ({ ...s }));
    let currentSpend = balancedSlots.reduce((sum, s) => sum + (s.isReusedOwned ? 0 : s.price), 0);

    if (cap === null || currentSpend < cap) {
      const remaining = cap === null ? Number.POSITIVE_INFINITY : cap - currentSpend;
      let budgetLeft = remaining;

      // Build candidate upgrades sorted by lowest costPer100g
      const upgradePool = [];
      slotOptions.forEach(({ slot, catalogCandidates }, idx) => {
        const cur = balancedSlots[idx];
        if (!cur) return;
        catalogCandidates.forEach((cand) => {
          const cw = cand.weight?.value ?? cand.weightG;
          const cp = cand.referencePrice ?? cand.price;
          const savedG = cur.weightG - cw;
          const deltaCost = cur.isReusedOwned ? cp : cp - cur.price;
          if (savedG > 15 && deltaCost > 0) {
            upgradePool.push({
              idx,
              slot,
              cand,
              savedG,
              deltaCost,
              costPer100g: Math.round((deltaCost / savedG) * 100)
            });
          }
        });
      });

      upgradePool.sort((a, b) => a.costPer100g - b.costPer100g);
      const upgradedSlotIdx = new Set();
      upgradePool.forEach((up) => {
        if (upgradedSlotIdx.has(up.idx)) return;
        if (up.deltaCost <= budgetLeft) {
          balancedSlots[up.idx] = {
            slotId: up.slot.slotId,
            slotLabel: up.slot.label,
            gearId: up.cand.id,
            personalGearId: null,
            name: up.cand.name,
            brand: up.cand.brand,
            category: up.cand.category,
            carryType: up.cand.defaultCarry || "base",
            weightG: up.cand.weight?.value ?? up.cand.weightG,
            price: up.cand.referencePrice ?? up.cand.price,
            isReusedOwned: false,
            upgradedNote: `较省钱款减重 ${up.savedG}g（¥${up.costPer100g}/100g）`
          };
          budgetLeft -= up.deltaCost;
          upgradedSlotIdx.add(up.idx);
        }
      });
    }

    // Plan C: Ultralight Benchmark (lightest catalog item per slot, reusing owned if owned is already <= lightest)
    const ultralightSlots = slotOptions.map(({ slot, ownedMatch, catalogCandidates }) => {
      const lightest = [...catalogCandidates].sort((a, b) => (a.weight?.value ?? a.weightG) - (b.weight?.value ?? b.weightG))[0];
      if (ownedMatch && lightest && ownedMatch.actualWeight && ownedMatch.actualWeight <= (lightest.weight?.value ?? lightest.weightG)) {
        return {
          slotId: slot.slotId,
          slotLabel: slot.label,
          gearId: ownedMatch.gearId || null,
          personalGearId: ownedMatch.id,
          name: ownedMatch.name,
          brand: ownedMatch.brand,
          category: ownedMatch.category,
          carryType: ownedMatch.defaultCarry || "base",
          weightG: ownedMatch.actualWeight,
          price: 0,
          isReusedOwned: true
        };
      }
      if (!lightest) return null;
      return {
        slotId: slot.slotId,
        slotLabel: slot.label,
        gearId: lightest.id,
        personalGearId: null,
        name: lightest.name,
        brand: lightest.brand,
        category: lightest.category,
        carryType: lightest.defaultCarry || "base",
        weightG: lightest.weight?.value ?? lightest.weightG,
        price: lightest.referencePrice ?? lightest.price,
        isReusedOwned: false
      };
    }).filter(Boolean);

    const planBudget = summarizePlan("budget", "省钱复用方案", "最大化复用已有装备，缺失项选最低价安全款", budgetSlots, cap);
    const planBalanced = summarizePlan("balanced", "预算内最优方案", cap !== null ? `在 ¥${cap.toLocaleString("zh-CN")} 预算内按最低「元/100g」自动减重升级` : "按最优减重性价比自动平衡", balancedSlots, cap);
    const planUL = summarizePlan("ultralight", "极致轻量化标杆", "不设预算上限，探索全库最轻背负极限", ultralightSlots, cap);

    [planBalanced, planUL].forEach((pl) => {
      const savedG = Math.max(0, planBudget.baseWeightG - pl.baseWeightG);
      const addedCny = Math.max(0, pl.newSpendCny - planBudget.newSpendCny);
      pl.savedVsBudgetG = savedG;
      pl.addedVsBudgetCny = addedCny;
      pl.costPer100gVsBudget = savedG > 0 ? Math.round((addedCny / savedG) * 100) : null;
    });

    return [planBudget, planBalanced, planUL];
  }

  /**
   * 4. Existing Trip Upgrade Roadmap: finds best weight-savings upgrades within upgradeBudget.
   */
  function optimizeTripUpgrades({ activeRows = [], personalGears = [], catalogGears = [], upgradeBudget = 2000 }) {
    const budget = Math.max(0, Number(upgradeBudget) || 0);
    const allOptions = [];

    (activeRows || []).forEach((row) => {
      if (!row || !row.unitWeightG || !rec) return;
      const suggestions = rec.suggestReplacements(row, personalGears, catalogGears, null);
      // Best lighter suggestion for this row
      const lighter = suggestions.filter((s) => s.savedGrams > 15);
      if (!lighter.length) return;

      // Pick lowest costPer100g (owned ¥0 always wins first!)
      lighter.sort((a, b) => (a.costPer100g ?? 999999) - (b.costPer100g ?? 999999));
      const best = lighter[0];
      const cashNeeded = best.type === "personal" ? 0 : Math.max(0, best.price || 0);
      allOptions.push({
        itemId: row.id,
        currentName: row.gear.name,
        currentWeightG: row.unitWeightG,
        replacement: best,
        savedGrams: best.savedGrams,
        cashNeeded,
        costPer100g: best.type === "personal" ? 0 : Math.round((cashNeeded / best.savedGrams) * 100)
      });
    });

    allOptions.sort((a, b) => a.costPer100g - b.costPer100g);

    const selected = [];
    let spent = 0;
    let totalSavedG = 0;
    allOptions.forEach((opt) => {
      if (spent + opt.cashNeeded <= budget) {
        selected.push(opt);
        spent += opt.cashNeeded;
        totalSavedG += opt.savedGrams;
      }
    });

    return {
      budget,
      spent,
      remainingBudget: Math.max(0, budget - spent),
      totalSavedG,
      avgCostPer100g: totalSavedG > 0 ? Math.round((spent / totalSavedG) * 100) : null,
      selected,
      allCandidates: allOptions
    };
  }

  return {
    DEFAULT_RATES,
    scoreMultiObjective,
    calculateLandedCost,
    generateMultiPlanComparison,
    optimizeTripUpgrades
  };
});
