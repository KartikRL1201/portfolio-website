// Kinetic effects for #notebook (Study / Build / Practice) + Smooth Ink-to-Dot
// Matrix cursor dissolve across Hero, Notebook, Selected Work & Credentials.
// Pure mouse-and-scroll reactive craft with viewport/visibility-gated RAF loops.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  const smoothstep = (e0, e1, x) => {
    const t = clamp(0, 1, (x - e0) / (e1 - e0 || 1));
    return t * t * (3 - 2 * t);
  };

  let motionOn = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeTurn = null;
  let maskSeq = 0;
  let introPlayed = false;
  let currentSheetIdx = 0;
  let disposers = [];
  let particleFields = [];
  let sealState = { angle: 0, lastAzm: null, raf: 0, inView: false, boost: 0 };
  let buildTheater = null;
  let practiceLab = null;

  const DOT_THEMES = {
    light: ['#244fe4', '#d97706'],
    dark: ['#60a5fa', '#facc15'],
    cover: ['#facc15', '#bfdbfe'],
  };

  // --- Print-Effects Recipe: `writeOn` brushed SVG mask reveal ---
  function writeOnElement(target, duration = 0.68) {
    if (!target || !motionOn || !window.gsap) return null;
    const style = getComputedStyle(target);
    const lh = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2 || 28;
    const h = target.getBoundingClientRect().height || lh;
    const lines = Math.max(1, Math.round(h / lh));
    const ns = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(ns, 'svg');
    defs.setAttribute('aria-hidden', 'true');
    Object.assign(defs.style, { position: 'absolute', width: '0', height: '0', pointerEvents: 'none' });
    const id = `nb-write-${++maskSeq}`;
    const band = 1 / lines;
    const strokes = Array.from({ length: lines }, (_, i) => {
      const y = band * (i + 0.5);
      const park = (1 + band * 0.65 + 0.06).toFixed(4);
      return `<path d="M-0.02 ${(y + band * 0.04).toFixed(4)}Q0.42 ${(y - band * 0.05).toFixed(4)} 1.03 ${(y + band * 0.02).toFixed(4)}" pathLength="1" stroke-dasharray="1 ${Number(park) + 1}" stroke-dashoffset="${park}" fill="none" stroke="white" stroke-linecap="round" stroke-width="${(band * 1.2).toFixed(4)}"/>`;
    }).join('');
    defs.innerHTML = `<defs><mask id="${id}" maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox">${strokes}</mask></defs>`;
    document.body.append(defs);

    target.style.setProperty('mask', `url(#${id})`);
    target.style.setProperty('-webkit-mask', `url(#${id})`);
    const paths = $$('path', defs);
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      defs.remove();
      target.style.removeProperty('mask');
      target.style.removeProperty('-webkit-mask');
    };
    const tl = gsap.timeline({ onComplete: cleanup });
    paths.forEach((p, i) => {
      tl.to(p, {
        attr: { 'stroke-dashoffset': 0 },
        duration: duration / lines + 0.14,
        ease: 'power1.inOut',
      }, i * (duration / lines) * 0.72);
    });
    return {
      revert() {
        tl.kill();
        cleanup();
      },
    };
  }

  // --- KPR / Lusion crisp 3D edge-turn sheet swap ---
  function peelTransition(outgoing, incoming) {
    activeTurn?.revert();
    activeTurn = null;
    if (!incoming) return;
    if (!motionOn || !window.gsap || !outgoing || outgoing === incoming) {
      gsap?.set?.([outgoing, incoming].filter(Boolean), { clearProps: 'transform,rotationY,opacity,zIndex,visibility' });
      return;
    }

    const dir = Number(incoming.dataset.sheet || 0) >= Number(outgoing.dataset.sheet || 0) ? 1 : -1;
    const sels = ['.study-editorial', '.study-stats', '.build-skill-theater', '.practice-bottom-stage'];
    const outTargets = sels.map((s) => $(s, outgoing)).filter(Boolean);
    const inTargets = sels.map((s) => $(s, incoming)).filter(Boolean);

    let reverted = false;
    const cleanup = () => {
      if (reverted) return;
      reverted = true;
      gsap.set([outgoing, incoming, ...outTargets, ...inTargets], {
        clearProps: 'transform,rotationY,opacity,visibility,zIndex',
      });
      activeTurn = null;
    };

    gsap.set(outgoing, { visibility: 'visible', opacity: 1, zIndex: 2 });
    gsap.set(incoming, { visibility: 'visible', opacity: 1, zIndex: 4 });

    const tl = gsap.timeline({ onComplete: cleanup });
    if (outTargets.length) {
      tl.to(outTargets, {
        opacity: 0,
        rotationY: dir * -12,
        x: dir * -18,
        transformPerspective: 1100,
        duration: 0.24,
        ease: 'power2.in',
      }, 0);
    }
    if (inTargets.length) {
      tl.fromTo(
        inTargets,
        { opacity: 0, rotationY: dir * 14, x: dir * 24, transformPerspective: 1100 },
        { opacity: 1, rotationY: 0, x: 0, duration: 0.44, ease: 'power3.out', stagger: 0.06 },
        0.1
      );
    }

    activeTurn = {
      revert() {
        tl.kill();
        cleanup();
      },
    };
  }

  // --- Smooth Localized Pioneer / Inaacionalikil Ink-to-Dots Dissolve Engine ---
  function createDotMatrixField(stageEl) {
    const textEl = $('.dot-text', stageEl);
    const canvas = $('.dot-particles', stageEl);
    if (!stageEl || !textEl || !canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const theme = stageEl.dataset.dotTheme || 'light';
    const padX = Number(stageEl.dataset.dotPadX || 32);
    const padY = Number(stageEl.dataset.dotPadY || 24);
    const radius = Number(stageEl.dataset.dotRadius || 84);
    const forceMul = Number(stageEl.dataset.dotForce || 5.4);
    const step = Number(stageEl.dataset.dotStep || 3);
    const sparks = DOT_THEMES[theme] || DOT_THEMES.light;
    const isHero = stageEl.classList.contains('dot-stage--hero');

    let pts = [];
    let w = 0;
    let h = 0;
    let raf = 0;
    let inView = false;
    let heat = 0;
    let burstHeat = 0;
    let holeR = 0;
    let sampledW = 0;
    let sampledH = 0;
    const ptr = { x: 0, y: 0, inside: false };

    function clearVisualMask() {
      delete textEl.dataset.dotActive;
      textEl.style.removeProperty('--dot-x');
      textEl.style.removeProperty('--dot-y');
      textEl.style.removeProperty('--dot-r');
      textEl.style.removeProperty('--dot-core');
      textEl.style.removeProperty('--dot-mid');
      textEl.style.removeProperty('opacity');
      canvas.style.opacity = '0';
    }

    function hasActiveSplitTransform() {
      const moving = stageEl.querySelector('.split-line-ink, .name-ink');
      if (moving) {
        const tr = getComputedStyle(moving).transform;
        if (tr && tr !== 'none' && tr !== 'matrix(1, 0, 0, 1, 0, 0)') return true;
      }
      const sheet = stageEl.closest('.sheet');
      if (sheet) {
        const sTr = getComputedStyle(sheet).transform;
        if (sTr && sTr !== 'none' && sTr !== 'matrix(1, 0, 0, 1, 0, 0)') return true;
      }
      const stageTr = getComputedStyle(stageEl).transform;
      return Boolean(stageTr && stageTr !== 'none' && stageTr !== 'matrix(1, 0, 0, 1, 0, 0)');
    }

    function sample() {
      const hostRect = textEl.getBoundingClientRect();
      if (!hostRect.width || !hostRect.height || hasActiveSplitTransform()) return false;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = Math.ceil(hostRect.width + padX * 2);
      h = Math.ceil(hostRect.height + padY * 2);
      sampledW = Math.round(hostRect.width);
      sampledH = Math.round(hostRect.height);

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.left = `${-padX}px`;
      canvas.style.top = `${-padY}px`;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const og = off.getContext('2d');

      let maxFontPx = 48;
      const walker = document.createTreeWalker(textEl, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const str = node.textContent;
        if (!str || !str.trim()) continue;
        const parent = node.parentElement || textEl;
        const pcs = getComputedStyle(parent);
        const fontPx = parseFloat(pcs.fontSize) || 48;
        if (fontPx > maxFontPx) maxFontPx = fontPx;
        const range = document.createRange();
        range.selectNodeContents(node);
        const nr = range.getBoundingClientRect();
        if (!nr.width || !nr.height) continue;

        og.font = `${pcs.fontWeight} ${pcs.fontSize} ${pcs.fontFamily}`;
        if ('letterSpacing' in og && pcs.letterSpacing) og.letterSpacing = pcs.letterSpacing;
        og.fillStyle = pcs.color || (theme === 'light' ? '#17191e' : '#ffffff');
        og.textBaseline = 'alphabetic';
        const metrics = og.measureText(str);
        const asc = metrics.fontBoundingBoxAscent || fontPx * 0.78;
        const desc = metrics.fontBoundingBoxDescent || fontPx * 0.22;
        const xDraw = (nr.left - hostRect.left) + padX + (nr.width - metrics.width) * 0.5;
        const yDraw = (nr.top - hostRect.top) + padY + (nr.height - (asc + desc)) * 0.5 + asc;
        og.fillText(str, xDraw, yDraw);
      }

      const effStep = Number(stageEl.dataset.dotStep || (maxFontPx > 72 ? 4 : step));
      const dotLarge = effStep <= 2 ? 1.6 : effStep > 3 ? 2.7 : 2.2;
      const dotSmall = effStep <= 2 ? 1.25 : effStep > 3 ? 2.1 : 1.7;
      const data = og.getImageData(0, 0, w, h).data;
      pts = [];
      for (let y = 0; y < h; y += effStep) {
        for (let x = 0; x < w; x += effStep) {
          const idx = (y * w + x) * 4;
          const a = data[idx + 3];
          if (a > 105) {
            const mod = (x * 7 + y * 13) % 19;
            let color;
            if (mod === 0) color = sparks[0];
            else if ((x + y) % 31 === 0) color = sparks[1];
            else color = `rgb(${data[idx]},${data[idx + 1]},${data[idx + 2]})`;
            pts.push({ ox: x, oy: y, x, y, vx: 0, vy: 0, c: color, s: a > 205 ? dotLarge : dotSmall });
          }
        }
      }
      return pts.length > 0;
    }

    function stepFrame() {
      raf = 0;
      if (!inView || !motionOn || !pts.length || document.hidden) {
        clearVisualMask();
        return;
      }

      const targetHeat = ptr.inside ? 1 : 0;
      heat += (targetHeat - heat) * (ptr.inside ? 0.14 : 0.11);
      const targetR = ptr.inside ? radius * 1.18 : 0;
      holeR += (targetR - holeR) * (ptr.inside ? 0.15 : 0.12);
      burstHeat *= 0.89;

      const dpr = canvas.width / Math.max(1, w);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      let anyMoving = ptr.inside || heat > 0.015 || burstHeat > 0.02;
      const pushR = radius * Math.max(0.3, heat);

      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const dxC = p.x - ptr.x;
        const dyC = p.y - ptr.y;
        const distC = Math.hypot(dxC, dyC);

        if (ptr.inside && distC < pushR && distC > 1) {
          const force = ((pushR - distC) / pushR) * forceMul * Math.max(0.25, heat);
          p.vx += (dxC / distC) * force;
          p.vy += (dyC / distC) * force;
        }
        p.vx += (p.ox - p.x) * 0.18;
        p.vy += (p.oy - p.y) * 0.18;
        p.vx *= 0.74;
        p.vy *= 0.74;
        p.x += p.vx;
        p.y += p.vy;

        const disp = Math.abs(p.ox - p.x) + Math.abs(p.oy - p.y);
        if (Math.abs(p.vx) > 0.08 || Math.abs(p.vy) > 0.08 || disp > 0.28) {
          anyMoving = true;
        }

        // Compute smooth particle fade so dots emerge organically inside the dissolving aperture or burst
        let alpha = burstHeat;
        if (heat > 0.01) {
          const localMask = 1 - smoothstep(holeR * 0.52, holeR * 1.14, distC);
          const motionAlpha = clamp(0, 1, disp * 0.14);
          alpha = Math.max(alpha, Math.max(localMask, motionAlpha) * heat);
        }
        if (alpha <= 0.025) continue;
        ctx.globalAlpha = clamp(0, 1, alpha);
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x - p.s * 0.5, p.y - p.s * 0.5, p.s, p.s);
      }
      ctx.globalAlpha = 1;

      if (anyMoving) {
        canvas.style.opacity = '1';
        if (burstHeat > 0.03) {
          textEl.style.opacity = (1 - burstHeat * 0.92).toFixed(3);
        } else {
          textEl.style.removeProperty('opacity');
        }
        if (heat > 0.012) {
          textEl.dataset.dotActive = 'true';
          textEl.style.setProperty('--dot-x', `${(ptr.x - padX).toFixed(1)}px`);
          textEl.style.setProperty('--dot-y', `${(ptr.y - padY).toFixed(1)}px`);
          textEl.style.setProperty('--dot-r', `${holeR.toFixed(1)}px`);
          textEl.style.setProperty('--dot-core', clamp(0, 1, 1 - heat).toFixed(3));
          textEl.style.setProperty('--dot-mid', clamp(0, 1, 1 - heat * 0.62).toFixed(3));
        } else {
          delete textEl.dataset.dotActive;
        }
        raf = requestAnimationFrame(stepFrame);
      } else {
        heat = 0;
        burstHeat = 0;
        holeR = 0;
        clearVisualMask();
      }
    }

    const kick = () => {
      if (!inView || !motionOn) return;
      const r = textEl.getBoundingClientRect();
      if (!pts.length || Math.round(r.width) !== sampledW || Math.round(r.height) !== sampledH) {
        if (!sample()) return;
      }
      if (!raf) raf = requestAnimationFrame(stepFrame);
    };

    const scatterBurst = (strength = 0.45) => {
      if (!motionOn || !inView) return;
      if (!pts.length && !sample()) return;
      if (!pts.length) return;
      const cx = w * 0.5;
      const cy = h * 0.5;
      burstHeat = 1;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const dx = p.ox - cx;
        const dy = p.oy - cy;
        const len = Math.hypot(dx, dy) || 1;
        const jitter = ((i * 37) % 19) * 0.32 - 3;
        p.x = p.ox + (dx / len) * (20 * strength) + jitter * 3.5;
        p.y = p.oy + (dy / len) * (14 * strength) + ((i % 7) - 3) * 3.5;
        p.vx = (dx / len) * 2.4 * strength;
        p.vy = (dy / len) * 2.0 * strength;
      }
      kick();
    };

    const fineMouse = matchMedia('(hover: hover) and (pointer: fine)');
    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || !fineMouse.matches || !motionOn) return;
      if (isHero && document.documentElement.classList.contains('is-laptop-pending')) return;
      const r = textEl.getBoundingClientRect();
      ptr.x = e.clientX - r.left + padX;
      ptr.y = e.clientY - r.top + padY;
      ptr.inside = true;
      kick();
    };
    const onLeave = () => {
      ptr.inside = false;
      if (heat > 0.015 || raf) kick();
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      if (!inView && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        heat = 0;
        burstHeat = 0;
        holeR = 0;
        clearVisualMask();
      }
    }, { rootMargin: '100px' });
    io.observe(stageEl);

    const ro = new ResizeObserver(() => {
      pts = [];
    });
    ro.observe(textEl);

    const onDown = (e) => {
      if (!motionOn || !fineMouse.matches || e.button !== 0) return;
      if (stageEl.dataset.dotBurst === '1') scatterBurst(0.85);
    };
    stageEl.addEventListener('pointermove', onMove, { passive: true });
    stageEl.addEventListener('pointerleave', onLeave);
    stageEl.addEventListener('pointerdown', onDown, { passive: true });

    return {
      stageEl,
      burst: scatterBurst,
      hasBurst: stageEl.dataset.dotBurst === '1',
      dispose() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        io.disconnect();
        ro.disconnect();
        stageEl.removeEventListener('pointermove', onMove);
        stageEl.removeEventListener('pointerleave', onLeave);
        stageEl.removeEventListener('pointerdown', onDown);
        clearVisualMask();
      },
    };
  }

  // --- Rotary Typographic Seal Loop (accelerated by telemetry velocity) ---
  function startSealRotation(band) {
    const rings = $$('.seal-spin-ring', band);
    if (!rings.length || !motionOn) return () => {};

    let prevTs = performance.now();
    function tick(ts) {
      sealState.raf = 0;
      if (!sealState.inView || !motionOn || document.hidden) return;
      const dt = Math.min(0.05, Math.max(0.008, (ts - prevTs) * 0.001));
      prevTs = ts;
      sealState.boost *= Math.pow(0.08, dt);
      const speed = 11 + sealState.boost;
      sealState.angle = (sealState.angle + speed * dt) % 360;
      const rot = `rotate(${sealState.angle.toFixed(2)}deg)`;
      rings.forEach((ring) => { ring.style.transform = rot; });
      sealState.raf = requestAnimationFrame(tick);
    }

    const io = new IntersectionObserver(([entry]) => {
      sealState.inView = Boolean(entry?.isIntersecting);
      if (sealState.inView && !sealState.raf) {
        prevTs = performance.now();
        sealState.raf = requestAnimationFrame(tick);
      } else if (!sealState.inView && sealState.raf) {
        cancelAnimationFrame(sealState.raf);
        sealState.raf = 0;
      }
    }, { rootMargin: '80px' });
    io.observe(band);

    const onVis = () => {
      if (!document.hidden && sealState.inView && !sealState.raf) {
        prevTs = performance.now();
        sealState.raf = requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      if (sealState.raf) cancelAnimationFrame(sealState.raf);
      sealState.raf = 0;
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      rings.forEach((ring) => ring.style.removeProperty('transform'));
    };
  }

  // --- ActTheTheory Spatial Domain Filter + 2-Track Counter-Scrolling Skill Theater ---
  function setupBuildSkillTheater(band) {
    const buildSheet = $('#build-panel', band);
    const domainWrap = $('.build-domains:not(.practice-domains)', buildSheet || band);
    const domainRows = $$('.domain-row', domainWrap || band);
    const theater = $('.build-skill-theater', buildSheet || band);
    const majorRibbon = $('.skill-ribbon--major', theater || band);
    const minorRibbon = $('.skill-ribbon--minor', theater || band);
    if (!buildSheet || !theater || !majorRibbon || !minorRibbon) return { sync: () => {}, dispose: () => {} };

    const majorBase = $('.skill-loop', majorRibbon);
    const minorBase = $('.skill-loop', minorRibbon);
    const desktopQuery = matchMedia('(min-width: 1021px)');
    const fineMouse = matchMedia('(hover: hover) and (pointer: fine)');

    let clones = [];
    let raf = 0;
    let inView = false;
    let hoverSlow = false;
    let pointerX = -9999;
    let pointerY = -9999;
    let pointerInside = false;
    let pinnedDomain = null;
    let wMajor = 0;
    let wMinor = 0;
    let theaterLeft = 0;
    let majorMidY = 0;
    let minorMidY = 0;
    let offMajor = 0;
    let offMinor = 0;
    let scrollSurge = 0;
    let lastScrollY = window.scrollY;
    let prevTs = performance.now();

    function applyFilter(domain, tier) {
      const allTokens = $$('.skill-token', theater);
      if (!domain) {
        domainWrap?.classList.remove('has-active');
        domainRows.forEach((r) => r.classList.remove('is-active'));
        allTokens.forEach((t) => t.classList.remove('is-match', 'is-dimmed'));
        if (currentSheetIdx === 1) window.PortfolioStamp?.setFocusTier?.(null);
        return;
      }
      domainWrap?.classList.add('has-active');
      domainRows.forEach((r) => r.classList.toggle('is-active', r.dataset.domain === domain));
      allTokens.forEach((t) => {
        const groups = (t.dataset.groups || '').split(/\s+/);
        const match = groups.includes(domain);
        t.classList.toggle('is-match', match);
        t.classList.toggle('is-dimmed', !match);
      });
      if (tier !== undefined && tier !== null) {
        window.PortfolioStamp?.setFocusTier?.(Number(tier));
      }
    }

    const rowListeners = [];
    domainRows.forEach((row) => {
      const dom = row.dataset.domain;
      const tier = row.dataset.tier;
      const onEnter = () => {
        hoverSlow = true;
        applyFilter(dom, tier);
      };
      const onLeave = () => {
        hoverSlow = false;
        if (pinnedDomain) {
          const pinEl = domainRows.find((r) => r.dataset.domain === pinnedDomain);
          applyFilter(pinnedDomain, pinEl?.dataset.tier);
        } else {
          applyFilter(null, null);
        }
      };
      const onClick = () => {
        pinnedDomain = pinnedDomain === dom ? null : dom;
        applyFilter(pinnedDomain, pinnedDomain ? tier : null);
      };
      row.addEventListener('pointerenter', onEnter);
      row.addEventListener('pointerleave', onLeave);
      row.addEventListener('click', onClick);
      row.addEventListener('focus', onEnter);
      row.addEventListener('blur', onLeave);
      rowListeners.push(() => {
        row.removeEventListener('pointerenter', onEnter);
        row.removeEventListener('pointerleave', onLeave);
        row.removeEventListener('click', onClick);
        row.removeEventListener('focus', onEnter);
        row.removeEventListener('blur', onLeave);
      });
    });

    function clearClones() {
      clones.splice(0).forEach((n) => n.remove());
      majorRibbon.style.removeProperty('transform');
      minorRibbon.style.removeProperty('transform');
      $$('.skill-token', theater).forEach((t) => {
        t.classList.remove('is-magnet');
        t.style.removeProperty('transform');
      });
    }

    function measure() {
      if (majorBase) wMajor = Math.max(240, majorBase.offsetWidth);
      if (minorBase) wMinor = Math.max(240, minorBase.offsetWidth);
      theaterLeft = theater.getBoundingClientRect().left;
      const r1 = majorRibbon.getBoundingClientRect();
      const r2 = minorRibbon.getBoundingClientRect();
      majorMidY = r1.top + r1.height * 0.5;
      minorMidY = r2.top + r2.height * 0.5;
    }

    function ensureClones() {
      if (!motionOn || !desktopQuery.matches) {
        clearClones();
        return;
      }
      if (!majorRibbon.querySelector('.is-clone') && majorBase) {
        const c1 = majorBase.cloneNode(true);
        c1.classList.add('is-clone');
        c1.setAttribute('aria-hidden', 'true');
        majorRibbon.append(c1);
        clones.push(c1);
      }
      if (!minorRibbon.querySelector('.is-clone') && minorBase) {
        const c2 = minorBase.cloneNode(true);
        c2.classList.add('is-clone');
        c2.setAttribute('aria-hidden', 'true');
        minorRibbon.append(c2);
        clones.push(c2);
      }
      measure();
    }

    function updateMagnetWave(ribbon, xTranslate, rowMidY) {
      if (!pointerInside) return;
      const dy = Math.abs(pointerY - rowMidY);
      const yWeight = Math.max(0, 1 - dy / 68);
      const loops = $$('.skill-loop', ribbon);
      const radius = 150;
      for (let li = 0; li < loops.length; li++) {
        const loop = loops[li];
        const loopX = theaterLeft + xTranslate + loop.offsetLeft;
        const tokens = loop.children;
        for (let ti = 0; ti < tokens.length; ti++) {
          const tok = tokens[ti];
          const cx = loopX + tok.offsetLeft + tok.offsetWidth * 0.5;
          const dist = Math.abs(pointerX - cx);
          if (dist < radius && yWeight > 0.08) {
            const str = (1 - dist / radius) * yWeight;
            tok.style.transform = `translate3d(0,${(-str * 6.5).toFixed(1)}px,0) scale(${(1 + str * 0.14).toFixed(3)})`;
            tok.classList.toggle('is-magnet', str > 0.34);
          } else if (tok.classList.contains('is-magnet') || tok.style.transform) {
            tok.classList.remove('is-magnet');
            tok.style.removeProperty('transform');
          }
        }
      }
    }

    function tick(ts) {
      raf = 0;
      if (!motionOn || !desktopQuery.matches || !inView || currentSheetIdx !== 1 || document.hidden) return;
      if (!wMajor || !wMinor) measure();

      const dt = Math.min(0.05, Math.max(0.008, (ts - prevTs) * 0.001));
      prevTs = ts;
      scrollSurge *= Math.pow(0.06, dt);
      const damp = hoverSlow || pointerInside ? 0.24 : 1;
      const mult = damp + scrollSurge;

      offMajor = (offMajor + 40 * mult * dt) % Math.max(1, wMajor);
      offMinor = (offMinor + 28 * mult * dt) % Math.max(1, wMinor);

      const txMajor = -offMajor;
      const txMinor = -wMinor + offMinor;
      majorRibbon.style.transform = `translate3d(${txMajor.toFixed(2)}px,0,0)`;
      minorRibbon.style.transform = `translate3d(${txMinor.toFixed(2)}px,0,0)`;

      if (pointerInside) {
        updateMagnetWave(majorRibbon, txMajor, majorMidY);
        updateMagnetWave(minorRibbon, txMinor, minorMidY);
      }
      raf = requestAnimationFrame(tick);
    }

    function syncRun() {
      const shouldRun = motionOn && desktopQuery.matches && inView && currentSheetIdx === 1 && !document.hidden;
      if (shouldRun) {
        ensureClones();
        if (!raf) {
          prevTs = performance.now();
          raf = requestAnimationFrame(tick);
        }
      } else {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        if (!motionOn || !desktopQuery.matches) clearClones();
      }
      if (currentSheetIdx !== 1) {
        pinnedDomain = null;
        applyFilter(null, null);
      }
    }

    const onScroll = () => {
      if (currentSheetIdx !== 1 || !inView) {
        lastScrollY = window.scrollY;
        return;
      }
      const dy = Math.abs(window.scrollY - lastScrollY);
      lastScrollY = window.scrollY;
      scrollSurge = Math.min(3.6, scrollSurge + dy * 0.045);
    };
    const onEnterTheater = () => { measure(); };
    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || !fineMouse.matches || !motionOn) return;
      if (!theaterLeft) measure();
      pointerX = e.clientX;
      pointerY = e.clientY;
      pointerInside = true;
    };
    const onLeave = () => {
      pointerInside = false;
      $$('.skill-token', theater).forEach((t) => {
        t.classList.remove('is-magnet');
        t.style.removeProperty('transform');
      });
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      syncRun();
    }, { rootMargin: '80px' });
    io.observe(band);

    const ro = new ResizeObserver(() => {
      if (inView && currentSheetIdx === 1) {
        syncRun();
        measure();
      }
    });
    ro.observe(theater);

    const onVis = () => syncRun();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('scroll', onScroll, { passive: true });
    theater.addEventListener('pointerenter', onEnterTheater, { passive: true });
    theater.addEventListener('pointermove', onMove, { passive: true });
    theater.addEventListener('pointerleave', onLeave);

    return {
      sync: syncRun,
      dispose() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        io.disconnect();
        ro.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('scroll', onScroll);
        theater.removeEventListener('pointerenter', onEnterTheater);
        theater.removeEventListener('pointermove', onMove);
        theater.removeEventListener('pointerleave', onLeave);
        rowListeners.forEach((fn) => fn());
        applyFilter(null, null);
        clearClones();
      },
    };
  }

  // --- Section 03 Practice: Awwwards Editorial Cubic-Bézier LeetCode Concepts Graph ---
  function cubicPoint(ax, ay, c1x, c1y, c2x, c2y, bx, by, t) {
    const u = 1 - t;
    const uu = u * u;
    const tt = t * t;
    return [
      uu * u * ax + 3 * uu * t * c1x + 3 * u * tt * c2x + tt * t * bx,
      uu * u * ay + 3 * uu * t * c1y + 3 * u * tt * c2y + tt * t * by,
    ];
  }

  function setupPracticeConstellation(band) {
    const sheet = $('#practice-panel', band);
    const rows = $$('.practice-domains .domain-row', sheet || band);
    const domainWrap = $('.practice-domains', sheet || band);
    const kWords = $$('.practice-statement .k-word', sheet || band);
    const wrap = $('.practice-field-wrap', sheet || band);
    const canvas = $('.practice-constellation-canvas', wrap || band);
    if (!sheet || !wrap || !canvas) return { sync: () => {}, dispose: () => {} };

    const ctx = canvas.getContext('2d');
    if (!ctx) return { sync: () => {}, dispose: () => {} };

    const NODES = [
      { id: 0, label: 'Trees', sub: 'O(log n)', nx: 0.08, ny: 0.34, cluster: 0 },
      { id: 1, label: 'Monotonic Stacks', sub: 'O(n)', nx: 0.22, ny: 0.69, cluster: 3 },
      { id: 2, label: 'Graph BFS / DFS', sub: 'O(V+E)', nx: 0.38, ny: 0.31, cluster: 1 },
      { id: 3, label: 'Balanced BST', sub: 'O(log n)', nx: 0.53, ny: 0.70, cluster: 0 },
      { id: 4, label: 'Sliding Window', sub: 'O(n)', nx: 0.68, ny: 0.32, cluster: 3 },
      { id: 5, label: 'DP States', sub: 'Optimal', nx: 0.82, ny: 0.68, cluster: 2 },
      { id: 6, label: 'Prefix Tries', sub: 'O(L)', nx: 0.93, ny: 0.35, cluster: 0 },
    ];
    const EDGES = [
      [0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [2, 4], [3, 4], [4, 5], [3, 5], [2, 6], [4, 6],
    ];
    const CLUSTERS = {
      0: [0, 3, 6],
      1: [2, 0, 1, 3, 4],
      2: [5, 3, 4],
      3: [1, 4, 2],
    };

    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let inView = false;
    let ptr = { x: -999, y: -999, inside: false };
    let focusCluster = null;
    let pinnedCluster = null;
    let activeNode = 2;
    let pulseStart = performance.now();
    let prevNode = -1;

    function syncStatementKeywords(cluster) {
      kWords.forEach((kw) => {
        if (cluster !== null && Number(kw.dataset.cluster) === cluster) {
          kw.dataset.lit = 'true';
        } else {
          delete kw.dataset.lit;
        }
      });
    }

    function resize() {
      const r = wrap.getBoundingClientRect();
      if (!r.width || !r.height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = Math.round(r.width);
      h = Math.round(r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    function draw(ts = performance.now()) {
      raf = 0;
      if (!w || !h) resize();
      if (!w || !h) return;

      const t = motionOn ? ts * 0.001 : 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const coords = NODES.map((n, idx) => {
        let px = n.nx * w;
        let py = n.ny * h + (motionOn ? Math.sin(t * 1.15 + idx * 1.1) * 2.4 : 0);
        if (ptr.inside) {
          const dx = ptr.x - px;
          const dy = ptr.y - py;
          const dist = Math.hypot(dx, dy);
          if (dist < 130 && dist > 1) {
            const pull = ((130 - dist) / 130) * 5.5;
            px += (dx / dist) * pull;
            py += (dy / dist) * pull;
          }
        }
        return { ...n, px, py };
      });

      if (ptr.inside) {
        let best = 0;
        let bestD = Infinity;
        coords.forEach((c, idx) => {
          const d = Math.hypot(ptr.x - c.px, ptr.y - c.py);
          if (d < bestD) { bestD = d; best = idx; }
        });
        if (bestD < 150 && best !== activeNode) {
          activeNode = best;
          pulseStart = ts;
        }
        if (focusCluster === null) {
          const activeCluster = NODES[activeNode]?.cluster ?? null;
          if (activeCluster !== prevNode) {
            prevNode = activeCluster;
            syncStatementKeywords(bestD < 150 ? activeCluster : null);
          }
        }
      } else if (motionOn && currentSheetIdx === 2) {
        const autoIdx = Math.floor(t * 0.45) % NODES.length;
        if (focusCluster === null && autoIdx !== activeNode) {
          activeNode = autoIdx;
          pulseStart = ts;
          syncStatementKeywords(NODES[activeNode].cluster);
        }
      }

      const litSet = new Set(focusCluster !== null && CLUSTERS[focusCluster] ? CLUSTERS[focusCluster] : [activeNode]);

      // 1. Graceful Cubic Bézier Splines connecting concept nodes + traveling traversal sparks
      EDGES.forEach(([ai, bi], eIdx) => {
        const a = coords[ai];
        const b = coords[bi];
        const touchesLit = focusCluster !== null
          ? (litSet.has(ai) && litSet.has(bi))
          : (ai === activeNode || bi === activeNode);
        if (touchesLit) {
          litSet.add(ai);
          litSet.add(bi);
        }

        const midX = (a.px + b.px) * 0.5;
        const arcOffset = ((ai + bi) % 2 === 0 ? -1 : 1) * 14;
        const c1x = a.px + (midX - a.px) * 0.72;
        const c1y = a.py + arcOffset;
        const c2x = b.px - (b.px - midX) * 0.72;
        const c2y = b.py - arcOffset;

        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, b.px, b.py);
        ctx.strokeStyle = touchesLit ? 'rgba(36, 79, 228, 0.85)' : 'rgba(23, 25, 30, 0.14)';
        ctx.lineWidth = touchesLit ? 1.85 : 1.05;
        ctx.stroke();

        // Luminous data packet tracing exact curved path + short gradient tail
        if (touchesLit && motionOn) {
          const head = (t * 0.72 + eIdx * 0.19) % 1;
          const tail = Math.max(0, head - 0.14);
          const [sx, sy] = cubicPoint(a.px, a.py, c1x, c1y, c2x, c2y, b.px, b.py, head);
          const [tx, ty] = cubicPoint(a.px, a.py, c1x, c1y, c2x, c2y, b.px, b.py, tail);
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(sx, sy);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(sx, sy, 2.7, 0, Math.PI * 2);
          ctx.fillStyle = '#244fe4';
          ctx.fill();
        }
      });

      // Expanding orbital sonar wave around active concept
      const fc = coords[activeNode];
      if (fc && motionOn) {
        const age = ((ts - pulseStart) % 1700) / 1700;
        ctx.beginPath();
        ctx.arc(fc.px, fc.py, 11 + age * 24, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(36, 79, 228, ${(1 - age) * 0.44})`;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }

      // 2. Twin concentric architectural nodes + crisp top/bottom knockout typography
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';

      coords.forEach((c, idx) => {
        const isPrimary = idx === activeNode && focusCluster === null;
        const isLit = litSet.has(idx);
        const r = isPrimary ? 8.5 : isLit ? 6.5 : 5;

        if (isPrimary || isLit) {
          ctx.beginPath();
          ctx.arc(c.px, c.py, r + 4.5, 0, Math.PI * 2);
          ctx.strokeStyle = isPrimary ? 'rgba(23, 25, 30, 0.35)' : 'rgba(36, 79, 228, 0.28)';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(c.px, c.py, r, 0, Math.PI * 2);
        ctx.fillStyle = isPrimary ? '#facc15' : isLit ? '#244fe4' : '#f4f5f8';
        ctx.fill();
        ctx.strokeStyle = isPrimary ? '#17191e' : isLit ? '#244fe4' : '#525868';
        ctx.lineWidth = 1.75;
        ctx.stroke();

        const isTop = c.ny < 0.5;
        const tx = clamp(54, w - 54, c.px);
        const ty = isTop ? Math.max(13, c.py - r - 13) : Math.min(h - 13, c.py + r + 14);
        ctx.font = isPrimary || isLit ? '700 12.5px "Onest", sans-serif' : '600 12px "Onest", sans-serif';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#f4f5f8';
        ctx.lineWidth = 4.5;
        ctx.strokeText(c.label, tx, ty);
        ctx.fillStyle = isPrimary || isLit ? '#17191e' : '#4a5164';
        ctx.fillText(c.label, tx, ty);
      });

      if (motionOn && inView && currentSheetIdx === 2 && !document.hidden) {
        raf = requestAnimationFrame(draw);
      }
    }

    function syncRun() {
      const shouldRun = motionOn && inView && currentSheetIdx === 2 && !document.hidden;
      if (shouldRun) {
        resize();
        if (!raf) raf = requestAnimationFrame(draw);
      } else {
        if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        if (currentSheetIdx === 2) {
          resize();
          draw(performance.now());
        } else {
          focusCluster = null;
          pinnedCluster = null;
          prevNode = -1;
          syncStatementKeywords(null);
          domainWrap?.classList.remove('has-active');
          rows.forEach((r) => r.classList.remove('is-active'));
        }
      }
    }

    function applyCluster(cl) {
      focusCluster = cl;
      syncStatementKeywords(cl);
      domainWrap?.classList.toggle('has-active', cl !== null);
      rows.forEach((r) => r.classList.toggle('is-active', cl !== null && Number(r.dataset.cluster) === cl));
      window.PortfolioStamp?.setFocusTier?.(cl);
      if (!raf && currentSheetIdx === 2) draw(performance.now());
    }

    const rowUnsubs = [];
    rows.forEach((row) => {
      const cl = Number(row.dataset.cluster);
      const onEnter = () => applyCluster(cl);
      const onLeave = () => applyCluster(pinnedCluster);
      const onClick = () => {
        pinnedCluster = pinnedCluster === cl ? null : cl;
        applyCluster(pinnedCluster);
      };
      row.addEventListener('pointerenter', onEnter);
      row.addEventListener('pointerleave', onLeave);
      row.addEventListener('click', onClick);
      row.addEventListener('focus', onEnter);
      row.addEventListener('blur', onLeave);
      rowUnsubs.push(() => {
        row.removeEventListener('pointerenter', onEnter);
        row.removeEventListener('pointerleave', onLeave);
        row.removeEventListener('click', onClick);
        row.removeEventListener('focus', onEnter);
        row.removeEventListener('blur', onLeave);
      });
    });

    const fineMouse = matchMedia('(hover: hover) and (pointer: fine)');
    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || !fineMouse.matches) return;
      const r = wrap.getBoundingClientRect();
      ptr.x = e.clientX - r.left;
      ptr.y = e.clientY - r.top;
      ptr.inside = true;
      if (!raf && currentSheetIdx === 2) raf = requestAnimationFrame(draw);
    };
    const onLeave = () => {
      ptr.inside = false;
      prevNode = -1;
      if (focusCluster === null) syncStatementKeywords(null);
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      syncRun();
    }, { rootMargin: '80px' });
    io.observe(band);

    const ro = new ResizeObserver(() => {
      resize();
      if (currentSheetIdx === 2) draw(performance.now());
    });
    ro.observe(wrap);

    const onVis = () => syncRun();
    document.addEventListener('visibilitychange', onVis);
    wrap.addEventListener('pointermove', onMove, { passive: true });
    wrap.addEventListener('pointerleave', onLeave);

    return {
      sync: syncRun,
      dispose() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        io.disconnect();
        ro.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        wrap.removeEventListener('pointermove', onMove);
        wrap.removeEventListener('pointerleave', onLeave);
        rowUnsubs.forEach((fn) => fn());
        syncStatementKeywords(null);
      },
    };
  }

  let practiceRevealTl = null;
  function playPracticeTypographyReveal(band) {
    practiceRevealTl?.kill();
    practiceRevealTl = null;
    const sheet = $('#practice-panel', band);
    if (!sheet || !motionOn || !window.gsap) return;
    const els = [
      $('.practice-editorial .dot-stage', sheet),
      $('.practice-statement', sheet),
      ...$$('.practice-domains .domain-row', sheet),
      $('.practice-actions-row', sheet),
    ].filter(Boolean);
    if (!els.length) return;
    practiceRevealTl = gsap.fromTo(els,
      { clipPath: 'inset(0 0 100% 0)', y: 12 },
      {
        clipPath: 'inset(0 0 0% 0)',
        y: 0,
        duration: 0.48,
        stagger: 0.045,
        ease: 'power3.out',
        clearProps: 'clipPath,transform',
        onComplete: () => { practiceRevealTl = null; },
      }
    );
  }

  function mount(enabled) {
    unmount();
    motionOn = Boolean(enabled);

    // 1. Mount smooth Ink-to-Dot Dissolve across Hero, Notebook, Stats, Selected Work & Credentials
    particleFields = $$('[data-dot-stage]').map(createDotMatrixField).filter(Boolean);

    const band = $('.notebook-band');
    if (!band) return;

    let bandMounted = false;
    function initBand() {
      if (bandMounted) return;
      bandMounted = true;

      // 2. Rotary typographic seals + Build Skill Theater + Practice Topology Constellation
      disposers.push(startSealRotation(band));
      buildTheater = setupBuildSkillTheater(band);
      if (buildTheater) {
        disposers.push(() => buildTheater.dispose());
        buildTheater.sync();
      }
      practiceLab = setupPracticeConstellation(band);
      if (practiceLab) {
        disposers.push(() => practiceLab.dispose());
        practiceLab.sync();
      }

      // 3. Lusion Cobalt sweeping conduit + entrance reveal
      if (motionOn && window.gsap) {
        const sweep = $('.conduit-sweep', band);
        if (sweep && sweep.getTotalLength) {
          const len = sweep.getTotalLength();
          gsap.set(sweep, { strokeDasharray: len, strokeDashoffset: len });
          disposers.push(() => gsap.set(sweep, { clearProps: 'strokeDasharray,strokeDashoffset' }));
        }
        const revealIo = new IntersectionObserver(([entry]) => {
          if (!entry?.isIntersecting || introPlayed) return;
          introPlayed = true;
          const h2 = $('#notebook-title', band);
          const stmt = $('.study-statement', band);
          const w1 = writeOnElement(h2, 0.55);
          const w2 = writeOnElement(stmt, 0.72);
          if (w1) disposers.push(() => w1.revert());
          if (w2) disposers.push(() => w2.revert());
          if (sweep) {
            const t = gsap.to(sweep, { strokeDashoffset: 0, duration: 0.96, ease: 'power2.out' });
            disposers.push(() => t.kill());
          }
          const studyBursts = particleFields.filter((f) => f.hasBurst && band.contains(f.stageEl));
          studyBursts.forEach((f, idx) => {
            const bt = setTimeout(() => f.burst(0.42), 180 + idx * 75);
            disposers.push(() => clearTimeout(bt));
          });
          revealIo.disconnect();
        }, { threshold: 0.14 });
        revealIo.observe(band);
        disposers.push(() => revealIo.disconnect());
      }

      // Spin rotary credential seal smoothly when hovering Study subjects or metrics
      const kickSeal = (e) => {
        if (!motionOn || e.pointerType !== 'mouse') return;
        sealState.boost = Math.min(180, sealState.boost + 44);
      };
      const studyTargets = $$('#study-panel .k-word, .study-stat, .study-stat-mini', band);
      studyTargets.forEach((el) => {
        el.addEventListener('pointerenter', kickSeal, { passive: true });
        disposers.push(() => el.removeEventListener('pointerenter', kickSeal));
      });
    }

    band._ensureMounted = initBand;
    const bandIo = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      if (window.scrollY < 10 && entry.boundingClientRect.top >= window.innerHeight - 20) return;
      bandIo.disconnect();
      initBand();
    }, { rootMargin: '140px 0px' });
    bandIo.observe(band);
    disposers.push(() => {
      delete band._ensureMounted;
      bandIo.disconnect();
    });
  }

  function unmount() {
    activeTurn?.revert();
    activeTurn = null;
    practiceRevealTl?.kill();
    practiceRevealTl = null;
    disposers.splice(0).forEach((fn) => fn());
    buildTheater = null;
    practiceLab = null;
    particleFields.splice(0).forEach((f) => f?.dispose?.());
  }

  window.PortfolioNotebookFX = {
    mount,
    unmount,
    peelTransition,
    onSelect(idx) {
      currentSheetIdx = clamp(0, 2, Number(idx) || 0);
      const band = $('.notebook-band');
      if (!band) return;
      band._ensureMounted?.();

      const counter = $('[data-notebook-counter]', band);
      if (counter) counter.textContent = `0${currentSheetIdx + 1} / 03`;
      const spread = $('.notebook-spread', band);
      if (spread) spread.dataset.activeSheet = String(currentSheetIdx);

      const sealNum = $('.seal-center-num', band);
      if (sealNum) sealNum.textContent = `0${currentSheetIdx + 1}`;
      window.PortfolioStamp?.setFocusTier?.(null);
      buildTheater?.sync?.();
      practiceLab?.sync?.();
      if (currentSheetIdx === 2) playPracticeTypographyReveal(band);

      const sweep = $('.conduit-sweep', band);
      const beacon = $('.conduit-beacon', band);
      if (sweep && beacon && sweep.getTotalLength) {
        const len = sweep.getTotalLength();
        const stops = [0.22, 0.56, 0.88];
        const pt = sweep.getPointAtLength(len * (stops[currentSheetIdx] ?? 0.22));
        if (motionOn && window.gsap) {
          gsap.to(beacon, { attr: { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1) }, duration: 0.5, ease: 'power3.out' });
        } else {
          beacon.setAttribute('cx', pt.x.toFixed(1));
          beacon.setAttribute('cy', pt.y.toFixed(1));
        }
      }
    },
    onTelemetry(info) {
      if (!info || !motionOn) return;
      if (sealState.lastAzm !== null) {
        let delta = Math.abs(info.angleDeg - sealState.lastAzm);
        if (delta > 180) delta = 360 - delta;
        sealState.boost = Math.min(180, sealState.boost + delta * 1.4);
      }
      sealState.lastAzm = info.angleDeg;
    },
  };
})();
