// Project links navigate cleanly via full-viewport curveCover transitions into standalone case studies.
for (const link of document.querySelectorAll('a[data-project]')) {
  link.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (!/^https?:$/.test(location.protocol) && location.protocol !== 'file:') return;
    event.preventDefault();
    const entry = link.closest('.work-entry');
    const slug = entry?.dataset.slug || window.PortfolioTransition?.slugFromUrl(link.href);
    const theme = entry?.dataset.themeBg ? {
      num: entry.querySelector('.work-num')?.textContent?.trim() || '01',
      title: entry.querySelector('h3')?.textContent?.trim() || '',
      sub: entry.dataset.themeSub || entry.querySelector('.work-domain')?.textContent?.trim() || '',
      bg: entry.dataset.themeBg,
      accent: entry.dataset.themeAccent || '#facc15',
    } : null;
    try {
      sessionStorage.setItem('kl-entry-origin', JSON.stringify({ scrollY: Math.round(window.scrollY), slug, ts: Date.now() }));
    } catch {}
    window.PortfolioTransition?.navigateTo?.(link.href, { themeKey: slug, theme, from: 'home' });
  });
}

// Fullscreen Spatial Index Navigation Drawer (`menuOverlay` + `curveCover` + Constellation Stage).
const mast = document.querySelector('.mast');
const indexTrigger = document.querySelector('.index-trigger');
const indexPanel = document.getElementById('site-index');
const indexClose = indexPanel?.querySelector('.index-close');
const indexBrand = indexPanel?.querySelector('.index-brand');
const indexList = indexPanel?.querySelector('.index-list');
const indexDests = indexPanel ? [...indexPanel.querySelectorAll('.index-dest')] : [];
const bgLandmarks = [
  mast,
  document.querySelector('main'),
  document.querySelector('footer'),
].filter(Boolean);

