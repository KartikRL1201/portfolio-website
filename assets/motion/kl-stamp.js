// Precision 3D Notebook Sculptural Workbench powered by vendored KLThree.
// Keeps `window.KLStampFactory` intact for laptop-stage.js while rendering three
// distinct CNC/architectural 3D instruments for Notebook (`Study`, `Build`, `Practice`)
// with smooth idle harmonic motion, scroll-exploded depth, and drag-turret hand-offs.
(() => {
  const K_POINTS = [
    [9, 12], [15, 12], [15, 22], [23, 12], [31, 12],
    [20.3, 25], [28, 36], [20, 36], [15, 28], [15, 36], [9, 36],
  ];
  const L_POINTS = [
    [30, 12], [36, 12], [36, 30], [42, 30], [42, 36], [30, 36],
  ];

  function toShape(T, pts, offsetX, scale = 0.088) {
    const cx = 25.5;
    const cy = 24;
    const shape = new T.Shape();
    pts.forEach(([x, y], i) => {
      const px = (x + offsetX - cx) * scale;
      const py = (cy - y) * scale;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    });
    shape.closePath();
    return shape;
  }

  function createStampGroup(T, options = {}) {
    const depth = options.depth ?? 0.44;
    const bevelThickness = options.bevelThickness ?? 0.075;
    const bevelSize = options.bevelSize ?? 0.05;
    const scale = options.scale ?? 0.088;

    const faceMat = new T.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.28,
      metalness: 0.14,
    });
    const edgeMat = new T.MeshStandardMaterial({
      color: 0x244fe4,
      roughness: 0.22,
      metalness: 0.26,
    });

    const extrudeOpts = {
      depth,
      bevelEnabled: true,
      bevelThickness,
      bevelSize,
      bevelSegments: 2,
      curveSegments: 6,
    };

    const kGeo = new T.ExtrudeGeometry(toShape(T, K_POINTS, -0.75, scale), extrudeOpts);
    const lGeo = new T.ExtrudeGeometry(toShape(T, L_POINTS, 0.95, scale), extrudeOpts);
    const halfZ = (depth + bevelThickness * 2) * 0.5 - bevelThickness;
    kGeo.translate(0, 0, -halfZ);
    lGeo.translate(0, 0, -halfZ);

    const kMesh = new T.Mesh(kGeo, [faceMat, edgeMat]);
    const lMesh = new T.Mesh(lGeo, [faceMat, edgeMat]);

    const group = new T.Group();
    group.add(kMesh, lMesh);
    return {
      group,
      faceMat,
      edgeMat,
      dispose() {
        kGeo.dispose();
        lGeo.dispose();
        faceMat.dispose();
        edgeMat.dispose();
      },
    };
  }

  function makeContactShadowTexture(T) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 64, 12, 128, 64, 118);
    grad.addColorStop(0, 'rgba(18, 26, 54, 0.28)');
    grad.addColorStop(0.55, 'rgba(18, 26, 54, 0.11)');
    grad.addColorStop(1, 'rgba(18, 26, 54, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 128);
    return new T.CanvasTexture(c);
  }

  window.KLStampFactory = { createStampGroup, makeContactShadowTexture };

  // Procedural geometry helpers strictly using KLThree Shape + ExtrudeGeometry
  function makeRingGeometry(T, rOuter, rInner, depth, bevel = 0.012, segs = 24) {
    const outer = new T.Shape();
    outer.absarc(0, 0, rOuter, 0, Math.PI * 2, false);
    const inner = new T.Shape();
    inner.absarc(0, 0, rInner, 0, Math.PI * 2, true);
    outer.holes.push(inner);
    const geo = new T.ExtrudeGeometry(outer, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: Math.min(segs, 24),
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  }

  function makeChamferRectGeometry(T, w, h, depth, cut = 0.08, bevel = 0.012) {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const c = Math.min(cut, hw * 0.4, hh * 0.4);
    const s = new T.Shape();
    s.moveTo(-hw + c, -hh);
    s.lineTo(hw - c, -hh);
    s.lineTo(hw, -hh + c);
    s.lineTo(hw, hh - c);
    s.lineTo(hw - c, hh);
    s.lineTo(-hw + c, hh);
    s.lineTo(-hw, hh - c);
    s.lineTo(-hw, -hh + c);
    s.closePath();
    const geo = new T.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 1,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  }

  function makePolygonPrismGeometry(T, sides, radius, depth, bevel = 0.018) {
    const s = new T.Shape();
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
      const x = Math.cos(a) * radius;
      const y = Math.sin(a) * radius;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
    const geo = new T.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 1,
    });
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  }

  function makeStrutGeometry(T, length, width = 0.048) {
    return makeChamferRectGeometry(T, length, width, width, 0.008, 0.006);
  }

  function orientMeshBetween(mesh, a, b) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    mesh.position.set((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5);
    // X axis along (dx, dy, dz): Euler YZX / XYZ approximation cleanly aligns X to target vector
    const horiz = Math.hypot(dx, dz);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = Math.atan2(-dz, dx);
    mesh.rotation.z = Math.atan2(dy, horiz);
  }

  function buildSharedMaterials(T) {
    return {
      obsidian: new T.MeshStandardMaterial({ color: 0x161b29, roughness: 0.34, metalness: 0.72 }),
      titanium: new T.MeshStandardMaterial({ color: 0x3b4766, roughness: 0.28, metalness: 0.78 }),
      slateMetal: new T.MeshStandardMaterial({ color: 0x6f7d9c, roughness: 0.26, metalness: 0.72 }),
      cobalt: new T.MeshStandardMaterial({ color: 0x244fe4, roughness: 0.24, metalness: 0.32 }),
      brass: new T.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.42 }),
      ceramic: new T.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.38, metalness: 0.12 }),
    };
  }

  // Model 0 — Study: Monumental 4-Layer CNC Armillary Gyroscope + Milled KL Core
  function buildStudyAstrolabe(T, mats, disposables) {
    const group = new T.Group();

    const outerRingGeo = makeRingGeometry(T, 1.56, 1.40, 0.16, 0.015, 24);
    const outerStepGeo = makeRingGeometry(T, 1.41, 1.33, 0.06, 0.008, 24);
    const midRingGeo = makeRingGeometry(T, 1.24, 1.09, 0.12, 0.012, 24);
    const innerRingGeo = makeRingGeometry(T, 0.95, 0.84, 0.09, 0.010, 24);
    const reticleRingGeo = makeRingGeometry(T, 0.80, 0.74, 0.048, 0.007, 24);
    const clampGeo = makeChamferRectGeometry(T, 0.19, 0.088, 0.22, 0.018, 0.010);
    const tickGeo = makeChamferRectGeometry(T, 0.095, 0.032, 0.17, 0.008, 0.005);
    const smallPinGeo = makePolygonPrismGeometry(T, 8, 0.042, 0.11, 0.009);
    const pivotPinGeo = makePolygonPrismGeometry(T, 8, 0.078, 0.28, 0.014);
    const axleGeo = makeChamferRectGeometry(T, 0.046, 0.24, 0.046, 0.008, 0.006);
    disposables.push(
      outerRingGeo,
      outerStepGeo,
      midRingGeo,
      innerRingGeo,
      reticleRingGeo,
      clampGeo,
      tickGeo,
      smallPinGeo,
      pivotPinGeo,
      axleGeo
    );

    const outerGimbal = new T.Group();
    const outerMesh = new T.Mesh(outerRingGeo, [mats.titanium, mats.slateMetal]);
    const outerStepMesh = new T.Mesh(outerStepGeo, [mats.slateMetal, mats.ceramic]);
    outerGimbal.add(outerMesh, outerStepMesh);

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const isCardinal = i % 6 === 0;
      const isMinorMajor = i % 3 === 0;
      if (isCardinal) {
        const clamp = new T.Mesh(clampGeo, mats.brass);
        clamp.position.set(Math.cos(a) * 1.49, Math.sin(a) * 1.49, 0);
        clamp.rotation.z = a;
        const cap = new T.Mesh(smallPinGeo, mats.cobalt);
        cap.position.set(Math.cos(a) * 1.56, Math.sin(a) * 1.56, 0);
        cap.rotation.z = a;
        outerGimbal.add(clamp, cap);
      } else {
        const tick = new T.Mesh(tickGeo, isMinorMajor ? mats.brass : mats.slateMetal);
        const rad = isMinorMajor ? 1.57 : 1.55;
        tick.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
        tick.rotation.z = a;
        if (isMinorMajor) tick.scale.set(1.22, 1.15, 1.08);
        outerGimbal.add(tick);
      }
    }

    const midGimbal = new T.Group();
    const midMesh = new T.Mesh(midRingGeo, [mats.cobalt, mats.titanium]);
    midMesh.rotation.y = Math.PI * 0.5;
    midGimbal.add(midMesh);
    [-1.24, 1.24].forEach((py) => {
      const pin = new T.Mesh(pivotPinGeo, mats.brass);
      pin.position.set(0, py, 0);
      pin.rotation.x = Math.PI * 0.5;
      midGimbal.add(pin);
    });
    [-1.16, 1.16].forEach((pz) => {
      const collar = new T.Mesh(smallPinGeo, mats.titanium);
      collar.position.set(0, 0, pz);
      midGimbal.add(collar);
    });

    const innerGimbal = new T.Group();
    const innerMesh = new T.Mesh(innerRingGeo, [mats.ceramic, mats.slateMetal]);
    innerMesh.rotation.x = Math.PI * 0.34;
    innerGimbal.add(innerMesh);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dot = new T.Mesh(smallPinGeo, i % 2 === 0 ? mats.brass : mats.cobalt);
      dot.position.set(Math.cos(a) * 0.90, Math.sin(a) * Math.cos(Math.PI * 0.34) * 0.90, Math.sin(a) * Math.sin(Math.PI * 0.34) * 0.90);
      dot.scale.setScalar(0.55);
      innerGimbal.add(dot);
    }

    const reticleGimbal = new T.Group();
    const reticleMesh = new T.Mesh(reticleRingGeo, [mats.titanium, mats.obsidian]);
    reticleMesh.rotation.set(Math.PI * 0.18, Math.PI * 0.42, 0);
    reticleGimbal.add(reticleMesh);

    const coreStamp = createStampGroup(T, { depth: 0.24, bevelThickness: 0.042, bevelSize: 0.028, scale: 0.036 });
    [-0.42, 0.42].forEach((ay) => {
      const stem = new T.Mesh(axleGeo, mats.titanium);
      stem.position.set(0, ay, 0);
      stem.scale.set(0.85, 0.72, 0.85);
      coreStamp.group.add(stem);
    });
    coreStamp.group.rotation.y = -0.22;
    disposables.push(coreStamp);

    group.add(outerGimbal, midGimbal, innerGimbal, reticleGimbal, coreStamp.group);
    return {
      group,
      update(t, scrub, dragSpin) {
        outerGimbal.rotation.set(0.16 + Math.sin(t * 0.52) * 0.09, dragSpin * 0.65 + t * 0.18 + scrub * 0.32, Math.cos(t * 0.38) * 0.07);
        midGimbal.rotation.set(t * 0.30 + scrub * 1.15, 0.44 + t * 0.20, 0.14);
        innerGimbal.rotation.set(-t * 0.38, 0.28 - t * 0.24 + scrub * 0.55, t * 0.22);
        reticleGimbal.rotation.set(Math.sin(t * 0.6) * 0.28 + t * 0.24, -t * 0.32, Math.cos(t * 0.45) * 0.18);
        coreStamp.group.rotation.y = Math.sin(t * 0.68) * 0.42 + scrub * 0.9;
        coreStamp.group.position.y = Math.sin(t * 1.25) * 0.05;
      },
    };
  }

  // Model 1 — Build: Monumental 4-Tier CNC Compute Architecture Monolith + Orbital Gimbal Frame
  function buildComputeStack(T, mats, disposables) {
    const group = new T.Group();
    const frameRingGeo = makeRingGeometry(T, 1.62, 1.50, 0.08, 0.011, 24);
    const frameMesh = new T.Mesh(frameRingGeo, [mats.titanium, mats.cobalt]);
    frameMesh.rotation.set(0.55, -0.32, 0.14);
    group.add(frameMesh);

    const stackRoot = new T.Group();
    stackRoot.rotation.set(0.44, -0.56, 0.06);
    group.add(stackRoot);

    const slabGeo = makeChamferRectGeometry(T, 2.28, 1.72, 0.10, 0.22, 0.016);
    const chipGeo = makeChamferRectGeometry(T, 0.96, 0.72, 0.09, 0.09, 0.014);
    const finGeo = makeChamferRectGeometry(T, 1.88, 0.055, 0.105, 0.01, 0.008);
    const pinGeo = makeChamferRectGeometry(T, 0.065, 0.16, 0.05, 0.01, 0.006);
    const rodGeo = makePolygonPrismGeometry(T, 8, 0.052, 2.08, 0.010);
    const dieGeo = makePolygonPrismGeometry(T, 8, 0.34, 0.11, 0.016);
    const ringBadgeGeo = makeRingGeometry(T, 0.56, 0.45, 0.06, 0.011, 24);
    disposables.push(frameRingGeo, slabGeo, chipGeo, finGeo, pinGeo, rodGeo, dieGeo, ringBadgeGeo);

    // 4 vertical brass structural corner columns spanning full exploded deck
    [[-0.92, -0.66], [0.92, -0.66], [-0.92, 0.66], [0.92, 0.66]].forEach(([rx, rz]) => {
      const rod = new T.Mesh(rodGeo, mats.brass);
      rod.rotation.x = Math.PI * 0.5;
      rod.position.set(rx, 0, rz);
      stackRoot.add(rod);
    });

    const tiers = [];
    const baseOffsets = [-0.74, -0.25, 0.25, 0.74];

    // Tier 0: Cloud, Docker & Linux heavy CNC heatsink baseplate
    const t0 = new T.Group();
    const t0Slab = new T.Mesh(slabGeo, [mats.obsidian, mats.titanium]);
    t0Slab.rotation.x = Math.PI * 0.5;
    t0.add(t0Slab);
    for (let f = -4; f <= 4; f++) {
      const fin = new T.Mesh(finGeo, f % 2 === 0 ? mats.titanium : mats.slateMetal);
      fin.rotation.x = Math.PI * 0.5;
      fin.position.set(0, 0.085, f * 0.15);
      t0.add(fin);
    }
    tiers.push(t0);

    // Tier 1: Databases wafer (SQL, MySQL/PostGIS & MongoDB multi-silicon array)
    const t1 = new T.Group();
    const t1Slab = new T.Mesh(slabGeo, [mats.titanium, mats.slateMetal]);
    t1Slab.rotation.x = Math.PI * 0.5;
    t1.add(t1Slab);
    [-0.50, 0.50].forEach((dx, i) => {
      const die = new T.Mesh(chipGeo, i === 0 ? mats.cobalt : mats.ceramic);
      die.rotation.x = Math.PI * 0.5;
      die.scale.set(0.78, 0.88, 1.0);
      die.position.set(dx, 0.07, 0);
      t1.add(die);
    });
    const bridgeBar = new T.Mesh(finGeo, mats.brass);
    bridgeBar.rotation.x = Math.PI * 0.5;
    bridgeBar.scale.set(0.68, 0.75, 0.65);
    bridgeBar.position.set(0, 0.095, 0);
    t1.add(bridgeBar);
    tiers.push(t1);

    // Tier 2: FastAPI & Backend REST carrier in Electric Cobalt with perimeter gold IO array
    const t2 = new T.Group();
    const t2Slab = new T.Mesh(slabGeo, [mats.cobalt, mats.brass]);
    t2Slab.rotation.x = Math.PI * 0.5;
    t2.add(t2Slab);
    const centerBridge = new T.Mesh(chipGeo, mats.obsidian);
    centerBridge.rotation.x = Math.PI * 0.5;
    centerBridge.position.set(0, 0.07, 0);
    t2.add(centerBridge);
    for (let p = -5; p <= 5; p++) {
      const pin = new T.Mesh(pinGeo, mats.brass);
      pin.rotation.x = Math.PI * 0.5;
      pin.position.set(p * 0.16, 0.04, 0.84);
      t2.add(pin);
    }
    tiers.push(t2);

    // Tier 3: Top Neural ML Tensor core + dual concentric Cobalt calibration collar
    const t3 = new T.Group();
    const t3Slab = new T.Mesh(slabGeo, [mats.ceramic, mats.cobalt]);
    t3Slab.rotation.x = Math.PI * 0.5;
    t3.add(t3Slab);
    const tensorDie = new T.Mesh(dieGeo, mats.brass);
    tensorDie.rotation.x = Math.PI * 0.5;
    tensorDie.position.set(0, 0.09, 0);
    t3.add(tensorDie);
    const badge = new T.Mesh(ringBadgeGeo, mats.cobalt);
    badge.rotation.x = Math.PI * 0.5;
    badge.position.set(0, 0.09, 0);
    t3.add(badge);
    tiers.push(t3);

    tiers.forEach((tier, i) => {
      tier.position.y = baseOffsets[i];
      stackRoot.add(tier);
    });

    const tierWeights = [1, 1, 1, 1];
    const tierYBoost = [0, 0, 0, 0];

    return {
      group,
      update(t, scrub = 0, dragSpin = 0, lift = 0, focusTier = null) {
        const explode = 1 + Math.sin(t * 0.9) * 0.08 + lift * 0.34 + Math.abs(scrub) * 0.28 + (focusTier !== null ? 0.14 : 0);
        tiers.forEach((tier, i) => {
          const isFocus = focusTier === i;
          const targetScale = focusTier === null ? 1 : (isFocus ? 1.08 : 0.94);
          const targetBoost = isFocus ? 0.16 : 0;
          tierWeights[i] += (targetScale - tierWeights[i]) * 0.16;
          tierYBoost[i] += (targetBoost - tierYBoost[i]) * 0.16;
          tier.position.y = baseOffsets[i] * explode + tierYBoost[i];
          tier.scale.setScalar(tierWeights[i]);
        });
        stackRoot.rotation.y = -0.56 + Math.sin(t * 0.48) * 0.24 + dragSpin * 0.85 + (focusTier !== null ? (focusTier - 1.5) * 0.12 : 0);
        stackRoot.rotation.x = 0.44 + Math.cos(t * 0.52) * 0.08;
        frameMesh.rotation.z = 0.14 + t * 0.18 + scrub * 0.5;
        frameMesh.rotation.y = -0.32 + Math.sin(t * 0.35) * 0.12 + dragSpin * 0.35;
      },
    };
  }

  // Model 2 — Practice: Monumental 3D Algorithmic Constellation + Dual Orbital Meridians
  function buildAlgorithmGraph(T, mats, disposables) {
    const group = new T.Group();
    const graphRoot = new T.Group();
    group.add(graphRoot);

    const outerRingGeo = makeRingGeometry(T, 1.60, 1.50, 0.09, 0.012, 24);
    const midRingGeo = makeRingGeometry(T, 1.32, 1.25, 0.055, 0.008, 24);
    const rootNodeGeo = makePolygonPrismGeometry(T, 8, 0.27, 0.22, 0.028);
    const branchNodeGeo = makePolygonPrismGeometry(T, 6, 0.21, 0.17, 0.022);
    const leafNodeGeo = makePolygonPrismGeometry(T, 6, 0.16, 0.14, 0.018);
    const nodeCollarGeo = makeRingGeometry(T, 0.34, 0.29, 0.036, 0.006, 24);
    const pinGeo = makePolygonPrismGeometry(T, 8, 0.042, 0.10, 0.009);
    disposables.push(outerRingGeo, midRingGeo, rootNodeGeo, branchNodeGeo, leafNodeGeo, nodeCollarGeo, pinGeo);

    const orbitOuter = new T.Group();
    const orbitRingPlane = new T.Group();
    orbitRingPlane.rotation.set(1.12, 0.22, 0);
    const orbitRingMesh = new T.Mesh(outerRingGeo, [mats.titanium, mats.cobalt]);
    orbitRingPlane.add(orbitRingMesh);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const tick = new T.Mesh(pinGeo, i % 3 === 0 ? mats.brass : mats.slateMetal);
      tick.position.set(Math.cos(a) * 1.56, Math.sin(a) * 1.56, 0);
      tick.rotation.z = a;
      tick.scale.setScalar(0.75);
      orbitRingPlane.add(tick);
    }
    orbitOuter.add(orbitRingPlane);

    const orbitInner = new T.Mesh(midRingGeo, [mats.ceramic, mats.slateMetal]);
    orbitInner.rotation.set(-0.42, 0.85, 0.18);
    graphRoot.add(orbitOuter, orbitInner);

    const coords = [
      [0, 1.02, 0],          // 0: Root / Trees & Tries
      [-0.88, 0.22, 0.42],   // 1: Graphs & BFS/DFS
      [0.88, 0.22, -0.42],   // 2: Dynamic Programming
      [-1.18, -0.74, -0.26], // 3: Monotonic Stacks & Window
      [-0.40, -0.74, 0.82],  // 4: BST / Balanced Trees
      [0.40, -0.74, -0.82],  // 5: State Compression
      [1.18, -0.74, 0.26],   // 6: Prefix Tries & OOP
    ];
    const edges = [
      [0, 1], [0, 2],
      [1, 3], [1, 4],
      [2, 5], [2, 6],
      [1, 2], [4, 5],
    ];

    const focusClusters = {
      0: [0, 4, 6], // Trees & Tries
      1: [1, 0, 2, 3], // Graphs & Traversal
      2: [2, 5, 6], // Dynamic Programming
      3: [3, 1, 4], // Monotonic & Window
    };

    const nodeScales = coords.map(() => 1);
    const nodes = coords.map((pos, idx) => {
      const geo = idx === 0 ? rootNodeGeo : idx <= 2 ? branchNodeGeo : leafNodeGeo;
      const mat = idx === 0 ? mats.brass : idx <= 2 ? mats.cobalt : (idx % 2 === 0 ? mats.brass : mats.obsidian);
      const m = new T.Mesh(geo, [mat, mats.titanium]);
      m.position.set(pos[0], pos[1], pos[2]);
      if (idx === 0 || idx <= 2) {
        const collar = new T.Mesh(nodeCollarGeo, idx === 0 ? mats.cobalt : mats.brass);
        collar.rotation.x = Math.PI * 0.5;
        if (idx > 0) collar.scale.setScalar(0.76);
        m.add(collar);
      }
      graphRoot.add(m);
      return m;
    });

    edges.forEach(([ai, bi]) => {
      const a = coords[ai];
      const b = coords[bi];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const strutGeo = makeStrutGeometry(T, len, 0.042);
      disposables.push(strutGeo);
      const strut = new T.Mesh(strutGeo, (ai === 0 || bi === 2) ? mats.cobalt : mats.slateMetal);
      orientMeshBetween(strut, a, b);
      graphRoot.add(strut);
    });

    return {
      group,
      update(t, scrub, dragSpin, _lift = 0, focusIdx = null) {
        const cluster = focusIdx !== null && focusClusters[focusIdx] ? focusClusters[focusIdx] : null;
        graphRoot.rotation.y = t * 0.28 + dragSpin * 0.95 + (focusIdx !== null ? (focusIdx - 1.5) * 0.18 : 0);
        graphRoot.rotation.x = 0.14 + Math.sin(t * 0.6) * 0.08 + scrub * 0.25;
        orbitOuter.rotation.z = t * 0.26;
        orbitInner.rotation.y = -t * 0.34;
        nodes.forEach((n, idx) => {
          const tier = idx === 0 ? 0 : idx <= 2 ? 1 : 2;
          const pulse = 1 + Math.sin(t * 2.4 - tier * 1.1) * 0.07;
          const targetMul = cluster ? (cluster.includes(idx) ? 1.24 : 0.78) : 1;
          nodeScales[idx] += (targetMul - nodeScales[idx]) * 0.15;
          n.scale.setScalar(pulse * nodeScales[idx]);
          n.rotation.y = t * 0.52 * (idx % 2 === 0 ? 1 : -1);
          n.rotation.x = t * 0.32;
        });
      },
    };
  }

  window.createKLStamp = function createKLStamp(stage, { onSelect, onTelemetry } = {}) {
    if (!stage) return null;
    const canvas = stage.querySelector('.stamp-canvas');
    const T = window.KLThree;
    const POSES = [
      { ry: -0.26, rx: 0.14, rz: -0.04 }, // 0: Study
      { ry: 0.12, rx: 0.16, rz: 0.02 },   // 1: Build
      { ry: 0.34, rx: 0.12, rz: 0.04 },   // 2: Practice
    ];

    const state = {
      pos: 0,
      ry: POSES[0].ry,
      rx: POSES[0].rx,
      rz: POSES[0].rz,
      scrollSpin: 0,
      scrollPitch: 0,
      hoverY: 0,
      hoverX: 0,
      targetHoverY: 0,
      targetHoverX: 0,
      lift: 0,
      turretSpin: 0,
      focusTier: null,
    };
    let currentIdx = 0;
    let motionEnabled = true;
    let visible = false;
    let dirty = false;
    let raf = 0;
    let settleTween = null;
    let morphTween = null;
    const startClock = performance.now();
    const mouse = matchMedia('(hover: hover) and (pointer: fine)');

    let initialized = false;
    let prewarmTimer = 0;
    let renderer = null;
    let scene = null;
    let camera = null;
    let keyLight = null;
    let turret = null;
    let models = [];
    let mats = null;
    let shadowMesh = null;
    let shadowTex = null;
    let disposed = false;
    const disposables = [];

    function schedulePrewarm() {
      if (prewarmTimer || disposed) return;
      prewarmTimer = setTimeout(() => {
        prewarmTimer = 0;
        if (disposed || !renderer || !scene || !camera) return;
        const doWarm = () => {
          if (disposed || !renderer || !scene || !camera) return;
          stage._ensureModel?.(1);
          stage._ensureModel?.(2);
          renderer.compile?.(scene, camera);
          renderOnce();
        };
        if ('requestIdleCallback' in window) requestIdleCallback(doWarm, { timeout: 900 });
        else doWarm();
      }, 180);
    }

    function ensureWebGL() {
      if (initialized || disposed) return;
      initialized = true;
      if (T && canvas) {
        try {
          renderer = new T.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            preserveDrawingBuffer: false,
            powerPreference: 'high-performance',
          });
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
          renderer.outputColorSpace = T.SRGBColorSpace;
          renderer.toneMapping = 0;

          scene = new T.Scene();
          camera = new T.PerspectiveCamera(37, 1, 0.1, 30);
          camera.position.set(0, 0.08, 5.15);
          camera.lookAt(0, -0.02, 0);

          const hemi = new T.HemisphereLight(0xfffaf0, 0x243b7a, 1.5);
          keyLight = new T.DirectionalLight(0xfffdf8, 2.35);
          keyLight.position.set(3.2, 4.6, 5.2);
          const rim = new T.DirectionalLight(0x88b0ff, 1.55);
          rim.position.set(-4.2, 2.0, -2.8);
          const fill = new T.DirectionalLight(0xffffff, 0.65);
          fill.position.set(0, -2.4, 3.2);
          scene.add(hemi, keyLight, rim, fill);

          turret = new T.Group();
          turret.position.set(0, 0.06, 0);
          scene.add(turret);

          mats = buildSharedMaterials(T);
          Object.values(mats).forEach((m) => disposables.push(m));

          const modelBuilders = [buildStudyAstrolabe, buildComputeStack, buildAlgorithmGraph];
          models = [null, null, null];
          function getModel(idx) {
            if (!models[idx] && modelBuilders[idx] && T && mats && turret) {
              const built = modelBuilders[idx](T, mats, disposables);
              built.group.visible = idx === currentIdx;
              built.group.scale.setScalar(idx === currentIdx ? 1 : 0.001);
              turret.add(built.group);
              models[idx] = built;
            }
            return models[idx];
          }
          getModel(currentIdx);
          stage._ensureModel = getModel;

          shadowTex = makeContactShadowTexture(T);
          const shadowGeo = new T.PlaneGeometry(4.4, 1.9);
          const shadowMat = new T.MeshBasicMaterial({
            map: shadowTex,
            transparent: true,
            depthWrite: false,
          });
          shadowMesh = new T.Mesh(shadowGeo, shadowMat);
          shadowMesh.rotation.x = -Math.PI / 2;
          shadowMesh.position.set(0, -1.66, 0);
          scene.add(shadowMesh);
          disposables.push(shadowGeo, shadowMat);

          stage.dataset.stampMode = 'webgl';
          resize();
          schedulePrewarm();
        } catch {
          renderer?.dispose?.();
          renderer = null;
        }
      }

      if (!renderer) {
        stage.dataset.stampMode = 'fallback';
      }
    }

    function applyFallbackPose() {
      const fb = stage.querySelector('.stamp-fallback-mark');
      if (!fb) return;
      const degY = ((state.ry + state.scrollSpin + state.hoverY) * 180) / Math.PI;
      const degX = ((state.rx + state.scrollPitch + state.hoverX) * 180) / Math.PI;
      fb.style.transform = `perspective(520px) rotateX(${degX.toFixed(1)}deg) rotateY(${degY.toFixed(1)}deg)`;
    }

    function renderOnce() {
      if (!renderer || !scene || !camera || !turret) return;
      const t = motionEnabled ? (performance.now() - startClock) * 0.001 : 0;
      if (motionEnabled && !dragState.active) {
        state.hoverX += (state.targetHoverX - state.hoverX) * 0.14;
        state.hoverY += (state.targetHoverY - state.hoverY) * 0.14;
      }
      const ryTotal = state.ry + state.scrollSpin + state.hoverY + state.turretSpin;
      const rxTotal = state.rx + state.scrollPitch + state.hoverX;

      turret.rotation.set(rxTotal, ryTotal, state.rz);
      turret.position.y = 0.06 + state.lift * 0.1 + Math.sin(t * 1.4) * 0.032;

      const dragDelta = state.pos - currentIdx;
      models.forEach((m) => {
        if (m && m.group.visible) m.update(t, state.scrollSpin, dragDelta, state.lift, state.focusTier);
      });

      if (keyLight) {
        keyLight.position.x = 3.2 * Math.cos(ryTotal * 0.65);
        keyLight.position.z = 5.2 + Math.sin(ryTotal) * 0.8;
      }
      if (shadowMesh) {
        const stretch = 1 + Math.abs(Math.sin(ryTotal)) * 0.16;
        shadowMesh.scale.set(stretch, 1, 1);
        shadowMesh.position.x = Math.sin(ryTotal) * 0.12;
        shadowMesh.material.opacity = 0.88 - state.lift * 0.24;
      }
      renderer.render(scene, camera);
      onTelemetry?.({
        idx: currentIdx,
        angleDeg: Math.round(((ryTotal * 180) / Math.PI) % 360),
      });
    }

    let lastW = 0;
    let lastH = 0;
    let lastFrameTs = 0;
    function resize() {
      refreshHoverBox();
      if (!renderer || !camera) return;
      const rect = stage.getBoundingClientRect();
      const w = Math.max(120, Math.round(rect.width));
      const h = Math.max(120, Math.round(rect.height));
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      requestRender(true);
    }

    function renderFrame(ts = performance.now()) {
      raf = 0;
      if (!renderer || !scene || !camera || !turret) return;
      if (document.hidden || !visible) return;
      if (dirty || dragState.active || ts - lastFrameTs >= 32) {
        dirty = false;
        lastFrameTs = ts;
        renderOnce();
      }
      if (motionEnabled || dragState.active || dirty) {
        raf = requestAnimationFrame(renderFrame);
      }
    }

    function requestRender(force = false) {
      if (!renderer) {
        applyFallbackPose();
        return;
      }
      if (force) dirty = true;
      if (visible && !document.hidden && !raf) {
        raf = requestAnimationFrame(renderFrame);
      }
    }

    function poseForProgress(p) {
      const clamped = Math.max(-0.25, Math.min(2.25, p));
      if (clamped <= 0) {
        return { ry: POSES[0].ry + clamped * 0.42, rx: POSES[0].rx, rz: POSES[0].rz + clamped * 0.04 };
      }
      if (clamped >= 2) {
        const over = clamped - 2;
        return { ry: POSES[2].ry + over * 0.42, rx: POSES[2].rx, rz: POSES[2].rz + over * 0.04 };
      }
      const lo = Math.floor(clamped);
      const hi = Math.min(2, lo + 1);
      const f = clamped - lo;
      return {
        ry: POSES[lo].ry + (POSES[hi].ry - POSES[lo].ry) * f,
        rx: POSES[lo].rx + (POSES[hi].rx - POSES[lo].rx) * f,
        rz: POSES[lo].rz + (POSES[hi].rz - POSES[lo].rz) * f,
      };
    }

    function applyPoseFromProgress(p) {
      state.pos = p;
      const pose = poseForProgress(p);
      state.ry = pose.ry;
      state.rx = pose.rx;
      state.rz = pose.rz;
      requestRender(true);
    }

    function switchModel(prevIdx, nextIdx, animate) {
      const outModel = stage._ensureModel?.(prevIdx) || models[prevIdx];
      const inModel = stage._ensureModel?.(nextIdx) || models[nextIdx];
      if (!inModel) return;
      morphTween?.kill();
      morphTween = null;

      if (!animate || !motionEnabled || !window.gsap || prevIdx === nextIdx) {
        models.forEach((m, i) => {
          if (!m) return;
          m.group.visible = i === nextIdx;
          m.group.scale.setScalar(i === nextIdx ? 1 : 0.001);
        });
        state.turretSpin = 0;
        requestRender(true);
        return;
      }

      // 3D turret azimuth hand-off (edge-on midpoint swap)
      const dir = nextIdx > prevIdx ? 1 : -1;
      const tl = gsap.timeline({
        onUpdate: () => requestRender(true),
        onComplete: () => {
          if (outModel && prevIdx !== nextIdx) outModel.group.visible = false;
          state.turretSpin = 0;
          morphTween = null;
          requestRender(true);
        },
      });
      if (outModel && prevIdx !== nextIdx) {
        tl.to(outModel.group.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.22, ease: 'power2.in' }, 0);
      }
      tl.call(() => {
        models.forEach((m, i) => {
          if (m) m.group.visible = i === nextIdx;
        });
        inModel.group.scale.setScalar(0.18);
      }, null, 0.22);
      tl.to(inModel.group.scale, { x: 1, y: 1, z: 1, duration: 0.42, ease: 'back.out(1.35)' }, 0.22);
      tl.fromTo(state, { turretSpin: -dir * Math.PI * 0.48 }, { turretSpin: 0, duration: 0.62, ease: 'power3.out' }, 0.04);
      morphTween = tl;
    }

    function setPosition(idx, { animate = true, notify = false } = {}) {
      const targetIdx = Math.max(0, Math.min(2, Math.round(idx)));
      const prevIdx = currentIdx;
      const changed = targetIdx !== currentIdx;
      currentIdx = targetIdx;
      settleTween?.kill();
      settleTween = null;

      if (changed) switchModel(prevIdx, targetIdx, animate);

      if (!animate || !motionEnabled || !window.gsap) {
        state.lift = 0;
        applyPoseFromProgress(targetIdx);
        requestRender(true);
      } else {
        const target = POSES[targetIdx];
        settleTween = gsap.to(state, {
          pos: targetIdx,
          ry: target.ry,
          rx: target.rx,
          rz: target.rz,
          lift: 0,
          duration: 0.56,
          ease: 'power3.out',
          onUpdate: () => requestRender(true),
          onComplete: () => {
            settleTween = null;
            requestRender(true);
          },
        });
      }
      if (notify && changed) onSelect?.(targetIdx);
    }

    const dragState = {
      active: false,
      pointerId: -1,
      locked: false,
      startX: 0,
      startY: 0,
      startPos: 0,
      lastX: 0,
      lastT: 0,
      vx: 0,
    };

    stage.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      ensureWebGL();
      settleTween?.kill();
      settleTween = null;
      dragState.active = true;
      dragState.pointerId = e.pointerId;
      dragState.locked = e.pointerType === 'mouse';
      dragState.startX = dragState.lastX = e.clientX;
      dragState.startY = e.clientY;
      dragState.startPos = state.pos;
      dragState.lastT = performance.now();
      dragState.vx = 0;
      if (dragState.locked) {
        stage.setPointerCapture(e.pointerId);
        stage.classList.add('is-dragging');
        state.lift = motionEnabled ? 0.65 : 0;
        state.hoverX = 0;
        state.hoverY = 0;
        requestRender(true);
      }
    });

    const hoverScope = stage.closest('.notebook-pin') || stage;
    let hoverBox = null;
    function refreshHoverBox() {
      hoverBox = hoverScope.getBoundingClientRect();
    }
    function onWideHover(e) {
      if (dragState.active || !motionEnabled || !mouse.matches || e.pointerType !== 'mouse') return;
      if (!hoverBox || !hoverBox.width) refreshHoverBox();
      if (!hoverBox.width || !hoverBox.height) return;
      const nx = Math.max(-1, Math.min(1, ((e.clientX - hoverBox.left) / hoverBox.width - 0.5) * 2));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - hoverBox.top) / hoverBox.height - 0.5) * 2));
      state.targetHoverY = nx * 0.34;
      state.targetHoverX = -ny * 0.20;
    }
    function onWideLeave() {
      state.targetHoverY = 0;
      state.targetHoverX = 0;
    }
    hoverScope.addEventListener('pointerenter', refreshHoverBox, { passive: true });
    hoverScope.addEventListener('pointermove', onWideHover, { passive: true });
    hoverScope.addEventListener('pointerleave', onWideLeave);

    stage.addEventListener('pointermove', (e) => {
      if (!dragState.active) return;
      if (e.pointerId !== dragState.pointerId) return;
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      if (!dragState.locked) {
        if (Math.hypot(dx, dy) < 6) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.15) {
          dragState.active = false;
          dragState.pointerId = -1;
          return;
        }
        dragState.locked = true;
        stage.setPointerCapture(e.pointerId);
        stage.classList.add('is-dragging');
        state.lift = motionEnabled ? 0.65 : 0;
      }
      const now = performance.now();
      const dt = Math.max(now - dragState.lastT, 8);
      dragState.vx = ((e.clientX - dragState.lastX) / dt) * 1000;
      dragState.lastX = e.clientX;
      dragState.lastT = now;

      const span = Math.max(96, stage.clientWidth * 0.34);
      applyPoseFromProgress(dragState.startPos + dx / span);
    });

    function endDrag(e) {
      if (!dragState.active || e.pointerId !== dragState.pointerId) return;
      const wasLocked = dragState.locked;
      dragState.active = false;
      dragState.pointerId = -1;
      dragState.locked = false;
      stage.classList.remove('is-dragging');
      if (!wasLocked) return;

      if (performance.now() - dragState.lastT > 110) dragState.vx = 0;
      let target = Math.round(state.pos);
      if (Math.abs(dragState.vx) > 340) {
        target = Math.round(dragState.startPos) + Math.sign(dragState.vx);
      }
      target = Math.max(0, Math.min(2, target));
      const changed = target !== currentIdx;
      setPosition(target, { animate: motionEnabled, notify: false });
      if (changed) onSelect?.(target);
    }

    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    stage.addEventListener('lostpointercapture', () => {
      if (dragState.active) {
        dragState.active = false;
        dragState.locked = false;
        stage.classList.remove('is-dragging');
        setPosition(Math.max(0, Math.min(2, Math.round(state.pos))), { animate: motionEnabled, notify: true });
      }
    });

    const nearObserver = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      if (window.scrollY < 10 && entry.boundingClientRect.top >= window.innerHeight - 20) return;
      nearObserver.disconnect();
      ensureWebGL();
      requestRender(true);
    }, { rootMargin: '140px 0px' });
    nearObserver.observe(stage);

    const visObserver = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) {
        ensureWebGL();
        resize();
        requestRender(true);
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }, { rootMargin: '120px' });
    visObserver.observe(stage);

    let resizeRaf = 0;
    const resizeObserver = new ResizeObserver(() => {
      if (!initialized || resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        resize();
      });
    });
    resizeObserver.observe(stage);
    function onVisChange() {
      if (document.hidden && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!document.hidden && visible && initialized) {
        requestRender(true);
      }
    }
    document.addEventListener('visibilitychange', onVisChange);

    return {
      select(idx, animate = true) {
        ensureWebGL();
        setPosition(idx, { animate: animate && motionEnabled, notify: false });
      },
      setFocusTier(tier) {
        const next = tier === null || tier === undefined ? null : Math.max(0, Math.min(3, Number(tier)));
        if (state.focusTier === next) return;
        state.focusTier = Number.isFinite(next) ? next : null;
        if (initialized) requestRender(true);
      },
      scrub(progress) {
        if (!motionEnabled || dragState.active) return;
        ensureWebGL();
        const p = Math.max(0, Math.min(1, progress));
        state.scrollSpin = (p - 0.5) * 0.45;
        state.scrollPitch = Math.sin(p * Math.PI) * 0.12;
        requestRender(true);
      },
      enableMotion(enabled) {
        motionEnabled = enabled;
        if (!enabled) {
          settleTween?.kill();
          settleTween = null;
          morphTween?.kill();
          morphTween = null;
          state.lift = 0;
          state.hoverX = 0;
          state.hoverY = 0;
          state.targetHoverX = 0;
          state.targetHoverY = 0;
          state.scrollSpin = 0;
          state.scrollPitch = 0;
          state.turretSpin = 0;
          models.forEach((m, i) => {
            if (!m) return;
            m.group.visible = i === currentIdx;
            m.group.scale.setScalar(i === currentIdx ? 1 : 0.001);
          });
          applyPoseFromProgress(currentIdx);
        }
        if (initialized) requestRender(true);
      },
      destroy() {
        disposed = true;
        if (prewarmTimer) clearTimeout(prewarmTimer);
        if (raf) cancelAnimationFrame(raf);
        nearObserver.disconnect();
        settleTween?.kill();
        morphTween?.kill();
        visObserver.disconnect();
        resizeObserver.disconnect();
        document.removeEventListener('visibilitychange', onVisChange);
        hoverScope.removeEventListener('pointerenter', refreshHoverBox);
        hoverScope.removeEventListener('pointermove', onWideHover);
        hoverScope.removeEventListener('pointerleave', onWideLeave);
        disposables.forEach((d) => d?.dispose?.());
        shadowTex?.dispose();
        renderer?.dispose();
      },
    };
  };
})();
