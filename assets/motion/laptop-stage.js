// Procedural "KL Precision Workstation" 3D intro stage powered by vendored KLThree.
// Projects the live `.cover` DOM section onto the 3D laptop bezel corners via exact
// 4-point planar homography (`matrix3d`), pairing full metallic extruded geometry &
// studio rim lighting with static matrix freezing, DOM style diffing, pointer damping,
// and adaptive frame pacing for smooth 60fps playback.
(() => {
  const BASE_H = 0.088;
  const BASE_FOV = 34;
  const screenUV = [[0, 0], [1, 0], [1, 1], [0, 1]];

  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const fmt = (n) => (Math.abs(n) < 1e-9 ? '0' : Number(n.toFixed(7)).toString());

  function freezeStatic(obj) {
    obj.updateMatrix();
    obj.matrixAutoUpdate = false;
    return obj;
  }

  function detectSoftwareGL() {
    try {
      const probe = document.createElement('canvas');
      probe.width = 1;
      probe.height = 1;
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return false;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = String(
        (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) ||
        gl.getParameter(gl.RENDERER) ||
        ''
      ).toLowerCase();
      gl.getExtension('WEBGL_lose_context')?.loseContext?.();
      return /swiftshader|llvmpipe|softpipe|mesa offscreen|software/.test(name);
    } catch {
      return false;
    }
  }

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

  function roundedRectShape(T, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.45, h * 0.45);
    const s = new T.Shape();
    s.moveTo(x + rad, y);
    s.lineTo(x + w - rad, y);
    s.quadraticCurveTo(x + w, y, x + w, y + rad);
    s.lineTo(x + w, y + h - rad);
    s.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    s.lineTo(x + rad, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - rad);
    s.lineTo(x, y + rad);
    s.quadraticCurveTo(x, y, x + rad, y);
    return s;
  }

  function makeCircleShape(T, cx, cy, r) {
    const s = new T.Shape();
    s.absarc(cx, cy, r, 0, Math.PI * 2, false);
    return s;
  }

  function keycapRectShape(T, x, y, w, h) {
    const s = new T.Shape();
    s.moveTo(x, y);
    s.lineTo(x + w, y);
    s.lineTo(x + w, y + h);
    s.lineTo(x, y + h);
    s.closePath();
    return s;
  }

  function buildKeyboardDeckShapes(T, baseW, baseD) {
    const keyShapes = [];
    const escShapes = [];
    const klShapes = [];

    const wellW = clamp(baseW - 0.52, 2.15, 2.75);
    const wellD = 0.94;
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
        const shape = keycapRectShape(T, cursorX + 0.005, cursorY + 0.005, kw - 0.010, row.h - 0.010);
        if (rIdx === 0 && cIdx === 0) escShapes.push(shape);
        else if (rIdx === 2 && (cIdx === 8 || cIdx === 9)) klShapes.push(shape);
        else keyShapes.push(shape);
        cursorX += kw + gapX;
      });

      cursorY -= gapY;
    });

    return { keyShapes, escShapes, klShapes, wellW, wellD };
  }

  // Exact closed-form 4-point planar perspective homography mapping
  // (0,0), (w,0), (w,h), (0,h) -> q[0..3] in CSS matrix3d column-major format.
  function solveScreenMatrix3d(w, h, q) {
    const [x0, y0] = q[0];
    const [x1, y1] = q[1];
    const [x2, y2] = q[2];
    const [x3, y3] = q[3];

    const dx1 = x1 - x2;
    const dy1 = y1 - y2;
    const dx2 = x3 - x2;
    const dy2 = y3 - y2;
    const dx3 = x0 - x1 + x2 - x3;
    const dy3 = y0 - y1 + y2 - y3;

    let a;
    let b;
    let c;
    let d;
    let e;
    let f;
    let g = 0;
    let hh = 0;

    const det = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(det) < 1e-8) return '';

    if (Math.abs(dx3) < 1e-7 && Math.abs(dy3) < 1e-7) {
      a = x1 - x0;
      b = x2 - x1;
      c = x0;
      d = y1 - y0;
      e = y2 - y1;
      f = y0;
    } else {
      g = (dx3 * dy2 - dx2 * dy3) / det;
      hh = (dx1 * dy3 - dx3 * dy1) / det;
      a = x1 - x0 + g * x1;
      b = x3 - x0 + hh * x3;
      c = x0;
      d = y1 - y0 + g * y1;
      e = y3 - y0 + hh * y3;
      f = y0;
    }

    const invW = 1 / Math.max(1, w);
    const invH = 1 / Math.max(1, h);

    return (
      `matrix3d(` +
      `${fmt(a * invW)},${fmt(d * invW)},0,${fmt(g * invW)},` +
      `${fmt(b * invH)},${fmt(e * invH)},0,${fmt(hh * invH)},` +
      `0,0,1,0,` +
      `${fmt(c)},${fmt(f)},0,1)`
    );
  }

  window.createLaptopIntro = function createLaptopIntro(stage, coverEl) {
    const T = window.KLThree;
    const canvas = stage?.querySelector('.laptop-canvas');
    const portalEl = stage?.parentElement || stage;
    const targetCover = coverEl || portalEl?.querySelector?.('.cover') || document.querySelector('.cover');
    if (!stage || !canvas || !targetCover || !T) return null;
    const coverGrid = targetCover.querySelector('.cover-grid');
    portalEl?.classList?.add('has-laptop');

    const isSoftware = detectSoftwareGL();
    let renderer = null;
    try {
      renderer = new T.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: !isSoftware,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return null;
    }

    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(BASE_FOV, 16 / 9, 0.08, 30);

    const hemi = new T.HemisphereLight(0xf8fafc, 0x1e3268, 1.65);
    const keyLight = new T.DirectionalLight(0xfffdf5, 2.3);
    keyLight.position.set(2.8, 5.2, 3.8);
    const rimCobalt = new T.DirectionalLight(0x638fff, 2.1);
    rimCobalt.position.set(-4.2, 2.4, -2.8);
    scene.add(hemi, keyLight, rimCobalt);

    const root = new T.Group();
    scene.add(root);

    const shellMat = new T.MeshStandardMaterial({ color: 0x222a3d, roughness: 0.34, metalness: 0.66 });
    const trimMat = new T.MeshStandardMaterial({ color: 0x394668, roughness: 0.26, metalness: 0.74 });
    const wellMat = new T.MeshStandardMaterial({ color: 0x0b0e16, roughness: 0.68, metalness: 0.16 });
    const keyMat = new T.MeshStandardMaterial({ color: 0x1d2332, roughness: 0.44, metalness: 0.25 });
    const escMat = new T.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.12 });
    const klKeyMat = new T.MeshStandardMaterial({ color: 0x244fe4, roughness: 0.28, metalness: 0.24 });
    const padMat = new T.MeshStandardMaterial({ color: 0x141926, roughness: 0.18, metalness: 0.42 });
    const bezelMat = new T.MeshStandardMaterial({ color: 0x090c13, roughness: 0.22, metalness: 0.35 });
    const cavityMat = new T.MeshBasicMaterial({ color: getComputedStyle(targetCover).backgroundColor, toneMapped: false });
    const shadowTex = window.KLStampFactory?.makeContactShadowTexture?.(T) || null;
    const baseDisposables = [
      shellMat,
      trimMat,
      wellMat,
      keyMat,
      escMat,
      klKeyMat,
      padMat,
      bezelMat,
      cavityMat,
      shadowTex,
    ];

    let chassisDisposables = [];
    let lidPivot = null;
    let crest = null;
    let dims = null;
    const projVec = new T.Vector3();

    function disposeChassis() {
      root.clear();
      chassisDisposables.forEach((d) => d?.dispose?.());
      chassisDisposables = [];
      lidPivot = null;
      crest = null;
    }

    function buildChassis(coverAspect) {
      disposeChassis();
      dims = computeDims(coverAspect);
      const { scrW, scrH, lidW, lidH, scrCy, baseW, baseD, hingeZ } = dims;

      // 1. Machined lower unibody chassis
      const baseShape = roundedRectShape(T, -baseW * 0.5, -baseD * 0.5, baseW, baseD, 0.11);
      const baseGeo = new T.ExtrudeGeometry(baseShape, {
        depth: BASE_H - 0.014,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.014,
        bevelSegments: 1,
        curveSegments: 4,
      });
      const baseMesh = new T.Mesh(baseGeo, [shellMat, trimMat]);
      baseMesh.rotation.x = -Math.PI * 0.5;
      root.add(freezeStatic(baseMesh));
      chassisDisposables.push(baseGeo);

      // 2. Recessed keyboard cavity & 62 physical chamfered keycaps
      const { keyShapes, escShapes, klShapes, wellW, wellD } = buildKeyboardDeckShapes(T, baseW, baseD);
      const wellShape = roundedRectShape(T, -wellW * 0.5 - 0.04, baseD * 0.36 - wellD + 0.04, wellW + 0.08, wellD + 0.02, 0.04);
      const wellGeo = new T.ExtrudeGeometry(wellShape, { depth: 0.012, bevelEnabled: false, curveSegments: 3 });
      const wellMesh = new T.Mesh(wellGeo, wellMat);
      wellMesh.rotation.x = -Math.PI * 0.5;
      wellMesh.position.y = BASE_H - 0.008;
      root.add(freezeStatic(wellMesh));
      chassisDisposables.push(wellGeo);

      const keyExtrude = { depth: 0.018, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1, curveSegments: 1 };
      [
        [keyShapes, keyMat],
        [escShapes, escMat],
        [klShapes, klKeyMat],
      ].forEach(([shapes, mat]) => {
        if (!shapes.length) return;
        const geo = new T.ExtrudeGeometry(shapes, keyExtrude);
        const mesh = new T.Mesh(geo, mat);
        mesh.rotation.x = -Math.PI * 0.5;
        mesh.position.y = BASE_H - 0.002;
        root.add(freezeStatic(mesh));
        chassisDisposables.push(geo);
      });

      // 3. Glass haptic trackpad
      const padH = clamp(baseD * 0.31, 0.54, 0.68);
      const padY = -baseD * 0.5 + 0.14;
      const padShape = roundedRectShape(T, -0.58, padY, 1.16, padH, 0.04);
      const padGeo = new T.ExtrudeGeometry(padShape, { depth: 0.007, bevelEnabled: false, curveSegments: 3 });
      const padMesh = new T.Mesh(padGeo, padMat);
      padMesh.rotation.x = -Math.PI * 0.5;
      padMesh.position.y = BASE_H;
      root.add(freezeStatic(padMesh));
      chassisDisposables.push(padGeo);

      // 4. Dual barrel hinges
      const hingeSpan = clamp(lidW * 0.34, 0.78, 1.05);
      const hingeProfile = makeCircleShape(T, 0, 0, 0.036);
      const hingeGeo = new T.ExtrudeGeometry(hingeProfile, { depth: 0.42, bevelEnabled: false, curveSegments: 8 });
      [-hingeSpan, hingeSpan - 0.42].forEach((hx) => {
        const hm = new T.Mesh(hingeGeo, trimMat);
        hm.rotation.y = Math.PI * 0.5;
        hm.position.set(hx, BASE_H + 0.006, hingeZ);
        root.add(freezeStatic(hm));
      });
      chassisDisposables.push(hingeGeo);

      // 5. Floor contact shadow
      if (shadowTex) {
        const shGeo = new T.PlaneGeometry(baseW * 1.56, baseD * 1.62);
        const shMat = new T.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.85, depthWrite: false });
        const shMesh = new T.Mesh(shGeo, shMat);
        shMesh.rotation.x = -Math.PI * 0.5;
        shMesh.position.set(0, -0.02, 0.12);
        root.add(freezeStatic(shMesh));
        chassisDisposables.push(shGeo, shMat);
      }

      // 6. Articulated Display Lid Pivot
      lidPivot = new T.Group();
      lidPivot.position.set(0, BASE_H + 0.008, hingeZ);
      root.add(lidPivot);

      const lidShape = roundedRectShape(T, -lidW * 0.5, 0, lidW, lidH, 0.10);
      const lidGeo = new T.ExtrudeGeometry(lidShape, {
        depth: 0.028,
        bevelEnabled: true,
        bevelThickness: 0.009,
        bevelSize: 0.009,
        bevelSegments: 1,
        curveSegments: 4,
      });
      const lidMesh = new T.Mesh(lidGeo, [shellMat, trimMat]);
      lidMesh.position.z = -0.036;
      lidPivot.add(freezeStatic(lidMesh));
      chassisDisposables.push(lidGeo);

      if (window.KLStampFactory?.createStampGroup) {
        crest = window.KLStampFactory.createStampGroup(T, { depth: 0.08, bevelThickness: 0.012, bevelSize: 0.01 });
        crest.group.scale.setScalar(0.19);
        crest.group.rotation.y = Math.PI;
        crest.group.position.set(0, lidH * 0.53, -0.044);
        lidPivot.add(freezeStatic(crest.group));
        chassisDisposables.push(crest);
      }

      const bezelShape = roundedRectShape(T, -lidW * 0.484, 0.046, lidW * 0.968, lidH - 0.088, 0.05);
      const bezelGeo = new T.ExtrudeGeometry(bezelShape, { depth: 0.008, bevelEnabled: false, curveSegments: 3 });
      const bezelMesh = new T.Mesh(bezelGeo, bezelMat);
      bezelMesh.position.z = -0.004;
      lidPivot.add(freezeStatic(bezelMesh));
      chassisDisposables.push(bezelGeo);

      // Continue the live cover's cobalt to the bezel outside the portrait viewport.
      const cavityGeo = new T.PlaneGeometry(scrW, scrH);
      const cavityMesh = new T.Mesh(cavityGeo, cavityMat);
      cavityMesh.position.set(0, scrCy, 0.011);
      lidPivot.add(freezeStatic(cavityMesh));
      chassisDisposables.push(cavityGeo);
    }

    const state = {
      progress: 0,
      hoverX: 0,
      hoverY: 0,
      currHoverX: 0,
      currHoverY: 0,
      active: true,
      disposed: false,
      revealed: false,
      slowFrameMs: 0,
    };
    const startClock = performance.now();
    let lastTickMs = startClock;
    let idleRaf = 0;
    let idleTimer = 0;
    let hoverRaf = 0;
    let stageW, stageH, coverW, coverH;
    let contentCenter, contentHeight;

    // Diff cache avoids redundant CSS style invalidation on every idle animation frame
    let prevTransform = '';
    let prevClip = '';
    let prevRadius = '';
    let prevShadow = '';
    let willChangeOn = false;

    function clearCoverTransform() {
      if (prevTransform) {
        targetCover.style.transform = '';
        prevTransform = '';
      }
      if (prevClip) {
        targetCover.style.clipPath = '';
        prevClip = '';
      }
      if (prevRadius) {
        targetCover.style.borderRadius = '';
        prevRadius = '';
      }
      if (prevShadow) {
        targetCover.style.boxShadow = '';
        prevShadow = '';
      }
      if (willChangeOn) {
        targetCover.style.willChange = '';
        willChangeOn = false;
      }
    }

    function cancelIdle() {
      if (idleRaf) {
        cancelAnimationFrame(idleRaf);
        idleRaf = 0;
      }
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = 0;
      }
    }

    function resize() {
      if (state.disposed) return;
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      if (!w || !h) return;
      coverW = targetCover.offsetWidth;
      coverH = targetCover.offsetHeight;
      contentHeight = coverGrid?.offsetHeight || h;
      contentCenter = (coverGrid?.offsetTop || 0) + contentHeight / 2;
      if (w !== stageW || h !== stageH) {
        stageW = w;
        stageH = h;
        camera.aspect = w / h;
        const aspect = clamp(camera.aspect, 1.5, 2.35);
        if (!dims || Math.abs(aspect - dims.aspect) > 0.012) buildChassis(aspect);
        // Preserve the opening shot's horizontal field of view on a tall phone.
        camera.fov = (360 / Math.PI) * Math.atan(Math.tan((BASE_FOV * Math.PI) / 360) * Math.max(1, aspect / camera.aspect));
        const maxDim = isSoftware ? 720 : 1280;
        const cap = Math.min(1, maxDim / Math.max(w, h));
        renderer.setSize(Math.round(w * cap), Math.round(h * cap), false);
        camera.updateProjectionMatrix();
      }
      renderFrame();
    }

    function renderFrame() {
      if (state.disposed || !dims || !lidPivot) return 0;
      const p = clamp(state.progress, 0, 1);

      if (p >= 0.988) {
        clearCoverTransform();
        if (!state.revealed) {
          state.revealed = true;
          document.documentElement.classList.remove('is-laptop-pending');
        }
        return 0;
      }

      if (!state.active) return 0;

      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTickMs) * 0.001));
      lastTickMs = now;
      const damp = 1 - Math.exp(-dt * 12);
      state.currHoverX += (state.hoverX - state.currHoverX) * damp;
      state.currHoverY += (state.hoverY - state.currHoverY) * damp;

      const tNow = (now - startClock) * 0.001;

      // Hinge opens ~54 deg -> 98 deg -> 90 deg perpendicular square
      let lidRx;
      if (p < 0.44) {
        const t = easeInOut(p / 0.44);
        lidRx = 0.64 + (-0.14 - 0.64) * t;
      } else {
        const t = easeInOut(clamp((p - 0.44) / 0.42, 0, 1));
        lidRx = -0.14 * (1 - t);
      }
      lidPivot.rotation.x = lidRx;
      if (crest) crest.group.visible = p < 0.30;

      const fovRad = (camera.fov * Math.PI) / 180;
      const vHalfTan = Math.tan(fovRad * 0.5);
      const hHalfTan = vHalfTan * camera.aspect;
      const exactDistH = (dims.scrH * 0.5) / vHalfTan;
      const exactDistW = (dims.scrW * 0.5) / hHalfTan;
      const fillDist = Math.min(exactDistH, exactDistW);

      // Frame full workstation chassis + lid safely below floating masthead and above HUD
      const fitDistW = (dims.lidW * 0.68) / hHalfTan;
      const fitDistH = (dims.lidH * 0.80) / vHalfTan;
      const startDist = Math.max(fitDistW, fitDistH, 4.45);

      const aimMid = easeOut(clamp(p / 0.46, 0, 1));
      const zoomT = easeInOut(clamp((p - 0.40) / 0.56, 0, 1));
      const hoverFade = clamp(1 - (p - 0.24) / 0.36, 0, 1);
      const idleFade = clamp(1 - (p - 0.14) / 0.44, 0, 1);

      // Gentle ambient diagonal float & tilt
      const driftX = Math.sin(tNow * 0.68) * 0.095 * idleFade;
      const driftY = Math.cos(tNow * 0.92) * 0.056 * idleFade;
      const driftRotY = Math.sin(tNow * 0.58) * 0.105 * idleFade;
      const driftRotX = Math.cos(tNow * 0.80) * 0.044 * idleFade;
      const driftRotZ = Math.sin(tNow * 0.50) * 0.022 * idleFade;

      root.position.set(driftX, driftY, 0);
      root.rotation.set(
        driftRotX + state.currHoverY * -0.045 * hoverFade,
        driftRotY + state.currHoverX * 0.14 * hoverFade,
        driftRotZ
      );

      const startPos = [dims.lidW * 0.18, dims.lidH * 0.72, startDist];
      const midPos = [-dims.lidW * 0.02, dims.lidH * 0.60, startDist * 0.64];
      const endPos = [0, BASE_H + 0.008 + dims.scrCy, dims.hingeZ + 0.015 + fillDist];

      let cx = startPos[0] + (midPos[0] - startPos[0]) * aimMid;
      let cy = startPos[1] + (midPos[1] - startPos[1]) * aimMid;
      let cz = startPos[2] + (midPos[2] - startPos[2]) * aimMid;

      cx = cx + (endPos[0] - cx) * zoomT + state.currHoverX * 0.28 * hoverFade;
      cy = cy + (endPos[1] - cy) * zoomT + state.currHoverY * 0.14 * hoverFade;
      cz = cz + (endPos[2] - cz) * zoomT;

      const targetStart = [0, BASE_H + dims.lidH * 0.44, -0.02];
      const targetEnd = [0, BASE_H + 0.008 + dims.scrCy, dims.hingeZ + 0.015];
      const aimT = easeOut(clamp(p / 0.72, 0, 1));
      const tx = targetStart[0] + (targetEnd[0] - targetStart[0]) * aimT;
      const ty = targetStart[1] + (targetEnd[1] - targetStart[1]) * aimT;
      const tz = targetStart[2] + (targetEnd[2] - targetStart[2]) * aimT;

      camera.position.set(cx, cy, cz);
      camera.lookAt(tx, ty, tz);

      keyLight.position.x = 2.8 - p * 1.4;

      // Update world matrices synchronously BEFORE projecting corners so DOM matches WebGL 1:1
      const glStart = performance.now();
      camera.updateMatrixWorld(true);
      root.updateMatrixWorld(true);
      renderer.render(scene, camera);
      const glCost = performance.now() - glStart;
      state.slowFrameMs = glCost;

      // One uniform scale keeps type and portrait in proportion. Initially crop to
      // the physical bezel; by the end, the visible stage maps 1:1 to the real page.
      const sx = dims.scrW / stageW;
      const sy = dims.scrH / stageH;
      const portrait = stageW < stageH;
      const initialScale = portrait ? Math.min(sx, dims.scrH / (contentHeight + 24)) : Math.max(sx, sy);
      const scale = initialScale + (Math.min(sx, sy) - initialScale) * zoomT;
      const centerY = portrait ? contentCenter + (stageH / 2 - contentCenter) * zoomT : stageH / 2;
      const quad = screenUV.map(([u, v]) => {
        projVec.set((u * coverW - stageW / 2) * scale, dims.scrCy + (centerY - v * coverH) * scale, 0.015)
          .applyMatrix4(lidPivot.matrixWorld).project(camera);
        return [
          (projVec.x * 0.5 + 0.5) * stageW,
          (-projVec.y * 0.5 + 0.5) * stageH,
        ];
      });

      const m = solveScreenMatrix3d(coverW, coverH, quad);
      if (m) {
        const edgeFade = 1 - easeInOut(clamp((p - 0.62) / 0.35, 0, 1));
        const insetX = (stageW - dims.scrW / scale) / 2;
        const halfH = dims.scrH / (2 * scale);
        const clips = [centerY - halfH, coverW - stageW + insetX, coverH - centerY - halfH, insetX];
        const nextClip = clips.some((x) => x > 0.1)
          ? `inset(${clips.map((x) => `${Math.max(0, x).toFixed(2)}px`).join(' ')})`
          : '';
        const nextRadius = edgeFade > 0.02 ? `${(14 * edgeFade).toFixed(1)}px` : '';
        const nextShadow = edgeFade > 0.02
          ? `inset 0 0 0 1px rgba(255,255,255,${(0.16 * edgeFade).toFixed(3)}), 0 18px 46px rgba(6,10,22,${(0.45 * edgeFade).toFixed(3)})`
          : '';

        if (!willChangeOn) {
          targetCover.style.willChange = 'transform';
          willChangeOn = true;
        }
        if (nextClip !== prevClip) {
          targetCover.style.clipPath = nextClip;
          prevClip = nextClip;
        }
        if (m !== prevTransform) {
          targetCover.style.transform = m;
          prevTransform = m;
        }
        if (nextRadius !== prevRadius) {
          targetCover.style.borderRadius = nextRadius;
          prevRadius = nextRadius;
        }
        if (nextShadow !== prevShadow) {
          targetCover.style.boxShadow = nextShadow;
          prevShadow = nextShadow;
        }
      }

      if (!state.revealed) {
        state.revealed = true;
        document.documentElement.classList.remove('is-laptop-pending');
      }
      return glCost;
    }

    let lastLoopMs = 0;
    function loopIdle() {
      idleRaf = 0;
      idleTimer = 0;
      if (state.disposed || !state.active || document.hidden || state.progress >= 0.988) return;
      const now = performance.now();
      const elapsed = lastLoopMs ? now - lastLoopMs : 16;
      lastLoopMs = now;
      const cost = renderFrame();
      if (state.progress >= 0.60) return;

      // Full native rAF speed on hardware GPUs; adaptive breather on software rasterizers
      // when end-to-end frame turnaround indicates CPU contention.
      if (isSoftware && (cost > 18 || elapsed > 36)) {
        idleTimer = setTimeout(() => {
          idleTimer = 0;
          if (!state.disposed && state.active && !document.hidden && state.progress < 0.60) {
            idleRaf = requestAnimationFrame(loopIdle);
          }
        }, 160);
      } else {
        idleRaf = requestAnimationFrame(loopIdle);
      }
    }

    function ensureIdleLoop() {
      if (idleRaf || idleTimer || state.disposed || !state.active || document.hidden || state.progress >= 0.60) return;
      idleRaf = requestAnimationFrame(loopIdle);
    }

    const onVisibilityChange = () => {
      if (document.hidden) cancelIdle();
      else ensureIdleLoop();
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
      if (state.progress < 0.60) {
        if (!idleRaf && !hoverRaf) {
          hoverRaf = requestAnimationFrame(() => {
            hoverRaf = 0;
            ensureIdleLoop();
          });
        }
      } else if (!hoverRaf) {
        hoverRaf = requestAnimationFrame(() => {
          hoverRaf = 0;
          renderFrame();
        });
      }
    };

    const onPointerLeave = () => {
      state.hoverX = 0;
      state.hoverY = 0;
      if (state.progress >= 0.60 && !hoverRaf) {
        hoverRaf = requestAnimationFrame(() => {
          hoverRaf = 0;
          renderFrame();
        });
      }
    };

    portalEl.addEventListener('pointermove', onPointerMove, { passive: true });
    portalEl.addEventListener('pointerleave', onPointerLeave, { passive: true });

    // Synchronous initial paint locks the hero screen into the 3D bezel right away
    resize();

    // Start ambient sway after initial paint; wait briefly on software GL so TTI settles
    idleTimer = setTimeout(() => {
      idleTimer = 0;
      ensureIdleLoop();
    }, isSoftware ? 450 : 120);

    return {
      setProgress(p) {
        state.progress = p;
        // Cancel passive delay timer on user scroll and lock 1:1 with the current frame
        if (idleTimer) {
          clearTimeout(idleTimer);
          idleTimer = 0;
        }
        renderFrame();
        if (p < 0.60) ensureIdleLoop();
      },
      setActive(on) {
        if (state.active === Boolean(on)) return;
        state.active = Boolean(on);
        if (state.active) {
          renderFrame();
          ensureIdleLoop();
        } else {
          cancelIdle();
        }
      },
      dispose() {
        state.disposed = true;
        cancelIdle();
        if (hoverRaf) {
          cancelAnimationFrame(hoverRaf);
          hoverRaf = 0;
        }
        document.documentElement.classList.remove('is-laptop-pending');
        clearCoverTransform();
        document.removeEventListener('visibilitychange', onVisibilityChange);
        ro.disconnect();
        portalEl.removeEventListener('pointermove', onPointerMove);
        portalEl.removeEventListener('pointerleave', onPointerLeave);
        disposeChassis();
        baseDisposables.forEach((d) => d?.dispose?.());
        renderer.dispose();
      },
    };
  };

  // Early boot during `defer` load before GSAP/ScrollTrigger settles
  try {
    const gate = document.querySelector('.laptop-gate');
    const cover = document.querySelector('.cover');
    const motionPref = localStorage.getItem('portfolio-motion');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const atTop = (!location.hash || location.hash === '#top') && window.scrollY <= 40;
    let routeReturning = false;
    try { routeReturning = Boolean(sessionStorage.getItem('kl-route-transition')); } catch {}
    if (gate && cover && !reduced && motionPref !== 'off' && atTop && !routeReturning) {
      window.__bootLaptopIntro = window.createLaptopIntro(gate, cover);
    }
  } catch { /* motion.js initializes normally */ }
})();
