// Real 3D extruded KL sculpture using the exact K and L paths from assets/mark.svg.
// Supports continuous scroll choreography, direct pointer drag, and hover light catch.
(() => {
  const K_POINTS = [
    [9, 12], [15, 12], [15, 22], [23, 12], [31, 12],
    [20.3, 25], [28, 36], [20, 36], [15, 28], [15, 36], [9, 36],
  ];
  const L_POINTS = [
    [30, 12], [36, 12], [36, 30], [42, 30], [42, 36], [30, 36],
  ];

  function toShape(T, pts, offsetX) {
    const s = 0.088;
    const cx = 25.5;
    const cy = 24;
    const shape = new T.Shape();
    pts.forEach(([x, y], i) => {
      const px = (x + offsetX - cx) * s;
      const py = (cy - y) * s;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    });
    shape.closePath();
    return shape;
  }

  function createStampGroup(T, options = {}) {
    const depth = options.depth ?? 0.50;
    const bevelThickness = options.bevelThickness ?? 0.085;
    const bevelSize = options.bevelSize ?? 0.056;

    const faceMat = new T.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.28,
      metalness: 0.12,
    });
    const edgeMat = new T.MeshStandardMaterial({
      color: 0x244fe4,
      roughness: 0.22,
      metalness: 0.22,
    });

    const extrudeOpts = {
      depth,
      bevelEnabled: true,
      bevelThickness,
      bevelSize,
      bevelSegments: 3,
      curveSegments: 6,
    };

    const kGeo = new T.ExtrudeGeometry(toShape(T, K_POINTS, -0.75), extrudeOpts);
    const lGeo = new T.ExtrudeGeometry(toShape(T, L_POINTS, 0.95), extrudeOpts);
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
    grad.addColorStop(0, 'rgba(18, 26, 54, 0.26)');
    grad.addColorStop(0.55, 'rgba(18, 26, 54, 0.11)');
    grad.addColorStop(1, 'rgba(18, 26, 54, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 128);
    return new T.CanvasTexture(c);
  }

  window.KLStampFactory = { createStampGroup, makeContactShadowTexture };

  window.createKLStamp = function createKLStamp(stage, { onSelect } = {}) {
    if (!stage) return null;
    const canvas = stage.querySelector('.stamp-canvas');
    const T = window.KLThree;
    const POSES = [
      { ry: -0.66, rx: 0.20, rz: -0.05 }, // 0: Study
      { ry: 0.14, rx: 0.26, rz: 0.02 },   // 1: Build
      { ry: 0.72, rx: 0.17, rz: 0.05 },   // 2: Practice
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
      lift: 0,
    };
    let currentIdx = 0;
    let motionEnabled = true;
    let visible = false;
    let dirty = false;
    let raf = 0;
    let settleTween = null;
    const mouse = matchMedia('(hover: hover) and (pointer: fine)');

    let renderer = null;
    let scene = null;
    let camera = null;
    let keyLight = null;
    let stamp = null;
    let shadowMesh = null;
    let shadowTex = null;

    if (T && canvas) {
      try {
        renderer = new T.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: false,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;

        scene = new T.Scene();
        camera = new T.PerspectiveCamera(32, 1, 0.1, 30);
        camera.position.set(0, 0.24, 5.75);
        camera.lookAt(0, -0.04, 0);

        const hemi = new T.HemisphereLight(0xfffaf0, 0x2a408c, 1.38);
        keyLight = new T.DirectionalLight(0xfffdf8, 2.35);
        keyLight.position.set(3.2, 4.4, 5.2);
        const rim = new T.DirectionalLight(0x9ec0ff, 1.35);
        rim.position.set(-4.2, 1.8, -2.8);
        const fill = new T.DirectionalLight(0xffffff, 0.55);
        fill.position.set(0, -2.5, 3.0);
        scene.add(hemi, keyLight, rim, fill);

        stamp = createStampGroup(T);
        stamp.group.position.set(0, 0.08, 0);
        scene.add(stamp.group);

        shadowTex = makeContactShadowTexture(T);
        const shadowGeo = new T.PlaneGeometry(3.4, 1.55);
        const shadowMat = new T.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
        });
        shadowMesh = new T.Mesh(shadowGeo, shadowMat);
        shadowMesh.rotation.x = -Math.PI / 2;
        shadowMesh.position.set(0, -1.10, 0);
        scene.add(shadowMesh);

        stage.dataset.stampMode = 'webgl';
      } catch {
        renderer?.dispose?.();
        renderer = null;
      }
    }

    if (!renderer) {
      stage.dataset.stampMode = 'fallback';
    }

    function applyFallbackPose() {
      const fb = stage.querySelector('.stamp-fallback-mark');
      if (!fb) return;
      const degY = ((state.ry + state.scrollSpin + state.hoverY) * 180) / Math.PI;
      const degX = ((state.rx + state.scrollPitch + state.hoverX) * 180) / Math.PI;
      fb.style.transform = `perspective(520px) rotateX(${degX.toFixed(1)}deg) rotateY(${degY.toFixed(1)}deg)`;
    }

    function renderOnce() {
      if (!renderer || !scene || !camera || !stamp) return;
      const ryTotal = state.ry + state.scrollSpin + state.hoverY;
      const rxTotal = state.rx + state.scrollPitch + state.hoverX;
      stamp.group.rotation.set(rxTotal, ryTotal, state.rz);
      stamp.group.position.y = 0.08 + state.lift * 0.1 + Math.sin(ryTotal * 2) * 0.03;
      if (keyLight) {
        keyLight.position.x = 3.2 * Math.cos(ryTotal * 0.65);
        keyLight.position.z = 5.2 + Math.sin(ryTotal) * 0.8;
      }
      if (shadowMesh) {
        const stretch = 1 + Math.abs(Math.sin(ryTotal)) * 0.16;
        shadowMesh.scale.set(stretch, 1, 1);
        shadowMesh.position.x = Math.sin(ryTotal) * 0.15;
        shadowMesh.material.opacity = 0.9 - state.lift * 0.24;
      }
      renderer.render(scene, camera);
    }

    let lastW = 0, lastH = 0;
    function resize() {
      if (!renderer || !camera) return;
      const rect = stage.getBoundingClientRect();
      const w = Math.max(120, Math.round(rect.width));
      const h = Math.max(120, Math.round(rect.height));
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      requestRender(true);
    }

    function renderFrame() {
      raf = 0;
      if (!renderer || !scene || !camera || !stamp) return;
      if (document.hidden || !visible) return;
      dirty = false;
      renderOnce();
      if (dirty || dragState.active) {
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

    function setPosition(idx, { animate = true, notify = false } = {}) {
      const targetIdx = Math.max(0, Math.min(2, Math.round(idx)));
      const changed = targetIdx !== currentIdx;
      currentIdx = targetIdx;
      settleTween?.kill();
      settleTween = null;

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

    stage.addEventListener('pointermove', (e) => {
      if (!dragState.active) {
        if (motionEnabled && mouse.matches && e.pointerType === 'mouse' && window.gsap) {
          const r = stage.getBoundingClientRect();
          const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
          const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
          gsap.to(state, {
            hoverY: nx * 0.18,
            hoverX: -ny * 0.11,
            duration: 0.4,
            ease: 'power3.out',
            overwrite: 'auto',
            onUpdate: () => requestRender(true),
          });
        }
        return;
      }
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

    stage.addEventListener('pointerleave', () => {
      if (!dragState.active && motionEnabled && window.gsap) {
        gsap.to(state, {
          hoverY: 0,
          hoverX: 0,
          duration: 0.48,
          ease: 'power3.out',
          overwrite: 'auto',
          onUpdate: () => requestRender(true),
        });
      }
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
      else onSelect?.(target, true);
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

    const visObserver = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if (visible) {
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
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        resize();
      });
    });
    resizeObserver.observe(stage);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!document.hidden && visible) {
        requestRender(true);
      }
    });

    resize();
    // Pre-compile WebGL shader program & prime GPU buffer on idle so first scroll into #notebook never stutters
    const prewarmTimer = setTimeout(() => {
      if (renderer && scene && camera) {
        renderer.compile?.(scene, camera);
        renderOnce();
      }
    }, 350);

    return {
      select(idx, animate = true) {
        setPosition(idx, { animate: animate && motionEnabled, notify: false });
      },
      // Driven continuously by sticky Notebook scroll progress (0..1).
      scrub(progress) {
        if (!motionEnabled || dragState.active) return;
        const p = Math.max(0, Math.min(1, progress));
        state.scrollSpin = (p - 0.5) * 0.42;
        state.scrollPitch = Math.sin(p * Math.PI) * 0.10;
        requestRender(true);
      },
      enableMotion(enabled) {
        motionEnabled = enabled;
        if (!enabled) {
          settleTween?.kill();
          settleTween = null;
          state.lift = 0;
          state.hoverX = 0;
          state.hoverY = 0;
          state.scrollSpin = 0;
          state.scrollPitch = 0;
          applyPoseFromProgress(currentIdx);
        }
        requestRender(true);
      },
      destroy() {
        clearTimeout(prewarmTimer);
        if (raf) cancelAnimationFrame(raf);
        settleTween?.kill();
        visObserver.disconnect();
        resizeObserver.disconnect();
        stamp?.dispose();
        shadowTex?.dispose();
        renderer?.dispose();
      },
    };
  };
})();
