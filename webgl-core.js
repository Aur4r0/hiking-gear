/**
 * TrailGear Native WebGL Core (Zero-dependency, Offline GPU 3D Engine)
 *
 * Provides:
 * - Mat4 / Vec3 camera & projection math + 3D-to-2D screen projection
 * - Procedural sculpted 3D mesh generators (Superellipsoids, Tapered Cylinders,
 *   Tubular Paths for straps/trails, Accordion Foam Pads, High-res Smooth Terrain)
 * - Custom GLSL Shaders:
 *     1) Alpine Terrain Shader (smooth normals, slope-based cliff rock, snow ledges,
 *        elevation contours, water specular, golden-hour / morning / noon lighting, mist)
 *     2) Tactile Gear & Fresnel X-Ray Shader (Blinn-Phong + Hemisphere + Rim glow +
 *        procedural ripstop fabric weave + smooth translucent CAD cutaway)
 * - Damped inertia orbit camera with smooth preset interpolation
 */

(function () {
  "use strict";

  // ---------- Math Helpers ----------
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function normalize3(v) {
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }

  function cross3(a, b) {
    return [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
  }

  function sub3(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  }

  function add3(a, b) {
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  }

  function scale3(a, s) {
    return [a[0] * s, a[1] * s, a[2] * s];
  }

  function dot3(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  // Column-major 4x4 matrices (WebGL native)
  const Mat4 = {
    identity() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    multiply(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
          o[c * 4 + r] =
            a[0 * 4 + r] * b[c * 4 + 0] +
            a[1 * 4 + r] * b[c * 4 + 1] +
            a[2 * 4 + r] * b[c * 4 + 2] +
            a[3 * 4 + r] * b[c * 4 + 3];
        }
      }
      return o;
    },
    perspective(fovRad, aspect, near, far) {
      const f = 1.0 / Math.tan(fovRad / 2);
      const nf = 1 / (near - far);
      const o = new Float32Array(16);
      o[0] = f / aspect;
      o[5] = f;
      o[10] = (far + near) * nf;
      o[11] = -1;
      o[14] = 2 * far * near * nf;
      return o;
    },
    lookAt(eye, target, up) {
      const zAxis = normalize3(sub3(eye, target));
      const xAxis = normalize3(cross3(up, zAxis));
      const yAxis = cross3(zAxis, xAxis);
      const o = new Float32Array(16);
      o[0] = xAxis[0]; o[4] = xAxis[1]; o[8] = xAxis[2];  o[12] = -dot3(xAxis, eye);
      o[1] = yAxis[0]; o[5] = yAxis[1]; o[9] = yAxis[2];  o[13] = -dot3(yAxis, eye);
      o[2] = zAxis[0]; o[6] = zAxis[1]; o[10] = zAxis[2]; o[14] = -dot3(zAxis, eye);
      o[3] = 0;        o[7] = 0;        o[11] = 0;        o[15] = 1;
      return o;
    },
    translate(tx, ty, tz) {
      const m = Mat4.identity();
      m[12] = tx; m[13] = ty; m[14] = tz;
      return m;
    },
    scale(sx, sy, sz) {
      const m = Mat4.identity();
      m[0] = sx; m[5] = sy; m[10] = sz;
      return m;
    },
    rotateX(rad) {
      const m = Mat4.identity();
      const c = Math.cos(rad), s = Math.sin(rad);
      m[5] = c; m[6] = s; m[9] = -s; m[10] = c;
      return m;
    },
    rotateY(rad) {
      const m = Mat4.identity();
      const c = Math.cos(rad), s = Math.sin(rad);
      m[0] = c; m[2] = -s; m[8] = s; m[10] = c;
      return m;
    },
    rotateZ(rad) {
      const m = Mat4.identity();
      const c = Math.cos(rad), s = Math.sin(rad);
      m[0] = c; m[1] = s; m[4] = -s; m[5] = c;
      return m;
    },
    compose(pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
      let m = Mat4.translate(pos[0], pos[1], pos[2]);
      if (rot[1]) m = Mat4.multiply(m, Mat4.rotateY(rot[1]));
      if (rot[0]) m = Mat4.multiply(m, Mat4.rotateX(rot[0]));
      if (rot[2]) m = Mat4.multiply(m, Mat4.rotateZ(rot[2]));
      if (scl[0] !== 1 || scl[1] !== 1 || scl[2] !== 1) {
        m = Mat4.multiply(m, Mat4.scale(scl[0], scl[1], scl[2]));
      }
      return m;
    },
    projectPoint(vpMat, p, width, height) {
      const x = p[0], y = p[1], z = p[2];
      const cx = vpMat[0] * x + vpMat[4] * y + vpMat[8] * z + vpMat[12];
      const cy = vpMat[1] * x + vpMat[5] * y + vpMat[9] * z + vpMat[13];
      const cz = vpMat[2] * x + vpMat[6] * y + vpMat[10] * z + vpMat[14];
      const cw = vpMat[3] * x + vpMat[7] * y + vpMat[11] * z + vpMat[15];
      if (cw <= 0.001) return { x: -9999, y: -9999, depth: 999, visible: false };
      const ndcX = cx / cw;
      const ndcY = cy / cw;
      const ndcZ = cz / cw;
      return {
        x: (ndcX * 0.5 + 0.5) * width,
        y: (1 - (ndcY * 0.5 + 0.5)) * height,
        depth: ndcZ,
        visible: ndcZ >= -1 && ndcZ <= 1.2
      };
    }
  };

  // ---------- Shader Compilation ----------
  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`WebGL shader error: ${log}`);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(`WebGL link error: ${log}`);
    }
    return prog;
  }

  // ---------- Shader Sources ----------
  const TERRAIN_VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec3 aColor;
    attribute vec2 aExtra; // x: normalized elevation (0..1), y: surface tag (0=terrain, 1=plinth, 2=water, 3=trail)

    uniform mat4 uViewProj;
    uniform mat4 uModel;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying vec2 vExtra;

    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize((uModel * vec4(aNorm, 0.0)).xyz);
      vColor = aColor;
      vExtra = aExtra;
      gl_Position = uViewProj * wp;
    }
  `;

  const TERRAIN_FS = `
    precision highp float;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying vec2 vExtra;

    uniform vec3 uCamPos;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uSkyColor;
    uniform vec3 uGroundColor;
    uniform vec3 uFogColor;
    uniform float uTime;
    uniform float uBiomeType; // 0=meadow, 1=gorge, 2=snow

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise2(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(uCamPos - vWorldPos);
      vec3 L = normalize(uSunDir);
      vec3 H = normalize(L + V);

      float tag = vExtra.y;
      float elev = vExtra.x;

      // Trail ribbon (emissive glowing orange-gold path)
      if (tag > 2.5) {
        float pulse = 0.88 + 0.12 * sin(uTime * 3.0 - vWorldPos.x * 4.0);
        vec3 col = vColor * pulse;
        gl_FragColor = vec4(col, 1.0);
        return;
      }

      vec3 albedo = vColor;
      float specPower = 18.0;
      float specStrength = 0.08;

      if (tag < 0.5) {
        // Fine rock/meadow micro-detail noise
        float n1 = noise2(vWorldPos.xz * 7.5);
        float n2 = noise2(vWorldPos.xz * 22.0);
        float micro = (n1 * 0.65 + n2 * 0.35) - 0.5;

        // Steepness-driven exposed granite cliff rock
        float slope = 1.0 - clamp(N.y, 0.0, 1.0);
        float rockMask = smoothstep(0.18, 0.42, slope + micro * 0.1);
        vec3 rockCol = mix(vec3(0.32, 0.31, 0.30), vec3(0.49, 0.46, 0.43), n1);
        albedo = mix(albedo, rockCol, rockMask * 0.78);

        // Snow accumulation on high gentle shelves (stronger in snow/gorge biomes)
        float snowThreshold = (uBiomeType > 1.5) ? 0.56 : ((uBiomeType > 0.5) ? 0.80 : 0.96);
        float snowMask = smoothstep(snowThreshold, snowThreshold + 0.16, elev + micro * 0.08) *
                         smoothstep(0.46, 0.14, slope);
        vec3 snowCol = vec3(0.95, 0.97, 0.99);
        albedo = mix(albedo, snowCol, snowMask);
        specStrength = mix(0.06, 0.35, snowMask);
        specPower = mix(14.0, 48.0, snowMask);

        // Subtle organic surface grain
        albedo *= (1.0 + micro * 0.11);

        // Clean topographic contour lines (minor & major elevation rings)
        float cMinor = abs(fract(elev * 16.0) - 0.5);
        float cMajor = abs(fract(elev * 4.0) - 0.5);
        float minorLine = 1.0 - smoothstep(0.0, 0.045, cMinor);
        float majorLine = 1.0 - smoothstep(0.0, 0.032, cMajor);
        albedo = mix(albedo, albedo * 0.72 + vec3(0.14), minorLine * 0.22);
        albedo = mix(albedo, vec3(0.96, 0.94, 0.88), majorLine * 0.34);
      } else if (tag < 1.5) {
        // Sculpted geological plinth with sedimentary strata lines
        float strata = sin(vWorldPos.y * 42.0 + noise2(vWorldPos.xz * 4.0) * 3.0) * 0.5 + 0.5;
        albedo = mix(vec3(0.22, 0.20, 0.18), vec3(0.36, 0.32, 0.28), strata);
        specStrength = 0.04;
      } else {
        // Gorge river water with animated shimmering ripples
        float wave = sin(vWorldPos.x * 18.0 + uTime * 2.4) * cos(vWorldPos.z * 16.0 - uTime * 1.8);
        N = normalize(N + vec3(wave * 0.08, 0.0, wave * 0.06));
        albedo = mix(vec3(0.10, 0.44, 0.56), vec3(0.18, 0.62, 0.72), wave * 0.5 + 0.5);
        specStrength = 0.75;
        specPower = 64.0;
      }

      // Lighting: Direct sun + Hemisphere sky/valley bounce + Valley AO + Rim
      float ndl = max(dot(N, L), 0.0);
      float wrapDiff = max((dot(N, L) + 0.25) / 1.25, 0.0);
      float hemi = N.y * 0.5 + 0.5;
      vec3 ambient = mix(uGroundColor, uSkyColor, hemi) * (0.48 + 0.26 * elev);
      float spec = pow(max(dot(N, H), 0.0), specPower) * specStrength * ndl;
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.2) * 0.14 * max(N.y, 0.0);

      vec3 color = albedo * (ambient + uSunColor * wrapDiff * 0.88) + uSunColor * spec + uSkyColor * rim;

      // Soft alpine atmospheric haze
      float dist = length(uCamPos - vWorldPos);
      float fog = clamp((dist - 4.8) / 7.5, 0.0, 0.55);
      color = mix(color, uFogColor, fog);

      // Gentle filmic tone curve
      color = color / (color + vec3(0.85)) * 1.38;
      gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
    }
  `;

  const PRODUCT_VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec3 aColor;
    attribute vec2 aUV;

    uniform mat4 uViewProj;
    uniform mat4 uModel;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying vec2 vUV;

    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNormal = normalize((uModel * vec4(aNorm, 0.0)).xyz);
      vColor = aColor;
      vUV = aUV;
      gl_Position = uViewProj * wp;
    }
  `;

  const PRODUCT_FS = `
    precision highp float;

    varying vec3 vWorldPos;
    varying vec3 vNormal;
    varying vec3 vColor;
    varying vec2 vUV;

    uniform vec3 uCamPos;
    uniform vec3 uTint;
    uniform float uAlpha;
    uniform float uFresnelShell; // >0.5 enables CAD translucent Fresnel shell look
    uniform float uWeave;        // >0.5 adds subtle ripstop nylon grid texture
    uniform float uHighlight;    // 0..1 emissive hover/selected boost
    uniform float uMetallic;     // 0..1 specular metalness (poles/buckles)

    void main() {
      vec3 N = normalize(vNormal);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(uCamPos - vWorldPos);

      vec3 keyDir = normalize(vec3(0.62, 0.82, 0.56));
      vec3 fillDir = normalize(vec3(-0.75, 0.25, -0.45));
      vec3 rimDir = normalize(vec3(-0.2, 0.65, -0.85));

      vec3 baseCol = vColor * uTint;

      // Subtle procedural ripstop nylon micro-weave for outdoor fabrics
      if (uWeave > 0.5) {
        float gx = abs(fract(vUV.x * 28.0) - 0.5);
        float gy = abs(fract(vUV.y * 28.0) - 0.5);
        float grid = (1.0 - smoothstep(0.0, 0.08, gx)) + (1.0 - smoothstep(0.0, 0.08, gy));
        baseCol *= (0.94 + clamp(grid, 0.0, 1.0) * 0.09);
      }

      float keyDiff = max(dot(N, keyDir), 0.0);
      float fillDiff = max(dot(N, fillDir), 0.0);
      float hemi = N.y * 0.5 + 0.5;
      vec3 ambient = mix(vec3(0.16, 0.20, 0.19), vec3(0.40, 0.48, 0.45), hemi);

      vec3 Hkey = normalize(keyDir + V);
      float specPow = mix(22.0, 72.0, uMetallic);
      float specAmt = mix(0.22, 0.82, uMetallic);
      float spec = pow(max(dot(N, Hkey), 0.0), specPow) * specAmt * keyDiff;

      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);
      float backRim = pow(1.0 - max(dot(N, V), 0.0), 2.2) * max(dot(N, rimDir) * 0.5 + 0.5, 0.0);

      vec3 lit = baseCol * (ambient + vec3(0.95, 0.93, 0.88) * keyDiff * 0.78 + vec3(0.45, 0.62, 0.66) * fillDiff * 0.34);
      lit += mix(vec3(1.0), baseCol, uMetallic * 0.6) * spec;
      lit += vec3(0.58, 0.84, 0.74) * backRim * 0.24;

      // Hover / active highlight glow
      lit += vec3(0.98, 0.52, 0.28) * (uHighlight * (0.22 + fresnel * 0.55));

      float finalAlpha = uAlpha;
      if (uFresnelShell > 0.5) {
        // Crystal-clear center, glowing technical silhouette edge
        finalAlpha = clamp(uAlpha * 0.42 + fresnel * (uAlpha * 1.45 + 0.28), 0.06, 0.92);
        lit += vec3(0.55, 0.88, 0.75) * fresnel * 0.42;
      }

      gl_FragColor = vec4(clamp(lit, 0.0, 1.0), finalAlpha);
    }
  `;

  // ---------- GPU Mesh Upload ----------
  function createMesh(gl, data) {
    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.positions), gl.STATIC_DRAW);

    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.normals), gl.STATIC_DRAW);

    const colBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.colors), gl.STATIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.uvs), gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    // Support Uint32 if available, otherwise keep vertex count < 65535 (96x96 = 9409 verts -> safe in Uint16!)
    const indices = new Uint16Array(data.indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    return {
      posBuf,
      normBuf,
      colBuf,
      uvBuf,
      idxBuf,
      count: indices.length,
      dispose() {
        gl.deleteBuffer(posBuf);
        gl.deleteBuffer(normBuf);
        gl.deleteBuffer(colBuf);
        gl.deleteBuffer(uvBuf);
        gl.deleteBuffer(idxBuf);
      }
    };
  }

  function bindMeshAndDraw(gl, prog, mesh, attrNames) {
    const bindAttr = (buf, name, size) => {
      const loc = gl.getAttribLocation(prog, name);
      if (loc < 0) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    bindAttr(mesh.posBuf, attrNames.pos, 3);
    bindAttr(mesh.normBuf, attrNames.norm, 3);
    bindAttr(mesh.colBuf, attrNames.col, 3);
    bindAttr(mesh.uvBuf, attrNames.uv, 2);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idxBuf);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  // ---------- Procedural Sculpted Geometry Builders ----------
  function mergeGeometries(list) {
    const positions = [];
    const normals = [];
    const colors = [];
    const uvs = [];
    const indices = [];
    let offset = 0;
    for (const g of list) {
      for (let i = 0; i < g.positions.length; i++) positions.push(g.positions[i]);
      for (let i = 0; i < g.normals.length; i++) normals.push(g.normals[i]);
      for (let i = 0; i < g.colors.length; i++) colors.push(g.colors[i]);
      for (let i = 0; i < g.uvs.length; i++) uvs.push(g.uvs[i]);
      for (let i = 0; i < g.indices.length; i++) indices.push(g.indices[i] + offset);
      offset += g.positions.length / 3;
    }
    return { positions, normals, colors, uvs, indices };
  }

  function transformGeometry(g, mat) {
    const positions = new Array(g.positions.length);
    const normals = new Array(g.normals.length);
    for (let i = 0; i < g.positions.length; i += 3) {
      const x = g.positions[i], y = g.positions[i + 1], z = g.positions[i + 2];
      positions[i] = mat[0] * x + mat[4] * y + mat[8] * z + mat[12];
      positions[i + 1] = mat[1] * x + mat[5] * y + mat[9] * z + mat[13];
      positions[i + 2] = mat[2] * x + mat[6] * y + mat[10] * z + mat[14];

      const nx = g.normals[i], ny = g.normals[i + 1], nz = g.normals[i + 2];
      const tnx = mat[0] * nx + mat[4] * ny + mat[8] * nz;
      const tny = mat[1] * nx + mat[5] * ny + mat[9] * nz;
      const tnz = mat[2] * nx + mat[6] * ny + mat[10] * nz;
      const l = Math.hypot(tnx, tny, tnz) || 1;
      normals[i] = tnx / l;
      normals[i + 1] = tny / l;
      normals[i + 2] = tnz / l;
    }
    return {
      positions,
      normals,
      colors: g.colors.slice(),
      uvs: g.uvs.slice(),
      indices: g.indices.slice()
    };
  }

  function spow(v, e) {
    return Math.sign(v) * Math.pow(Math.abs(v), e);
  }

  // Organic rounded pillow / cushion / ergonomic shell / sleeping bag / soft folded jacket
  function buildSuperEllipsoid(rx, ry, rz, e1, e2, segU, segV, color = [1, 1, 1], deformFn = null) {
    const positions = [];
    const normals = [];
    const colors = [];
    const uvs = [];
    const indices = [];

    for (let iv = 0; iv <= segV; iv++) {
      const vFrac = iv / segV;
      const phi = (vFrac - 0.5) * Math.PI; // -pi/2 .. pi/2
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      for (let iu = 0; iu <= segU; iu++) {
        const uFrac = iu / segU;
        const theta = uFrac * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        let x = rx * spow(cosP, e1) * spow(cosT, e2);
        let y = ry * spow(sinP, e1);
        let z = rz * spow(cosP, e1) * spow(sinT, e2);

        if (deformFn) {
          const d = deformFn(x, y, z, uFrac, vFrac);
          x = d[0]; y = d[1]; z = d[2];
        }

        positions.push(x, y, z);
        normals.push(0, 1, 0);
        colors.push(color[0], color[1], color[2]);
        uvs.push(uFrac, vFrac);
      }
    }

    const row = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * row + iu;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    computeSmoothNormals(positions, indices, normals);
    return { positions, normals, colors, uvs, indices };
  }

  // Tapered / corrugated cylinder (sleeping bag roll, tent bundle, Z-Lite pad, trekking poles, water bottle)
  function buildCylinder(rTop, rBot, height, segR, segH, color = [1, 1, 1], rippleFn = null) {
    const positions = [];
    const normals = [];
    const colors = [];
    const uvs = [];
    const indices = [];

    const halfH = height / 2;
    for (let ih = 0; ih <= segH; ih++) {
      const vf = ih / segH;
      const y = lerp(-halfH, halfH, vf);
      const baseR = lerp(rBot, rTop, vf);
      for (let ir = 0; ir <= segR; ir++) {
        const uf = ir / segR;
        const ang = uf * Math.PI * 2;
        const r = rippleFn ? baseR * rippleFn(uf, vf) : baseR;
        const x = Math.cos(ang) * r;
        const z = Math.sin(ang) * r;
        positions.push(x, y, z);
        normals.push(Math.cos(ang), 0, Math.sin(ang));
        colors.push(color[0], color[1], color[2]);
        uvs.push(uf, vf);
      }
    }

    const row = segR + 1;
    for (let ih = 0; ih < segH; ih++) {
      for (let ir = 0; ir < segR; ir++) {
        const a = ih * row + ir;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }

    // Caps
    const addCap = (y, r, upSign) => {
      const centerIdx = positions.length / 3;
      positions.push(0, y, 0);
      normals.push(0, upSign, 0);
      colors.push(color[0] * 0.92, color[1] * 0.92, color[2] * 0.92);
      uvs.push(0.5, 0.5);

      const startIdx = positions.length / 3;
      for (let ir = 0; ir <= segR; ir++) {
        const ang = (ir / segR) * Math.PI * 2;
        positions.push(Math.cos(ang) * r, y, Math.sin(ang) * r);
        normals.push(0, upSign, 0);
        colors.push(color[0] * 0.92, color[1] * 0.92, color[2] * 0.92);
        uvs.push(0.5 + 0.5 * Math.cos(ang), 0.5 + 0.5 * Math.sin(ang));
      }
      for (let ir = 0; ir < segR; ir++) {
        if (upSign > 0) indices.push(centerIdx, startIdx + ir + 1, startIdx + ir);
        else indices.push(centerIdx, startIdx + ir, startIdx + ir + 1);
      }
    };

    if (rTop > 0.001) addCap(halfH, rTop, 1);
    if (rBot > 0.001) addCap(-halfH, rBot, -1);

    if (rippleFn) computeSmoothNormals(positions, indices, normals);
    return { positions, normals, colors, uvs, indices };
  }

  // Smooth tube / strap / ribbon extruded along an arbitrary 3D curve (shoulder straps, hipbelt, 3D trail path)
  function buildTube(points, radiusX, radiusY, segR, color = [1, 1, 1], extraY = 0) {
    const positions = [];
    const normals = [];
    const colors = [];
    const uvs = [];
    const indices = [];
    const n = points.length;

    for (let i = 0; i < n; i++) {
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(n - 1, i + 1)];
      const tangent = normalize3(sub3(next, prev));
      const upRef = Math.abs(tangent[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
      const right = normalize3(cross3(tangent, upRef));
      const normal = normalize3(cross3(right, tangent));

      const vf = i / Math.max(1, n - 1);
      const rx = typeof radiusX === "function" ? radiusX(vf) : radiusX;
      const ry = typeof radiusY === "function" ? radiusY(vf) : radiusY;

      for (let ir = 0; ir <= segR; ir++) {
        const uf = ir / segR;
        const ang = uf * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const off = add3(scale3(right, ca * rx), scale3(normal, sa * ry));
        const p = add3(points[i], off);
        const nrm = normalize3(add3(scale3(right, ca / Math.max(0.001, rx)), scale3(normal, sa / Math.max(0.001, ry))));
        positions.push(p[0], p[1], p[2]);
        normals.push(nrm[0], nrm[1], nrm[2]);
        colors.push(color[0], color[1], color[2]);
        uvs.push(uf, extraY || vf);
      }
    }

    const row = segR + 1;
    for (let i = 0; i < n - 1; i++) {
      for (let ir = 0; ir < segR; ir++) {
        const a = i * row + ir;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    return { positions, normals, colors, uvs, indices };
  }

  function computeSmoothNormals(positions, indices, outNormals) {
    outNormals.fill(0);
    for (let i = 0; i < indices.length; i += 3) {
      const ia = indices[i] * 3;
      const ib = indices[i + 1] * 3;
      const ic = indices[i + 2] * 3;
      const ax = positions[ia], ay = positions[ia + 1], az = positions[ia + 2];
      const bx = positions[ib], by = positions[ib + 1], bz = positions[ib + 2];
      const cx = positions[ic], cy = positions[ic + 1], cz = positions[ic + 2];
      const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
      const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      outNormals[ia] += nx; outNormals[ia + 1] += ny; outNormals[ia + 2] += nz;
      outNormals[ib] += nx; outNormals[ib + 1] += ny; outNormals[ib + 2] += nz;
      outNormals[ic] += nx; outNormals[ic + 1] += ny; outNormals[ic + 2] += nz;
    }
    for (let i = 0; i < outNormals.length; i += 3) {
      const l = Math.hypot(outNormals[i], outNormals[i + 1], outNormals[i + 2]) || 1;
      outNormals[i] /= l;
      outNormals[i + 1] /= l;
      outNormals[i + 2] /= l;
    }
  }

  // ---------- Smooth Damped Orbit Camera Controller ----------
  function createOrbitCamera(canvas, initial, bounds = {}) {
    const cam = {
      yaw: initial.yaw,
      pitch: initial.pitch,
      dist: initial.dist,
      target: initial.target ? [...initial.target] : [0, 0, 0],
      targetYaw: initial.yaw,
      targetPitch: initial.pitch,
      targetDist: initial.dist,
      velYaw: 0,
      velPitch: 0,
      dragging: false
    };

    const minPitch = bounds.minPitch ?? -0.4;
    const maxPitch = bounds.maxPitch ?? 1.38;
    const minDist = bounds.minDist ?? 2.2;
    const maxDist = bounds.maxDist ?? 6.8;

    let moved = false;
    let startX = 0, startY = 0;
    let lastX = 0, lastY = 0;

    function onDown(e) {
      cam.dragging = true;
      moved = false;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      cam.velYaw = 0;
      cam.velPitch = 0;
      canvas.setPointerCapture?.(e.pointerId);
    }

    function onMove(e) {
      const rect = canvas.getBoundingClientRect();
      if (!cam.dragging) {
        bounds.onHover?.(e.clientX - rect.left, e.clientY - rect.top);
        return;
      }
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 4) moved = true;
      cam.targetYaw += dx * 0.0085;
      cam.targetPitch = clamp(cam.targetPitch + dy * 0.007, minPitch, maxPitch);
      cam.velYaw = dx * 0.0028;
      cam.velPitch = dy * 0.002;
    }

    function onUp(e) {
      if (cam.dragging && !moved && bounds.onClick) {
        const rect = canvas.getBoundingClientRect();
        bounds.onClick(e.clientX - rect.left, e.clientY - rect.top);
      }
      cam.dragging = false;
      canvas.releasePointerCapture?.(e.pointerId);
    }

    function onLeave() {
      if (!cam.dragging) bounds.onHover?.(-999, -999);
    }

    function onWheel(e) {
      e.preventDefault();
      cam.targetDist = clamp(cam.targetDist + (e.deltaY > 0 ? 0.34 : -0.34), minDist, maxDist);
    }

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    return {
      cam,
      update(autoSpinSpeed = 0) {
        if (!cam.dragging) {
          cam.targetYaw += cam.velYaw + autoSpinSpeed;
          cam.targetPitch = clamp(cam.targetPitch + cam.velPitch, minPitch, maxPitch);
          cam.velYaw *= 0.91;
          cam.velPitch *= 0.91;
        }
        cam.yaw = lerp(cam.yaw, cam.targetYaw, 0.16);
        cam.pitch = lerp(cam.pitch, cam.targetPitch, 0.16);
        cam.dist = lerp(cam.dist, cam.targetDist, 0.15);
      },
      setPreset(yaw, pitch, dist) {
        cam.velYaw = 0;
        cam.velPitch = 0;
        cam.targetYaw = yaw;
        cam.targetPitch = clamp(pitch, minPitch, maxPitch);
        cam.targetDist = clamp(dist, minDist, maxDist);
      },
      getEye() {
        const cp = Math.cos(cam.pitch);
        return [
          cam.target[0] + Math.sin(cam.yaw) * cp * cam.dist,
          cam.target[1] + Math.sin(cam.pitch) * cam.dist,
          cam.target[2] + Math.cos(cam.yaw) * cp * cam.dist
        ];
      },
      getViewProj(aspect) {
        const eye = this.getEye();
        const view = Mat4.lookAt(eye, cam.target, [0, 1, 0]);
        const proj = Mat4.perspective((38 * Math.PI) / 180, Math.max(0.2, aspect), 0.1, 40.0);
        return { vp: Mat4.multiply(proj, view), eye };
      }
    };
  }

  window.WebGLCore = {
    clamp,
    lerp,
    normalize3,
    cross3,
    sub3,
    add3,
    scale3,
    dot3,
    Mat4,
    createProgram,
    createMesh,
    bindMeshAndDraw,
    mergeGeometries,
    transformGeometry,
    buildSuperEllipsoid,
    buildCylinder,
    buildTube,
    computeSmoothNormals,
    createOrbitCamera,
    SHADERS: {
      TERRAIN_VS,
      TERRAIN_FS,
      PRODUCT_VS,
      PRODUCT_FS
    }
  };
})();
