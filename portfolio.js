// Keep the original click position for the final return from a series of cases.
for (const link of document.querySelectorAll('a[data-project]')) {
  link.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (!/^https?:$/.test(location.protocol) && location.protocol !== 'file:') return;
    if (!window.PortfolioTransition?.navigateTo) return;
    event.preventDefault();
    const entry = link.closest('.work-entry');
    const slug = entry?.dataset.slug || window.PortfolioTransition?.slugFromUrl(link.href);
    const theme = entry?.dataset.themeBg ? {
      num: String(Number(entry.dataset.entry) + 1).padStart(2, '0'),
      title: entry.querySelector('h3')?.textContent?.trim() || '',
      sub: entry.dataset.themeSub || entry.querySelector('.work-domain')?.textContent?.trim() || '',
      bg: entry.dataset.themeBg,
      accent: entry.dataset.themeAccent || '#facc15',
    } : null;
    // Palette actions can activate a link several chapters away.
    const rect = link.getBoundingClientRect();
    const visible = rect.bottom > mast.offsetHeight && rect.top < innerHeight;
    const entryOrigin = {
      slug, preview: link.classList.contains('plate-link'),
      scrollY: visible ? Math.round(scrollY) : null, width: innerWidth, height: innerHeight,
      motion: document.documentElement.dataset.motion,
      pinned: Boolean(document.querySelector('.has-laptop')),
    };
    history.replaceState({
      ...history.state,
      noLaptop: entryOrigin.motion === 'on' && !entryOrigin.pinned,
      workOrigin: visible ? entryOrigin : null,
    }, '');
    window.PortfolioTransition.navigateTo(link.href, {
      entryOrigin,
      themeKey: slug, theme, from: 'home', source: entry?.querySelector('.plate-art'),
    });
  });
}

