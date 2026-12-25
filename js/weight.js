/**
 * TrailGear v0.3 — Dynamic Weight Calculation Engine (FR-05)
 * Pure functions; all internal calculations use grams (g).
 *
 * Priority for per-unit weight resolution:
 *   1. Packing list manual overrideWeightG
 *   2. Personal gear actualWeight
 *   3. Public catalog reference weight (gear.weight.value ?? gear.weightG)
 *   4. null (unknown — NEVER silently treated as 0g)
 */
(function (root, factory) {
  const api = factory(typeof module === "object" && module.exports ? require("./shared-gear") : root.TGSharedGear);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGWeight = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function (shared) {
  "use strict";

  function toPositiveOrNull(val) {
    if (val === null || val === undefined || val === "") return null;
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return null;
    return n;
  }

  function toNonNegativeOrNull(val) {
    if (val === null || val === undefined || val === "") return null;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return null;
    return n;
  }

  /**
   * Resolve single-unit weight in grams and its provenance.
   */
  function resolveUnitWeightG(packItem, personalGear, catalogGear) {
    const overrideW = toPositiveOrNull(packItem?.overrideWeightG);
    if (overrideW !== null) {
      return { unitWeightG: overrideW, source: "override" };
    }
    const personalW = toPositiveOrNull(personalGear?.actualWeight);
    if (personalW !== null) {
      return { unitWeightG: personalW, source: "personal" };
    }
    const catalogW = toPositiveOrNull(
      catalogGear?.weight && typeof catalogGear.weight === "object"
        ? catalogGear.weight.value
        : catalogGear?.weightG
    );
    if (catalogW !== null) {
      return { unitWeightG: catalogW, source: "catalog" };
    }
    return { unitWeightG: null, source: "unknown" };
  }

  /**
   * Resolve single-unit price (CNY) with personal purchase price prioritized.
   */
  function resolveUnitPrice(personalGear, catalogGear) {
    const personalP = toNonNegativeOrNull(personalGear?.purchasePrice);
    if (personalP !== null) return personalP;
    const catalogP = toNonNegativeOrNull(
      catalogGear?.referencePrice !== undefined ? catalogGear.referencePrice : catalogGear?.price
    );
    return catalogP;
  }

  /**
   * Compute consumables helper totals from structured quick-entry fields (FR-05 6.34).
   * Water: 1L ≈ 1000g (container weight accounted separately via pack items).
   */
  function calculateQuickConsumablesG(consumables) {
    if (!consumables || typeof consumables !== "object") {
      return { waterG: 0, foodG: 0, fuelG: 0, otherG: 0, totalG: 0 };
    }
    const waterMl = Math.max(0, Number(consumables.waterMl) || 0);
    const foodG = Math.max(0, Number(consumables.foodG) || 0);
    const fuelG = Math.max(0, Number(consumables.fuelG) || 0);
    const otherG = Math.max(0, Number(consumables.otherG) || 0);
    const waterG = Math.round(waterMl); // 1 ml ≈ 1 g
    const totalG = waterG + Math.round(foodG) + Math.round(fuelG) + Math.round(otherG);
    return {
      waterG,
      foodG: Math.round(foodG),
      fuelG: Math.round(fuelG),
      otherG: Math.round(otherG),
      totalG
    };
  }

  /**
   * Compute comprehensive pack weight & budget metrics (FR-05).
   *
   * @param {Object} pack - Trip packing list { items, consumables, targetWeightG }
   * @param {Object} lookup - { personalById: Map|Object, catalogById: Map|Object }
   */
  function calculatePackWeights(pack, lookup = {}) {
    const getPersonal = (id) => {
      if (!id) return null;
      if (lookup.personalById instanceof Map) return lookup.personalById.get(id) || null;
      return (lookup.personalById && lookup.personalById[id]) || null;
    };
    const getCatalog = (id) => {
      if (!id) return null;
      if (lookup.catalogById instanceof Map) return lookup.catalogById.get(id) || null;
      return (lookup.catalogById && lookup.catalogById[id]) || null;
    };

    const items = Array.isArray(pack?.items) ? pack.items : [];
    const team = shared.normalizeMembers(pack?.teamMembers);
    let unallocatedG = 0;
    const quickCons = calculateQuickConsumablesG(pack?.consumables);

    let baseWeightG = 0;
    let wornWeightG = 0;
    let itemConsumableWeightG = 0;
    let totalPrice = 0;
    let unknownPriceCount = 0;
    let unknownWeightCount = 0;
    let activeItemCount = 0;
    let excludedItemCount = 0;
    let packedCount = 0;
    let readyCount = 0;
    let wishlistCount = 0;
    const baseByCat = {};

    const resolvedRows = items.map((item) => {
      const personal = getPersonal(item.personalGearId);
      const catalog = getCatalog(item.gearId || personal?.gearId);
      const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
      const carryType =
        item.carryType === "worn" || item.carryType === "consumable" ? item.carryType : "base";
      const status = item.status || "ready";
      const isExcluded = status === "excluded";

      const { unitWeightG, source: weightSource } = resolveUnitWeightG(item, personal, catalog);
      const unitPrice = resolveUnitPrice(personal, catalog);
      const subtotalWeightG = unitWeightG !== null ? Math.round(unitWeightG * qty) : null;
      const share = shared.resolveShare(item, team, subtotalWeightG);
      const carriedG = share ? share.allocations[team[0].id] : subtotalWeightG;
      if (!isExcluded && share) unallocatedG += share.unallocatedG;
      const subtotalPrice = unitPrice !== null ? Math.round(unitPrice * qty) : null;

      const displayName = item.nameSnapshot || personal?.name || catalog?.name || "未知装备";
      const displayBrand = item.brandSnapshot || personal?.brand || catalog?.brand || "—";
      const category = item.categorySnapshot || personal?.category || catalog?.category || "accessories";
      const image = personal?.image || catalog?.image || null;

      if (isExcluded) {
        excludedItemCount++;
      } else {
        activeItemCount++;
        if (status === "packed") packedCount++;
        else if (status === "ready") readyCount++;
        else if (status === "wishlist") wishlistCount++;

        if (subtotalWeightG === null) {
          unknownWeightCount++;
        } else {
          if (carryType === "worn") {
            wornWeightG += carriedG;
          } else if (carryType === "consumable") {
            itemConsumableWeightG += carriedG;
          } else {
            baseWeightG += carriedG;
            baseByCat[category] = (baseByCat[category] || 0) + carriedG;
          }
        }

        if (subtotalPrice === null) {
          unknownPriceCount++;
        } else {
          totalPrice += subtotalPrice;
        }
      }

      // Provide a unified gear-like view for UI and 3D packing viewer
      const gearView = {
        id: catalog?.id || personal?.id || item.id,
        name: displayName,
        brand: displayBrand,
        category,
        weightG: unitWeightG,
        price: unitPrice,
        image,
        isCustom: Boolean(!catalog || personal?.gearId === null)
      };

      return {
        ...item,
        qty,
        carryType,
        status,
        isExcluded,
        unitWeightG,
        weightSource,
        subtotalWeightG,
        carriedG,
        unitPrice,
        subtotalPrice,
        personal,
        catalog,
        gear: gearView
      };
    });

    // 保留整件小计供团队分配与编辑；模型只使用本人实际携带的克数。
    const activeRows = resolvedRows.filter(r => !r.isExcluded);
    const packingRows = activeRows.filter(r => r.carriedG !== 0)
      .map(r => ({ ...r, subtotalWeightG: r.carriedG }));
    for (const [key, name] of Object.entries({ waterG: "饮用水", foodG: "路餐", fuelG: "燃料", otherG: "其他消耗品" })) {
      const grams = quickCons[key];
      if (!grams) continue;
      const id = "quick-" + key;
      packingRows.push({
        id, qty: 1, carryType: "consumable", subtotalWeightG: grams,
        gear: { id, name, brand: "快速计重", category: "consumable", weightG: grams }
      });
    }

    const consumableWeightG = itemConsumableWeightG + quickCons.totalG;
    // FR-05 6.29: 出发负重 = 基础重量 + 消耗品重量
    const packWeightG = baseWeightG + consumableWeightG;
    // FR-05 6.29: 总携行重量 = 出发负重 + 穿戴重量
    const totalCarryWeightG = packWeightG + wornWeightG;

    const targetWeightG = toPositiveOrNull(pack?.targetWeightG);
    const overTargetG = targetWeightG !== null ? Math.max(0, packWeightG - targetWeightG) : 0;
    const isOverTarget = targetWeightG !== null && packWeightG > targetWeightG;

    const knownWeightCount = activeItemCount - unknownWeightCount;
    const weightCompletenessPct =
      activeItemCount === 0 ? 100 : Math.round((knownWeightCount / activeItemCount) * 100);

    return {
      rows: resolvedRows,
      activeRows, packingRows, unallocatedG,
      baseWeightG: Math.round(baseWeightG),
      wornWeightG: Math.round(wornWeightG),
      itemConsumableWeightG: Math.round(itemConsumableWeightG),
      quickConsumables: quickCons,
      consumableWeightG: Math.round(consumableWeightG),
      packWeightG: Math.round(packWeightG),
      totalCarryWeightG: Math.round(totalCarryWeightG),
      targetWeightG,
      overTargetG: Math.round(overTargetG),
      isOverTarget,
      totalPrice: Math.round(totalPrice),
      unknownPriceCount,
      unknownWeightCount,
      isWeightComplete: unknownWeightCount === 0,
      weightCompletenessPct,
      activeItemCount,
      excludedItemCount,
      packedCount,
      readyCount,
      wishlistCount,
      baseByCat
    };
  }

  function formatWeightG(grams, unknownText = "未知") {
    if (grams === null || grams === undefined || !Number.isFinite(Number(grams))) {
      return unknownText;
    }
    const n = Number(grams);
    if (n >= 1000) {
      return `${(n / 1000).toFixed(2)} kg`;
    }
    return `${Math.round(n)} g`;
  }

  function formatKg(grams) {
    if (grams === null || grams === undefined || !Number.isFinite(Number(grams))) {
      return "—";
    }
    return `${(Number(grams) / 1000).toFixed(2)} kg`;
  }

  function getWeightTierText(baseGrams, totalCarryGrams) {
    if (totalCarryGrams === 0) return "还没有添加携带装备";
    if (baseGrams === 0) return "当前均为穿戴或消耗品";
    if (baseGrams < 4500) return "超轻量化 (UL) · 极佳行进体验";
    if (baseGrams < 8000) return "轻量化 (LW) · 适合 1–3 日轻重装徒步";
    if (baseGrams < 12000) return "常规重装 · 适合多日自背露营";
    return "重装负重 · 建议检查大件是否有减重空间";
  }

  return {
    resolveUnitWeightG,
    resolveUnitPrice,
    calculateQuickConsumablesG,
    calculatePackWeights,
    formatWeightG,
    formatKg,
    getWeightTierText
  };
});
