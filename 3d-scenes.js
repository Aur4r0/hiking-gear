/**
 * TrailGear GPU 3D Scenes (Native WebGL + Crisp 2D HUD Overlay)
 *
 * 1. createTrailTerrainViewer  — 96x96 smooth-normal GPU alpine terrain with cliff rock,
 *    snow ledges, glowing 3D trail tube, gorge river water, golden-hour/morning/noon lighting,
 *    and interactive waypoint flags.
 * 2. createPack3DViewer        — Sculpted ergonomic backpack + realistic 3D gear models
 *    (sleeping bag with straps, tent bundle, folded apparel, hydration pouch, headlamp,
 *    corrugated foam pad, cork-grip trekking poles), smooth animated exploded cutaway,
 *    Fresnel X-ray shell, live 3D Center-of-Gravity plumb line, and hover/click picking.
 * 3. createMembrane3DViewer    — Interactive 3L/2.5L hardshell fabric cutaway with live
 *    3D rain-beading & sweat-vapor breathability particle simulation.
 */

(function () {
  "use strict";

  const G = window.WebGLCore;

  // Helper: ensure container has paired WebGL canvas + transparent 2D HUD overlay canvas
  function setupDualCanvas(webCanvas) {
    const parent = webCanvas.parentElement;
    let hudCanvas = parent.querySelector(".viewport-hud-canvas");
    if (!hudCanvas) {
      hudCanvas = document.createElement("canvas");
      hudCanvas.className = "viewport-hud-canvas";
      parent.insertBefore(hudCanvas, webCanvas.nextSibling);
    }

    const gl =
      webCanvas.getContext("webgl", { antialias: true, alpha: false, preserveDrawingBuffer: false }) ||
      webCanvas.getContext("experimental-webgl", { antialias: true, alpha: false });

    const hudCtx = hudCanvas.getContext("2d");

    function syncSize() {
      const rect = webCanvas.getBoundingClientRect();
      const cssW = Math.max(300, Math.round(rect.width || 680));
      const cssH = Math.max(240, Math.round(rect.height || 410));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.round(cssW * dpr);
      const ph = Math.round(cssH * dpr);
      if (webCanvas.width !== pw || webCanvas.height !== ph) {
        webCanvas.width = pw;
        webCanvas.height = ph;
      }
      if (hudCanvas.width !== pw || hudCanvas.height !== ph) {
        hudCanvas.width = pw;
        hudCanvas.height = ph;
      }
      if (gl) gl.viewport(0, 0, pw, ph);
      hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w: cssW, h: cssH, dpr };
    }

    return { gl, hudCanvas, hudCtx, syncSize };
  }

  // =========================================================================
  // SCENE 1: HIGH-RES 96x96 GPU ALPINE TERRAIN SANDBOX
  // =========================================================================

  const LIGHTING_PRESETS = {
    golden: {
      label: "日照金山",
      sunDir: [0.85, 0.34, 0.42],
      sunColor: [1.28, 0.84, 0.56],
      skyColor: [0.46, 0.56, 0.72],
      groundColor: [0.24, 0.20, 0.19],
      fogColor: [0.34, 0.31, 0.34],
      clear: [0.13, 0.14, 0.19]
    },
    morning: {
      label: "高海拔晨曦",
      sunDir: [-0.62, 0.64, 0.52],
      sunColor: [1.05, 0.98, 0.90],
      skyColor: [0.45, 0.68, 0.78],
      groundColor: [0.19, 0.26, 0.24],
      fogColor: [0.24, 0.38, 0.40],
      clear: [0.10, 0.20, 0.23]
    },
    noon: {
      label: "正午晴空",
      sunDir: [-0.28, 0.92, 0.32],
      sunColor: [1.08, 1.06, 1.0],
      skyColor: [0.56, 0.76, 0.90],
      groundColor: [0.24, 0.28, 0.22],
      fogColor: [0.42, 0.56, 0.62],
      clear: [0.17, 0.29, 0.35]
    }
  };

  const BIOME_RAMPS = {
    meadow: [
      { t: 0.0, rgb: [0.17, 0.32, 0.22] },
      { t: 0.34, rgb: [0.28, 0.48, 0.25] },
      { t: 0.64, rgb: [0.52, 0.62, 0.28] },
      { t: 0.86, rgb: [0.74, 0.66, 0.36] },
      { t: 1.0, rgb: [0.84, 0.79, 0.62] }
    ],
    gorge: [
      { t: 0.0, rgb: [0.12, 0.42, 0.52] },
      { t: 0.14, rgb: [0.52, 0.45, 0.37] },
      { t: 0.44, rgb: [0.42, 0.48, 0.32] },
      { t: 0.76, rgb: [0.55, 0.53, 0.49] },
      { t: 1.0, rgb: [0.90, 0.92, 0.95] }
    ],
    snow: [
      { t: 0.0, rgb: [0.16, 0.30, 0.23] },
      { t: 0.30, rgb: [0.29, 0.40, 0.28] },
      { t: 0.52, rgb: [0.46, 0.44, 0.42] },
      { t: 0.74, rgb: [0.74, 0.79, 0.84] },
      { t: 1.0, rgb: [0.95, 0.97, 0.99] }
    ]
  };

  function sampleBiomeRGB(biome, t) {
    const ramp = BIOME_RAMPS[biome] || BIOME_RAMPS.meadow;
    const ct = G.clamp(t, 0, 1);
    for (let i = 0; i < ramp.length - 1; i++) {
      const a = ramp[i], b = ramp[i + 1];
      if (ct >= a.t && ct <= b.t) {
        const lt = (ct - a.t) / Math.max(0.0001, b.t - a.t);
        return [
          G.lerp(a.rgb[0], b.rgb[0], lt),
          G.lerp(a.rgb[1], b.rgb[1], lt),
          G.lerp(a.rgb[2], b.rgb[2], lt)
        ];
      }
    }
    return ramp[ramp.length - 1].rgb;
  }

  // Multi-octave deterministic ridge noise for realistic eroded mountain ridges & gullies
  function fbmNoise(u, v) {
    let val = 0;
    let amp = 0.5;
    let freq = 2.6;
    for (let i = 0; i < 4; i++) {
      const n =
        Math.sin(u * freq * 2.1 + v * freq * 1.4 + i * 1.7) *
        Math.cos(v * freq * 2.3 - u * freq * 1.1 + i * 2.3);
      // Ridged absolute fold for crisp alpine spurs
      val += (1.0 - Math.abs(n)) * amp;
      freq *= 2.05;
      amp *= 0.46;
    }
    return val;
  }

  function terrainHeight(trailId, u, v) {
    const ridgeDetail = (fbmNoise(u * 1.4, v * 1.4) - 0.55) * 0.14;

    if (trailId === "wugongshan") {
      const ridgeCenterV = 0.2 * Math.sin(u * 2.3);
      const distRidge = Math.abs(v - ridgeCenterV);
      const spine =
        0.54 *
        Math.exp(-distRidge * distRidge * 3.0) *
        (0.72 + 0.28 * Math.sin((u + 0.3) * 3.5) + 0.14 * Math.cos(u * 6.4));
      const jinding = 0.42 * Math.exp(-((u - 0.32) ** 2 * 6.5 + (v - 0.12) ** 2 * 7.2));
      const juewang = 0.26 * Math.exp(-((u + 0.28) ** 2 * 7.8 + (v + 0.06) ** 2 * 6.2));
      const spur = 0.15 * Math.exp(-((u + 0.62) ** 2 * 5.0 + (v - 0.32) ** 2 * 6.0));
      return G.clamp(0.11 + spine + jinding + juewang + spur + ridgeDetail * 0.72, 0.04, 1.0);
    }

    if (trailId === "hutiaoxia") {
      const riverV = 0.56 + 0.09 * Math.sin(u * 2.4);
      const distRiver = Math.abs(v - riverV);
      const canyonCut = 1.0 - Math.exp(-distRiver * distRiver * 19.0);
      const northWall = G.clamp((riverV - v) * 0.68, 0, 0.92);
      const southWall = G.clamp((v - riverV) * 0.96, 0, 0.78);
      const switchbacks = 0.16 * Math.exp(-((u + 0.16) ** 2 * 7 + (v + 0.16) ** 2 * 7.5));
      const yulongPeak = 0.34 * Math.exp(-((u - 0.32) ** 2 * 3.8 + (v + 0.85) ** 2 * 5.2));
      const raw = canyonCut * (0.14 + northWall + southWall + switchbacks + yulongPeak + ridgeDetail * 0.85);
      return G.clamp(0.02 + raw, 0.02, 1.0);
    }

    // yubeng: Dramatic glacial cirque surrounded by Meili Snow Mountain jagged peaks
    const basin = Math.exp(-((u + 0.08) ** 2 * 2.3 + (v - 0.22) ** 2 * 2.6));
    const backWall = 0.62 * Math.exp(-((v + 0.78) ** 2 * 3.4)) * (0.8 + 0.24 * Math.cos(u * 3.6));
    const kawagebo = 0.46 * Math.exp(-((u - 0.08) ** 2 * 5.2 + (v + 0.70) ** 2 * 5.6));
    const passRidge = 0.34 * Math.exp(-((u + 0.45) ** 2 * 5.8 + (v + 0.22) ** 2 * 5.8));
    const rightPeak = 0.36 * Math.exp(-((u - 0.64) ** 2 * 4.2 + (v + 0.26) ** 2 * 4.4));
    const lakeCirque = 0.14 * Math.exp(-((u - 0.08) ** 2 * 16 + (v + 0.52) ** 2 * 16));
    return G.clamp(0.16 + backWall + kawagebo + passRidge + rightPeak - 0.24 * basin - lakeCirque + ridgeDetail * 0.95, 0.06, 1.0);
  }

  function buildTerrainSceneMeshes(gl, trail) {
    const GRID = 88; // 89x89 = 7,921 verts (fits Uint16, ~15,500 crisp GPU triangles)
    const span = 1.62;
    const hScale = 1.02;
    const baseY = -0.34;
    const biome = trail.topo?.biome || "meadow";

    const positions = [];
    const normals = [];
    const colors = [];
    const uvs = []; // extra.x = elev (0..1), extra.y = tag (0=terrain, 1=plinth, 2=water, 3=trail)
    const indices = [];

    // 1. High-resolution Terrain Surface
    for (let iz = 0; iz <= GRID; iz++) {
      const v = (iz / GRID) * 2 - 1;
      for (let ix = 0; ix <= GRID; ix++) {
        const u = (ix / GRID) * 2 - 1;
        const elev = terrainHeight(trail.id, u, v);
        const wx = u * span;
        const wz = v * span;
        const wy = elev * hScale - 0.22;
        const rgb = sampleBiomeRGB(biome, elev);

        positions.push(wx, wy, wz);
        normals.push(0, 1, 0);
        colors.push(rgb[0], rgb[1], rgb[2]);
        // Mark low gorge river bottom as water tag=2 for Hutiaoxia
        const isRiver = trail.id === "hutiaoxia" && elev < 0.062;
        uvs.push(elev, isRiver ? 2.0 : 0.0);
      }
    }

    const row = GRID + 1;
    for (let iz = 0; iz < GRID; iz++) {
      for (let ix = 0; ix < GRID; ix++) {
        const a = iz * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    G.computeSmoothNormals(positions, indices, normals);

    // 2. Sculpted Geological Plinth Skirt (4 cut-away cross-section walls)
    function addWall(sampleFn, wallNormal) {
      const start = positions.length / 3;
      for (let i = 0; i <= GRID; i++) {
        const t = (i / GRID) * 2 - 1;
        const [u, v] = sampleFn(t);
        const elev = terrainHeight(trail.id, u, v);
        const wx = u * span;
        const wz = v * span;
        const topY = elev * hScale - 0.22;
        // Top vertex
        positions.push(wx, topY, wz);
        normals.push(wallNormal[0], wallNormal[1], wallNormal[2]);
        colors.push(0.32, 0.29, 0.26);
        uvs.push(elev, 1.0);
        // Bottom vertex
        positions.push(wx, baseY, wz);
        normals.push(wallNormal[0], wallNormal[1], wallNormal[2]);
        colors.push(0.20, 0.18, 0.16);
        uvs.push(0, 1.0);
      }
      for (let i = 0; i < GRID; i++) {
        const a = start + i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, c, b, d);
      }
    }

    addWall((t) => [t, -1], [0, 0, -1]);
    addWall((t) => [-t, 1], [0, 0, 1]);
    addWall((t) => [-1, -t], [-1, 0, 0]);
    addWall((t) => [1, t], [1, 0, 0]);

    const terrainMesh = G.createMesh(gl, { positions, normals, colors, uvs, indices });

    // 3. Elevated Glowing 3D Trail Path Ribbon (smooth spline tube following terrain)
    const wps = trail.topo?.waypoints || [];
    const trailPts = [];
    const samples = 72;
    for (let s = 0; s <= samples; s++) {
      const t = s / samples;
      const sp = sampleTrailPosition(trail, t);
      trailPts.push([sp.u * span, sp.h * hScale - 0.195, sp.v * span]);
    }
    const trailGeo = G.buildTube(trailPts, 0.022, 0.014, 8, [1.0, 0.44, 0.20], 3.0);
    const trailMesh = G.createMesh(gl, trailGeo);

    return { terrainMesh, trailMesh, span, hScale };
  }

  function sampleTrailPosition(trail, t) {
    const wps = trail.topo?.waypoints || [];
    if (!wps.length) return { u: 0, v: 0, h: 0.3, altM: 1500, nearestIdx: 0 };
    const ct = G.clamp(t, 0, 1);
    const scaled = ct * (wps.length - 1);
    const i0 = Math.min(wps.length - 2, Math.floor(scaled));
    const i1 = i0 + 1;
    const frac = scaled - i0;
    // Smoothstep interpolation between waypoints for natural curving route
    const smoothFrac = frac * frac * (3 - 2 * frac);
    const a = wps[i0], b = wps[i1];
    const u = G.lerp(a.u, b.u, smoothFrac);
    const v = G.lerp(a.v, b.v, smoothFrac);
    const h = terrainHeight(trail.id, u, v);
    const altM = Math.round(G.lerp(a.altM, b.altM, frac));
    return { u, v, h, altM, nearestIdx: frac < 0.5 ? i0 : i1 };
  }

  function createTrailTerrainViewer(webCanvas, options) {
    const { gl, hudCtx, syncSize } = setupDualCanvas(webCanvas);
    if (!gl) return createFallbackNoopViewer();

    const prog = G.createProgram(gl, G.SHADERS.TERRAIN_VS, G.SHADERS.TERRAIN_FS);
    const attrNames = { pos: "aPos", norm: "aNorm", col: "aColor", uv: "aExtra" };

    let currentTrail = null;
    let sceneMeshes = null;
    let lightingKey = "golden";
    let progress = 0.35;
    let selectedWpIdx = 1;
    let autoSpin = false;
    let rafId = null;
    let hitTargets = [];
    let hoveredWpIdx = -1;
    let startTime = performance.now();

    const orbit = G.createOrbitCamera(
      webCanvas,
      { yaw: -0.66, pitch: 0.58, dist: 4.35, target: [0, 0.08, 0] },
      {
        minPitch: 0.18,
        maxPitch: 1.32,
        minDist: 2.5,
        maxDist: 6.4,
        onHover(mx, my) {
          hoveredWpIdx = -1;
          for (let i = hitTargets.length - 1; i >= 0; i--) {
            const h = hitTargets[i];
            if (mx >= h.x - 4 && mx <= h.x + h.w + 4 && my >= h.y - 4 && my <= h.y + h.h + 4) {
              hoveredWpIdx = h.idx;
              break;
            }
          }
          webCanvas.style.cursor = hoveredWpIdx >= 0 ? "pointer" : "grab";
        },
        onClick(mx, my) {
          for (let i = hitTargets.length - 1; i >= 0; i--) {
            const h = hitTargets[i];
            if (mx >= h.x - 4 && mx <= h.x + h.w + 4 && my >= h.y - 4 && my <= h.y + h.h + 4) {
              selectedWpIdx = h.idx;
              const wps = currentTrail?.topo?.waypoints || [];
              if (wps.length > 1) progress = h.idx / (wps.length - 1);
              options.onWaypointChange?.(selectedWpIdx, progress);
              return;
            }
          }
        }
      }
    );

    function drawFrame(now) {
      rafId = requestAnimationFrame(drawFrame);
      if (!currentTrail || !sceneMeshes) return;
      if (webCanvas.offsetParent === null) return; // Pause heavy work when view tab is hidden

      const { w, h } = syncSize();
      const timeSec = (now - startTime) * 0.001;
      orbit.update(autoSpin ? 0.0045 : 0);

      const { vp, eye } = orbit.getViewProj(w / h);
      const light = LIGHTING_PRESETS[lightingKey] || LIGHTING_PRESETS.golden;
      const biomeIdx =
        currentTrail.topo?.biome === "snow" ? 2.0 : currentTrail.topo?.biome === "gorge" ? 1.0 : 0.0;

      // --- 1. GPU WebGL Pass ---
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      gl.clearColor(light.clear[0], light.clear[1], light.clear[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(prog);
      const model = G.Mat4.identity();
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uViewProj"), false, vp);
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uModel"), false, model);
      gl.uniform3fv(gl.getUniformLocation(prog, "uCamPos"), eye);
      gl.uniform3fv(gl.getUniformLocation(prog, "uSunDir"), light.sunDir);
      gl.uniform3fv(gl.getUniformLocation(prog, "uSunColor"), light.sunColor);
      gl.uniform3fv(gl.getUniformLocation(prog, "uSkyColor"), light.skyColor);
      gl.uniform3fv(gl.getUniformLocation(prog, "uGroundColor"), light.groundColor);
      gl.uniform3fv(gl.getUniformLocation(prog, "uFogColor"), light.fogColor);
      gl.uniform1f(gl.getUniformLocation(prog, "uTime"), timeSec);
      gl.uniform1f(gl.getUniformLocation(prog, "uBiomeType"), biomeIdx);

      G.bindMeshAndDraw(gl, prog, sceneMeshes.terrainMesh, attrNames);
      G.bindMeshAndDraw(gl, prog, sceneMeshes.trailMesh, attrNames);

      // --- 2. Crisp 2D HUD Overlay Pass (Waypoints, Hiker Beacon, Compass) ---
      hudCtx.clearRect(0, 0, w, h);

      // Subtle drifting alpine mist bands near summit horizon
      hudCtx.save();
      const mistGrad = hudCtx.createLinearGradient(0, 0, 0, h * 0.28);
      mistGrad.addColorStop(0, "rgba(255,255,255,0.06)");
      mistGrad.addColorStop(1, "rgba(255,255,255,0)");
      hudCtx.fillStyle = mistGrad;
      hudCtx.fillRect(0, 0, w, h * 0.28);
      hudCtx.restore();

      const wps = currentTrail.topo?.waypoints || [];
      hitTargets = [];
      const projectedWps = wps.map((wp, idx) => {
        const elev = terrainHeight(currentTrail.id, wp.u, wp.v);
        const wx = wp.u * sceneMeshes.span;
        const wz = wp.v * sceneMeshes.span;
        const baseY = elev * sceneMeshes.hScale - 0.19;
        const baseP = G.Mat4.projectPoint(vp, [wx, baseY, wz], w, h);
        const topP = G.Mat4.projectPoint(vp, [wx, baseY + 0.3, wz], w, h);
        return { wp, idx, baseP, topP };
      });

      projectedWps.sort((a, b) => b.baseP.depth - a.baseP.depth);

      projectedWps.forEach(({ wp, idx, baseP, topP }) => {
        if (!baseP.visible) return;
        const isSel = idx === selectedWpIdx;
        const isHov = idx === hoveredWpIdx;

        // Vertical pin stem
        hudCtx.beginPath();
        hudCtx.moveTo(baseP.x, baseP.y);
        hudCtx.lineTo(topP.x, topP.y);
        hudCtx.strokeStyle = isSel ? "#ffd166" : "rgba(255,255,255,0.88)";
        hudCtx.lineWidth = isSel ? 2.4 : 1.5;
        hudCtx.stroke();

        // Anchor ring on slope
        hudCtx.beginPath();
        hudCtx.arc(baseP.x, baseP.y, isSel ? 5.2 : 3.5, 0, Math.PI * 2);
        hudCtx.fillStyle = isSel ? "#ffd166" : "#fff";
        hudCtx.fill();
        hudCtx.strokeStyle = "#16201c";
        hudCtx.lineWidth = 1.4;
        hudCtx.stroke();

        // Floating glass pill
        const label = `${wp.name} · ${window.TGGpx.altitudeLabel(currentTrail, wp)}`;
        hudCtx.font = `${isSel ? "700" : "600"} 11.5px -apple-system, "PingFang SC", sans-serif`;
        const tw = hudCtx.measureText(label).width;
        const pw = tw + 18;
        const ph = 24;
        const px = topP.x - pw / 2;
        const py = topP.y - ph - 3;

        hudCtx.fillStyle = isSel
          ? "rgba(217, 93, 57, 0.96)"
          : isHov
          ? "rgba(38, 72, 58, 0.95)"
          : "rgba(18, 28, 24, 0.84)";
        hudCtx.beginPath();
        hudCtx.roundRect(px, py, pw, ph, 12);
        hudCtx.fill();
        hudCtx.strokeStyle = isSel || isHov ? "#ffffff" : "rgba(255,255,255,0.34)";
        hudCtx.lineWidth = isSel ? 1.5 : 1;
        hudCtx.stroke();

        hudCtx.fillStyle = "#ffffff";
        hudCtx.fillText(label, px + 9, py + 16);

        hitTargets.push({ idx, x: px, y: py, w: pw, h: ph + Math.max(0, baseP.y - topP.y) + 6 });
      });

      // Live pulsing Hiker Marker
      const hiker = sampleTrailPosition(currentTrail, progress);
      const hp = G.Mat4.projectPoint(
        vp,
        [hiker.u * sceneMeshes.span, hiker.h * sceneMeshes.hScale - 0.18, hiker.v * sceneMeshes.span],
        w,
        h
      );
      if (hp.visible) {
        const pulseR = 11 + Math.sin(timeSec * 4.2) * 3.5;
        hudCtx.beginPath();
        hudCtx.arc(hp.x, hp.y, pulseR, 0, Math.PI * 2);
        hudCtx.fillStyle = "rgba(255, 214, 70, 0.28)";
        hudCtx.fill();

        hudCtx.beginPath();
        hudCtx.arc(hp.x, hp.y, 6.2, 0, Math.PI * 2);
        hudCtx.fillStyle = "#ffd646";
        hudCtx.fill();
        hudCtx.strokeStyle = "#16201c";
        hudCtx.lineWidth = 2;
        hudCtx.stroke();
      }

      // Live Compass Dial (top right)
      const compX = w - 34;
      const compY = 34;
      hudCtx.save();
      hudCtx.translate(compX, compY);
      hudCtx.beginPath();
      hudCtx.arc(0, 0, 18, 0, Math.PI * 2);
      hudCtx.fillStyle = "rgba(16, 24, 21, 0.68)";
      hudCtx.fill();
      hudCtx.strokeStyle = "rgba(255,255,255,0.28)";
      hudCtx.lineWidth = 1;
      hudCtx.stroke();
      hudCtx.rotate(-orbit.cam.yaw);
      hudCtx.beginPath();
      hudCtx.moveTo(0, -12);
      hudCtx.lineTo(4, 2);
      hudCtx.lineTo(-4, 2);
      hudCtx.closePath();
      hudCtx.fillStyle = "#e85d38";
      hudCtx.fill();
      hudCtx.beginPath();
      hudCtx.moveTo(0, 12);
      hudCtx.lineTo(3.5, 2);
      hudCtx.lineTo(-3.5, 2);
      hudCtx.closePath();
      hudCtx.fillStyle = "rgba(255,255,255,0.65)";
      hudCtx.fill();
      hudCtx.restore();

      // Bottom legend bar
      hudCtx.fillStyle = "rgba(255,255,255,0.82)";
      hudCtx.font = '500 11.5px -apple-system, "PingFang SC", sans-serif';
      hudCtx.fillText(
        `WebGL 实时地形 · ${light.label} · 拖拽惯性旋转 / 滚轮缩放 / 点击山顶地标切换穿衣方案`,
        14,
        h - 14
      );
    }

    rafId = requestAnimationFrame(drawFrame);

    return {
      setTrail(trail) {
        currentTrail = trail;
        if (sceneMeshes) {
          sceneMeshes.terrainMesh.dispose();
          sceneMeshes.trailMesh.dispose();
        }
        sceneMeshes = buildTerrainSceneMeshes(gl, trail);
        const len = trail.topo?.waypoints?.length || 1;
        selectedWpIdx = Math.min(1, len - 1);
        progress = len > 1 ? selectedWpIdx / (len - 1) : 0;
        options.onWaypointChange?.(selectedWpIdx, progress);
      },
      setProgress(t) {
        progress = G.clamp(t, 0, 1);
        const wps = currentTrail?.topo?.waypoints || [];
        if (wps.length > 1) selectedWpIdx = Math.round(progress * (wps.length - 1));
        options.onWaypointChange?.(selectedWpIdx, progress);
      },
      selectWaypoint(idx) {
        const wps = currentTrail?.topo?.waypoints || [];
        if (!wps[idx]) return;
        selectedWpIdx = idx;
        progress = wps.length > 1 ? idx / (wps.length - 1) : 0;
        options.onWaypointChange?.(selectedWpIdx, progress);
      },
      setLighting(key) {
        if (LIGHTING_PRESETS[key]) lightingKey = key;
      },
      setCameraPreset(preset) {
        if (preset === "iso") orbit.setPreset(-0.66, 0.58, 4.35);
        else if (preset === "side") orbit.setPreset(-0.04, 0.24, 4.15);
        else if (preset === "top") orbit.setPreset(-0.32, 1.24, 4.5);
      },
      toggleSpin() {
        autoSpin = !autoSpin;
        return autoSpin;
      },
      resize() {
        syncSize();
      }
    };
  }

  // =========================================================================
  // SCENE 2: SCULPTED 3D BACKPACK PACKING & CENTER-OF-GRAVITY SIMULATOR
  // =========================================================================

  const ZONE_META = {
    bottom: {
      id: "bottom",
      label: "底仓（睡袋 / 蓬松保暖）",
      short: "底仓",
      rule: "放最轻、体积蓬松且到营地才用的装备（如睡袋、羽绒），作为底部缓冲。",
      color: [122, 98, 168]
    },
    core: {
      id: "core",
      label: "贴背中仓（最重装备贴脊柱）",
      short: "贴背中仓",
      rule: "最重装备（帐篷、水袋、路餐炉具）紧贴背部中上部，避免背包向后拉扯肩膀。",
      color: [220, 96, 58]
    },
    outer: {
      id: "outer",
      label: "外侧中仓（衣物 / 冲锋衣）",
      short: "外侧中仓",
      rule: "中等重量衣物（冲锋衣、抓绒）放在中仓靠外侧，稳住重物且变天随时抽出。",
      color: [46, 134, 98]
    },
    lid: {
      id: "lid",
      label: "顶包（随时取用安全件）",
      short: "顶包",
      rule: "头灯、防晒、急救、能量胶等高频小件放顶包，不用卸包翻找。",
      color: [56, 132, 174]
    },
    external: {
      id: "external",
      label: "外挂系统（蛋槽垫 / 登山杖）",
      short: "外挂",
      rule: "蛋槽垫横挂底部织带，登山杖收紧在侧袋外挂环，其余重物尽量避免乱外挂晃动。",
      color: [212, 166, 62]
    }
  };

  function assignPackingZone(row) {
    const g = row.gear;
    const name = `${g.name} ${g.membrane || ""}`.toLowerCase();
    if (name.includes("防潮垫") || name.includes("蛋槽") || name.includes("zlite")) return "external";
    if (name.includes("登山杖") || name.includes("杖")) return "external";
    if (name.includes("头灯") || (g.category === "accessories" && g.weightG <= 260)) return "lid";
    if (name.includes("睡袋") || (g.category === "insulation" && name.includes("羽绒"))) return "bottom";
    if (row.carryType === "consumable" || name.includes("帐") || g.weightG >= 550) return "core";
    if (g.category === "shell" || g.category === "insulation") return "outer";
    return "core";
  }

  // Build sculpted anatomical backpack frame & shell once per WebGL context
  function buildBackpackStaticMeshes(gl) {
    // 1. Ergonomic curved backpanel + breathable lumbar cushions (-Z faces hiker's back)
    const backPanel = G.buildSuperEllipsoid(0.41, 0.72, 0.06, 0.55, 0.55, 24, 18, [0.16, 0.22, 0.20], (x, y, z) => {
      // Natural S-curve spine contour
      const curve = Math.sin(y * 2.2) * 0.045;
      return [x * (1 - 0.08 * Math.abs(y)), y, z - 0.36 + curve];
    });
    const lumbarPad = G.buildSuperEllipsoid(0.32, 0.16, 0.07, 0.7, 0.7, 18, 12, [0.22, 0.30, 0.27], (x, y, z) => [
      x, y - 0.52, z - 0.42
    ]);

    // 2. S-Curved Ergonomic Dual Shoulder Straps
    const strapGeos = [];
    [-1, 1].forEach((side) => {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const y = G.lerp(0.60, -0.56, t);
        const arch = Math.sin(t * Math.PI);
        const x = side * (0.21 + 0.10 * Math.sin(t * Math.PI * 1.15));
        const z = -0.37 - arch * 0.30;
        pts.push([x, y, z]);
      }
      strapGeos.push(
        G.buildTube(pts, (t) => 0.055 * (1 - 0.25 * Math.abs(t - 0.45)), 0.022, 10, [0.21, 0.28, 0.25])
      );
    });
    // Sternum chest buckle strap across the two shoulder straps
    const sternumPts = [
      [-0.28, 0.18, -0.62],
      [0, 0.18, -0.66],
      [0.28, 0.18, -0.62]
    ];
    strapGeos.push(G.buildTube(sternumPts, 0.015, 0.012, 8, [0.85, 0.38, 0.22]));

    // 3. Wrap-around Contoured Hipbelt
    const hipPts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20;
      const ang = G.lerp(-Math.PI * 0.72, Math.PI * 0.72, t);
      const x = Math.sin(ang) * 0.50;
      const z = -0.56 + Math.cos(ang) * 0.24 - 0.12;
      hipPts.push([x, -0.56, z]);
    }
    const hipbelt = G.buildTube(hipPts, 0.042, 0.105, 12, [0.19, 0.28, 0.24]);

    const harnessMesh = G.createMesh(gl, G.mergeGeometries([backPanel, lumbarPad, ...strapGeos, hipbelt]));

    // 4. Sculpted Main Backpack Body Shell (organic tapered torso volume)
    const bodyShellGeo = G.buildSuperEllipsoid(0.47, 0.72, 0.36, 0.56, 0.62, 32, 24, [0.22, 0.48, 0.38], (x, y, z) => {
      // Taper slightly narrower at bottom, flatter against back (-Z), fuller on front (+Z)
      const taper = 0.88 + 0.15 * ((y + 0.72) / 1.44);
      const flatBack = z < 0 ? z * 0.78 : z * 1.06;
      return [x * taper, y - 0.02, flatBack + 0.05];
    });
    const bodyShellMesh = G.createMesh(gl, bodyShellGeo);

    // 5. Floating Sculpted Top Brain / Lid
    const lidGeo = G.buildSuperEllipsoid(0.47, 0.16, 0.35, 0.68, 0.62, 28, 16, [0.17, 0.38, 0.30], (x, y, z) => [
      x, y, z + 0.04
    ]);
    const lidMesh = G.createMesh(gl, lidGeo);

    // 6. Sculpted Reusable Gear Shape Primitives (scaled & tinted per real gear item!)
    // A) Sleeping bag compression stuff-sack with 3 black compression bands
    const bagCore = G.transformGeometry(
      G.buildCylinder(0.16, 0.16, 0.64, 22, 10, [1, 1, 1], (u, v) => {
        // Bulge gently between compression straps
        return 0.92 + 0.10 * Math.abs(Math.sin(v * Math.PI * 3));
      }),
      G.Mat4.rotateZ(Math.PI / 2)
    );
    const bagStraps = [-0.18, 0, 0.18].map((sx) =>
      G.transformGeometry(
        G.buildCylinder(0.165, 0.165, 0.032, 22, 2, [0.16, 0.18, 0.17]),
        G.Mat4.multiply(G.Mat4.translate(sx, 0, 0), G.Mat4.rotateZ(Math.PI / 2))
      )
    );
    const sleepingBagMesh = G.createMesh(gl, G.mergeGeometries([bagCore, ...bagStraps]));

    // B) Tent bundle (sleek vertical/horizontal rolled cylinder + pole sleeve accent)
    const tentRoll = G.buildCylinder(0.115, 0.115, 0.62, 22, 6, [1, 1, 1]);
    const tentCap1 = G.transformGeometry(
      G.buildCylinder(0.12, 0.12, 0.05, 22, 2, [0.22, 0.24, 0.24]),
      G.Mat4.translate(0, 0.22, 0)
    );
    const tentCap2 = G.transformGeometry(
      G.buildCylinder(0.12, 0.12, 0.05, 22, 2, [0.22, 0.24, 0.24]),
      G.Mat4.translate(0, -0.22, 0)
    );
    const tentMesh = G.createMesh(gl, G.mergeGeometries([tentRoll, tentCap1, tentCap2]));

    // C) Soft folded technical apparel parcel (Shell jacket / Fleece / Down jacket)
    const apparelMesh = G.createMesh(
      gl,
      G.buildSuperEllipsoid(0.30, 0.13, 0.14, 0.68, 0.66, 22, 14, [1, 1, 1], (x, y, z) => {
        // Natural fabric fold crease
        const fold = Math.sin(x * 11) * 0.008;
        return [x, y + fold, z];
      })
    );

    // D) Hydration water bladder / bottle (sleek contoured flask + cap)
    const flaskBody = G.buildSuperEllipsoid(0.11, 0.26, 0.09, 0.5, 0.7, 20, 14, [1, 1, 1]);
    const flaskCap = G.transformGeometry(
      G.buildCylinder(0.045, 0.048, 0.07, 16, 2, [0.18, 0.22, 0.24]),
      G.Mat4.translate(0, 0.28, 0)
    );
    const hydrationMesh = G.createMesh(gl, G.mergeGeometries([flaskBody, flaskCap]));

    // E) Headlamp / Lid gadget (compact housing + bright warm LED lens)
    const lampBody = G.buildSuperEllipsoid(0.13, 0.065, 0.085, 0.55, 0.55, 18, 12, [1, 1, 1]);
    const lampLens = G.transformGeometry(
      G.buildCylinder(0.042, 0.042, 0.03, 16, 2, [1.0, 0.92, 0.62]),
      G.Mat4.multiply(G.Mat4.translate(0, 0, 0.082), G.Mat4.rotateX(Math.PI / 2))
    );
    const gadgetMesh = G.createMesh(gl, G.mergeGeometries([lampBody, lampLens]));

    // F) Corrugated Z-Lite Accordion Foam Pad (horizontal egg-crate golden pad)
    const padGeo = G.transformGeometry(
      G.buildCylinder(0.115, 0.115, 0.92, 26, 24, [1, 1, 1], (u, v) => {
        return 0.91 + 0.11 * Math.sin(u * Math.PI * 14) * Math.cos(v * Math.PI * 10);
      }),
      G.Mat4.rotateZ(Math.PI / 2)
    );
    const padStraps = [-0.26, 0.26].map((sx) =>
      G.transformGeometry(
        G.buildCylinder(0.125, 0.125, 0.035, 22, 2, [0.15, 0.18, 0.17]),
        G.Mat4.multiply(G.Mat4.translate(sx, 0, 0), G.Mat4.rotateZ(Math.PI / 2))
      )
    );
    const foamPadMesh = G.createMesh(gl, G.mergeGeometries([padGeo, ...padStraps]));

    // G) Pair of Trekking Poles (metallic shaft + cork grip + basket + tip)
    const poleGeos = [];
    [-0.045, 0.045].forEach((pz) => {
      // Shaft
      poleGeos.push(
        G.transformGeometry(G.buildCylinder(0.015, 0.011, 1.24, 12, 4, [0.76, 0.80, 0.82]), G.Mat4.translate(0, 0, pz))
      );
      // Natural Cork Grip
      poleGeos.push(
        G.transformGeometry(G.buildCylinder(0.028, 0.025, 0.24, 14, 4, [0.78, 0.56, 0.34]), G.Mat4.translate(0, 0.52, pz))
      );
      // FlickLock Clasp
      poleGeos.push(
        G.transformGeometry(G.buildCylinder(0.023, 0.023, 0.045, 12, 2, [0.85, 0.32, 0.18]), G.Mat4.translate(0, 0.06, pz))
      );
      // Mud Basket near bottom
      poleGeos.push(
        G.transformGeometry(G.buildCylinder(0.046, 0.046, 0.018, 14, 2, [0.18, 0.20, 0.20]), G.Mat4.translate(0, -0.52, pz))
      );
    });
    const polesMesh = G.createMesh(gl, G.mergeGeometries(poleGeos));

    // H) Ground circular studio podium ring
    const floorDisk = G.buildCylinder(1.22, 1.26, 0.04, 48, 2, [0.14, 0.20, 0.18]);
    const floorMesh = G.createMesh(gl, G.transformGeometry(floorDisk, G.Mat4.translate(0, -1.08, 0)));

    return {
      harnessMesh,
      bodyShellMesh,
      lidMesh,
      sleepingBagMesh,
      tentMesh,
      apparelMesh,
      hydrationMesh,
      gadgetMesh,
      foamPadMesh,
      polesMesh,
      floorMesh
    };
  }

  function pickShapeForRow(row, zoneId, meshes) {
    const name = `${row.gear.name} ${row.gear.membrane || ""}`.toLowerCase();
    if (name.includes("防潮垫") || name.includes("蛋槽") || name.includes("zlite")) {
      return { mesh: meshes.foamPadMesh, tint: [0.92, 0.74, 0.26], weave: 0, metal: 0.15, kind: "pad" };
    }
    if (name.includes("登山杖") || name.includes("杖")) {
      return { mesh: meshes.polesMesh, tint: [1.0, 1.0, 1.0], weave: 0, metal: 0.72, kind: "poles" };
    }
    if (name.includes("睡袋")) {
      return { mesh: meshes.sleepingBagMesh, tint: [0.56, 0.44, 0.78], weave: 1, metal: 0.05, kind: "sleepingBag" };
    }
    if (name.includes("帐")) {
      return { mesh: meshes.tentMesh, tint: [0.90, 0.42, 0.24], weave: 1, metal: 0.1, kind: "tent" };
    }
    if (row.carryType === "consumable" || name.includes("水") || name.includes("粮")) {
      return { mesh: meshes.hydrationMesh, tint: [0.24, 0.74, 0.88], weave: 0, metal: 0.25, kind: "hydration" };
    }
    if (zoneId === "lid" || name.includes("头灯")) {
      return { mesh: meshes.gadgetMesh, tint: [0.28, 0.58, 0.78], weave: 0, metal: 0.3, kind: "gadget" };
    }
    if (row.gear.category === "shell") {
      return { mesh: meshes.apparelMesh, tint: [0.20, 0.62, 0.46], weave: 1, metal: 0.08, kind: "apparel" };
    }
    if (row.gear.category === "insulation") {
      return { mesh: meshes.apparelMesh, tint: [0.88, 0.46, 0.26], weave: 1, metal: 0.05, kind: "apparel" };
    }
    return { mesh: meshes.apparelMesh, tint: [0.55, 0.62, 0.60], weave: 1, metal: 0.1, kind: "generic" };
  }

  function createPack3DViewer(webCanvas, options) {
    const { gl, hudCtx, syncSize } = setupDualCanvas(webCanvas);
    if (!gl) return createFallbackNoopViewer();

    const prog = G.createProgram(gl, G.SHADERS.PRODUCT_VS, G.SHADERS.PRODUCT_FS);
    const attrNames = { pos: "aPos", norm: "aNorm", col: "aColor", uv: "aUV" };
    const meshes = buildBackpackStaticMeshes(gl);

    let currentRows = [];
    let analysis = null;
    let packedNodes = []; // [{ row, zoneId, basePos, explodeOffset, rot, scl, shape, screenPos }]
    let viewMode = "xray"; // "xray" | "exploded" | "solid"
    let activeZone = "all";
    let autoSpin = false;
    let explodeT = 0; // Smoothly animated 0..1
    let hoveredGearId = null;
    let mousePos = { x: -999, y: -999 };
    let rafId = null;

    const orbit = G.createOrbitCamera(
      webCanvas,
      { yaw: 0.62, pitch: 0.20, dist: 3.85, target: [0, -0.05, 0] },
      {
        minPitch: -0.42,
        maxPitch: 1.05,
        minDist: 2.3,
        maxDist: 5.8,
        onHover(mx, my) {
          mousePos = { x: mx, y: my };
          let found = null;
          let bestDist = 42;
          for (const node of packedNodes) {
            if (!node.screenPos || !node.screenPos.visible) continue;
            const d = Math.hypot(mx - node.screenPos.x, my - node.screenPos.y);
            if (d < bestDist) {
              bestDist = d;
              found = node;
            }
          }
          hoveredGearId = found ? found.row.gear.id : null;
          webCanvas.style.cursor = hoveredGearId ? "pointer" : "grab";
        },
        onClick() {
          if (hoveredGearId && options.onGearClick) {
            options.onGearClick(hoveredGearId);
          }
        }
      }
    );

    function rebuildPackingLayout(rows, unallocatedG = 0) {
      const zones = { bottom: [], core: [], outer: [], lid: [], external: [] };
      let packShell = null;
      const wornList = [];

      let unknown = 0;
      rows.forEach(r => {
        if (r.carryType === "worn") wornList.push(r);
        else if (r.subtotalWeightG == null) unknown++;
        else if (r.gear.category === "pack" && !packShell) packShell = r;
        else zones[assignPackingZone(r)].push(r);
      });

      const zoneCenters = {
        bottom: [0, -0.50, 0.05],
        core: [0, 0.08, -0.10],
        outer: [0, 0.04, 0.20],
        lid: [0, 0.72, 0.04],
        external: [0, -0.82, 0.12]
      };

      let totalW = 0, cogY = 0, cogZ = 0;
      const zoneWeights = {};

      Object.keys(zones).forEach((z) => {
        const w = zones[z].reduce((s, r) => s + r.subtotalWeightG, 0);
        zoneWeights[z] = w;
        totalW += w;
        cogY += zoneCenters[z][1] * w;
        cogZ += zoneCenters[z][2] * w;
      });
      if (packShell) {
        const pw = packShell.subtotalWeightG;
        totalW += pw;
        cogY += -0.02 * pw;
        cogZ += -0.10 * pw;
      }

      const finalCogY = totalW > 0 ? cogY / totalW : 0;
      const finalCogZ = totalW > 0 ? cogZ / totalW : 0;

      let balanceStatus = "ideal";
      let balanceMsg = "重心紧贴肩胛下缘与脊柱，长距离爬升省力且稳当。";
      if (totalW === 0) {
        balanceStatus = "empty";
        balanceMsg = "添加装备后，将自动按户外打包原则装入 3D 背包并实时模拟重心。";
      } else if (finalCogZ > 0.08) {
        balanceStatus = "warn";
        balanceMsg = "重心偏外（远离背部），爬坡易向后拉扯肩膀，建议把重物移到贴背中仓。";
      } else if (finalCogY < -0.24) {
        balanceStatus = "warn";
        balanceMsg = "重心偏低（压在臀部下方），下坡易晃动，建议将水粮或帐篷放中上部。";
      } else if (finalCogY > 0.34) {
        balanceStatus = "warn";
        balanceMsg = "重心偏高（顶包过重），走窄山脊易失衡，建议精简顶包重量。";
      }

      if (unknown || unallocatedG) {
        balanceStatus = "incomplete";
        balanceMsg = `已知重量不含 ${unknown} 件重量未知的装备，另有 ${unallocatedG} g 未分配。暂不判断重心。`;
      }
      analysis = {
        packShell,
        zones,
        zoneWeights,
        wornList,
        totalPackedG: totalW,
        cog: [0, finalCogY, finalCogZ],
        balanceStatus,
        balanceMsg
      };

      // Build concrete positioned 3D gear instances
      packedNodes = [];

      // Bottom zone (sleeping bag + down)
      zones.bottom.forEach((r, idx) => {
        const shape = pickShapeForRow(r, "bottom", meshes);
        const yOff = zones.bottom.length === 1 ? -0.49 : -0.55 + idx * 0.16;
        const scl = shape.kind === "sleepingBag" ? [1.0, 1.0, 1.0] : [0.92, 0.85, 0.92];
        packedNodes.push({
          row: r,
          zoneId: "bottom",
          basePos: [0, yOff, 0.05],
          explodeOffset: [0, -0.42 - idx * 0.12, 0.18],
          rot: [0, 0, 0],
          scl,
          shape
        });
      });

      // Core back zone (heavy tent / water / consumables tight against spine)
      zones.core.forEach((r, idx) => {
        const shape = pickShapeForRow(r, "core", meshes);
        const count = zones.core.length;
        const xSpread = count === 1 ? 0 : G.lerp(-0.17, 0.17, idx / Math.max(1, count - 1));
        const yPos = shape.kind === "tent" ? 0.12 : 0.06 + (idx % 2) * 0.16;
        packedNodes.push({
          row: r,
          zoneId: "core",
          basePos: [xSpread, yPos, -0.10],
          explodeOffset: [xSpread * 1.4 - 0.12, 0.06, -0.34],
          rot: [0, 0, 0],
          scl: [1, 1, 1],
          shape
        });
      });

      // Outer mid zone (shell / fleece stacked in front of core)
      zones.outer.forEach((r, idx) => {
        const shape = pickShapeForRow(r, "outer", meshes);
        const yPos = -0.06 + idx * 0.25;
        packedNodes.push({
          row: r,
          zoneId: "outer",
          basePos: [0, yPos, 0.21],
          explodeOffset: [0, idx * 0.06, 0.62],
          rot: [0, 0, 0],
          scl: [1.02, 0.96, 0.92],
          shape
        });
      });

      // Top Lid zone (headlamp / small essentials)
      zones.lid.forEach((r, idx) => {
        const shape = pickShapeForRow(r, "lid", meshes);
        const xOff = zones.lid.length === 1 ? 0 : G.lerp(-0.15, 0.15, idx / Math.max(1, zones.lid.length - 1));
        packedNodes.push({
          row: r,
          zoneId: "lid",
          basePos: [xOff, 0.72, 0.05],
          explodeOffset: [xOff * 1.4, 0.56, 0.12],
          rot: [0, 0, 0],
          scl: [1, 1, 1],
          shape
        });
      });

      // External attachments (Z-Lite foam pad underneath, Trekking poles strapped to right side)
      zones.external.forEach((r) => {
        const shape = pickShapeForRow(r, "external", meshes);
        if (shape.kind === "poles") {
          packedNodes.push({
            row: r,
            zoneId: "external",
            basePos: [0.51, -0.02, 0.03],
            explodeOffset: [0.46, 0.04, 0.08],
            rot: [0, 0, -0.04],
            scl: [1, 1, 1],
            shape
          });
        } else {
          packedNodes.push({
            row: r,
            zoneId: "external",
            basePos: [0, -0.84, 0.12],
            explodeOffset: [0, -0.44, 0.22],
            rot: [0, 0, 0],
            scl: [1, 1, 1],
            shape
          });
        }
      });

      options.onAnalysisUpdate?.(analysis);
    }

    function drawMesh(mesh, modelMat, opts) {
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uModel"), false, modelMat);
      gl.uniform3fv(gl.getUniformLocation(prog, "uTint"), opts.tint || [1, 1, 1]);
      gl.uniform1f(gl.getUniformLocation(prog, "uAlpha"), opts.alpha ?? 1.0);
      gl.uniform1f(gl.getUniformLocation(prog, "uFresnelShell"), opts.fresnel ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(prog, "uWeave"), opts.weave ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(prog, "uHighlight"), opts.highlight ?? 0.0);
      gl.uniform1f(gl.getUniformLocation(prog, "uMetallic"), opts.metal ?? 0.0);
      G.bindMeshAndDraw(gl, prog, mesh, attrNames);
    }

    function drawFrame() {
      rafId = requestAnimationFrame(drawFrame);
      if (webCanvas.offsetParent === null) return;

      const { w, h } = syncSize();
      orbit.update(autoSpin ? 0.006 : 0);

      // Smoothly animate explode transition
      const targetExplode = viewMode === "exploded" ? 1.0 : 0.0;
      explodeT = G.lerp(explodeT, targetExplode, 0.14);

      const { vp, eye } = orbit.getViewProj(w / h);

      // --- 1. GPU WebGL Pass ---
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clearColor(0.085, 0.125, 0.11, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(prog);
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uViewProj"), false, vp);
      gl.uniform3fv(gl.getUniformLocation(prog, "uCamPos"), eye);

      // A) Opaque Studio Base & Anatomical Harness (backpanel, straps, hipbelt)
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      drawMesh(meshes.floorMesh, G.Mat4.identity(), { tint: [1, 1, 1], alpha: 1 });
      drawMesh(
        meshes.harnessMesh,
        G.Mat4.translate(0, 0, -0.22 * explodeT),
        { tint: [1, 1, 1], alpha: 1, weave: 1 }
      );

      // B) Opaque / Highlighted Sculpted Gear Models
      const opaqueItems = [];
      const dimmedItems = [];

      packedNodes.forEach((node) => {
        const pos = [
          node.basePos[0] + node.explodeOffset[0] * explodeT,
          node.basePos[1] + node.explodeOffset[1] * explodeT,
          node.basePos[2] + node.explodeOffset[2] * explodeT
        ];
        node.worldPos = pos;
        node.screenPos = G.Mat4.projectPoint(vp, pos, w, h);

        const isZoneMatch = activeZone === "all" || activeZone === node.zoneId;
        const isHover = hoveredGearId === node.row.gear.id;
        const mat = G.Mat4.compose(pos, node.rot, node.scl);
        const item = { node, mat, isZoneMatch, isHover };
        if (isZoneMatch || isHover) opaqueItems.push(item);
        else dimmedItems.push(item);
      });

      opaqueItems.forEach(({ node, mat, isHover }) => {
        drawMesh(node.shape.mesh, mat, {
          tint: node.shape.tint,
          alpha: 1.0,
          weave: node.shape.weave,
          metal: node.shape.metal,
          highlight: isHover ? 1.0 : activeZone === node.zoneId ? 0.35 : 0.0
        });
      });

      // C) Translucent Pass (dimmed non-selected zones + Fresnel CAD backpack shell + Lid)
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);

      dimmedItems.forEach(({ node, mat }) => {
        drawMesh(node.shape.mesh, mat, {
          tint: node.shape.tint,
          alpha: 0.16,
          weave: 0,
          metal: 0
        });
      });

      const shellAlpha = viewMode === "solid" ? 0.88 : viewMode === "exploded" ? 0.18 : 0.30;
      const isFresnel = viewMode !== "solid";

      if (viewMode === "solid") gl.depthMask(true);
      drawMesh(meshes.bodyShellMesh, G.Mat4.identity(), {
        tint: [1, 1, 1],
        alpha: shellAlpha,
        fresnel: isFresnel,
        weave: 1
      });
      drawMesh(meshes.lidMesh, G.Mat4.translate(0, 0.72 + 0.45 * explodeT, 0), {
        tint: [1, 1, 1],
        alpha: Math.min(0.92, shellAlpha + 0.12),
        fresnel: isFresnel,
        weave: 1
      });
      gl.depthMask(true);

      // --- 2. Crisp 2D HUD Overlay Pass (CoG Plumb Line, Spine Marker, Hover Tooltip) ---
      hudCtx.clearRect(0, 0, w, h);

      // Spine direction label on floor
      const spineP = G.Mat4.projectPoint(vp, [0, -1.04, -0.88], w, h);
      if (spineP.visible) {
        hudCtx.fillStyle = "rgba(170, 224, 198, 0.82)";
        hudCtx.font = '600 11px -apple-system, "PingFang SC", sans-serif';
        const txt = "▲ 贴背侧（人体脊柱方向）";
        hudCtx.fillText(txt, spineP.x - hudCtx.measureText(txt).width / 2, spineP.y);
      }

      // Live 3D Center-of-Gravity marker & plumb line
      if (analysis && analysis.totalPackedG > 0) {
        const [gx, gy, gz] = analysis.cog;
        const cogP = G.Mat4.projectPoint(vp, [gx, gy, gz], w, h);
        const floorP = G.Mat4.projectPoint(vp, [gx, -1.06, gz], w, h);
        const okCol = analysis.balanceStatus === "ideal" ? "#6ef2a8" : "#ffb84d";

        if (cogP.visible && floorP.visible) {
          hudCtx.save();
          hudCtx.setLineDash([5, 4]);
          hudCtx.beginPath();
          hudCtx.moveTo(cogP.x, cogP.y);
          hudCtx.lineTo(floorP.x, floorP.y);
          hudCtx.strokeStyle = okCol;
          hudCtx.lineWidth = 2;
          hudCtx.stroke();
          hudCtx.restore();

          hudCtx.beginPath();
          hudCtx.ellipse(floorP.x, floorP.y, 14, 5.5, 0, 0, Math.PI * 2);
          hudCtx.strokeStyle = okCol;
          hudCtx.lineWidth = 1.6;
          hudCtx.stroke();

          hudCtx.beginPath();
          hudCtx.arc(cogP.x, cogP.y, 14, 0, Math.PI * 2);
          hudCtx.fillStyle = analysis.balanceStatus === "ideal" ? "rgba(110,242,168,0.24)" : "rgba(255,184,77,0.28)";
          hudCtx.fill();

          hudCtx.beginPath();
          hudCtx.arc(cogP.x, cogP.y, 6.2, 0, Math.PI * 2);
          hudCtx.fillStyle = okCol;
          hudCtx.fill();
          hudCtx.strokeStyle = "#121b17";
          hudCtx.lineWidth = 2;
          hudCtx.stroke();

          const tag = `重心 CoG · ${(analysis.totalPackedG / 1000).toFixed(2)}kg`;
          hudCtx.font = '700 11.5px -apple-system, "PingFang SC", sans-serif';
          const tw = hudCtx.measureText(tag).width;
          hudCtx.fillStyle = "rgba(14, 22, 19, 0.88)";
          hudCtx.beginPath();
          hudCtx.roundRect(cogP.x + 12, cogP.y - 12, tw + 14, 22, 6);
          hudCtx.fill();
          hudCtx.strokeStyle = okCol;
          hudCtx.lineWidth = 1.1;
          hudCtx.stroke();
          hudCtx.fillStyle = "#ffffff";
          hudCtx.fillText(tag, cogP.x + 19, cogP.y + 3);
        }
      }

      // Hover Tooltip for picked 3D gear item
      if (hoveredGearId) {
        const node = packedNodes.find((n) => n.row.gear.id === hoveredGearId);
        if (node && node.screenPos?.visible) {
          const g = node.row.gear;
          const zoneName = ZONE_META[node.zoneId]?.short || "";
          const line1 = `${g.name}`;
          const line2 = `${g.brand} · ${zoneName} · ${node.row.subtotalWeightG}g`;
          hudCtx.font = '700 12.5px -apple-system, "PingFang SC", sans-serif';
          const w1 = hudCtx.measureText(line1).width;
          hudCtx.font = '500 11px -apple-system, "PingFang SC", sans-serif';
          const w2 = hudCtx.measureText(line2).width;
          const bw = Math.max(w1, w2) + 22;
          const bh = 46;
          const bx = G.clamp(mousePos.x + 14, 12, w - bw - 12);
          const by = G.clamp(mousePos.y - bh - 10, 12, h - bh - 12);

          hudCtx.fillStyle = "rgba(18, 28, 24, 0.94)";
          hudCtx.beginPath();
          hudCtx.roundRect(bx, by, bw, bh, 9);
          hudCtx.fill();
          hudCtx.strokeStyle = "#e8704c";
          hudCtx.lineWidth = 1.3;
          hudCtx.stroke();

          hudCtx.fillStyle = "#ffffff";
          hudCtx.font = '700 12.5px -apple-system, "PingFang SC", sans-serif';
          hudCtx.fillText(line1, bx + 11, by + 19);
          hudCtx.fillStyle = "#bfd0c7";
          hudCtx.font = '500 11px -apple-system, "PingFang SC", sans-serif';
          hudCtx.fillText(line2, bx + 11, by + 36);
        }
      }

      hudCtx.fillStyle = "rgba(255,255,255,0.72)";
      hudCtx.font = '500 11.5px -apple-system, "PingFang SC", sans-serif';
      hudCtx.fillText("WebGL 实体建模 · 悬停任意装备查看详情 · 拖拽旋转 / 切换「爆炸拆解」流畅展开各仓", 14, h - 14);
    }

    rafId = requestAnimationFrame(drawFrame);

    return {
      setPackRows(rows, unallocatedG) {
        currentRows = rows || [];
        rebuildPackingLayout(currentRows, unallocatedG);
      },
      setViewMode(mode) {
        viewMode = mode;
      },
      setActiveZone(zoneId) {
        activeZone = zoneId;
      },
      resetCamera() {
        orbit.setPreset(0.62, 0.20, 3.85);
      },
      toggleSpin() {
        autoSpin = !autoSpin;
        return autoSpin;
      },
      resize() {
        syncSize();
      }
    };
  }

  // =========================================================================
  // SCENE 3: 3D HARDSHELL 3-LAYER WATERPROOF / BREATHABLE MEMBRANE CUTAWAY
  // =========================================================================

  function createMembrane3DViewer(webCanvas, gear) {
    const { gl, hudCtx, syncSize } = setupDualCanvas(webCanvas);
    if (!gl) return createFallbackNoopViewer();

    const prog = G.createProgram(gl, G.SHADERS.PRODUCT_VS, G.SHADERS.PRODUCT_FS);
    const attrNames = { pos: "aPos", norm: "aNorm", col: "aColor", uv: "aUV" };

    const is25L = /2\.5L/i.test(gear.membrane || "");
    const denierMatch = (gear.membrane || "").match(/(\d+)D/i);
    const denier = denierMatch ? Number(denierMatch[1]) : 40;
    const faceThick = G.clamp(0.045 + (denier / 75) * 0.05, 0.045, 0.095);

    // 3 sculpted gently-curved technical fabric swatches
    const makeSwatch = (ry, color, waveAmp = 0.04) =>
      G.createMesh(
        gl,
        G.buildSuperEllipsoid(0.92, ry, 0.72, 0.35, 0.35, 28, 16, color, (x, y, z) => {
          const wave = Math.sin(x * 2.1) * Math.cos(z * 1.8) * waveAmp;
          return [x, y + wave, z];
        })
      );

    const faceMesh = makeSwatch(faceThick, [0.16, 0.42, 0.32], 0.045);
    const membraneMesh = makeSwatch(0.032, [0.68, 0.90, 0.96], 0.045);
    const linerMesh = makeSwatch(is25L ? 0.022 : 0.042, [0.34, 0.40, 0.42], 0.045);
    const dropMesh = G.createMesh(gl, G.buildSuperEllipsoid(0.042, 0.048, 0.042, 0.95, 0.95, 12, 10, [0.30, 0.76, 1.0]));
    const vaporMesh = G.createMesh(gl, G.buildSuperEllipsoid(0.024, 0.024, 0.024, 1.0, 1.0, 10, 8, [1.0, 0.68, 0.42]));

    // Raindrops (bounce off top DWR layer) & Sweat vapor particles (pass through membrane)
    const raindrops = Array.from({ length: 14 }, (_, i) => ({
      x: ((i * 37) % 100 - 50) / 72,
      z: ((i * 53) % 100 - 50) / 88,
      phase: (i / 14) * Math.PI * 2
    }));

    const vapors = Array.from({ length: 18 }, (_, i) => ({
      x: ((i * 41) % 100 - 50) / 74,
      z: ((i * 67) % 100 - 50) / 92,
      phase: i / 18
    }));

    let exploded = true;
    let explodeT = 1.0;
    let disposed = false;
    let rafId = null;
    const startTime = performance.now();

    const orbit = G.createOrbitCamera(
      webCanvas,
      { yaw: -0.58, pitch: 0.42, dist: 3.15, target: [0, 0.02, 0] },
      { minPitch: 0.08, maxPitch: 1.15, minDist: 2.0, maxDist: 4.5 }
    );

    function drawMesh(mesh, modelMat, opts) {
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uModel"), false, modelMat);
      gl.uniform3fv(gl.getUniformLocation(prog, "uTint"), opts.tint || [1, 1, 1]);
      gl.uniform1f(gl.getUniformLocation(prog, "uAlpha"), opts.alpha ?? 1.0);
      gl.uniform1f(gl.getUniformLocation(prog, "uFresnelShell"), opts.fresnel ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(prog, "uWeave"), opts.weave ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(prog, "uHighlight"), opts.highlight ?? 0.0);
      gl.uniform1f(gl.getUniformLocation(prog, "uMetallic"), opts.metal ?? 0.0);
      G.bindMeshAndDraw(gl, prog, mesh, attrNames);
    }

    function drawFrame(now) {
      if (disposed) return;
      rafId = requestAnimationFrame(drawFrame);
      const { w, h } = syncSize();
      const t = (now - startTime) * 0.001;

      orbit.update(0.003);
      explodeT = G.lerp(explodeT, exploded ? 1.0 : 0.0, 0.14);

      const { vp, eye } = orbit.getViewProj(w / h);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clearColor(0.09, 0.14, 0.125, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(prog);
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uViewProj"), false, vp);
      gl.uniform3fv(gl.getUniformLocation(prog, "uCamPos"), eye);

      const gap = 0.28 * explodeT + 0.08;
      const yTop = gap;
      const yMid = 0;
      const yBot = -gap;

      // 1. Opaque face fabric & inner liner + particles
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      drawMesh(faceMesh, G.Mat4.translate(0, yTop, 0), { weave: 1, alpha: 1 });
      drawMesh(linerMesh, G.Mat4.translate(0, yBot, 0), { weave: 1, alpha: 1 });

      // Animated rain droplets bouncing off DWR face fabric (blocked from entering!)
      raindrops.forEach((d) => {
        const cycle = ((t * 0.95 + d.phase) % 2.0); // 0..1 fall, 1..2 bounce away
        let py, px = d.x, pz = d.z, sc = 1;
        if (cycle < 1.0) {
          py = G.lerp(yTop + 0.85, yTop + faceThick + 0.04, cycle * cycle);
        } else {
          const b = cycle - 1.0;
          py = yTop + faceThick + 0.04 + Math.sin(b * Math.PI) * 0.16;
          px = d.x + Math.sign(d.x || 1) * b * 0.22;
          sc = 1.0 - b * 0.45;
        }
        drawMesh(dropMesh, G.Mat4.compose([px, py, pz], [0, 0, 0], [sc, sc, sc]), {
          alpha: 1,
          metal: 0.45
        });
      });

      // Animated warm sweat vapor rising from body and permeating through micro-porous membrane
      vapors.forEach((v) => {
        const cycle = (t * 0.42 + v.phase) % 1.0;
        const py = G.lerp(yBot - 0.55, yTop + 0.65, cycle);
        const px = v.x + Math.sin(t * 2.5 + v.phase * 12) * 0.04;
        const sc = 0.75 + 0.35 * Math.sin(cycle * Math.PI);
        drawMesh(vaporMesh, G.Mat4.compose([px, py, v.z], [0, 0, 0], [sc, sc, sc]), {
          alpha: 1,
          highlight: 0.5
        });
      });

      // 2. Translucent middle waterproof/breathable membrane
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      drawMesh(membraneMesh, G.Mat4.translate(0, yMid, 0), {
        alpha: 0.62,
        fresnel: true,
        metal: 0.2
      });
      gl.depthMask(true);

      // 3. Crisp 2D Layer Callouts
      hudCtx.clearRect(0, 0, w, h);
      const layers = [
        { y: yTop, label: `外层 ${denier}D 耐磨表布 + DWR 防泼水（弹开雨水）`, col: "#6ed6a3" },
        { y: yMid, label: `中层 ${gear.membrane || "微孔防水膜"}（防 ${gear.waterproof || "暴雨"} · 透汗汽）`, col: "#85dcf2" },
        { y: yBot, label: is25L ? "内层 2.5L 保护涂层（轻量省体积）" : "内层 3L 贴肤护膜内衬（排汗不粘身）", col: "#f2be85" }
      ];

      layers.forEach((L) => {
        const p = G.Mat4.projectPoint(vp, [0.98, L.y, 0], w, h);
        if (!p.visible) return;
        const anchor = G.Mat4.projectPoint(vp, [0.76, L.y, 0], w, h);
        hudCtx.beginPath();
        hudCtx.moveTo(anchor.x, anchor.y);
        hudCtx.lineTo(p.x, p.y);
        hudCtx.strokeStyle = L.col;
        hudCtx.lineWidth = 1.4;
        hudCtx.stroke();

        hudCtx.font = '600 11px -apple-system, "PingFang SC", sans-serif';
        const tw = hudCtx.measureText(L.label).width;
        const bx = G.clamp(p.x, 10, w - tw - 22);
        const by = G.clamp(p.y - 11, 10, h - 30);
        hudCtx.fillStyle = "rgba(16, 25, 22, 0.88)";
        hudCtx.beginPath();
        hudCtx.roundRect(bx, by, tw + 14, 21, 6);
        hudCtx.fill();
        hudCtx.strokeStyle = L.col;
        hudCtx.lineWidth = 1;
        hudCtx.stroke();
        hudCtx.fillStyle = "#ffffff";
        hudCtx.fillText(L.label, bx + 7, by + 14.5);
      });

      hudCtx.fillStyle = "rgba(255,255,255,0.72)";
      hudCtx.font = '500 11px -apple-system, "PingFang SC", sans-serif';
      hudCtx.fillText("蓝珠 = 雨水遇 DWR 滚落  ·  橙雾 = 汗汽透过微孔膜排出  ·  拖拽可 360° 旋转", 12, h - 10);
    }

    rafId = requestAnimationFrame(drawFrame);

    return {
      toggleExplode() {
        exploded = !exploded;
        return exploded;
      },
      dispose() {
        disposed = true;
        cancelAnimationFrame(rafId);
        faceMesh.dispose();
        membraneMesh.dispose();
        linerMesh.dispose();
        dropMesh.dispose();
        vaporMesh.dispose();
      }
    };
  }

  function createFallbackNoopViewer() {
    return {
      setTrail() {},
      setProgress() {},
      selectWaypoint() {},
      setLighting() {},
      setCameraPreset() {},
      setPackRows() {},
      setViewMode() {},
      setActiveZone() {},
      resetCamera() {},
      toggleSpin() { return false; },
      toggleExplode() { return false; },
      resize() {},
      dispose() {}
    };
  }

  window.TrailGear3D = {
    ZONE_META,
    createTrailTerrainViewer,
    createPack3DViewer,
    createMembrane3DViewer
  };
})();