if (indexTrigger && indexPanel && indexClose) {
  indexTrigger.hidden = false;
  let indexOpen = false;
  let activeChapter = 'portrait';

  function setPreview(destName) {
    if (!destName) return;
    indexPanel.dataset.preview = destName;
    window.PortfolioMotion?.setIndexChapter?.(destName);
  }

  function nearestSection() {
    const sections = [
      { name: 'portrait', el: document.getElementById('top') },
      { name: 'notebook', el: document.getElementById('notebook') },
      { name: 'work', el: document.getElementById('projects') },
      { name: 'certificates', el: document.getElementById('certificates') },
      { name: 'contact', el: document.getElementById('contact') },
    ];
    let current = 'portrait';
    for (const s of sections) {
      if (s.el && s.el.getBoundingClientRect().top <= window.innerHeight * 0.45) {
        current = s.name;
      }
    }
    return current;
  }

  function syncCurrentChapter(destName) {
    activeChapter = destName;
    indexDests.forEach((item) => {
      item.dataset.current = String(item.dataset.dest === destName);
    });
    setPreview(destName);
  }

  let hotEl = null;

  function setHoverFocus(destEl) {
    indexList?.classList.toggle('has-hover', Boolean(destEl));
    if (hotEl && hotEl !== destEl) {
      hotEl.classList.remove('is-hot');
      window.PortfolioNavFX?.setHot?.(hotEl, false);
    }
    if (destEl && destEl !== hotEl) {
      destEl.classList.add('is-hot');
      window.PortfolioNavFX?.setHot?.(destEl, true);
    }
    hotEl = destEl || null;
    setPreview(destEl?.dataset?.dest || activeChapter);
  }

  function syncModalState(open) {
    mast?.classList.toggle('is-index-open', open);
    indexPanel.setAttribute('aria-modal', String(open));
    bgLandmarks.forEach((el) => {
      el.inert = Boolean(open);
    });
  }

  function finishClose(returnFocus) {
    indexPanel.hidden = true;
    setHoverFocus(null);
    syncModalState(false);
    indexTrigger.setAttribute('aria-expanded', 'false');
    if (returnFocus) indexTrigger.focus({ preventScroll: true });
    window.PortfolioMotion?.indexClosed?.();
  }

  function openIndex() {
    if (indexOpen) return;
    if (!window.PortfolioNavFX && document.documentElement.dataset.interactiveSrc) {
      window.PortfolioLoadInteractive?.(() => openIndex());
      return;
    }
    indexOpen = true;
    syncCurrentChapter(nearestSection());
    setHoverFocus(null);
    indexTrigger.setAttribute('aria-expanded', 'true');
    indexPanel.hidden = false;
    syncModalState(true);
    const animate = window.PortfolioMotion?.openIndex;
    if (animate) {
      animate(indexPanel, indexTrigger, null, false, () => {
        if (indexOpen) indexPanel.focus({ preventScroll: true });
      });
    } else {
      indexPanel.focus({ preventScroll: true });
    }
  }

  function closeIndex({ returnFocus = true, scrollTarget = null } = {}) {
    if (!indexOpen) return;
    indexOpen = false;
    mast?.classList.remove('is-index-open');
    bgLandmarks.forEach((el) => { el.inert = false; });
    if (scrollTarget) {
      window.PortfolioMotion?.indexClosed?.();
      window.PortfolioMotion?.scrollToElement?.(scrollTarget);
    }
    const animateClose = window.PortfolioMotion?.closeIndex;
    if (animateClose) {
      animateClose(indexPanel, indexTrigger, null, false, () => finishClose(returnFocus));
    } else {
      finishClose(returnFocus);
    }
  }

  indexTrigger.addEventListener('click', () => {
    if (indexOpen) closeIndex();
    else openIndex();
  });
  indexClose.addEventListener('click', () => closeIndex({ returnFocus: true }));

  indexList?.addEventListener('pointermove', (e) => {
    if (!indexOpen || e.pointerType !== 'mouse') return;
    const dest = e.target.closest?.('.index-dest');
    if (dest && dest !== hotEl) setHoverFocus(dest);
  }, { passive: true });
  indexList?.addEventListener('pointerleave', () => {
    if (indexOpen) setHoverFocus(null);
  });

  const handleNavClick = (link) => (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const href = link.getAttribute('href') || '';
    if (!href.startsWith('#')) return;
    e.preventDefault();
    const target = document.getElementById(href.slice(1));
    closeIndex({ returnFocus: false, scrollTarget: target });
  };

  indexBrand?.addEventListener('click', handleNavClick(indexBrand));

  indexDests.forEach((dest) => {
    dest.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') setHoverFocus(dest);
    });
    dest.addEventListener('focus', () => {
      if (dest.matches(':focus-visible')) setHoverFocus(dest);
    });
    dest.addEventListener('click', handleNavClick(dest));
  });

  const cmdkTrigger = indexPanel.querySelector('.cmdk-trigger');
  cmdkTrigger?.addEventListener('click', () => {
    closeIndex({ returnFocus: false });
    const fire = () => setTimeout(() => window.PortfolioFun?.openPalette?.(), 90);
    if (window.PortfolioFun) fire();
    else window.PortfolioLoadInteractive?.(fire);
  });

  document.addEventListener('keydown', (e) => {
    if (!indexOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeIndex({ returnFocus: true });
      return;
    }
    if (e.key === 'Tab') {
      const focusable = [...indexPanel.querySelectorAll('a[href], button:not([disabled]):not([hidden])')];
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
}

// Notebook + 3D KL mark + sticky milestone sync.
const notebookSpread = document.querySelector('.notebook-spread');
const stampStage = document.querySelector('.stamp-stage');
const stampTabs = [...document.querySelectorAll('.stamp-tab')];
const notebookSheets = [...document.querySelectorAll('.notebook-deck .sheet')];

if (notebookSpread && stampTabs.length && notebookSheets.length) {
  let activeNotebook = 0;
  let stampInstance = null;
  let manualLockUntil = 0;

  notebookSpread.dataset.deck = 'active';
  notebookSheets.forEach((sheet, i) => {
    sheet.setAttribute('role', 'tabpanel');
    sheet.setAttribute('aria-labelledby', stampTabs[i].id);
  });

  function selectNotebook(idx, { syncStamp = true, fromScroll = false, force = false } = {}) {
    if (fromScroll && (idx === activeNotebook || performance.now() < manualLockUntil)) return;
    if (!force && idx === activeNotebook) return;
    const prev = activeNotebook;
    activeNotebook = idx;
    stampTabs.forEach((tab, j) => {
      tab.setAttribute('aria-selected', String(j === idx));
      tab.tabIndex = j === idx ? 0 : -1;
    });
    notebookSheets.forEach((sheet, j) => {
      const isCurrent = j === idx;
      sheet.dataset.active = String(isCurrent);
      sheet.inert = !isCurrent;
      sheet.setAttribute('aria-hidden', String(!isCurrent));
    });
    window.PortfolioMotion?.moveStampTab?.(stampTabs[idx]);
    if (syncStamp) stampInstance?.select(idx, !force);
    window.PortfolioNotebookFX?.onSelect?.(idx);
    if (!force && prev !== idx) {
      window.PortfolioMotion?.swapNotebookSheet?.(notebookSheets[prev], notebookSheets[idx]);
    }
  }

  stampTabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      manualLockUntil = performance.now() + 900;
      if (i !== activeNotebook) selectNotebook(i, { syncStamp: true });
      window.PortfolioMotion?.scrollToNotebook?.(i);
    });
    tab.addEventListener('keydown', (e) => {
      const n = stampTabs.length;
      const dest = {
        ArrowLeft: (i + n - 1) % n,
        ArrowRight: (i + 1) % n,
        Home: 0,
        End: n - 1,
      }[e.key];
      if (dest === undefined) return;
      e.preventDefault();
      manualLockUntil = performance.now() + 900;
      stampTabs[dest].focus();
      if (dest !== activeNotebook) selectNotebook(dest, { syncStamp: true });
      window.PortfolioMotion?.scrollToNotebook?.(dest);
    });
  });

  function mountStamp() {
    if (stampInstance || !window.createKLStamp) return stampInstance;
    stampInstance = window.createKLStamp(stampStage, {
      onSelect(idx) {
        manualLockUntil = performance.now() + 1100;
        selectNotebook(idx, { syncStamp: false });
      },
      onTelemetry(info) {
        window.PortfolioNotebookFX?.onTelemetry?.(info);
      },
    });
    window.PortfolioStamp = stampInstance;
    const motionAttr = document.documentElement.dataset.motion;
    if (motionAttr) stampInstance?.enableMotion?.(motionAttr !== 'off');
    stampInstance?.select?.(activeNotebook, false);
    return stampInstance;
  }

  window.PortfolioStampInit = mountStamp;
  mountStamp();
  window.PortfolioNotebookSelect = (idx) => selectNotebook(idx, { syncStamp: true, fromScroll: true });
  selectNotebook(0, { syncStamp: true, force: true });
}

