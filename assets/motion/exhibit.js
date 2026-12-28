// Keep the live demos responsible for selection. These physical layers only
// read their events, and never intercept taps, hover or demo controls.
window.mountExhibit = function mountExhibit() {
  const controller = new AbortController();
  const { signal } = controller;
  const cleanup = [];
  const arrivals = new Map();
  const svgNS = 'http://www.w3.org/2000/svg';
  const spring = 'cubic-bezier(.17,.82,.25,1.18)';

  function listen(el, name, callback) {
    el?.addEventListener(name, callback, { signal });
  }

  function overlay(art, name) {
    const field = document.createElement('div');
    field.className = 'exhibit ' + name;
    field.setAttribute('aria-hidden', 'true');
    art.append(field);
    cleanup.push(() => field.remove());
    return field;
  }

  function play(element, frames, duration, delay = 0) {
    for (const running of element.getAnimations()) running.cancel();
    element.animate(frames, { duration, delay, easing: 'ease-out' });
  }

  function storm(art) {
    // Two sheets of rain move at different speeds. Only their transforms
    // change during a downpour; the mountain canvas never needs repainting.
    const field = overlay(art, 'storm');
    const sheets = [0, 1].map(i => {
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('viewBox', '0 0 900 830');
      svg.setAttribute('preserveAspectRatio', 'none');
      const drops = document.createElementNS(svgNS, 'path');
      let rain = '';
      for (let n = 0; n < (i ? 84 : 270); n++) {
        const x = (n * 271 + i * 67) % 900;
        const y = (n * 331 + 13 * n * n) % 830;
        rain += 'M' + x + ' ' + y + (i ? 'l-7 27' : 'l-3 12');
      }
      drops.setAttribute('d', rain);
      svg.append(drops);
      field.append(svg);
      return svg;
    });
    const wave = document.createElement('div');
    wave.className = 'storm-pulse';
    field.append(wave);
    function shower() {
      sheets.forEach((sheet, i) => {
        play(sheet, [
          { transform: 'translate(9%, -54%)', opacity: 0 },
          { opacity: i ? .7 : .45, offset: .1 },
          { opacity: .42, offset: .72 },
          { transform: 'translate(-3%, 0)', opacity: 0 },
        ], i ? 830 : 1550);
      });
      play(wave, [
        { transform: 'rotate(-13deg) scale(.05)', opacity: 0 },
        { opacity: .85, offset: .12 },
        { transform: 'rotate(-13deg) scale(1.2)', opacity: 0 },
      ], 1120, 220);
    }
    listen(art.closest('figure').querySelector('[data-next-slice]'), 'click', shower);
    listen(art, 'click', shower);
    return shower;
  }

  function keyboard(art) {
    const keyboard = overlay(art, 'key-rig');
    const caps = [];
    function lift(i) {
      caps.forEach((cap, k) => cap.classList.toggle('key-raised', k === i));
    }
    function press(i) {
      if (!caps[i]) return;
      play(caps[i], [
        { transform: 'translateZ(25px) translateY(-18%) rotateY(-12deg)' },
        { transform: 'translateZ(-16px) translateY(16%) rotateX(-14deg)', offset: .23, easing: spring },
        { transform: 'translateZ(66px) translateY(-26%) rotateX(14deg) rotateY(8deg)', offset: .63 },
        {},
      ], 530);
    }
    function enter() {
      caps.forEach((key, i) => play(key, [
        { transform: 'translate3d(' + (i - 1.5) * 65 + '%,65%,100px) rotateX(60deg) rotateZ(-38deg)', opacity: 0, easing: spring },
        { transform: 'translate3d(0,-14%,20px) rotateX(-8deg)', opacity: 1, offset: .64 },
        {},
      ], 740, i * 75));
    }

    function attach() {
      const groups = [...art.querySelectorAll('.layer-art [data-key-index]')];
      if (!groups.length || caps.length) return;
      // Clone only the solid key. The original shadow, hit region and the
      // decoding curve remain on the keyboard plane as the cap lifts away.
      for (const group of groups) {
        const original = group.firstElementChild;
        const ref = original.transform.baseVal.getItem(0).matrix;
        const key = document.createElementNS(svgNS, 'svg');
        key.setAttribute('viewBox', '-70 -70 140 140');
        key.style.left = (ref.e - 70) / 7.8 + '%';
        key.style.top = (ref.f - 70) / 3.7 + '%';
        const cap = original.cloneNode(true);
        cap.setAttribute('transform', original.getAttribute('transform').replace(/^translate\([^)]+\)/, ''));
        cap.querySelectorAll('ellipse').forEach(shadow => shadow.remove());
        key.append(cap);
        keyboard.append(key);
        caps.push(key);
        listen(group, 'click', () => press(Number(group.dataset.keyIndex)));
      }
      art.classList.add('keys-lifted');
      if (visible.has(art)) enter();
    }
    const watch = new MutationObserver(attach);
    watch.observe(art, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-key-index'] });
    cleanup.push(() => { watch.disconnect(); art.classList.remove('keys-lifted'); });
    attach();
    listen(art, 'key:preview', e => lift(e.detail));
    listen(art, 'key:press', e => press(e.detail));
    listen(art, 'pointerleave', () => lift(-1));
    return enter;
  }

  function admissions(art) {
    const desk = overlay(art, 'dispatch');
    const requests = [...art.closest('figure').querySelectorAll('.admit-slip')];
    const papers = requests.map((request, i) => {
      const paper = document.createElement('div');
      const mark = document.createElement('b');
      paper.append(i ? 'B' : 'A', mark);
      desk.append(paper);
      return paper;
    });
    function update() {
      papers.forEach((paper, i) => {
        const outcome = requests[i].dataset.outcome;
        paper.dataset.result = outcome;
        paper.firstElementChild.textContent = outcome === 'queued' ? '…' : outcome === 'assigned' ? '✓' : '×';
      });
    }
    function run() {
      update();
      papers.forEach((paper, i) => {
        const sign = i ? 1 : -1;
        play(paper, [
          { transform: 'translate3d(' + -sign * 235 + '%, -185%, -270px) rotateY(88deg)', opacity: 0 },
          { transform: 'translate3d(' + -sign * 98 + '%, -38%, 70px) rotateZ(' + sign * 20 + 'deg)', opacity: 1, offset: .49, easing: spring },
          {},
        ], 765, i * 100);
        play(paper.firstElementChild, [
          { scale: 3.5, opacity: 0 },
          { scale: .85, opacity: 1, offset: .55 },
          { scale: 1, opacity: 1 },
        ], 360, 470 + i * 100);
      });
    }
    const watch = new MutationObserver(update);
    requests.forEach(request => watch.observe(request, { attributes: true, attributeFilter: ['data-outcome'] }));
    cleanup.push(() => watch.disconnect());
    update();
    listen(art, 'seats:run', run);
    return run;
  }

  const visible = new Set();
  const compact = matchMedia('(max-width:1020px)');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio < .25) visible.delete(entry.target);
      else {
        visible.add(entry.target);
        const arrive = arrivals.get(entry.target);
        if (compact.matches) window.PortfolioScenes.whenStill(arrive);
        else arrive();
      }
    }
  }, { threshold: .25 });
  for (const [name, build] of [['terrain', storm], ['type', keyboard], ['admit', admissions]]) {
    const art = document.querySelector('.work-entry .' + name + '-plate .plate-art');
    if (!art) continue;
    const enter = build(art);
    arrivals.set(art, () => {
      if (visible.has(art) && !controller.signal.aborted) enter();
    });
    observer.observe(art);
    listen(art, 'pointerenter', e => {
      if (e.pointerType === 'mouse' && !window.PortfolioScenes?.moving()) enter();
    });
    listen(art.closest('.work-entry').querySelector('.project-link'), 'focus', enter);
  }
  return () => {
    observer.disconnect();
    controller.abort();
    cleanup.forEach(fn => fn());
  };
};
