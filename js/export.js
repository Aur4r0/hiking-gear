/**
 * TrailGear v0.3 — Backup Validation, Conflict-Aware Merge & Markdown Export (FR-11 / FR-12)
 * Pure functions; zero DOM dependency; works in Browser and Node.js.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGExport = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function (root) {
  "use strict";

  /**
   * Validate an imported v0.3 (or v0.2) backup payload before touching any live data (FR-11 6.74).
   */
  function validateBackupPayload(parsed) {
    const errors = [];
    if (!parsed || typeof parsed !== "object") {
      return { valid: false, errors: ["备份文件不是有效的 JSON 对象"] };
    }

    const isV03 = parsed.schemaVersion === "0.3";
    const isV02 = !parsed.schemaVersion && Array.isArray(parsed.packs);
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
      });
    }

    return {
      valid: errors.length === 0,
      version: isV03 ? "0.3" : "0.2",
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
    const mergeArray = (localArr, incArr, idPrefix) => {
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
          const newId = `${idPrefix}-imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          result.push({
            ...inc,
            id: newId,
            name: `${inc.name} (导入)`
          });
          duplicated++;
        }
      });

      return { items: result, stats: { added, replaced, duplicated } };
    };

    const pgMerge = mergeArray(localState.personalGear, incoming.personalGear, "pg");
    const packMerge = mergeArray(localState.packingLists, incoming.packingLists, "trip");

    return {
      personalGear: pgMerge.items,
      packingLists: packMerge.items,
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
      "## 重量统计",
      `- 基础重量：${formatKg(metrics.baseWeightG)}`,
      `- 消耗品：${formatKg(metrics.consumableWeightG)}（水 ${formatWeight(metrics.quickConsumables.waterG)} / 食物 ${formatWeight(metrics.quickConsumables.foodG)} / 燃料 ${formatWeight(metrics.quickConsumables.fuelG)}）`,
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
    lines.push("| 装备 | 品牌 | 状态 | 数量 | 小计重量 |");
    lines.push("| --- | --- | --- | --- | --- |");
    metrics.rows.forEach((r) => {
      lines.push(
        `| ${r.gear.name} | ${r.gear.brand} | ${statusLabels[r.status] || r.status} | ${r.qty} | ${r.isExcluded ? "不携带" : formatWeight(r.subtotalWeightG)} |`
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
