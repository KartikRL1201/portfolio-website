(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const cover = $('.cover'), toggle = $('.motion-switch');
  let terrain = window.createTerrain?.() || null;
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const desktopWorkQuery = matchMedia('(min-width: 921px)');
  const svgNS = 'http://www.w3.org/2000/svg';
  const clamp = gsap.utils.clamp;

  let sealOrbit;
  let scrollLocked = false;
  let choice, stop, scroller, smoothHandle, active = false, introduced = false, surveyed = false;
  let tabTween, kickOrbitFn, portalTrigger, coverLinks, pauseLaptop;
  let shotWidth = window.innerWidth, shotProgress = 0;
  try { choice = localStorage.getItem('portfolio-motion'); } catch { /* Storage is optional. */ }

  // A chosen destination bypasses the pinned camera distance. Wheel, swipe
  // and scrollbar input still drive the actual camera in either direction.
  function scrollToSection(el, immediate = false) {
    if (!el) return;
    const top = el.id === 'top';
    if (immediate) {
      coverLinks?.cancel();
      const y = top ? 0 : el.getBoundingClientRect().top + scrollY - $('.mast').offsetHeight;
      window.PortfolioMotion.scrollToY(Math.round(y));
      return;
    }
    if (top && coverLinks && smoothHandle) return coverLinks.home(smoothHandle.scrollTo);
    if (!top) coverLinks?.open();
    const y = top ? 0 : Math.max(0, Math.round(el.getBoundingClientRect().top + scrollY - $('.mast').offsetHeight));
    if (smoothHandle) smoothHandle.scrollTo(y, { duration: .82 });
    else window.scrollTo({ top: y, behavior: active ? 'smooth' : 'instant' });
  }

  // Unified adaptive smooth wheel/trackpad scroll over native document scrollbar.
  function smoothScroll() {
    smoothHandle = window.PortfolioTransition?.createSmoothScroll?.({ handleAnchors: true, onAnchor: scrollToSection }) || null;
    scroller = smoothHandle?.instance || null;
    if (scrollLocked || !$('#site-index').hidden) scroller?.stop();
    return () => {
      smoothHandle?.destroy?.();
      smoothHandle = null;
      scroller = null;
    };
  }

  // Pointer-effects (`cursorFollower`, `magnetic`, `tilt`) + hover-effects (`textRoll`, `underlineSweep`).
  function attachPointerSuite(signal, disposers) {
    if (!mouse.matches) return;

    function addHotListeners(control, on, off) {
      let hovered = false, focused = false, hot = false;
      const sync = () => {
        const next = hovered || focused;
        if (next === hot) return;
        hot = next;
        (hot ? on : off)();
      };
      control.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovered = true; sync(); } }, { signal });
      control.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hovered = false; sync(); } }, { signal });
      control.addEventListener('focusin', (e) => { focused = e.target.matches(':focus-visible'); sync(); }, { signal });
      control.addEventListener('focusout', (e) => { if (!control.contains(e.relatedTarget)) { focused = false; sync(); } }, { signal });
    }

    $$('[data-hover="roll"]').forEach((control) => {
      const target = $('[data-roll-label]', control) || control;
      const mask = document.createElement('span');
      const line = document.createElement('span');
      const copy = document.createElement('span');
      const nodes = [...target.childNodes];
      mask.style.cssText = 'display:inline-grid;overflow:visible clip';
      line.style.gridArea = copy.style.gridArea = '1 / 1';
      copy.setAttribute('aria-hidden', 'true');
      copy.style.userSelect = 'none';
      copy.append(...nodes.map((n) => n.cloneNode(true)));
      target.insertBefore(mask, nodes[0] ?? null);
      line.append(...nodes);
      mask.append(line, copy);
      const clearance = () => {
        const r = document.createRange();
        r.selectNodeContents(line);
        const rectH = r.getBoundingClientRect().height;
        const lh = line.getBoundingClientRect().height;
        if (!lh || !rectH) return 118;
        const room = Math.max(0, (rectH - lh) / 2);
        mask.style.paddingBlock = `${room}px`;
        mask.style.marginBlock = `${-room}px`;
        return (100 * (mask.getBoundingClientRect().height || lh)) / lh;
      };
      gsap.set(copy, { yPercent: clearance() });
      addHotListeners(control, () => {
        const travel = clearance();
        gsap.to(line, { yPercent: -travel, duration: .34, ease: 'power3.out', overwrite: 'auto' });
        gsap.to(copy, { yPercent: 0, duration: .34, ease: 'power3.out', overwrite: 'auto' });
      }, () => {
        const travel = clearance();
        gsap.to(line, { yPercent: 0, duration: .34, ease: 'power3.out', overwrite: 'auto' });
        gsap.to(copy, { yPercent: travel, duration: .34, ease: 'power3.out', overwrite: 'auto' });
      });
      disposers.push(() => {
        gsap.killTweensOf([line, copy]);
        mask.replaceWith(...line.childNodes);
      });
    });

    $$('[data-hover="underline"]').forEach((link) => {
      const line = document.createElement('span');
      line.setAttribute('aria-hidden', 'true');
      line.style.cssText = 'position:absolute;left:0;right:0;bottom:0.08em;height:1.5px;background:currentColor;pointer-events:none';
      const hadStatic = getComputedStyle(link).position === 'static';
      if (hadStatic) link.style.position = 'relative';
      link.append(line);
      gsap.set(line, { scaleX: 0, transformOrigin: '0% 50%' });
      addHotListeners(link, () => {
        if (Number(gsap.getProperty(line, 'scaleX')) === 0) gsap.set(line, { transformOrigin: '0% 50%' });
        gsap.to(line, { scaleX: 1, duration: .28, ease: 'power2.out', overwrite: 'auto' });
      }, () => {
        if (Number(gsap.getProperty(line, 'scaleX')) === 1) gsap.set(line, { transformOrigin: '100% 50%' });
        gsap.to(line, { scaleX: 0, duration: .26, ease: 'power2.out', overwrite: 'auto' });
      });
      disposers.push(() => {
        gsap.killTweensOf(line);
        line.remove();
        if (hadStatic) link.style.removeProperty('position');
      });
    });

    // Magnetic controls (`pointer-effects.md`).
    $$('[data-magnetic]').forEach((control) => {
      let center = { x: 0, y: 0 };
      const xTo = gsap.quickTo(control, 'x', { duration: .42, ease: 'power3.out' });
      const yTo = gsap.quickTo(control, 'y', { duration: .42, ease: 'power3.out' });
      const measure = () => {
        const r = control.getBoundingClientRect();
        const ox = Number(gsap.getProperty(control, 'x')) || 0;
        const oy = Number(gsap.getProperty(control, 'y')) || 0;
        center = { x: r.left - ox + r.width / 2, y: r.top - oy + r.height / 2 };
      };
      control.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') measure(); }, { signal });
      control.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        xTo(clamp(-11, 11, (e.clientX - center.x) * .24));
        yTo(clamp(-8, 8, (e.clientY - center.y) * .24));
      }, { signal });
      control.addEventListener('pointerleave', () => { xTo(0); yTo(0); }, { signal });
      disposers.push(() => gsap.set(control, { clearProps: 'x,y' }));
    });

    // Interactive 3D tilt + spotlight sheen on Selected Work diorama plates (`pointer-effects.md`).
    $$('.work-entry .plate').forEach((plate) => {
      const art = $('.plate-art', plate);
      if (!art) return;
      gsap.set(plate, { transformPerspective: 1100 });
      const rx = gsap.quickTo(art, 'rotationX', { duration: .45, ease: 'power3.out' });
      const ry = gsap.quickTo(art, 'rotationY', { duration: .45, ease: 'power3.out' });
      gsap.set(art, { transformPerspective: 1000 });
      let rect = plate.getBoundingClientRect();
      plate.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') rect = plate.getBoundingClientRect();
      }, { signal });
      plate.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const px = clamp(0, 1, (e.clientX - rect.left) / (rect.width || 1));
        const py = clamp(0, 1, (e.clientY - rect.top) / (rect.height || 1));
        ry((px - .5) * 5.2);
        rx((.5 - py) * 3.8);
        plate.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        plate.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
      }, { signal });
      plate.addEventListener('pointerleave', () => {
        rx(0);
        ry(0);
      }, { signal });
      disposers.push(() => {
        gsap.set(plate, { clearProps: 'transformPerspective' });
        gsap.set(art, { clearProps: 'rotationX,rotationY,transformPerspective' });
        plate.style.removeProperty('--gx');
        plate.style.removeProperty('--gy');
      });
    });
  }

  // Minimal architectural cursor dot follower (`pointer-effects.md`) — zero pill clutter.
  function attachCursorDot(signal, disposers) {
    const cursor = $('.cursor');
    if (!cursor) return;
    gsap.set(cursor, { xPercent: -50, yPercent: -50, autoAlpha: 0 });
    const cx = gsap.quickTo(cursor, 'x', { duration: .18, ease: 'power3.out' });
    const cy = gsap.quickTo(cursor, 'y', { duration: .18, ease: 'power3.out' });
    const csx = gsap.quickTo(cursor, 'scaleX', { duration: .22, ease: 'power2.out' });
    const csy = gsap.quickTo(cursor, 'scaleY', { duration: .22, ease: 'power2.out' });
    let shown = false;

    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const target = e.target instanceof Element ? e.target : null;
      const hotControl = target?.closest('a:not(.work-entry-trigger), button:not(.cert-row)');
      if (!shown) {
        gsap.set(cursor, { x: e.clientX, y: e.clientY, autoAlpha: 1 });
        shown = true;
      }
      cx(e.clientX);
      cy(e.clientY);
      cursor.classList.toggle('is-hot', Boolean(hotControl));
      const s = hotControl ? 1.85 : 1;
      csx(s);
      csy(s);
    }, { signal });

    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && shown) { csx(.7); csy(.7); }
    }, { signal });
    document.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' && shown) { csx(1); csy(1); }
    }, { signal });
    document.documentElement.addEventListener('pointerleave', () => {
      shown = false;
      gsap.set(cursor, { autoAlpha: 0 });
    }, { signal });

    disposers.push(() => { cursor.classList.remove('is-hot'); gsap.set(cursor, { clearProps: 'all', autoAlpha: 0 }); });
  }

  // Reveal headings once, preserving their accessible name.
  function attachEditorialTypography(disposers) {
    $$('[data-split-reveal]').forEach((heading) => {
      const original = heading.innerHTML;
      const aria = heading.textContent.trim();
      heading.setAttribute('aria-label', aria);
      const mask = document.createElement('span');
      const ink = document.createElement('span');
      mask.className = 'split-line-mask';
      mask.setAttribute('aria-hidden', 'true');
      ink.className = 'split-line-ink';
      ink.innerHTML = original;
      mask.append(ink);
      heading.replaceChildren(mask);

      let revealed = heading.dataset.splitRevealed === '1' || heading.getBoundingClientRect().top <= window.innerHeight * 0.94;
      if (revealed) {
        heading.dataset.splitRevealed = '1';
      } else {
        gsap.set(ink, { yPercent: 108 });
      }
      const reveal = () => {
        if (revealed) return;
        revealed = true;
        heading.dataset.splitRevealed = '1';
        gsap.to(ink, {
          yPercent: 0,
          duration: .66,
          ease: 'power3.out',
          overwrite: true,
          onComplete: () => gsap.set(ink, { clearProps: 'transform,yPercent' }),
        });
      };
      const st = ScrollTrigger.create({
        trigger: heading,
        start: 'top 94%',
        once: true,
        onEnter: reveal,
        onRefresh: (self) => {
          if (revealed) {
            gsap.killTweensOf(ink);
            gsap.set(ink, { clearProps: 'transform,yPercent' });
          } else if (self.progress > 0) {
            reveal();
          }
        },
      });
      disposers.push(() => {
        st.kill();
        gsap.killTweensOf(ink);
        heading.removeAttribute('aria-label');
        heading.innerHTML = original;
      });
    });

  }

  // Inline vector artwork layers for IntelliType and Admissions.
  const artCache = new Map();
  async function artFor(art) {
    if (artCache.has(art)) return artCache.get(art);
    const task = (async () => {
      const img = $('img', art), res = await fetch(img.src);
      if (!res.ok) throw Error('Plate unavailable');
      const markup = await res.text();
      // A second jump may have started while the illustration was in flight.
      if (window.PortfolioScenes.moving()) await new Promise(window.PortfolioScenes.whenStill);
      const svg = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
      if (svg.localName !== 'svg') throw Error('Invalid plate');
      svg.classList.add('layer-art');
      svg.style.pointerEvents = 'auto';
      svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      const groups = $$(':scope > g[transform]', svg);
      function wrap(nodes) { const g = document.createElementNS(svgNS, 'g'); nodes[0].before(g); g.append(...nodes); return g; }
      const keys = art.closest('.project-type');
      let sheet, route, probe;
      if (keys) {
        route = $('g > path[stroke-dasharray]', svg);
        probe = document.createElementNS(svgNS, 'circle');
        probe.setAttribute('r', '6');
        probe.setAttribute('fill', '#fff5c0');
        probe.setAttribute('stroke', '#792954');
        probe.setAttribute('opacity', '0');
        svg.append(probe);
      } else {
        const children = [...groups[0].children], first = children.findIndex((n) => n.localName === 'rect');
        sheet = wrap(children.slice(first, children.length - 3));
      }
      const layers = groups.map((el) => wrap([el]));
      art.append(svg);
      art.classList.add('has-layers');
      return { layers, keys, sheet, route, probe };
    })();
    artCache.set(art, task);
    return task;
  }

  function illustrate(art, parts, signal, disposers) {
    const entry = art.closest('.work-entry');
    const link = $('.project-link', entry);
    const { keys, layers, sheet, route, probe } = parts;
    const tl = gsap.timeline({ paused: true });
    if (keys) {
      layers.forEach((key, i) => tl.to(key, { y: 15, duration: .11, ease: 'power2.in' }, i * .095).to(key, { y: 0, duration: .31, ease: 'back.out(1.55)' }, i * .095 + .11));
      if (route) {
        const state = { p: 0 }, len = route.getTotalLength();
        tl.to(state, {
          p: 1,
          duration: .59,
          ease: 'power1.inOut',
          onUpdate() {
            const pt = route.getPointAtLength(state.p * len);
            probe.setAttribute('cx', pt.x);
            probe.setAttribute('cy', pt.y);
            probe.setAttribute('opacity', Math.min(1, state.p * 12, (1 - state.p) * 12));
          },
        }, 0);
      }

      // Continuous pointer-tracked 2D Gaussian halo + proximity key depression (`T / Y / P / E`)
      const svg = art.querySelector('.layer-art');
      const halo = document.createElementNS(svgNS, 'circle');
      halo.setAttribute('r', '52');
      halo.setAttribute('fill', 'rgba(255, 245, 192, 0.2)');
      halo.setAttribute('stroke', '#fff5c0');
      halo.setAttribute('stroke-width', '1.4');
      halo.setAttribute('stroke-dasharray', '4 4');
      halo.setAttribute('opacity', '0');
      halo.style.pointerEvents = 'none';
      svg?.append(halo);

      const centers = [[207, 229], [324, 170], [445, 177], [562, 114]];
      let activeKeyIdx = -1;
      const haloX = gsap.quickTo(halo, 'attr:cx', { duration: .2, ease: 'power2.out' });
      const haloY = gsap.quickTo(halo, 'attr:cy', { duration: .2, ease: 'power2.out' });
      const routeLen = route?.getTotalLength?.() || 0;

      const updateDecodePair = (idx) => {
        if (idx === activeKeyIdx) return;
        activeKeyIdx = idx;
        art.dispatchEvent(new CustomEvent('key:preview', { detail: idx }));
      };

      art.style.cursor = 'crosshair';
      art.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = art.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const sx = clamp(0, 780, ((e.clientX - r.left) / r.width) * 780);
        const sy = clamp(0, 370, ((e.clientY - r.top) / r.height) * 370);
        haloX(sx);
        haloY(sy);
        halo.setAttribute('opacity', '0.88');

        let bestIdx = 0;
        let bestDist = Infinity;
        layers.forEach((key, i) => {
          const [kx, ky] = centers[i];
          const d = Math.hypot(sx - kx, sy - ky);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
          const pull = clamp(0, 1, 1 - d / 138);
          gsap.set(key, { y: pull * 13 });
        });
        updateDecodePair(bestIdx);

        if (route && probe && routeLen) {
          const pt = route.getPointAtLength(clamp(0, 1, (sx - 110) / 560) * routeLen);
          probe.setAttribute('cx', pt.x);
          probe.setAttribute('cy', pt.y);
          probe.setAttribute('opacity', '1');
        }
      }, { signal });

      art.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'mouse') return;
        halo.setAttribute('opacity', '0');
        probe?.setAttribute('opacity', '0');
        gsap.to(layers, { y: 0, duration: .32, ease: 'back.out(1.6)', overwrite: 'auto' });
      }, { signal });

      function press(i) {
        const key = layers[i];
        if (!key) return;
        activeKeyIdx = i;
        gsap.fromTo(key, { y: 0 }, { y: 15, duration: .09, yoyo: true, repeat: 1, ease: 'power2.inOut', overwrite: 'auto' });
      }
      layers.forEach((key, i) => {
        key.dataset.keyIndex = i;
        key.style.cursor = 'pointer';
        key.addEventListener('click', () => {
          updateDecodePair(i);
          press(i);
        }, { signal });
      });
      art.addEventListener('key:press', e => press(e.detail), { signal });
      disposers.push(() => {
        halo.remove();
        layers.forEach(key => { delete key.dataset.keyIndex; });
      });
    } else {
      tl.to(sheet, { y: -23, x: 3, rotation: -2, svgOrigin: '230 180', duration: .28, ease: 'power3.out' }, 0)
        .to(layers[1], { y: -9, x: 7, rotation: 2, svgOrigin: '500 230', duration: .31 }, .035)
        .to(sheet, { y: 0, x: 0, rotation: 0, duration: .39, ease: 'power3.inOut' }, .34)
        .to(layers[1], { y: 0, x: 0, rotation: 0, duration: .38, ease: 'power3.out' }, .42);

      // Continuous pointer-driven concurrency allocation + enrollment chart wave
      const chartBars = layers[1] ? $$('g[fill="#3b60b5"] path', layers[1]) : [];

      const applyAdmissionState = (px) => {
        gsap.to(sheet, { y: -4 - px * 22, rotation: -3 + px * 4, svgOrigin: '230 180', duration: .22, ease: 'power2.out', overwrite: 'auto' });
        gsap.to(layers[1], { y: -12 * (1 - Math.abs(px - .5) * 1.4), rotation: (px - .5) * 4, svgOrigin: '500 230', duration: .22, ease: 'power2.out', overwrite: 'auto' });
        chartBars.forEach((bar, i) => {
          const wave = .58 + .48 * Math.max(0, 1 - Math.abs(px * 3 - i));
          gsap.set(bar, { scaleY: clamp(.42, 1.15, wave), transformOrigin: '50% 100%' });
        });
      };

      art.style.cursor = 'ew-resize';
      art.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const r = art.getBoundingClientRect();
        if (!r.width) return;
        applyAdmissionState(clamp(0, 1, (e.clientX - r.left) / r.width));
      }, { signal });

      art.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'mouse') return;
        gsap.to([sheet, layers[1]], { y: 0, rotation: 0, duration: .38, ease: 'power2.out', overwrite: 'auto' });
        if (chartBars.length) gsap.to(chartBars, { scaleY: 1, duration: .32, ease: 'power2.out', clearProps: 'transform' });
      }, { signal });

      art.addEventListener('seats:run', () => tl.restart(), { signal });
    }
    function play() { if (!tl.isActive()) tl.restart(); }
    link.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') play(); }, { signal });
    link.addEventListener('focus', play, { signal });
    const vis = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) play();
    }, { threshold: 0.25 });
    vis.observe(art);
    entry._playSvgVisual = play;
    disposers.push(() => { vis.disconnect(); tl.revert(); probe?.setAttribute('opacity', '0'); });
  }

  const bead = $('.satellite'), arc = $('.orbit-arc'), circumference = arc.getTotalLength();
  function placeOrbit(phase) {
    const p = ((phase % 1) + 1) % 1, pt = arc.getPointAtLength(p * circumference);
    bead.setAttribute('transform', `translate(${pt.x} ${pt.y})`);
  }
  placeOrbit(.94);

  function firePing(target) {
    if (!active || !target) return;
    if (getComputedStyle(target).position === 'static') target.style.position = 'relative';
    [0, 1].forEach((k) => {
      const ring = document.createElement('span');
      ring.className = 'ping-ring';
      ring.setAttribute('aria-hidden', 'true');
      ring.style.cssText = 'position:absolute;inset:0;box-sizing:border-box;border-radius:inherit;border:2px solid currentColor;pointer-events:none;opacity:0';
      target.append(ring);
      gsap.fromTo(ring, { scale: 1, opacity: .68 }, {
        scale: 1.55,
        opacity: 0,
        duration: .72,
        delay: k * .16,
        ease: 'power2.out',
        onComplete: () => ring.remove(),
      });
    });
  }

  function setupLaptop(signal, deepLink) {
    const portal = $('.cover-portal');
    const gate = $('.laptop-gate');
    const hud = $('.laptop-hud');
    const skipBtn = $('[data-skip-laptop]');
    const root = document.documentElement;
    const clearPending = () => root.classList.remove('is-laptop-pending');
    const unpinned = history.state?.noLaptop && performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
    if (!portal || !gate || !cover || system.matches || !window.createLaptopIntro || unpinned) {
      clearPending();
      return () => {};
    }

    let launch;
    let laptop = window.__bootLaptopIntro;
    window.__bootLaptopIntro = null;
    if (laptop) introduced = true;
    // Reserve the pin before anchor restoration. Returning to a project should
    // not create a GPU context, compile shaders or build an offscreen chassis.
    let restoring = deepLink && !laptop;
    let disposed = false;
    let lastProgress = -1;
    let paused = $('#site-index')?.hidden === false;
    portal.classList.add('has-laptop');

    function dispose() {
      if (disposed) return;
      disposed = true;
      coverLinks?.cancel();
      coverLinks = pauseLaptop = null;
      portalTrigger?.kill();
      portalTrigger = null;
      launch?.dispose();
      laptop?.dispose();
      portal.classList.remove('has-laptop', 'is-projecting');
      gate.style.removeProperty('visibility');
      hud?.style.removeProperty('opacity');
      hud?.style.removeProperty('visibility');
      clearPending();
    }

    function fallback() {
      if (disposed) return;
      const y = scrollY;
      const travel = clamp(0, portalTrigger.end - portalTrigger.start, y - portalTrigger.start);
      dispose();
      window.scrollTo(0, y - travel);
      ScrollTrigger.refresh();
    }

    function syncLaptop({ progress: p }) {
      if (disposed || restoring || p === lastProgress) return;
      if (innerWidth === shotWidth) shotProgress = p;
      const done = p >= .988;
      const wasOpen = lastProgress >= .988;
      lastProgress = p;
      if (!done) {
        coverLinks?.cancel();
        if (!laptop) {
          laptop = window.createLaptopIntro(gate, cover);
          if (!laptop) {
            requestAnimationFrame(fallback);
            return;
          }
        }
        launch ||= window.mountLaunch(gate);
      }
      launch?.update(p);
      laptop?.setProgress(p);
      laptop?.setActive(!done && !paused);
      gate.style.visibility = done ? 'hidden' : 'visible';
      portal.classList.toggle('is-projecting', !done);
      if (!wasOpen && done) window.dispatchEvent(new Event('portfolio:opened'));
      if (hud) {
        const opacity = clamp(0, 1, 1 - (p - .72) / .16);
        hud.style.opacity = opacity;
        hud.style.visibility = opacity <= .01 ? 'hidden' : 'visible';
      }
    }

    portalTrigger = ScrollTrigger.create({
      trigger: portal, start: 'top top',
      end: () => '+=' + Math.round(gate.clientHeight * 1.35),
      pin: true, scrub: true, anticipatePin: 1, invalidateOnRefresh: true,
      onUpdate: syncLaptop,
      onRefresh(self) {
        if (shotWidth !== innerWidth) {
          shotWidth = innerWidth;
          if (shotProgress > 0 && shotProgress < .988) {
            self.scroll(Math.round(self.start + shotProgress * (self.end - self.start)));
            self.update();
          }
        }
        syncLaptop(self);
      },
    });
    if (restoring) {
      const resume = () => {
        if (disposed) return;
        restoring = false;
        syncLaptop(portalTrigger);
      };
      // Let the browser apply a fragment and the case return code restore its
      // entry before deciding whether the camera is actually visible.
      requestAnimationFrame(resume);
    }
    pauseLaptop = value => {
      paused = value;
      laptop?.setActive(!paused && lastProgress < .988);
    };
    coverLinks = window.PortfolioContinuity.coverLinks(cover, gate, portalTrigger);
    skipBtn?.addEventListener('click', coverLinks.open, { signal });
    gate.querySelector('.laptop-canvas').addEventListener('webglcontextlost', fallback, { signal, once: true });
    return dispose;
  }

  function start() {
    const controller = new AbortController(), signal = controller.signal, disposers = [];
    const immediateFull = window.scrollY > 40 || (location.hash && location.hash !== '#top');

    let ctx = null;
    const runInCtx = (fn) => (ctx ? ctx.add(fn) : fn());

    ctx = gsap.context(() => {
      disposers.push(setupLaptop(signal, immediateFull));

      const orbit = { arrival: 0, travel: 0, hand: 0, note: .94 };

      function plotOrbit() { placeOrbit(orbit.note + orbit.arrival + orbit.travel + orbit.hand); }
      const ribbons = $$('.portrait .orbit-field');
      const pulse = gsap.timeline({ paused: true })
        .to(ribbons, {
          xPercent: i => (i - 1) * 4, yPercent: i => (1 - i) * 5,
          skewY: i => 8 - i * 9, duration: .4, stagger: .065, ease: 'power2.out',
        })
        .to(ribbons, { xPercent: 0, yPercent: 0, skewY: 0, stagger: .055, duration: .68, ease: 'power3.out' });
      kickOrbitFn = () => {
        pulse.restart();
        gsap.to(orbit, {
          hand: orbit.hand + 1,
          duration: 1.15,
          ease: 'power3.out',
          overwrite: 'auto',
          onUpdate: plotOrbit,
        });
      };
      const spin = $('.orbit-control');
      spin.hidden = false;
      spin.addEventListener('click', kickOrbitFn, { signal });
      disposers.push(() => {
        spin.hidden = true;
        kickOrbitFn = null;
        gsap.killTweensOf(orbit);
      });

      if (!introduced && (!location.hash || location.hash === '#top') && scrollY < cover.offsetHeight) {
        const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
        intro.from('.name-ink', { yPercent: 105, rotation: 2, transformOrigin: 'left bottom', duration: .68, stagger: .08 }, 0)
          .from('.cover-intro', { y: 14, duration: .52 }, .12)
          .from('.cover-actions', { y: 12, duration: .48 }, .18)
          .from('.orbit-lean', { scale: .68, rotation: -24, duration: 1.12 }, 0)
          .from(ribbons, { rotationX: 65, rotationY: i => -42 + 32 * i, stagger: .075, duration: 1.05 }, 0)
          .from('.orbit-arc', { strokeDashoffset: 85, duration: 1.25 }, 0)
          .from('.photo-lean', { y: 20, scale: .97, duration: .72 }, .04)
          .fromTo(orbit, { arrival: -.82 }, { arrival: 0, duration: 1.25, ease: 'power2.out', onUpdate: plotOrbit }, 0);
      } else {
        plotOrbit();
      }
      introduced = true;

      const setupPointerAndType = () => {
        if (signal.aborted) return;
        runInCtx(() => {
          disposers.push(smoothScroll(signal));
          attachPointerSuite(signal, disposers);
          attachEditorialTypography(disposers);
          if (mouse.matches) {
            attachCursorDot(signal, disposers);
            function lean(hit, bindings) {
              const moves = bindings.map(([el, x, y]) => [gsap.quickTo(el, 'x', { duration: .45, ease: 'power3.out' }), gsap.quickTo(el, 'y', { duration: .45, ease: 'power3.out' }), x, y]);
              function set(x, y) { moves.forEach(([mx, my, sx, sy]) => { mx(x * sx); my(y * sy); }); }
              hit.addEventListener('pointermove', (e) => {
                if (e.pointerType !== 'mouse' || hit.closest('.is-projecting')) return;
                const r = hit.getBoundingClientRect();
                set(clamp(-1, 1, 2 * (e.clientX - r.left) / r.width - 1), clamp(-1, 1, 2 * (e.clientY - r.top) / r.height - 1));
              }, { signal });
              hit.addEventListener('pointerleave', () => set(0, 0), { signal });
            }
            lean(cover, [[$('.orbit-lean'), -18, -10], [$('.photo-lean'), 8, 5]]);
          }
        });
      };

      const setupScrollScenes = () => {
        if (signal.aborted) return;
        runInCtx(() => {
          const { traceWork } = window.PortfolioContinuity;
          disposers.push(traceWork(arc, bead, orbit, plotOrbit));

          const rule = $('.scroll-progress');
          if (rule) {
            gsap.fromTo(rule, { scaleX: 0 }, {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: { start: 0, end: 'max', scrub: true },
            });
          }

          const curtain = $('.work-curtain');
          const workEntries = $$('.work-entry');
          if (curtain && workEntries.length) {
            workEntries.forEach((entry, idx) => {
              const plate = $('.plate', entry);
              const body = $('.work-entry-body', entry);
              const arts = $$('[data-parallax-art]', entry);

              ScrollTrigger.create({
                trigger: entry,
                start: 'top 64%',
                end: 'bottom 36%',
                onToggle: (self) => {
                  if (self.isActive) window.PortfolioWorkSelect?.(idx);
                },
              });

              const tilt = (desktopWorkQuery.matches ? 7 : 4) * (idx % 2 ? -1 : 1);
              const scrubTl = gsap.timeline({
                defaults: { ease: 'none' },
                scrollTrigger: {
                  trigger: entry,
                  start: 'top 98%',
                  end: 'bottom 2%',
                  scrub: true,
                },
              });

              if (plate) {
                gsap.set(plate, { transformPerspective: 1300 });
                scrubTl
                  .fromTo(plate, { rotationY: tilt, rotationX: 6, y: 26, scale: 0.92 }, { rotationY: 0, rotationX: 0, y: 0, scale: 1, duration: 0.5 }, 0)
                  .to(plate, { rotationY: -tilt, rotationX: -5, y: -24, scale: 0.94, duration: 0.5 }, 0.5);
              }
              if (body) scrubTl.fromTo(body, { y: -10 }, { y: 10, duration: 1 }, 0);
              if (arts.length) scrubTl.fromTo(arts, { yPercent: -5, scale: 1.07 }, { yPercent: 5, scale: 1.07, duration: 1 }, 0);
            });

            disposers.push(() => {
              $$('.work-entry .plate, .work-entry .work-entry-body, .work-entry [data-parallax-art]').forEach((el) => {
                gsap.set(el, { clearProps: 'transform,transformPerspective,rotationY,rotationX,y,yPercent,scale,opacity' });
              });
            });
          }

          if ($('.terrain-plate') && !surveyed) {
            ScrollTrigger.create({
              trigger: '.terrain-plate',
              start: 'top 85%',
              once: true,
              onEnter: () => { surveyed = true; terrain?.enter(); },
            });
          }

          const contactBand = $('.contact-band');
          gsap.from('.contact-seal .orbit-field', {
            rotation: -34, scale: .72, ease: 'none',
            scrollTrigger: { trigger: contactBand, start: 'top bottom', end: 'bottom bottom', scrub: true },
          });

          const seal = $('.contact-trace');
          if (seal) {
            gsap.fromTo(seal, { rotation: -14, scale: .9 }, {
              rotation: -7,
              scale: 1,
              ease: 'power2.out',
              scrollTrigger: { trigger: '.contact-band', start: 'top 90%', end: 'top 62%', scrub: .35 },
            });
          }

          const footerRow = $('[data-footer-parallax]');
          const footer = $('.site-footer');
          if (footerRow && footer && desktopWorkQuery.matches) {
            gsap.fromTo(footerRow, { y: -26 }, {
              y: 0,
              ease: 'none',
              scrollTrigger: { trigger: contactBand || footer, start: 'bottom bottom', end: 'max', scrub: true },
            });
          }

          if (/^https?:$/.test(location.protocol)) {
            const arts = $$('.project-type .plate-art,.project-admissions .plate-art');
            const hydrated = new WeakSet();
            const hydrateArt = (el) => {
              if (hydrated.has(el) || signal.aborted) return;
              hydrated.add(el);
              artFor(el).then((parts) => { if (!signal.aborted) illustrate(el, parts, signal, disposers); }).catch(() => {});
            };
            const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
              if (!entry.isIntersecting) return;
              observer.unobserve(entry.target);
              window.PortfolioScenes.whenStill(() => hydrateArt(entry.target));
            }), { rootMargin: '650px 0px' });
            arts.forEach((el) => observer.observe(el));
            disposers.push(() => observer.disconnect());
          }
          disposers.push(window.mountExhibit(), window.PortfolioReel.mount());
          const assembly = window.mountAssembly();
          disposers.push(assembly.dispose, window.PortfolioInstrument.mount(),
            window.PortfolioArchive.mount(), window.mountRoom(assembly));
          ScrollTrigger.sort();
          ScrollTrigger.refresh();
        });
      };

      if (immediateFull) {
        setupPointerAndType();
        setupScrollScenes();
      } else {
        const t1 = setTimeout(() => {
          setupPointerAndType();
          const t2 = setTimeout(setupScrollScenes, 0);
          disposers.push(() => clearTimeout(t2));
        }, 0);
        disposers.push(() => clearTimeout(t1));
      }
    });

    return () => {
      controller.abort();
      disposers.reverse().forEach((dispose) => dispose());
      ctx.revert();
      placeOrbit(.94);
    };
  }

  function apply() {
    const enabled = choice === 'on' || (choice !== 'off' && !system.matches);
    // Changing motion adds or removes the pin distance above every section.
    // Save the reading position relative to the actual cover, not the pin.
    const switching = document.documentElement.dataset.motion && active !== enabled;
    const readingBelow = portalTrigger && scrollY >= portalTrigger.end;
    const readingY = scrollY - (portalTrigger?.end || 0);
    // The turns and the sticky Profile change the distance to later chapters.
    const notebook = $('.notebook-band');
    const notebookTop = notebook.getBoundingClientRect().top;
    const header = $('.mast').offsetHeight;
    const atNotebook = notebookTop <= header + 24;
    const contact = $('#contact');
    const gallery = contact.getBoundingClientRect().top <= header+24 ? contact : $('#certificates');
    const galleryTop = gallery.getBoundingClientRect().top;
    const sheet = Number($('.notebook-spread').dataset.activeSheet);
    const pageOffset = window.PortfolioReel.stop(sheet);
    const inAssembly = active && $('#assembly').getBoundingClientRect().top <= header + 24;
    stop?.();
    stop = null;
    active = enabled;
    document.documentElement.dataset.motion = enabled ? 'on' : 'off';
    if (toggle) {
      toggle.hidden = false;
      toggle.setAttribute('aria-pressed', String(enabled));
      $('span', toggle).textContent = enabled ? 'Motion: On' : 'Motion: Off';
    }
    $('.contact-seal').disabled = !enabled;
    if (!enabled) {
      sealOrbit?.cancel();
      window.PortfolioFun?.clearPile?.();
    }
    window.PortfolioNavFX?.syncMotion?.(enabled);
    terrain?.enable(enabled);
    window.PortfolioStamp?.enableMotion?.(enabled);
    window.PortfolioNotebookFX?.mount?.(enabled);
    const activeTab = $('.stamp-tab[aria-selected="true"]');
    if (activeTab) placeTabIndicator(activeTab, false);
    if (enabled) {
      stop = start();
    }
    if ((switching && (!enabled || readingY > 0)) || (readingBelow && enabled)) {
      // Lenis initially measures the page before the Profile track mounts.
      // Refresh its limit before restoring a position near the footer.
      scroller?.resize();
      let y = Math.max(0, readingY) + (portalTrigger?.end || 0);
      if (switching && (atNotebook || inAssembly)) {
        y = galleryTop <= header+24
          ? scrollY + gallery.getBoundingClientRect().top - galleryTop
          : scrollY + notebook.getBoundingClientRect().top - (atNotebook ? notebookTop : header)
            + window.PortfolioReel.stop(sheet) - pageOffset;
      }
      window.PortfolioMotion.scrollToY(y);
    }
  }

  function placeTabIndicator(tab, animate = true) {
    const bar = $('.stamp-indicator');
    const tablist = $('.stamp-tabs');
    if (!bar || !tablist || !tab) return;
    // Projected screen coordinates change during the approach to Profile.
    if (!tablist.offsetWidth) return;
    const x = tab.offsetLeft;
    const scaleX = tab.offsetWidth / (bar.offsetWidth || (tablist.offsetWidth / 3));
    tabTween?.kill();
    if (!animate || !active || !window.gsap) {
      gsap.set(bar, { x, scaleX });
    } else {
      tabTween = gsap.to(bar, { x, scaleX, duration: .34, ease: 'power3.out' });
    }
  }

  toggle?.addEventListener('click', () => {
    choice = active ? 'off' : 'on';
    try { localStorage.setItem('portfolio-motion', choice); } catch {}
    apply();
  });
  system.addEventListener('change', () => {
    choice = null;
    try { localStorage.removeItem('portfolio-motion'); } catch {}
    apply();
  });
  mouse.addEventListener('change', apply);
  desktopWorkQuery.addEventListener('change', apply);

  window.PortfolioMotion = {
    scrollToWork(idx, animate = true) {
      const target = $$('.work-entry')[idx];
      if (!target) return;
      const y = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - 112));
      if (!animate) {
        window.PortfolioMotion.scrollToY(y);
      } else if (active && smoothHandle?.scrollTo) {
        smoothHandle.scrollTo(y, { duration: .78 });
      } else {
        window.scrollTo({ top: y, behavior: animate ? 'smooth' : 'auto' });
      }
    },

    moveStampTab(tab) { placeTabIndicator(tab, true); },

    swapNotebookSheet(outgoing, incoming) {
      if (!active || !incoming) return;
      if (window.PortfolioNotebookFX?.peelTransition) {
        window.PortfolioNotebookFX.peelTransition(outgoing, incoming);
      }
    },

    ping(target) { firePing(target); },
    pulseSeal(btn) {
      if (!active || !btn) return;
      sealOrbit?.cancel();
      const bead = $('.contact-bead', btn);
      const start = parseFloat(bead.style.offsetDistance || '50');
      sealOrbit = bead.animate(
        [{ offsetDistance: start + '%', visibility: 'visible' },
          { offsetDistance: (start + 100) + '%', visibility: 'visible' }],
        { duration: 1150, easing: 'cubic-bezier(.22,.68,.35,1)' }
      );
      const trace = $('.contact-trace', btn);
      if (trace) {
        gsap.fromTo(trace, { scale: .92, rotation: -12 }, { scale: 1, rotation: -7, duration: .62, ease: 'elastic.out(1, 0.45)' });
      }
    },

    setIndexChapter(name) {
      window.PortfolioNavFX?.setChapter?.(name);
    },

    openIndex(panel, _trigger, _backdrop, _isMobile, onReady) {
      scroller?.stop();
      pauseLaptop?.(true);
      if (window.PortfolioNavFX?.open) {
        window.PortfolioNavFX.open(panel.dataset.preview || 'portrait', onReady);
      } else {
        onReady?.();
      }
    },
    closeIndex(_panel, _trigger, _backdrop, _isMobile, done) {
      if (window.PortfolioNavFX?.close) {
        window.PortfolioNavFX.close(done);
      } else {
        done?.();
      }
    },
    indexClosed() {
      scroller?.start();
      if ($('#site-index').hidden) pauseLaptop?.(false);
    },
    lockScroll() { scrollLocked = true; scroller?.stop(); },
    unlockScroll() { scrollLocked = false; scroller?.start(); },
    kickOrbit() { kickOrbitFn?.(); },
    scrollToElement: scrollToSection,
    scrollToY(y, duration = 0) {
      if (smoothHandle) smoothHandle.scrollTo(y, duration ? {duration} : { immediate:true, force:true });
      else window.scrollTo({top:y,behavior:duration ? 'smooth' : 'instant'});
      ScrollTrigger?.update?.();
    },
    syncInteractive() {
      window.PortfolioNavFX?.syncMotion?.(active);
      window.PortfolioNotebookFX?.mount?.(active);
    },
    syncBelowFold() {
      if (!terrain && window.createTerrain) {
        terrain = window.createTerrain();
      }
      terrain?.enable?.(active);
      if (active && surveyed) terrain?.enter();
    },
  };

  // The two-column layout and the stacked one have different distances
  // above each chapter. Cache the old landmarks before a width change.
  const chapters = [$('#notebook'),$('#certificates'),$('#contact')];
  let layout, resizeRaf = 0;
  const chapterTop = el => scrollY + el.getBoundingClientRect().top - $('.mast').offsetHeight;
  function rememberChapters() {
    if (layout && layout.width !== innerWidth) return;
    layout = { width:innerWidth, y:scrollY, tops:chapters.map(chapterTop),
      sheet:Number($('.notebook-spread').dataset.activeSheet) };
  }
  ScrollTrigger.addEventListener('refresh', rememberChapters);
  new ResizeObserver(rememberChapters).observe($('main'));
  window.addEventListener('scroll', () => {
    if (layout?.width === innerWidth) layout.y = scrollY;
    if (layout?.width === innerWidth) layout.sheet = Number($('.notebook-spread').dataset.activeSheet);
  }, { passive:true });
  window.addEventListener('resize', () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      if (layout && layout.width !== innerWidth) {
        const index = layout.tops.findLastIndex(top => layout.y >= top - 24);
        // The pin's travel also changes when a device rotates. Measure it
        // now, before restoring the chapter within the new viewport.
        if (active && index !== -1) ScrollTrigger.refresh();
        if (document.documentElement.classList.contains('cert-lb-open')) {
          window.PortfolioMotion.scrollToY(chapterTop($('#certificates')));
        } else if (index === 0 && active) {
          window.PortfolioReel.go(layout.sheet);
        } else if (index !== -1) {
          const offset = layout.y - layout.tops[index];
          window.PortfolioMotion.scrollToY(chapterTop(chapters[index]) + offset);
        }
        layout = null;
        rememberChapters();
      }
      const activeTab = $('.stamp-tab[aria-selected="true"]');
      if (activeTab) placeTabIndicator(activeTab, false);
    });
  });
  if (window.scrollY > 40 || (location.hash && location.hash !== '#top') || document.documentElement.classList.contains('is-curtain-entering')) {
    apply();
  } else {
    setTimeout(apply, 0);
  }
  // Some browsers resolve the incoming fragment before either the laptop
  // pin or Assembly has its final height. Only correct a fresh navigation.
  // Back/forward restoration, case returns and new gestures own their scroll.
  const initialHash = location.hash;
  const destination = document.getElementById(initialHash.slice(1));
  const navigation = performance.getEntriesByType('navigation')[0];
  const direct = destination?.matches('#projects,#assembly,#notebook,#certificates,#contact') &&
    (!navigation || navigation.type === 'navigate');
  const pending = direct && new AbortController();
  function alignFragment() {
    if (!pending || pending.signal.aborted || location.hash !== initialHash) return;
    const target = destination.id === 'assembly' && !active ? $('#notebook') : destination;
    const delta = target.getBoundingClientRect().top - $('.mast').offsetHeight;
    if (Math.abs(delta) > 1) window.PortfolioMotion.scrollToY(Math.round(scrollY + delta));
  }
  if (direct) {
    for (const type of ['wheel','pointerdown','keydown','touchstart']) {
      window.addEventListener(type, () => pending.abort(), { passive:true, signal:pending.signal });
    }
    alignFragment();
  }
  document.fonts.ready.then(() => {
    if (active) ScrollTrigger.refresh();
    if (direct) {
      alignFragment();
      pending.abort();
    }
  });
})();
