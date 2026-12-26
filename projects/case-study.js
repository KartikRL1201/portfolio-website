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

  const arrival = window.PortfolioTransition?.revealArrival?.();

  // Route curtain transitions back to Home or to Next Case Study
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-transition]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.shiftKey || e.metaKey || e.altKey) return;
    if (!/^https?:$/.test(location.protocol) && location.protocol !== 'file:') return;
    if (!window.PortfolioTransition?.navigateTo) return;
    e.preventDefault();
    const kind = link.dataset.transition;
    const returnSlug = link.dataset.returnSlug || document.body.dataset.case || null;
    let origin = null;
    if (kind === 'origin') {
      try { origin = JSON.parse(sessionStorage.getItem('kl-entry-origin') || 'null'); } catch {}
    }
    window.PortfolioTransition?.navigateTo(link.href, {
      source: kind === 'case' ? $('.cs-next-thumb', link) : kind === 'home' ? $('.cs-stage-visual') : null,
      art: kind === 'home' ? document.body.dataset.art : null,
      themeKey: (kind === 'home' || kind === 'origin') ? 'home' : kind === 'portfolio' ? 'portfolio' : (link.dataset.targetCase || 'home'),
      theme: kind === 'case' ? {
        num: link.dataset.num,
        title: link.querySelector('.cs-next-title span').textContent,
        sub: link.dataset.themeSub,
        bg: link.dataset.themeBg,
        accent: link.dataset.themeAccent,
      } : null,
      from: document.body.dataset.case || 'case',
      returnSlug: kind === 'origin' ? (origin?.slug || returnSlug) : (kind === 'home' ? returnSlug : null),
      returnScrollY: kind === 'origin' && typeof origin?.scrollY === 'number' ? origin.scrollY : null,
    });
  });

  const terrain = document.body.dataset.case === 'terrasentinel' ? window.createTerrain?.() : null;
  terrain?.enable(motionEnabled);

  const animate = motionEnabled && window.gsap && window.ScrollTrigger;
  if (animate) animatePage();

  function animatePage() {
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
    if (arrival?.art) {
      terrain?.enter();
    } else if (stageVisual) {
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
  }

  // Self-playing GPU visualizations per project (paused cleanly offscreen)
  const kind = document.body.dataset.case;
  const stage = $('.cs-stage');
  if (stage) {
    let vizTl = null;
    let manual = false;

    if (kind === 'terrasentinel') {
      const fills = $$('.cs-shap-fill');
      const terrainPlate = $('.terrain-plate');
      const rainInput = $('.cs-rain-range');
      const rainVal = $('[data-rain-val]');
      const rainRisk = $('[data-rain-risk]');

      if (fills.length) {
        if (animate) gsap.from(fills, {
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
          applyRain(Number(rainInput.value));
          rainInput.addEventListener('input', () => {
            const mm = Number(rainInput.value) || 145;
            applyRain(mm);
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
      if (animate) {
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
      }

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

      const input = $('[data-demo-word]');
      let typed = '';
      function applyDecode(inputText, activeButton = null) {
        vizTl?.pause();
        manual = Boolean(inputText);
        const raw = inputText || 'helko';
        if (input && input.value !== typed) input.value = typed;
        const { word, conf } = decodeSample(raw);
        if (rawOut) rawOut.textContent = raw;
        if (decodedOut) decodedOut.textContent = `${word} · ${conf}%`;
        typoButtons.forEach(button => {
          const selected = button === activeButton;
          button.classList.toggle('is-active', selected);
          button.setAttribute('aria-pressed', String(selected));
        });

        if (!animate) return;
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
        btn.setAttribute('aria-pressed', String(btn.classList.contains('is-active')));
        btn.addEventListener('click', () => {
          typed = btn.dataset.typo || '';
          applyDecode(typed, btn);
        });
      });

      input?.addEventListener('input', () => {
        typed = input.value.toLowerCase().replace(/[^a-z]/g, '');
        applyDecode(typed);
      });

      if (animate && svgEl) {
        svgEl.style.cursor = 'crosshair';
        svgEl.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse') return;
          vizTl?.pause();
          const matrix = svgEl.getScreenCTM();
          if (!matrix) return;
          const hit = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());
          const sx = clamp(hit.x, 40, 840);
          const sy = clamp(hit.y, 40, 350);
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
          vizTl?.pause();
          if (i < letters.length) {
            typed = (typed + letters[i]).slice(-10);
            applyDecode(typed);
            return;
          }
          if (!animate) return;
          keysAll.forEach((el) => el.classList.toggle('is-lit', el === kEl));
          gsap.fromTo(face, { y: 0 }, { y: 5, duration: .1, yoyo: true, repeat: 1, ease: 'power2.inOut', overwrite: 'auto' });
          gsap.to(blob, { attr: { cx: centers[i][0], cy: centers[i][1], r: 56 }, duration: .32, ease: 'power2.out' });
          gsap.to(beams, { opacity: .9, duration: .25 });
        };
        kEl.addEventListener('click', focusKey);
      });
      if (animate) stage.addEventListener('pointerleave', () => {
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

      // Packet positions are absolute SVG coordinates. Both inputs converge
      // at the lock. Only the successful transaction exits toward the seat.
      function runPackets(firstWins, repeat) {
        const winner = firstWins ? pktA : pktB;
        const loser = firstWins ? pktB : pktA;
        const tl = gsap.timeline({ paused: true, repeat, repeatDelay: 1.5 });
        tl.call(() => { seats.textContent = '1 seat'; }, [], 0)
          .fromTo(pktA, { x: 206, y: 101, opacity: 1 }, { x: 292, y: 159, duration: .44 }, firstWins ? 0 : .06)
          .fromTo(pktB, { x: 206, y: 239, opacity: 1 }, { x: 292, y: 201, duration: .44 }, firstWins ? .06 : 0)
          .fromTo(lockBadge, { scale: 1 }, { scale: 1.05, duration: .18, yoyo: true, repeat: 1, transformOrigin: 'center' }, .48)
          .to(winner, { opacity: 0, duration: .12 }, .52)
          .to(loser, { x: 206, y: firstWins ? 239 : 101, opacity: .4, duration: .44 }, .66)
          .set(winner, { x: 532, y: 180 }, .72)
          .to(winner, { x: 595, opacity: 1, duration: .38, ease: 'power2.out' }, .72)
          .call(() => {
            seats.textContent = '0 seats';
            if (manual) showResult(firstWins);
          }, [], 1.1);
        return tl;
      }

      if (animate) vizTl = runPackets(true, -1);

      function showResult(firstWins) {
        seats.textContent = '0 seats';
        const commit = '<strong>COMMIT 201</strong>';
        const conflict = '<span class="cs-caption-rollback">409 CONFLICT</span>';
        outA.innerHTML = 'Req A · ' + (firstWins ? commit : conflict);
        outB.innerHTML = 'Req B · ' + (firstWins ? conflict : commit);
      }

      let race;
      function triggerManualRace() {
        if (race?.isActive()) return;
        manual = true;
        vizTl?.pause();
        if (animate) {
          outA.textContent = 'Req A · Pending';
          outB.textContent = 'Req B · Pending';
          race = runPackets(aWins, 0).play();
        } else {
          showResult(aWins);
        }
        aWins = !aWins;
      }

      fireBtn?.addEventListener('click', triggerManualRace);

      const triggerEl = $('.cs-stage-svg', stage);
      if (animate && triggerEl) {
        triggerEl.style.cursor = 'ew-resize';
        triggerEl.addEventListener('pointermove', (e) => {
          if (manual || e.pointerType !== 'mouse') return;
          const r = triggerEl.getBoundingClientRect();
          if (!r.width) return;
          const p = clamp((e.clientX - r.left) / r.width, 0, .99);
          vizTl.pause().progress(p);
        });
        triggerEl.addEventListener('pointerleave', () => { if (!manual) vizTl.play(); });
        triggerEl.addEventListener('click', triggerManualRace);
      }
    }

    if (vizTl) {
      const vis = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !manual) vizTl.play();
        else vizTl?.pause();
      }, { threshold: 0.15 });
      vis.observe(stage);
    }
  }
})();
