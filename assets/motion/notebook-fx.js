// Kinetic effects & interactive engineering specimens for Chapter 02 (#notebook).
// Combines Pioneer-style cursor glyph particle scatter + orbital telemetry, Lusion
// Cobalt conduit tracking, and print-effects SVG `writeOn` + diagonal paper `pullCorner`
// peel transitions. Bound strictly to viewport visibility with full reduced-motion parity.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (lo, hi, v) => Math.max(lo, Math.min(hi, v));

  let motionOn = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let activePeel = null;
  let countReverts = [];
  let particleDisposer = null;
  let introPlayed = false;
  let currentSheetIdx = 0;
  let practicePlayed = false;

  // --- Print-Effects Recipe: `writeOn` brushed SVG mask reveal ---
  let maskSeq = 0;
  function writeOnElement(target, duration = 0.65) {
    if (!target || !motionOn || !window.gsap) return null;
    const style = getComputedStyle(target);
    const lh = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2 || 24;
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
      return `<path d="M-0.02 ${(y + band * 0.04).toFixed(4)}Q0.42 ${(y - band * 0.05).toFixed(4)} 1.03 ${(y + band * 0.02).toFixed(4)}" pathLength="1" stroke-dasharray="1 ${Number(park) + 1}" stroke-dashoffset="${park}" fill="none" stroke="white" stroke-linecap="round" stroke-width="${(band * 1.18).toFixed(4)}"/>`;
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
      tl.to(p, { attr: { 'stroke-dashoffset': 0 }, duration: duration / lines + 0.14, ease: 'power1.inOut' }, i * (duration / lines) * 0.72);
    });
    return {
      revert() {
        tl.kill();
        cleanup();
      },
    };
  }

  // --- Print-Effects Recipe: `pullCorner` diagonal corner curl peel + 3D tilt ---
  function clipBelow(points, c) {
    const out = [];
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      const inA = a[0] + a[1] <= c;
      const inB = b[0] + b[1] <= c;
      if (inA) out.push(a);
      if (inA !== inB) {
        const t = (c - a[0] - a[1]) / (b[0] + b[1] - a[0] - a[1] || 1e-6);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    });
    return out;
  }

  function peelTransition(outgoing, incoming) {
    if (activePeel) {
      activePeel.revert();
      activePeel = null;
    }
    if (!incoming) return;
    if (!motionOn || !window.gsap || !outgoing || outgoing === incoming) {
      gsap.set?.([outgoing, incoming].filter(Boolean), { clearProps: 'transform,clipPath,opacity,zIndex,visibility' });
      return;
    }

    const deck = incoming.parentElement;
    if (!deck) return;
    const dir = Number(incoming.dataset.sheet || 0) >= Number(outgoing.dataset.sheet || 0) ? 1 : -1;

    // Keep outgoing temporarily visible on top while peeling diagonally off to unveil incoming
    const flap = document.createElement('i');
    flap.setAttribute('aria-hidden', 'true');
    Object.assign(flap.style, {
      position: 'absolute',
      left: '-100%',
      top: '-100%',
      width: '300%',
      height: '300%',
      pointerEvents: 'none',
      background: 'linear-gradient(315deg, #f3efe6 44%, #cbd3e3 82%)',
      boxShadow: '0 8px 24px rgba(17,21,32,.18)',
      clipPath: 'polygon(0 0)',
    });
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    Object.assign(host.style, {
      position: 'absolute',
      left: `${outgoing.offsetLeft}px`,
      top: `${outgoing.offsetTop}px`,
      width: `${outgoing.offsetWidth}px`,
      height: `${outgoing.offsetHeight}px`,
      pointerEvents: 'none',
      zIndex: '6',
    });
    host.append(flap);
    deck.append(host);

    const w = outgoing.offsetWidth || 640;
    const h = outgoing.offsetHeight || 420;
    const rect = [[0, 0], [w, 0], [w, h], [0, h]];
    const poly = (pts, ox = 0, oy = 0) =>
      pts.length ? `polygon(${pts.map(([x, y]) => `${(x + ox).toFixed(1)}px ${(y + oy).toFixed(1)}px`).join(',')})` : 'polygon(0 0)';

    gsap.set(outgoing, { visibility: 'visible', opacity: 1, zIndex: 4 });
    gsap.set(incoming, { visibility: 'visible', opacity: 1, zIndex: 2 });

    const setPeel = (prog) => {
      const p = clamp(0, 1, prog);
      const c = w + h - p * (w + h);
      const kept = clipBelow(rect, c);
      const lifted = clipBelow(rect.map(([x, y]) => [-x, -y]), -c).map(([x, y]) => [-x, -y]);
      const folded = lifted.map(([x, y]) => [c - y, c - x]);
      outgoing.style.clipPath = p <= 0 ? '' : p >= 0.995 ? 'polygon(0 0)' : poly(kept);
      flap.style.clipPath = p <= 0.005 || p >= 0.995 ? 'polygon(0 0)' : poly(folded, w, h);
    };

    const state = { p: 0 };
    setPeel(0);
    let reverted = false;

    const cleanup = () => {
      if (reverted) return;
      reverted = true;
      host.remove();
      outgoing.style.removeProperty('clip-path');
      outgoing.style.removeProperty('z-index');
      outgoing.style.removeProperty('visibility');
      outgoing.style.removeProperty('opacity');
      gsap.set(incoming, { clearProps: 'transform,rotationY,scale,zIndex' });
      activePeel = null;
    };

    const tl = gsap.timeline({ onComplete: cleanup });
    tl.to(state, { p: 1, duration: 0.48, ease: 'power2.inOut', onUpdate: () => setPeel(state.p) }, 0)
      .fromTo(
        incoming,
        { rotationY: dir * -7, scale: 0.982, transformPerspective: 1100 },
        { rotationY: 0, scale: 1, duration: 0.52, ease: 'power3.out' },
        0.04
      );

    activePeel = {
      revert() {
        tl.kill();
        cleanup();
      },
    };
  }

  // --- Counters Recipe: Tabular Count-Up without layout jump or screen-reader churn ---
  function runCountUp(el) {
    if (!el || !motionOn || !window.gsap) return;
    const raw = (el.dataset.countFinal || el.textContent || '').trim();
    el.dataset.countFinal = raw;
    const m = raw.match(/^([\d.]+)$/);
    if (!m) return;
    const target = Number(raw);
    const decimals = (raw.split('.')[1] || '').length;
    const w = el.getBoundingClientRect().width;
    if (w > 0) el.style.minWidth = `${Math.ceil(w)}px`;
    el.style.display = 'inline-block';

    const state = { v: 0 };
    const tw = gsap.to(state, {
      v: target,
      duration: 0.9,
      ease: 'power3.out',
      onUpdate: () => {
        el.textContent = state.v.toFixed(decimals);
      },
      onComplete: () => {
        el.textContent = raw;
        el.style.removeProperty('min-width');
      },
    });
    countReverts.push(() => {
      tw.kill();
      el.textContent = raw;
      el.style.removeProperty('min-width');
    });
  }

  // --- Pioneer Headline Cursor Particle Scatter ---
  function setupHeadlineParticles() {
    particleDisposer?.();
    particleDisposer = null;
    const stage = $('.notebook-headline-stage');
    const heading = $('#notebook-title', stage || document);
    const canvas = $('.notebook-title-particles', stage || document);
    const fineMouse = matchMedia('(hover: hover) and (pointer: fine)');
    if (!stage || !heading || !canvas || !motionOn || !fineMouse.matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const padX = 16;
    const padY = 12;
    let pts = [];
    let w = 0;
    let h = 0;
    let raf = 0;
    let inView = false;
    let activeHeat = 0;
    const ptr = { x: -999, y: -999, inside: false };

    function sampleGlyphs() {
      const rect = heading.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = Math.ceil(rect.width + padX * 2);
      h = Math.ceil(rect.height + padY * 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);

      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const og = off.getContext('2d');
      const cs = getComputedStyle(heading);
      og.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      og.fillStyle = '#17191e';
      og.textBaseline = 'top';
      og.fillText(heading.textContent.trim(), padX, padY + 2);

      const data = og.getImageData(0, 0, w, h).data;
      const step = 3;
      const colors = ['#17191e', '#17191e', '#17191e', '#244fe4', '#eab308'];
      pts = [];
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const a = data[(y * w + x) * 4 + 3];
          if (a > 110) {
            const pick = ((x * 7 + y * 13) % 19 === 0) ? '#244fe4' : ((x + y) % 31 === 0) ? '#d97706' : colors[0];
            pts.push({ ox: x, oy: y, x, y, vx: 0, vy: 0, c: pick, s: a > 210 ? 2.1 : 1.6 });
          }
        }
      }
    }

    function stepFrame() {
      raf = 0;
      if (!inView || !motionOn || !pts.length || document.hidden) return;
      const dpr = canvas.width / Math.max(1, w);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      let moving = ptr.inside;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (ptr.inside) {
          const dx = p.x - ptr.x;
          const dy = p.y - ptr.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 3025 && distSq > 1) {
            const dist = Math.sqrt(distSq);
            const force = ((55 - dist) / 55) * 4.4;
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }
        p.vx += (p.ox - p.x) * 0.14;
        p.vy += (p.oy - p.y) * 0.14;
        p.vx *= 0.78;
        p.vy *= 0.78;
        p.x += p.vx;
        p.y += p.vy;
        if (Math.abs(p.vx) > 0.08 || Math.abs(p.vy) > 0.08 || Math.abs(p.ox - p.x) > 0.25) {
          moving = true;
        }
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x - p.s * 0.5, p.y - p.s * 0.5, p.s, p.s);
      }

      if (moving) {
        activeHeat = 1;
        canvas.style.opacity = '1';
        heading.style.opacity = '0.08';
        raf = requestAnimationFrame(stepFrame);
      } else {
        activeHeat = 0;
        canvas.style.opacity = '0';
        heading.style.opacity = '1';
      }
    }

    const kick = () => {
      if (!raf && inView && motionOn) {
        if (!pts.length) sampleGlyphs();
        if (pts.length) raf = requestAnimationFrame(stepFrame);
      }
    };

    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = stage.getBoundingClientRect();
      ptr.x = e.clientX - r.left + padX;
      ptr.y = e.clientY - r.top + padY;
      ptr.inside = true;
      kick();
    };
    const onLeave = () => {
      ptr.inside = false;
      if (activeHeat) kick();
    };

    const io = new IntersectionObserver(([entry]) => {
      inView = Boolean(entry?.isIntersecting);
      if (inView) {
        document.fonts?.ready?.then(sampleGlyphs);
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        canvas.style.opacity = '0';
        heading.style.opacity = '1';
      }
    }, { rootMargin: '80px' });
    io.observe(stage);

    const ro = new ResizeObserver(() => {
      if (inView) sampleGlyphs();
    });
    ro.observe(heading);

    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerleave', onLeave);

    particleDisposer = () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
      canvas.style.opacity = '0';
      heading.style.opacity = '1';
    };
  }

  // --- Interactive Engineering Labs (Study Trajectory, Build Pipeline, Practice Graph) ---
  function wireInteractiveLabs(signal) {
    const band = $('.notebook-band');
    if (!band) return;

    // 1. Study Trajectory Waypoints + Coursework Linker
    const wpBtns = $$('.nb-ms', band);
    const wpDots = $$('.traj-nodes circle', band);
    const wpReadout = $('[data-study-readout]', band);
    wpBtns.forEach((btn) => {
      const activate = () => {
        const idx = btn.dataset.wp;
        wpBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.wp === idx));
        wpDots.forEach((c) => c.classList.toggle('is-active', c.dataset.wp === idx));
        if (wpReadout && btn.dataset.detail) wpReadout.textContent = btn.dataset.detail;
      };
      btn.addEventListener('click', activate, { signal });
      btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') activate(); }, { signal });
    });

    const cwBtns = $$('.nb-cw-btn', band);
    const cwOut = $('[data-cw-output]', band);
    cwBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        cwBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        if (cwOut && btn.dataset.cw) cwOut.textContent = btn.dataset.cw;
        window.PortfolioSound?.tick?.();
      }, { signal });
    });

    // 2. Build Interactive Pipeline Packet Tracer
    const pipeNodes = $$('.build-diagram .diag-node', band);
    const pipeDots = $$('.pipe-nodes circle', band);
    const tracePath = $('.pipe-active', band);
    const tracePacket = $('.pipe-packet', band);
    const traceStatus = $('[data-trace-status]', band);
    const traceCmd = $('[data-trace-cmd]', band);
    const traceBtn = $('[data-trace-run]', band);
    const stageNames = [
      '01 // Data & ML Inference',
      '02 // FastAPI & REST Validation',
      '03 // Relational & NoSQL Storage',
      '04 // Cloud & Container Runtime',
    ];
    let packetTween = null;

    function focusPipelineStage(idx, animatePacket = true) {
      const targetIdx = clamp(0, 3, Number(idx) || 0);
      pipeNodes.forEach((n, i) => n.classList.toggle('is-active', i === targetIdx));
      pipeDots.forEach((c, i) => c.classList.toggle('is-active', i === targetIdx));
      if (traceStatus) traceStatus.textContent = stageNames[targetIdx] || stageNames[0];
      if (traceCmd && pipeNodes[targetIdx]?.dataset.cmd) {
        traceCmd.textContent = pipeNodes[targetIdx].dataset.cmd;
      }

      if (tracePath && tracePacket) {
        const len = tracePath.getTotalLength?.() || 500;
        const stops = [0, 0.34, 0.67, 1];
        const targetLen = len * stops[targetIdx];
        if (!animatePacket || !motionOn || !window.gsap) {
          const pt = tracePath.getPointAtLength?.(targetLen);
          if (pt) {
            tracePacket.setAttribute('cx', pt.x.toFixed(1));
            tracePacket.setAttribute('cy', pt.y.toFixed(1));
          }
        } else {
          packetTween?.kill();
          const curLen = tracePacket._len ?? 0;
          const st = { d: curLen };
          packetTween = gsap.to(st, {
            d: targetLen,
            duration: 0.48,
            ease: 'power2.inOut',
            onUpdate() {
              tracePacket._len = st.d;
              const pt = tracePath.getPointAtLength?.(st.d);
              if (pt) {
                tracePacket.setAttribute('cx', pt.x.toFixed(1));
                tracePacket.setAttribute('cy', pt.y.toFixed(1));
              }
            },
          });
        }
      }
    }

    pipeNodes.forEach((btn, i) => {
      btn.addEventListener('click', () => {
        focusPipelineStage(i, true);
        window.PortfolioSound?.tick?.();
      }, { signal });
    });

    let autoTraceTimer = 0;
    traceBtn?.addEventListener('click', () => {
      clearInterval(autoTraceTimer);
      let step = 0;
      focusPipelineStage(0, true);
      window.PortfolioSound?.tick?.();
      if (!motionOn) {
        focusPipelineStage(3, false);
        return;
      }
      autoTraceTimer = setInterval(() => {
        step += 1;
        if (step > 3) {
          clearInterval(autoTraceTimer);
          return;
        }
        focusPipelineStage(step, true);
      }, 420);
    }, { signal });

    // 3. Practice Interactive BFS/DFS Graph Traversal Visualizer
    const algoBtns = $$('[data-algo]', band);
    const algoOrder = $('[data-algo-order]', band);
    const algoReadout = $('[data-algo-readout]', band);
    const gNodes = $$('.g-node', band);
    const gEdges = $$('.constellation-edges path', band);
    const GRAPH = {
      labels: ['Trees', 'Stacks', 'Graphs', 'BST', 'Window', 'DP', 'Tries'],
      adj: {
        0: [1, 2],
        1: [3, 4],
        2: [5, 6],
        3: [],
        4: [],
        5: [],
        6: [],
      },
    };
    let algoTimer = 0;

    function resetGraph() {
      clearTimeout(algoTimer);
      gNodes.forEach((n) => {
        n.classList.remove('is-visited', 'is-active');
      });
      gEdges.forEach((e) => e.classList.remove('is-lit'));
    }

    function runTraversal(mode) {
      resetGraph();
      algoBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.algo === mode));

      const order = [];
      const edgePath = [];
      const seen = new Set();

      if (mode === 'bfs') {
        const q = [[0, null]];
        seen.add(0);
        while (q.length) {
          const [u, parent] = q.shift();
          order.push(u);
          if (parent !== null) edgePath.push(`${Math.min(parent, u)}-${Math.max(parent, u)}`);
          for (const v of GRAPH.adj[u] || []) {
            if (!seen.has(v)) {
              seen.add(v);
              q.push([v, u]);
            }
          }
        }
      } else {
        function dfs(u, parent) {
          seen.add(u);
          order.push(u);
          if (parent !== null) edgePath.push(`${Math.min(parent, u)}-${Math.max(parent, u)}`);
          for (const v of GRAPH.adj[u] || []) {
            if (!seen.has(v)) dfs(v, u);
          }
        }
        dfs(0, null);
      }

      const traceText = `${mode.toUpperCase()} ${mode === 'bfs' ? 'queue' : 'stack'}: ${order.map((i) => GRAPH.labels[i]).join(' -> ')} · Time O(V + E)`;

      if (!motionOn) {
        gNodes.forEach((n) => n.classList.add('is-visited'));
        gEdges.forEach((e) => {
          if (edgePath.includes(e.dataset.edge)) e.classList.add('is-lit');
        });
        if (algoOrder) algoOrder.textContent = traceText;
        return;
      }

      let step = 0;
      const visitedNames = [];
      function advance() {
        if (step >= order.length) return;
        const u = order[step];
        visitedNames.push(GRAPH.labels[u]);
        gNodes.forEach((n) => {
          n.classList.remove('is-active');
          if (Number(n.dataset.node) === u) n.classList.add('is-visited', 'is-active');
        });
        if (step > 0 && edgePath[step - 1]) {
          const edgeEl = gEdges.find((e) => e.dataset.edge === edgePath[step - 1]);
          edgeEl?.classList.add('is-lit');
        }
        if (algoOrder) {
          algoOrder.textContent = `${mode.toUpperCase()} ${mode === 'bfs' ? 'queue' : 'stack'}: ${visitedNames.join(' -> ')} · Time O(V + E)`;
        }
        step += 1;
        if (step < order.length) algoTimer = setTimeout(advance, 240);
      }
      advance();
    }

    algoBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        runTraversal(btn.dataset.algo || 'bfs');
        window.PortfolioSound?.tick?.();
      }, { signal });
    });

    gNodes.forEach((nodeEl) => {
      nodeEl.addEventListener('click', () => {
        resetGraph();
        const u = Number(nodeEl.dataset.node);
        nodeEl.classList.add('is-visited', 'is-active');
        const neighbors = GRAPH.adj[u] || [];
        neighbors.forEach((v) => {
          gNodes.find((n) => Number(n.dataset.node) === v)?.classList.add('is-visited');
          const key = `${Math.min(u, v)}-${Math.max(u, v)}`;
          gEdges.find((e) => e.dataset.edge === key)?.classList.add('is-lit');
        });
        if (algoReadout && nodeEl.dataset.label) algoReadout.textContent = nodeEl.dataset.label;
        if (algoOrder) {
          const nextLabels = neighbors.length ? neighbors.map((v) => GRAPH.labels[v]).join(', ') : 'leaf terminal state';
          algoOrder.textContent = `Node ${GRAPH.labels[u]} -> [${nextLabels}] · LeetCode pattern`;
        }
        window.PortfolioSound?.tick?.();
      }, { signal });
    });

    signal?.addEventListener('abort', () => {
      clearInterval(autoTraceTimer);
      clearTimeout(algoTimer);
      packetTween?.kill();
    });

    return { focusPipelineStage, runTraversal };
  }

  let controller = null;
  let labs = null;
  let introDisposers = [];

  function mount(enabled) {
    unmount();
    motionOn = Boolean(enabled);
    controller = new AbortController();
    labs = wireInteractiveLabs(controller.signal);
    setupHeadlineParticles();

    const band = $('.notebook-band');
    if (band && motionOn && window.gsap) {
      const sweep = $('.conduit-sweep', band);
      if (sweep && sweep.getTotalLength) {
        const len = sweep.getTotalLength();
        gsap.set(sweep, { strokeDasharray: len, strokeDashoffset: len });
        introDisposers.push(() => gsap.set(sweep, { clearProps: 'strokeDasharray,strokeDashoffset' }));
      }
      const io = new IntersectionObserver(([entry]) => {
        if (!entry?.isIntersecting || introPlayed) return;
        introPlayed = true;
        const h2 = $('#notebook-title', band);
        const lead = $('.notebook-lead', band);
        const w1 = writeOnElement(h2, 0.58);
        const w2 = writeOnElement(lead, 0.72);
        if (w1) introDisposers.push(() => w1.revert());
        if (w2) introDisposers.push(() => w2.revert());
        if (sweep) {
          const t = gsap.to(sweep, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.out' });
          introDisposers.push(() => t.kill());
        }
        $$('.sheet[data-active="true"] [data-countup]', band).forEach(runCountUp);
        io.disconnect();
      }, { threshold: 0.16 });
      io.observe(band);
      introDisposers.push(() => io.disconnect());
    }
  }

  function unmount() {
    controller?.abort();
    controller = null;
    labs = null;
    activePeel?.revert();
    activePeel = null;
    countReverts.splice(0).forEach((fn) => fn());
    introDisposers.splice(0).forEach((fn) => fn());
    particleDisposer?.();
    particleDisposer = null;
  }

  window.PortfolioNotebookFX = {
    mount,
    unmount,
    peelTransition,
    onSelect(idx) {
      currentSheetIdx = clamp(0, 2, Number(idx) || 0);
      const band = $('.notebook-band');
      if (!band) return;

      const counter = $('[data-notebook-counter]', band);
      if (counter) counter.textContent = `0${currentSheetIdx + 1} / 03`;
      const spread = $('.notebook-spread', band);
      if (spread) spread.dataset.activeSheet = String(currentSheetIdx);

      // Move Lusion Cobalt conduit beacon along connecting curve
      const sweep = $('.conduit-sweep', band);
      const beacon = $('.conduit-beacon', band);
      if (sweep && beacon && sweep.getTotalLength) {
        const len = sweep.getTotalLength();
        const stops = [0.08, 0.52, 0.94];
        const pt = sweep.getPointAtLength(len * (stops[currentSheetIdx] ?? 0.08));
        if (motionOn && window.gsap) {
          gsap.to(beacon, { attr: { cx: pt.x.toFixed(1), cy: pt.y.toFixed(1) }, duration: 0.52, ease: 'power3.out' });
        } else {
          beacon.setAttribute('cx', pt.x.toFixed(1));
          beacon.setAttribute('cy', pt.y.toFixed(1));
        }
      }

      const activeSheet = $(`.sheet[data-sheet="${currentSheetIdx}"]`, band);
      if (activeSheet && motionOn) {
        $$('[data-countup]', activeSheet).forEach(runCountUp);
      }
      if (currentSheetIdx === 1) labs?.focusPipelineStage?.(0, true);
      if (currentSheetIdx === 2 && !practicePlayed) {
        practicePlayed = true;
        labs?.runTraversal?.('bfs');
      }
    },
    onTelemetry(info) {
      if (!info) return;
      const band = $('.notebook-band');
      if (!band) return;
      const readout = $('[data-reticle-angle]', band);
      if (readout) {
        const sign = info.angleDeg >= 0 ? '+' : '';
        readout.textContent = `AZM ${sign}${info.angleDeg} DEG`;
      }
      const outer = $('.reticle-outer', band);
      const inner = $('.reticle-inner', band);
      if (outer && motionOn) outer.style.transform = `rotate(${(info.angleDeg * 0.45).toFixed(1)}deg)`;
      if (inner && motionOn) inner.style.transform = `rotate(${(-info.angleDeg * 0.7).toFixed(1)}deg)`;
    },
  };
})();
