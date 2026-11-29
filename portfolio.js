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

// Expanding Index control (desktop anchored growth + mobile full sheet + tucked Motion switch).
const mast = document.querySelector('.mast');
const indexTrigger = document.querySelector('.index-trigger');
const indexPanel = document.getElementById('site-index');
const indexBackdrop = document.querySelector('.index-backdrop');
const indexClose = indexPanel?.querySelector('.index-close');
const indexDests = indexPanel ? [...indexPanel.querySelectorAll('.index-dest')] : [];
const indexPreviews = indexPanel ? [...indexPanel.querySelectorAll('.preview-scene')] : [];
const mobileSheetQuery = matchMedia('(max-width: 700px)');
const bgLandmarks = [
  document.querySelector('main'),
  document.querySelector('footer'),
  document.querySelector('.identity'),
  ...document.querySelectorAll('.mast-link'),
].filter(Boolean);

if (indexTrigger && indexPanel && indexClose) {
  indexTrigger.hidden = false;
  let indexOpen = false;

  function setPreview(destName) {
    if (!destName) return;
    indexPanel.dataset.preview = destName;
    indexDests.forEach((item) => {
      item.dataset.current = String(item.dataset.dest === destName);
    });
    indexPreviews.forEach((scene) => {
      scene.dataset.active = String(scene.dataset.scene === destName);
    });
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

  function syncModalState(open) {
    const isMobile = mobileSheetQuery.matches;
    mast?.classList.toggle('is-index-open', open);
    indexPanel.setAttribute('aria-modal', String(open && isMobile));
    if (indexBackdrop) indexBackdrop.hidden = !(open && isMobile);
    document.documentElement.classList.toggle('index-open-mobile', open && isMobile);
    bgLandmarks.forEach((el) => {
      el.inert = Boolean(open && isMobile);
    });
  }

  function finishClose(returnFocus) {
    indexPanel.hidden = true;
    syncModalState(false);
    indexTrigger.setAttribute('aria-expanded', 'false');
    if (returnFocus) indexTrigger.focus({ preventScroll: true });
    window.PortfolioMotion?.indexClosed?.();
  }

  function openIndex() {
    if (indexOpen) return;
    indexOpen = true;
    setPreview(nearestSection());
    indexTrigger.setAttribute('aria-expanded', 'true');
    indexPanel.hidden = false;
    syncModalState(true);
    const animate = window.PortfolioMotion?.openIndex;
    const focusTarget = indexDests[0] || indexClose;
    if (animate) {
      animate(indexPanel, indexTrigger, indexBackdrop, mobileSheetQuery.matches, () => {
        focusTarget.focus({ preventScroll: true });
      });
    } else {
      focusTarget.focus({ preventScroll: true });
    }
  }

  function closeIndex({ returnFocus = true } = {}) {
    if (!indexOpen) return;
    indexOpen = false;
    const animateClose = window.PortfolioMotion?.closeIndex;
    if (animateClose) {
      animateClose(indexPanel, indexTrigger, indexBackdrop, mobileSheetQuery.matches, () => finishClose(returnFocus));
    } else {
      finishClose(returnFocus);
    }
  }

  indexTrigger.addEventListener('click', () => {
    if (indexOpen) closeIndex();
    else openIndex();
  });
  indexClose.addEventListener('click', () => closeIndex({ returnFocus: true }));
  indexBackdrop?.addEventListener('click', () => closeIndex({ returnFocus: true }));

  indexDests.forEach((dest) => {
    dest.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') setPreview(dest.dataset.dest);
    });
    dest.addEventListener('focus', () => setPreview(dest.dataset.dest));
    dest.addEventListener('click', () => {
      closeIndex({ returnFocus: false });
    });
  });

  const cmdkTrigger = indexPanel.querySelector('.cmdk-trigger');
  cmdkTrigger?.addEventListener('click', () => {
    closeIndex({ returnFocus: false });
    setTimeout(() => window.PortfolioFun?.openPalette?.(), 60);
  });

  document.addEventListener('keydown', (e) => {
    if (!indexOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeIndex({ returnFocus: true });
      return;
    }
    if (e.key === 'Tab' && mobileSheetQuery.matches) {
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

  document.addEventListener('pointerdown', (e) => {
    if (!indexOpen || mobileSheetQuery.matches) return;
    if (!indexPanel.contains(e.target) && !indexTrigger.contains(e.target)) {
      closeIndex({ returnFocus: false });
    }
  });

  indexPanel.addEventListener('focusout', (e) => {
    if (!indexOpen || mobileSheetQuery.matches) return;
    const next = e.relatedTarget;
    if (next && !indexPanel.contains(next) && !indexTrigger.contains(next)) {
      closeIndex({ returnFocus: false });
    }
  });

  mobileSheetQuery.addEventListener('change', () => {
    if (indexOpen) syncModalState(true);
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
      if (!fromScroll) window.PortfolioSound?.tick?.();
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
