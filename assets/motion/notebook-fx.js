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
      if (!moving) return false;
      const tr = getComputedStyle(moving).transform;
      return tr && tr !== 'none' && tr !== 'matrix(1, 0, 0, 1, 0, 0)';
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

      const walker = document.createTreeWalker(textEl, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const str = node.textContent;
        if (!str || !str.trim()) continue;
        const parent = node.parentElement || textEl;
        const pcs = getComputedStyle(parent);
        const range = document.createRange();
        range.selectNodeContents(node);
        const nr = range.getBoundingClientRect();
        if (!nr.width || !nr.height) continue;

        og.font = `${pcs.fontWeight} ${pcs.fontSize} ${pcs.fontFamily}`;
        if ('letterSpacing' in og && pcs.letterSpacing) og.letterSpacing = pcs.letterSpacing;
        og.fillStyle = pcs.color || (theme === 'light' ? '#17191e' : '#ffffff');
        og.textBaseline = 'alphabetic';
        const metrics = og.measureText(str);
        const asc = metrics.actualBoundingBoxAscent || parseFloat(pcs.fontSize) * 0.72;
        const desc = metrics.actualBoundingBoxDescent || parseFloat(pcs.fontSize) * 0.12;
        const xDraw = (nr.left - hostRect.left) + padX + (nr.width - metrics.width) * 0.5;
        const yDraw = (nr.top - hostRect.top) + padY + (nr.height - (asc + desc)) * 0.5 + asc;
        og.fillText(str, xDraw, yDraw);
      }

      const data = og.getImageData(0, 0, w, h).data;
      pts = [];
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const idx = (y * w + x) * 4;
          const a = data[idx + 3];
          if (a > 105) {
            const mod = (x * 7 + y * 13) % 19;
            let color;
            if (mod === 0) color = sparks[0];
            else if ((x + y) % 31 === 0) color = sparks[1];
            else color = `rgb(${data[idx]},${data[idx + 1]},${data[idx + 2]})`;
            pts.push({ ox: x, oy: y, x, y, vx: 0, vy: 0, c: color, s: a > 205 ? 2.2 : 1.7 });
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
      if (inView) {
        document.fonts?.ready?.then(() => { if (inView) sample(); });
      } else if (raf) {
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
      if (inView) sample();
    });
    ro.observe(textEl);

    stageEl.addEventListener('pointermove', onMove, { passive: true });
    stageEl.addEventListener('pointerleave', onLeave);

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

  // --- Section 03 Practice: Pioneer-Adapted Generative Algorithmic Silk Manifold ---
  function setupPracticeConstellation(band) {
    const sheet = $('#practice-panel', band);
    const rows = $$('.practice-domains .domain-row', sheet || band);
    const domainWrap = $('.practice-domains', sheet || band);
    const wrap = $('.practice-field-wrap', sheet || band);
    const canvas = $('.practice-constellation-canvas', wrap || band);
    if (!sheet || !wrap || !canvas) return { sync: () => {}, dispose: () => {} };

    const ctx = canvas.getContext('2d');
    if (!ctx) return { sync: () => {}, dispose: () => {} };

    // Harmonic presets morph smoothly when switching pattern rows (Trees / Graphs / DP / Stacks)
    const MODES = [
      { freq: 3.1, amp: 0.24, spread: 0.72, pinch: 0.35 }, // 0: Trees & branching harmonics
      { freq: 4.4, amp: 0.28, spread: 0.88, pinch: 0.12 }, // 1: Multi-path braided graph wave
      { freq: 2.2, amp: 0.34, spread: 0.56, pinch: 0.82 }, // 2: DP converging optimal envelope
      { freq: 6.0, amp: 0.19, spread: 0.65, pinch: 0.22 }, // 3: High-frequency monotonic cascade
    ];
    const STRANDS = 22;
    const SAMPLES = 44;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let inView = false;
    let ptr = { x: -999, y: -999, inside: false, weight: 0 };
    let pinnedCluster = null;
    let cur = { freq: 3.8, amp: 0.27, spread: 0.78, pinch: 0.24 };
    let tgt = { ...cur };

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
      cur.freq += (tgt.freq - cur.freq) * 0.08;
      cur.amp += (tgt.amp - cur.amp) * 0.08;
      cur.spread += (tgt.spread - cur.spread) * 0.08;
      cur.pinch += (tgt.pinch - cur.pinch) * 0.08;
      ptr.weight += ((ptr.inside ? 1 : 0) - ptr.weight) * 0.12;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const midY = h * 0.5;
      const influenceR = Math.min(220, w * 0.24);

      for (let s = 0; s < STRANDS; s++) {
        const u = s / (STRANDS - 1); // 0..1 strand index
        const centered = u - 0.5;
        const isCobalt = s % 3 === 1;
        const isGold = s === 5 || s === 16;

        ctx.beginPath();
        for (let i = 0; i <= SAMPLES; i++) {
          const p = i / SAMPLES; // 0..1 across width
          const x = p * w;
          const taper = Math.sin(p * Math.PI); // seamless feather at both ends
          const pinchEnv = 1 - cur.pinch * Math.pow(Math.abs(p - 0.5) * 2, 1.4);
          const wave1 = Math.sin(p * Math.PI * cur.freq - t * 1.35 + centered * 3.8);
          const wave2 = Math.cos(p * Math.PI * (cur.freq * 0.65) + t * 0.85 - centered * 2.1);
          let y = midY
            + centered * h * cur.spread * (0.28 + 0.72 * pinchEnv)
            + (wave1 * 0.68 + wave2 * 0.32) * h * cur.amp * taper * (0.45 + Math.abs(centered));

          // Smooth cursor magnetic field ripple
          if (ptr.weight > 0.02) {
            const dx = x - ptr.x;
            const dy = y - ptr.y;
            const d = Math.hypot(dx, dy);
            if (d < influenceR) {
              const k = (1 - d / influenceR);
              const sCurve = k * k * (3 - 2 * k) * ptr.weight;
              const pushSign = Math.sign(dy || (centered >= 0 ? 1 : -1));
              y += pushSign * sCurve * 22 + Math.sin(p * 18 - t * 4) * sCurve * 4;
            }
          }

          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        if (isGold) {
          ctx.strokeStyle = 'rgba(217, 119, 6, 0.52)';
          ctx.lineWidth = 1.25;
        } else if (isCobalt) {
          const proximity = 0.24 + (1 - Math.abs(centered) * 1.4) * 0.32;
          ctx.strokeStyle = `rgba(36, 79, 228, ${clamp(0.18, 0.68, proximity).toFixed(2)})`;
          ctx.lineWidth = Math.abs(centered) < 0.16 ? 1.35 : 0.9;
        } else {
          const inkAlpha = 0.10 + (1 - Math.abs(centered) * 1.5) * 0.18;
          ctx.strokeStyle = `rgba(23, 25, 30, ${clamp(0.08, 0.30, inkAlpha).toFixed(2)})`;
          ctx.lineWidth = 0.8;
        }
        ctx.stroke();

        // Ambient glowing micro-data pulses flowing smoothly along core Cobalt & Gold ribbons
        if (motionOn && (isGold || s % 4 === 1)) {
          const streamCount = 2;
          for (let k = 0; k < streamCount; k++) {
            const p = ((t * (0.12 + u * 0.06) + u * 0.7 + k * 0.5) % 1);
            const x = p * w;
            const taper = Math.sin(p * Math.PI);
            const pinchEnv = 1 - cur.pinch * Math.pow(Math.abs(p - 0.5) * 2, 1.4);
            const wave1 = Math.sin(p * Math.PI * cur.freq - t * 1.35 + centered * 3.8);
            const wave2 = Math.cos(p * Math.PI * (cur.freq * 0.65) + t * 0.85 - centered * 2.1);
            const y = midY
              + centered * h * cur.spread * (0.28 + 0.72 * pinchEnv)
              + (wave1 * 0.68 + wave2 * 0.32) * h * cur.amp * taper * (0.45 + Math.abs(centered));
            ctx.beginPath();
            ctx.arc(x, y, isGold ? 2.4 : 1.9, 0, Math.PI * 2);
            ctx.fillStyle = isGold ? '#facc15' : '#244fe4';
            ctx.globalAlpha = taper * 0.92;
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }
      }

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
          pinnedCluster = null;
          tgt = { freq: 3.8, amp: 0.27, spread: 0.78, pinch: 0.24 };
          domainWrap?.classList.remove('has-active');
          rows.forEach((r) => r.classList.remove('is-active'));
        }
      }
    }

    function applyCluster(cl) {
      domainWrap?.classList.toggle('has-active', cl !== null);
      rows.forEach((r) => r.classList.toggle('is-active', cl !== null && Number(r.dataset.cluster) === cl));
      window.PortfolioStamp?.setFocusTier?.(cl);
      tgt = cl !== null && MODES[cl] ? { ...MODES[cl] } : { freq: 3.8, amp: 0.27, spread: 0.78, pinch: 0.24 };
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
    const onLeave = () => { ptr.inside = false; };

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
      },
    };
  }

  function mount(enabled) {
    unmount();
    motionOn = Boolean(enabled);

    // 1. Mount smooth Ink-to-Dot Dissolve across Hero, Notebook, Stats, Selected Work & Credentials
    particleFields = $$('[data-dot-stage]').map(createDotMatrixField).filter(Boolean);

    const band = $('.notebook-band');
    if (!band) return;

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
        particleFields.filter((f) => f.hasBurst && $('#study-panel', band)?.contains(f.stageEl)).forEach((f, i) => {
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

      const counter = $('[data-notebook-counter]', band);
      if (counter) counter.textContent = `0${currentSheetIdx + 1} / 03`;
      const spread = $('.notebook-spread', band);
      if (spread) spread.dataset.activeSheet = String(currentSheetIdx);

      const sealNum = $('.seal-center-num', band);
      if (sealNum) sealNum.textContent = `0${currentSheetIdx + 1}`;
      window.PortfolioStamp?.setFocusTier?.(null);
      buildTheater?.sync?.();
      practiceLab?.sync?.();

      if (currentSheetIdx === 2 && motionOn) {
        particleFields.filter((f) => f.hasBurst && $('#practice-panel', band)?.contains(f.stageEl)).forEach((f) => {
          setTimeout(() => f.burst(0.42), 520);
        });
      }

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
