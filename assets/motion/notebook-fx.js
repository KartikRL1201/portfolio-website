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

  // Roll the facing pages over a horizontal axle as the instrument turns.
  function peelTransition(outgoing, incoming) {
    activeTurn?.revert();
    activeTurn = null;
    if (!incoming) return;
    if (!motionOn || !window.gsap || !outgoing || outgoing === incoming) {
      gsap?.set?.([outgoing, incoming].filter(Boolean), { clearProps: 'transform,rotationY,opacity,zIndex,visibility' });
      return;
    }

    const dir = Number(incoming.dataset.sheet || 0) >= Number(outgoing.dataset.sheet || 0) ? 1 : -1;
    const sels = ['.study-editorial', '.build-skill-theater', '.practice-bottom-stage'];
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
        rotationX: dir * 46,
        y: dir * -48,
        z: -90,
        transformPerspective: 1250,
        duration: 0.28,
        ease: 'power2.in',
      }, 0);
    }
    if (inTargets.length) {
      tl.fromTo(
        inTargets,
        { opacity: 0, rotationX: dir * -50, y: dir * 80, z: -130, transformPerspective: 1250 },
        { opacity: 1, rotationX: 0, y: 0, z: 0, duration: 0.55, ease: 'power3.out', stagger: 0.065 },
        0.15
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
      if (!inView || !motionOn || !pts.length || document.hidden || window.PortfolioScenes.moving()) {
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
      if (!inView || !motionOn || window.PortfolioScenes.moving()) return;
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
      if (isHero && stageEl.closest('.is-projecting')) return;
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
      if (!motionOn || e.button !== 0) return;
      if (e.pointerType === 'touch') scatterBurst(.5);
      else if (stageEl.dataset.dotBurst === '1') scatterBurst(.85);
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
      if (rings[currentSheetIdx]) rings[currentSheetIdx].style.transform = rot;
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
  function identifyPart(rows, selected, pinned) {
    for (const row of rows) {
      row.classList.toggle('is-active', row === selected);
      row.setAttribute('aria-pressed', String(row === pinned));
    }
    const caption = $('.stamp-caption');
    window.PortfolioInstrument.setPart(selected);
    caption.textContent = selected ? $('.domain-name', selected).textContent.trim() : '';
    window.PortfolioStamp?.setFocusTier(selected?.dataset.tier ?? selected?.dataset.cluster ?? null);
  }

  function setupBuildSkillTheater(band, pinnedDomain = null) {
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

    function applyFilter(domain) {
      const allTokens = $$('.skill-token', theater);
      const match = value => domainRows.find(row => row.dataset.domain === value);
      if (currentSheetIdx === 1) identifyPart(domainRows, match(domain), match(pinnedDomain));
      if (!domain) {
        domainWrap?.classList.remove('has-active');
        domainRows.forEach(r => {
          r.classList.remove('is-active');
          r.setAttribute('aria-pressed', 'false');
        });
        allTokens.forEach((t) => t.classList.remove('is-match', 'is-dimmed'));
        return;
      }
      domainWrap?.classList.add('has-active');
      allTokens.forEach((t) => {
        const groups = (t.dataset.groups || '').split(/\s+/);
        const match = groups.includes(domain);
        t.classList.toggle('is-match', match);
        t.classList.toggle('is-dimmed', !match);
      });
    }

    const rowListeners = [];
    domainRows.forEach((row) => {
      const dom = row.dataset.domain;
      const onEnter = e => {
        if (e.type === 'pointerenter' && (!fineMouse.matches || e.pointerType !== 'mouse')) return;
        hoverSlow = true;
        applyFilter(dom);
      };
      const onLeave = e => {
        if (e.type === 'pointerleave' && !fineMouse.matches) return;
        hoverSlow = false;
        applyFilter(pinnedDomain);
      };
      const onClick = () => {
        pinnedDomain = pinnedDomain === dom ? null : dom;
        applyFilter(pinnedDomain);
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
      get pinnedDomain() { return pinnedDomain; },
      sync() {
        if (currentSheetIdx === 1) applyFilter(pinnedDomain);
        syncRun();
      },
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
        applyFilter(null);
        clearClones();
      },
    };
  }

  // --- Practice: a responsive, traversable concept graph ---
  function cubicPoint(ax, ay, c1x, c1y, c2x, c2y, bx, by, t) {
    const u = 1 - t;
    const uu = u * u;
    const tt = t * t;
    return [
      uu * u * ax + 3 * uu * t * c1x + 3 * u * tt * c2x + tt * t * bx,
      uu * u * ay + 3 * uu * t * c1y + 3 * u * tt * c2y + tt * t * by,
    ];
  }

  function setupPracticeConstellation(band, pinnedNode = -1) {
    const sheet = $('#practice-panel', band);
    const rows = $$('.practice-domains .domain-row', sheet || band);
    const domainWrap = $('.practice-domains', sheet || band);
    const kWords = $$('.practice-statement .k-word', sheet || band);
    const wrap = $('.practice-field-wrap', sheet || band);
    const canvas = $('.practice-constellation-canvas', wrap || band);
    if (!sheet || !wrap || !canvas) return { sync: () => {}, dispose: () => {} };

    const ctx = canvas.getContext('2d');
    if (!ctx) return { sync: () => {}, dispose: () => {} };

    // The same seven anchors form a horizontal wave or a vertical braid.
    // Text stays on fixed baselines while the strands and their hubs move.
    const nodes = [
      { label: 'Trees', cluster: 0 },
      { label: 'Monotonic Stacks', cluster: 3 },
      { label: 'Graph BFS / DFS', cluster: 1 },
      { label: 'Balanced BST', cluster: 0 },
      { label: 'Sliding Window', cluster: 3 },
      { label: 'DP States', cluster: 2 },
      { label: 'Prefix Tries', cluster: 0 },
    ];
    const edges = [
      [0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [2, 4], [3, 4], [4, 5], [3, 5], [2, 6], [4, 6],
      [0, 3], [3, 6],
    ];
    const clusters = [[0, 3, 6], [2, 0, 1, 3, 4], [5, 3, 4], [1, 4, 2]];
    const ivory = '#fffdf1', ice = '#97f4ff', gold = '#ffda35';
    const tau = Math.PI * 2;
    let w = 0, h = 0, tall = false;
    let raf = 0, inView = false;
    let focusCluster = null, pinnedCluster = nodes[pinnedNode]?.cluster ?? null;
    let hovered = -1, active = 2;
    let pulseStart = performance.now();

    function syncStatementKeywords(cluster) {
      kWords.forEach(kw => {
        if (Number(kw.dataset.cluster) === cluster) kw.dataset.lit = 'true';
        else delete kw.dataset.lit;
      });
    }

    function resize() {
      // The tab turns in perspective. Size from the resting layout, never its
      // temporary projected bounding box.
      w = wrap.clientWidth;
      h = wrap.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      ctx.lineCap = 'round';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      tall = w < 430 || h > 200;
      const size = tall ? clamp(12, 14, w / 24) : clamp(12.5, 15, w / 41);
      ctx.font = '650 ' + size + 'px "Onest", sans-serif';
      for (const n of nodes) n.width = ctx.measureText(n.label).width;
      const inset = Math.max(42, nodes[6].width / 2 + 6);
      nodes.forEach((n, i) => {
        const progress = i / (nodes.length - 1);
        const side = i % 2 ? 1 : -1;
        if (tall) {
          const span = Math.min(w * .16, w / 2 - n.width - 24);
          n.x = w / 2 + side * span;
          n.y = n.ty = 18 + (h - 36) * progress;
          n.tx = n.x + side * (20 + n.width / 2);
        } else {
          n.x = n.tx = inset + (w - 2 * inset) * progress;
          n.y = h / 2 + side * Math.min(h * .21, h / 2 - 35);
          n.ty = side < 0 ? 11 : h - 11;
        }
      });
    }

    // Fan fine filaments out of the same pair of sockets. Their curvature
    // changes in sequence so a wave can run the entire length of the graph.
    function trace(a, b, bend, wave, lit, head) {
      const dx = (b.px - a.px) * .4, dy = (b.py - a.py) * .4;
      const x1 = tall ? a.px + bend : a.px + dx;
      const y1 = tall ? a.py + dy : a.py + bend;
      const x2 = tall ? b.px + bend : b.px - dx;
      const y2 = tall ? b.py - dy : b.py + bend;
      const strands = lit ? 4 : 1;
      ctx.beginPath();
      for (let j = -strands; j <= strands; j++) {
        if (!j) continue;
        const offset = j * wave;
        const ox = tall ? offset : 0, oy = tall ? 0 : offset;
        ctx.moveTo(a.px, a.py);
        ctx.bezierCurveTo(x1 + ox, y1 + oy, x2 - ox, y2 - oy, b.px, b.py);
      }
      ctx.strokeStyle = lit ? '#8af2ff50' : '#8af2ff20';
      ctx.lineWidth = .8;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(a.px, a.py);
      ctx.bezierCurveTo(x1, y1, x2, y2, b.px, b.py);
      ctx.strokeStyle = lit ? ice : '#c3ebff70';
      ctx.lineWidth = lit ? 1.5 : 1;
      ctx.stroke();
      if (!lit || !motionOn) return;

      const point = t => cubicPoint(a.px, a.py, x1, y1, x2, y2, b.px, b.py, t);
      const [x, y] = point(head);
      ctx.beginPath();
      ctx.moveTo(...point(Math.max(0, head - .09)));
      ctx.lineTo(x, y);
      ctx.strokeStyle = gold;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, tau);
      ctx.fillStyle = ivory;
      ctx.fill();
    }

    function sphere(light, middle, shadow) {
      const fill = ctx.createRadialGradient(-.35, -.45, 0, 0, 0, 1);
      fill.addColorStop(0, light);
      fill.addColorStop(.55, middle);
      fill.addColorStop(1, shadow);
      return fill;
    }
    const pearl = sphere(ivory, '#aaf6ff', '#36a6fa');
    const brass = sphere(ivory, gold, '#ffa120');

    function hub(n, phase, primary) {
      const radius = primary ? 8 : n.lit ? 5.5 : 4;
      ctx.save();
      ctx.translate(n.px, n.py);
      ctx.beginPath();
      ctx.arc(0, 0, radius + 3, 0, tau);
      ctx.fillStyle = '#0e278d';
      ctx.fill();
      ctx.strokeStyle = primary ? gold : n.lit ? ice : '#a0deffad';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (primary) {
        ctx.beginPath();
        ctx.arc(0, 0, 14, phase, phase + 1.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(14 * Math.cos(phase), 14 * Math.sin(phase), 1.8, 0, tau);
        ctx.fillStyle = ivory;
        ctx.fill();
      }
      ctx.scale(radius, radius);
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, tau);
      ctx.fillStyle = primary ? brass : pearl;
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = primary ? gold : n.lit ? ivory : '#c1dcff';
      ctx.fillText(n.label, n.tx, n.ty);
    }

    function draw(ts = performance.now()) {
      raf = 0;
      if (!w || !h || currentSheetIdx !== 2 || document.hidden) return;
      const t = motionOn ? ts * .001 : 0;
      const group = clusters[focusCluster];
      if (!group && hovered < 0 && motionOn && ts - pulseStart > 2400) {
        active = (active + 1) % nodes.length;
        pulseStart = ts;
        syncStatementKeywords(nodes[active].cluster);
      }
      const primary = group ? (focusCluster === pinnedCluster ? pinnedNode : group[0]) : active;
      ctx.clearRect(0, 0, w, h);
      nodes.forEach((n, i) => {
        const shift = motionOn ? Math.sin(t * 1.5 - i * .95) * 2.6 : 0;
        n.px = n.x + (tall ? shift : 0);
        n.py = n.y + (tall ? 0 : shift);
        n.lit = group ? group.includes(i) : i === primary;
      });

      edges.forEach(([a, b], i) => {
        const lit = group ? group.includes(a) && group.includes(b) : a === primary || b === primary;
        if (lit) nodes[a].lit = nodes[b].lit = true;
        const bend = b - a === 4 ? 36 : b - a === 2 ? (a % 2 ? 8 : -8) : 0;
        const wave = 7 + 3 * Math.sin(t * 2.5 - i * .8);
        if (b === primary) [a, b] = [b, a];
        trace(nodes[a], nodes[b], bend, wave, lit, (t * .62 + i * .19) % 1);
      });
      nodes.forEach((n, i) => hub(n, t * 2.5, i === primary));
      if (motionOn && inView) raf = requestAnimationFrame(draw);
    }

    function syncRun() {
      cancelAnimationFrame(raf);
      raf = 0;
      if (currentSheetIdx === 2 && !document.hidden) {
        resize();
        draw();
      }
    }

    function applyCluster(cl, hover = -1) {
      if (currentSheetIdx !== 2) return;
      hovered = hover;
      focusCluster = hovered < 0 ? cl : null;
      syncStatementKeywords(cl);
      domainWrap?.classList.toggle('has-active', cl !== null);
      const match = value => rows.find(row => Number(row.dataset.cluster) === value);
      identifyPart(rows, match(cl), match(pinnedCluster));
      if (!raf && currentSheetIdx === 2) draw(performance.now());
    }

    function toggleCluster(cl, node = clusters[cl][0]) {
      pinnedNode = pinnedNode === node ? -1 : node;
      pinnedCluster = pinnedNode < 0 ? null : cl;
      applyCluster(pinnedCluster);
    }

    const rowUnsubs = [];
    rows.forEach((row) => {
      const cl = Number(row.dataset.cluster);
      const onEnter = e => {
        if (e.type !== 'pointerenter' || (fineMouse.matches && e.pointerType === 'mouse')) applyCluster(cl);
      };
      const onLeave = e => {
        if (e.type !== 'pointerleave' || fineMouse.matches) applyCluster(pinnedCluster);
      };
      const onClick = () => toggleCluster(cl, pinnedCluster === cl ? pinnedNode : clusters[cl][0]);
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
    function pickNode(e) {
      if (!w || !h) return -1;
      const r = wrap.getBoundingClientRect();
      const x = (e.clientX - r.left) * w / r.width;
      const y = (e.clientY - r.top) * h / r.height;
      let best = -1, distance = tall ? 25 : 54;
      nodes.forEach((n, i) => {
        const label = Math.hypot(Math.max(0, Math.abs(n.tx - x) - n.width / 2), n.ty - y);
        const d = Math.min(label, Math.hypot(n.x - x, n.y - y));
        if (d < distance) { best = i; distance = d; }
      });
      return best;
    }
    const onLeave = () => {
      if (hovered !== -1) applyCluster(pinnedCluster);
    };
    const onMove = e => {
      if (e.pointerType !== 'mouse' || !fineMouse.matches) return;
      const next = pickNode(e);
      if (next === hovered) return;
      if (next < 0) return onLeave();
      active = next;
      pulseStart = performance.now();
      applyCluster(nodes[active].cluster, next);
    };
    const onTap = e => {
      const i = pickNode(e);
      if (i >= 0) toggleCluster(nodes[i].cluster, i);
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      syncRun();
    }, { rootMargin: '80px' });
    io.observe(wrap);

    const ro = new ResizeObserver(() => {
      resize();
      if (currentSheetIdx === 2 && !raf) draw(performance.now());
    });
    ro.observe(wrap);

    const onVis = () => syncRun();
    document.addEventListener('visibilitychange', onVis);
    wrap.addEventListener('pointermove', onMove, { passive: true });
    wrap.addEventListener('pointerleave', onLeave);
    wrap.addEventListener('click', onTap);

    return {
      get pinnedNode() { return pinnedNode; },
      sync() {
        if (currentSheetIdx === 2) applyCluster(pinnedCluster);
        syncRun();
      },
      dispose() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        io.disconnect();
        ro.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        wrap.removeEventListener('pointermove', onMove);
        wrap.removeEventListener('pointerleave', onLeave);
        wrap.removeEventListener('click', onTap);
        rowUnsubs.forEach((fn) => fn());
        syncStatementKeywords(null);
      },
    };
  }

  let practiceRevealTl = null;
  function playPracticeTypographyReveal(band) {
    practiceRevealTl?.revert();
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
    // Layout and motion changes remount the effects. Keep the explicit choice,
    // including which node of a multi-node Practice category was tapped.
    const domain = buildTheater?.pinnedDomain;
    const node = practiceLab?.pinnedNode;
    unmount();
    motionOn = Boolean(enabled);
    currentSheetIdx = Number($('.stamp-tab[aria-selected="true"]')?.dataset.pos || 0);
    $('.stamp-caption').textContent = '';
    $$('.domain-row').forEach(row => row.setAttribute('aria-pressed', 'false'));
    window.PortfolioStamp?.setFocusTier(null);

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
      buildTheater = setupBuildSkillTheater(band, domain);
      if (buildTheater) {
        disposers.push(() => buildTheater.dispose());
        buildTheater.sync();
      }
      practiceLab = setupPracticeConstellation(band, node);
      if (practiceLab) {
        disposers.push(() => practiceLab.dispose());
        practiceLab.sync();
      }

      if (motionOn && window.gsap) {
        const revealIo = new IntersectionObserver(([entry]) => {
          if (!entry?.isIntersecting || introPlayed) return;
          introPlayed = true;
          const h2 = $('#notebook-title', band);
          const stmt = $('.study-statement', band);
          const w1 = writeOnElement(h2, 0.55);
          const w2 = writeOnElement(stmt, 0.72);
          if (w1) disposers.push(() => w1.revert());
          if (w2) disposers.push(() => w2.revert());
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

    // Fast jumps to Contact pass through Profile. Do not build its two
    // visualizations or start text masks halfway through that scroll.
    let nearby = false;
    const prepare = () => {
      if (nearby && band._ensureMounted === initBand) {
        initBand();
        bandIo.disconnect();
      }
    };
    band._ensureMounted = initBand;
    const bandIo = new IntersectionObserver(([entry]) => {
      nearby = entry.isIntersecting;
      if (nearby) window.PortfolioScenes.whenStill(prepare);
    }, { rootMargin: '140px 0px' });
    // Reapply the selected row before scroll anchoring measures its height.
    if (domain || node >= 0) initBand();
    else bandIo.observe(band);
    disposers.push(() => {
      delete band._ensureMounted;
      bandIo.disconnect();
    });
  }

  function unmount() {
    activeTurn?.revert();
    activeTurn = null;
    practiceRevealTl?.revert();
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

      $('.stamp-caption').textContent = '';
      window.PortfolioStamp?.setFocusTier?.(null);
      buildTheater?.sync?.();
      practiceLab?.sync?.();
      if (currentSheetIdx === 2) playPracticeTypographyReveal(band);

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
