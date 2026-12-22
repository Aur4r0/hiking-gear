/**
 * TrailGear v0.4 — GPX Import / Export & Custom Trail Builder
 * Zero external dependencies; works identically in Browser and Node.js.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TGGpx = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const EARTH_R_KM = 6371;

  function toRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * EARTH_R_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function decodeXmlEntities(str) {
    return String(str || "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .trim();
  }

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  /**
   * Parse standard GPX 1.0 / 1.1 XML string into a TrailGear trail object
   * with 3D-terrain-compatible waypoints.
   */
  function parseGPXString(xmlText, fallbackName = "导入的 GPX 线路") {
    const raw = String(xmlText || "");
    if (!/<gpx[\s>]/i.test(raw)) {
      return { ok: false, error: "不是有效的 GPX 文件（缺少 <gpx> 根节点）" };
    }

    const nameMatch = raw.match(/<trk>[\s\S]*?<name>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/name>/i) ||
      raw.match(/<name>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/name>/i);
    const title = decodeXmlEntities(nameMatch ? nameMatch[1] : "") || fallbackName;

    // Extract trackpoints (<trkpt>) or routepoints (<rtept>)
    const points = [];
    const ptRegex = /<(?:trkpt|rtept)\s+([^>]+?)(?:\/>|>([\s\S]*?)<\/(?:trkpt|rtept)>)/gi;
    let m;
    while ((m = ptRegex.exec(raw)) !== null) {
      const attrs = m[1];
      const inner = m[2] || "";
      const latM = attrs.match(/lat=["']([^"']+)["']/i);
      const lonM = attrs.match(/lon=["']([^"']+)["']/i);
      if (!latM || !lonM) continue;
      const lat = Number(latM[1]);
      const lon = Number(lonM[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const eleM = inner.match(/<ele>([^<]+)<\/ele>/i);
      const ele = eleM && Number.isFinite(Number(eleM[1])) ? Number(eleM[1]) : null;
      points.push({ lat, lon, ele });
    }

    if (points.length < 2) {
      return { ok: false, error: "GPX 文件中有效轨迹点少于 2 个，无法生成线路" };
    }

    let totalKm = 0;
    let gainM = 0;
    let lossM = 0;
    let minEle = Number.POSITIVE_INFINITY;
    let maxEle = Number.NEGATIVE_INFINITY;
    let maxEleIdx = 0;

    let minLat = Number.POSITIVE_INFINITY;
    let maxLat = Number.NEGATIVE_INFINITY;
    let minLon = Number.POSITIVE_INFINITY;
    let maxLon = Number.NEGATIVE_INFINITY;

    points.forEach((pt, idx) => {
      if (pt.lat < minLat) minLat = pt.lat;
      if (pt.lat > maxLat) maxLat = pt.lat;
      if (pt.lon < minLon) minLon = pt.lon;
      if (pt.lon > maxLon) maxLon = pt.lon;

      if (pt.ele !== null) {
        if (pt.ele < minEle) minEle = pt.ele;
        if (pt.ele > maxEle) {
          maxEle = pt.ele;
          maxEleIdx = idx;
        }
      }
      if (idx > 0) {
        const prev = points[idx - 1];
        totalKm += haversineKm(prev.lat, prev.lon, pt.lat, pt.lon);
        if (pt.ele !== null && prev.ele !== null) {
          const dEle = pt.ele - prev.ele;
          if (dEle > 0) gainM += dEle;
          else lossM += Math.abs(dEle);
        }
      }
    });

    const hasEle = Number.isFinite(maxEle) && Number.isFinite(minEle);
    const estDays = totalKm > 28 ? Math.ceil(totalKm / 16) : totalKm > 15 ? 2 : 1;
    const biome = hasEle && maxEle >= 3400 ? "snow" : hasEle && maxEle >= 2000 ? "gorge" : "meadow";

    // Build 4 normalized waypoints for the 3D Terrain Sandbox
    const sampleIndices = Array.from(
      new Set([
        0,
        Math.floor(points.length / 3),
        maxEleIdx > 0 && maxEleIdx < points.length - 1 ? maxEleIdx : Math.floor((points.length * 2) / 3),
        points.length - 1
      ])
    ).sort((a, b) => a - b);

    const latSpan = Math.max(0.001, maxLat - minLat);
    const lonSpan = Math.max(0.001, maxLon - minLon);

    const wpLabels = ["线路起点", "中途爬升段", "最高点 / 垭口", "线路终点"];
    const waypoints = sampleIndices.map((pIdx, i) => {
      const pt = points[pIdx];
      const u = ((pt.lon - minLon) / lonSpan) * 1.5 - 0.75;
      const v = ((pt.lat - minLat) / latSpan) * 1.1 - 0.55;
      const altM = pt.ele !== null ? Math.round(pt.ele) : 1200 + i * 250;
      const isHigh = altM >= 2500;
      return {
        name: wpLabels[i] || `节点 ${i + 1}`,
        u: Math.round(u * 100) / 100,
        v: Math.round(v * 100) / 100,
        altM,
        lat: pt.lat,
        lon: pt.lon,
        temp: isHigh ? "0–10°C · 高海拔低温" : "10–20°C · 山地常规",
        wind: isHigh ? "5–6 级垭口阵风" : "3 级山谷风",
        gearAction:
          i === 0
            ? "轻装起步热身，硬壳与羽绒收包，展开登山杖。"
            : isHigh
            ? "高海拔/最高点易起风降温，及时套上防风冲锋衣与保暖层。"
            : "保持动态排汗节奏，注意补水与下坡护膝。",
        focusGears: isHigh
          ? ["montbell-storm-cruiser", "montbell-plasma-1000", "nitecore-nu25-ul"]
          : ["patagonia-r1-air", "hoka-anacapa-mid", "blackdiamond-distance-z"]
      };
    });

    const isCamp = estDays >= 2;
    const gearIds = isCamp
      ? [
          "montbell-storm-cruiser",
          "patagonia-r1-air",
          "montbell-plasma-1000",
          "gregory-zulu-55",
          "hoka-anacapa-mid",
          "bigagnes-copper-spur-ul2",
          "blackice-g700",
          "thermarest-zlite-sol",
          "blackdiamond-distance-z",
          "nitecore-nu25-ul"
        ]
      : [
          "patagonia-torrentshell-3l",
          "patagonia-r1-air",
          "osprey-talon-33",
          "hoka-anacapa-mid",
          "blackdiamond-distance-z",
          "nitecore-nu25-ul"
        ];

    const trail = {
      id: `custom-gpx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      isCustomTrail: true,
      sourceType: "gpx",
      title,
      region: "GPX 轨迹导入 · 自定义线路",
      difficulty: `累计爬升 ${Math.round(gainM)}m · 最高 ${hasEle ? Math.round(maxEle) + "m" : "未知"}`,
      distance: `约 ${totalKm.toFixed(1)} km / ${estDays} 天`,
      season: "以实际季节与当地天气为准",
      weatherAlert: hasEle && maxEle >= 3000 ? "高海拔轨迹，注意失温与垭口大风" : "请出发前核对实时天气预报",
      gpxStats: {
        pointCount: points.length,
        distanceKm: Math.round(totalKm * 10) / 10,
        gainM: Math.round(gainM),
        lossM: Math.round(lossM),
        minEleM: hasEle ? Math.round(minEle) : null,
        maxEleM: hasEle ? Math.round(maxEle) : null
      },
      topo: { biome, waypoints },
      authorNote: `由 GPX 轨迹自动解析（共 ${points.length} 个轨迹点，总长 ${totalKm.toFixed(1)} km，累计爬升 ${Math.round(gainM)} m，累计下降 ${Math.round(lossM)} m）。`,
      gearIds,
      tips: [
        "GPX 仅代表历史轨迹，出发前请核对实时封山、塌方与天气预警。",
        "导入为独立行程后，可在行程页面调整住宿方式、最低温与耗材重量。"
      ]
    };

    return { ok: true, trail };
  }

  /**
   * Create a manual custom trail without a GPX file.
   */
  function createCustomTrail(input) {
    const title = String(input?.title || "").trim();
    if (!title) return { ok: false, error: "请填写线路名称" };

    const distanceKm = Math.max(1, Number(input.distanceKm || 15));
    const days = Math.max(1, Math.floor(Number(input.days || 1)));
    const gainM = Math.max(0, Math.round(Number(input.gainM || 600)));
    const maxAltM = Math.max(100, Math.round(Number(input.maxAltM || 1500)));
    const minAltM = Math.max(0, Math.min(maxAltM - 100, Math.round(maxAltM - gainM * 0.7)));
    const biome = maxAltM >= 3400 ? "snow" : maxAltM >= 2000 ? "gorge" : "meadow";
    const isCamp = input.lodging === "camp";

    const waypoints = [
      { name: "起点", u: -0.72, v: 0.32, altM: minAltM, temp: "14–22°C", wind: "2 级", gearAction: "轻装起步热身，展开登山杖。", focusGears: ["hoka-anacapa-mid", "blackdiamond-distance-z"] },
      { name: "爬升中段", u: -0.2, v: -0.05, altM: Math.round((minAltM + maxAltM) / 2), temp: "8–16°C", wind: "4 级", gearAction: "注意排汗节奏，适时穿脱抓绒。", focusGears: ["patagonia-r1-air"] },
      { name: "最高垭口", u: 0.28, v: -0.18, altM: maxAltM, temp: maxAltM >= 3000 ? "-2–6°C" : "5–12°C", wind: "6 级阵风", gearAction: "立刻防风锁温，避免久坐失温。", focusGears: ["montbell-storm-cruiser", "montbell-plasma-1000"] },
      { name: "终点下撤", u: 0.74, v: 0.24, altM: minAltM + 100, temp: "12–18°C", wind: "3 级", gearAction: "连续下坡护膝，常备头灯防天黑。", focusGears: ["hoka-anacapa-mid", "nitecore-nu25-ul"] }
    ];

    const gearIds = isCamp
      ? ["montbell-storm-cruiser", "patagonia-r1-air", "montbell-plasma-1000", "gregory-zulu-55", "hoka-anacapa-mid", "bigagnes-copper-spur-ul2", "blackice-g700", "thermarest-zlite-sol", "blackdiamond-distance-z", "nitecore-nu25-ul"]
      : ["patagonia-torrentshell-3l", "patagonia-r1-air", "osprey-talon-33", "hoka-anacapa-mid", "blackdiamond-distance-z", "nitecore-nu25-ul"];

    return {
      ok: true,
      trail: {
        id: `custom-trail-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        isCustomTrail: true,
        sourceType: "manual",
        title,
        region: String(input.region || "我的自定义线路").trim(),
        difficulty: `累计爬升 ${gainM}m · 最高 ${maxAltM}m`,
        distance: `约 ${distanceKm} km / ${days} 天`,
        season: String(input.season || "春秋适宜").trim(),
        weatherAlert: String(input.weatherAlert || "出发前请核对实时天气").trim(),
        topo: { biome, waypoints },
        authorNote: String(input.notes || "由用户手动创建的自定义徒步线路。").trim(),
        gearIds,
        tips: ["可在我的行程中微调住宿方式、最低温与个人装备配置。"]
      }
    };
  }

  /**
   * Export any trail's waypoints as a standard GPX 1.1 XML string.
   */
  function exportTrailToGPX(trail) {
    const wps = trail?.topo?.waypoints || [];
    const trkpts = wps
      .map((wp, idx) => {
        const lat = wp.lat !== undefined ? wp.lat : 27.5 + (wp.v || 0) * 0.08;
        const lon = wp.lon !== undefined ? wp.lon : 114.1 + (wp.u || 0) * 0.08;
        const ele = wp.altM ?? 1000 + idx * 200;
        return `      <trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><ele>${ele}</ele><name>${escapeXml(wp.name)}</name></trkpt>`;
      })
      .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="TrailGear v0.4" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${escapeXml(trail?.title || "TrailGear Route")}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`;
  }

  return {
    haversineKm,
    parseGPXString,
    createCustomTrail,
    exportTrailToGPX
  };
});
