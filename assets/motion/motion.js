(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const cover = $('.cover'), toggle = $('.motion-switch');
  const terrain = window.createTerrain?.();
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const desktopPinQuery = matchMedia('(min-width: 1021px)');
  const desktopWorkQuery = matchMedia('(min-width: 921px)');
  const svgNS = 'http://www.w3.org/2000/svg';
  const clamp = gsap.utils.clamp;

  let choice, stop, scroller, smoothHandle, active = false, introduced = false, surveyed = false;
  let indexTl, tabTween, conduitTl, notebookTrigger, portalTrigger, kickOrbitFn;
  // Keep the current shot when a rotation changes the pin distance (including
  // tablet rotations that rebuild the desktop-only Notebook choreography).
  let shotWidth = window.innerWidth, shotProgress = 0;
  try { choice = localStorage.getItem('portfolio-motion'); } catch { /* Storage is optional. */ }

  // Unified adaptive smooth wheel/trackpad scroll over native document scrollbar.
  function smoothScroll() {
    smoothHandle = window.PortfolioTransition?.createSmoothScroll?.({ handleAnchors: true }) || null;
    scroller = smoothHandle?.instance || null;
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

  // `split-entrances.md` headline masks + `print-effects.md` registration slip.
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

    // `scrubStatement` (`scroll-effects.md`) word luminance sweep on Notebook statement.
    $$('[data-scrub-statement]').forEach((el) => {
      const original = el.textContent;
      const words = original.trim().split(/\s+/);
      el.setAttribute('aria-label', original.trim());
      el.replaceChildren(...words.flatMap((w, i) => {
        const span = document.createElement('span');
        span.className = 'scrub-word';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = w;
        return i < words.length - 1 ? [span, ' '] : [span];
      }));
      const pieces = $$('.scrub-word', el);
      gsap.fromTo(pieces, { opacity: .58 }, {
        opacity: 1,
        ease: 'none',
        stagger: .08,
        scrollTrigger: { trigger: el, start: 'clamp(top 92%)', end: 'clamp(top 42%)', scrub: .35 },
      });
      disposers.push(() => {
        el.removeAttribute('aria-label');
        el.textContent = original;
      });
    });

    // `registrationSlip` (`print-effects.md`) on closing Contact heading.
    const regTarget = $('[data-reg-slip]');
    if (regTarget) {
      let slipCopy = null;
      const trigger = ScrollTrigger.create({
        trigger: regTarget,
        start: 'clamp(top 88%)',
        once: true,
        onEnter() {
          const parent = regTarget.parentElement;
          if (!parent) return;
          slipCopy = regTarget.cloneNode(true);
          slipCopy.removeAttribute('id');
          slipCopy.setAttribute('aria-hidden', 'true');
          const rb = regTarget.getBoundingClientRect();
          const pb = parent.getBoundingClientRect();
          Object.assign(slipCopy.style, {
            position: 'absolute',
            left: `${rb.left - pb.left}px`,
            top: `${rb.top - pb.top}px`,
            width: `${rb.width}px`,
            margin: '0',
            color: '#facc15',
            opacity: '.55',
            pointerEvents: 'none',
            zIndex: '0',
          });
          if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
          regTarget.style.position = 'relative';
          regTarget.style.zIndex = '1';
          parent.append(slipCopy);
          gsap.timeline({
            onComplete: () => {
              slipCopy?.remove();
              slipCopy = null;
              regTarget.style.removeProperty('position');
              regTarget.style.removeProperty('zIndex');
            },
          })
            .fromTo(slipCopy, { x: 14, y: 5 }, { x: -2, y: -1, duration: .34, ease: 'power2.out' })
            .to(slipCopy, { x: 0, y: 0, opacity: 0, duration: .26, ease: 'back.out(2.2)' });
        },
      });
      disposers.push(() => {
        trigger.kill();
        slipCopy?.remove();
        regTarget.style.removeProperty('position');
        regTarget.style.removeProperty('zIndex');
      });
    }
  }

  // Inline vector artwork layers for IntelliType and Admissions.
  const artCache = new Map();
  async function artFor(art) {
    if (artCache.has(art)) return artCache.get(art);
    const task = (async () => {
      const img = $('img', art), res = await fetch(img.src);
      if (!res.ok) throw Error('Plate unavailable');
      const svg = new DOMParser().parseFromString(await res.text(), 'image/svg+xml').documentElement;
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
      const rawEl = $('.kl-raw', entry);
      const ctxEl = $('.kl-ctx', entry);
      const decodePairs = [
        { raw: 'hel<em>k</em>o', ctx: 'hel<strong>l</strong>o' },
        { raw: 'ty<em>o</em>e', ctx: 'ty<strong>p</strong>e' },
        { raw: 'b<em>r</em>am', ctx: 'b<strong>e</strong>am' },
        { raw: 'w<em>l</em>rd', ctx: 'w<strong>o</strong>rd' },
      ];
      let activeKeyIdx = -1;
      const haloX = gsap.quickTo(halo, 'attr:cx', { duration: .2, ease: 'power2.out' });
      const haloY = gsap.quickTo(halo, 'attr:cy', { duration: .2, ease: 'power2.out' });
      const routeLen = route?.getTotalLength?.() || 0;

      const updateDecodePair = (idx) => {
        if (idx === activeKeyIdx || !rawEl || !ctxEl || !decodePairs[idx]) return;
        activeKeyIdx = idx;
        rawEl.innerHTML = decodePairs[idx].raw;
        ctxEl.innerHTML = decodePairs[idx].ctx;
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

      layers.forEach((key, i) => {
        key.style.cursor = 'pointer';
        key.addEventListener('click', () => {
          updateDecodePair(i);
          gsap.fromTo(key, { y: 0 }, { y: 15, duration: .09, yoyo: true, repeat: 1, ease: 'power2.inOut', overwrite: 'auto' });
        }, { signal });
      });

      disposers.push(() => halo.remove());
      entry.addEventListener('intellitype:pulse', () => tl.restart(), { signal });
    } else {
      tl.to(sheet, { y: -23, x: 3, rotation: -2, svgOrigin: '230 180', duration: .28, ease: 'power3.out' }, 0)
        .to(layers[1], { y: -9, x: 7, rotation: 2, svgOrigin: '500 230', duration: .31 }, .035)
        .to(sheet, { y: 0, x: 0, rotation: 0, duration: .39, ease: 'power3.inOut' }, .34)
        .to(layers[1], { y: 0, x: 0, rotation: 0, duration: .38, ease: 'power3.out' }, .42);

      // Continuous pointer-driven concurrency allocation + enrollment chart wave
      const seatsEl = $('.seat-counter', entry);
      const assignedSlip = $('.admit-slip[data-outcome="assigned"]', entry);
      const blockedSlip = $('.admit-slip[data-outcome="blocked"]', entry);
      const chartBars = layers[1] ? $$('g[fill="#3b60b5"] path', layers[1]) : [];

      const applyAdmissionState = (px) => {
        gsap.to(sheet, { y: -4 - px * 22, rotation: -3 + px * 4, svgOrigin: '230 180', duration: .22, ease: 'power2.out', overwrite: 'auto' });
        gsap.to(layers[1], { y: -12 * (1 - Math.abs(px - .5) * 1.4), rotation: (px - .5) * 4, svgOrigin: '500 230', duration: .22, ease: 'power2.out', overwrite: 'auto' });
        chartBars.forEach((bar, i) => {
          const wave = .58 + .48 * Math.max(0, 1 - Math.abs(px * 3 - i));
          gsap.set(bar, { scaleY: clamp(.42, 1.15, wave), transformOrigin: '50% 100%' });
        });
        const locked = px >= .48;
        if (seatsEl) seatsEl.textContent = locked ? '0 seats' : '1 seat';
        if (blockedSlip) blockedSlip.textContent = locked ? 'Req B · Blocked' : 'Req B · Queued';
        if (assignedSlip) assignedSlip.textContent = locked ? 'Req A · Assigned' : 'Req A · Lock Ready';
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
        if (seatsEl) seatsEl.textContent = '0 seats';
        if (blockedSlip) blockedSlip.textContent = 'Req B · Blocked';
        if (assignedSlip) assignedSlip.textContent = 'Req A · Assigned';
      }, { signal });

      art.addEventListener('click', () => {
        tl.restart();
        if (seatsEl) seatsEl.textContent = seatsEl.textContent === '0 seats' ? '1 → 0 lock' : '0 seats';
      }, { signal });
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
    bead.setAttribute('transform', `translate(${pt.x} ${pt.y}) rotate(31)`);
    arc.style.strokeDashoffset = String(16 - p * 100);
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

  function start() {
    const controller = new AbortController(), signal = controller.signal, disposers = [];
    disposers.push(smoothScroll(signal));
    attachPointerSuite(signal, disposers);

    const ctx = gsap.context(() => {
      attachEditorialTypography(disposers);

      const portal = $('.cover-portal');
      const gate = $('.laptop-gate');
      const hud = $('.laptop-hud', portal || document);
      const skipBtn = $('[data-skip-laptop]', portal || document);
      portalTrigger?.kill();
      portalTrigger = null;

      if (portal && gate && cover && !system.matches) {
        portal.classList.add('has-laptop');
        const laptopIntro = window.createLaptopIntro?.(gate, cover);
        if (!laptopIntro) {
          portal.classList.remove('has-laptop');
          document.documentElement.classList.remove('is-laptop-pending');
        } else {
          const syncLaptop = ({ progress: p }) => {
            if (window.innerWidth === shotWidth) shotProgress = p;
            const done = p >= 0.988;
            laptopIntro.setProgress(p);
            laptopIntro.setActive(!done);
            gate.style.visibility = done ? 'hidden' : 'visible';
            if (hud) {
              const opacity = clamp(0, 1, 1 - (p - 0.72) / 0.16);
              hud.style.opacity = opacity;
              hud.style.visibility = opacity <= 0.01 ? 'hidden' : 'visible';
            }
          };
          portalTrigger = ScrollTrigger.create({
            trigger: portal,
            start: 'top top',
            end: () => `+=${Math.round(gate.clientHeight * 1.35)}`,
            pin: true,
            scrub: true,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: syncLaptop,
            onRefresh(self) {
              if (shotWidth !== window.innerWidth) {
                shotWidth = window.innerWidth;
                if (shotProgress > 0 && shotProgress < 0.988) {
                  self.scroll(Math.round(self.start + shotProgress * (self.end - self.start)));
                  self.update();
                }
              }
              syncLaptop(self);
            },
          });
          if (skipBtn) {
            const onSkip = () => {
              const destY = (portalTrigger?.end ?? window.innerHeight) + 2;
              if (smoothHandle?.scrollTo) smoothHandle.scrollTo(destY, { duration: .72 });
              else window.scrollTo({ top: destY, behavior: 'smooth' });
            };
            skipBtn.addEventListener('click', onSkip, { signal });
          }
          let disposed = false;
          const disposeLaptop = () => {
            if (disposed) return;
            disposed = true;
            portalTrigger?.kill();
            portalTrigger = null;
            laptopIntro.dispose();
            portal.classList.remove('has-laptop');
            gate.style.removeProperty('visibility');
            if (hud) {
              hud.style.removeProperty('opacity');
              hud.style.removeProperty('visibility');
            }
          };
          gate.querySelector('canvas').addEventListener('webglcontextlost', () => {
            const y = window.scrollY;
            const travel = clamp(0, portalTrigger.end - portalTrigger.start, y - portalTrigger.start);
            disposeLaptop();
            window.scrollTo(0, y - travel);
            ScrollTrigger.refresh();
          }, { signal, once: true });
          disposers.push(disposeLaptop);
        }
      } else {
        document.documentElement.classList.remove('is-laptop-pending');
      }

      const orbit = { arrival: 0, travel: 0, hand: 0, note: .94 };
      const register = $('.portrait-register');
      function plotOrbit() { placeOrbit(orbit.note + orbit.arrival + orbit.travel + orbit.hand); }
      kickOrbitFn = () => {
        gsap.to(orbit, {
          hand: orbit.hand + 1,
          duration: 1.15,
          ease: 'power3.out',
          overwrite: 'auto',
          onUpdate: plotOrbit,
        });
      };
      disposers.push(() => { kickOrbitFn = null; });
      gsap.set(register, { svgOrigin: '305 298', rotation: 0 });

      // Cover intro + SVG architectural stroke drawIn + vertical scroll cue loop.
      if (!introduced && (!location.hash || location.hash === '#top') && scrollY < cover.offsetHeight) {
        const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
        intro.from('.name-ink', { yPercent: 105, rotation: 2, transformOrigin: 'left bottom', duration: .68, stagger: .08 }, 0)
          .from('.cover-intro', { y: 16, opacity: 0, duration: .56 }, .14)
          .from('.cover-actions', { y: 14, opacity: 0, duration: .5 }, .22)
          .from(register, { rotation: -45, opacity: .15, duration: .88 }, .04)
          .from('.orbit-lean', { scale: .82, rotation: -7, duration: .85 }, 0)
          .from('.photo-lean', { y: 24, opacity: 0, duration: .76 }, .06)
          .from('.location', { rotation: -11, y: 10, opacity: 0, duration: .48 }, .38)
          .fromTo(orbit, { arrival: -.82 }, { arrival: 0, duration: 1.25, ease: 'power2.out', onUpdate: plotOrbit }, 0);
      } else {
        plotOrbit();
      }
      introduced = true;

      const cueLine = $('.cover-cue-line');
      const dialTick = $('.portrait-register circle:first-child');
      const dialArcs = $('.portrait-register circle + circle');
      const nbAnchor = $('.notebook-band');
      const cueLoop = cueLine
        ? gsap.fromTo(cueLine, { yPercent: -100 }, { yPercent: 200, duration: 1.6, ease: 'power2.inOut', repeat: -1, paused: true })
        : null;
      const dialLoop = dialTick
        ? gsap.to(dialTick, { rotation: 360, svgOrigin: '305 298', duration: 24, ease: 'none', repeat: -1, paused: true })
        : null;
      const arcLoop = dialArcs
        ? gsap.to(dialArcs, { rotation: -360, svgOrigin: '305 298', duration: 38, ease: 'none', repeat: -1, paused: true })
        : null;
      if (cueLoop || dialLoop || arcLoop) {
        const heroEndY = () => {
          if (portalTrigger) return portalTrigger.end + (cover?.offsetHeight || window.innerHeight);
          return nbAnchor ? nbAnchor.getBoundingClientRect().top + window.scrollY : (cover?.offsetHeight || window.innerHeight);
        };
        const syncHeroLoops = (active) => {
          if (active) { cueLoop?.play(); dialLoop?.play(); arcLoop?.play(); }
          else { cueLoop?.pause(); dialLoop?.pause(); arcLoop?.pause(); }
        };
        const heroLoopSt = ScrollTrigger.create({
          start: -1,
          end: heroEndY,
          invalidateOnRefresh: true,
          onToggle: (self) => syncHeroLoops(self.isActive),
          onRefresh: (self) => syncHeroLoops(self.isActive || window.scrollY <= heroEndY()),
        });
        syncHeroLoops(heroLoopSt.isActive || window.scrollY <= heroEndY());
      }

      // Dynamic blueprint spotlight on Cover hover (`--mx`, `--my`).
      if (mouse.matches && cover) {
        const setMx = gsap.quickTo(cover, '--mx', { duration: .35, ease: 'power3.out', unit: '%' });
        const setMy = gsap.quickTo(cover, '--my', { duration: .35, ease: 'power3.out', unit: '%' });
        cover.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse') return;
          const r = cover.getBoundingClientRect();
          setMx(clamp(0, 100, ((e.clientX - r.left) / r.width) * 100));
          setMy(clamp(0, 100, ((e.clientY - r.top) / r.height) * 100));
        }, { signal });
      }

      // Cover GPU-only exit parallax (`orbit-depth`, `photo-depth`, `cover-copy`, subtle orbit sweep).
      const nbSec = $('.notebook-band');
      const heroScroll = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: nbSec || cover,
          start: nbSec ? 'top bottom' : 'top top',
          end: nbSec ? 'top top' : 'bottom top',
          scrub: true,
        },
      });
      heroScroll
        .to('.cover-copy', { yPercent: -10, opacity: .68 }, 0)
        .to('.orbit-depth', { yPercent: 20, rotation: 6 }, 0)
        .to('.photo-depth', { yPercent: 9 }, 0)
        .to(orbit, { travel: .26, onUpdate: plotOrbit }, 0);

      // Top reading progress rule (`scrollProgress`).
      const rule = $('.scroll-progress');
      if (rule) {
        gsap.fromTo(rule, { scaleX: 0 }, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: { start: 0, end: 'max', scrub: true },
        });
      }

      // Sticky architectural Notebook track (`pinnedScene` + 1:1 3D KL orbit).
      const mast = $('.mast');
      notebookTrigger?.kill();
      notebookTrigger = null;
      const nbTrack = $('.notebook-track');
      if (nbTrack && desktopPinQuery.matches) {
        notebookTrigger = ScrollTrigger.create({
          trigger: nbTrack,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          onUpdate: (self) => {
            window.PortfolioStamp?.scrub?.(self.progress);
            const milestone = self.progress < .34 ? 0 : self.progress < .68 ? 1 : 2;
            window.PortfolioNotebookSelect?.(milestone);
          },
        });
      }

      // Asymmetric 3D Parallax Exhibition Dioramas (zero scroll-halting pins, pure Lenis flow).
      const curtain = $('.work-curtain');
      const workEntries = $$('.work-entry');

      if (curtain && workEntries.length) {
        workEntries.forEach((entry, idx) => {
          const plate = $('.plate', entry);
          const body = $('.work-entry-body', entry);
          const bgNum = $('.work-bg-num', entry);
          const arts = $$('[data-parallax-art]', entry);

          ScrollTrigger.create({
            trigger: entry,
            start: 'top 64%',
            end: 'bottom 36%',
            onToggle: (self) => {
              if (self.isActive) window.PortfolioWorkSelect?.(idx);
            },
          });

          if (!desktopWorkQuery.matches) return;

          const startRotY = idx % 2 === 1 ? -10 : 10;
          const endRotY = idx % 2 === 1 ? 8 : -8;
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
              .fromTo(
                plate,
                { rotationY: startRotY, rotationX: 6, y: 26, scale: 0.92, opacity: 0.56 },
                { rotationY: 0, rotationX: 0, y: 0, scale: 1, opacity: 1, duration: 0.5 },
                0
              )
              .to(
                plate,
                { rotationY: endRotY, rotationX: -5, y: -24, scale: 0.94, opacity: 0.72, duration: 0.5 },
                0.5
              );
          }

          if (body) {
            scrubTl.fromTo(body, { y: -22, opacity: 0.6 }, { y: 22, opacity: 1, duration: 1 }, 0);
          }

          if (bgNum) {
            scrubTl.fromTo(bgNum, { y: 58 }, { y: -58, duration: 1 }, 0);
          }

          if (arts.length) {
            scrubTl.fromTo(arts, { yPercent: -5, scale: 1.07 }, { yPercent: 5, scale: 1.07, duration: 1 }, 0);
          }
        });

        disposers.push(() => {
          $$('.work-entry .plate, .work-entry .work-entry-body, .work-entry .work-bg-num, .work-entry [data-parallax-art]').forEach((el) => {
            gsap.set(el, { clearProps: 'transform,transformPerspective,rotationY,rotationX,y,yPercent,scale,opacity' });
          });
        });
      }

      // Smart floating header theme (`navTheme`), accounting cleanly for .cover-portal pin spacer.
      if (mast) {
        const line = () => mast.offsetHeight + 18;
        $$('[data-nav-theme]').forEach((sec) => {
          if (sec === mast || sec.classList.contains('site-footer')) return;
          if (sec.classList.contains('cover-portal')) {
            ScrollTrigger.create({
              start: 0,
              end: () => Math.max(200, (portalTrigger?.end ?? 0) + (cover?.offsetHeight || window.innerHeight) - line()),
              invalidateOnRefresh: true,
              onToggle: (self) => {
                if (self.isActive) mast.setAttribute('data-nav-theme', sec.dataset.navTheme);
              },
            });
            return;
          }
          const isContact = sec.classList.contains('contact-band');
          ScrollTrigger.create({
            trigger: sec,
            start: () => `top ${line()}`,
            end: () => (isContact ? 'max' : `bottom ${line()}`),
            onToggle: (self) => {
              if (self.isActive) mast.setAttribute('data-nav-theme', sec.dataset.navTheme);
            },
          });
        });
        disposers.push(() => mast.setAttribute('data-nav-theme', 'cover'));
      }

      if (terrain && !surveyed) {
        ScrollTrigger.create({
          trigger: '.terrain-plate',
          start: 'top 85%',
          once: true,
          onEnter: () => { surveyed = true; terrain.enter(); },
        });
      }

      if (mouse.matches) {
        attachCursorDot(signal, disposers);
        function lean(hit, bindings) {
          const moves = bindings.map(([el, x, y]) => [gsap.quickTo(el, 'x', { duration: .45, ease: 'power3.out' }), gsap.quickTo(el, 'y', { duration: .45, ease: 'power3.out' }), x, y]);
          function set(x, y) { moves.forEach(([mx, my, sx, sy]) => { mx(x * sx); my(y * sy); }); }
          hit.addEventListener('pointermove', (e) => {
            if (e.pointerType !== 'mouse') return;
            const r = hit.getBoundingClientRect();
            set(clamp(-1, 1, 2 * (e.clientX - r.left) / r.width - 1), clamp(-1, 1, 2 * (e.clientY - r.top) / r.height - 1));
          }, { signal });
          hit.addEventListener('pointerleave', () => set(0, 0), { signal });
        }
        lean(cover, [[$('.orbit-lean'), -18, -10], [$('.photo-lean'), 8, 5]]);
      }

      // Closing Contact GPU settle + seal + Sticky Footer parallax.
      const contactBand = $('.contact-band');
      if (contactBand) {
        gsap.from(contactBand, {
          y: 22,
          duration: .48,
          ease: 'power3.out',
          scrollTrigger: { trigger: contactBand, start: 'top 92%', once: true },
          clearProps: 'transform,y',
        });
      }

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
        gsap.fromTo(footerRow, { y: -26, opacity: .45 }, {
          y: 0,
          opacity: 1,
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
          hydrateArt(entry.target);
        }), { rootMargin: '220px' });
        arts.forEach((el) => observer.observe(el));
        // Pre-warm inline SVG layers during initial idle window so scrolling into #projects never pauses to fetch/parse
        const idleTimer = setTimeout(() => {
          if ('requestIdleCallback' in window) {
            arts.forEach((el) => requestIdleCallback(() => hydrateArt(el), { timeout: 1800 }));
          } else {
            arts.forEach(hydrateArt);
          }
        }, 700);
        disposers.push(() => { clearTimeout(idleTimer); observer.disconnect(); });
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
    stop?.();
    stop = null;
    conduitTl?.kill();
    conduitTl = null;
    active = enabled;
    document.documentElement.dataset.motion = enabled ? 'on' : 'off';
    if (toggle) {
      toggle.hidden = false;
      toggle.setAttribute('aria-pressed', String(enabled));
      toggle.title = enabled ? 'Turn motion off' : 'Turn motion on';
      $('span', toggle).textContent = enabled ? 'Motion: On' : 'Motion: Off';
    }
    indexStage.syncMotion(enabled);
    terrain?.enable(enabled);
    window.PortfolioStamp?.enableMotion?.(enabled);
    window.PortfolioNotebookFX?.mount?.(enabled);
    const activeTab = $('.stamp-tab[aria-selected="true"]');
    if (activeTab) placeTabIndicator(activeTab, false);
    if (enabled) {
      stop = start();
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    }
  }

  function placeTabIndicator(tab, animate = true) {
    const bar = $('.stamp-indicator');
    const tablist = $('.stamp-tabs');
    if (!bar || !tablist || !tab) return;
    const tRect = tab.getBoundingClientRect();
    const lRect = tablist.getBoundingClientRect();
    if (!lRect.width) return;
    const x = tRect.left - lRect.left;
    const scaleX = tRect.width / (bar.offsetWidth || (lRect.width / 3));
    tabTween?.kill();
    if (!animate || !active || !window.gsap) {
      gsap.set(bar, { x, scaleX });
    } else {
      tabTween = gsap.to(bar, { x, scaleX, duration: .34, ease: 'power3.out' });
    }
  }

  function playSheetDiagram(sheet) {
    if (!active || !sheet || !window.gsap) return;
    conduitTl?.kill();
    const trace = $('.conduit-trace', sheet);
    const pulse = $('.conduit-pulse', sheet);
    if (trace && pulse) {
      const len = trace.getTotalLength?.() || 450;
      conduitTl = gsap.timeline()
        .fromTo(trace, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: .62, ease: 'power2.out' }, 0)
        .fromTo(pulse, { attr: { cx: 12 } }, { attr: { cx: 462 }, duration: 1.5, ease: 'power2.inOut', repeat: -1, repeatDelay: .45 }, .2);
      return;
    }
    const edges = $$('.constellation-edges path', sheet);
    if (edges.length) {
      conduitTl = gsap.timeline();
      edges.forEach((p, idx) => {
        const len = p.getTotalLength?.() || 240;
        conduitTl.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: .46, ease: 'power2.out' }, idx * .08);
      });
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
  desktopPinQuery.addEventListener('change', apply);
  desktopWorkQuery.addEventListener('change', apply);

  function createIndexStage() {
    const panel = document.getElementById('site-index');
    const canvas = panel ? $('.index-constellation', panel) : null;
    const ctx = canvas?.getContext?.('2d') || null;
    const accentPath = panel ? $('.index-curtain-accent', panel) : null;
    const bgPath = panel ? $('.index-curtain-bg', panel) : null;
    const TOTAL = 180;
    const COLORS = ['#f8fafc', '#4f77ff', '#facc15'];
    let raf = 0, w = 0, h = 0, dpr = 1, chapter = 'portrait', time = 0, isOpen = false, motionOn = false;
    const ptr = { x: 0, y: 0, hot: false };
    const curtain = { front: 0, bulge: 0 };

    function buildChapterPoints(name) {
      const pts = [];
      const add = (x, y, c = 0) => pts.push({ x, y, c });
      if (name === 'portrait') {
        for (let i = 0; i < 84; i++) {
          const a = (i / 84) * Math.PI * 2;
          const ox = Math.cos(a) * .76, oy = Math.sin(a) * .30;
          add(ox * Math.cos(-.48) - oy * Math.sin(-.48), ox * Math.sin(-.48) + oy * Math.cos(-.48), i % 9 === 0 ? 1 : 0);
        }
        for (let i = 0; i < 56; i++) {
          const r = Math.sqrt((i + .5) / 56) * .22;
          const a = i * 2.39996;
          add(Math.cos(a) * r + .14, Math.sin(a) * r - .06, 2);
        }
        for (let i = 0; i < 40; i++) {
          const t = (i / 39 - .5) * 1.48;
          add(i % 2 === 0 ? 0 : t, i % 2 === 0 ? t : 0, 1);
        }
      } else if (name === 'notebook') {
        for (let layer = 0; layer < 3; layer++) {
          const dy = (layer - 1) * .34;
          const col = layer === 1 ? 2 : layer === 0 ? 0 : 1;
          for (let i = 0; i < 60; i++) {
            const p = i / 60;
            let u = 0, v = 0;
            if (p < .25) { u = -1 + p * 8; v = -1; }
            else if (p < .5) { u = 1; v = -1 + (p - .25) * 8; }
            else if (p < .75) { u = 1 - (p - .5) * 8; v = 1; }
            else { u = -1; v = 1 - (p - .75) * 8; }
            add(u * .48 + v * .18, dy + v * .13 - u * .09, col);
          }
        }
      } else if (name === 'work') {
        const rects = [[-.50, -.10, .24, .56, 0], [0, .04, .28, .68, 1], [.50, -.06, .24, .48, 2]];
        rects.forEach(([cx, cy, rw, rh, col]) => {
          for (let i = 0; i < 44; i++) {
            const p = i / 44;
            let ux = 0, uy = 0;
            if (p < .25) { ux = -1 + p * 8; uy = -1; }
            else if (p < .5) { ux = 1; uy = -1 + (p - .25) * 8; }
            else if (p < .75) { ux = 1 - (p - .5) * 8; uy = 1; }
            else { ux = -1; uy = 1 - (p - .75) * 8; }
            add(cx + ux * rw * .5, cy + uy * rh * .5, col);
          }
        });
        for (let i = 0; i < 48; i++) {
          const t = (i / 47) * 2 - 1;
          add(t * .76, .52 + Math.sin(t * 4.2) * .09, 2);
        }
      } else if (name === 'certificates') {
        for (let i = 0; i < 110; i++) {
          const a = (i / 110) * Math.PI * 2;
          const r = .62 + Math.cos(a * 12) * .12;
          add(Math.cos(a) * r, Math.sin(a) * r, i % 5 === 0 ? 2 : 0);
        }
        for (let i = 0; i < 70; i++) {
          const a = (i / 70) * Math.PI * 2;
          const k = i < 40 ? .32 : .14;
          const d = Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)) || 1;
          add((Math.cos(a) / d) * k, (Math.sin(a) / d) * k, i < 40 ? 1 : 2);
        }
      } else {
        [.24, .48, .72].forEach((r, ringIdx) => {
          const count = 28 + ringIdx * 18;
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2;
            add(Math.cos(a) * r, Math.sin(a) * r, ringIdx === 0 ? 2 : ringIdx === 1 ? 1 : 0);
          }
        });
        while (pts.length < TOTAL) {
          const a = (pts.length / 40) * Math.PI * 2;
          add(Math.cos(a) * .09, Math.sin(a) * .09, 2);
        }
      }
      return pts.slice(0, TOTAL);
    }

    const targets = {
      portrait: buildChapterPoints('portrait'),
      notebook: buildChapterPoints('notebook'),
      work: buildChapterPoints('work'),
      certificates: buildChapterPoints('certificates'),
      contact: buildChapterPoints('contact'),
    };
    const nodes = targets.portrait.map((pt) => ({ x: pt.x, y: pt.y, tx: pt.x, ty: pt.y, vx: 0, vy: 0, c: pt.c }));

    function drawCurtain() {
      const y = clamp(0, 100, curtain.front);
      const b = curtain.bulge;
      if (bgPath) bgPath.setAttribute('d', `M0 0 L100 0 L100 ${y.toFixed(2)} Q50 ${(y + b).toFixed(2)} 0 ${y.toFixed(2)} Z`);
      const ay = clamp(0, 100, y + Math.abs(b) * .45);
      if (accentPath) accentPath.setAttribute('d', `M0 0 L100 0 L100 ${ay.toFixed(2)} Q50 ${(ay + b * 1.18).toFixed(2)} 0 ${ay.toFixed(2)} Z`);
    }

    function resize() {
      if (!canvas || !ctx) return false;
      const box = canvas.getBoundingClientRect();
      if (box.width < 20 || box.height < 20) return false;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = Math.round(box.width * dpr);
      const nh = Math.round(box.height * dpr);
      if (canvas.width !== nw || canvas.height !== nh) {
        canvas.width = nw;
        canvas.height = nh;
      }
      w = box.width;
      h = box.height;
      return true;
    }

    if (canvas) {
      canvas.addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect();
        if (!r.width || !r.height) return;
        ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        ptr.y = ((e.clientY - r.top) / r.height) * 2 - 1;
        ptr.hot = true;
      }, { passive: true });
      canvas.addEventListener('pointerleave', () => { ptr.hot = false; }, { passive: true });
    }

    function drawFrame() {
      if (!ctx || !resize()) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cx = w * .5;
      const cy = h * .5;
      const scale = Math.min(w, h) * .42;
      const rot = chapter === 'certificates' ? time * .12 : Math.sin(time * .45) * .04;
      const cosR = Math.cos(rot), sinR = Math.sin(rot);

      nodes.forEach((n, i) => {
        if (motionOn) {
          n.vx = (n.vx + (n.tx - n.x) * .13) * .78;
          n.vy = (n.vy + (n.ty - n.y) * .13) * .78;
          if (ptr.hot) {
            const dx = n.x - ptr.x;
            const dy = n.y - ptr.y;
            const d2 = dx * dx + dy * dy;
            if (d2 > .0004 && d2 < .14) {
              const push = (.14 - d2) * .12;
              n.vx += (dx / Math.sqrt(d2)) * push;
              n.vy += (dy / Math.sqrt(d2)) * push;
            }
          }
          n.x += n.vx;
          n.y += n.vy;
        } else {
          n.x = n.tx;
          n.y = n.ty;
        }

        const rx = n.x * cosR - n.y * sinR + Math.cos(time * 1.1 + i * .2) * (motionOn ? .004 : 0);
        const ry = n.x * sinR + n.y * cosR + Math.sin(time * .9 + i * .3) * (motionOn ? .004 : 0);
        const px = cx + rx * scale;
        const py = cy + ry * scale;
        ctx.fillStyle = COLORS[n.c] || COLORS[0];
        ctx.beginPath();
        ctx.arc(px, py, n.c === 2 ? 2.1 : 1.7, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function loop() {
      raf = 0;
      if (!isOpen || !motionOn) return;
      time += .016;
      drawFrame();
      raf = requestAnimationFrame(loop);
    }

    function setChapter(name) {
      const next = targets[name] ? name : 'portrait';
      const changed = chapter !== next;
      chapter = next;
      const set = targets[next];
      nodes.forEach((n, i) => {
        const t = set[i] || set[i % set.length];
        n.tx = t.x;
        n.ty = t.y;
        n.c = t.c;
        if (changed && motionOn) {
          n.vx += (Math.random() - .5) * .065 - n.y * .035;
          n.vy += (Math.random() - .5) * .065 + n.x * .035;
        } else if (!motionOn) {
          n.x = t.x;
          n.y = t.y;
        }
      });
      if (!motionOn && isOpen) drawFrame();
    }

    function stopLoop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    return {
      curtain,
      drawCurtain,
      open(chapterName) {
        isOpen = true;
        setChapter(chapterName || panel?.dataset?.preview || 'portrait');
        drawFrame();
        if (motionOn && !raf) raf = requestAnimationFrame(loop);
      },
      close() {
        isOpen = false;
        stopLoop();
      },
      setChapter,
      syncMotion(enabled) {
        motionOn = Boolean(enabled);
        if (!motionOn) {
          stopLoop();
          setChapter(chapter);
        } else if (isOpen && !raf) {
          raf = requestAnimationFrame(loop);
        }
      },
    };
  }

  const indexStage = createIndexStage();

  function clearIndexStyles(panel) {
    gsap.set(panel, { clearProps: 'opacity,transform,y' });
    gsap.set($$('.index-bar, .index-foot, .index-stage', panel), { clearProps: 'opacity,transform,y,scale' });
    gsap.set($$('.index-dest .index-num, .index-dest .index-name', panel), { clearProps: 'opacity,transform,y,yPercent,clipPath' });
  }

  window.PortfolioMotion = {
    scrollToWork(idx, animate = true) {
      const target = $$('.work-entry')[idx];
      if (!target) return;
      const y = Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - 112));
      if (!animate) {
        scroller?.stop?.();
        window.scrollTo(0, y);
        scroller?.start?.();
        smoothHandle?.scrollTo?.(y, { immediate: true, force: true });
        ScrollTrigger.update();
      } else if (active && smoothHandle?.scrollTo) {
        smoothHandle.scrollTo(y, { duration: .78 });
      } else {
        window.scrollTo({ top: y, behavior: animate ? 'smooth' : 'auto' });
      }
    },

    moveStampTab(tab) { placeTabIndicator(tab, true); },

    scrollToNotebook(idx) {
      if (!active || !notebookTrigger || !desktopPinQuery.matches) return;
      const stops = [0.06, 0.50, 0.90];
      const y = Math.round(notebookTrigger.start + (notebookTrigger.end - notebookTrigger.start) * (stops[idx] ?? 0));
      if (smoothHandle?.scrollTo) smoothHandle.scrollTo(y, { duration: .72 });
      else window.scrollTo({ top: y, behavior: 'smooth' });
    },

    swapNotebookSheet(outgoing, incoming) {
      if (!active || !incoming) return;
      if (window.PortfolioNotebookFX?.peelTransition) {
        window.PortfolioNotebookFX.peelTransition(outgoing, incoming);
      }
    },

    ping(target) { firePing(target); },
    pulseSeal(btn) {
      if (!active || !btn) return;
      firePing(btn);
      const trace = $('.contact-trace', btn);
      if (trace) {
        gsap.fromTo(trace, { scale: .92, rotation: -12 }, { scale: 1, rotation: -7, duration: .62, ease: 'elastic.out(1, 0.45)' });
      }
    },

    setIndexChapter(name) {
      indexStage.setChapter(name);
    },

    openIndex(panel, _trigger, _backdrop, _isMobile, onReady) {
      indexTl?.kill();
      clearIndexStyles(panel);
      scroller?.stop();
      indexStage.open(panel.dataset.preview || 'portrait');

      if (!active) {
        indexStage.curtain.front = 100;
        indexStage.curtain.bulge = 0;
        indexStage.drawCurtain();
        onReady();
        return;
      }

      const chrome = $$('.index-bar, .index-foot', panel);
      const destText = $$('.index-dest .index-num, .index-dest .index-name', panel);
      const stage = $('.index-stage', panel);

      indexStage.curtain.front = 0;
      indexStage.curtain.bulge = 0;
      indexStage.drawCurtain();

      indexTl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        onComplete: () => {
          indexStage.curtain.front = 100;
          indexStage.curtain.bulge = 0;
          indexStage.drawCurtain();
          clearIndexStyles(panel);
          onReady();
        },
      })
        .to(indexStage.curtain, { front: 100, duration: .44, ease: 'power3.inOut', onUpdate: indexStage.drawCurtain }, 0)
        .to(indexStage.curtain, { bulge: 18, duration: .22, ease: 'power2.out', onUpdate: indexStage.drawCurtain }, 0)
        .to(indexStage.curtain, { bulge: 0, duration: .22, ease: 'power2.in', onUpdate: indexStage.drawCurtain }, .22)
        .fromTo(chrome, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: .28, stagger: .04 }, .16)
        .fromTo(destText, { yPercent: 108, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .46, stagger: .038, ease: 'power3.out' }, .18);

      if (stage) {
        indexTl.fromTo(stage, { scale: .94, opacity: 0 }, { scale: 1, opacity: 1, duration: .42, ease: 'power3.out' }, .22);
      }
    },
    closeIndex(panel, _trigger, _backdrop, _isMobile, done) {
      indexTl?.kill();
      indexStage.close();
      if (!active || document.hidden) {
        clearIndexStyles(panel);
        done();
        return;
      }

      const content = $$('.index-bar, .index-foot, .index-dest .index-num, .index-dest .index-name, .index-stage', panel);

      indexTl = gsap.timeline({
        onComplete: () => {
          indexStage.curtain.front = 0;
          indexStage.curtain.bulge = 0;
          indexStage.drawCurtain();
          clearIndexStyles(panel);
          done();
        },
      })
        .to(content, { y: -14, opacity: 0, duration: .16, ease: 'power2.in', stagger: { each: .015, from: 'end' } }, 0)
        .to(indexStage.curtain, { front: 0, duration: .34, ease: 'power3.inOut', onUpdate: indexStage.drawCurtain }, .06)
        .to(indexStage.curtain, { bulge: 15, duration: .17, ease: 'power2.out', onUpdate: indexStage.drawCurtain }, .06)
        .to(indexStage.curtain, { bulge: 0, duration: .17, ease: 'power2.in', onUpdate: indexStage.drawCurtain }, .23);
    },
    indexClosed() { scroller?.start(); },
    lockScroll() { scroller?.stop(); },
    unlockScroll() { scroller?.start(); },
    kickOrbit() { kickOrbitFn?.(); },
    scrollToElement(el) {
      if (!el) return;
      const y = el.id === 'top' ? 0 : Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - 24));
      if (active && smoothHandle?.scrollTo) smoothHandle.scrollTo(y, { duration: .72 });
      else window.scrollTo({ top: y, behavior: active ? 'smooth' : 'auto' });
    },
    scrollToY(y) {
      scroller?.stop?.();
      window.scrollTo(0, y);
      scroller?.start?.();
      smoothHandle?.scrollTo?.(y, { immediate: true, force: true });
      ScrollTrigger?.update?.();
    },
  };

  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      const activeTab = $('.stamp-tab[aria-selected="true"]');
      if (activeTab) placeTabIndicator(activeTab, false);
    });
  });
  apply();
  document.fonts.ready.then(() => { if (active) ScrollTrigger.refresh(); });
})();
