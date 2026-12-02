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

  function setHoverFocus(destEl) {
    indexList?.classList.toggle('has-hover', Boolean(destEl));
    indexDests.forEach((item) => {
      item.classList.toggle('is-hot', item === destEl);
    });
    setPreview(destEl?.dataset?.dest || activeChapter);
  }

  function syncModalState(open) {
    mast?.classList.toggle('is-index-open', open);
    indexPanel.setAttribute('aria-modal', String(open));
    document.documentElement.classList.toggle('index-open', open);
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
    indexOpen = true;
    syncCurrentChapter(nearestSection());
    setHoverFocus(null);
    indexTrigger.setAttribute('aria-expanded', 'true');
    indexPanel.hidden = false;
    syncModalState(true);
    const animate = window.PortfolioMotion?.openIndex;
    const focusTarget = indexDests.find((d) => d.dataset.current === 'true') || indexDests[0] || indexClose;
    if (animate) {
      animate(indexPanel, indexTrigger, null, false, () => {
        focusTarget.focus({ preventScroll: true });
      });
    } else {
      focusTarget.focus({ preventScroll: true });
    }
  }

  function closeIndex({ returnFocus = true, scrollTarget = null } = {}) {
    if (!indexOpen) return;
    indexOpen = false;
    if (scrollTarget) {
      document.documentElement.classList.remove('index-open');
      bgLandmarks.forEach((el) => { el.inert = false; });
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

  indexList?.addEventListener('pointerleave', () => {
    if (indexOpen) setHoverFocus(null);
  });

  indexPanel.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !indexOpen) return;
    const x = ((e.clientX / (window.innerWidth || 1)) * 100).toFixed(2);
    const y = ((e.clientY / (window.innerHeight || 1)) * 100).toFixed(2);
    indexPanel.style.setProperty('--imx', `${x}%`);
    indexPanel.style.setProperty('--imy', `${y}%`);
  }, { passive: true });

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
    dest.addEventListener('focus', () => setPreview(dest.dataset.dest));
    dest.addEventListener('click', handleNavClick(dest));
  });

  const cmdkTrigger = indexPanel.querySelector('.cmdk-trigger');
  cmdkTrigger?.addEventListener('click', () => {
    closeIndex({ returnFocus: false });
    setTimeout(() => window.PortfolioFun?.openPalette?.(), 90);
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

  stampInstance = window.createKLStamp?.(stampStage, {
    onSelect(idx) {
      manualLockUntil = performance.now() + 1100;
      selectNotebook(idx, { syncStamp: false });
    },
    onTelemetry(info) {
      window.PortfolioNotebookFX?.onTelemetry?.(info);
    },
  });
  window.PortfolioStamp = stampInstance;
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
