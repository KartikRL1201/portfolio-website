(() => {
  const band = document.querySelector('.cert-band');
  if (!band) return;

  const gallery = band.querySelector('.cert-gallery');
  const stage = band.querySelector('.cert-stage');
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
  const lbImg = lightbox?.querySelector('.cert-lb-img');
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
  let recordTl = null;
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

  function clearRecordProps(rec) {
    if (!rec || !window.gsap) return;
    gsap.set(rec, { clearProps: 'transform,x,y,opacity,visibility,zIndex' });
  }

  // Smooth C0-continuous 3D card fan across circular [-3, 3] wrap seam (flickCards).
  function layoutStack(position) {
    const isDesktop = desktopQuery.matches;
    const spreadX = isDesktop ? 32 : 23;
    const maxY = isDesktop ? 14 : 9;
    const maxZ = isDesktop ? -260 : -200;
    const rotYPeak = isDesktop ? 18 : 13;
    const rotZPeak = isDesktop ? 4.8 : 3.5;

    cards.forEach((card, i) => {
      const d = wrappedDiff(i, position);
      const absD = Math.abs(d);
      const t = clamp(0, 1, absD / (total / 2));
      const bell = Math.sin(t * Math.PI);
      const depthCurve = Math.sin((t * Math.PI) / 2);
      const sign = d < 0 ? -1 : d > 0 ? 1 : 0;

      const xPercent = sign * spreadX * bell * (1 - 0.34 * t);
      const y = maxY * bell;
      const z = maxZ * depthCurve;
      const rotationY = -rotYPeak * bell * sign;
      const rotationZ = rotZPeak * bell * sign;
      const scale = 1 - 0.24 * depthCurve;
      const opacity = clamp(0, 1, 1 - Math.max(0, absD - 1.32) * 0.85);
      const zIndex = Math.round(100 - absD * 26);

      if (window.gsap) {
        gsap.set(card, {
          xPercent,
          y,
          z,
          rotationY,
          rotationZ,
          scale,
          autoAlpha: opacity,
          zIndex,
        });
      } else {
        card.style.zIndex = String(zIndex);
        card.style.opacity = String(opacity);
        card.style.visibility = opacity <= 0.01 ? 'hidden' : 'visible';
        card.style.transform = `translate3d(${xPercent.toFixed(2)}%, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotationY.toFixed(2)}deg) rotateZ(${rotationZ.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      }
    });
  }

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
    const outgoing = prevIdx !== targetIdx ? records[prevIdx] : null;
    recordTl?.kill();
    recordTl = null;

    if (!animate || !isMotionActive() || prevIdx === targetIdx || !incoming) {
      records.forEach(clearRecordProps);
      return;
    }

    const slideX = dir >= 0 ? 18 : -18;
    if (outgoing) {
      gsap.set(outgoing, { visibility: 'visible', zIndex: 1 });
      gsap.to(outgoing, {
        opacity: 0,
        x: -slideX * 0.6,
        duration: 0.2,
        ease: 'power2.in',
        onComplete: () => clearRecordProps(outgoing),
      });
    }

    gsap.set(incoming, { visibility: 'visible', zIndex: 2 });
    recordTl = gsap.fromTo(
      incoming,
      { opacity: 0, x: slideX },
      {
        opacity: 1,
        x: 0,
        duration: 0.34,
        ease: 'power3.out',
        onComplete: () => {
          recordTl = null;
          clearRecordProps(incoming);
        },
      }
    );
  }

  function spinTo(targetPos, { animate = true } = {}) {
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
      window.PortfolioSound?.flip?.();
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
    let chosen = null;
    let bestZ = -Infinity;
    cards.forEach((card, idx) => {
      const r = card.getBoundingClientRect();
      if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) return;
      const z = Number(card.style.zIndex || 0);
      if (z > bestZ) {
        bestZ = z;
        chosen = idx;
      }
    });
    return chosen;
  }

  function populateLightbox(idx) {
    if (!lightbox) return;
    const card = cards[idx];
    const rec = records[idx];
    const srcImg = card?.querySelector('.cert-img');
    if (lbImg && srcImg) {
      lbImg.src = srcImg.currentSrc || srcImg.src;
      lbImg.alt = srcImg.alt || '';
      if (srcImg.naturalWidth && srcImg.naturalHeight) {
        lbImg.width = srcImg.naturalWidth;
        lbImg.height = srcImg.naturalHeight;
        lbImg.style.aspectRatio = `${srcImg.naturalWidth} / ${srcImg.naturalHeight}`;
      } else {
        lbImg.style.removeProperty('aspect-ratio');
      }
    }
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
        lbVerify.hidden = true;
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
    preloadCertificates();
    const targetIdx = wrapIndex(idx);
    if (targetIdx !== activeIndex) {
      state.position = targetIdx;
      layoutStack(targetIdx);
      syncMetadata(targetIdx, { prevIdx: activeIndex, animate: false });
    }
    lbOpen = true;
    lbReturnEl = returnFocusTo || openBtn || document.activeElement;
    populateLightbox(targetIdx);

    const sourceCard = cards[targetIdx];
    const sourceMat = sourceCard?.querySelector('.cert-mat');
    const fromBox = sourceMat?.getBoundingClientRect();

    lightbox.hidden = false;
    setPageInert(true);
    window.PortfolioMotion?.lockScroll?.();

    const focusTarget = lightbox.querySelector('.cert-lb-close');
    lbTl?.kill();
    lbTl = null;

    if (!isMotionActive() || !fromBox || !lbFrame || !lbBackdrop) {
      gsap?.set?.([lbBackdrop, lbFrame, lbTop, lbFoot].filter(Boolean), { clearProps: 'transform,x,y,scaleX,scaleY,opacity' });
      focusTarget?.focus({ preventScroll: true });
      return;
    }

    const toBox = lbFrame.getBoundingClientRect();
    const dx = fromBox.left + fromBox.width / 2 - (toBox.left + toBox.width / 2);
    const dy = fromBox.top + fromBox.height / 2 - (toBox.top + toBox.height / 2);
    const sx = fromBox.width / (toBox.width || 1);
    const sy = fromBox.height / (toBox.height || 1);

    cards.forEach((c, i) => { if (i === targetIdx) c.style.opacity = '0'; });

    lbTl = gsap.timeline({
      onComplete: () => {
        lbTl = null;
        gsap.set([lbFrame, lbTop, lbFoot].filter(Boolean), { clearProps: 'transform,x,y,scaleX,scaleY,opacity' });
        focusTarget?.focus({ preventScroll: true });
      },
    })
      .fromTo(lbBackdrop, { opacity: 0 }, { opacity: 1, duration: 0.34, ease: 'power2.out' }, 0)
      .fromTo(lbFrame, { x: dx, y: dy, scaleX: sx, scaleY: sy }, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.48, ease: 'power3.inOut' }, 0)
      .fromTo([lbTop, lbFoot].filter(Boolean), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.05, ease: 'power3.out' }, 0.18);
  }

  function stepLightbox(dir) {
    if (!lbOpen) return;
    cards.forEach((c) => { c.style.opacity = ''; });
    const nextIdx = wrapIndex(activeIndex + dir);
    state.position = state.position + dir;
    layoutStack(state.position);
    syncMetadata(nextIdx, { prevIdx: activeIndex, animate: false });
    populateLightbox(nextIdx);
    cards[nextIdx].style.opacity = isMotionActive() ? '0' : '';

    if (isMotionActive() && lbFrame) {
      gsap.fromTo(lbFrame, { opacity: 0.35, x: dir * 28 }, { opacity: 1, x: 0, duration: 0.32, ease: 'power3.out', clearProps: 'opacity,x,transform' });
    }
  }

  function closeLightbox() {
    if (!lightbox || !lbOpen) return;
    lbOpen = false;
    lbTl?.kill();
    lbTl = null;

    const finishClose = () => {
      cards.forEach((c) => { c.style.opacity = ''; });
      layoutStack(state.position);
      lightbox.hidden = true;
      setPageInert(false);
      window.PortfolioMotion?.unlockScroll?.();
      if (lbFrame) gsap?.set?.([lbBackdrop, lbFrame, lbTop, lbFoot].filter(Boolean), { clearProps: 'transform,x,y,scaleX,scaleY,opacity' });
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

  prevBtn?.addEventListener('click', () => spinTo(Math.round(state.position) - 1, { animate: true }));
  nextBtn?.addEventListener('click', () => spinTo(Math.round(state.position) + 1, { animate: true }));
  openBtn?.addEventListener('click', () => openLightbox(activeIndex, openBtn));
  lbPrev?.addEventListener('click', () => stepLightbox(-1));
  lbNext?.addEventListener('click', () => stepLightbox(1));
  lbCloseEls.forEach((el) => el.addEventListener('click', closeLightbox));

  document.addEventListener('keydown', (e) => {
    if (!lbOpen) return;
    if (e.key === 'Escape') {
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

  stage?.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      spinTo(Math.round(state.position) - 1, { animate: true });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      spinTo(Math.round(state.position) + 1, { animate: true });
    }
  });

  // Fallback click-to-focus or open fullscreen when GSAP Draggable is inactive (motion=off).
  stack.addEventListener('click', (e) => {
    if (isMotionActive() && window.Draggable) return;
    const hitIdx = pickClickedCard(e.clientX, e.clientY);
    if (hitIdx === activeIndex) openLightbox(activeIndex, stack);
    else if (hitIdx !== null) selectByIndex(hitIdx, { animate: false });
  });

  function setupMotionEffects() {
    teardownMotionEffects();
    layoutStack(state.position);

    if (!isMotionActive()) {
      syncMetadata(activeIndex, { prevIdx: activeIndex, animate: false });
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const disposers = [];

    motionCtx = gsap.context(() => {
      if (window.ScrollTrigger) {
        gsap.from(stage, {
          y: 20,
          duration: 0.52,
          ease: 'power3.out',
          scrollTrigger: { trigger: gallery, start: 'clamp(top 90%)', once: true },
          clearProps: 'transform,y',
        });
      }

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
            spinTween?.kill();
            preloadCertificates();
            dragStartPos = state.position;
            lastX = this.x;
            lastTime = performance.now();
            velocityPx = 0;
            stack.classList.add('is-dragging');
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
            const flickCards = clamp(-1.35, 1.35, -velocityPx * 0.52);
            spinTo(Math.round(state.position + flickCards), { animate: true });
            gsap.set(proxy, { x: 0 });
          },
          onRelease() {
            stack.classList.remove('is-dragging');
          },
          onClick(e) {
            const hitIdx = pickClickedCard(e.clientX, e.clientY);
            if (hitIdx === activeIndex) openLightbox(activeIndex, openBtn);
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
    recordTl?.kill();
    recordTl = null;
    motionDisposers.reverse().forEach((fn) => fn());
    motionDisposers = [];
    motionCtx?.revert();
    motionCtx = null;
    records.forEach(clearRecordProps);
  }

  const idlePreloadTimer = setTimeout(preloadCertificates, 1100);
  const preloadObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        clearTimeout(idlePreloadTimer);
        preloadCertificates();
        preloadObserver.disconnect();
      }
    },
    { rootMargin: '500px 0px' }
  );
  preloadObserver.observe(band);

  desktopQuery.addEventListener('change', () => {
    layoutStack(state.position);
    setupMotionEffects();
  });

  const motionAttrObserver = new MutationObserver(() => {
    setupMotionEffects();
  });
  motionAttrObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-motion'],
  });

  systemReducedQuery.addEventListener('change', setupMotionEffects);
  finePointerQuery.addEventListener('change', setupMotionEffects);

  document.fonts?.ready?.then(() => {
    if (isMotionActive() && window.ScrollTrigger) {
      ScrollTrigger.refresh();
    }
  });

  layoutStack(0);
  syncMetadata(0, { prevIdx: 0, animate: false });
  setupMotionEffects();
})();
