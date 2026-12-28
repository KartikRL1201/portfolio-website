// A three-stop escapement. Native scroll carries the page through the
// excess copy on each leaf, then winds the dial to release the next one.
(() => {
  const $ = s => document.querySelector(s);
  const track = $('.notebook-track');
  const pin = $('.notebook-pin');
  const heading = $('.profile-heading');
  const deck = $('.notebook-deck');
  const instrument = $('.notebook-left');
  const stage = $('.stamp-stage');
  const tabs = [...document.querySelectorAll('.stamp-tab')];
  const pages = [...deck.querySelectorAll('.sheet')];
  const hand = $('.reel-hand');
  const clamp = (x, max) => Math.max(0,Math.min(max,x));
  const camera = { lift:0, balance:0 };
  let stops = [0,0,0], overflow = [0,0], turns, top, travel = 0;
  let active = false, select, rise, refresh, lastWinding;
  let index = 0, pan = 0, shift = 0, trackY = 0;
  let parked = Infinity, balance = 0, compact, sideBySide;
  let recordReturn, recordFrame;

  function offset(el) {
    let y = 0;
    while (el && el !== pin) {
      y += el.offsetTop;
      el = el.offsetParent;
    }
    return y;
  }
  // Both ends of the sticky travel remain fixed in document coordinates,
  // even while refreshing halfway through a change of instrument.
  function stageY(exit = false) {
    if (!active) return stage.getBoundingClientRect().top + scrollY;
    return track.getBoundingClientRect().top + scrollY + offset(stage) + (exit ? travel : 0);
  }
  function measure() {
    const header = $('.mast').offsetHeight;
    const h = innerHeight - header;
    compact = innerWidth <= 1020;
    sideBySide = compact && offset(deck) < offset(stage) + stage.offsetHeight;
    const available = h - offset(deck) - (compact ? 18 : h*.018);
    parked = compact ? Infinity : Math.max(0,offset(stage)-Math.max(12,(h-stage.offsetHeight)*.5));
    overflow = pages.slice(0,2).map(page => {
      const excess = Math.max(0,Math.ceil(page.offsetHeight-available));
      if (compact) return excess;
      return excess > heading.offsetHeight*.5 ? Math.max(excess,heading.offsetTop+heading.offsetHeight+8) : excess;
    });
    // A tall leaf already has a natural reading interval. Shorten its
    // turn so the next instrument arrives while the swipe is still moving.
    turns = overflow.map(distance => compact
      ? Math.round(Math.max(210, Math.min(465,h*.56)-distance*.48))
      : Math.round(Math.min(710,Math.max(270,h*.84-distance*.85))));
    const build = overflow[0]+turns[0];
    stops = [0,build,build+overflow[1]+turns[1]];
    travel = stops[2];
    track.style.setProperty('--travel',travel+'px');
    track.style.setProperty('--profile-top',header+'px');
    top = track.getBoundingClientRect().top + scrollY - header;
  }

  function position() {
    const y = camera.lift-pan;
    pin.style.transform = y ? 'translate3d(0,'+y+'px,0)' : '';
    // Keep the title and tabs in place while the longer sheets scroll.
    // The final sheet releases the entire group to the Credentials turn.
    const reading = compact && y < 0;
    pin.classList.toggle('is-reading',reading);
    heading.style.translate = reading ? '0 '+(-y)+'px' : '';
    // In landscape, keep the instrument beside the moving text.
    balance = sideBySide ? -y : camera.balance + (index === 0 ? Math.max(0,pan-parked) : 0);
    instrument.style.translate = balance ? '0 '+balance+'px' : '';
    shift = y + balance + trackY;
  }

  function sync() {
    if (!active) return;
    const x = clamp(scrollY-top,travel);
    trackY = x;
    // A tab jump lands inside its reading interval, with room on either
    // side. Large trackpad flicks resolve directly to the correct stop.
    const next = x < stops[1]-.30*turns[0] ? 0 : x < stops[2]-.30*turns[1] ? 1 : 2;
    const changed = next !== index;
    const oldY = camera.lift-pan;
    pan = next === 2 ? 0 : clamp(x-stops[next],overflow[next]);
    if (changed) {
      index = next;
      rise?.kill();
      camera.lift = camera.balance = 0;
      if (scrollY > top-2 && scrollY < top+travel+innerHeight*.5) {
        // Bring the dial back into view when the previous page was taller
        // than its frame. The returning paper pivots about its own axle.
        camera.lift = compact ? oldY+pan : Math.max(-innerHeight*.27,Math.min(innerHeight*.27,oldY+pan));
        camera.balance = balance - (index === 0 ? Math.max(0,pan-parked) : 0);
        if (camera.lift || camera.balance) rise = gsap.to(camera,{
          lift:0, balance:0, duration:compact ? .38 : .55, ease:'power3.out', onUpdate:position,
        });
      }
      select?.(next);
    }
    position();
    const slot = x < stops[1] ? 0 : 1;
    const winding = slot+(x-stops[slot])/(stops[slot+1]-stops[slot]);
    if (winding !== lastWinding) {
      lastWinding = winding;
      hand.setAttribute('transform','rotate('+((winding-1)*120)+')');
      tabs[1].style.setProperty('--wind',clamp(winding,1));
      tabs[2].style.setProperty('--wind',clamp(winding-1,1));
    }
  }

  function go(i) {
    if (!active) return false;
    window.PortfolioMotion.scrollToY(top+stops[i]);
    sync();
    return true;
  }

  // Follow the hinge as it opens, keeping the summary reachable on a
  // short phone. A second click reverses the move from this exact frame.
  function frameRecord(opening) {
    if (!active || index !== 0) return;
    cancelAnimationFrame(recordFrame);
    if (opening && !$('.academic-record').open) {
      recordReturn = pan;
      if (scrollY > top+pan+1) window.PortfolioMotion.scrollToY(top+pan);
    }
    recordFrame = requestAnimationFrame(() => {
      if (!active || index !== 0) return;
      if (opening) {
        ScrollTrigger.refresh();
        const inset = compact ? heading.offsetTop + heading.offsetHeight + 12 : 16;
        const limit = Math.min(overflow[0],offset($('.academic-record summary'))-inset);
        window.PortfolioMotion.scrollToY(top+Math.max(0,limit),.72);
      } else {
        window.PortfolioMotion.scrollToY(top+(recordReturn || 0),.48);
      }
    });
  }

  function mount() {
    active = true;
    track.dataset.reel = '';
    measure();
    const trigger = ScrollTrigger.create({
      start: () => track.getBoundingClientRect().top+scrollY-$('.mast').offsetHeight,
      end: () => '+='+travel,
      refreshPriority: -1,
      onRefresh(self) { top = self.start; sync(); },
      onUpdate: sync,
    });
    ScrollTrigger.addEventListener('refreshInit',measure);
    // Only the chapter lengths change when a grade sheet unfolds or a
    // narrow skill row expands. Avoid one refresh per animation frame.
    const observer = new ResizeObserver(() => {
      if (refresh) return;
      refresh = requestAnimationFrame(() => {
        refresh = 0;
        const previous = travel;
        const current = stops[index];
        const oldPan = overflow[index];
        const y = scrollY;
        measure();
        if (previous === travel && current === stops[index] && oldPan === overflow[index]) return;
        let move = stops[index]-current;
        // Folding the record can remove hundreds of pixels underneath a
        // reader. Never let that alone send them to the next topic.
        if (oldPan > overflow[index]) move -= Math.max(0,pan-overflow[index]);
        if (move && y > top) window.PortfolioMotion.scrollToY(y+move);
        ScrollTrigger.refresh();
      });
    });
    pages.forEach(page => observer.observe(page));
    sync();
    return () => {
      active = false;
      observer.disconnect();
      cancelAnimationFrame(recordFrame);
      cancelAnimationFrame(refresh);
      refresh = 0;
      rise?.kill();
      trigger.kill();
      ScrollTrigger.removeEventListener('refreshInit',measure);
      camera.lift = camera.balance = balance = pan = shift = travel = 0;
      lastWinding = undefined;
      pin.style.removeProperty('transform');
      pin.classList.remove('is-reading');
      heading.style.removeProperty('translate');
      instrument.style.removeProperty('translate');
      track.style.removeProperty('--travel');
      track.style.removeProperty('--profile-top');
      delete track.dataset.reel;
      hand.removeAttribute('transform');
      tabs.forEach(tab => tab.style.removeProperty('--wind'));
    };
  }

  window.PortfolioReel = {
    mount, go, stageY, frameRecord,
    get shift() { return shift; },
    get stacked() { return compact && !sideBySide; },
    get balance() { return balance; },
    get travel() { return travel; },
    stop(i) { return active ? stops[i] : 0; },
    bind(fn) { select = fn; if (active) select(index); },
  };
})();
