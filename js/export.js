/**
 * TrailGear v0.3 — Backup Validation, Conflict-Aware Merge & Markdown Export (FR-11 / FR-12)
 * Pure functions; zero DOM dependency; works in Browser and Node.js.
 */
(function (root, factory) {
  const node = typeof module === "object" && module.exports;
  const api = factory(node ? require("./storage") : root.TGStorage, () => node ? require("./gpx") : root.TGGpx);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGExport = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function (storage, getGpx) {
  "use strict";

  /**
   * Validate an imported backup payload before touching any live data (FR-11 6.74).
   */
  function validateBackupPayload(parsed) {
    const errors = [];
    if (!parsed || typeof parsed !== "object") {
      return { valid: false, errors: ["备份文件不是有效的 JSON 对象"] };
    }

    const current = parsed.schemaVersion === storage.BACKUP_VERSION;
    const isV03 = current || parsed.schemaVersion === "0.3";
    const isV02 = (!parsed.schemaVersion || parsed.schemaVersion === "0.2") && Array.isArray(parsed.packs);
    if (!isV03 && !isV02) {
      return {
        valid: false,
        errors: [`不支持的备份版本（schemaVersion: ${parsed.schemaVersion || "未知"}）`]
      };
    }

    if (isV03) {
      if (!Array.isArray(parsed.packingLists)) errors.push("缺少 packingLists 数组");
      if (parsed.personalGear !== undefined && !Array.isArray(parsed.personalGear)) {
        errors.push("personalGear 必须为数组");
      }

      if (errors.length) return { valid:false, errors };
      if (current) {
        for (const field of Object.keys(storage.FIELDS)) {
          if (!Object.hasOwn(parsed, field)) errors.push(`备份缺少 ${field}`);
        }
      }
      const validRows = (rows, check) => Array.isArray(rows) &&
        rows.every(r => r && typeof r.id === "string" && r.id && check(r)) &&
        new Set(rows.map(r => r.id)).size === rows.length;
      if (parsed.settings !== undefined && (!parsed.settings || typeof parsed.settings !== "object" || Array.isArray(parsed.settings))) {
        errors.push("设置格式错误");
      }
      if (parsed.customTrails !== undefined && !validRows(parsed.customTrails, t =>
        /^custom-[\w-]+$/.test(t.id) && typeof t.title === "string" &&
        !t.variants && Array.isArray(t.gearIds) && Array.isArray(t.tips) &&
        Array.isArray(t.topo?.waypoints) && t.topo.waypoints.length >= 2 &&
        t.topo.waypoints.every(w => Number.isFinite(w?.u) && Number.isFinite(w.v) && Array.isArray(w.focusGears)) &&
        (t.originalGpx === undefined || (typeof t.originalGpx === "string" && getGpx().parseGPXString(t.originalGpx).ok))
      )) errors.push("自定义线路格式错误");
      for (const field of ["priceHistory", "testLogs"]) {
        const groups = parsed[field];
        if (groups === undefined) continue;
        const valid = field === "priceHistory"
          ? r => Number.isFinite(r.price) && r.price > 0
          : r => Number.isFinite(r.rating) && r.rating >= 1 && r.rating <= 5 && typeof r.experience === "string";
        if (!groups || typeof groups !== "object" || Array.isArray(groups) ||
            !Object.values(groups).every(rows => validRows(rows, valid))) errors.push(`${field} 记录格式错误`);
      }

      const seenPg = new Set();
      (parsed.personalGear || []).forEach((g, i) => {
        if (!g || !g.id || !g.name) errors.push(`个人装备第 ${i + 1} 项缺少 id 或 name`);
        else if (seenPg.has(g.id)) errors.push(`个人装备存在重复 ID: ${g.id}`);
        else seenPg.add(g.id);
        if (g?.actualWeight !== null && g?.actualWeight !== undefined && Number(g.actualWeight) <= 0) {
          errors.push(`个人装备「${g.name}」重量不合法（不能 <= 0）`);
        }
      });

      const seenPacks = new Set();
      (parsed.packingLists || []).forEach((p, i) => {
        if (!p || !p.id || !p.name) errors.push(`行程清单第 ${i + 1} 项缺少 id 或 name`);
        else if (seenPacks.has(p.id)) errors.push(`行程清单存在重复 ID: ${p.id}`);
        else seenPacks.add(p.id);
        if (p?.teamMembers !== undefined && !validRows(p.teamMembers, m => typeof m.name === "string")) {
          errors.push("同行成员格式错误");
        }
        if (p?.items !== undefined && (!Array.isArray(p.items) || p.items.some(i => !i || typeof i !== "object"))) {
          errors.push("行程装备格式错误");
        }
      });
    }

    return {
      valid: errors.length === 0,
      version: isV03 ? parsed.schemaVersion : "0.2",
      errors
    };
  }

  /**
   * Merge validated v0.3 backup into current state with explicit conflict strategy (FR-11 6.73):
   * - "keep_local": keep existing item when ID collides
   * - "use_import": replace existing item with imported item
   * - "keep_both": keep existing item and import colliding item under a fresh ID
   */
  function mergeBackupIntoState(localState, incoming, conflictStrategy = "keep_local") {
    const mergeArray = (localArr, incArr, remap = new Map()) => {
      const result = (localArr || []).map((x) => ({ ...x }));
      const idxById = new Map(result.map((x, i) => [x.id, i]));
      let added = 0;
      let replaced = 0;
      let duplicated = 0;

      (incArr || []).forEach((inc) => {
        if (!inc || !inc.id) return;
        if (!idxById.has(inc.id)) {
          result.push({ ...inc });
          idxById.set(inc.id, result.length - 1);
          added++;
          return;
        }
        const existingIdx = idxById.get(inc.id);
        if (conflictStrategy === "use_import") {
          result[existingIdx] = { ...inc };
          replaced++;
        } else if (conflictStrategy === "keep_both") {
          // 同一份备份再次合并时复用已有副本；只有内容不同才分配新 ID。
          let id = inc.id;
          let index = 0;
          while (idxById.has(id)) {
            const existing = result[idxById.get(id)];
            if (JSON.stringify(existing) === JSON.stringify({ ...inc, id })) {
              remap.set(inc.id, id);
              return;
            }
            id = `${inc.id}-imp-${++index}`;
          }
          remap.set(inc.id, id);
          idxById.set(id, result.length);
          result.push({ ...inc, id });
          duplicated++;
        }
      });

      return { items: result, stats: { added, replaced, duplicated } };
    };

    const personalIds = new Map(), trailIds = new Map();
    const pgMerge = mergeArray(localState.personalGear, incoming.personalGear, personalIds);
    const trails = mergeArray(localState.customTrails, incoming.customTrails, trailIds);
    const packs = incoming.packingLists.map(pack => ({
      ...pack,
      trailId: trailIds.get(pack.trailId) ?? pack.trailId,
      items: (pack.items || []).map(item => ({
        ...item, personalGearId: personalIds.get(item.personalGearId) ?? item.personalGearId
      }))
    }));
    const packMerge = mergeArray(localState.packingLists, packs);
    function mergeGroups(field) {
      const groups = { ...localState[field] };
      for (const [id, rows] of Object.entries(incoming[field] || {})) {
        const local = Object.hasOwn(groups, id) ? groups[id] : [];
        Object.defineProperty(groups, id, {
          value: mergeArray(local, rows).items, enumerable: true, writable: true, configurable: true
        });
      }
      return groups;
    }

    return {
      personalGear: pgMerge.items,
      packingLists: packMerge.items,
      customTrails: trails.items,
      priceHistory: mergeGroups("priceHistory"),
      testLogs: mergeGroups("testLogs"),
      stats: {
        personal: pgMerge.stats,
        packs: packMerge.stats
      }
    };
  }

  /**
   * Format structured v0.3 Markdown checklist including missing/confirm reminders (FR-12 6.77).
   */
  function buildTripMarkdown({ pack, metrics, reqReport, lodgingLabels, statusLabels, formatWeight, formatKg }) {
    const lodging = lodgingLabels[pack.lodging] || "露营";
    const lines = [
      `# ${pack.name} — 徒步装备清单`,
      "",
      "## 行程信息",
      `- 出行日期：${pack.tripDate || "未定"}`,
      `- 天数：${pack.days || 2} 天`,
      `- 住宿：${lodging}`,
      `- 目标出发负重：${metrics.targetWeightG ? formatKg(metrics.targetWeightG) : "未设定"}`,
      "",
      "## 本人重量统计",
      ...(metrics.unallocatedG ? [`- ⚠ 未分配重量：${formatWeight(metrics.unallocatedG)}，未计入本人负重`] : []),
      `- 基础重量：${formatKg(metrics.baseWeightG)}`,
      `- 消耗品：${formatKg(metrics.consumableWeightG)}（水 ${formatWeight(metrics.quickConsumables.waterG)} / 食物 ${formatWeight(metrics.quickConsumables.foodG)} / 燃料 ${formatWeight(metrics.quickConsumables.fuelG)} / 其他 ${formatWeight(metrics.quickConsumables.otherG)}）`,
      `- 穿戴重量：${formatKg(metrics.wornWeightG)}`,
      `- 出发负重：${formatKg(metrics.packWeightG)}${metrics.isOverTarget ? `（⚠ 超出目标 ${formatWeight(metrics.overTargetG)}）` : ""}`,
      `- 总携行重量：${formatKg(metrics.totalCarryWeightG)}`,
      metrics.isWeightComplete
        ? `- 重量完整度：100%`
        : `- ⚠ 重量统计不完整（缺少 ${metrics.unknownWeightCount} 项装备重量）`,
      ""
    ];

    if (reqReport) {
      lines.push(`## 必需装备检查（准备进度 ${reqReport.readinessPct}%）`);
      reqReport.results
        .filter((r) => r.applicable && r.priority === "required")
        .forEach((r) => {
          const mark = r.status === "satisfied" ? "x" : " ";
          lines.push(`- [${mark}] ${r.name} — ${r.statusMeta.label}（${r.detail}）`);
        });
      lines.push("");

      const recList = reqReport.results.filter((r) => r.applicable && r.priority === "recommended");
      if (recList.length) {
        lines.push("## 推荐装备");
        recList.forEach((r) => {
          const mark = r.status === "satisfied" ? "x" : " ";
          lines.push(`- [${mark}] ${r.name} — ${r.statusMeta.label}`);
        });
        lines.push("");
      }

      const confirmList = reqReport.results.filter((r) => r.applicable && r.status === "needs_confirm");
      if (confirmList.length) {
        lines.push("## 参数待确认");
        confirmList.forEach((r) => lines.push(`- ${r.name}：${r.detail}`));
        lines.push("");
      }
    }

    const wishlistRows = metrics.activeRows.filter((r) => r.status === "wishlist");
    if (wishlistRows.length) {
      lines.push("## 待购买装备");
      wishlistRows.forEach((r) => lines.push(`- ${r.gear.name} (${r.gear.brand})`));
      lines.push("");
    }

    lines.push("## 完整装备明细");
    lines.push("| 装备 | 品牌 | 状态 | 数量 | 本人携带 |");
    lines.push("| --- | --- | --- | --- | --- |");
    metrics.rows.forEach((r) => {
      lines.push(
        `| ${r.gear.name} | ${r.gear.brand} | ${statusLabels[r.status] || r.status} | ${r.qty} | ${r.isExcluded ? "不携带" : formatWeight(r.carriedG ?? r.subtotalWeightG)} |`
      );
    });

    return lines.join("\n");
  }

  return {
    validateBackupPayload,
    mergeBackupIntoState,
    buildTripMarkdown
  };
});
