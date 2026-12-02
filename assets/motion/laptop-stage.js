// Procedural "KL Precision Workstation" 3D intro stage powered by a lightweight native WebGL renderer.
// Projects the ACTUAL live `.cover` DOM section directly onto the 3D laptop bezel corners
// via exact 4-point planar homography (`matrix3d`), compiling in <3ms with zero heavy 3D vendor payload on load.
(() => {
  const BASE_H = 0.088;
  const BASE_FOV = 34;
  const screenUV = [[0, 0], [1, 0], [1, 1], [0, 1]];

  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const fmt = (n) => (Math.abs(n) < 1e-9 ? '0' : Number(n.toFixed(7)).toString());

  function computeDims(aspect) {
    const scrH = 1.66;
    const scrW = scrH * aspect;
    const lidW = scrW + 0.18;
    const lidH = scrH + 0.22;
    const scrCy = 0.13 + scrH * 0.5;
    const baseW = lidW;
    const baseD = Math.max(1.88, lidH * 1.04);
    const hingeZ = -baseD * 0.5 + 0.085;
    return { aspect, scrW, scrH, lidW, lidH, scrCy, baseW, baseD, hingeZ };
  }

  // Analytical studio shading matching Hemisphere + Key + Cobalt Rim lighting
  function shadeColor(hex, nx, ny, nz, keyX = 0.42) {
    const ar = ((hex >> 16) & 255) / 255;
    const ag = ((hex >> 8) & 255) / 255;
    const ab = (hex & 255) / 255;
    const hemi = ny * 0.5 + 0.5;
    const hr = (0.12 + 0.85 * hemi) * 0.52;
    const hg = (0.20 + 0.78 * hemi) * 0.52;
    const hb = (0.41 + 0.58 * hemi) * 0.52;

    const kLen = Math.hypot(keyX, 0.84, 0.61);
    const kd = Math.max(0, (nx * keyX + ny * 0.84 + nz * 0.61) / kLen);
    const rLen = Math.hypot(-0.75, 0.43, -0.50);
    const rd = Math.max(0, (nx * -0.75 + ny * 0.43 + nz * -0.50) / rLen);

    const lr = hr + kd * 0.88 + rd * 0.20;
    const lg = hg + kd * 0.87 + rd * 0.31;
    const lb = hb + kd * 0.83 + rd * 0.58;

    return [
      Math.min(1, ar * lr + kd * 0.04),
      Math.min(1, ag * lg + kd * 0.04),
      Math.min(1, ab * lb + kd * 0.05),
      1,
    ];
  }

  function addBoxPart(out, cx, cy, cz, sx, sy, sz, topHex, sideHex = topHex) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const x0 = cx - hx, x1 = cx + hx;
    const y0 = cy - hy, y1 = cy + hy;
    const z0 = cz - hz, z1 = cz + hz;
    const isLidOrBezel = topHex === 0x222a3d || topHex === 0x090c13;
    const fHex = isLidOrBezel ? topHex : sideHex;
    const faces = [
      [0, 1, 0, x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, topHex],
      [0, -1, 0, x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, sideHex],
      [0, 0, 1, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, fHex],
      [0, 0, -1, x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, topHex],
      [1, 0, 0, x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, sideHex],
      [-1, 0, 0, x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, sideHex],
    ];
    for (let f = 0; f < 6; f++) {
      const [nx, ny, nz, ax, ay, az, bx, by, bz, dx, dy, dz, ex, ey, ez, hex] = faces[f];
      const [r, g, b, a] = shadeColor(hex, nx, ny, nz);
      const v0 = out.verts.length / 7;
      out.verts.push(
        ax, ay, az, r, g, b, a,
        bx, by, bz, r, g, b, a,
        dx, dy, dz, r, g, b, a,
        ex, ey, ez, r, g, b, a
      );
      out.idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
    }
  }

  function addShadowFan(out, rx, rz, y) {
    const segs = 24;
    const cIdx = out.verts.length / 7;
    out.verts.push(0, y, 0.12, 0.03, 0.05, 0.10, 0.56);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      out.verts.push(Math.cos(a) * rx, y, 0.12 + Math.sin(a) * rz, 0.04, 0.06, 0.12, 0.0);
    }
    for (let i = 0; i < segs; i++) {
      out.idx.push(cIdx, cIdx + 2 + i, cIdx + 1 + i);
    }
  }

  function buildChassisBuffers(dims) {
    const { scrW, scrH, lidW, lidH, scrCy, baseW, baseD, hingeZ } = dims;
    const baseOut = { verts: [], idx: [] };
    addBoxPart(baseOut, 0, BASE_H * 0.44, 0, baseW - 0.02, BASE_H * 0.88, baseD - 0.02, 0x222a3d, 0x394668);
    addBoxPart(baseOut, 0, BASE_H * 0.90, 0, baseW, BASE_H * 0.20, baseD, 0x222a3d, 0x394668);

    const wellW = clamp(baseW - 0.52, 2.15, 2.75);
    const wellD = 0.94;
    const wellCenterZ = -(baseD * 0.36 - wellD * 0.5 + 0.02);
    addBoxPart(baseOut, 0, BASE_H - 0.003, wellCenterZ, wellW + 0.08, 0.012, wellD + 0.02, 0x0b0e16, 0x0b0e16);

    const rows = [
      { h: 0.115, weights: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5] },
      { h: 0.132, weights: [1.35, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.15] },
      { h: 0.132, weights: [1.6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.9] },
      { h: 0.132, weights: [2.05, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.45] },
      { h: 0.140, weights: [1.2, 1.1, 1.25, 5.4, 1.25, 1.1, 1.0, 1.0, 1.2] },
    ];
    const gapX = 0.022;
    const gapY = 0.024;
    let cursorY = baseD * 0.36;

    rows.forEach((row, rIdx) => {
      const totalWeight = row.weights.reduce((a, b) => a + b, 0);
      const availW = wellW - gapX * (row.weights.length - 1);
      const unitW = availW / totalWeight;
      let cursorX = -wellW * 0.5;
      cursorY -= row.h;

      row.weights.forEach((wt, cIdx) => {
        const kw = wt * unitW;
        const cx = cursorX + kw * 0.5;
        const cz = -(cursorY + row.h * 0.5);
        const topHex = (rIdx === 0 && cIdx === 0) ? 0xfacc15 : (rIdx === 2 && (cIdx === 8 || cIdx === 9)) ? 0x244fe4 : 0x1d2332;
        const sideHex = (rIdx === 0 && cIdx === 0) ? 0xc29c0a : (rIdx === 2 && (cIdx === 8 || cIdx === 9)) ? 0x1a3ab0 : 0x121620;
        addBoxPart(baseOut, cx, BASE_H + 0.008, cz, kw - 0.012, 0.020, row.h - 0.012, topHex, sideHex);
        cursorX += kw + gapX;
      });
      cursorY -= gapY;
    });

    const padH = clamp(baseD * 0.31, 0.54, 0.68);
    const padY = -baseD * 0.5 + 0.14;
    addBoxPart(baseOut, 0, BASE_H + 0.002, -(padY + padH * 0.5), 1.16, 0.007, padH, 0x141926, 0x1f273b);

    const hingeSpan = clamp(lidW * 0.34, 0.78, 1.05);
    [-hingeSpan + 0.21, hingeSpan - 0.21].forEach((hx) => {
      addBoxPart(baseOut, hx, BASE_H + 0.006, hingeZ, 0.42, 0.068, 0.068, 0x394668, 0x2a3550);
    });

    const lidOut = { verts: [], idx: [] };
    addBoxPart(lidOut, 0, lidH * 0.5, -0.024, lidW, lidH, 0.036, 0x222a3d, 0x394668);
    const scrBottom = scrCy - scrH * 0.5;
    const scrTop = scrCy + scrH * 0.5;
    const sideW = Math.max(0.02, (lidW - scrW) * 0.5);
    const topH = Math.max(0.02, lidH - scrTop);
    const botH = Math.max(0.02, scrBottom);
    addBoxPart(lidOut, 0, scrTop + topH * 0.5, 0.002, lidW, topH, 0.016, 0x090c13, 0x090c13);
    addBoxPart(lidOut, 0, botH * 0.5, 0.002, lidW, botH, 0.016, 0x090c13, 0x090c13);
    addBoxPart(lidOut, -(scrW * 0.5 + sideW * 0.5), scrCy, 0.002, sideW, scrH, 0.016, 0x090c13, 0x090c13);
    addBoxPart(lidOut, scrW * 0.5 + sideW * 0.5, scrCy, 0.002, sideW, scrH, 0.016, 0x090c13, 0x090c13);

    // Live cover cobalt cavity backing behind the live DOM quad
    const hw = scrW * 0.5, hh = scrH * 0.5;
    const vCav = lidOut.verts.length / 7;
    lidOut.verts.push(
      -hw, scrCy - hh, 0.011, 0.141, 0.310, 0.894, 1,
      hw, scrCy - hh, 0.011, 0.141, 0.310, 0.894, 1,
      hw, scrCy + hh, 0.011, 0.141, 0.310, 0.894, 1,
      -hw, scrCy + hh, 0.011, 0.141, 0.310, 0.894, 1
    );
    lidOut.idx.push(vCav, vCav + 1, vCav + 2, vCav, vCav + 2, vCav + 3);

    const shadowOut = { verts: [], idx: [] };
    addShadowFan(shadowOut, baseW * 0.72, baseD * 0.72, -0.02);

    return { baseOut, lidOut, shadowOut };
  }

  // Fast 4x4 column-major matrix algebra matching OpenGL/WebGL & Three.js conventions
  function mat4Mul(out, a, b) {
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function mat4Perspective(out, fovDeg, aspect, near, far) {
    const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
    const nf = 1 / (near - far);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  }

  function mat4LookAt(out, ex, ey, ez, tx, ty, tz) {
    let zx = ex - tx, zy = ey - ty, zz = ez - tz;
    let rl = 1 / Math.hypot(zx, zy, zz);
    zx *= rl; zy *= rl; zz *= rl;
    let xx = zz, xy = 0, xz = -zx; // up(0,1,0) x z
    const xl = Math.hypot(xx, xy, xz);
    if (xl > 1e-6) { rl = 1 / xl; xx *= rl; xz *= rl; } else { xx = 1; xy = 0; xz = 0; }
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * ex + xy * ey + xz * ez);
    out[13] = -(yx * ex + yy * ey + yz * ez);
    out[14] = -(zx * ex + zy * ey + zz * ez);
    out[15] = 1;
    return out;
  }

  function mat4TRotXYZ(out, tx, ty, tz, rx, ry, rz) {
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const cz = Math.cos(rz), sz = Math.sin(rz);
    out[0] = cy * cz;
    out[1] = cx * sz + cz * sx * sy;
    out[2] = sx * sz - cx * cz * sy;
    out[3] = 0;
    out[4] = -cy * sz;
    out[5] = cx * cz - sx * sy * sz;
    out[6] = cx * sy * sz + cz * sx;
    out[7] = 0;
    out[8] = sy;
    out[9] = -cy * sx;
    out[10] = cx * cy;
    out[11] = 0;
    out[12] = tx;
    out[13] = ty;
    out[14] = tz;
    out[15] = 1;
    return out;
  }

  function mat4TranslateRx(out, tx, ty, tz, rx) {
    const c = Math.cos(rx), s = Math.sin(rx);
    out[0] = 1; out[1] = 0; out[2] = 0; out[3] = 0;
    out[4] = 0; out[5] = c; out[6] = s; out[7] = 0;
    out[8] = 0; out[9] = -s; out[10] = c; out[11] = 0;
    out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
    return out;
  }

  function solveScreenMatrix3d(w, h, q) {
    const [x0, y0] = q[0], [x1, y1] = q[1], [x2, y2] = q[2], [x3, y3] = q[3];
    const dx1 = x1 - x2, dy1 = y1 - y2, dx2 = x3 - x2, dy2 = y3 - y2;
    const dx3 = x0 - x1 + x2 - x3, dy3 = y0 - y1 + y2 - y3;
    const det = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(det) < 1e-8) return '';
    let a, b, c, d, e, f, g = 0, hh = 0;
    if (Math.abs(dx3) < 1e-7 && Math.abs(dy3) < 1e-7) {
      a = x1 - x0; b = x2 - x1; c = x0; d = y1 - y0; e = y2 - y1; f = y0;
    } else {
      g = (dx3 * dy2 - dx2 * dy3) / det;
      hh = (dx1 * dy3 - dx3 * dy1) / det;
      a = x1 - x0 + g * x1; b = x3 - x0 + hh * x3; c = x0;
      d = y1 - y0 + g * y1; e = y3 - y0 + hh * y3; f = y0;
    }
    const invW = 1 / Math.max(1, w), invH = 1 / Math.max(1, h);
    return `matrix3d(${fmt(a * invW)},${fmt(d * invW)},0,${fmt(g * invW)},${fmt(b * invH)},${fmt(e * invH)},0,${fmt(hh * invH)},0,0,1,0,${fmt(c)},${fmt(f)},0,1)`;
  }

  window.createLaptopIntro = function createLaptopIntro(stage, coverEl) {
    const canvas = stage?.querySelector('.laptop-canvas');
    const portalEl = stage?.parentElement || stage;
    const targetCover = coverEl || portalEl?.querySelector?.('.cover') || document.querySelector('.cover');
    if (!stage || !canvas || !targetCover) return null;
    const coverGrid = targetCover.querySelector('.cover-grid');

    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' })
      || canvas.getContext('experimental-webgl', { alpha: true, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' })
      || canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return null;

    function makeShader(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    }

    const vs = makeShader(gl.VERTEX_SHADER, 'attribute vec3 aPos;attribute vec4 aCol;uniform mat4 uMvp;varying vec4 vCol;void main(){vCol=aCol;gl_Position=uMvp*vec4(aPos,1.0);}');
    const fs = makeShader(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec4 vCol;void main(){gl_FragColor=vCol;}');
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    const aCol = gl.getAttribLocation(prog, 'aCol');
    const uMvp = gl.getUniformLocation(prog, 'uMvp');
    gl.enableVertexAttribArray(aPos);
    gl.enableVertexAttribArray(aCol);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    let dims = null;
    let baseMesh = null;
    let lidMesh = null;
    let shadowMesh = null;
    const fovState = { fov: BASE_FOV, aspect: 16 / 9 };

    function uploadMesh(data) {
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.verts), gl.STATIC_DRAW);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.idx), gl.STATIC_DRAW);
      return { vbo, ibo, count: data.idx.length };
    }

    function drawMesh(m, mvp) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 28, 0);
      gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 28, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo);
      gl.uniformMatrix4fv(uMvp, false, mvp);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    }

    function disposeChassis() {
      [baseMesh, lidMesh, shadowMesh].forEach((m) => {
        if (!m) return;
        gl.deleteBuffer(m.vbo);
        gl.deleteBuffer(m.ibo);
      });
      baseMesh = lidMesh = shadowMesh = null;
    }

    function buildChassis(coverAspect) {
      disposeChassis();
      dims = computeDims(coverAspect);
      const { baseOut, lidOut, shadowOut } = buildChassisBuffers(dims);
      baseMesh = uploadMesh(baseOut);
      lidMesh = uploadMesh(lidOut);
      shadowMesh = uploadMesh(shadowOut);
    }

    const mProj = new Float32Array(16);
    const mView = new Float32Array(16);
    const mViewProj = new Float32Array(16);
    const mRoot = new Float32Array(16);
    const mLidLocal = new Float32Array(16);
    const mLidWorld = new Float32Array(16);
    const mBaseMvp = new Float32Array(16);
    const mLidMvp = new Float32Array(16);

    const state = { progress: 0, hoverX: 0, hoverY: 0, active: true, disposed: false, revealed: false };
    const startClock = performance.now();
    let idleRaf = 0;
    let lastIdleTs = 0;
    let stageW, stageH, coverW, coverH, contentCenter, contentHeight;
    let prevCoverCss = '';

    function clearCoverTransform() {
      prevCoverCss = '';
      targetCover.style.transform = '';
      targetCover.style.clipPath = '';
      targetCover.style.borderRadius = '';
      targetCover.style.boxShadow = '';
      targetCover.style.willChange = '';
    }

    function resize() {
      if (state.disposed) return;
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      coverW = targetCover.offsetWidth;
      coverH = targetCover.offsetHeight;
      contentHeight = coverGrid?.offsetHeight || h;
      contentCenter = (coverGrid?.offsetTop || 0) + contentHeight / 2;
      if (w !== stageW || h !== stageH) {
        stageW = w;
        stageH = h;
        fovState.aspect = w / h;
        const aspect = clamp(fovState.aspect, 1.5, 2.35);
        if (!dims || Math.abs(aspect - dims.aspect) > 0.012) buildChassis(aspect);
        fovState.fov = (360 / Math.PI) * Math.atan(Math.tan((BASE_FOV * Math.PI) / 360) * Math.max(1, aspect / fovState.aspect));
        const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
        const cap = Math.min(1, 1080 / Math.max(w, h));
        canvas.width = Math.max(1, Math.round(w * cap * dpr));
        canvas.height = Math.max(1, Math.round(h * cap * dpr));
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      renderFrame();
    }

    function renderFrame() {
      if (state.disposed || !dims || !baseMesh || !lidMesh) return;
      const p = clamp(state.progress, 0, 1);

      if (p >= 0.988) {
        clearCoverTransform();
        if (!state.revealed) {
          state.revealed = true;
          document.documentElement.classList.remove('is-laptop-pending');
        }
        return;
      }

      if (!state.active) return;

      const tNow = (performance.now() - startClock) * 0.001;
      let lidRx;
      if (p < 0.44) lidRx = 0.64 + (-0.14 - 0.64) * easeInOut(p / 0.44);
      else lidRx = -0.14 * (1 - easeInOut(clamp((p - 0.44) / 0.42, 0, 1)));

      const fovRad = (fovState.fov * Math.PI) / 180;
      const vHalfTan = Math.tan(fovRad * 0.5);
      const hHalfTan = vHalfTan * fovState.aspect;
      const fillDist = Math.min((dims.scrH * 0.5) / vHalfTan, (dims.scrW * 0.5) / hHalfTan);
      const startDist = Math.max((dims.lidW * 0.68) / hHalfTan, (dims.lidH * 0.80) / vHalfTan, 4.45);

      const aimMid = easeOut(clamp(p / 0.46, 0, 1));
      const zoomT = easeInOut(clamp((p - 0.40) / 0.56, 0, 1));
      const hoverFade = clamp(1 - (p - 0.24) / 0.36, 0, 1);
      const idleFade = clamp(1 - (p - 0.14) / 0.44, 0, 1);

      const driftX = Math.sin(tNow * 0.68) * 0.095 * idleFade;
      const driftY = Math.cos(tNow * 0.92) * 0.056 * idleFade;
      const driftRotY = Math.sin(tNow * 0.58) * 0.105 * idleFade;
      const driftRotX = Math.cos(tNow * 0.80) * 0.044 * idleFade;
      const driftRotZ = Math.sin(tNow * 0.50) * 0.022 * idleFade;

      mat4TRotXYZ(
        mRoot,
        driftX,
        driftY,
        0,
        driftRotX + state.hoverY * -0.045 * hoverFade,
        driftRotY + state.hoverX * 0.14 * hoverFade,
        driftRotZ
      );

      const startPos = [dims.lidW * 0.18, dims.lidH * 0.72, startDist];
      const midPos = [-dims.lidW * 0.02, dims.lidH * 0.60, startDist * 0.64];
      const endPos = [0, BASE_H + 0.008 + dims.scrCy, dims.hingeZ + 0.015 + fillDist];

      let cx = startPos[0] + (midPos[0] - startPos[0]) * aimMid;
      let cy = startPos[1] + (midPos[1] - startPos[1]) * aimMid;
      let cz = startPos[2] + (midPos[2] - startPos[2]) * aimMid;
      cx = cx + (endPos[0] - cx) * zoomT + state.hoverX * 0.28 * hoverFade;
      cy = cy + (endPos[1] - cy) * zoomT + state.hoverY * 0.14 * hoverFade;
      cz = cz + (endPos[2] - cz) * zoomT;

      const aimT = easeOut(clamp(p / 0.72, 0, 1));
      const tx = 0;
      const ty = BASE_H + dims.lidH * 0.44 + (0.008 + dims.scrCy - dims.lidH * 0.44) * aimT;
      const tz = -0.02 + (dims.hingeZ + 0.015 + 0.02) * aimT;

      mat4Perspective(mProj, fovState.fov, fovState.aspect, 0.08, 30);
      mat4LookAt(mView, cx, cy, cz, tx, ty, tz);
      mat4Mul(mViewProj, mProj, mView);

      mat4Mul(mBaseMvp, mViewProj, mRoot);
      mat4TranslateRx(mLidLocal, 0, BASE_H + 0.008, dims.hingeZ, lidRx);
      mat4Mul(mLidWorld, mRoot, mLidLocal);
      mat4Mul(mLidMvp, mViewProj, mLidWorld);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      drawMesh(shadowMesh, mBaseMvp);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      drawMesh(baseMesh, mBaseMvp);
      drawMesh(lidMesh, mLidMvp);

      const sx = dims.scrW / stageW, sy = dims.scrH / stageH;
      const portrait = stageW < stageH;
      const initialScale = portrait ? Math.min(sx, dims.scrH / (contentHeight + 24)) : Math.max(sx, sy);
      const scale = initialScale + (Math.min(sx, sy) - initialScale) * zoomT;
      const centerY = portrait ? contentCenter + (stageH / 2 - contentCenter) * zoomT : stageH / 2;

      const quad = screenUV.map(([u, v]) => {
        const lx = (u * coverW - stageW / 2) * scale;
        const ly = dims.scrCy + (centerY - v * coverH) * scale;
        const lz = 0.015;
        const w = mLidMvp[3] * lx + mLidMvp[7] * ly + mLidMvp[11] * lz + mLidMvp[15];
        const ndcX = (mLidMvp[0] * lx + mLidMvp[4] * ly + mLidMvp[8] * lz + mLidMvp[12]) / (w || 1);
        const ndcY = (mLidMvp[1] * lx + mLidMvp[5] * ly + mLidMvp[9] * lz + mLidMvp[13]) / (w || 1);
        return [(ndcX * 0.5 + 0.5) * stageW, (-ndcY * 0.5 + 0.5) * stageH];
      });

      const m = solveScreenMatrix3d(coverW, coverH, quad);
      if (m) {
        const edgeFade = 1 - easeInOut(clamp((p - 0.62) / 0.35, 0, 1));
        const insetX = (stageW - dims.scrW / scale) / 2, halfH = dims.scrH / (2 * scale);
        const clips = [centerY - halfH, coverW - stageW + insetX, coverH - centerY - halfH, insetX];
        const nextClip = clips.some((x) => x > 0.1) ? `inset(${clips.map((x) => `${Math.max(0, x).toFixed(2)}px`).join(' ')})` : '';
        const nextRad = edgeFade > 0.02 ? `${(14 * edgeFade).toFixed(1)}px` : '';
        const nextSig = `${m}|${nextClip}|${nextRad}`;
        if (nextSig !== prevCoverCss) {
          prevCoverCss = nextSig;
          targetCover.style.clipPath = nextClip;
          targetCover.style.willChange = 'transform';
          targetCover.style.transform = m;
          targetCover.style.borderRadius = nextRad;
          targetCover.style.boxShadow =
            edgeFade > 0.02
              ? `inset 0 0 0 1px rgba(255,255,255,${(0.16 * edgeFade).toFixed(3)}), 0 18px 46px rgba(6,10,22,${(0.45 * edgeFade).toFixed(3)})`
              : '';
        }
      }

      if (!state.revealed) {
        state.revealed = true;
        document.documentElement.classList.remove('is-laptop-pending');
      }
    }

    function loopIdle(ts = performance.now()) {
      idleRaf = 0;
      if (state.disposed || !state.active || document.hidden || state.progress >= 0.988) return;
      if (ts - lastIdleTs >= 32) {
        lastIdleTs = ts;
        renderFrame();
      }
      if (state.progress < 0.60) idleRaf = requestAnimationFrame(loopIdle);
    }

    let idleStartTimer = 0;
    function ensureIdleLoop() {
      if (!idleRaf && !state.disposed && state.active && !document.hidden && state.progress < 0.988) {
        idleRaf = requestAnimationFrame(loopIdle);
      }
    }

    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(idleRaf);
        idleRaf = 0;
      } else {
        ensureIdleLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const ro = new ResizeObserver(resize);
    ro.observe(stage);
    ro.observe(targetCover);
    if (coverGrid) ro.observe(coverGrid);

    const onPointerMove = (e) => {
      if (e.pointerType !== 'mouse' || !state.active || state.progress > 0.75) return;
      const r = portalEl.getBoundingClientRect();
      if (!r.width || !r.height) return;
      state.hoverX = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      state.hoverY = clamp(-(((e.clientY - r.top) / r.height) * 2 - 1), -1, 1);
    };

    const onPointerLeave = () => {
      state.hoverX = 0;
      state.hoverY = 0;
    };

    portalEl.addEventListener('pointermove', onPointerMove);
    portalEl.addEventListener('pointerleave', onPointerLeave);
    resize();
    // Yield briefly after frame 0 so browser commits First Contentful Paint before starting idle ambient sway
    idleStartTimer = setTimeout(() => {
      idleStartTimer = 0;
      ensureIdleLoop();
    }, 320);

    return {
      setProgress(p) {
        state.progress = p;
        if (p < 0.988) ensureIdleLoop();
        else renderFrame();
      },
      setActive(on) {
        if (state.active === Boolean(on)) return;
        state.active = Boolean(on);
        if (state.active) {
          renderFrame();
          ensureIdleLoop();
        } else {
          cancelAnimationFrame(idleRaf);
          idleRaf = 0;
        }
      },
      dispose() {
        state.disposed = true;
        clearTimeout(idleStartTimer);
        cancelAnimationFrame(idleRaf);
        document.documentElement.classList.remove('is-laptop-pending');
        clearCoverTransform();
        document.removeEventListener('visibilitychange', onVisibilityChange);
        ro.disconnect();
        portalEl.removeEventListener('pointermove', onPointerMove);
        portalEl.removeEventListener('pointerleave', onPointerLeave);
        disposeChassis();
        gl.deleteProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      },
    };
  };

  // Eagerly boot hero 3D laptop stage so FCP/LCP clear immediately without waiting for GSAP/ScrollTrigger
  try {
    const off = window.matchMedia('(prefers-reduced-motion: reduce)').matches || localStorage.getItem('portfolio-motion') === 'off';
    const portal = document.querySelector('.cover-portal');
    const gate = portal?.querySelector('.laptop-gate');
    const cover = portal?.querySelector('.cover');
    if (!off && portal && gate && cover && (!location.hash || location.hash === '#top') && window.scrollY < 80) {
      portal.classList.add('has-laptop');
      window.__bootLaptopIntro = window.createLaptopIntro(gate, cover) || null;
      if (!window.__bootLaptopIntro) {
        portal.classList.remove('has-laptop');
        document.documentElement.classList.remove('is-laptop-pending');
      }
    }
  } catch {}
})();
