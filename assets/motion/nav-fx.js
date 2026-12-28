// The Index shows the five chapter positions around the active shape.
(() => {
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const TAU = Math.PI * 2;

  window.PortfolioNavFX = (() => {
    const panel = document.getElementById('site-index');
    if (!panel) return null;

    const canvas = panel.querySelector('.nav-fx-canvas');
    const ctx = canvas?.getContext?.('2d') || null;
    const blades = [...panel.querySelectorAll('.index-shutter-blade')];
    const bar = panel.querySelector('.index-bar');
    const seal = panel.querySelector('.index-orbit-seal');
    const dests = [...panel.querySelectorAll('.index-dest')];
    const foot = panel.querySelector('.index-foot');

    let motionOn = false;
    let isOpen = false;
    let activeDest = 'portrait';
    let tl = null;
    let sealTween = null;
    let raf = 0;
    let time = 0;
    let vw = 0;
    let vh = 0;
    let dpr = 1;

    // Fluid pointer, ribbon focal height, and 3D sculpture camera state
    const ptr = {
      nx: 0.68, ny: 0.48, tx: 0.68, ty: 0.48,
      bellyY: 0.45, targetBellyY: 0.45,
      chapter: 0, targetChapter: 0, spinBoost: 0,
    };

    const dust = Array.from({ length: 56 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      r: 0.9 + (i % 3) * 0.45,
      sp: 0.00045 + (i % 4) * 0.0002,
      gold: i % 6 === 0,
    }));

    // Reuse the same vertices while interpolating between chapters.
    const LOOPS = 6;
    const PTS = 32;
    const COLORS = ['#4f77ff', '#f8fafc', '#facc15', '#3b6bff', '#e2e8f0', '#facc15'];
    const WIDTHS = [2.2, 1.5, 2.2, 1.3, 1.1, 1.6];

    function genShape(name) {
      const loops = [];
      for (let l = 0; l < LOOPS; l++) {
        const arr = [];
        for (let i = 0; i < PTS; i++) {
          const a = (i / PTS) * TAU;
          let x = 0, y = 0, z = 0;

          if (name === 'portrait') {
            if (l === 0) {
              x = Math.cos(a) * 0.92; y = Math.sin(a) * 0.34; z = Math.sin(a) * 0.56;
            } else if (l === 1) {
              x = Math.cos(a) * 0.45; y = Math.sin(a) * 0.88; z = Math.cos(a) * 0.62;
            } else if (l === 2) {
              x = Math.cos(a) * 0.34; y = Math.sin(a) * 0.34; z = Math.sin(a * 2) * 0.06;
            } else if (l === 3) {
              x = Math.cos(a) * 0.82; y = -Math.sin(a) * 0.48; z = Math.cos(a) * 0.52;
            } else if (l === 4) {
              x = Math.cos(a) * 0.64; y = Math.sin(a) * 0.64; z = 0;
            } else {
              x = Math.cos(a) * 0.52; y = Math.sin(a) * 0.16; z = Math.sin(a) * 0.44;
            }
          } else if (name === 'notebook') {
            // Smooth stacked superellipse / squircle isometric architectural plates + central wave loop
            if (l < 4) {
              const cx = Math.cos(a), sx = Math.sin(a);
              const rx = Math.sign(cx) * Math.pow(Math.abs(cx), 0.45);
              const rz = Math.sign(sx) * Math.pow(Math.abs(sx), 0.45);
              const scale = l === 1 ? 0.62 : 0.66;
              x = rx * scale;
              z = rz * scale;
              y = (l - 1.5) * 0.34;
            } else {
              const rx = Math.cos(a) * 0.32;
              const rz = Math.sin(a) * 0.32;
              x = rx;
              z = rz;
              y = Math.sin(a * 2 + l) * 0.54;
            }
          } else if (name === 'work') {
            // Harmonic 3D closed Lissajous saddle ribbons
            const k = (l - 2.5) * 0.24;
            const r = 0.72 + (l % 2) * 0.16;
            x = Math.cos(a) * r;
            z = Math.sin(a) * 0.54 + k;
            y = Math.sin(a * 2 + l * 0.45) * 0.34 + Math.cos(a * 3) * 0.10;
          } else if (name === 'certificates') {
            // Smooth architectural 8-lobe radial rosette + inner golden orbital rings
            const rBase = l < 3 ? 0.68 - l * 0.14 : 0.34 + (l - 3) * 0.08;
            const petal = l < 3 ? Math.cos(a * 8) * 0.09 : Math.cos(a * 4) * 0.05;
            const rad = rBase + petal;
            x = Math.cos(a) * rad;
            y = Math.sin(a) * rad;
            z = Math.sin(a * 2 + l * 0.6) * (l < 3 ? 0.16 : 0.28);
          } else {
            // Contact: tilted harmonic radar beacon torus
            const ringR = 0.28 + (l % 3) * 0.24;
            const tilt = l < 3 ? 0.55 : -0.65;
            const gx = Math.cos(a) * ringR;
            const gy = Math.sin(a) * ringR;
            x = gx;
            y = gy * Math.cos(tilt);
            z = gy * Math.sin(tilt);
          }

          arr.push([x, y, z]);
        }
        loops.push(arr);
      }
      return loops;
    }

    const shapes = {
      portrait: genShape('portrait'),
      notebook: genShape('notebook'),
      work: genShape('work'),
      certificates: genShape('certificates'),
      contact: genShape('contact'),
    };
    const currVerts = shapes.portrait.map((loop) => loop.map((v) => [...v]));

    const origNums = new Map();
    const numTimers = new WeakMap();
    dests.forEach((d) => {
      const n = d.querySelector('.index-num');
      if (n) origNums.set(d, n.textContent.trim());
    });

    function scrambleNum(dest) {
      const el = dest.querySelector('.index-num');
      const target = origNums.get(dest);
      if (!el || !target) return;
      clearInterval(numTimers.get(dest));
      if (!motionOn) { el.textContent = target; return; }
      const glyphs = '0123456789XY';
      let step = 0;
      const id = setInterval(() => {
        step += 1;
        if (step >= 4) {
          clearInterval(id);
          el.textContent = target;
          return;
        }
        el.textContent = target[0] + glyphs[(Math.random() * glyphs.length) | 0];
      }, 26);
      numTimers.set(dest, id);
    }

    function animateDestHot(dest, hot) {
      const nameEl = dest.querySelector('.index-name');
      const trail = dest.querySelector('.index-trail');
      const gsap = window.gsap;
      if (!gsap || !nameEl) return;

      if (hot) {
        scrambleNum(dest);
        const r = dest.getBoundingClientRect();
        if (r.height > 0 && vh > 0) {
          ptr.targetBellyY = clamp((r.top + r.height * 0.5) / vh, 0.16, 0.84);
        }
      }
      if (!motionOn) return;
      gsap.to(nameEl, { x: hot ? 22 : 0, duration: 0.28, ease: 'power3.out', overwrite: 'auto' });
      if (trail) {
        gsap.to(trail, { scaleX: hot ? 1 : 0, opacity: hot ? 1 : 0, duration: 0.3, ease: 'power3.out', overwrite: 'auto' });
      }
    }

    function resizeCanvas() {
      if (!canvas || !ctx) return false;
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      if (nextW < 10 || nextH < 10) return false;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.round(nextW * dpr);
      const bh = Math.round(nextH * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      vw = nextW;
      vh = nextH;
      return true;
    }

    // An inclined orbit connects the section numbers. On a short or
    // narrow screen the orbit sits behind the links, without extra labels.
    function drawOrbit(x, y, radius, desktop) {
      const incline = -.34 + (ptr.ny-.5)*.23;
      const rx = radius, ry = radius*.63;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(incline);
      ctx.globalAlpha = desktop ? .7 : .24;
      ctx.strokeStyle = '#769afa';
      ctx.lineWidth = .9;
      ctx.beginPath();
      ctx.ellipse(0,0,rx,ry,0,0,TAU);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      dests.forEach((dest, i) => {
        const a = TAU * (.25+(i-ptr.chapter)/dests.length);
        const focus = dest.dataset.dest===activeDest;
        const z = (1+Math.sin(a))*.5;
        const dx = Math.cos(a)*rx, dy = Math.sin(a)*ry;
        ctx.save();
        ctx.translate(dx,dy);
        ctx.rotate(-incline);
        ctx.globalAlpha = (focus ? 1 : .46+.34*z)*(desktop ? 1 : .48);
        ctx.fillStyle = focus ? '#facc15' : '#c2d6ff';
        ctx.beginPath();
        ctx.arc(0,0,focus ? 5 : 2+z,0,TAU);
        ctx.fill();
        if (focus) {
          ctx.strokeStyle = ctx.fillStyle;
          ctx.beginPath();
          ctx.arc(0,0,10,0,TAU);
          ctx.stroke();
        }
        if (desktop) ctx.fillText(origNums.get(dest),0,dy<0 ? -21 : 23);
        ctx.restore();
      });
      ctx.restore();
    }

    let lastStamp = 0;
    function drawFrame(dt = 0.016) {
      if (!ctx || !resizeCanvas()) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      const flowLerp = 1 - Math.exp(-dt * 7.5);
      const morphRate = motionOn ? (1 - Math.exp(-dt * 12)) : 1;
      ptr.nx += (ptr.tx - ptr.nx) * flowLerp;
      ptr.ny += (ptr.ty - ptr.ny) * flowLerp;
      ptr.bellyY += (ptr.targetBellyY - ptr.bellyY) * flowLerp;
      ptr.spinBoost *= Math.exp(-dt * 5.2);
      const gap = ptr.targetChapter-ptr.chapter;
      ptr.chapter += (gap-Math.round(gap/dests.length)*dests.length)*morphRate;

      const by = vh * ptr.bellyY;
      const py = vh * ptr.ny;
      const px = vw * ptr.nx;
      const targetShape = shapes[activeDest] || shapes.portrait;

      // A light curve runs through the focused row.
      const drawWave = (amp, freq, phase, lw, stroke, alpha) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = stroke;
        ctx.beginPath();
        const steps = 28;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const x = -vw * 0.04 + u * vw * 1.08;
          const pull = Math.exp(-Math.pow((u - ptr.nx) * 2.2, 2));
          const focusBend = (by - vh * 0.5) * Math.sin(u * Math.PI);
          const wave = Math.sin(u * Math.PI * freq + time * 1.4 + phase) * amp
            + Math.cos(u * Math.PI * (freq * 0.55) - time * 0.9) * (amp * 0.42);
          const y = vh * 0.5 + focusBend * 0.72 + wave + (py - vh * 0.5) * 0.2 * pull;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      };

      const desktop = vw >= 900;
      drawWave(desktop ? 60 : 38, 2.2, 0, desktop ? 30 : 22, '#244fe4', 0.09);
      drawWave(desktop ? 48 : 30, 2.2, 0.3, desktop ? 3 : 2, '#3b6bff', 0.36);
      drawWave(desktop ? 36 : 22, 2.7, 1.3, 1, '#739eff', 0.38);

      // 2. Ambient Stardust Particles
      dust.forEach((d) => {
        if (motionOn) {
          d.y -= d.sp;
          if (d.y < -0.02) d.y = 1.02;
        }
        const dx = d.x * vw;
        const dy = d.y * vh;
        const dist = Math.hypot(dx - px, dy - py);
        const push = dist > 1 && dist < 120 ? (1 - dist / 120) * 16 : 0;
        const sx = dx + (push ? ((dx - px) / dist) * push : 0);
        const sy = dy + (push ? ((dy - py) / dist) * push : 0);
        ctx.fillStyle = d.gold ? 'rgba(250, 204, 21, 0.72)' : 'rgba(248, 250, 252, 0.28)';
        ctx.beginPath();
        ctx.arc(sx, sy, d.r, 0, TAU);
        ctx.fill();
      });

      const scx = vw * (desktop ? .735 : .82);
      const scy = vh * .5;
      const radius = Math.min(vw * (desktop ? .194 : .44), vh * .38, 360);
      drawOrbit(scx, scy, radius, desktop);
      if (!desktop) return;
      const scale = radius * .68;
      const yaw = (motionOn ? time * 0.34 : 0.32) + ptr.spinBoost + (ptr.nx - 0.5) * 0.65;
      const pitch = 0.32 + (ptr.ny - 0.5) * 0.55 + Math.sin(time * 0.5) * (motionOn ? 0.1 : 0);
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

      for (let l = 0; l < LOOPS; l++) {
        const tgt = targetShape[l];
        const cur = currVerts[l];

        ctx.save();
        ctx.strokeStyle = COLORS[l];
        ctx.lineWidth = WIDTHS[l];
        ctx.globalAlpha = l === 2 ? 0.94 : l < 2 ? 0.8 : 0.48;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();

        for (let i = 0; i < PTS; i++) {
          cur[i][0] += (tgt[i][0] - cur[i][0]) * morphRate;
          cur[i][1] += (tgt[i][1] - cur[i][1]) * morphRate;
          cur[i][2] += (tgt[i][2] - cur[i][2]) * morphRate;

          let x = cur[i][0];
          let y = cur[i][1];
          let z = cur[i][2];

          if (motionOn && activeDest === 'work') {
            y += Math.sin(x * 3.5 + time * 2.2 + l * 0.7) * 0.05;
          } else if (motionOn && activeDest === 'contact') {
            const p = 1 + Math.sin(time * 2.4 - (l % 3) * 0.9) * 0.08;
            x *= p; y *= p; z *= p;
          }

          // Rotate Y -> X
          const x1 = x * cosY - z * sinY;
          const z1 = x * sinY + z * cosY;
          const y2 = y * cosP - z1 * sinP;
          const z2 = y * sinP + z1 * cosP;

          const persp = 2.6 / (2.6 - z2 * 0.75);
          const px3 = scx + x1 * scale * persp;
          const py3 = scy + y2 * scale * persp;

          if (i === 0) ctx.moveTo(px3, py3);
          else ctx.lineTo(px3, py3);
        }
        ctx.closePath();
        ctx.stroke();

        // Highlight node orb on key loops
        if (l === 2) {
          const idx = (Math.floor(time * 12) % PTS + PTS) % PTS;
          const vx = cur[idx][0], vy = cur[idx][1], vz = cur[idx][2];
          const x1 = vx * cosY - vz * sinY;
          const z1 = vx * sinY + vz * cosY;
          const y2 = vy * cosP - z1 * sinP;
          const z2 = vy * sinP + z1 * cosP;
          const persp = 2.6 / (2.6 - z2 * 0.75);
          ctx.fillStyle = '#facc15';
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(scx + x1 * scale * persp, scy + y2 * scale * persp, 4.2, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function tickCanvas(now) {
      raf = 0;
      if (!isOpen || !motionOn) return;
      const dt = lastStamp ? clamp((now - lastStamp) * 0.001, 0.004, 0.06) : 0.016;
      lastStamp = now;
      time += dt;
      drawFrame(dt);
      raf = requestAnimationFrame(tickCanvas);
    }

    panel.addEventListener('pointermove', (e) => {
      if (!isOpen || e.pointerType !== 'mouse') return;
      ptr.tx = clamp(e.clientX / (vw || window.innerWidth || 1), 0, 1);
      ptr.ty = clamp(e.clientY / (vh || window.innerHeight || 1), 0, 1);
    }, { passive: true });

    function setChapter(destName) {
      const next = shapes[destName] ? destName : 'portrait';
      if (activeDest !== next) {
        activeDest = next;
        ptr.spinBoost = motionOn ? 0.55 : 0;
      }
      panel.dataset.preview = next;
      ptr.targetChapter = dests.findIndex(d => d.dataset.dest === next);
      const match = dests[ptr.targetChapter];
      if (match && vh > 0) {
        const r = match.getBoundingClientRect();
        if (r.height > 0) ptr.targetBellyY = clamp((r.top + r.height * 0.5) / vh, 0.16, 0.84);
      }
      if (!motionOn && isOpen) drawFrame();
    }

    return {
      syncMotion(enabled) {
        motionOn = Boolean(enabled);
        if (motionOn) {
          if (isOpen && !raf) raf = requestAnimationFrame(tickCanvas);
          if (isOpen && seal && window.gsap && !sealTween) {
            sealTween = window.gsap.to(seal, { rotation: '+=360', duration: 18, repeat: -1, ease: 'none' });
          }
        } else {
          if (raf) cancelAnimationFrame(raf);
          raf = 0;
          sealTween?.kill();
          sealTween = null;
          dests.forEach((d) => {
            const nameEl = d.querySelector('.index-name');
            const trail = d.querySelector('.index-trail');
            if (nameEl && window.gsap) window.gsap.set(nameEl, { clearProps: 'x' });
            if (trail && window.gsap) window.gsap.set(trail, { clearProps: 'scaleX,opacity' });
          });
          if (isOpen) drawFrame();
        }
      },
      setHot(destEl, isHot) {
        if (!destEl) return;
        animateDestHot(destEl, isHot);
        if (isHot && destEl.dataset.dest) setChapter(destEl.dataset.dest);
      },
      setChapter,
      open(chapterName, onReady) {
        const gsap = window.gsap;
        tl?.kill();
        sealTween?.kill();
        sealTween = null;
        isOpen = true;
        lastStamp = 0;
        resizeCanvas();
        setChapter(chapterName);

        const currentIdx = ptr.chapter = ptr.targetChapter;
        ptr.bellyY = ptr.targetBellyY = 0.24 + currentIdx * 0.13;

        if (!gsap || !motionOn) {
          blades.forEach((b) => gsap?.set(b, { clearProps: 'all' }));
          if (bar) bar.style.opacity = '1';
          if (foot) foot.style.opacity = '1';
          drawFrame();
          onReady?.();
          return;
        }

        const chrome = [bar, foot].filter(Boolean);
        gsap.set(panel, { opacity: 1 });
        gsap.set(blades, { xPercent: 104 });
        gsap.set(canvas, { opacity: 0, scale: 1.46 });
        gsap.set(chrome, { opacity: 0, y: 12 });
        gsap.set(dests, { opacity: 0, y: 26 });

        if (!raf) raf = requestAnimationFrame(tickCanvas);
        if (seal) sealTween = gsap.to(seal, { rotation: '+=360', duration: 18, repeat: -1, ease: 'none' });

        tl = gsap.timeline({
          defaults: { ease: 'power3.out' },
          onComplete: () => {
            gsap.set([...blades, ...chrome, ...dests, canvas].filter(Boolean), { clearProps: 'transform,opacity' });
            onReady?.();
          },
        })
          .to(blades, { xPercent: 0, duration: 0.34, stagger: 0.045, ease: 'power4.inOut' }, 0)
          .to(canvas, { opacity: 1, scale: 1, duration: 0.48, ease: 'power2.out' }, 0.14)
          .to(chrome, { opacity: 1, y: 0, duration: 0.26, stagger: 0.04 }, 0.18)
          .to(dests, { opacity: (i, el) => (el.dataset.current === 'true' ? 1 : 0.78), y: 0, duration: 0.36, stagger: 0.036 }, 0.2);
      },
      close(done) {
        const gsap = window.gsap;
        tl?.kill();
        sealTween?.kill();
        sealTween = null;
        isOpen = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;

        if (!gsap || !motionOn || document.hidden) {
          gsap?.set([...blades,bar,foot,...dests,canvas,panel].filter(Boolean), { clearProps:'all' });
          done?.();
          return;
        }

        const exitItems = [bar, foot, ...dests, canvas].filter(Boolean);
        tl = gsap.timeline({
          onComplete: () => {
            gsap.set([...blades, ...exitItems, panel], { clearProps: 'all' });
            done?.();
          },
        })
          .to(exitItems, { opacity: 0, y: -12, duration: 0.14, ease: 'power2.in' }, 0)
          .to(blades, { xPercent: -104, duration: 0.30, stagger: { each: 0.035, from: 'end' }, ease: 'power3.inOut' }, 0.04);
      },
    };
  })();
})();
