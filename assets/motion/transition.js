(() => {
  const STORAGE_KEY = 'kl-route-transition';
  const PROJECT_THEMES = {
    home: { num: '02', title: 'Selected work', sub: 'Index', bg: '#0b0e16', accent: '#facc15' },
    portfolio: { num: '00', title: 'Kartik Latthe', sub: 'Home', bg: '#244fe4', accent: '#facc15' },
  };

  function motionDisabled() {
    if (document.documentElement.dataset.motion) return document.documentElement.dataset.motion === 'off';
    try {
      if (localStorage.getItem('portfolio-motion') === 'off') return true;
    } catch {}
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function slugFromUrl(url) {
    if (!url) return 'home';
    const slug = url.match(/(?:^|\/)([\w-]+)\.html(?:[?#]|$)/)?.[1];
    if (slug && slug !== 'index') return slug;
    return 'home';
  }

  let departing = false;

  function readToken() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (data.path !== location.pathname || Date.now() - (data.ts || 0) > 6000) return null;
      return data;
    } catch {
      return null;
    }
  }

  function writeToken(payload) {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...payload, ts: Date.now() }));
      return true;
    } catch { return false; }
  }

  function clearToken() {
    try { sessionStorage.removeItem(STORAGE_KEY); } catch {}
  }

  function buildCurtain(theme) {
    let wrap = document.querySelector('.page-curtain');
    if (wrap) wrap.remove();
    wrap = document.createElement('div');
    wrap.className = 'page-curtain';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.style.setProperty('--curtain-bg', theme.bg);
    wrap.style.setProperty('--curtain-accent', theme.accent);
    wrap.innerHTML = `
      <svg class="page-curtain-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M0 100 L0 100 Q50 100 100 100 L100 100 Z"></path>
      </svg>
      <div class="page-curtain-label">
        <span class="page-curtain-num"></span>
        <strong class="page-curtain-title"></strong>
        <span class="page-curtain-sub"></span>
        <span class="page-curtain-rule"></span>
      </div>`;
    for (const field of ['num', 'title', 'sub']) {
      wrap.querySelector('.page-curtain-' + field).textContent = theme[field] || '';
    }
    document.body.append(wrap);
    return wrap;
  }

  function drawCurve(path, mode, front, bulge) {
    // mode 'cover': expands from bottom (100) upward (front: 0 -> 100).
    // mode 'reveal': recedes from bottom upward past top edge (front: 0 -> 100).
    if (mode === 'cover') {
      const y = 100 - front;
      const cy = y - bulge;
      path.setAttribute('d', `M0 100 L0 ${y.toFixed(2)} Q50 ${cy.toFixed(2)} 100 ${y.toFixed(2)} L100 100 Z`);
    } else {
      const y = 100 - front;
      const cy = y - bulge;
      path.setAttribute('d', `M0 0 L100 0 L100 ${y.toFixed(2)} Q50 ${cy.toFixed(2)} 0 ${y.toFixed(2)} Z`);
    }
  }

  function revealArrival(onPrepare, onDone) {
    const root = document.documentElement;
    const token = readToken();
    clearToken();
    root.classList.remove('is-curtain-entering');
    onPrepare?.(token);

    if (!token || token.instant || motionDisabled() || !window.gsap) {
      onDone?.(token);
      return token;
    }

    const target = token.art && window.PortfolioArtwork.target(token);
    if (target) {
      window.PortfolioArtwork.animate(target, token.art, true, () => onDone?.(token));
      return token;
    }

    const theme = token.theme || PROJECT_THEMES[token.themeKey || token.slug || 'home'] || PROJECT_THEMES.home;
    const wrap = buildCurtain(theme);
    const path = wrap.querySelector('path');
    const label = wrap.querySelector('.page-curtain-label');
    const rule = wrap.querySelector('.page-curtain-rule');

    wrap.style.visibility = 'visible';
    drawCurve(path, 'reveal', 0, 0);
    gsap.set(label, { opacity: 1, y: 0 });
    if (rule) gsap.set(rule, { scaleX: 1 });

    const state = { front: 0, bulge: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        wrap.remove();
        onDone?.(token);
      },
    });
    tl.to(label, { opacity: 0, y: -18, duration: .22, ease: 'power2.in' }, 0)
      .to(state, {
        front: 100,
        duration: .56,
        ease: 'power3.inOut',
        onUpdate: () => drawCurve(path, 'reveal', state.front, state.bulge),
      }, .08)
      .to(state, { bulge: 26, duration: .28, ease: 'power2.out', onUpdate: () => drawCurve(path, 'reveal', state.front, state.bulge) }, .08)
      .to(state, { bulge: 0, duration: .28, ease: 'power2.in', onUpdate: () => drawCurve(path, 'reveal', state.front, state.bulge) }, .36);
    return token;
  }

  function navigateTo(url, opts = {}) {
    if (!url || departing) return;
    departing = true;
    const slug = opts.themeKey || slugFromUrl(url);
    const theme = { ...(PROJECT_THEMES[slug] || PROJECT_THEMES.home), ...(opts.theme || {}) };
    const payload = {
      path: new URL(url, location.href).pathname,
      slug,
      themeKey: opts.themeKey || slug,
      theme: opts.theme || null,
      returnSlug: opts.returnSlug || null,
      returnScrollY: typeof opts.returnScrollY === 'number' ? opts.returnScrollY : null,
      from: opts.from || 'home',
    };

    if (motionDisabled() || !window.gsap) {
      writeToken({ ...payload, instant: true });
      location.assign(url);
      return;
    }

    let navigated = false;
    const go = () => {
      if (navigated) return;
      navigated = true;
      location.assign(url);
    };

    const source = opts.source;
    const image = source?.querySelector('img');
    const art = opts.art || image?.currentSrc || image?.src;
    const rect = source?.getBoundingClientRect();
    if (art && rect?.width && rect.bottom > 0 && rect.top < innerHeight &&
        writeToken({ ...payload, art: new URL(art, location.href).href })) {
      window.PortfolioArtwork.animate(source, art, false, go);
      setTimeout(go, 900);
      return;
    }

    writeToken(payload);
    const wrap = buildCurtain(theme);
    const path = wrap.querySelector('path');
    const label = wrap.querySelector('.page-curtain-label');
    const rule = wrap.querySelector('.page-curtain-rule');

    wrap.style.visibility = 'visible';
    wrap.style.pointerEvents = 'auto';
    drawCurve(path, 'cover', 0, 0);
    gsap.set(label, { opacity: 0, y: 18 });
    if (rule) gsap.set(rule, { scaleX: 0, transformOrigin: '0% 50%' });

    const state = { front: 0, bulge: 0 };
    const tl = gsap.timeline({ onComplete: go });
    tl.to(state, {
      front: 100,
      duration: .48,
      ease: 'power3.inOut',
      onUpdate: () => drawCurve(path, 'cover', state.front, state.bulge),
    }, 0)
      .to(state, { bulge: 28, duration: .24, ease: 'power2.out', onUpdate: () => drawCurve(path, 'cover', state.front, state.bulge) }, 0)
      .to(state, { bulge: 0, duration: .24, ease: 'power2.in', onUpdate: () => drawCurve(path, 'cover', state.front, state.bulge) }, .24)
      .to(label, { opacity: 1, y: 0, duration: .26, ease: 'power3.out' }, .16);
    if (rule) tl.to(rule, { scaleX: 1, duration: .32, ease: 'power3.out' }, .22);
    tl.to({}, { duration: .08 });

    // Safety fallback if navigation pauses
    setTimeout(go, 900);
  }

  function bindAnchors(scroll) {
    function follow(e) {
      const a = e.target.closest('a[href^="#"]');
      if (!a || a.matches('.skip') || !a.hash || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
      const target = document.getElementById(a.hash.slice(1));
      if (!target) return;
      e.preventDefault();
      if (location.hash !== a.hash) history.pushState(null, '', a.hash);
      if (!target.hasAttribute('tabindex')) {
        target.tabIndex = -1;
        target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
      }
      target.focus({ preventScroll: true });
      scroll(target);
    }
    document.addEventListener('click', follow);
    return () => document.removeEventListener('click', follow);
  }

  function createSmoothScroll({ handleAnchors = false, onAnchor } = {}) {
    const bind = scrollTo => handleAnchors && bindAnchors(onAnchor || (target => {
      const offset = document.querySelector('.mast')?.offsetHeight || 0;
      scrollTo(target.getBoundingClientRect().top + window.scrollY - offset, { duration: .82 });
    }));
    const finePointer = matchMedia('(any-pointer: fine)');
    if (!window.Lenis || !window.gsap || !finePointer.matches) {
      let pending;
      function clear() {
        pending?.abort();
        pending = null;
      }
      function scrollTo(top, { immediate = false, onComplete } = {}) {
        clear();
        window.PortfolioScenes?.noteScroll();
        if (!immediate && onComplete && 'onscrollend' in document && top !== scrollY) {
          pending = new AbortController();
          document.addEventListener('scrollend', onComplete, { once: true, signal: pending.signal });
          window.scrollTo({ top, behavior: 'smooth' });
        } else {
          window.scrollTo({ top, behavior: immediate || onComplete ? 'instant' : 'smooth' });
          onComplete?.();
        }
      }
      const release = bind(scrollTo);
      return { instance: null, scrollTo, destroy: () => { clear(); if (release) release(); } };
    }

    gsap.ticker.lagSmoothing(0);

    const wheelLerp = .13;
    const lenis = new Lenis({
      autoRaf: false,
      lerp: wheelLerp,
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 1,
    });

    let ticking = false;
    let disposed = false;
    let fineUntil = 0;
    let lastWheelAt = -Infinity;

    function rest() {
      gsap.ticker.remove(tick);
      ticking = false;
      lenis.time = 0;
    }

    function tick(time, delta) {
      if (document.hidden || !lenis.isSmooth) return rest();
      // Discard time spent asleep. All active frames use GSAP's clock.
      const now = time * 1000;
      if (!lenis.time) lenis.time = now - Math.min(delta, 1000 / 60);
      lenis.raf(now);
      // Update the pin and scrubbed artwork before this frame is painted.
      window.ScrollTrigger?.update();
      if (!lenis.isSmooth) rest();
    }

    function wake() {
      if (!disposed && !ticking && !document.hidden && lenis.isSmooth) {
        ticking = true;
        gsap.ticker.add(tick, false, true);
      }
    }

    function visibility() {
      if (document.hidden) rest();
      else wake();
    }
    document.addEventListener('visibilitychange', visibility);

    const onVirtualScroll = ({ deltaX, deltaY, event }) => {
      if (event.type !== 'wheel' || event.ctrlKey || !deltaY || lenis.isStopped || lenis.isLocked) return;
      const now = performance.now();
      const size = Math.abs(deltaY);
      const rapid = now - lastWheelAt < 26 && size < 90;
      lastWheelAt = now;
      if (event.deltaMode === 0 && (size < 44 || !Number.isInteger(deltaY) || deltaX || rapid)) {
        fineUntil = now + 160;
      }
      lenis.options.lerp = now < fineUntil ? .20 : wheelLerp;
      // Lenis emits virtual-scroll before it starts the animation. A sleeping
      // GSAP ticker can fire synchronously when added, losing the first wheel.
      if (!ticking) queueMicrotask(wake);
    };

    lenis.on('virtual-scroll', onVirtualScroll);
    function scrollTo(target, opts = {}) {
      window.PortfolioScenes?.noteScroll();
      lenis.options.lerp = wheelLerp;
      // Spread deliberate section jumps across the full travel time.
      // Wheel and trackpad input continue to use their original damping.
      lenis.scrollTo(target, opts.duration ? {
        easing: t => .5 - .5 * Math.cos(Math.PI * t),
        ...opts,
      } : opts);
      if (lenis.isSmooth) wake();
      else if (ticking) rest();
    }
    const release = bind(scrollTo);

    return {
      instance: lenis,
      scrollTo,
      destroy() {
        disposed = true;
        document.removeEventListener('visibilitychange', visibility);
        if (release) release();
        rest();
        lenis.destroy();
      },
    };
  }

  // A back/forward cache restore may resume the page under its outgoing curtain.
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    departing = false;
    document.querySelectorAll('.page-curtain,.art-flight').forEach(layer => layer.remove());
  });

  window.PortfolioTransition = {
    revealArrival,
    navigateTo,
    createSmoothScroll,
    readToken,
    clearToken,
    slugFromUrl,
  };
})();
