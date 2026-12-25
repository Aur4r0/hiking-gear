/**
 * TrailGear v0.4 — Multi-Person Shared Gear Splitting Engine (FR-10)
 * Pure functions; zero DOM dependency; works in Browser and Node.js.
 *
 * Rules (FR-10 6.66 - 6.68):
 * - Supports equal split, manual gram allocation, and single-member assignment.
 * - Total allocated weight must NOT exceed actual gear total weight.
 * - Unallocated remainder is explicitly reported so nothing is silently lost.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGSharedGear = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  function normalizeMembers(members) {
    if (!Array.isArray(members) || members.length === 0) {
      return [{ id: "m-self", name: "我" }];
    }
    const clean = members
      .filter((m) => m && m.id && String(m.name || "").trim())
      .map((m) => ({ id: String(m.id), name: String(m.name).trim() }));
    return clean.length ? clean : [{ id: "m-self", name: "我" }];
  }

  /**
   * Build a split allocation map { [memberId]: grams } for a shared item.
   */
  function buildSplitAllocations(splitConfig, members, totalWeightG) {
    const team = normalizeMembers(members);
    const total = Math.max(0, Math.round(Number(totalWeightG) || 0));
    const mode = splitConfig?.mode || "equal";
    const allocations = {};

    if (mode === "equal") {
      const n = team.length;
      const baseShare = Math.floor(total / n);
      let remainder = total - baseShare * n;
      team.forEach((m) => {
        allocations[m.id] = baseShare + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;
      });
      return { mode, allocations, assignedTo: null };
    }

    if (mode === "assign") {
      const targetId = team.some((m) => m.id === splitConfig?.assignedTo)
        ? splitConfig.assignedTo
        : team[0].id;
      team.forEach((m) => {
        allocations[m.id] = m.id === targetId ? total : 0;
      });
      return { mode, allocations, assignedTo: targetId };
    }

    // manual mode
    const raw = splitConfig?.allocations || {};
    team.forEach((m) => {
      const v = Number(raw[m.id]);
      allocations[m.id] = Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
    });
    return { mode: "manual", allocations, assignedTo: null };
  }

  /**
   * Validate a split allocation against totalWeightG (FR-10 6.68).
   */
  function validateSplit(allocations, totalWeightG) {
    const total = Math.max(0, Math.round(Number(totalWeightG) || 0));
    let sum = 0;
    for (const val of Object.values(allocations || {})) {
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0) {
        return { valid: false, allocatedG: sum, unallocatedG: total, overAllocatedG: 0, error: "分配重量不能为负数" };
      }
      sum += Math.round(n);
    }

    if (sum > total) {
      return {
        valid: false,
        allocatedG: sum,
        unallocatedG: 0,
        overAllocatedG: sum - total,
        error: `分配总重 (${sum}g) 超过了装备实际重量 (${total}g)`
      };
    }

    const unallocatedG = total - sum;
    return {
      valid: true,
      isComplete: unallocatedG === 0,
      allocatedG: sum,
      unallocatedG,
      overAllocatedG: 0,
      warning: unallocatedG > 0 ? `尚有 ${unallocatedG}g 未分配给成员` : null
    };
  }

  // 穿戴、手持装备不放入背包。分配超过总重时暂由本人携带，避免漏算。
  function resolveShare(item, team, grams) {
    if (!item.sharedSplit?.enabled || team.length < 2 || item.carryType === "worn" || grams == null) return null;
    const { allocations } = buildSplitAllocations(item.sharedSplit, team, grams);
    const check = validateSplit(allocations, grams);
    return check.valid ? { allocations, unallocatedG: check.unallocatedG } : null;
  }

  /**
   * Calculate per-member carried load across all active trip rows.
   * Non-shared items belong to the first member ("我").
   */
  function calculateTeamLoads(activeRows, members, quickConsumablesG = 0) {
    const team = normalizeMembers(members);
    const primaryId = team[0].id;

    const loads = {};
    team.forEach((m) => {
      loads[m.id] = {
        member: m,
        personalBaseG: 0,
        sharedCarryG: 0,
        wornG: 0,
        consumableG: m.id === primaryId ? Math.round(quickConsumablesG || 0) : 0,
        sharedItems: []
      };
    });

    let totalSharedG = 0;
    let totalUnallocatedG = 0;

    (activeRows || []).forEach((r) => {
      const w = r.subtotalWeightG;
      if (w === null || w === undefined) return;

      const share = resolveShare(r, team, w);
      if (share) {
        totalSharedG += w;
        totalUnallocatedG += share.unallocatedG;
        team.forEach(m => {
          const grams = share.allocations[m.id];
          if (grams > 0) {
            loads[m.id].sharedCarryG += grams;
            loads[m.id].sharedItems.push({ name: r.gear.name, grams, totalG: w });
          }
        });
        return;
      }

      // Non-shared item belongs to primary member
      if (r.carryType === "worn") loads[primaryId].wornG += w;
      else if (r.carryType === "consumable") loads[primaryId].consumableG += w;
      else loads[primaryId].personalBaseG += w;
    });

    const summary = team.map((m) => {
      const l = loads[m.id];
      const packWeightG = l.personalBaseG + l.sharedCarryG + l.consumableG;
      return {
        ...l,
        packWeightG,
        totalCarryG: packWeightG + l.wornG
      };
    });

    return {
      team,
      memberLoads: summary,
      totalSharedG,
      totalUnallocatedG
    };
  }

  return {
    resolveShare,
    normalizeMembers,
    buildSplitAllocations,
    validateSplit,
    calculateTeamLoads
  };
});
