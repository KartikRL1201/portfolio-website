(() => {
  const STORAGE_KEY = 'kl-route-transition';
  const PROJECT_THEMES = {
    terrasentinel: { num: '01', title: 'TerraSentinel', sub: 'Geospatial ML', bg: '#102f2b', accent: '#ffdb55' },
    intellitype: { num: '02', title: 'IntelliType', sub: 'Probabilistic decoding', bg: '#26111c', accent: '#f9a8d4' },
    admissions: { num: '03', title: 'College Admission System', sub: 'ACID MySQL portal', bg: '#181408', accent: '#facc15' },
    home: { num: '03', title: 'Selected work', sub: 'Index', bg: '#111520', accent: '#facc15' },
    portfolio: { num: '00', title: 'Kartik Latthe', sub: 'Home', bg: '#244fe4', accent: '#facc15' },
  };

  function motionDisabled() {
    if (document.documentElement.dataset.motion === 'off') return true;
    try {
      if (localStorage.getItem('portfolio-motion') === 'off') return true;
    } catch {}
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function slugFromUrl(url) {
    if (!url) return 'home';
    if (url.includes('terrasentinel')) return 'terrasentinel';
    if (url.includes('intellitype')) return 'intellitype';
    if (url.includes('admissions')) return 'admissions';
    return 'home';
  }

  function readToken() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (Date.now() - (data.ts || 0) > 6000) return null;
      return data;
    } catch {
      return null;
    }
  }

  function writeToken(payload) {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...payload, ts: Date.now() }));
    } catch {}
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
        <span class="page-curtain-num">${theme.num}</span>
        <strong class="page-curtain-title">${theme.title}</strong>
        <span class="page-curtain-sub">${theme.sub}</span>
        <span class="page-curtain-rule"></span>
      </div>`;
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

    if (!token || motionDisabled() || !window.gsap) {
      onDone?.(token);
      return token;
    }

    const theme = PROJECT_THEMES[token.themeKey || token.slug || 'home'] || token.theme || PROJECT_THEMES.home;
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
    if (!url) return;
    const slug = opts.themeKey || slugFromUrl(url);
    const theme = { ...(PROJECT_THEMES[slug] || PROJECT_THEMES.home), ...(opts.theme || {}) };
    const payload = {
      slug,
      themeKey: opts.themeKey || slug,
      theme: opts.theme || null,
      returnSlug: opts.returnSlug || null,
      returnScrollY: typeof opts.returnScrollY === 'number' ? opts.returnScrollY : null,
      from: opts.from || 'home',
    };

    if (motionDisabled() || !window.gsap) {
      writeToken(payload);
      location.assign(url);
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
    let navigated = false;
    const go = () => {
      if (navigated) return;
      navigated = true;
      location.assign(url);
    };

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

  function createSmoothScroll({ handleAnchors = false } = {}) {
    const finePointer = matchMedia('(any-pointer: fine)');
    if (!window.Lenis || !window.gsap || !finePointer.matches) {
      return { instance: null, destroy() {} };
    }

    gsap.ticker.lagSmoothing(0);

    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.11,
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 1,
    });

    let ticking = false;
    let trackpadStream = false;
    let streamTimer = 0;
    let lastWheelAt = 0;

    function rest() {
      gsap.ticker.remove(tick);
      ticking = false;
      lenis.time = 0;
    }

    function tick() {
      lenis.raf(performance.now());
      if (!lenis.isScrolling || document.hidden) rest();
    }

    function wake() {
      if (!ticking && !document.hidden) {
        // Align first frame after idle pause cleanly to live clock (~10ms) to avoid jump-to-target spikes
        lenis.time = performance.now() - 10;
        ticking = true;
        gsap.ticker.add(tick);
      }
    }

    const onVirtualScroll = ({ deltaX, deltaY, event }) => {
      if (event && event.type === 'wheel') {
        const now = performance.now();
        const dt = now - lastWheelAt;
        lastWheelAt = now;
        const absY = Math.abs(deltaY || 0);
        const absX = Math.abs(deltaX || 0);
        const rapidSmallStream = dt < 26 && absY < 90;
        const fineDelta = event.deltaMode === 0 && ((absY > 0 && absY < 44) || !Number.isInteger(deltaY) || absX > 0 || rapidSmallStream);
        if (fineDelta) {
          trackpadStream = true;
          clearTimeout(streamTimer);
          streamTimer = setTimeout(() => { trackpadStream = false; }, 160);
        }
        // Notched mouse wheels get silky 0.11 inertia; precision trackpads keep light, crisp 0.22 damping
        lenis.options.lerp = trackpadStream ? 0.22 : 0.11;
      } else {
        lenis.options.lerp = 0.11;
      }
      wake();
    };

    lenis.on('virtual-scroll', onVirtualScroll);
    if (window.ScrollTrigger) {
      lenis.on('scroll', ScrollTrigger.update);
    }

    let onAnchorClick = null;
    if (handleAnchors) {
      onAnchorClick = (e) => {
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
        lenis.options.lerp = 0.11;
        lenis.scrollTo(target, {
          offset: -12,
          duration: .82,
          immediate: target === document.activeElement && Math.abs(target.getBoundingClientRect().top - 12) < 2,
        });
        wake();
      };
      document.addEventListener('click', onAnchorClick);
    }

    return {
      instance: lenis,
      wake,
      scrollTo(target, opts = {}) {
        lenis.options.lerp = 0.11;
        lenis.scrollTo(target, opts);
        if (opts.immediate) {
          lenis.raf(performance.now());
        } else {
          wake();
        }
      },
      destroy() {
        clearTimeout(streamTimer);
        if (onAnchorClick) document.removeEventListener('click', onAnchorClick);
        rest();
        lenis.destroy();
      },
    };
  }

  window.PortfolioTransition = {
    revealArrival,
    navigateTo,
    createSmoothScroll,
    readToken,
    clearToken,
    slugFromUrl,
  };
})();