// Chapter navigation and focus management.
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

  function chapterAnchor(name) {
    return document.querySelector({
      portrait:'.portrait', work:'.work-head', notebook:'.stamp-stage',
      certificates:'.cert-base', contact:'.contact-seal'
    }[name] || '.portrait');
  }

  function nearestSection() {
    const sections = indexDests.map(link => ({
      name: link.dataset.dest,
      el: document.getElementById(link.hash.slice(1)),
    }));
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
      const current = item.dataset.dest === destName;
      if (current) item.setAttribute('aria-current','location');
      else item.removeAttribute('aria-current');
    });
  }

  let hotEl = null;

  function setHoverFocus(destEl) {
    if (destEl === hotEl) return;
    hotEl?.classList.remove('is-hot');
    hotEl = destEl;
    hotEl?.classList.add('is-hot');
    window.PortfolioNavFX?.setChapter(hotEl?.dataset.dest || activeChapter);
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

  function openIndex(loaded = false) {
    if (indexOpen) return;
    if (!loaded && !window.PortfolioNavFX && window.PortfolioLoadInteractive) {
      window.PortfolioLoadInteractive(() => openIndex(true));
      return;
    }
    indexOpen = true;
    syncCurrentChapter(nearestSection());
    setHoverFocus(null);
    indexTrigger.setAttribute('aria-expanded', 'true');
    indexPanel.hidden = false;
    syncModalState(true);
    indexPanel.focus({ preventScroll: true });
    const animate = window.PortfolioMotion?.openIndex;
    if (animate) {
      animate(activeChapter, () => {
        if (!indexOpen) return;
        window.PortfolioScenes.setCovered(true);
      }, chapterAnchor(activeChapter));
    } else {
      window.PortfolioScenes.setCovered(true);
    }
  }

  function closeIndex({ returnFocus = true, scrollTarget = null, onClosed } = {}) {
    if (!indexOpen) return;
    indexOpen = false;
    window.PortfolioScenes.setCovered(false);
    mast?.classList.remove('is-index-open');
    bgLandmarks.forEach((el) => { el.inert = false; });
    if (scrollTarget) {
      window.PortfolioMotion?.indexClosed?.();
      const fragment = '#' + scrollTarget.id;
      if (location.hash !== fragment) history.pushState(null, '', fragment);
      scrollTarget.tabIndex = -1;
      scrollTarget.focus({ preventScroll: true });
      if (window.PortfolioMotion) window.PortfolioMotion.scrollToElement(scrollTarget, true, true);
      else scrollTarget.scrollIntoView();
    }
    const animateClose = window.PortfolioMotion?.closeIndex;
    const done = () => {
      finishClose(returnFocus);
      onClosed?.();
    };
    const destination = indexDests.find(link=>link.hash==='#'+scrollTarget?.id)?.dataset.dest;
    if (animateClose) animateClose(done,
      destination, chapterAnchor(destination || activeChapter));
    else done();
  }

  indexTrigger.addEventListener('click', () => {
    if (indexOpen) closeIndex();
    else openIndex();
  });
  indexClose.addEventListener('click', () => closeIndex({ returnFocus: true }));

  indexList?.addEventListener('pointerleave', () => {
    if (indexOpen) setHoverFocus(indexList.querySelector('.index-dest:focus-visible'));
  });
  indexList?.addEventListener('focusout', e => {
    if (indexOpen && !indexList.contains(e.relatedTarget)) setHoverFocus(null);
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
      if (indexOpen && e.pointerType === 'mouse') setHoverFocus(dest);
    });
    dest.addEventListener('pointerdown', () => setHoverFocus(dest));
    dest.addEventListener('pointercancel', () => setHoverFocus(null));
    dest.addEventListener('focus', () => {
      if (dest.matches(':focus-visible')) setHoverFocus(dest);
    });
    dest.addEventListener('click', handleNavClick(dest));
  });

  const cmdkTrigger = indexPanel.querySelector('.cmdk-trigger');
  cmdkTrigger?.addEventListener('click', () => {
    closeIndex({ onClosed: () => {
      const open = () => window.PortfolioFun?.openPalette?.();
      if (window.PortfolioFun) open();
      else window.PortfolioLoadInteractive?.(open);
    } });
  });

  document.addEventListener('keydown', (e) => {
    if (!indexOpen || e.defaultPrevented) return;
    if (cmdkTrigger && (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'))) {
      e.preventDefault();
      cmdkTrigger.click();
      return;
    }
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
      if (e.shiftKey && (document.activeElement === first || document.activeElement === indexPanel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}

// Theme follows the section beneath the masthead, including with motion off.
if (mast) {
  const sections = Array.from(document.querySelectorAll('main [data-nav-theme]'));
  let observer;
  function watchMast() {
    observer?.disconnect();
    const edge = mast.offsetHeight + 1;
    const bottom = Math.max(0, innerHeight - edge - 2);
    observer = new IntersectionObserver(entries => {
      const hit = entries.find(entry => entry.isIntersecting && entry.intersectionRect.height > 0);
      if (hit) mast.dataset.navTheme = hit.target.dataset.navTheme;
    }, { rootMargin: '-' + edge + 'px 0px -' + bottom + 'px 0px' });
    sections.forEach(section => observer.observe(section));
  }
  new ResizeObserver(watchMast).observe(mast);
  window.addEventListener('resize', watchMast);
}

// Profile tabs and KL sculpture.
const notebookSpread = document.querySelector('.notebook-spread');
const stampStage = document.querySelector('.stamp-stage');
const stampTabs = [...document.querySelectorAll('.stamp-tab')];
const notebookSheets = [...document.querySelectorAll('.notebook-deck .sheet')];

if (notebookSpread && stampTabs.length && notebookSheets.length) {
  let activeNotebook = 0;
  let stampInstance = null;

  notebookSheets.forEach((sheet, i) => {
    sheet.setAttribute('role', 'tabpanel');
    sheet.setAttribute('aria-labelledby', stampTabs[i].id);
  });

  function selectNotebook(idx, { syncStamp = true, force = false } = {}) {
    if (!force && idx === activeNotebook) return;
    const prev = activeNotebook;
    const keepFocus = stampTabs.includes(document.activeElement) ||
      notebookSheets[prev].contains(document.activeElement);
    activeNotebook = idx;
    notebookSpread.dataset.activeSheet = String(idx);
    window.PortfolioInstrument.select(idx);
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
    if (keepFocus) stampTabs[idx].focus({preventScroll:true});
    if (syncStamp) stampInstance?.select(idx, !force);
    window.PortfolioNotebookFX?.onSelect?.(idx);
    if (!force && prev !== idx) {
      window.PortfolioMotion?.swapNotebookSheet?.(notebookSheets[prev], notebookSheets[idx]);
    }
  }

  function goToSheet(idx, syncStamp = true) {
    if (!window.PortfolioReel.go(idx)) selectNotebook(idx, {syncStamp});
  }

  stampTabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      goToSheet(i);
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
      stampTabs[dest].focus({preventScroll:true});
      goToSheet(dest);
    });
  });

  function mountStamp() {
    if (stampInstance || !window.createKLStamp) return stampInstance;
    stampInstance = window.createKLStamp(stampStage, {
      onSelect(idx) {
        goToSheet(idx, false);
      },
      onPart(idx, part) {
        const attr = idx === 1 ? 'data-tier' : 'data-cluster';
        notebookSheets[idx].querySelector('button[' + attr + '="' + part + '"]')?.click();
      },
      onTelemetry(info) {
        window.PortfolioInstrument.telemetry(info);
        window.PortfolioNotebookFX?.onTelemetry?.(info);
      },
    });
    window.PortfolioStamp = stampInstance;
    const motionAttr = document.documentElement.dataset.motion;
    if (motionAttr) stampInstance?.enableMotion?.(motionAttr !== 'off');
    stampInstance?.select?.(activeNotebook, false);
    stampInstance?.scrub?.(window.PortfolioInstrument.state.progress);
    window.PortfolioArchive.syncStamp();
    const selected = notebookSheets[activeNotebook].querySelector('.domain-row.is-active');
    if (selected) stampInstance?.setFocusTier(selected.dataset.tier ?? selected.dataset.cluster);
    return stampInstance;
  }

  window.PortfolioScenes.whenNear(stampStage, mountStamp);
  let spreadHeight;
  new ResizeObserver(([entry]) => {
    window.PortfolioMotion?.moveStampTab?.(stampTabs[activeNotebook]);
    const height = Math.round(entry.contentRect.height);
    if (spreadHeight !== undefined && height !== spreadHeight) window.ScrollTrigger?.refresh(true);
    spreadHeight = height;
  }).observe(notebookSpread);
  selectNotebook(0, { syncStamp: true, force: true });
  window.PortfolioReel.bind(selectNotebook);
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

  function focusOrigin(idx, origin) {
    const entry = workEntries[idx];
    if (!entry) return;
    // In landscape the illustration and title may be a full screen apart.
    const selectors = origin?.preview ? ['.plate-link', '.project-link'] : ['.project-link', '.plate-link'];
    for (const selector of selectors) {
      const link = entry.querySelector(selector);
      const rect = link?.getBoundingClientRect();
      if (rect && rect.bottom > mast.offsetHeight && rect.top < innerHeight) {
        link.focus({ preventScroll: true });
        break;
      }
    }
  }

  // Native Back owns the scroll offset but can lose focus after a full reload.
  window.addEventListener('pageshow', event => {
    const origin = history.state?.workOrigin;
    if (!origin || (!event.persisted && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward')) return;
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) {
        focusOrigin(workEntries.findIndex(entry => entry.dataset.slug === origin.slug), origin);
      }
    });
  });

  // Restore the original position once, then let the visitor take over.
  // A slow font or image load must not pull the page back after a new gesture.
  applyWorkSelection(0);
  window.PortfolioTransition?.revealArrival?.((token) => {
    if (!token) return;
    const origin = token.entryOrigin;
    const exact = Number.isFinite(origin?.scrollY) && origin.width === innerWidth &&
      origin.height === innerHeight && origin.motion === document.documentElement.dataset.motion &&
      origin.pinned === Boolean(document.querySelector('.has-laptop'));
    const idx = workEntries.findIndex(entry => entry.dataset.slug === token.returnSlug);
    if (idx < 0) return;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    applyWorkSelection(idx);
    const restore = () => {
      if (exact) window.PortfolioMotion?.scrollToY(origin.scrollY);
      else window.PortfolioMotion?.scrollToWork(idx, false);
    };
    restore();
    // The deferred script can precede the first layout of the destination.
    const restored = scrollY;
    requestAnimationFrame(() => {
      if (scrollY !== restored || document.activeElement !== document.body) return;
      if (!exact) restore();
      focusOrigin(idx, origin);
    });
  }, window.PortfolioScenes.arrived);
}

