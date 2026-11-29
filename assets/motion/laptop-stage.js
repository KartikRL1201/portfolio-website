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
  const IS_HTTP_ORIGIN = /^https?:$/.test(window.location.protocol);
  // Downsampled (190x257) data-URI portrait used strictly on non-HTTP origins (e.g. file://)
  // so WebGL texSubImage2D never encounters a tainted file:// canvas.
  const SAFE_CUTOUT_URI =
    'data:image/webp;base64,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';

  function isSafeCanvasImage(img) {
    if (!img || !img.complete || img.naturalWidth <= 0) return false;
    const src = img.currentSrc || img.src || '';
    if (src.startsWith('data:')) return true;
    return IS_HTTP_ORIGIN;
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

    // Subtle orbital ring + crosshair bedrock so file:// looks rich even before/without external SVG
    g.save();
    g.strokeStyle = 'rgba(250, 204, 21, 0.34)';
    g.lineWidth = Math.max(1.2, 2.2 * oScale);
    g.translate(rightCx, rightCy);
    g.rotate(-0.24);
    g.beginPath();
    g.ellipse(0, 0, 224 * oScale, 92 * oScale, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();

    // Overlay SVG plot if available and safe (never draw file:// URLs onto WebGL canvas)
    try {
      if (isSafeCanvasImage(plotImg)) {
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

    // Kartik portrait cutout (guarded against file:// origin canvas taint)
    try {
      if (isSafeCanvasImage(cutoutImg)) {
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

    const domCutout = IS_HTTP_ORIGIN ? document.querySelector('.portrait .cutout') : null;
    const domPlot = IS_HTTP_ORIGIN ? document.querySelector('.portrait .plot') : null;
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

    if (IS_HTTP_ORIGIN) {
      if (!assets.plotImg.src) assets.plotImg.src = 'assets/portrait-plot.svg';
      if (!assets.cutoutImg.src) assets.cutoutImg.src = 'assets/kartik-cutout.webp';
      assets.plotImg.addEventListener('load', rebuildScreenTexture);
      assets.cutoutImg.addEventListener('load', rebuildScreenTexture);
      assets.plotImg.decode?.().then(rebuildScreenTexture).catch(() => {});
      assets.cutoutImg.decode?.().then(rebuildScreenTexture).catch(() => {});
    } else {
      assets.cutoutImg.addEventListener('load', rebuildScreenTexture);
      assets.cutoutImg.src = SAFE_CUTOUT_URI;
      assets.cutoutImg.decode?.().then(rebuildScreenTexture).catch(() => {});
    }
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