// Selected work 3D parallax exhibition index & return-arrival sync.
const workStage = document.querySelector('.work-stage');
const workEntries = workStage ? [...workStage.querySelectorAll('.work-entry')] : [];

if (workStage && workEntries.length) {
  let activeWork = 0;

  function applyWorkSelection(idx) {
    const nextIdx = Math.max(0, Math.min(workEntries.length - 1, idx));
    const prevIdx = activeWork;
    activeWork = nextIdx;
    workStage.dataset.selected = String(nextIdx);

    workEntries.forEach((entry, i) => {
      entry.dataset.active = String(i === nextIdx);
    });

    if (prevIdx !== nextIdx) {
      workEntries[nextIdx]?._playSvgVisual?.();
    }
  }

  window.PortfolioWorkSelect = (idx) => applyWorkSelection(idx);

  workEntries.forEach((entry, idx) => {
    entry.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && activeWork !== idx) {
        applyWorkSelection(idx);
      }
    });
    entry.addEventListener('focusin', () => {
      if (activeWork !== idx) applyWorkSelection(idx);
    });
  });

  // Restore returned project position cleanly without native #hash jumping past saved coordinates
  window.PortfolioTransition?.revealArrival?.((token) => {
    if (!token) return;
    if (typeof token.returnScrollY === 'number') {
      try { sessionStorage.removeItem('kl-entry-origin'); } catch {}
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      const idx = token.returnSlug ? workEntries.findIndex((e) => e.dataset.slug === token.returnSlug) : 0;
      if (idx >= 0) applyWorkSelection(idx);
      const restoreY = () => {
        window.PortfolioMotion?.scrollToY?.(token.returnScrollY);
      };
      restoreY();
      requestAnimationFrame(restoreY);
      window.addEventListener('load', () => setTimeout(restoreY, 20), { once: true });
      document.fonts?.ready?.then(() => setTimeout(restoreY, 20));
      return;
    }
    if (token.returnSlug) {
      const targetIdx = workEntries.findIndex((e) => e.dataset.slug === token.returnSlug);
      if (targetIdx >= 0) {
        if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
        const focusCard = () => {
          applyWorkSelection(targetIdx);
          window.PortfolioMotion?.scrollToWork?.(targetIdx, false);
        };
        focusCard();
        requestAnimationFrame(focusCard);
        window.addEventListener('load', () => setTimeout(focusCard, 20), { once: true });
        document.fonts?.ready?.then(() => setTimeout(focusCard, 40));
      }
    }
  });

  applyWorkSelection(0);
}

