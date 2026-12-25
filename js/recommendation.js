/**
 * TrailGear v0.4 — Scenario-Based Recommendation & Replacement Analysis (FR-08 / FR-09)
 * Pure functions; zero DOM dependency; works in Browser and Node.js.
 *
 * Principles:
 * - Hard safety gates run BEFORE scoring.
 * - Missing specs are NEVER fabricated; data completeness is reported honestly.
 * - Every score is fully explainable by dimension.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGRecommendation = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function (root) {
  "use strict";

  const compare =
    root.TGCompare ||
    (typeof require === "function" ? require("./compare.js") : null);

  const SCENARIOS = {
    balanced: {
      id: "balanced",
      label: "综合推荐",
      desc: "均衡防护、透气、重量、耐用与性价比",
      weights: { protection: 0.25, breathability: 0.20, weight: 0.20, durability: 0.15, comfort: 0.10, value: 0.10 }
    },
    budget: {
      id: "budget",
      label: "预算优先",
      desc: "优先高性价比，在合理防护下控制购入成本",
      weights: { protection: 0.20, breathability: 0.10, weight: 0.10, durability: 0.15, comfort: 0.10, value: 0.35 }
    },
    lightweight: {
      id: "lightweight",
      label: "轻量化优先",
      desc: "极致减重与收纳体积优先，兼顾核心防护",
      weights: { protection: 0.18, breathability: 0.18, weight: 0.38, durability: 0.08, comfort: 0.10, value: 0.08 }
    },
    heavy: {
      id: "heavy",
      label: "重装徒步",
      desc: "强调高耐磨、防风雪与高负重可靠性",
      weights: { protection: 0.32, breathability: 0.15, weight: 0.10, durability: 0.30, comfort: 0.08, value: 0.05 }
    },
    rainy: {
      id: "rainy",
      label: "多雨环境",
      desc: "持续降雨与湿热山脊：防水与动态透气并重",
      weights: { protection: 0.38, breathability: 0.30, weight: 0.12, durability: 0.10, comfort: 0.05, value: 0.05 }
    },
    commute: {
      id: "commute",
      label: "日常通勤",
      desc: "兼顾城市实穿舒适度、轻量与性价比",
      weights: { protection: 0.12, breathability: 0.18, weight: 0.20, durability: 0.10, comfort: 0.22, value: 0.18 }
    }
  };

  const DIMENSION_LABELS = {
    protection: "防护性能",
    breathability: "透气表现",
    weight: "重量表现",
    durability: "耐用性",
    comfort: "舒适度",
    value: "性价比"
  };

  // Reference category weight benchmarks (light, heavy) in grams for fair cross-item normalization
  const CAT_WEIGHT_BENCH = {
    shell: [220, 560],
    insulation: [180, 420],
    pack: [950, 1850],
    footwear: [700, 1150],
    sleep: [400, 1550],
    accessories: [40, 600]
  };

  const CAT_PRICE_BENCH = {
    shell: [650, 4500],
    insulation: [900, 2200],
    pack: [1000, 2400],
    footwear: [900, 2000],
    sleep: [400, 3600],
    accessories: [200, 1200]
  };

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function linearScore(val, best, worst) {
    if (val === null || val === undefined || !Number.isFinite(Number(val))) return null;
    const t = (worst - Number(val)) / Math.max(1, worst - best);
    return Math.round(clamp(t, 0, 1) * 45 + 55); // maps [worst..best] -> [55..100]
  }

  function extractDenierNumber(denierStr) {
    if (!denierStr) return null;
    const m = String(denierStr).match(/(\d+)\s*D/i);
    return m ? Number(m[1]) : null;
  }

  /**
   * Evaluate a single gear item under a scenario (FR-08 6.55 - 6.57).
   */
  function scoreGearForScenario(gear, scenarioId = "balanced") {
    const scenario = SCENARIOS[scenarioId] || SCENARIOS.balanced;
    const specs = gear?.specs || {};
    const weightVal = gear?.weight?.value ?? gear?.weightG ?? null;
    const priceVal = gear?.referencePrice ?? gear?.price ?? null;
    const cat = gear?.category || "accessories";
    const [wBest, wWorst] = CAT_WEIGHT_BENCH[cat] || [100, 1000];
    const [pBest, pWorst] = CAT_PRICE_BENCH[cat] || [300, 3000];

    // Hard safety gate (FR-08 6.56): price & weight cannot override safety
    let disqualifiedReason = null;
    if (scenarioId === "rainy" && cat === "shell") {
      const wp = Number(specs.waterproofMm || 0);
      if (wp > 0 && wp < 15000) {
        disqualifiedReason = `防水指数仅 ${wp}mm（低于多雨持续环境 15,000mm 安全门槛）`;
      }
    }
    if (scenarioId === "heavy" && cat === "shell") {
      const d = extractDenierNumber(specs.denier);
      if (d !== null && d < 20) {
        disqualifiedReason = `超轻表布 (${specs.denier}) 耐磨不足，不推荐重装长期摩擦`;
      }
    }

    const dims = {};
    const reasons = [];

    // 1. Weight score
    const weightScore = linearScore(weightVal, wBest, wWorst);
    if (weightScore !== null) {
      dims.weight = { score: weightScore, basis: `重量 ${weightVal}g` };
      if (weightScore >= 85) reasons.push(`轻量化表现突出（${weightVal}g）`);
    }

    // 2. Value score (price + rating efficiency)
    const valueScore = linearScore(priceVal, pBest, pWorst);
    if (valueScore !== null) {
      const ratingBonus = gear.rating ? Math.round((gear.rating - 4.3) * 14) : 0;
      const finalVal = clamp(valueScore + ratingBonus, 50, 100);
      dims.value = { score: finalVal, basis: `参考价 ¥${priceVal}` };
      if (finalVal >= 85) reasons.push(`同品类性价比优势明显（¥${priceVal}）`);
    }

    // 3. Protection score
    let protScore = null;
    let protBasis = "";
    if (cat === "shell") {
      const wp = Number(specs.waterproofMm || 0);
      if (wp > 0) {
        protScore = wp >= 28000 ? 95 : wp >= 25000 ? 88 : wp >= 20000 ? 82 : 64;
        if (specs.layers === 3) protScore = Math.min(100, protScore + 4);
        protBasis = `${specs.layers || ""}L · 防水 ${specs.waterproofMinimum ? "≥" : ""}${wp}mm`;
      }
    } else if (cat === "footwear") {
      protScore = specs.waterproofTech ? 90 : 75;
      protBasis = `${specs.waterproofTech || "常规"} + ${specs.outsoleTech || "大底"}`;
    } else if (cat === "sleep") {
      if (specs.flyWaterproofMm) {
        protScore = 88;
        protBasis = `外帐防水 ${specs.flyWaterproofMm}mm`;
      } else if (specs.comfortTempC !== undefined && specs.comfortTempC !== null) {
        protScore = specs.comfortTempC <= -5 ? 90 : 78;
        protBasis = `舒适温标 ${specs.comfortTempC}°C`;
      } else if (specs.rValue) {
        protScore = specs.rValue >= 2.0 ? 84 : 72;
        protBasis = `R值 ${specs.rValue}`;
      }
    } else if (cat === "pack") {
      protScore = specs.recommendedLoadKg ? 86 : 78;
      protBasis = `推荐负重 ${specs.recommendedLoadKg || "常规"}`;
    } else if (cat === "insulation") {
      protScore = specs.fillPower ? 92 : 80;
      protBasis = specs.insulationType || "保暖层";
    } else if (specs.waterproofRating) {
      protScore = 92;
      protBasis = `防护 ${specs.waterproofRating}`;
    } else if (specs.lockType) {
      protScore = 88;
      protBasis = specs.lockType;
    }
    if (protScore !== null) {
      dims.protection = { score: protScore, basis: protBasis };
      if (protScore >= 90) reasons.push(`防护可靠（${protBasis}）`);
    }

    // 4. Breathability score
    const brText = String(specs.breathabilityNote || gear.breathability || "");
    let brScore = null;
    if (brText && brText !== "—") {
      if (/极高|动态透气|空气可穿透|C-KNIT/.test(brText)) brScore = 95;
      else if (/中高|高/.test(brText)) brScore = 86;
      else if (/中/.test(brText)) brScore = 76;
      else brScore = 80;
      if (specs.pitZips === true) brScore = Math.min(100, brScore + 4);
      dims.breathability = { score: brScore, basis: brText };
      if (brScore >= 90) reasons.push(`透气体感优秀（${brText}）`);
    }

    // 5. Durability score
    let durScore = null;
    let durBasis = "";
    const dNum = extractDenierNumber(specs.denier || specs.faceDenier || gear.membrane);
    if (dNum !== null) {
      durScore = dNum >= 70 ? 96 : dNum >= 50 ? 90 : dNum >= 40 ? 84 : dNum >= 30 ? 78 : dNum >= 20 ? 70 : 60;
      durBasis = `${dNum}D 面料`;
    } else if (cat === "pack" || cat === "footwear" || /铝|闭孔泡沫/.test(String(gear.membrane || ""))) {
      durScore = 86;
      durBasis = "耐造结构材质";
    }
    if (durScore !== null) {
      dims.durability = { score: durScore, basis: durBasis };
      if (durScore >= 88) reasons.push(`耐用抗造（${durBasis}）`);
    }

    // 6. Comfort score (derived transparently from editorial tags/features)
    let comfScore = 78;
    const summaryText = `${gear.summary || ""} ${(gear.scenarios || []).join(" ")} ${(gear.pros || []).join(" ")}`;
    if (/柔软|微弹|缓震|立体剪裁|沙发背负|亲肤|通勤/.test(summaryText)) comfScore = 90;
    else if (/偏硬|沙沙声/.test((gear.cons || []).join(" "))) comfScore = 70;
    dims.comfort = { score: comfScore, basis: "剪裁/体感与场景适配" };

    // Weighted total across available dimensions only (never fabricate missing dimensions!)
    const totalDims = Object.keys(scenario.weights).length;
    const presentKeys = Object.keys(dims);
    const completenessPct = Math.round((presentKeys.length / totalDims) * 100);

    if (presentKeys.length < 3) {
      return {
        gear,
        scenarioId: scenario.id,
        score: null,
        completenessPct,
        disqualifiedReason,
        dimensions: dims,
        reasons: ["数据不足，暂无法综合评分"]
      };
    }

    let weightedSum = 0;
    let weightTotal = 0;
    presentKeys.forEach((k) => {
      const w = scenario.weights[k] || 0;
      weightedSum += dims[k].score * w;
      weightTotal += w;
    });

    const rawScore = weightTotal > 0 ? Math.round((weightedSum / weightTotal) * 10) / 10 : null;
    const finalScore = disqualifiedReason ? null : rawScore;

    if (reasons.length === 0 && finalScore !== null) {
      reasons.push(`在「${scenario.label}」场景下综合表现均衡`);
    }

    return {
      gear,
      scenarioId: scenario.id,
      score: finalScore,
      completenessPct,
      disqualifiedReason,
      dimensions: dims,
      reasons: reasons.slice(0, 3)
    };
  }

  function rankGearsByScenario(gears, scenarioId = "balanced") {
    return (gears || [])
      .map((g) => scoreGearForScenario(g, scenarioId))
      .sort((a, b) => {
        if (a.disqualifiedReason && !b.disqualifiedReason) return 1;
        if (!a.disqualifiedReason && b.disqualifiedReason) return -1;
        if (a.score === null && b.score === null) return 0;
        if (a.score === null) return 1;
        if (b.score === null) return -1;
        return b.score - a.score;
      });
  }

  /**
   * Suggest prioritized replacements for a trip item (FR-09 6.60 - 6.62):
   * Priority:
   *   1. Owned personal gear in same category (zero additional spend!)
   *   2. Lighter catalog gear within budget
   *   3. Other same-category catalog alternatives
   */
  function suggestReplacements(currentRow, personalGears = [], catalogGears = [], budgetLimit = null) {
    const cat = currentRow?.gear?.category;
    const curW = currentRow?.unitWeightG ?? null;
    const curP = currentRow?.unitPrice ?? 0;
    const curCatalogId = currentRow?.gearId || null;
    const curPersonalId = currentRow?.personalGearId || null;

    const candidates = [];

    // 1. Owned personal gears (same category, excluding current instance)
    (personalGears || [])
      .filter((pg) => pg.status === "owned" && pg.category === cat && pg.id !== curPersonalId)
      .forEach((pg) => {
        const w = pg.actualWeight;
        const savedGrams = curW !== null && w !== null ? Math.round(curW - w) : null;
        candidates.push({
          type: "personal",
          tier: 1,
          tierLabel: "已拥有 · 零新增支出",
          id: pg.id,
          personalGear: pg,
          catalogGear: null,
          name: pg.name,
          brand: pg.brand,
          weightG: w,
          addedCost: 0,
          savedGrams,
          costPer100g: savedGrams > 0 ? 0 : null,
          note: savedGrams > 0 ? `复用已有装备，预计减重 ${savedGrams}g 且无需额外购买` : "复用已有装备，无需额外购买"
        });
      });

    // 2. Public catalog gears (same category, excluding current catalog gear)
    (catalogGears || [])
      .filter((cg) => cg.category === cat && cg.id !== curCatalogId)
      .forEach((cg) => {
        const w = cg.weight?.value ?? cg.weightG ?? null;
        const p = cg.referencePrice ?? cg.price ?? null;
        const savedGrams = curW !== null && w !== null ? Math.round(curW - w) : null;
        const addedCost = p !== null ? Math.round(p - curP) : null;
        let costPer100g = null;
        if (compare && curW !== null && w !== null) {
          const fakeBase = { name: currentRow.gear.name, referencePrice: curP, weight: { value: curW, basis: cg.weight?.basis || "single" } };
          const calc = compare.calculateWeightSavingsCost(fakeBase, cg);
          if (calc.comparable) costPer100g = calc.costPer100g;
        }
        const withinBudget = budgetLimit === null || p === null || p <= budgetLimit;
        const tier = savedGrams > 0 && withinBudget ? 2 : 3;
        const tierLabel =
          savedGrams > 0
            ? costPer100g === 0
              ? "更轻且更省钱"
              : `可减重 ${savedGrams}g`
            : "同类备选";
        candidates.push({
          type: "catalog",
          tier,
          tierLabel,
          id: cg.id,
          personalGear: null,
          catalogGear: cg,
          name: cg.name,
          brand: cg.brand,
          weightG: w,
          price: p,
          addedCost,
          savedGrams,
          costPer100g,
          note:
            savedGrams > 0 && costPer100g !== null
              ? costPer100g === 0
                ? `预计减重 ${savedGrams}g，价格更低（仍需核对防护与耐磨性）`
                : `预计减重 ${savedGrams}g，每 100g 减重成本约 ¥${costPer100g}（需确认防护与适用场景）`
              : "同类可替代款式"
        });
      });

    candidates.sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      const sa = a.savedGrams ?? -99999;
      const sb = b.savedGrams ?? -99999;
      return sb - sa;
    });

    return candidates;
  }

  function searchText(text) {
    return String(text ?? "").normalize("NFKC").toLowerCase()
      .replace(/\b(?:gtx|gore[\s‐‑–-]*tex)\b/g, "goretex")
      .replace(/[’']/g, "").replace(/\s+/g, " ").trim();
  }

  function catalogMatch(gear, query, context = "") {
    const term = searchText(query);
    if (!term) return null;
    const matches = values => values.some(value => searchText(value).includes(term));
    const specs = gear.specs || {};
    if (matches([specs.membraneTech, specs.waterproofTech, specs.material, gear.membrane])) return "material";
    const brands = [gear.brand, gear.brandEn, gear.brandZh].filter(Boolean);
    if (matches([gear.name, ...brands.map(brand => brand + " " + gear.name)])) return "model";
    if (matches([context, ...(gear.scenarios || [])])) return "context";
    if (matches([gear.summary, gear.buyingAdvice, gear.evaluation?.summary, ...(gear.pros || []), ...(gear.cons || [])])) return "mention";
    return null;
  }

  return {
    catalogMatch,
    SCENARIOS,
    DIMENSION_LABELS,
    scoreGearForScenario,
    rankGearsByScenario,
    suggestReplacements
  };
});
