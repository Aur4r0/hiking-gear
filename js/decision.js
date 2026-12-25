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

  function priceOf(gear) {
    const price = gear.referencePrice ?? gear.price;
    return Number.isFinite(price) && price >= 0 ? price : null;
  }

  function withinCap(gear, cap) {
    const price = priceOf(gear);
    return price !== null && (cap == null || price <= cap);
  }

  function shellCandidates(gears, scene, cap) {
    const scenario = { ridge: "rainy", alpine: "heavy" }[scene];
    const eligible = [], over = [], unknown = [];
    for (const gear of gears) {
      if (gear.category !== "shell") continue;
      if (scenario && rec.scoreGearForScenario(gear, scenario).disqualifiedReason) continue;
      if (priceOf(gear) === null) unknown.push(gear);
      else if (withinCap(gear, cap)) eligible.push(gear);
      else over.push({ gear, extra: priceOf(gear) - cap });
    }
    return { eligible, over: over.sort((a,b) => a.extra - b.extra), unknown };
  }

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
      return budgetCap === null || withinCap(g, budgetCap);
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
      { slotId: "pack", label: "徒步背包", filter: (g) => g.category === "pack" && (lodging === "camp" ? Number(g.specs?.capacityL) >= 45 : true) },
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

  // 按必需类别逐一扩展组合。若某组合更贵且不更轻，后续添加相同装备也不会胜出。
  function lightestKit(groups, cap) {
    let frontier = [{ cost: 0, grams: 0, items: [] }];
    for (const options of groups) {
      const next = [];
      for (const plan of frontier) {
        for (const item of options) {
          const cost = plan.cost + item.price;
          if (item.weightG === null || (cap !== null && cost > cap)) continue;
          next.push({ cost, grams: plan.grams + item.weightG, items: [...plan.items, item] });
        }
      }
      next.sort((a,b) => a.cost - b.cost || a.grams - b.grams);
      let min = Infinity;
      frontier = next.filter(plan => {
        if (plan.grams >= min) return false;
        min = plan.grams;
        return true;
      });
    }
    return frontier.at(-1)?.items;
  }

  function generateMultiPlanComparison({
    lodging = "camp", budgetCap = 4000, personalGears = [], catalogGears = [], objective = "efficiency"
  }) {
    const weight = root.TGWeight || require("./weight");
    const cap = budgetCap == null || budgetCap === "" ? null : Math.max(0, Number(budgetCap));
    const catalog = new Map(catalogGears.map(g => [g.id, g]));
    const owned = personalGears.filter(g => g.status === "owned");
    const warnings = [];
    const slots = getKitSlots(lodging);
    const groups = slots.map(slot => {
      const options = [];
      function add(g, personal) {
        const cat = personal ? catalog.get(g.gearId) : g;
        const model = cat || g;
        if (slot.slotId === "pack" && lodging === "camp" && model.category === "pack" && !model.specs?.capacityL) {
          warnings.push(`${g.name} 容量待确认，未计入露营背包候选`);
        }
        if (!slot.filter(model)) return;
        const grams = weight.resolveUnitWeightG(null, personal ? g : null, cat).unitWeightG;
        if (!personal && (priceOf(g) === null || grams === null)) return;
        options.push({
          slotId: slot.slotId, slotLabel: slot.label, gearId: cat?.id || null,
          personalGearId: personal ? g.id : null, name: g.name, brand: g.brand, category: model.category,
          carryType: g.defaultCarry || cat?.defaultCarry || (model.category === "footwear" ? "worn" : "base"),
          weightG: grams, price: personal ? 0 : priceOf(g), isReusedOwned: personal
        });
      }
      owned.forEach(g => add(g, true));
      catalogGears.forEach(g => add(g, false));
      options.sort((a,b) => a.price - b.price || (a.weightG ?? Infinity) - (b.weightG ?? Infinity));
      if (!options.length) warnings.push(`${slot.label} 缺少合适候选，无法计算完整方案`);
      return options;
    });

    function summarize(id, label, desc, items) {
      const complete = items.length === slots.length;
      const known = complete && items.every(i => i.weightG !== null);
      const spend = items.reduce((sum,i) => sum + i.price, 0);
      const sum = rows => rows.reduce((n,i) => n + Math.round(i.weightG), 0);
      return {
        id, label, desc, items, complete, warnings,
        baseWeightG: known ? sum(items.filter(i => i.carryType === "base")) : null,
        totalWeightG: known ? sum(items) : null,
        newSpendCny: complete ? spend : null,
        reusedOwnedCount: items.filter(i => i.isReusedOwned).length,
        shortfall: complete && cap !== null ? Math.max(0, spend - cap) : 0,
        withinBudget: complete && (cap === null || spend <= cap)
      };
    }

    const cheapest = groups.map(options => options[0]).filter(Boolean);
    const budget = summarize("budget", "省钱复用", "新增支出最低，已拥有的装备按零支出复用。", cheapest);
    const exact = objective === "lightest";
    let selected = null;
    if (budget.withinBudget && exact) {
      selected = lightestKit(groups, cap);
    } else if (budget.withinBudget && budget.totalWeightG !== null) {
      // 按每克成本从低到高挑选，每类最多升级一次，不承诺全局最轻。
      selected = [...cheapest];
      const upgrades = [];
      groups.forEach((options, index) => {
        for (const item of options) {
          const extra = item.price - cheapest[index].price;
          const saved = cheapest[index].weightG - item.weightG;
          if (item.weightG !== null && saved > 0 && extra > 0) {
            upgrades.push({ index, item, extra, ratio: extra / saved });
          }
        }
      });
      let remaining = (cap ?? Infinity) - budget.newSpendCny;
      for (const {index, item, extra} of upgrades.sort((a,b) => a.ratio - b.ratio)) {
        if (selected[index] !== cheapest[index] || extra > remaining) continue;
        selected[index] = item;
        remaining -= extra;
      }
    }
    if (budget.withinBudget && !selected) warnings.push("重量待确认，当前预算下无法比较完整配装重量。");
    const balanced = selected ? summarize("balanced",
      exact ? (cap === null ? "总携行最轻" : "预算内最轻") : "优先减重性价比",
      exact ? "在重量已知的组合中优先总携行最轻，同重选更省钱的方案。" : "按每百克减重成本依次升级，每类最多一次。", selected)
      : { ...budget, id: "balanced" };
    const lightest = lightestKit(groups, null);
    const benchmark = lightest ? summarize("ultralight", "不限预算最轻参考", "比较已知重量，不设价格上限。", lightest)
      : { ...budget, id: "ultralight" };
    for (const plan of [balanced, benchmark]) {
      if (budget.totalWeightG === null || plan.totalWeightG === null) continue;
      plan.savedVsBudgetG = budget.totalWeightG - plan.totalWeightG;
      plan.addedVsBudgetCny = plan.newSpendCny - budget.newSpendCny;
      plan.costPer100gVsBudget = plan.savedVsBudgetG > 0
        ? Math.round(plan.addedVsBudgetCny * 100 / plan.savedVsBudgetG) : null;
    }
    return [budget, balanced, benchmark];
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
    DEFAULT_RATES, priceOf, withinCap, shellCandidates,
    scoreMultiObjective,
    calculateLandedCost,
    generateMultiPlanComparison,
    optimizeTripUpgrades
  };
});
