// Delay nonessential scene setup until navigation settles.
(() => {

  // Run one setup job per idle period. An intervening gesture or section jump
  // postpones it, even if the browser had already scheduled the callback.
  const jobs = new Set();
  let scheduled = false;
  let quietAfter = 0;
  function noteScroll() { quietAfter = performance.now() + 160; }
  function moving() { return performance.now() < quietAfter; }
  window.addEventListener('scroll', noteScroll, { passive: true });
  window.addEventListener('wheel', noteScroll, { passive: true });

  function schedule() {
    if (scheduled || !jobs.size) return;
    scheduled = true;
    const run = () => {
      scheduled = false;
      if (!moving()) {
        const job = jobs.values().next().value;
        jobs.delete(job);
        job();
      }
      schedule();
    };
    if (moving()) {
      setTimeout(run, 170);
    } else if (window.requestIdleCallback) {
      requestIdleCallback(run, { timeout: 500 });
    } else {
      setTimeout(run, 32);
    }
  }

  function whenStill(job) {
    jobs.add(job);
    schedule();
  }

  function whenNear(stage, mount) {
    // Warm the Profile during a pause in the intro. If the visitor keeps
    // scrolling, start during Work even when there is no idle interval.
    let mounted = false;
    const activate = () => {
      if (mounted || document.documentElement.dataset.motion !== 'on') return;
      mounted = true;
      clearTimeout(warmup);
      observer.disconnect();
      preference.disconnect();
      mount();
    };
    const warmup = setTimeout(() => whenStill(activate), 900);
    const observer = new IntersectionObserver(([entry]) => {
      // The laptop pin can briefly place Profile inside the margin before
      // the initial layout settles. Leave the GPU to the intro in that case.
      if (entry.isIntersecting && (scrollY || entry.boundingClientRect.top < innerHeight)) activate();
    }, { rootMargin: Math.max(1800, innerHeight * 2.5) + 'px 0px' });
    // A system preference change can enable motion after both the initial
    // idle period and the observer's first notification have passed.
    const preference = new MutationObserver(changes => {
      if (!changes.some(c => c.oldValue === 'off') || document.documentElement.dataset.motion !== 'on') return;
      const box = stage.getBoundingClientRect();
      if (box.top < innerHeight * 3 && box.bottom > -innerHeight * 3) activate();
      else whenStill(activate);
    });
    preference.observe(document.documentElement, { attributeOldValue:true, attributeFilter:['data-motion'] });
    observer.observe(stage);
    if (location.hash === '#notebook' || location.hash === '#certificates') activate();
  }

  window.PortfolioScenes = { whenNear, whenStill, noteScroll, moving };
})();
