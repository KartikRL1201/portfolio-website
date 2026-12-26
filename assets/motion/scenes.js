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
    let nearby = false;
    const activate = () => {
      if (!nearby || document.documentElement.dataset.motion !== 'on') return;
      observer.disconnect();
      mount();
    };
    // Passing through Profile on the way to Contact needs no 3D scene.
    let dwell;
    const observer = new IntersectionObserver(([entry]) => {
      nearby = entry.isIntersecting;
      clearTimeout(dwell);
      if (nearby) dwell = setTimeout(() => whenStill(activate), 500);
    }, { rootMargin: '120px' });
    observer.observe(stage);
    return () => { if (nearby) whenStill(activate); };
  }

  window.PortfolioScenes = { whenNear, whenStill, noteScroll, moving };
})();
