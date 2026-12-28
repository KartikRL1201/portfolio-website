// Letterform trails and interactive notebook instruments.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));
  let motionOn = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activeTurn = null;
  let currentSheetIdx = 0;
  let disposers = [];
  let particleFields = [];
  let sealState = { angle: 0, lastAzm: null, raf: 0, inView: false, boost: 0 };
  let buildTheater = null;
  let practiceLab = null;
  const compact = matchMedia('(max-width:1020px)');

  const DOT_THEMES = {
    light: ['#244fe4', '#d97706'],
    dark: ['#60a5fa', '#facc15'],
    cover: ['#facc15', '#bfdbfe'],
  };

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
    if (compact.matches) {
      // The reel already moves the whole spread on narrow screens. Give
      // only the new page a short entrance, with no per-row layout reads.
      const turn = incoming.animate([
        { opacity: .28, transform: 'translateY(' + dir * 12 + 'px)' },
        { opacity: 1, transform: 'none' },
      ], { duration: 260, easing: 'ease-out' });
      activeTurn = { revert: () => turn.cancel() };
      turn.onfinish = () => { activeTurn = null; };
      return;
    }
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

  // --- Sample ink once, then lift staggered rows of ink along the stroke ---
  function createDotMatrixField(stageEl) {
    const textEl = $('.dot-text', stageEl);
    const canvas = $('.dot-particles', stageEl);
    if (!stageEl || !textEl || !canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const theme = stageEl.dataset.dotTheme || 'light';
    const padX = Number(stageEl.dataset.dotPadX || 32);
    const padY = Number(stageEl.dataset.dotPadY || 24);
    const span = Number(stageEl.dataset.dotSpan || 84);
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
    let sampledW = 0;
    let sampledH = 0;
    const ptr = { x: 0, y: 0, ux: 1, uy: 0, inside: false };

    function clearTrail() {
      heat = burstHeat = 0;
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
      if (!inView || !motionOn || !pts.length || window.PortfolioScenes.hidden || window.PortfolioScenes.moving()) {
        clearTrail();
        return;
      }

      // A wedge trails the pen. Each row peels away on a slightly
      // different bearing. Keep the underlying ink intact at all times.
      const dpr = canvas.width / w;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const { x, y, ux, uy } = ptr;
      for (const p of pts) {
        const dx = p.ox - x, dy = p.oy - y;
        const along = (dx * ux + dy * uy) / span;
        const across = (dy * ux - dx * uy) / span;
        const wake = Math.max(0, 1 - Math.abs(along + .34) / .94);
        const blade = Math.max(0, 1 - Math.abs(across + .28 * along) / (.08 + .23 * wake));
        const lift = wake * blade * heat;
        let alpha = lift;
        if (lift > .01) {
          const rake = (p.oy % 11) / 11;
          const pull = span * lift * (.23 + .42 * rake);
          p.vx += (ux + uy * .55) * pull * .25;
          p.vy += (uy - ux * .55) * pull * .25;
        }
        if (!p.vx && !p.vy && !burstHeat) continue;
        p.vx = (p.vx + (p.ox - p.x) * .19) * .69;
        p.vy = (p.vy + (p.oy - p.y) * .19) * .69;
        p.x += p.vx;
        p.y += p.vy;
        const disp = Math.abs(p.x - p.ox) + Math.abs(p.y - p.oy);
        if (disp < .25 && Math.abs(p.vx) + Math.abs(p.vy) < .2) {
          p.x = p.ox;
          p.y = p.oy;
          p.vx = p.vy = 0;
        }
        alpha = Math.max(alpha, burstHeat, Math.min(1, disp / 12) * heat * 3);
        if (alpha < .035) continue;
        ctx.globalAlpha = Math.min(.95, alpha);
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x, p.y, p.s + Math.min(5, Math.abs(p.vx)), p.s);
      }
      heat *= .84;
      burstHeat *= .86;
      if (heat < .015 && burstHeat < .02) {
        clearTrail();
        return;
      }
      canvas.style.opacity = '1';
      if (burstHeat > .03) textEl.style.opacity = 1 - burstHeat * .85;
      else textEl.style.removeProperty('opacity');
      raf = requestAnimationFrame(stepFrame);
    }

    const kick = (r = textEl.getBoundingClientRect()) => {
      if (!inView || !motionOn || window.PortfolioScenes.moving()) return;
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
      const x = e.clientX - r.left + padX;
      const y = e.clientY - r.top + padY;
      const dx = x - ptr.x, dy = y - ptr.y;
      const speed = Math.hypot(dx, dy);
      if (ptr.inside && speed > .4) {
        ptr.ux = dx / speed;
        ptr.uy = dy / speed;
        heat = Math.min(1, heat + speed / 24);
        kick(r);
      }
      ptr.x = x;
      ptr.y = y;
      ptr.inside = true;
    };
    const onLeave = () => { ptr.inside = false; };

    const io = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      if (!inView && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        ptr.inside = false;
        clearTrail();
      }
    }, { rootMargin: '100px' });
    io.observe(stageEl);

    const ro = new ResizeObserver(() => {
      pts = [];
    });
    ro.observe(textEl);

    const onBurst = (e) => {
      if (!motionOn || e.button !== 0) return;
      // A vertical swipe cancels pointerup. Only sample glyphs for taps.
      if (e.pointerType === 'touch') {
        if (e.type === 'pointerup') scatterBurst(.5);
      } else if (e.type === 'pointerdown' && stageEl.dataset.dotBurst === '1') scatterBurst(.85);
    };
    stageEl.addEventListener('pointermove', onMove, { passive: true });
    stageEl.addEventListener('pointerleave', onLeave);
    stageEl.addEventListener('pointerdown', onBurst, { passive: true });
    stageEl.addEventListener('pointerup', onBurst, { passive: true });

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
        stageEl.removeEventListener('pointerdown', onBurst);
        stageEl.removeEventListener('pointerup', onBurst);
        clearTrail();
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
      if (!sealState.inView || !motionOn || window.PortfolioScenes.hidden) return;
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
      if (!window.PortfolioScenes.hidden && sealState.inView && !sealState.raf) {
        prevTs = performance.now();
        sealState.raf = requestAnimationFrame(tick);
      }
    };
    const stopVisibility = window.PortfolioScenes.onVisibility(onVis);

    return () => {
      if (sealState.raf) cancelAnimationFrame(sealState.raf);
      sealState.raf = 0;
      io.disconnect();
      stopVisibility();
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
      if (!motionOn || !desktopQuery.matches || !inView || currentSheetIdx !== 1 || window.PortfolioScenes.hidden) return;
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
      const shouldRun = motionOn && desktopQuery.matches && inView && currentSheetIdx === 1 && !window.PortfolioScenes.hidden;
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

    const stopVisibility = window.PortfolioScenes.onVisibility(syncRun);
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
        stopVisibility();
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
    let w = 0, h = 0, tall = false, pixelRatio = 0;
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
      const width = wrap.clientWidth, height = wrap.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w === width && h === height && pixelRatio === dpr) return;
      w = width;
      h = height;
      pixelRatio = dpr;
      if (!w || !h) return;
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
      if (!inView || !w || !h || currentSheetIdx !== 2 || window.PortfolioScenes.hidden) return;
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
      if (motionOn) {
        if (compact.matches && window.PortfolioScenes.moving()) window.PortfolioScenes.whenStill(syncRun);
        else raf = requestAnimationFrame(draw);
      }
    }

    function syncRun() {
      cancelAnimationFrame(raf);
      raf = 0;
      if (inView && currentSheetIdx === 2 && !window.PortfolioScenes.hidden) {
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

    const stopVisibility = window.PortfolioScenes.onVisibility(syncRun);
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
        inView = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        io.disconnect();
        ro.disconnect();
        stopVisibility();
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
    // visualizations halfway through that scroll.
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
    }, { rootMargin: compact.matches ? '1200px 0px' : '140px 0px' });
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
      if (currentSheetIdx === 2 && !compact.matches) playPracticeTypographyReveal(band);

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
