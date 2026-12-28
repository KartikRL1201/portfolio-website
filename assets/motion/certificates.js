(() => {
  const band = document.querySelector('.cert-band');
  if (!band) return;

  const gallery = band.querySelector('.cert-gallery');
  const stack = band.querySelector('.cert-stack');
  const cards = [...band.querySelectorAll('.cert-card')];
  const tabs = [...band.querySelectorAll('.cert-tab')];
  const records = [...band.querySelectorAll('.cert-record')];
  const prevBtn = band.querySelector('[data-cert-prev]');
  const nextBtn = band.querySelector('[data-cert-next]');
  const openBtn = band.querySelector('[data-cert-open]');

  const lightbox = document.getElementById('cert-lightbox');
  const lbBackdrop = lightbox?.querySelector('.cert-lb-backdrop');
  const lbTop = lightbox?.querySelector('.cert-lb-top');
  const lbFoot = lightbox?.querySelector('.cert-lb-foot');
  const lbFrame = lightbox?.querySelector('.cert-lb-frame');
  const viewer = window.createScanViewer(lightbox, stepLightbox);
  const lbCounter = lightbox?.querySelector('.cert-lb-counter');
  const lbTitle = lightbox?.querySelector('.cert-lb-title');
  const lbSub = lightbox?.querySelector('.cert-lb-sub');
  const lbVerify = lightbox?.querySelector('.cert-lb-verify');
  const lbPrev = lightbox?.querySelector('[data-cert-lb-prev]');
  const lbNext = lightbox?.querySelector('[data-cert-lb-next]');
  const lbCloseEls = lightbox ? [...lightbox.querySelectorAll('[data-cert-lb-close]')] : [];
  const bgLandmarks = [
    document.querySelector('.mast'),
    document.querySelector('main'),
    document.querySelector('.site-footer'),
  ].filter(Boolean);

  if (!gallery || !stack || !cards.length || !records.length) return;

  const total = cards.length;
  const desktopQuery = matchMedia('(min-width: 921px)');
  const finePointerQuery = matchMedia('(hover: hover) and (pointer: fine)');
  const systemReducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (min, max, val) => Math.min(max, Math.max(min, val));

  band.dataset.certReady = 'true';

  const state = { position: 0 };
  let activeIndex = 0;
  let spinTween = null;
  let recordAnimations = [];
  let preloaded = false;
  let motionCtx = null;
  let motionDisposers = [];
  let lbOpen = false;
  let lbTl = null;
  let lbReturnEl = null;

  function isMotionActive() {
    const attr = document.documentElement.dataset.motion;
    if (attr === 'off') return false;
    if (attr === 'on') return Boolean(window.gsap);
    return Boolean(window.gsap) && !systemReducedQuery.matches;
  }

  function wrapIndex(index) {
    return ((index % total) + total) % total;
  }

  function wrappedDiff(index, pos) {
    const half = total / 2;
    let d = ((index - pos + half) % total + total) % total - half;
    if (d >= half) d -= total;
    return d;
  }

  function preloadCertificates() {
    if (preloaded) return;
    preloaded = true;
    const imgs = cards.map((card) => card.querySelector('.cert-img')).filter(Boolean);
    imgs.forEach((img, idx) => {
      setTimeout(() => {
        img.loading = 'eager';
        img.decode?.().catch(() => {});
      }, idx * 80);
    });
  }

  function cancelRecordAnimations() {
    recordAnimations.forEach(animation => animation.cancel());
    recordAnimations = [];
  }

  const layoutStack = window.PortfolioArchive.layout;
  // A partial entrance should settle on a real selection. Leave touchstart
  // and vertical swipes to the browser, even directly over the papers.
  gallery.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible')) window.PortfolioArchive.beginInteraction();
  });

  function syncMetadata(nextIdx, { prevIdx = activeIndex, animate = false, dir = 1 } = {}) {
    const targetIdx = wrapIndex(nextIdx);
    activeIndex = targetIdx;
    gallery.dataset.selected = String(targetIdx);

    cards.forEach((card, idx) => {
      const current = idx === targetIdx;
      card.dataset.active = String(current);
      card.setAttribute('aria-hidden', String(!current));
    });

    tabs.forEach((tab, idx) => {
      const current = idx === targetIdx;
      tab.setAttribute('aria-selected', String(current));
      tab.tabIndex = current ? 0 : -1;
    });

    records.forEach((rec, idx) => {
      const current = idx === targetIdx;
      rec.dataset.active = String(current);
      rec.inert = !current;
      rec.setAttribute('aria-hidden', String(!current));
    });

    const incoming = records[targetIdx];
    stack.setAttribute('aria-label', 'Open certificate, ' + incoming.querySelector('.cert-caption-title').textContent.trim());
    const outgoing = prevIdx !== targetIdx ? records[prevIdx] : null;
    cancelRecordAnimations();

    if (!animate || !isMotionActive() || prevIdx === targetIdx || !incoming) return;

    // Only the two moving captions need effects. Keep their base state in
    // CSS so a quick second turn can cancel without remeasuring the ledger.
    const slideX = dir >= 0 ? 18 : -18;
    if (outgoing) recordAnimations.push(outgoing.animate([
      { visibility:'visible', opacity:1, transform:'translateX(0)' },
      { visibility:'visible', opacity:0, transform:'translateX('+(-slideX*.6)+'px)' },
    ], { duration:200, easing:'ease-in' }));
    recordAnimations.push(incoming.animate([
      { opacity:0, transform:'translateX('+slideX+'px)' },
      { opacity:1, transform:'translateX(0)' },
    ], { duration:340, easing:'cubic-bezier(.17,.8,.25,1)' }));
  }

  function spinTo(targetPos, { animate = true } = {}) {
    window.PortfolioArchive.beginInteraction();
    preloadCertificates();
    const snappedPos = Math.round(targetPos);
    const nextIdx = wrapIndex(snappedPos);
    const dir = targetPos - state.position;
    const prevIdx = activeIndex;

    spinTween?.kill();
    spinTween = null;

    if (!animate || !isMotionActive()) {
      state.position = snappedPos;
      layoutStack(state.position);
      syncMetadata(nextIdx, { prevIdx, animate: false, dir });
      return;
    }

    if (prevIdx !== nextIdx) {
      syncMetadata(nextIdx, { prevIdx, animate: true, dir: dir || 1 });
    }

    spinTween = gsap.to(state, {
      position: snappedPos,
      duration: 0.56,
      ease: 'power3.out',
      onUpdate: () => layoutStack(state.position),
      onComplete: () => {
        state.position = snappedPos;
        layoutStack(state.position);
        spinTween = null;
      },
    });
  }

  function selectByIndex(targetIdx, opts) {
    const shortestDelta = wrappedDiff(targetIdx, state.position);
    spinTo(state.position + shortestDelta, opts);
  }

  function pickClickedCard(clientX, clientY) {
    const hit = document.elementFromPoint(clientX, clientY)?.closest('.cert-card');
    return hit && stack.contains(hit) ? cards.indexOf(hit) : null;
  }

  function populateLightbox(idx) {
    if (!lightbox) return;
    const card = cards[idx];
    const rec = records[idx];
    const srcImg = card?.querySelector('.cert-img');
    if (srcImg) viewer.show(srcImg);
    if (lbCounter) lbCounter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    if (lbTitle && rec) lbTitle.textContent = rec.querySelector('.cert-caption-title')?.textContent?.trim() || '';
    if (lbSub && rec) {
      const issued = rec.querySelector('.cert-details dd')?.textContent?.trim() || '';
      const merit = rec.querySelector('.cert-caption-merit')?.textContent?.trim() || '';
      lbSub.textContent = merit && issued ? `${issued} · ${merit}` : issued || merit;
    }
    if (lbVerify && rec) {
      const link = rec.querySelector('.cert-verify');
      if (link?.href) {
        lbVerify.href = link.href;
        lbVerify.hidden = false;
      } else {
        if (document.activeElement === lbVerify) lbNext?.focus({ preventScroll: true });
        lbVerify.hidden = true;
        lbVerify.removeAttribute('href');
      }
    }
  }

  function setPageInert(flag) {
    bgLandmarks.forEach((el) => {
      el.inert = flag;
    });
    document.documentElement.classList.toggle('cert-lb-open', flag);
  }

  function openLightbox(idx = activeIndex, returnFocusTo = null) {
    if (!lightbox || lbOpen) return;
    window.PortfolioArchive.beginInteraction();
    preloadCertificates();
    const targetIdx = wrapIndex(idx);
    if (targetIdx !== activeIndex) {
      syncMetadata(targetIdx, { prevIdx: activeIndex, animate: false });
    }
    // Freeze a pending flick at the selected card before measuring the scan.
    spinTween?.kill();
    state.position = targetIdx;
    layoutStack(targetIdx);
    lbOpen = true;
    lbReturnEl = returnFocusTo || openBtn || document.activeElement;
    populateLightbox(targetIdx);

    const sourceCard = cards[targetIdx];
    const sourceMat = sourceCard?.querySelector('.cert-mat');
    const fromBox = sourceMat?.getBoundingClientRect();

    lightbox.hidden = false;
    viewer.fit();
    setPageInert(true);
    window.PortfolioMotion?.lockScroll?.();

    lightbox.querySelector('.cert-lb-close')?.focus({ preventScroll: true });
    lbTl?.kill();
    lbTl = null;

    if (!isMotionActive() || !fromBox || !lbFrame || !lbBackdrop) {
      window.gsap?.set?.([lbBackdrop, lbFrame, lbTop, lbFoot].filter(Boolean), { clearProps: 'transform,x,y,scaleX,scaleY,opacity' });
      return;
    }

    const toBox = lbFrame.getBoundingClientRect();
    const dx = fromBox.left + fromBox.width / 2 - (toBox.left + toBox.width / 2);
    const dy = fromBox.top + fromBox.height / 2 - (toBox.top + toBox.height / 2);
    const sx = fromBox.width / (toBox.width || 1);
    const sy = fromBox.height / (toBox.height || 1);

    lbTl = gsap.timeline({
      onComplete: () => {
        lbTl = null;
        gsap.set([lbFrame, lbTop, lbFoot].filter(Boolean), { clearProps: 'transform,x,y,scaleX,scaleY,opacity' });
      },
    })
      .fromTo(lbBackdrop, { opacity: 0 }, { opacity: 1, duration: 0.34, ease: 'power2.out' }, 0)
      .fromTo(lbFrame, { x: dx, y: dy, scaleX: sx, scaleY: sy }, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.48, ease: 'power3.inOut' }, 0)
      .fromTo([lbTop, lbFoot].filter(Boolean), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.05, ease: 'power3.out' }, 0.18);
  }

  function stepLightbox(dir) {
    if (!lbOpen) return;
    const nextIdx = wrapIndex(activeIndex + dir);
    state.position = state.position + dir;
    layoutStack(state.position);
    syncMetadata(nextIdx, { prevIdx: activeIndex, animate: false });
    populateLightbox(nextIdx);

    if (isMotionActive() && lbFrame) {
      gsap.killTweensOf(lbFrame);
      gsap.fromTo(lbFrame, { opacity: 0.35, x: dir * 28 }, { opacity: 1, x: 0, duration: 0.32, ease: 'power3.out', clearProps: 'opacity,x,transform' });
    }
  }

  function closeLightbox() {
    if (!lightbox || !lbOpen) return;
    lbOpen = false;
    viewer.reset();
    window.gsap?.killTweensOf(lbFrame);
    lbTl?.kill();
    lbTl = null;

    const finishClose = () => {
      lightbox.hidden = true;
      setPageInert(false);
      window.PortfolioArchive.syncStamp();
      window.PortfolioMotion?.unlockScroll?.();
      if (lbFrame) window.gsap?.set?.([lbBackdrop, lbFrame, lbTop, lbFoot].filter(Boolean), { clearProps: 'transform,x,y,scaleX,scaleY,opacity' });
      lbReturnEl?.focus?.({ preventScroll: true });
      lbReturnEl = null;
    };

    if (!isMotionActive() || !lbFrame || !lbBackdrop) {
      finishClose();
      return;
    }

    const destMat = cards[activeIndex]?.querySelector('.cert-mat');
    const destBox = destMat?.getBoundingClientRect();
    const curBox = lbFrame.getBoundingClientRect();

    if (!destBox || !curBox.width) {
      finishClose();
      return;
    }

    const dx = destBox.left + destBox.width / 2 - (curBox.left + curBox.width / 2);
    const dy = destBox.top + destBox.height / 2 - (curBox.top + curBox.height / 2);
    const sx = destBox.width / (curBox.width || 1);
    const sy = destBox.height / (curBox.height || 1);

    lbTl = gsap.timeline({ onComplete: finishClose })
      .to([lbTop, lbFoot].filter(Boolean), { opacity: 0, y: 8, duration: 0.18, ease: 'power2.in' }, 0)
      .to(lbBackdrop, { opacity: 0, duration: 0.36, ease: 'power2.inOut' }, 0.04)
      .to(lbFrame, { x: dx, y: dy, scaleX: sx, scaleY: sy, duration: 0.4, ease: 'power3.inOut' }, 0);
  }

  const advance = dir => selectByIndex(wrapIndex(activeIndex + dir));
  prevBtn?.addEventListener('click', () => advance(-1));
  nextBtn?.addEventListener('click', () => advance(1));
  openBtn?.addEventListener('click', () => openLightbox(activeIndex, openBtn));
  lbPrev?.addEventListener('click', () => stepLightbox(-1));
  lbNext?.addEventListener('click', () => stepLightbox(1));
  lbCloseEls.forEach((el) => el.addEventListener('click', closeLightbox));

  document.addEventListener('keydown', (e) => {
    if (!lbOpen || e.altKey || e.ctrlKey || e.metaKey) return;
    if (viewer.key(e)) {
      e.preventDefault();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeLightbox();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepLightbox(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepLightbox(1);
    } else if (e.key === 'Tab' && lightbox) {
      const focusable = [...lightbox.querySelectorAll('button:not([disabled]):not([hidden]), a[href]:not([hidden])')];
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectByIndex(idx, { animate: true }));
    tab.addEventListener('keydown', (e) => {
      const move = {
        ArrowLeft: (idx - 1 + total) % total,
        ArrowRight: (idx + 1) % total,
        Home: 0,
        End: total - 1,
      }[e.key];
      if (move === undefined) return;
      e.preventDefault();
      tabs[move]?.focus();
      selectByIndex(move, { animate: true });
    });
  });

  stack.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Enter' || e.key === ' ') openLightbox(activeIndex, stack);
    else if (e.key === 'ArrowLeft') advance(-1);
    else if (e.key === 'ArrowRight') advance(1);
    else if (e.key === 'Home') selectByIndex(0);
    else if (e.key === 'End') selectByIndex(total - 1);
    else return;
    e.preventDefault();
  });

  // With effects disabled the stack still responds to a horizontal swipe.
  let swipe;
  stack.addEventListener('pointerdown', e => {
    if (e.isPrimary && (!isMotionActive() || !window.Draggable)) swipe = { x: e.clientX, y: e.clientY };
  });
  stack.addEventListener('pointercancel', () => { swipe = null; });
  stack.addEventListener('pointerup', e => {
    if (!swipe) return;
    const dx = e.clientX - swipe.x;
    swipe.dragged = Math.hypot(dx, e.clientY - swipe.y) > 8;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - swipe.y)) advance(dx < 0 ? 1 : -1);
  });

  // Fallback click-to-focus or open fullscreen when GSAP Draggable is inactive (motion=off).
  stack.addEventListener('click', (e) => {
    if (isMotionActive() && window.Draggable || swipe?.dragged) return;
    const hitIdx = pickClickedCard(e.clientX, e.clientY);
    if (hitIdx === activeIndex) openLightbox(activeIndex, stack);
    else if (hitIdx !== null) selectByIndex(hitIdx, { animate: false });
  });

  function setupMotionEffects() {
    teardownMotionEffects();
    state.position = activeIndex;
    layoutStack(state.position);

    if (!isMotionActive()) {
      syncMetadata(activeIndex, { prevIdx: activeIndex, animate: false });
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const disposers = [];

    motionCtx = gsap.context(() => {
      // Direct flick/drag stack interaction without altering DOM source order (`flickCards`).
      if (window.Draggable) {
        const proxy = document.createElement('div');
        const stepPx = () => (desktopQuery.matches ? 155 : 112);
        let dragStartPos = 0;
        let lastX = 0;
        let lastTime = 0;
        let velocityPx = 0;

        const dragger = Draggable.create(proxy, {
          type: 'x',
          trigger: stack,
          allowNativeTouchScrolling: true,
          dragClickables: false,
          onPress() {
            preloadCertificates();
            lastX = this.x;
            lastTime = performance.now();
            velocityPx = 0;
          },
          onDragStart() {
            // Only a horizontal drag takes over a turn already in progress.
            spinTween?.kill();
            spinTween = null;
            dragStartPos = state.position;
            stack.classList.add('is-dragging');
            window.PortfolioArchive.beginInteraction();
          },
          onDrag() {
            const now = performance.now();
            const dt = Math.max(1, now - lastTime);
            velocityPx = (this.x - lastX) / dt;
            lastX = this.x;
            lastTime = now;

            state.position = dragStartPos - this.x / stepPx();
            layoutStack(state.position);
            const nearest = wrapIndex(Math.round(state.position));
            if (nearest !== activeIndex) {
              syncMetadata(nearest, { prevIdx: activeIndex, animate: true, dir: state.position - dragStartPos });
            }
          },
          onDragEnd() {
            stack.classList.remove('is-dragging');
            const cancelled = this.pointerEvent?.type.endsWith('cancel');
            const flickCards = !cancelled && performance.now() - lastTime < 100 ? clamp(-.65, .65, -velocityPx * .36) : 0;
            spinTo(Math.round(state.position + flickCards), { animate: true });
            gsap.set(proxy, { x: 0 });
          },
          onRelease() {
            stack.classList.remove('is-dragging');
          },
          onClick() {
            const hitIdx = pickClickedCard(this.pointerX - scrollX, this.pointerY - scrollY);
            if (hitIdx === activeIndex) openLightbox(activeIndex, stack);
            else if (hitIdx !== null) selectByIndex(hitIdx, { animate: true });
          },
        })[0];

        disposers.push(() => {
          stack.classList.remove('is-dragging');
          dragger?.kill();
        });
      }

      // Mouse 3D tilt + specular sheen on active front plaque (`pointer-effects.md`).
      if (finePointerQuery.matches) {
        cards.forEach((card, idx) => {
          const mat = card.querySelector('.cert-mat');
          const tilt = card.querySelector('.cert-tilt');
          if (!mat || !tilt) return;
          gsap.set(tilt, { transformPerspective: 1100 });
          const rx = gsap.quickTo(tilt, 'rotationX', { duration: 0.42, ease: 'power3.out' });
          const ry = gsap.quickTo(tilt, 'rotationY', { duration: 0.42, ease: 'power3.out' });
          let rect = mat.getBoundingClientRect();

          mat.addEventListener(
            'pointerenter',
            (e) => {
              if (e.pointerType === 'mouse' && idx === activeIndex) rect = mat.getBoundingClientRect();
            },
            { signal }
          );
          mat.addEventListener(
            'pointermove',
            (e) => {
              if (e.pointerType !== 'mouse' || !desktopQuery.matches || idx !== activeIndex) return;
              const px = clamp(0, 1, (e.clientX - rect.left) / (rect.width || 1));
              const py = clamp(0, 1, (e.clientY - rect.top) / (rect.height || 1));
              ry((px - 0.5) * 6.5);
              rx((0.5 - py) * 5);
              mat.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
              mat.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
            },
            { signal }
          );
          mat.addEventListener(
            'pointerleave',
            () => {
              rx(0);
              ry(0);
            },
            { signal }
          );

          disposers.push(() => {
            gsap.set(tilt, { clearProps: 'rotationX,rotationY,transformPerspective' });
            mat.style.removeProperty('--gx');
            mat.style.removeProperty('--gy');
          });
        });
      }
    }, band);

    motionDisposers = [() => controller.abort(), ...disposers];
  }

  function teardownMotionEffects() {
    spinTween?.kill();
    spinTween = null;
    cancelRecordAnimations();
    motionDisposers.reverse().forEach((fn) => fn());
    motionDisposers = [];
    motionCtx?.revert();
    motionCtx = null;
  }

  const preloadObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        window.PortfolioScenes.whenStill(preloadCertificates);
        preloadObserver.disconnect();
      }
    },
    { rootMargin: '600px 0px' }
  );
  preloadObserver.observe(band);

  desktopQuery.addEventListener('change', setupMotionEffects);

  const motionAttrObserver = new MutationObserver(() => {
    setupMotionEffects();
  });
  motionAttrObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-motion'],
  });

  systemReducedQuery.addEventListener('change', setupMotionEffects);
  finePointerQuery.addEventListener('change', setupMotionEffects);

  syncMetadata(0, { prevIdx: 0, animate: false });
  setupMotionEffects();
})();
