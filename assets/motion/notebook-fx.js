// Kinetic effects for Chapter 02 (#notebook — Section 01 Study & Master Stage).
// Pure mouse-and-scroll reactive craft adapted from Awwwards references:
// - Pioneer cursor glyph particle dispersion on giant headline & metrics
// - Inaacionalikil scroll-assembled bare-paper numbers & rotating circular credential seal
// - Lusion Cobalt sweeping Bézier conduit & Print-Effects writeOn brushed statement reveal
// - KPR crisp 3D Y-axis edge-turn chapter transition
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));

  let motionOn = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeTurn = null;
  let maskSeq = 0;
  let introPlayed = false;
  let currentSheetIdx = 0;
  let disposers = [];
  let particleFields = [];
  let sealState = { angle: 0, lastAzm: null, raf: 0, inView: false, boost: 0 };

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

  // --- KPR / Lusion crisp 3D edge-turn sheet swap (no box/flap clutter over 3D) ---
  function peelTransition(outgoing, incoming) {
    activeTurn?.revert();
    activeTurn = null;
    if (!incoming) return;
    if (!motionOn || !window.gsap || !outgoing || outgoing === incoming) {
      gsap?.set?.([outgoing, incoming].filter(Boolean), { clearProps: 'transform,rotationY,opacity,zIndex,visibility' });
      return;
    }

    const dir = Number(incoming.dataset.sheet || 0) >= Number(outgoing.dataset.sheet || 0) ? 1 : -1;
    const outTargets = ['.study-editorial', '.study-stats', '.build-skill-theater']
      .map((sel) => $(sel, outgoing))
      .filter(Boolean);
    const inTargets = ['.study-editorial', '.study-stats', '.build-skill-theater']
      .map((sel) => $(sel, incoming))
      .filter(Boolean);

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

  // --- Unified Pioneer / Inaacionalikil Cursor & Scroll Particle Cloud Engine ---
  function createGlyphParticleField(hoverTarget, textEl, canvas, opts = {}) {
    if (!hoverTarget || !textEl || !canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const padX = opts.padX ?? 22;
    const padY = opts.padY ?? 16;
    const radius = opts.radius ?? 72;
    const forceMul = opts.force ?? 5.6;
    const step = opts.step ?? 3;
    const radiusSq = radius * radius;

    let pts = [];
    let w = 0;
    let h = 0;
    let raf = 0;
    let inView = false;
    let activeHeat = 0;
    const ptr = { x: -999, y: -999, inside: false };

    function sample() {
      const rect = textEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = Math.ceil(rect.width + padX * 2);
      h = Math.ceil(rect.height + padY * 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const og = off.getContext('2d');
      const cs = getComputedStyle(textEl);
      og.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if ('letterSpacing' in og && cs.letterSpacing) og.letterSpacing = cs.letterSpacing;
      og.fillStyle = '#17191e';
      og.textBaseline = 'alphabetic';
      const label = textEl.textContent.trim();
      const metrics = og.measureText(label);
      const asc = metrics.actualBoundingBoxAscent || parseFloat(cs.fontSize) * 0.72;
      const desc = metrics.actualBoundingBoxDescent || parseFloat(cs.fontSize) * 0.12;
      const xStart = padX + (rect.width - metrics.width) * 0.5;
      const yBase = padY + (rect.height - (asc + desc)) * 0.5 + asc;
      og.fillText(label, xStart, yBase);

      const data = og.getImageData(0, 0, w, h).data;
      pts = [];
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const a = data[(y * w + x) * 4 + 3];
          if (a > 105) {
            const pick = ((x * 7 + y * 13) % 11 === 0) ? '#244fe4'
              : ((x + y) % 29 === 0) ? '#d97706'
              : '#17191e';
            pts.push({ ox: x, oy: y, x, y, vx: 0, vy: 0, c: pick, s: a > 205 ? 2.2 : 1.7 });
          }
        }
      }
    }

    function stepFrame() {
      raf = 0;
      if (!inView || !motionOn || !pts.length || document.hidden) {
        canvas.style.opacity = '0';
        textEl.style.opacity = '1';
        return;
      }
      const dpr = canvas.width / Math.max(1, w);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      let moving = ptr.inside;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (ptr.inside) {
          const dx = p.x - ptr.x;
          const dy = p.y - ptr.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < radiusSq && distSq > 1) {
            const dist = Math.sqrt(distSq);
            const force = ((radius - dist) / radius) * forceMul;
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }
        p.vx += (p.ox - p.x) * 0.19;
        p.vy += (p.oy - p.y) * 0.19;
        p.vx *= 0.74;
        p.vy *= 0.74;
        p.x += p.vx;
        p.y += p.vy;
        if (Math.abs(p.vx) > 0.08 || Math.abs(p.vy) > 0.08 || Math.abs(p.ox - p.x) > 0.25 || Math.abs(p.oy - p.y) > 0.25) {
          moving = true;
        }
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x - p.s * 0.5, p.y - p.s * 0.5, p.s, p.s);
      }

      if (moving) {
        activeHeat = 1;
        canvas.style.opacity = '1';
        textEl.style.opacity = '0';
        raf = requestAnimationFrame(stepFrame);
      } else {
        activeHeat = 0;
        canvas.style.opacity = '0';
        textEl.style.opacity = '1';
      }
    }

    const kick = () => {
      if (!raf && inView && motionOn) {
        if (!pts.length) sample();
        if (pts.length) raf = requestAnimationFrame(stepFrame);
      }
    };

    const scatterBurst = (strength = 1) => {
      if (!motionOn || !inView) return;
      if (!pts.length) sample();
      if (!pts.length) return;
      const cx = w * 0.5;
      const cy = h * 0.5;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const dx = p.ox - cx;
        const dy = p.oy - cy;
        const len = Math.hypot(dx, dy) || 1;
        const jitter = ((i * 37) % 19) * 0.35 - 3.2;
        p.x = p.ox + (dx / len) * (24 * strength) + jitter * 4;
        p.y = p.oy + (dy / len) * (18 * strength) + ((i % 7) - 3) * 4;
        p.vx = (dx / len) * 2.8 * strength;
        p.vy = (dy / len) * 2.4 * strength;
      }
      kick();
    };

    const fineMouse = matchMedia('(hover: hover) and (pointer: fine)');
    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || !fineMouse.matches || !motionOn) return;
      const r = textEl.getBoundingClientRect();
      ptr.x = e.clientX - r.left + padX;
      ptr.y = e.clientY - r.top + padY;
      ptr.inside = true;
      kick();
    };
    const onLeave = () => {
      ptr.inside = false;
      if (activeHeat) kick();
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      if (inView) {
        document.fonts?.ready?.then(sample);
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        canvas.style.opacity = '0';
        textEl.style.opacity = '1';
      }
    }, { rootMargin: '100px' });
    io.observe(hoverTarget);

    const ro = new ResizeObserver(() => {
      if (inView) sample();
    });
    ro.observe(textEl);

    hoverTarget.addEventListener('pointermove', onMove, { passive: true });
    hoverTarget.addEventListener('pointerleave', onLeave);

    return {
      burst: scatterBurst,
      dispose() {
        if (raf) cancelAnimationFrame(raf);
        io.disconnect();
        ro.disconnect();
        hoverTarget.removeEventListener('pointermove', onMove);
        hoverTarget.removeEventListener('pointerleave', onLeave);
        canvas.style.opacity = '0';
        textEl.style.opacity = '1';
      },
    };
  }

  // --- Rotary Typographic Seal Loop (accelerated by 3D telemetry / scroll velocity) ---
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
    const domainWrap = $('.build-domains', band);
    const domainRows = $$('.domain-row', domainWrap || band);
    const theater = $('.build-skill-theater', band);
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
    let hoveredDomain = null;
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
        allTokens.forEach((t) => {
          t.classList.remove('is-match', 'is-dimmed');
        });
        window.PortfolioStamp?.setFocusTier?.(null);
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
        hoveredDomain = dom;
        hoverSlow = true;
        applyFilter(dom, tier);
      };
      const onLeave = () => {
        hoveredDomain = null;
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

    function measure() {
      if (majorBase) wMajor = Math.max(240, majorBase.offsetWidth);
      if (minorBase) wMinor = Math.max(240, minorBase.offsetWidth);
      theaterLeft = theater.getBoundingClientRect().left;
      const r1 = majorRibbon.getBoundingClientRect();
      const r2 = minorRibbon.getBoundingClientRect();
      majorMidY = r1.top + r1.height * 0.5;
      minorMidY = r2.top + r2.height * 0.5;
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
        hoveredDomain = null;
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
    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || !fineMouse.matches || !motionOn) return;
      measure();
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
        theater.removeEventListener('pointermove', onMove);
        theater.removeEventListener('pointerleave', onLeave);
        rowListeners.forEach((fn) => fn());
        applyFilter(null, null);
        clearClones();
      },
    };
  }

  let buildTheater = null;

  function mount(enabled) {
    unmount();
    motionOn = Boolean(enabled);
    const band = $('.notebook-band');
    if (!band) return;

    // 1. Headline Pioneer particle scatter
    const titleStage = $('.notebook-headline-stage', band);
    const titleEl = $('#notebook-title', titleStage || band);
    const titleCanvas = $('.notebook-title-particles', titleStage || band);
    const titleField = createGlyphParticleField(titleStage, titleEl, titleCanvas, {
      padX: 44,
      padY: 32,
      radius: 88,
      force: 6.2,
      step: 3,
    });
    if (titleField) particleFields.push(titleField);

    // 2. Inaacionalikil bare-paper bottom metrics particle fields
    const statFields = $$('.nb-particle-stat', band).map((statEl) => {
      const valEl = $('.stat-value', statEl);
      const cEl = $('.stat-particles', statEl);
      const field = createGlyphParticleField(statEl, valEl, cEl, {
        padX: 32,
        padY: 20,
        radius: 68,
        force: 5.6,
        step: 3,
      });
      if (field) particleFields.push(field);
      return field;
    }).filter(Boolean);

    // 3. Rotary typographic credential seal + Build Kinetic Skill Theater
    disposers.push(startSealRotation(band));
    buildTheater = setupBuildSkillTheater(band);
    if (buildTheater) {
      disposers.push(() => buildTheater.dispose());
      buildTheater.sync();
    }

    // 4. Lusion Cobalt sweeping conduit + scroll/entrance reveal
    if (motionOn && window.gsap) {
      const sweep = $('.conduit-sweep', band);
      if (sweep && sweep.getTotalLength) {
        const len = sweep.getTotalLength();
        gsap.set(sweep, { strokeDasharray: len, strokeDashoffset: len });
        disposers.push(() => gsap.set(sweep, { clearProps: 'strokeDasharray,strokeDashoffset' }));
      }
      const io = new IntersectionObserver(([entry]) => {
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
        // Assemble bottom bare-paper numbers cleanly from subtle dispersed constellations
        statFields.forEach((f, i) => {
          setTimeout(() => f.burst(0.42), i * 45);
        });
        io.disconnect();
      }, { threshold: 0.14 });
      io.observe(band);
      disposers.push(() => io.disconnect());
    }
  }

  function unmount() {
    activeTurn?.revert();
    activeTurn = null;
    disposers.splice(0).forEach((fn) => fn());
    buildTheater = null;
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

      const counter = $('[data-notebook-counter]', band);
      if (counter) counter.textContent = `0${currentSheetIdx + 1} / 03`;
      const spread = $('.notebook-spread', band);
      if (spread) spread.dataset.activeSheet = String(currentSheetIdx);

      const sealNum = $('.seal-center-num', band);
      if (sealNum) sealNum.textContent = `0${currentSheetIdx + 1}`;
      buildTheater?.sync?.();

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
