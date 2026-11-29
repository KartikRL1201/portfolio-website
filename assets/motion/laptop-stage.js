// Procedural "KL Precision Workstation" 3D intro stage powered by vendored KLThree.
// Uses power-of-two non-mipmapped LinearFilter CanvasTexture (immune to Linux/Mesa
// sRGB NPOT mipmap black-texture bugs), renders exact Hero artwork + cutout once on
// load/font-ready, and runs a smooth scroll/visibility-gated ambient float loop.
(() => {
  const BASE_W = 2.94;
  const BASE_D = 1.98;
  const BASE_H = 0.088;
  const LID_W = 2.94;
  const LID_H = 1.88;
  const HINGE_Z = -BASE_D * 0.5 + 0.085;
  const SCR_W = 2.74;
  const SCR_H = 1.66;
  const SCR_CY = LID_H * 0.515;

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

  function wrapLines(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function roundRectPath(g, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    g.beginPath();
    g.moveTo(x + rad, y);
    g.lineTo(x + w - rad, y);
    g.quadraticCurveTo(x + w, y, x + w, y + rad);
    g.lineTo(x + w, y + h - rad);
    g.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    g.lineTo(x + rad, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - rad);
    g.lineTo(x, y + rad);
    g.quadraticCurveTo(x, y, x + rad, y);
    g.closePath();
  }

  function drawHeroScreen(canvas, { plotImg, cutoutImg } = {}) {
    const g = canvas.getContext('2d');
    if (!g) return;

    // Virtual 1280x776 Hero coordinate space mapped onto safe 1024x512 POT backing canvas
    const w = 1280;
    const h = 776;
    g.save();
    g.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);

    // 1. Exact Cobalt Hero background (#244fe4) & ambient warm glow
    g.fillStyle = '#244fe4';
    g.fillRect(0, 0, w, h);

    const spot = g.createRadialGradient(w * 0.66, h * 0.46, 16, w * 0.66, h * 0.46, w * 0.44);
    spot.addColorStop(0, 'rgba(250, 204, 21, 0.14)');
    spot.addColorStop(1, 'rgba(36, 79, 228, 0)');
    g.fillStyle = spot;
    g.fillRect(0, 0, w, h);

    const padX = w * 0.052;
    const rightCx = w * 0.725;
    const rightCy = h * 0.52;
    const portraitH = h * 0.68;
    const oScale = (portraitH * 1.12) / 540;
    const ox = rightCx + (305 - 300) * oScale;
    const oy = rightCy + (298 - 270) * oScale;

    // Always draw crisp yellow disc natively in 2D canvas as bedrock beneath SVG plot
    g.fillStyle = '#facc15';
    g.beginPath();
    g.arc(ox, oy, 186 * oScale, 0, Math.PI * 2);
    g.fill();

    // Overlay SVG plot if available (safe across SVG privacy modes)
    try {
      if (plotImg && plotImg.complete && plotImg.naturalWidth > 0) {
        const ph = portraitH * 1.08;
        const pw = ph * (600 / 540);
        g.drawImage(plotImg, rightCx - pw * 0.5, rightCy - ph * 0.5, pw, ph);
      }
    } catch {}

    // Concentric dashed register + yellow orbit bead matching .orbit-signal
    g.save();
    g.translate(ox, oy);
    g.scale(oScale, oScale);
    g.strokeStyle = 'rgba(255, 244, 204, 0.85)';
    g.lineWidth = 4;
    g.setLineDash([1.2, 11.4]);
    g.beginPath();
    g.arc(0, 0, 198, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = '#ffe173';
    g.lineWidth = 2.4;
    g.setLineDash([84, 158, 38, 210]);
    g.beginPath();
    g.arc(0, 0, 208, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);

    g.rotate((-31 * Math.PI) / 180);
    g.strokeStyle = '#fff7ce';
    g.lineWidth = 2.2;
    g.beginPath();
    g.ellipse(0, 0, 257, 96, 0, -0.36, 0.96);
    g.stroke();

    const bx = Math.cos(-0.2) * 257;
    const by = Math.sin(-0.2) * 96;
    g.save();
    g.translate(bx, by);
    g.rotate((31 * Math.PI) / 180);
    g.strokeStyle = '#fff7ce';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(0, 0, 17, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#fff7ce';
    g.beginPath();
    g.arc(0, 0, 12, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#1c3991';
    g.font = '600 12px "JetBrains Mono", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('01', 0, 1);
    g.restore();
    g.restore();

    // Kartik portrait cutout
    try {
      if (cutoutImg && cutoutImg.complete && cutoutImg.naturalWidth > 0) {
        const ch = portraitH * 0.98;
        const cw = ch * (422 / 571);
        g.drawImage(cutoutImg, rightCx - cw * 0.52, rightCy - portraitH * 0.48, cw, ch);
      }
    } catch {}

    // Floating white location pill
    g.save();
    g.translate(rightCx + portraitH * 0.34, rightCy + portraitH * 0.39);
    g.rotate((-5 * Math.PI) / 180);
    g.fillStyle = '#fffdf5';
    roundRectPath(g, -74, -18, 148, 36, 18);
    g.fill();
    g.fillStyle = '#17191e';
    g.font = '700 13px "Onest", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Bengaluru, India', 6, 1);
    g.restore();

    // 3. Left Hero Display Heading, Copy & CTAs matching .cover-copy
    const copyY = h * 0.38;
    g.fillStyle = '#ffffff';
    g.font = '800 104px "Bricolage Grotesque", system-ui, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillText('Kartik', padX, copyY);
    g.fillText('Latthe', padX, copyY + 96);

    const lattheW = g.measureText('Latthe').width;
    g.fillStyle = '#facc15';
    g.fillText('.', padX + lattheW + 2, copyY + 96);

    g.fillStyle = '#f3f6ff';
    g.font = '400 19px "Onest", system-ui, sans-serif';
    const introText = 'I’m a computer science student in Bengaluru focused on software development, backend engineering, and machine learning — turning models and APIs into complete apps.';
    const lines = wrapLines(g, introText, w * 0.42);
    lines.forEach((line, i) => {
      g.fillText(line, padX, copyY + 144 + i * 28);
    });

    // Primary Paper Pill CTA + Download CV underline link
    const btnY = copyY + 144 + lines.length * 28 + 26;
    g.fillStyle = '#ffffff';
    roundRectPath(g, padX, btnY, 206, 48, 24);
    g.fill();
    g.fillStyle = '#17191e';
    g.font = '700 14.5px "Onest", system-ui, sans-serif';
    g.textBaseline = 'middle';
    g.fillText('Explore notebook  ↓', padX + 24, btnY + 24);

    g.fillStyle = '#ffffff';
    g.font = '600 14.5px "Onest", system-ui, sans-serif';
    g.fillText('Download CV  ↓', padX + 234, btnY + 24);
    g.fillRect(padX + 234, btnY + 35, 114, 1.5);

    g.restore();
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

  function buildKeyboardDeckShapes(T) {
    const keyShapes = [];
    const escShapes = [];
    const klShapes = [];

    const wellW = 2.38;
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
    let cursorY = 0.72;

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

  window.createLaptopIntro = function createLaptopIntro(stage) {
    const T = window.KLThree;
    const canvas = stage?.querySelector('.laptop-canvas');
    if (!stage || !canvas || !T) return null;

    let renderer = null;
    try {
      renderer = new T.WebGLRenderer({
        canvas,
        alpha: false,
        antialias: true,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return null;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    const scene = new T.Scene();
    scene.background = new T.Color(0x131a30);
    const camera = new T.PerspectiveCamera(34, 16 / 9, 0.08, 30);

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
    const disposables = [shellMat, trimMat, wellMat, keyMat, escMat, klKeyMat, padMat, bezelMat];

    // 1. Machined lower unibody chassis
    const baseShape = roundedRectShape(T, -BASE_W * 0.5, -BASE_D * 0.5, BASE_W, BASE_D, 0.11);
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
    root.add(baseMesh);
    disposables.push(baseGeo);

    // 2. Recessed keyboard cavity & 62 physical chamfered keycaps
    const { keyShapes, escShapes, klShapes, wellW, wellD } = buildKeyboardDeckShapes(T);
    const wellShape = roundedRectShape(T, -wellW * 0.5 - 0.04, -0.18, wellW + 0.08, wellD + 0.02, 0.04);
    const wellGeo = new T.ExtrudeGeometry(wellShape, { depth: 0.012, bevelEnabled: false, curveSegments: 3 });
    const wellMesh = new T.Mesh(wellGeo, wellMat);
    wellMesh.rotation.x = -Math.PI * 0.5;
    wellMesh.position.y = BASE_H - 0.008;
    root.add(wellMesh);
    disposables.push(wellGeo);

    const keyExtrude = { depth: 0.018, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1, curveSegments: 2 };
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
      root.add(mesh);
      disposables.push(geo);
    });

    // 3. Glass haptic trackpad
    const padShape = roundedRectShape(T, -0.58, -0.86, 1.16, 0.62, 0.04);
    const padGeo = new T.ExtrudeGeometry(padShape, { depth: 0.007, bevelEnabled: false, curveSegments: 3 });
    const padMesh = new T.Mesh(padGeo, padMat);
    padMesh.rotation.x = -Math.PI * 0.5;
    padMesh.position.y = BASE_H;
    root.add(padMesh);
    disposables.push(padGeo);

    // 4. Dual barrel hinges
    const hingeProfile = makeCircleShape(T, 0, 0, 0.036);
    const hingeGeo = new T.ExtrudeGeometry(hingeProfile, { depth: 0.42, bevelEnabled: false, curveSegments: 8 });
    [-0.95, 0.53].forEach((hx) => {
      const hm = new T.Mesh(hingeGeo, trimMat);
      hm.rotation.y = Math.PI * 0.5;
      hm.position.set(hx, BASE_H + 0.006, HINGE_Z);
      root.add(hm);
    });
    disposables.push(hingeGeo);

    // 5. Floor contact shadow
    const shadowTex = window.KLStampFactory?.makeContactShadowTexture?.(T);
    if (shadowTex) {
      const shGeo = new T.PlaneGeometry(4.6, 3.2);
      const shMat = new T.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.85, depthWrite: false });
      const shMesh = new T.Mesh(shGeo, shMat);
      shMesh.rotation.x = -Math.PI * 0.5;
      shMesh.position.set(0, -0.02, 0.12);
      root.add(shMesh);
      disposables.push(shGeo, shMat, shadowTex);
    }

    // 6. Articulated Display Lid Pivot
    const lidPivot = new T.Group();
    lidPivot.position.set(0, BASE_H + 0.008, HINGE_Z);
    root.add(lidPivot);

    const lidShape = roundedRectShape(T, -LID_W * 0.5, 0, LID_W, LID_H, 0.10);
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
    lidPivot.add(lidMesh);
    disposables.push(lidGeo);

    let crest = null;
    if (window.KLStampFactory?.createStampGroup) {
      crest = window.KLStampFactory.createStampGroup(T, { depth: 0.08, bevelThickness: 0.012, bevelSize: 0.01 });
      crest.group.scale.setScalar(0.19);
      crest.group.rotation.y = Math.PI;
      crest.group.position.set(0, LID_H * 0.53, -0.044);
      lidPivot.add(crest.group);
      disposables.push(crest);
    }

    const bezelShape = roundedRectShape(T, -LID_W * 0.482, 0.048, LID_W * 0.964, LID_H - 0.09, 0.05);
    const bezelGeo = new T.ExtrudeGeometry(bezelShape, { depth: 0.008, bevelEnabled: false, curveSegments: 3 });
    const bezelMesh = new T.Mesh(bezelGeo, bezelMat);
    bezelMesh.position.z = -0.004;
    lidPivot.add(bezelMesh);
    disposables.push(bezelGeo);

    // Strict Power-of-Two (1024x512) non-mipmapped LinearFilter texture avoids Linux/Mesa SRGB black-texture bug
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 1024;
    screenCanvas.height = 512;
    const screenTex = new T.CanvasTexture(screenCanvas);
    screenTex.generateMipmaps = false;
    screenTex.minFilter = 1006; // LinearFilter
    screenTex.magFilter = 1006; // LinearFilter
    screenTex.wrapS = 1001;     // ClampToEdgeWrapping
    screenTex.wrapT = 1001;     // ClampToEdgeWrapping
    screenTex.colorSpace = T.SRGBColorSpace;

    const screenMat = new T.MeshBasicMaterial({ map: screenTex, toneMapped: false, color: 0xffffff });
    const screenGeo = new T.PlaneGeometry(SCR_W, SCR_H);
    const screenMesh = new T.Mesh(screenGeo, screenMat);
    screenMesh.position.set(0, SCR_CY, 0.015);
    lidPivot.add(screenMesh);
    disposables.push(screenGeo, screenMat, screenTex);

    const domCutout = document.querySelector('.portrait .cutout');
    const domPlot = document.querySelector('.portrait .plot');
    const assets = {
      plotImg: domPlot || new Image(),
      cutoutImg: domCutout || new Image(),
    };
    const state = { progress: 0, hoverX: 0, hoverY: 0, active: true, disposed: false };
    const startClock = performance.now();
    let idleRaf = 0;

    function rebuildScreenTexture() {
      if (state.disposed) return;
      drawHeroScreen(screenCanvas, assets);
      screenTex.needsUpdate = true;
      renderFrame();
    }

    if (!assets.plotImg.src) assets.plotImg.src = 'assets/portrait-plot.svg';
    if (!assets.cutoutImg.src) assets.cutoutImg.src = 'assets/kartik-cutout.webp';
    assets.plotImg.addEventListener('load', rebuildScreenTexture);
    assets.cutoutImg.addEventListener('load', rebuildScreenTexture);
    assets.plotImg.decode?.().then(rebuildScreenTexture).catch(() => {});
    assets.cutoutImg.decode?.().then(rebuildScreenTexture).catch(() => {});
    drawHeroScreen(screenCanvas, assets);
    screenTex.needsUpdate = true;

    const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const easeOut = (t) => 1 - Math.pow(1 - t, 3);
    const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

    let lastW = 0;
    let lastH = 0;
    function resize() {
      if (state.disposed) return;
      const r = stage.getBoundingClientRect();
      const rawW = Math.max(240, Math.round(r.width));
      const rawH = Math.max(200, Math.round(r.height));
      const capScale = Math.min(1, 1180 / rawW);
      const w = Math.round(rawW * capScale);
      const h = Math.round(rawH * capScale);
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      renderer.setSize(w, h, false);
      camera.aspect = rawW / rawH;
      camera.updateProjectionMatrix();
      renderFrame();
    }

    function renderFrame() {
      if (state.disposed || !state.active) return;
      const p = clamp(state.progress, 0, 1);
      const tNow = (performance.now() - startClock) * 0.001;

      let lidRx;
      if (p < 0.44) {
        const t = easeInOut(p / 0.44);
        lidRx = 0.96 + (-0.18 - 0.96) * t;
      } else {
        const t = easeInOut(clamp((p - 0.44) / 0.42, 0, 1));
        lidRx = -0.18 * (1 - t);
      }
      lidPivot.rotation.x = lidRx;
      if (crest) crest.group.visible = p < 0.34;

      const fovRad = (camera.fov * Math.PI) / 180;
      const exactDistH = (SCR_H * 0.5) / Math.tan(fovRad * 0.5);
      const exactDistW = (SCR_W * 0.5) / (Math.tan(fovRad * 0.5) * camera.aspect);
      const fillDist = Math.min(exactDistH, exactDistW) * 0.94;

      const aimMid = easeOut(clamp(p / 0.46, 0, 1));
      const zoomT = easeInOut(clamp((p - 0.40) / 0.52, 0, 1));
      const hoverFade = clamp(1 - (p - 0.24) / 0.36, 0, 1);
      const idleFade = clamp(1 - (p - 0.14) / 0.44, 0, 1);

      // Gentle ambient diagonal float & tilt even when visitor does not move pointer
      const driftX = Math.sin(tNow * 0.68) * 0.085 * idleFade;
      const driftY = Math.cos(tNow * 0.92) * 0.052 * idleFade;
      const driftRotY = Math.sin(tNow * 0.58) * 0.105 * idleFade;
      const driftRotX = Math.cos(tNow * 0.80) * 0.042 * idleFade;
      const driftRotZ = Math.sin(tNow * 0.50) * 0.022 * idleFade;

      root.position.set(driftX, driftY, 0);
      root.rotation.set(
        driftRotX + state.hoverY * -0.045 * hoverFade,
        driftRotY + state.hoverX * 0.14 * hoverFade,
        driftRotZ
      );

      const startPos = [0.68, 1.42, 3.84];
      const midPos = [-0.08, 1.24, 2.86];
      const endPos = [0, BASE_H + 0.008 + SCR_CY, HINGE_Z + 0.015 + fillDist];

      let cx = startPos[0] + (midPos[0] - startPos[0]) * aimMid;
      let cy = startPos[1] + (midPos[1] - startPos[1]) * aimMid;
      let cz = startPos[2] + (midPos[2] - startPos[2]) * aimMid;

      cx = cx + (endPos[0] - cx) * zoomT + state.hoverX * 0.28 * hoverFade;
      cy = cy + (endPos[1] - cy) * zoomT + state.hoverY * 0.14 * hoverFade;
      cz = cz + (endPos[2] - cz) * zoomT;

      const targetStart = [0, 0.36, -0.05];
      const targetEnd = [0, BASE_H + 0.008 + SCR_CY, HINGE_Z + 0.015];
      const aimT = clamp(p / 0.72, 0, 1);
      const tx = targetStart[0] + (targetEnd[0] - targetStart[0]) * aimT;
      const ty = targetStart[1] + (targetEnd[1] - targetStart[1]) * aimT;
      const tz = targetStart[2] + (targetEnd[2] - targetStart[2]) * aimT;

      camera.position.set(cx, cy, cz);
      camera.lookAt(tx, ty, tz);

      keyLight.position.x = 2.8 - p * 1.4;
      renderer.render(scene, camera);
    }

    function loopIdle() {
      idleRaf = 0;
      if (state.disposed || !state.active || document.hidden || state.progress >= 0.96) return;
      renderFrame();
      idleRaf = requestAnimationFrame(loopIdle);
    }

    function ensureIdleLoop() {
      if (!idleRaf && !state.disposed && state.active && !document.hidden && state.progress < 0.96) {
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

    const onPointerMove = (e) => {
      if (e.pointerType !== 'mouse' || !state.active || state.progress > 0.75) return;
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      state.hoverX = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      state.hoverY = clamp(-(((e.clientY - r.top) / r.height) * 2 - 1), -1, 1);
    };

    const onPointerLeave = () => {
      state.hoverX = 0;
      state.hoverY = 0;
    };

    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointerleave', onPointerLeave);
    document.fonts?.ready?.then(rebuildScreenTexture);
    resize();
    ensureIdleLoop();

    return {
      setProgress(p) {
        state.progress = p;
        if (p < 0.96) {
          ensureIdleLoop();
        } else {
          renderFrame();
        }
      },
      setActive(on) {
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
        cancelAnimationFrame(idleRaf);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        ro.disconnect();
        stage.removeEventListener('pointermove', onPointerMove);
        stage.removeEventListener('pointerleave', onPointerLeave);
        assets.plotImg.removeEventListener('load', rebuildScreenTexture);
        assets.cutoutImg.removeEventListener('load', rebuildScreenTexture);
        disposables.forEach((d) => d?.dispose?.());
        renderer?.dispose?.();
      },
    };
  };
})();