// Copy email + ping ripple pulse; closing seal interactive pulse.
const copy = document.querySelector('.copy');
if (copy && navigator.clipboard?.writeText) {
  copy.hidden = false;
  const label = copy.querySelector('span');
  let reset;
  copy.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText('kartiklatthe9@gmail.com');
      copy.classList.add('is-copied');
      if (label) label.textContent = 'Copied';
      window.PortfolioMotion?.ping?.(copy);
      reset = setTimeout(() => {
        copy.classList.remove('is-copied');
        if (label) label.textContent = 'Copy email';
      }, 2400);
    } catch {
      if (label) label.textContent = 'kartiklatthe9@gmail.com';
    }
  });
}

const sealBtn = document.querySelector('.contact-seal');
sealBtn?.addEventListener('click', () => {
  window.PortfolioMotion?.pulseSeal?.(sealBtn);
});

// Lazy-load interactive enhancement & below-the-fold modules off the critical startup path
(() => {
  const rootDs = document.documentElement.dataset;
  const interactiveSrc = rootDs.interactiveSrc;
  const belowSrc = rootDs.belowSrc;
  let interPromise = null;
  let belowStarted = false;

  function loadInteractive(cb) {
    if (window.PortfolioNavFX && window.PortfolioNotebookFX && window.PortfolioFun) {
      cb?.();
      return Promise.resolve();
    }
    if (!interactiveSrc) {
      cb?.();
      return Promise.resolve();
    }
    if (!interPromise) {
      interPromise = new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = interactiveSrc;
        s.async = false;
        s.onload = () => {
          const motionEnabled = document.documentElement.dataset.motion !== 'off';
          window.PortfolioNavFX?.syncMotion?.(motionEnabled);
          window.PortfolioNotebookFX?.mount?.(motionEnabled);
          window.PortfolioMotion?.syncBelowFold?.();
          resolve();
        };
        s.onerror = resolve;
        document.head.append(s);
      });
    }
    if (cb) interPromise.then(cb);
    return interPromise;
  }

  window.PortfolioLoadInteractive = loadInteractive;

  if (interactiveSrc) {
    const kickInteractive = () => {
      ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart'].forEach((ev) =>
        window.removeEventListener(ev, kickInteractive)
      );
      loadInteractive();
    };
    ['pointermove', 'pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart'].forEach((ev) =>
      window.addEventListener(ev, kickInteractive, { passive: true, once: true })
    );
    window.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        loadInteractive(() => window.PortfolioFun?.openPalette?.());
      } else if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(e.target?.tagName) && !e.target?.isContentEditable) {
        e.preventDefault();
        loadInteractive(() => window.PortfolioFun?.openPalette?.());
      }
    });
  }

  if (!belowSrc) return;
  function loadBelowFold() {
    if (belowStarted || (window.createKLStamp && window.createTerrain)) return;
    belowStarted = true;
    ['scroll', 'wheel', 'touchstart'].forEach((ev) => window.removeEventListener(ev, loadBelowFold));
    loadInteractive().then(() => {
      const s = document.createElement('script');
      s.src = belowSrc;
      s.async = false;
      s.onload = () => {
        window.PortfolioStampInit?.();
        window.PortfolioMotion?.syncBelowFold?.();
      };
      document.head.append(s);
    });
  }
  const hasHash = /#(notebook|projects|certificates|contact)/.test(location.hash);
  let hasReturn = false;
  try { hasReturn = Boolean(sessionStorage.getItem('kl-route-transition')); } catch {}
  if (hasHash || hasReturn || window.scrollY > 40) {
    loadInteractive();
    loadBelowFold();
    return;
  }
  ['scroll', 'wheel', 'touchstart'].forEach((ev) => window.addEventListener(ev, loadBelowFold, { passive: true, once: true }));
  const triggerTargets = ['#notebook', '#projects', '#certificates'].map((sel) => document.querySelector(sel)).filter(Boolean);
  if (triggerTargets.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting && (window.scrollY > 20 || e.boundingClientRect.top < window.innerHeight - 10))) {
        io.disconnect();
        loadBelowFold();
      }
    }, { rootMargin: '300px 0px' });
    triggerTargets.forEach((el) => io.observe(el));
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('.stamp-tab, .cert-tab, a[href="#notebook"], a[href="#projects"], a[href="#certificates"], .index-trigger')) {
      loadBelowFold();
    }
  }, { passive: true });
})();
