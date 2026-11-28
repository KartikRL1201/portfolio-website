// Grounded playful portfolio interactions (zero clutter until engaged):
// 1) Bounded 2D physics skill-token heap triggered from #contact's KL stamp (`pile`)
// 2) Clean Notion/Linear-style ⌘K Quick Jump + CAD Blueprint Grid X-Ray toggle
// 3) Hero orbital satellite momentum slingshot + live Bengaluru IST clock toggle
(() => {
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  // =========================================================================
  // 1. Tactile 2D Physics Pile inside .contact-band (gsap.ticker, 0 plugins)
  // =========================================================================
  function initContactPile() {
    const band = document.querySelector('.contact-band');
    const seal = document.querySelector('.contact-seal');
    if (!band || !seal || !window.gsap) return null;

    const layer = document.createElement('div');
    layer.className = 'contact-pile-layer';
    layer.setAttribute('aria-hidden', 'true');
    band.append(layer);

    const TOKENS = [
      { label: 'Python', tone: 'dark' },
      { label: 'FastAPI', tone: 'blue' },
      { label: 'XGBoost', tone: 'dark' },
      { label: '91% Gold', tone: 'gold' },
      { label: 'MySQL ACID', tone: 'dark' },
      { label: 'PostGIS', tone: 'blue' },
      { label: '90+ DSA', tone: 'gold' },
      { label: 'Docker', tone: 'dark' },
      { label: 'KL', tone: 'gold' },
      { label: 'BLR', tone: 'blue' },
    ];

    const bodies = [];
    const GRAVITY = 2350;
    const BOUNCE = 0.48;
    const GRIP = 0.96;
    const MAX_TOKENS = 12;
    let width = band.clientWidth;
    let height = band.clientHeight;
    let cursor = 0;
    let stepping = false;

    const ro = new ResizeObserver(() => {
      width = band.clientWidth;
      height = band.clientHeight;
      bodies.forEach((b) => { b.still = 0; });
      wake();
    });
    ro.observe(band);

    function step(_, dtMs) {
      if (!bodies.length || document.documentElement.dataset.motion === 'off') {
        stopTicker();
        return;
      }
      const dt = Math.min(dtMs / 1000, 0.032);
      let anyAwake = false;

      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        if (b.still >= 22) continue;
        anyAwake = true;

        b.vy += GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Walls
        if (b.x - b.r < 12) {
          b.x = 12 + b.r;
          b.vx = Math.abs(b.vx) * BOUNCE;
        } else if (b.x + b.r > width - 12) {
          b.x = width - 12 - b.r;
          b.vx = -Math.abs(b.vx) * BOUNCE;
        }

        // Floor: damp tilt toward resting horizontal angle so wide pills sit neatly on the shelf
        const floorBottom = height - 16;
        if (b.y + b.ry >= floorBottom) {
          b.y = floorBottom - b.ry;
          b.vy = Math.abs(b.vy) > 95 ? -Math.abs(b.vy) * BOUNCE : 0;
          b.vx *= GRIP;
          b.rot = clamp(b.rot * 0.72 + b.vx * dt * 0.15, -12, 12);
        } else {
          b.rot = clamp(b.rot + b.vx * dt * 0.45, -36, 36);
        }

        if (Math.hypot(b.vx, b.vy) < 22 && b.y + b.ry >= floorBottom - 1) b.still += 1;
        else b.still = 0;
      }

      // Circle-ish separation pass so tokens never stack on exact pixels
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i];
          const b = bodies[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.r + b.r - 4;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0 && distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minDist - dist) * 0.5;
            a.x -= nx * overlap;
            a.y -= ny * overlap * 0.65;
            b.x += nx * overlap;
            b.y += ny * overlap * 0.65;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const sepVel = rvx * nx + rvy * ny;
            if (sepVel < 0) {
              const imp = -(1 + BOUNCE) * sepVel * 0.5;
              a.vx -= nx * imp;
              a.vy -= ny * imp;
              b.vx += nx * imp;
              b.vy += ny * imp;
            }
            a.still = 0;
            b.still = 0;
            anyAwake = true;
          }
        }
      }

      bodies.forEach((b) => {
        if (b.still < 22 || !b.settledOnce) {
          b.el.style.transform = `translate3d(${(b.x - b.r).toFixed(1)}px, ${(b.y - b.ry).toFixed(1)}px, 0) rotate(${b.rot.toFixed(1)}deg)`;
          if (b.still >= 22) b.settledOnce = true;
        }
      });

      if (!anyAwake) stopTicker();
    }

    function wake() {
      if (stepping || document.documentElement.dataset.motion === 'off') return;
      stepping = true;
      gsap.ticker.add(step);
    }

    function stopTicker() {
      if (!stepping) return;
      stepping = false;
      gsap.ticker.remove(step);
    }

    function dropTokens(count = 2) {
      if (document.documentElement.dataset.motion === 'off') return;
      width = band.clientWidth;
      height = band.clientHeight;
      const bandRect = band.getBoundingClientRect();
      const sealRect = seal.getBoundingClientRect();
      const originX = sealRect.width
        ? clamp(sealRect.left - bandRect.left - 18, 84, width - 84)
        : width * 0.72;
      const originY = sealRect.height
        ? clamp(sealRect.top - bandRect.top + sealRect.height * 0.45, 36, height - 54)
        : 60;

      for (let k = 0; k < count; k++) {
        if (bodies.length >= MAX_TOKENS) {
          const oldest = bodies.shift();
          oldest?.el?.remove();
        }
        const spec = TOKENS[cursor % TOKENS.length];
        cursor += 1;
        const el = document.createElement('button');
        el.type = 'button';
        el.tabIndex = -1;
        el.className = `pile-token tone-${spec.tone}`;
        el.textContent = spec.label;
        layer.append(el);
        const bw = Math.max(44, el.offsetWidth);
        const bh = Math.max(26, el.offsetHeight);

        const body = {
          el,
          r: bw * 0.5,
          ry: bh * 0.5,
          x: originX + (Math.random() - 0.5) * 32,
          y: originY + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 520 - 110,
          vy: -220 - Math.random() * 240,
          rot: (Math.random() - 0.5) * 26,
          still: 0,
          settledOnce: false,
        };
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          body.vy = -520 - Math.random() * 220;
          body.vx = (Math.random() - 0.5) * 580;
          body.still = 0;
          body.settledOnce = false;
          window.PortfolioSound?.tick?.();
          wake();
        });
        bodies.push(body);
      }
      wake();
    }

    seal.addEventListener('click', () => {
      window.PortfolioSound?.stamp?.();
      dropTokens(2);
    });

    return {
      dropTokens,
      clear() {
        stopTicker();
        while (bodies.length) bodies.pop().el.remove();
      },
      destroy() {
        this.clear();
        ro.disconnect();
        layer.remove();
      },
    };
  }

  // =========================================================================
  // 2. Hero Toys: Orbit Satellite Slingshot & Live Bengaluru IST Clock
  // =========================================================================
  function initHeroToys() {
    const sat = document.querySelector('.satellite');
    const loc = document.querySelector('.location');

    if (sat) {
      const satNum = sat.querySelector('text');
      let clicks = 1;
      sat.style.pointerEvents = 'auto';
      sat.style.cursor = 'pointer';
      sat.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        clicks = (clicks % 12) + 1;
        if (satNum) satNum.textContent = String(clicks).padStart(2, '0');
        window.PortfolioSound?.ping?.();
        window.PortfolioMotion?.kickOrbit?.();
      });
    }

    if (loc) {
      const label = loc.querySelector('span');
      let mode = 0; // 0: Bengaluru, India | 1: IST clock | 2: Lat/Lon
      let timer = 0;
      const fmtIST = () => {
        try {
          return 'BLR · ' + new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          }).format(new Date()) + ' IST';
        } catch {
          return 'Bengaluru, India';
        }
      };
      const syncLoc = () => {
        clearInterval(timer);
        if (!label) return;
        if (mode === 0) {
          label.textContent = 'Bengaluru, India';
        } else if (mode === 1) {
          label.textContent = fmtIST();
          timer = setInterval(() => { label.textContent = fmtIST(); }, 1000);
        } else {
          label.textContent = '12.97°N · 77.59°E';
        }
      };
      loc.style.pointerEvents = 'auto';
      loc.style.cursor = 'pointer';
      loc.setAttribute('title', 'Click to toggle Bengaluru clock / coordinates');
      loc.addEventListener('click', () => {
        mode = (mode + 1) % 3;
        window.PortfolioSound?.tick?.();
        syncLoc();
      });
    }
  }

  // =========================================================================
  // 3. Clean Dev Command Palette (⌘K / '/') & CAD Blueprint Grid Overlay
  // =========================================================================
  function initCommandPalette(pile) {
    const backdrop = document.createElement('div');
    backdrop.className = 'cmdk-backdrop';
    backdrop.hidden = true;
    backdrop.innerHTML = `
      <div class="cmdk-dialog" role="dialog" aria-modal="true" aria-label="Quick navigation and workbench controls">
        <div class="cmdk-head">
          <span class="cmdk-badge">CMD</span>
          <input class="cmdk-input" type="text" placeholder="Jump to section, open project, or toggle Blueprint..." autocomplete="off" spellcheck="false">
          <button class="cmdk-esc" type="button" aria-label="Close palette">ESC</button>
        </div>
        <ul class="cmdk-list" role="listbox"></ul>
        <div class="cmdk-foot">
          <span>↑↓ navigate · ↵ run</span>
          <span>Blueprint toggles grid lines</span>
        </div>
      </div>
    `;
    document.body.append(backdrop);

    const input = backdrop.querySelector('.cmdk-input');
    const list = backdrop.querySelector('.cmdk-list');
    const escBtn = backdrop.querySelector('.cmdk-esc');
    let selected = 0;
    let lastFocus = null;

    const actions = [
      { group: 'Jump', label: 'Cover & Intro', hint: '#top', run: () => navigate('#top') },
      { group: 'Jump', label: 'Notebook · Study, Build & Practice', hint: '#notebook', run: () => navigate('#notebook') },
      { group: 'Jump', label: 'Selected Work', hint: '#projects', run: () => navigate('#projects') },
      { group: 'Jump', label: 'Credentials Deck', hint: '#certificates', run: () => navigate('#certificates') },
      { group: 'Jump', label: 'Contact & Closing Stamp', hint: '#contact', run: () => navigate('#contact') },
      { group: 'Case Study', label: 'TerraSentinel — Geospatial ML', hint: 'Open', run: () => goUrl('projects/terrasentinel.html') },
      { group: 'Case Study', label: 'IntelliType — Bayesian Decoder', hint: 'Open', run: () => goUrl('projects/intellitype.html') },
      { group: 'Case Study', label: 'College Admission System — ACID SQL', hint: 'Open', run: () => goUrl('projects/admissions.html') },
      {
        group: 'Inspect & Play',
        label: () => document.documentElement.dataset.blueprint === 'on' ? 'Disable CAD Blueprint Grid' : 'Enable CAD Blueprint Grid (X-Ray)',
        hint: 'Grid',
        run: () => {
          const next = document.documentElement.dataset.blueprint === 'on' ? 'off' : 'on';
          document.documentElement.dataset.blueprint = next;
        },
      },
      {
        group: 'Inspect & Play',
        label: 'Drop Contact Physics Tokens',
        hint: '#contact',
        run: () => {
          navigate('#contact');
          setTimeout(() => pile?.dropTokens?.(4), 520);
        },
      },
      {
        group: 'Inspect & Play',
        label: 'Replay 3D Workstation Intro',
        hint: 'Scroll 0',
        run: () => {
          if (window.PortfolioMotion?.scrollToY) window.PortfolioMotion.scrollToY(0);
          else window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      },
      {
        group: 'Inspect & Play',
        label: () => (window.PortfolioSound?.isEnabled?.() ? 'Mute Tactile Sound' : 'Enable Tactile Sound'),
        hint: 'Audio',
        run: () => window.PortfolioSound?.setEnabled?.(!window.PortfolioSound.isEnabled()),
      },
      {
        group: 'Action',
        label: 'Copy Email (kartiklatthe9@gmail.com)',
        hint: 'Clipboard',
        run: async () => {
          try { await navigator.clipboard.writeText('kartiklatthe9@gmail.com'); } catch {}
          window.PortfolioSound?.ping?.();
        },
      },
    ];

    function navigate(hash) {
      const target = document.querySelector(hash);
      if (target) {
        if (window.PortfolioMotion?.scrollToElement) window.PortfolioMotion.scrollToElement(target);
        else target.scrollIntoView({ behavior: 'smooth' });
      }
    }

    function goUrl(url) {
      if (window.PortfolioTransition?.navigateTo) window.PortfolioTransition.navigateTo(url, { themeKey: 'case', from: 'home' });
      else location.href = url;
    }

    function currentMatches() {
      const q = input.value.trim().toLowerCase();
      if (!q) return actions;
      return actions.filter((a) => {
        const text = (typeof a.label === 'function' ? a.label() : a.label).toLowerCase();
        return text.includes(q) || a.group.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q);
      });
    }

    function render() {
      const items = currentMatches();
      if (selected >= items.length) selected = Math.max(0, items.length - 1);
      list.innerHTML = '';
      if (!items.length) {
        const empty = document.createElement('li');
        empty.className = 'cmdk-empty';
        empty.textContent = 'No matching actions.';
        list.append(empty);
        return;
      }
      items.forEach((item, idx) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cmdk-item';
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', String(idx === selected));
        const lbl = typeof item.label === 'function' ? item.label() : item.label;
        btn.innerHTML = `<span class="cmdk-group">${item.group}</span><span class="cmdk-name">${lbl}</span><kbd class="cmdk-hint">${item.hint}</kbd>`;
        btn.addEventListener('mouseenter', () => {
          selected = idx;
          [...list.querySelectorAll('.cmdk-item')].forEach((b, j) => b.setAttribute('aria-selected', String(j === idx)));
        });
        btn.addEventListener('click', () => {
          close();
          window.PortfolioSound?.tick?.();
          item.run();
        });
        li.append(btn);
        list.append(li);
      });
    }

    function open() {
      lastFocus = document.activeElement;
      backdrop.hidden = false;
      input.value = '';
      selected = 0;
      render();
      window.PortfolioMotion?.lockScroll?.();
      window.PortfolioSound?.tick?.();
      requestAnimationFrame(() => input.focus());
    }

    function close() {
      if (backdrop.hidden) return;
      backdrop.hidden = true;
      window.PortfolioMotion?.unlockScroll?.();
      if (lastFocus?.focus) lastFocus.focus({ preventScroll: true });
    }

    input.addEventListener('input', () => {
      selected = 0;
      window.PortfolioSound?.thock?.();
      render();
    });

    input.addEventListener('keydown', (e) => {
      const items = currentMatches();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        selected = items.length ? (selected + 1) % items.length : 0;
        render();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        selected = items.length ? (selected - 1 + items.length) % items.length : 0;
        render();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (items[selected]) {
          const item = items[selected];
          close();
          window.PortfolioSound?.ping?.();
          item.run();
        }
      }
    });

    escBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });

    document.addEventListener('keydown', (e) => {
      const tag = e.target?.tagName;
      const inEditable = tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (backdrop.hidden) open();
        else close();
      } else if (!backdrop.hidden && e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (!inEditable && e.key === '/' && backdrop.hidden) {
        e.preventDefault();
        open();
      }
    });

    return { open, close };
  }

  window.addEventListener('DOMContentLoaded', () => {
    const pile = initContactPile();
    initHeroToys();
    const cmdk = initCommandPalette(pile);
    window.PortfolioFun = {
      openPalette: () => cmdk?.open?.(),
      dropTokens: (n) => pile?.dropTokens?.(n),
    };
  });
})();
