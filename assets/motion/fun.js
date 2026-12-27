// Optional contact interaction and searchable navigation.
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
      { label: 'C++', tone: 'gold' },
      { label: 'MySQL ACID', tone: 'dark' },
      { label: 'PostGIS', tone: 'blue' },
      { label: 'Java', tone: 'gold' },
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
      const sealRect = (seal.querySelector('.contact-bead') || seal).getBoundingClientRect();
      const originX = sealRect.width
        ? clamp(sealRect.left - bandRect.left + sealRect.width / 2, 48, width - 48)
        : width * 0.72;
      const originY = sealRect.height
        ? clamp(sealRect.top - bandRect.top + sealRect.height / 2, 36, height - 54)
        : 60;

      for (let k = 0; k < count; k++) {
        if (bodies.length >= MAX_TOKENS) {
          const oldest = bodies.shift();
          oldest?.el?.remove();
        }
        const spec = TOKENS[cursor % TOKENS.length];
        cursor += 1;
        const el = document.createElement('span');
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
          wake();
        });
        bodies.push(body);
      }
      wake();
    }

    seal.addEventListener('click', () => {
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
          <input class="cmdk-input" type="text" aria-label="Search actions" placeholder="Find a section or project" role="combobox" aria-expanded="true" aria-controls="action-options" autocomplete="off" spellcheck="false">
          <button class="cmdk-esc" type="button" aria-label="Close palette">ESC</button>
        </div>
        <ul class="cmdk-list" role="listbox" id="action-options" aria-label="Actions"></ul>
        <div class="cmdk-foot">
          <span>↑↓ navigate · ↵ run</span>
          <span>Esc to close</span>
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
      ...Array.from(document.querySelectorAll('.index-dest'), link => ({
        group: 'Jump', label: link.querySelector('.index-name').textContent.trim(),
        hint: link.hash, run: () => navigate(link.hash),
      })),
      ...Array.from(document.querySelectorAll('a[data-project]'), link => ({
        group: 'Case study', label: link.querySelector('h3').textContent.trim(),
        hint: 'Open', run: () => link.click(),
      })),
      {
        group: 'Inspect & Play',
        label: () => document.documentElement.dataset.blueprint === 'on' ? 'Hide layout grid' : 'Show layout grid',
        hint: 'Grid',
        run: () => {
          const next = document.documentElement.dataset.blueprint === 'on' ? 'off' : 'on';
          document.documentElement.dataset.blueprint = next;
        },
      },
      {
        group: 'Inspect & Play',
        label: 'Drop KL tokens',
        enabled: () => document.documentElement.dataset.motion === 'on',
        hint: '#contact',
        run: () => {
          navigate('#contact');
          setTimeout(() => pile?.dropTokens?.(4), 520);
        },
      },
      {
        group: 'Inspect & Play',
        label: 'Return to laptop intro',
        hint: '#top',
        enabled: () => Boolean(document.querySelector('.has-laptop')),
        run: () => navigate('#top'),
      },
      {
        group: 'Action',
        label: 'Copy Email (kartiklatthe9@gmail.com)',
        hint: 'Clipboard',
        run: async () => {
          try { await navigator.clipboard.writeText('kartiklatthe9@gmail.com'); } catch {}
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

    function currentMatches() {
      const q = input.value.trim().toLowerCase();

      return actions.filter((a) => {
        if (a.enabled && !a.enabled()) return false;
        if (!q) return true;
        const text = (typeof a.label === 'function' ? a.label() : a.label).toLowerCase();
        return text.includes(q) || a.group.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q);
      });
    }

    function render() {
      const items = currentMatches();
      if (selected >= items.length) selected = Math.max(0, items.length - 1);
      list.replaceChildren();
      input.removeAttribute('aria-activedescendant');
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
        btn.tabIndex = -1;
        btn.id = 'action-' + idx;
        if (idx === selected) input.setAttribute('aria-activedescendant', btn.id);
        btn.className = 'cmdk-item';
        btn.setAttribute('role', 'option');
        btn.setAttribute('aria-selected', String(idx === selected));
        const lbl = typeof item.label === 'function' ? item.label() : item.label;
        for (const [name, value] of [['group', item.group], ['name', lbl], ['hint', item.hint]]) {
          const part = document.createElement(name === 'hint' ? 'kbd' : 'span');
          part.className = 'cmdk-' + name;
          part.textContent = value;
          btn.append(part);
        }
        btn.addEventListener('mouseenter', () => {
          selected = idx;
          input.setAttribute('aria-activedescendant', btn.id);
          [...list.querySelectorAll('.cmdk-item')].forEach((b, j) => b.setAttribute('aria-selected', String(j === idx)));
        });
        btn.addEventListener('click', () => {
          close();
          item.run();
        });
        li.append(btn);
        list.append(li);
      });
      list.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
    }

    function open() {
      lastFocus = document.activeElement.closest('.index-panel') ? document.querySelector('.index-trigger') : document.activeElement;
      backdrop.hidden = false;
      input.value = '';
      selected = 0;
      render();
      window.PortfolioMotion?.lockScroll?.();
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
          item.run();
        }
      }
    });

    backdrop.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      e.preventDefault();
      (document.activeElement === input ? escBtn : input).focus();
    });
    escBtn.addEventListener('click', close);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });

    document.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || document.documentElement.classList.contains('cert-lb-open')) return;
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

  function initFun() {
    const pile = initContactPile();
    const cmdk = initCommandPalette(pile);
    window.PortfolioFun = {
      openPalette: () => cmdk?.open?.(),
      clearPile: () => pile?.clear(),
      dropTokens: (n) => pile?.dropTokens?.(n),
    };
  }
  if (document.readyState !== 'loading') initFun();
  else window.addEventListener('DOMContentLoaded', initFun, { once: true });
})();
