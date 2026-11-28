(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const system = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  let motionEnabled = true;
  try {
    const saved = localStorage.getItem('portfolio-motion');
    motionEnabled = saved === 'on' || (saved !== 'off' && !system.matches);
  } catch {
    motionEnabled = !system.matches;
  }
  document.documentElement.dataset.motion = motionEnabled ? 'on' : 'off';

  window.PortfolioTransition?.revealArrival?.();

  // Route curtain transitions back to Home or to Next Case Study
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-transition]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
    if (!/^https?:$/.test(location.protocol) && location.protocol !== 'file:') return;
    e.preventDefault();
    const kind = link.dataset.transition;
    const returnSlug = link.dataset.returnSlug || document.body.dataset.case || null;
    let origin = null;
    if (kind === 'origin') {
      try { origin = JSON.parse(sessionStorage.getItem('kl-entry-origin') || 'null'); } catch {}
    }
    window.PortfolioTransition?.navigateTo(link.href, {
      themeKey: (kind === 'home' || kind === 'origin') ? 'home' : kind === 'portfolio' ? 'portfolio' : (link.dataset.targetCase || 'home'),
      from: document.body.dataset.case || 'case',
      returnSlug: kind === 'origin' ? (origin?.slug || returnSlug) : (kind === 'home' ? returnSlug : null),
      returnScrollY: kind === 'origin' && typeof origin?.scrollY === 'number' ? origin.scrollY : null,
    });
  });

  const terrain = document.body.dataset.case === 'terrasentinel' ? window.createTerrain?.() : null;
  terrain?.enable(motionEnabled);

  if (!window.gsap || !window.ScrollTrigger || !motionEnabled) return;
  gsap.registerPlugin(ScrollTrigger);

  // Adaptive smooth wheel/trackpad scroll over native document scrollbar
  window.PortfolioTransition?.createSmoothScroll?.({ handleAnchors: true });

  // Reading progress hairline (1:1 GPU scale)
  const rule = $('.scroll-progress');
  if (rule) {
    gsap.fromTo(rule, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });
  }

  // Hero stage doorway unfold (GPU inset clip -> cleared immediately after settle)
  const stageVisual = $('.cs-stage-visual');
  if (stageVisual) {
    gsap.fromTo(stageVisual,
      { clipPath: 'inset(10% 24% 0% 24% round 240px 240px 0px 0px)' },
      {
        clipPath: 'inset(0% 0% 0% 0% round 0px)',
        duration: .64,
        delay: .05,
        ease: 'power3.inOut',
        onComplete: () => {
          stageVisual.style.removeProperty('clip-path');
          if (terrain) terrain.enter();
        },
      }
    );
  }

  // Split title + crisp meta stagger
  const title = $('.cs-title');
  if (title) {
    const raw = title.textContent.trim();
    title.setAttribute('aria-label', raw);
    const mask = document.createElement('span');
    mask.className = 'split-line-mask';
    mask.setAttribute('aria-hidden', 'true');
    const ink = document.createElement('span');
    ink.className = 'split-line-ink';
    ink.innerHTML = title.innerHTML;
    mask.append(ink);
    title.replaceChildren(mask);
    gsap.from(ink, { yPercent: 108, duration: .68, ease: 'power3.out', delay: .12, clearProps: 'transform,yPercent' });
  }
  gsap.from('.cs-dateline, .cs-thesis, .cs-meta-item', {
    y: 16,
    opacity: 0,
    duration: .5,
    stagger: .05,
    ease: 'power3.out',
    delay: .14,
    clearProps: 'transform,opacity',
  });

  // Prose scrub luminance
  $$('[data-scrub-statement]').forEach((el) => {
    const raw = el.textContent.trim();
    el.setAttribute('aria-label', raw);
    const words = raw.split(/\s+/);
    el.replaceChildren(...words.flatMap((w, i) => {
      const s = document.createElement('span');
      s.className = 'scrub-word';
      s.setAttribute('aria-hidden', 'true');
      s.textContent = w;
      return i < words.length - 1 ? [s, ' '] : [s];
    }));
    gsap.fromTo($$('.scrub-word', el), { opacity: .4 }, {
      opacity: 1,
      ease: 'none',
      stagger: .05,
      scrollTrigger: { trigger: el, start: 'clamp(top 90%)', end: 'clamp(top 46%)', scrub: true },
    });
  });

  // Contributions, decision impression & tool stack reveals
  $$('.cs-contrib-row').forEach((row) => {
    gsap.from(row, {
      y: 20,
      opacity: 0,
      duration: .48,
      ease: 'power3.out',
      scrollTrigger: { trigger: row, start: 'top 90%', once: true },
      clearProps: 'transform,opacity',
    });
  });

  const decision = $('.cs-decision-headline');
  if (decision) {
    ScrollTrigger.create({
      trigger: decision,
      start: 'top 88%',
      once: true,
      onEnter() {
        const clone = decision.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        const parent = decision.parentElement;
        if (!parent) return;
        if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
        const r = decision.getBoundingClientRect();
        const pr = parent.getBoundingClientRect();
        Object.assign(clone.style, {
          position: 'absolute',
          left: `${r.left - pr.left}px`,
          top: `${r.top - pr.top}px`,
          width: `${r.width}px`,
          margin: '0',
          color: '#244fe4',
          opacity: '.45',
          pointerEvents: 'none',
        });
        parent.append(clone);
        gsap.timeline({ onComplete: () => clone.remove() })
          .fromTo(clone, { x: 10, y: 4 }, { x: -2, y: -1, duration: .3, ease: 'power2.out' })
          .to(clone, { x: 0, y: 0, opacity: 0, duration: .22, ease: 'back.out(2)' });
      },
    });
  }

  const toolsList = $('.cs-tools-list');
  if (toolsList) {
    gsap.from($$('.cs-tool-tag', toolsList), {
      y: 12,
      opacity: 0,
      duration: .38,
      stagger: .04,
      ease: 'power3.out',
      scrollTrigger: { trigger: toolsList, start: 'top 92%', once: true },
      clearProps: 'transform,opacity',
    });
  }

  // Minimal dot cursor + magnetic buttons
  if (mouse.matches) {
    $$('[data-magnetic]').forEach((control) => {
      let cx = 0, cy = 0;
      const xTo = gsap.quickTo(control, 'x', { duration: .34, ease: 'power3.out' });
      const yTo = gsap.quickTo(control, 'y', { duration: .34, ease: 'power3.out' });
      control.addEventListener('pointerenter', () => {
        const r = control.getBoundingClientRect();
        cx = r.left + r.width / 2;
        cy = r.top + r.height / 2;
      });
      control.addEventListener('pointermove', (e) => {
        xTo(clamp((e.clientX - cx) * .2, -9, 9));
        yTo(clamp((e.clientY - cy) * .2, -7, 7));
      });
      control.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });

    const cursor = $('.cursor');
    if (cursor) {
      gsap.set(cursor, { xPercent: -50, yPercent: -50, autoAlpha: 0 });
      const cxTo = gsap.quickTo(cursor, 'x', { duration: .18, ease: 'power3.out' });
      const cyTo = gsap.quickTo(cursor, 'y', { duration: .18, ease: 'power3.out' });
      const csx = gsap.quickTo(cursor, 'scaleX', { duration: .2, ease: 'power2.out' });
      const csy = gsap.quickTo(cursor, 'scaleY', { duration: .2, ease: 'power2.out' });
      let vis = false;
      document.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        if (!vis) { gsap.set(cursor, { x: e.clientX, y: e.clientY, autoAlpha: 1 }); vis = true; }
        cxTo(e.clientX);
        cyTo(e.clientY);
        const hot = e.target instanceof Element && e.target.closest('a:not(.cs-next-link), button');
        cursor.classList.toggle('is-hot', Boolean(hot));
        const s = hot ? 1.85 : 1;
        csx(s); csy(s);
      });
    }
  }

  // Self-playing GPU visualizations per project (paused cleanly offscreen)
  const kind = document.body.dataset.case;
  const stage = $('.cs-stage');
  if (stage) {
    let vizTl = null;

    if (kind === 'terrasentinel') {
      const fills = $$('.cs-shap-fill');
      const terrainPlate = $('.terrain-plate');
      const rainInput = $('.cs-rain-range');
      const rainVal = $('[data-rain-val]');
      const rainRisk = $('[data-rain-risk]');
      let lastRainSound = 0;

      if (fills.length) {
        gsap.from(fills, {
          scaleX: 0,
          duration: .65,
          stagger: .08,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.cs-shap-strip', start: 'top 95%', once: true },
        });
        const applyRain = (mm) => {
          const t = clamp((mm - 40) / 220, 0, 1);
          const score = (0.24 + t * 0.71).toFixed(2);
          const grade = t < 0.3 ? 'Low' : t < 0.6 ? 'Elevated' : t < 0.82 ? 'High' : 'Critical';
          if (rainVal) rainVal.textContent = `${mm} mm/hr`;
          if (rainRisk) rainRisk.textContent = `${grade} (${score})`;
          const weights = [
            clamp(0.28 + t * 0.66, 0.24, 0.96),
            clamp(0.60 + t * 0.22, 0.24, 0.96),
            clamp(0.56 - t * 0.14, 0.24, 0.96),
            clamp(0.45 - t * 0.10, 0.24, 0.96),
          ];
          fills.forEach((fill, idx) => {
            fill.style.transform = `scaleX(${weights[idx].toFixed(3)})`;
          });
        };
        if (rainInput) {
          rainInput.addEventListener('input', () => {
            const mm = Number(rainInput.value) || 145;
            applyRain(mm);
            const now = performance.now();
            if (now - lastRainSound > 70) {
              lastRainSound = now;
              window.PortfolioSound?.tick?.();
            }
          });
        }
        if (terrainPlate) {
          const baseScales = [0.56, 0.68, 0.54, 0.42];
          terrainPlate.addEventListener('terrain:slice', (e) => {
            const r = e.detail?.ratio ?? 0.5;
            const rainRatio = rainInput ? clamp((Number(rainInput.value) - 40) / 220, 0, 1) : 0.48;
            fills.forEach((fill, idx) => {
              const base = idx === 0 ? 0.28 + rainRatio * 0.66 : baseScales[idx];
              const mod = base + (r - 0.5) * (idx % 2 === 0 ? 0.26 : -0.18);
              fill.style.transform = `scaleX(${clamp(mod, 0.22, 0.96).toFixed(3)})`;
            });
          });
        }
      }
    }

    if (kind === 'intellitype') {
      const blob = $('#gaussian-touch');
      const beams = $$('.beam-path');
      const solidBeams = beams.slice(0, 2);
      const spaceBeam = beams[2];
      const keyK = $('#keycap-k'), keyL = $('#keycap-l');
      const keysAll = $$('.keycap-unit');
      const rawOut = $('[data-type-raw]');
      const decodedOut = $('[data-type-decoded]');
      const typoButtons = $$('[data-typo]');
      solidBeams.forEach((p) => { const len = p.getTotalLength?.() || 220; gsap.set(p, { strokeDasharray: len, strokeDashoffset: len }); });
      vizTl = gsap.timeline({ repeat: -1, repeatDelay: 1.4, paused: true });
      vizTl
        .set(beams, { opacity: 1 }, 0)
        .set(spaceBeam, { opacity: 0 }, 0)
        .call(() => { keyK?.classList.add('is-lit'); keyL?.classList.remove('is-lit'); }, [], 0)
        .to(blob, { attr: { cx: 472, cy: 196, r: 44 }, duration: .6, ease: 'power2.inOut' }, 0)
        .to(solidBeams[0], { strokeDashoffset: 0, duration: .55, ease: 'power2.out' }, .1)
        .call(() => { keyK?.classList.add('is-lit'); keyL?.classList.add('is-lit'); }, [], 1.0)
        .to(blob, { attr: { cx: 525, cy: 196, r: 52 }, duration: .65, ease: 'power2.inOut' }, 1.0)
        .to(solidBeams[1], { strokeDashoffset: 0, duration: .6, ease: 'power2.out' }, 1.1)
        .to(spaceBeam, { opacity: .88, duration: .5, ease: 'power2.out' }, 1.25)
        .call(() => { keyK?.classList.remove('is-lit'); keyL?.classList.add('is-lit'); }, [], 2.2)
        .to(blob, { attr: { cx: 576, cy: 196, r: 42 }, duration: .55, ease: 'power2.inOut' }, 2.2)
        .to(beams, { opacity: .28, duration: .35 }, 3.4);

      const centers = [[120, 112], [325, 162], [472, 196], [576, 196], [765, 124], [410, 272]];
      const facesAll = keysAll.map((el) => $('.keycap-face', el) || el);
      const svgEl = $('.cs-stage-svg', stage);

      const VOCAB = [
        'hello', 'help', 'hero', 'typo', 'type', 'fastapi', 'python', 'backend',
        'trie', 'beam', 'search', 'kernel', 'model', 'graph', 'stack', 'trees',
        'mysql', 'linux', 'cloud', 'docker', 'vector', 'cache', 'score', 'decode',
      ];
      const QWERTY = {};
      ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].forEach((row, ry) => {
        [...row].forEach((ch, rx) => { QWERTY[ch] = [rx + ry * 0.45, ry]; });
      });

      function spatialCost(a, b) {
        const len = Math.max(a.length, b.length) || 1;
        let cost = Math.abs(a.length - b.length) * 1.35;
        const m = Math.min(a.length, b.length);
        for (let i = 0; i < m; i++) {
          const ca = a[i];
          const cb = b[i];
          if (ca === cb) continue;
          if (i + 1 < m && a[i] === b[i + 1] && a[i + 1] === b[i]) {
            cost += 0.45;
            i += 1;
            continue;
          }
          const pa = QWERTY[ca];
          const pb = QWERTY[cb];
          cost += pa && pb ? Math.min(1.6, Math.hypot(pa[0] - pb[0], pa[1] - pb[1]) * 0.85) : 1.5;
        }
        return cost / len;
      }

      function decodeSample(raw) {
        const clean = raw.toLowerCase().replace(/[^a-z]/g, '');
        if (!clean) return { word: 'hello', conf: 92 };
        let best = VOCAB[0];
        let bestScore = Infinity;
        VOCAB.forEach((cand) => {
          const s = spatialCost(clean, cand);
          if (s < bestScore) { bestScore = s; best = cand; }
        });
        const conf = Math.round(clamp((1 - bestScore * 0.55) * 98, 54, 99));
        return { word: best, conf };
      }

      let typed = '';
      function applyDecode(inputText, activeButton = null) {
        vizTl.pause();
        const raw = inputText || 'helko';
        const { word, conf } = decodeSample(raw);
        if (rawOut) rawOut.textContent = raw;
        if (decodedOut) decodedOut.textContent = `${word} · ${conf}%`;
        typoButtons.forEach((b) => b.classList.toggle('is-active', b === activeButton));

        const pickIdx = clamp(Math.floor(((raw.charCodeAt(raw.length - 1) || 104) % 5)), 0, 4);
        const [cx, cy] = centers[pickIdx];
        keysAll.forEach((el, idx) => {
          const lit = idx === pickIdx || idx === (pickIdx + 1) % 5;
          el.classList.toggle('is-lit', lit);
          if (lit) gsap.fromTo(facesAll[idx], { y: 0 }, { y: 5, duration: .09, yoyo: true, repeat: 1, ease: 'power2.inOut', overwrite: 'auto' });
        });
        gsap.to(blob, { attr: { cx, cy, r: 58 }, duration: .25, ease: 'power2.out', overwrite: 'auto' });
        gsap.to(beams, { opacity: .94, duration: .2 });
      }

      typoButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          typed = btn.dataset.typo || '';
          window.PortfolioSound?.thock?.();
          applyDecode(typed, btn);
        });
      });

      document.addEventListener('keydown', (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const t = e.target?.tagName;
        if (t === 'INPUT' || t === 'TEXTAREA') return;
        if (e.key === 'Backspace') {
          typed = typed.slice(0, -1);
          window.PortfolioSound?.thock?.();
          applyDecode(typed || 'helko');
        } else if (/^[a-zA-Z]$/.test(e.key)) {
          typed = (typed + e.key.toLowerCase()).slice(-12);
          window.PortfolioSound?.thock?.();
          applyDecode(typed);
        } else if (e.key === ' ' && typed) {
          e.preventDefault();
          const { word } = decodeSample(typed);
          typed = '';
          window.PortfolioSound?.ping?.();
          if (rawOut) rawOut.textContent = word;
          if (decodedOut) decodedOut.textContent = `${word} · locked`;
          gsap.fromTo(facesAll[5], { y: 0 }, { y: 6, duration: .1, yoyo: true, repeat: 1 });
        }
      });

      if (svgEl) {
        svgEl.style.cursor = 'crosshair';
        svgEl.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse') return;
          vizTl.pause();
          const r = svgEl.getBoundingClientRect();
          if (!r.width || !r.height) return;
          const sx = clamp(((e.clientX - r.left) / r.width) * 880, 40, 840);
          const sy = clamp(((e.clientY - r.top) / r.height) * 390, 40, 350);
          gsap.to(blob, { attr: { cx: sx, cy: sy, r: 58 }, duration: .18, ease: 'power2.out', overwrite: 'auto' });
          let closestIdx = -1;
          let closestDist = Infinity;
          keysAll.forEach((el, idx) => {
            const [kx, ky] = centers[idx] || [525, 196];
            const d = Math.hypot(sx - kx, sy - ky);
            if (d < closestDist) { closestDist = d; closestIdx = idx; }
            const near = d < 98;
            el.classList.toggle('is-lit', near);
            gsap.set(facesAll[idx], { y: near ? 4 : 0 });
          });
          if (!typed && rawOut && decodedOut) {
            rawOut.textContent = closestIdx === 2 && closestDist < 95 ? 'helko' : 'hello';
            decodedOut.textContent = 'hello · 92%';
          }
          gsap.to(beams, { opacity: .92, duration: .2 });
        });
      }
      keysAll.forEach((kEl, i) => {
        kEl.style.cursor = 'pointer';
        const face = facesAll[i];
        const letters = ['h', 'e', 'k', 'l', 'o'];
        const focusKey = () => {
          vizTl.pause();
          window.PortfolioSound?.thock?.();
          if (i < letters.length) {
            typed = (typed + letters[i]).slice(-10);
            applyDecode(typed);
            return;
          }
          keysAll.forEach((el) => el.classList.toggle('is-lit', el === kEl));
          gsap.fromTo(face, { y: 0 }, { y: 5, duration: .1, yoyo: true, repeat: 1, ease: 'power2.inOut', overwrite: 'auto' });
          gsap.to(blob, { attr: { cx: centers[i][0], cy: centers[i][1], r: 56 }, duration: .32, ease: 'power2.out' });
          gsap.to(beams, { opacity: .9, duration: .25 });
        };
        kEl.addEventListener('click', focusKey);
      });
      stage.addEventListener('pointerleave', () => {
        gsap.to(facesAll, { y: 0, duration: .24, ease: 'power2.out', clearProps: 'y' });
        if (!typed) {
          if (rawOut) rawOut.textContent = 'helko';
          if (decodedOut) decodedOut.textContent = 'hello · 92%';
          vizTl.resume();
        }
      });
    }

    if (kind === 'admissions') {
      const pktA = $('#race-pkt-a');
      const pktB = $('#race-pkt-b');
      const lockBadge = $('#mysql-lock-badge');
      const seats = $('[data-race-seats]');
      const fireBtn = $('[data-race-fire]');
      const outA = $('[data-race-a]');
      const outB = $('[data-race-b]');
      let aWins = true;

      vizTl = gsap.timeline({ repeat: -1, repeatDelay: 1.5, paused: true });
      vizTl
        .call(() => { if (seats) seats.textContent = '1 seat'; }, [], 0)
        .fromTo([pktA, pktB], { x: 0, opacity: 1 }, { x: 140, duration: .46, ease: 'power2.out' }, 0)
        .to(lockBadge, { scale: 1.05, duration: .2, yoyo: true, repeat: 1, transformOrigin: 'center' }, .46)
        .to(pktA, { x: 455, duration: .55, ease: 'power3.out' }, .7)
        .call(() => { if (seats) seats.textContent = '0 seats'; }, [], 1.2)
        .to(pktB, { x: 74, opacity: .55, duration: .42, ease: 'power2.inOut' }, .75);

      function triggerManualRace() {
        vizTl.pause();
        const winnerPkt = aWins ? pktA : pktB;
        const loserPkt = aWins ? pktB : pktA;
        if (seats) seats.textContent = '1 seat';
        window.PortfolioSound?.tick?.();

        const race = gsap.timeline({
          onComplete: () => { aWins = !aWins; },
        });
        race
          .fromTo([pktA, pktB], { x: 0, opacity: 1 }, { x: 148, duration: .34, stagger: aWins ? .04 : -.04, ease: 'power2.out' }, 0)
          .to(lockBadge, { scale: 1.08, duration: .14, yoyo: true, repeat: 1, transformOrigin: 'center' }, .34)
          .call(() => {
            window.PortfolioSound?.stamp?.();
            if (seats) seats.textContent = '0 seats';
            if (outA) outA.innerHTML = aWins ? 'Req A · <strong>COMMIT 201</strong>' : 'Req A · <span class="cs-caption-rollback">409 CONFLICT</span>';
            if (outB) outB.innerHTML = aWins ? 'Req B · <span class="cs-caption-rollback">409 CONFLICT</span>' : 'Req B · <strong>COMMIT 201</strong>';
          }, [], .48)
          .to(winnerPkt, { x: 455, duration: .42, ease: 'power3.out' }, .48)
          .to(loserPkt, { x: 54, opacity: .45, duration: .36, ease: 'power2.inOut' }, .50);
      }

      fireBtn?.addEventListener('click', triggerManualRace);

      const triggerEl = $('.cs-stage-svg', stage);
      if (triggerEl) {
        triggerEl.style.cursor = 'ew-resize';
        triggerEl.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse') return;
          const r = triggerEl.getBoundingClientRect();
          if (!r.width) return;
          const p = clamp((e.clientX - r.left) / r.width, 0, .99);
          vizTl.pause().progress(p);
        });
        triggerEl.addEventListener('pointerleave', () => vizTl.play());
        triggerEl.addEventListener('click', triggerManualRace);
      }
    }

    if (vizTl) {
      const vis = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) vizTl.play();
        else vizTl.pause();
      }, { threshold: 0.15 });
      vis.observe(stage);
    }
  }
})();
