/**
 * TrailGear v0.6 — Gear Data Platform: Price History, Real Field Test Logs & Lifecycle Tracking
 * Pure functions; zero DOM dependency; works in Browser and Node.js.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGLifecycle = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  function genId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  }

  /**
   * 1. Price History Management & Analysis
   */
  function createPriceRecord(input) {
    const price = Number(input?.price);
    if (!Number.isFinite(price) || price <= 0) {
      return { ok: false, error: "价格必须大于 0" };
    }
    const date = String(input?.date || new Date().toISOString().slice(0, 10)).trim();
    const channel = String(input?.channel || "电商/海淘").trim();
    const note = String(input?.note || "").trim();
    return {
      ok: true,
      record: {
        id: genId("px"),
        date,
        price: Math.round(price),
        channel,
        note
      }
    };
  }

  function analyzePriceHistory(records, currentRefPrice = null) {
    const sorted = [...(Array.isArray(records) ? records : [])]
      .filter((r) => r && Number(r.price) > 0)
      .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));

    if (!sorted.length) {
      return {
        count: 0,
        sorted: [],
        minPrice: null,
        maxPrice: null,
        avgPrice: null,
        latestPrice: null,
        verdict: "暂无历史价格记录，可手动录入电商大促或海淘价格追踪好价"
      };
    }

    const prices = sorted.map((r) => Number(r.price));
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    const avgPrice = Math.round(prices.reduce((s, p) => s + p, 0) / prices.length);
    const latestPrice = prices[prices.length - 1];
    const ref = currentRefPrice !== null && Number(currentRefPrice) > 0 ? Number(currentRefPrice) : latestPrice;

    let verdict = "价格处于历史正常区间";
    if (ref <= minPrice * 1.05) {
      verdict = `接近历史低价（史低 ¥${minPrice}），具备入手性价比`;
    } else if (ref > avgPrice * 1.08) {
      verdict = `高于历史均价（均价 ¥${avgPrice}，史低 ¥${minPrice}），建议等大促或海淘好价`;
    } else {
      verdict = `略高于史低（史低 ¥${minPrice}，均价 ¥${avgPrice}），刚需可入`;
    }

    return {
      count: sorted.length,
      sorted,
      minPrice,
      maxPrice,
      avgPrice,
      latestPrice,
      verdict
    };
  }

  /**
   * Generate a lightweight Apple-style inline SVG sparkline for price history (zero libraries).
   */
  function buildPriceSparklineSVG(records, width = 320, height = 64) {
    const analysis = analyzePriceHistory(records);
    const pts = analysis.sorted;
    if (pts.length < 2) return "";

    const padX = 10;
    const padY = 10;
    const w = width - padX * 2;
    const h = height - padY * 2;
    const span = Math.max(1, analysis.maxPrice - analysis.minPrice);

    const coords = pts.map((p, idx) => {
      const x = padX + (idx / (pts.length - 1)) * w;
      const y = padY + (1 - (p.price - analysis.minPrice) / span) * h;
      return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, price: p.price };
    });

    const polyPoints = coords.map((c) => `${c.x},${c.y}`).join(" ");
    const dots = coords
      .map((c) => `<circle cx="${c.x}" cy="${c.y}" r="3" fill="#0066cc" />`)
      .join("");

    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" class="price-sparkline" role="img" aria-label="历史价格走势图">
      <polyline fill="none" stroke="#0066cc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}" />
      ${dots}
    </svg>`;
  }

  /**
   * 2. Real Field Test Logs & User Custom Ratings (FR-02 6.11)
   */
  function createFieldTestLog(input) {
    const experience = String(input?.experience || "").trim();
    if (!experience) {
      return { ok: false, error: "请填写至少一句真实使用体验" };
    }
    const rating = Number(input?.rating || 5);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return { ok: false, error: "个人评分需在 1～5 分之间" };
    }
    return {
      ok: true,
      log: {
        id: genId("log"),
        date: String(input?.date || new Date().toISOString().slice(0, 10)).trim(),
        trail: String(input?.trail || "未注明线路").trim(),
        weather: String(input?.weather || "常规山地天气").trim(),
        duration: String(input?.duration || "1 天").trim(),
        packWeightKg:
          input?.packWeightKg !== undefined && input?.packWeightKg !== "" && input?.packWeightKg !== null
            ? Math.max(0, Number(input.packWeightKg))
            : null,
        rating: Math.round(rating * 10) / 10,
        experience,
        issues: String(input?.issues || "").trim()
      }
    };
  }

  function summarizeTestLogs(logs) {
    const list = Array.isArray(logs) ? logs : [];
    if (!list.length) return { count: 0, avgRating: null };
    const sum = list.reduce((s, l) => s + (Number(l.rating) || 0), 0);
    return {
      count: list.length,
      avgRating: Math.round((sum / list.length) * 10) / 10
    };
  }

  /**
   * 3. Personal Gear Usage Log & Lifecycle Maintenance Health
   */
  function logPersonalGearUsage(personalGear, { date, trailName = "徒步打卡", days = 1 } = {}) {
    const prevCount = Math.max(0, Number(personalGear?.usageCount) || 0);
    const prevDays = Math.max(0, Number(personalGear?.totalDaysUsed) || 0);
    const addDays = Math.max(1, Math.floor(Number(days) || 1));
    const entry = {
      id: genId("use"),
      date: String(date || new Date().toISOString().slice(0, 10)).trim(),
      trailName: String(trailName || "徒步打卡").trim(),
      days: addDays
    };
    const nextLogs = [entry, ...(Array.isArray(personalGear?.usageLogs) ? personalGear.usageLogs : [])].slice(0, 50);

    return {
      ...personalGear,
      usageCount: prevCount + 1,
      totalDaysUsed: prevDays + addDays,
      lastUsedAt: entry.date,
      usageLogs: nextLogs
    };
  }

  function evaluateGearLifecycle(personalGear) {
    const uses = Math.max(0, Number(personalGear?.usageCount) || 0);
    const price =
      personalGear?.purchasePrice !== null && personalGear?.purchasePrice !== undefined
        ? Number(personalGear.purchasePrice)
        : null;
    const costPerUse = uses > 0 && price !== null && price >= 0 ? Math.round(price / uses) : null;

    const cat = personalGear?.category || "accessories";
    let status = "good";
    let advice = "状态良好";

    if (personalGear?.status === "repair") {
      status = "inspect";
      advice = "当前处于待维修状态，出山前请先修复或更换";
    } else if (cat === "shell" && uses >= 10) {
      status = "maintain";
      advice = `已出山 ${uses} 次，建议清洗并检查/补涂 DWR 防泼水层`;
    } else if (cat === "footwear" && uses >= 25) {
      status = "inspect";
      advice = `已穿着 ${uses} 次，建议检查大底止滑齿纹与中底缓震衰减`;
    } else if ((cat === "sleep" || cat === "insulation") && uses >= 15) {
      status = "maintain";
      advice = `已使用 ${uses} 次，注意羽绒蓬松度保养，平时切勿长期压缩收纳`;
    } else if (cat === "pack" && uses >= 20) {
      status = "maintain";
      advice = `已背负 ${uses} 次，建议检查肩带缝线、扣具与防雨性能`;
    } else if (uses === 0) {
      advice = "尚未记录出山使用";
    } else {
      advice = `已出山 ${uses} 次 · 状态健康`;
    }

    return {
      usageCount: uses,
      totalDaysUsed: Math.max(0, Number(personalGear?.totalDaysUsed) || 0),
      costPerUse,
      status,
      advice
    };
  }

  return {
    createPriceRecord,
    analyzePriceHistory,
    buildPriceSparklineSVG,
    createFieldTestLog,
    summarizeTestLogs,
    logPersonalGearUsage,
    evaluateGearLifecycle
  };
});
