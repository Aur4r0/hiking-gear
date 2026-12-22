/**
 * TrailGear v0.3 — Personal Gear Asset Manager (FR-03)
 * Public catalog data and personal gear instances are strictly decoupled.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGPersonalGear = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function (root) {
  "use strict";

  const validation =
    root.TGValidation ||
    (typeof require === "function" ? require("./validation.js") : null);

  function genId() {
    return `pg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function createPersonalGearFromCatalog(catalogGear, overrides = {}) {
    if (!catalogGear || !catalogGear.id) {
      throw new Error("无效的公共装备对象");
    }
    const status =
      validation && validation.VALID_PERSONAL_STATUS.includes(overrides.status)
        ? overrides.status
        : "owned";
    const actualWeight =
      overrides.actualWeight !== undefined
        ? validation.toFinitePositiveOrNull(overrides.actualWeight)
        : validation.toFinitePositiveOrNull(catalogGear.weight?.value ?? catalogGear.weightG);
    const purchasePrice =
      overrides.purchasePrice !== undefined
        ? validation.toFiniteNonNegativeOrNull(overrides.purchasePrice)
        : validation.toFiniteNonNegativeOrNull(catalogGear.referencePrice ?? catalogGear.price);
    const quantity = Math.max(1, Math.floor(Number(overrides.quantity || 1)));

    return {
      id: overrides.id || genId(),
      gearId: catalogGear.id,
      name: String(overrides.name || catalogGear.name).trim(),
      brand: String(overrides.brand || catalogGear.brand).trim(),
      category: catalogGear.category || "accessories",
      status,
      purchasePrice,
      actualWeight,
      quantity,
      size: String(overrides.size || "").trim(),
      purchaseDate: String(overrides.purchaseDate || "").trim(),
      usageCount: Math.max(0, Math.floor(Number(overrides.usageCount || 0))),
      defaultCarry: overrides.defaultCarry || catalogGear.defaultCarry || "base",
      notes: String(overrides.notes || "").trim(),
      image: catalogGear.image || null,
      createdAt: overrides.createdAt || new Date().toISOString()
    };
  }

  function createCustomPersonalGear(input) {
    if (validation) {
      const check = validation.validatePersonalGearInput(input);
      if (!check.valid) {
        throw new Error(check.errors.join("；"));
      }
    }
    return {
      id: input.id || genId(),
      gearId: null,
      name: String(input.name).trim(),
      brand: String(input.brand).trim(),
      category: input.category || "accessories",
      status: input.status || "owned",
      purchasePrice: validation ? validation.toFiniteNonNegativeOrNull(input.purchasePrice) : null,
      actualWeight: validation ? validation.toFinitePositiveOrNull(input.actualWeight) : null,
      quantity: Math.max(1, Math.floor(Number(input.quantity || 1))),
      size: String(input.size || "").trim(),
      purchaseDate: String(input.purchaseDate || "").trim(),
      usageCount: Math.max(0, Math.floor(Number(input.usageCount || 0))),
      defaultCarry: input.defaultCarry || "base",
      notes: String(input.notes || "").trim(),
      image: input.image || null,
      createdAt: input.createdAt || new Date().toISOString()
    };
  }

  function updatePersonalGear(list, id, patch) {
    const idx = list.findIndex((g) => g.id === id);
    if (idx < 0) return { ok: false, error: "未找到该个人装备", list };
    const merged = {
      ...list[idx],
      ...patch,
      id: list[idx].id,
      gearId: list[idx].gearId // preserve catalog linkage immutably
    };
    if (validation) {
      const check = validation.validatePersonalGearInput(merged);
      if (!check.valid) {
        return { ok: false, error: check.errors.join("；"), list };
      }
      merged.actualWeight = validation.toFinitePositiveOrNull(merged.actualWeight);
      merged.purchasePrice = validation.toFiniteNonNegativeOrNull(merged.purchasePrice);
    }
    merged.quantity = Math.max(1, Math.floor(Number(merged.quantity || 1)));
    merged.usageCount = Math.max(0, Math.floor(Number(merged.usageCount || 0)));
    merged.name = String(merged.name).trim();
    merged.brand = String(merged.brand).trim();
    merged.size = String(merged.size || "").trim();
    merged.purchaseDate = String(merged.purchaseDate || "").trim();
    merged.notes = String(merged.notes || "").trim();

    const next = list.slice();
    next[idx] = merged;
    return { ok: true, item: merged, list: next };
  }

  function deletePersonalGear(list, id) {
    return list.filter((g) => g.id !== id);
  }

  function filterPersonalGears(list, filters = {}) {
    const kw = String(filters.search || "").trim().toLowerCase();
    const cat = filters.category || "all";
    const status = filters.status || "all";
    const sortBy = filters.sortBy || "recent";

    const filtered = (Array.isArray(list) ? list : []).filter((g) => {
      if (cat !== "all" && g.category !== cat) return false;
      if (status !== "all" && g.status !== status) return false;
      if (kw) {
        const hay = [g.name, g.brand, g.size, g.notes].join(" ").toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === "weight-asc") {
        const wa = a.actualWeight ?? Number.POSITIVE_INFINITY;
        const wb = b.actualWeight ?? Number.POSITIVE_INFINITY;
        return wa - wb;
      }
      if (sortBy === "weight-desc") {
        const wa = a.actualWeight ?? -1;
        const wb = b.actualWeight ?? -1;
        return wb - wa;
      }
      if (sortBy === "price-desc") {
        const pa = a.purchasePrice ?? -1;
        const pb = b.purchasePrice ?? -1;
        return pb - pa;
      }
      if (sortBy === "price-asc") {
        const pa = a.purchasePrice ?? Number.POSITIVE_INFINITY;
        const pb = b.purchasePrice ?? Number.POSITIVE_INFINITY;
        return pa - pb;
      }
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });

    return filtered;
  }

  /**
   * Compute personal gear inventory stats (FR-03 6.18).
   * Unknown purchase prices are NEVER silently counted as 0; flagged as incomplete.
   */
  function computePersonalStats(list) {
    const items = Array.isArray(list) ? list : [];
    let ownedCount = 0;
    let ownedUnits = 0;
    let ownedTotalWeightG = 0;
    let ownedUnknownWeightCount = 0;
    let ownedKnownSpend = 0;
    let ownedUnknownPriceCount = 0;
    let wishlistCount = 0;
    let repairCount = 0;
    let soldOrRetiredCount = 0;

    items.forEach((g) => {
      const qty = Math.max(1, Math.floor(Number(g.quantity || 1)));
      if (g.status === "owned") {
        ownedCount++;
        ownedUnits += qty;
        if (g.actualWeight !== null && g.actualWeight !== undefined && Number(g.actualWeight) > 0) {
          ownedTotalWeightG += Math.round(Number(g.actualWeight) * qty);
        } else {
          ownedUnknownWeightCount++;
        }
        if (g.purchasePrice !== null && g.purchasePrice !== undefined && Number(g.purchasePrice) >= 0) {
          ownedKnownSpend += Math.round(Number(g.purchasePrice) * qty);
        } else {
          ownedUnknownPriceCount++;
        }
      } else if (g.status === "wishlist") {
        wishlistCount++;
      } else if (g.status === "repair") {
        repairCount++;
      } else {
        soldOrRetiredCount++;
      }
    });

    return {
      totalRecords: items.length,
      ownedCount,
      ownedUnits,
      ownedTotalWeightG,
      ownedUnknownWeightCount,
      isWeightComplete: ownedUnknownWeightCount === 0,
      ownedKnownSpend,
      ownedUnknownPriceCount,
      isSpendComplete: ownedUnknownPriceCount === 0,
      wishlistCount,
      repairCount,
      soldOrRetiredCount
    };
  }

  function findOwnedInstanceByGearId(personalList, gearId) {
    if (!gearId || !Array.isArray(personalList)) return null;
    return personalList.find((p) => p.gearId === gearId && p.status === "owned") || null;
  }

  return {
    createPersonalGearFromCatalog,
    createCustomPersonalGear,
    updatePersonalGear,
    deletePersonalGear,
    filterPersonalGears,
    computePersonalStats,
    findOwnedInstanceByGearId
  };
});
