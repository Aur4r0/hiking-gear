/**
 * TrailGear Brand Logos — Local official brand logo assets (assets/logos/*)
 * with graceful inline SVG fallback for offline/custom brands.
 */

(function () {
  "use strict";

  const BRAND_DEFS = [
    {
      key: "arcteryx",
      match: /arc'?teryx|始祖鸟/i,
      short: "ARC",
      logo: "assets/logos/arcteryx.png",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#181a1b",
      fg: "#f4f1ea",
      accent: "#d6a954"
    },
    {
      key: "montbell",
      match: /montbell|蒙贝尔/i,
      short: "MB",
      logo: "assets/logos/montbell.svg",
      shape: "wide",
      bg: "#ffffff",
      canvasBg: "#163b6b",
      fg: "#ffffff",
      accent: "#6fb3e8"
    },
    {
      key: "patagonia",
      match: /patagonia|巴塔哥尼亚|巴塔/i,
      short: "PAT",
      logo: "assets/logos/patagonia.png",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#1d2951",
      fg: "#ffffff",
      accent: "#e86a33"
    },
    {
      key: "kailas",
      match: /kailas|凯乐石/i,
      short: "KL",
      logo: "assets/logos/kailas.jpg",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#c8232c",
      fg: "#ffffff",
      accent: "#1b1d1e"
    },
    {
      key: "marmot",
      match: /marmot|土拨鼠/i,
      short: "MM",
      logo: "assets/logos/marmot.png",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#cf2e2e",
      fg: "#ffffff",
      accent: "#ffffff"
    },
    {
      key: "decathlon",
      match: /decathlon|迪卡侬/i,
      short: "DEC",
      logo: "assets/logos/decathlon.png",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#0082c3",
      fg: "#ffffff",
      accent: "#7fd4ff"
    },
    {
      key: "mammut",
      match: /mammut|猛犸象/i,
      short: "MT",
      logo: "assets/logos/mammut.png",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#d9232a",
      fg: "#141414",
      accent: "#ffffff"
    },
    {
      key: "rab",
      match: /\brab\b/i,
      short: "Rab",
      logo: "assets/logos/rab.ico",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#ba1f24",
      fg: "#ffffff",
      accent: "#f7d5d6"
    },
    {
      key: "norrona",
      match: /norr[øo]na|老人头/i,
      short: "NOR",
      logo: "assets/logos/norrona.svg",
      shape: "wide",
      bg: "#ffffff",
      canvasBg: "#1e2e3d",
      fg: "#f4f6f8",
      accent: "#e8703a"
    },
    {
      key: "tnf",
      match: /the north face|北面|tnf/i,
      short: "TNF",
      logo: "assets/logos/tnf.png",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#141618",
      fg: "#e3242b",
      accent: "#ffffff"
    },
    {
      key: "osprey",
      match: /osprey|小鹰/i,
      short: "OSP",
      logo: "assets/logos/osprey.png",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#14383b",
      fg: "#f2f7f6",
      accent: "#4cc2b8"
    },
    {
      key: "gregory",
      match: /gregory|格里高利/i,
      short: "GRG",
      logo: "assets/logos/gregory.png",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#263829",
      fg: "#f4efe6",
      accent: "#d97a3a"
    },
    {
      key: "hoka",
      match: /hoka/i,
      short: "HOKA",
      logo: "assets/logos/hoka.png",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#0073cf",
      fg: "#ffffff",
      accent: "#8ee6ff"
    },
    {
      key: "bigagnes",
      match: /big agnes|毕格尼斯/i,
      short: "BA",
      logo: "assets/logos/bigagnes.png",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#36452e",
      fg: "#f7f3e8",
      accent: "#f2a73b"
    },
    {
      key: "blackice",
      match: /blackice|黑冰/i,
      short: "BI",
      logo: null, // Official site unreachable; uses crisp vector glacier emblem below
      shape: "square",
      bg: "#14202c",
      canvasBg: "#14202c",
      fg: "#8fd8ff",
      accent: "#ffffff",
      svg: `
        <polygon points="16,5 25,16 16,27 7,16" fill="none" stroke="currentColor" stroke-width="2"/>
        <polygon points="16,9 21.5,16 16,23 10.5,16" fill="currentColor" opacity="0.88"/>
        <path d="M16 5v22M7 16h18" stroke="#14202c" stroke-width="1.2"/>
      `
    },
    {
      key: "thermarest",
      match: /therm-?a-?rest/i,
      short: "TAR",
      logo: "assets/logos/thermarest.png",
      shape: "square",
      bg: "#ffffff",
      canvasBg: "#c63727",
      fg: "#ffffff",
      accent: "#ffd166"
    },
    {
      key: "blackdiamond",
      match: /black diamond|黑钻|\bbd\b/i,
      short: "BD",
      logo: "assets/logos/blackdiamond.svg",
      shape: "wide",
      bg: "#ffffff",
      canvasBg: "#16181a",
      fg: "#f4f5f6",
      accent: "#e35d35"
    },
    {
      key: "nitecore",
      match: /nitecore|奈特科尔/i,
      short: "NC",
      logo: "assets/logos/nitecore.svg",
      shape: "wide",
      bg: "#ffffff",
      canvasBg: "#151718",
      fg: "#f5c400",
      accent: "#ffffff"
    }
  ];

  const FALLBACK_PALETTE = [
    { bg: "#234236", fg: "#f4f6f2" },
    { bg: "#38556b", fg: "#f4f6f2" },
    { bg: "#6c4b3c", fg: "#f9f5ef" },
    { bg: "#4e4466", fg: "#f4f2f8" },
    { bg: "#2e4d57", fg: "#f2f7f8" }
  ];

  // Preload official logos for Canvas share-card export (only when served over http/https to avoid file:// tainting)
  const imageCache = new Map();
  function preloadForCanvas() {
    if (typeof Image === "undefined" || typeof window === "undefined") return;
    if (window.location && window.location.protocol === "file:") return;
    BRAND_DEFS.forEach((b) => {
      if (!b.logo) return;
      const img = new Image();
      img.onload = () => imageCache.set(b.key, img);
      img.src = b.logo;
    });
  }
  preloadForCanvas();

  function hashString(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) | 0;
    }
    return Math.abs(h);
  }

  function getBrandInfo(brandName) {
    const raw = String(brandName || "").trim();
    const matched = BRAND_DEFS.find((b) => b.match.test(raw));
    if (matched) return matched;

    const pal = FALLBACK_PALETTE[hashString(raw || "gear") % FALLBACK_PALETTE.length];
    const clean = raw.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, "");
    const monogram = clean ? clean.slice(0, /^[a-zA-Z0-9]/.test(clean) ? 2 : 1).toUpperCase() : "G";

    return {
      key: "custom",
      short: monogram,
      logo: null,
      shape: "square",
      bg: pal.bg,
      canvasBg: pal.bg,
      fg: pal.fg,
      accent: "#d95d39",
      svg: `<text x="16" y="20.5" text-anchor="middle" font-size="12" font-weight="700" fill="currentColor" font-family="-apple-system, PingFang SC, sans-serif">${monogram}</text>`
    };
  }

  function renderBrandLogoHTML(brandName, size = "sm") {
    const b = getBrandInfo(brandName);
    const title = String(brandName || "").replace(/"/g, "&quot;");

    if (b.logo) {
      const shapeCls = b.shape === "wide" && size !== "xs" ? "brand-logo-wide" : "brand-logo-img";
      return `
        <span class="brand-logo brand-logo-${size} ${shapeCls}" style="--brand-bg:${b.bg}; --brand-fg:${b.fg};" title="${title}">
          <img src="${b.logo}" alt="${title}" loading="lazy" onerror="this.parentElement.classList.add('brand-logo-fallback'); this.remove();" />
          <span class="brand-logo-fb-text">${b.short}</span>
        </span>
      `.trim();
    }

    return `
      <span class="brand-logo brand-logo-${size}" style="--brand-bg:${b.bg}; --brand-fg:${b.fg};" title="${title}" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          ${b.svg}
        </svg>
      </span>
    `.trim();
  }

  function drawRoundedBox(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Draw brand badge onto 2D Canvas (uses real official logo image when cached on http/https, else crisp monogram)
  function drawBrandBadgeCanvas(ctx, brandName, x, y, size = 28) {
    const b = getBrandInfo(brandName);
    const r = Math.round(size * 0.24);
    const cachedImg = imageCache.get(b.key);

    ctx.save();
    drawRoundedBox(ctx, x, y, size, size, r);
    if (cachedImg && cachedImg.naturalWidth > 0) {
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.08)";
      ctx.lineWidth = 1;
      ctx.stroke();

      const pad = 3;
      const maxW = size - pad * 2;
      const maxH = size - pad * 2;
      const ratio = Math.min(maxW / cachedImg.naturalWidth, maxH / cachedImg.naturalHeight);
      const dw = cachedImg.naturalWidth * ratio;
      const dh = cachedImg.naturalHeight * ratio;
      ctx.drawImage(cachedImg, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
      ctx.restore();
      return;
    }

    ctx.fillStyle = b.canvasBg || b.bg;
    ctx.fill();
    ctx.fillStyle = b.accent || b.fg;
    ctx.fillRect(x, y + size - 3, size, 3);
    ctx.fillStyle = b.fg;
    const fontSize = b.short.length >= 4 ? Math.round(size * 0.3) : b.short.length === 3 ? Math.round(size * 0.35) : Math.round(size * 0.44);
    ctx.font = `700 ${fontSize}px -apple-system, "PingFang SC", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(b.short, x + size / 2, y + size / 2 - 0.5);
    ctx.restore();
  }

  window.BrandLogos = {
    BRAND_DEFS,
    getBrandInfo,
    renderBrandLogoHTML,
    drawBrandBadgeCanvas
  };
})();
