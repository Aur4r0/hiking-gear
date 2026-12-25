/**
 * TrailGear v0.3 — Trip Packing List Manager (FR-04)
 * Supports independent trip plans, metadata, trail template import with
 * owned-gear matching, non-silent merge conflict detection, and item replacement.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGPackingList = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function (root) {
  "use strict";

  function genId(prefix = "trip") {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function createTripPack(options = {}) {
    return {
      id: options.id || genId("trip"),
      name: String(options.name || "新建徒步行程").trim() || "新建徒步行程",
      trailId: options.trailId || null,
      tripDate: String(options.tripDate || "").trim(),
      days: Math.max(1, Math.floor(Number(options.days || 2))),
      lodging: options.lodging || "camp", // camp | inn | dayhike
      minTempC: options.minTempC !== undefined && options.minTempC !== "" && options.minTempC !== null
        ? Number(options.minTempC)
        : null,
      maxTempC: options.maxTempC !== undefined && options.maxTempC !== "" && options.maxTempC !== null
        ? Number(options.maxTempC)
        : null,
      rainRisk: options.rainRisk || "medium", // low | medium | high
      windLevel: options.windLevel || "medium", // low | medium | high
      targetWeightG:
        options.targetWeightG !== undefined && options.targetWeightG !== "" && options.targetWeightG !== null
          ? Math.max(500, Math.round(Number(options.targetWeightG)))
          : 8000,
      budget:
        options.budget !== undefined && options.budget !== "" && options.budget !== null
          ? Math.max(0, Math.round(Number(options.budget)))
          : null,
      notes: String(options.notes || "").trim(),
      consumables: {
        waterMl: Math.max(0, Math.round(Number(options.consumables?.waterMl || 0))),
        foodG: Math.max(0, Math.round(Number(options.consumables?.foodG || 0))),
        fuelG: Math.max(0, Math.round(Number(options.consumables?.fuelG || 0))),
        otherG: Math.max(0, Math.round(Number(options.consumables?.otherG || 0)))
      },
      items: Array.isArray(options.items) ? options.items.map((i) => ({ ...i })) : []
    };
  }

  function makePackItemFromGear({ catalogGear = null, personalGear = null, status = null, carryType = null, qty = 1 }) {
    const inferredCarry =
      carryType ||
      personalGear?.defaultCarry ||
      catalogGear?.defaultCarry ||
      ((personalGear?.category || catalogGear?.category) === "footwear" ? "worn" : "base");

    const inferredStatus =
      status || (personalGear && personalGear.status === "owned" ? "ready" : "wishlist");

    return {
      id: genId("item"),
      gearId: catalogGear?.id || personalGear?.gearId || null,
      personalGearId: personalGear?.id || null,
      nameSnapshot: personalGear?.name || catalogGear?.name || "未命名装备",
      brandSnapshot: personalGear?.brand || catalogGear?.brand || "—",
      categorySnapshot: personalGear?.category || catalogGear?.category || "accessories",
      qty: Math.max(1, Math.floor(Number(qty || 1))),
      carryType: inferredCarry,
      status: inferredStatus,
      overrideWeightG: null
    };
  }

  /**
   * Build pack items from a trail template, prioritizing user's owned personal gear instances.
   */
  function buildTrailPackItems(gearIds, catalogById, personalGears = []) {
    const items = [];
    (gearIds || []).forEach((gid) => {
      const cat = catalogById.get(gid);
      if (!cat) return;
      const ownedPersonal = personalGears.find((p) => p.gearId === gid && p.status === "owned") || null;
      items.push(
        makePackItemFromGear({
          catalogGear: cat,
          personalGear: ownedPersonal
        })
      );
    });
    return items;
  }

  function createTripFromTrail(trail, variant, catalogById, personalGears = []) {
    const shortTitle = trail.title.split("（")[0];
    const variantSuffix = variant ? ` · ${variant.label.split("（")[0]}` : "";
    const gearIds = variant ? variant.gearIds : trail.gearIds;
    const isInn = variant?.id === "inn" || trail.id === "hutiaoxia" || trail.id === "yubeng";
    const daysMatch = String(trail.distance || "").match(/(\d+)\s*天/);
    const days = daysMatch ? Number(daysMatch[1]) : 2;

    return createTripPack({
      name: `${shortTitle}${variantSuffix}`,
      trailId: trail.id,
      days,
      lodging: isInn ? "inn" : "camp",
      rainRisk: trail.id === "wugongshan" ? "high" : "medium",
      windLevel: trail.id === "hutiaoxia" ? "medium" : "high",
      targetWeightG: isInn ? 6500 : 10000,
      consumables: {
        waterMl: 1500,
        foodG: days * 500,
        fuelG: isInn ? 0 : 230,
        otherG: 0
      },
      items: buildTrailPackItems(gearIds, catalogById, personalGears)
    });
  }

  function duplicateTripPack(pack) {
    return createTripPack({
      ...pack,
      id: genId("trip"),
      name: `${pack.name} (副本)`,
      consumables: { ...(pack.consumables || {}) },
      items: (pack.items || []).map((i) => ({ ...i, id: genId("item") }))
    });
  }

  /**
   * Detect merge conflicts without silently mutating quantities (FR-04 6.26).
   * Rules:
   * - Same personalGearId is a conflict.
   * - Distinct personalGearId instances (even with the same catalog gearId) are NOT merged.
   * - If neither has a conflicting distinct personalGearId, matching catalog gearId is a conflict.
   */
  function detectMergeConflicts(targetPack, incomingItems) {
    const existing = Array.isArray(targetPack?.items) ? targetPack.items : [];
    const nonConflicts = [];
    const conflicts = [];

    (incomingItems || []).forEach((inc) => {
      let match = null;
      if (inc.personalGearId) {
        match = existing.find((ex) => ex.personalGearId === inc.personalGearId) || null;
        if (!match && inc.gearId) {
          // Match catalog-only existing item (no personalGearId attached yet)
          match = existing.find((ex) => !ex.personalGearId && ex.gearId === inc.gearId) || null;
        }
      } else if (inc.gearId) {
        match = existing.find((ex) => ex.gearId === inc.gearId) || null;
      }

      if (match) {
        conflicts.push({ existing: match, incoming: inc });
      } else {
        nonConflicts.push(inc);
      }
    });

    return { nonConflicts, conflicts };
  }

  /**
   * Apply user-selected conflict resolutions:
   * resolutions[incoming.id] = "keep" | "replace" | "increment"
   */
  function applyMergeResolutions(targetPack, nonConflicts, conflicts, resolutions = {}) {
    const nextItems = (targetPack.items || []).map((i) => ({ ...i }));

    conflicts.forEach(({ existing, incoming }) => {
      const action = resolutions[incoming.id] || "keep";
      const idx = nextItems.findIndex((x) => x.id === existing.id);
      if (idx < 0) return;

      if (action === "keep") {
        // Keep existing untouched (preserve user's manual edits)
        return;
      }
      if (action === "increment") {
        nextItems[idx] = {
          ...nextItems[idx],
          qty: nextItems[idx].qty + (incoming.qty || 1)
        };
        return;
      }
      if (action === "replace") {
        nextItems[idx] = {
          ...incoming,
          id: existing.id
        };
      }
    });

    nonConflicts.forEach((item) => {
      nextItems.push({ ...item, id: item.id || genId("item") });
    });

    return {
      ...targetPack,
      items: nextItems
    };
  }

  function packingProgress(items = []) {
    let packed = 0, total = 0;
    for (const item of items) {
      if (item.status === "excluded") continue;
      const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
      total += qty;
      if (item.status === "packed") packed += qty;
    }
    return { packed, total };
  }

  function unfinishedPack(packs, activeId) {
    const pending = packs.filter(pack => {
      const { packed, total } = packingProgress(pack.items);
      return packed < total;
    });
    return pending.find(pack => pack.id === activeId) || pending.at(-1) || null;
  }

  function togglePacked(item) {
    if (item.status === "excluded") return;
    if (item.status === "packed") {
      item.status = item.beforePacked === "wishlist" ? "wishlist" : "ready";
      delete item.beforePacked;
    } else {
      item.beforePacked = item.status;
      item.status = "packed";
    }
  }

  return {
    packingProgress, unfinishedPack, togglePacked,
    createTripPack,
    makePackItemFromGear,
    buildTrailPackItems,
    createTripFromTrail,
    duplicateTripPack,
    detectMergeConflicts,
    applyMergeResolutions
  };
});