// Copy email + ping ripple pulse; closing seal interactive pulse.
const copy = document.querySelector('.copy');
if (copy && navigator.clipboard?.writeText) {
  copy.hidden = false;
  const label = copy.querySelector('span');
  let reset;
  copy.addEventListener('click', async () => {
    clearTimeout(reset);
    const email = document.querySelector('.contact-main .email span');
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      copy.classList.add('is-copied');
      label.textContent = 'Copied';
      window.PortfolioMotion?.ping?.(copy);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(email);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      label.textContent = 'Email selected';
    }
    reset = setTimeout(() => {
      copy.classList.remove('is-copied');
      label.textContent = 'Copy email';
    }, 2400);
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
          window.PortfolioMotion?.syncInteractive?.();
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
    window.PortfolioScenes.whenStill(loadInteractive);
    window.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || window.PortfolioFun || document.documentElement.classList.contains('cert-lb-open')) return;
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
    if (belowStarted) return;
    belowStarted = true;
    const s = document.createElement('script');
    s.src = belowSrc;
    s.onload = () => window.PortfolioMotion?.syncBelowFold?.();
    document.head.append(s);
  }
  // A continuous scroll can skip all idle periods between the intro and
  // the gallery. Fetch controls by the time Profile approaches in that case.
  if (location.hash === '#certificates') loadBelowFold();
  else {
    const nearby = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      nearby.disconnect();
      loadBelowFold();
    }, { rootMargin:'800px 0px' });
    nearby.observe(stampStage);
    window.PortfolioScenes.whenStill(() => {
      nearby.disconnect();
      loadBelowFold();
    });
  }
})();

// Bind before the first tap, even on a slow connection.
function initLocation() {
  const loc = document.querySelector('.location');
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
    loc.disabled = false;
    loc.addEventListener('click', () => {
      mode = (mode + 1) % 3;
      syncLoc();
    });
  }
}
initLocation();
