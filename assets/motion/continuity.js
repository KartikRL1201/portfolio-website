// Scroll in either direction along the same drawing, including after a resize.
(() => {
  const ns = 'http://www.w3.org/2000/svg';

  // Direct links can cross the entire pin in one scroll update. Transition
  // the real DOM between the measured bezel pose and its normal page layout.
  function coverLinks(cover, gate, pin) {
    let handoff, backdrop;
    function cancel() {
      handoff?.cancel();
      backdrop?.cancel();
      handoff = backdrop = null;
    }
    function cross(opening) {
      const from = cover.style.transform || 'none';
      cancel();
      window.PortfolioMotion.scrollToY(opening ? pin.end : 0);
      const to = cover.style.transform || 'none';
      if (!cover.animate || from === to) return;
      const timing = { duration: 320, easing: 'cubic-bezier(.2,.65,.3,1)' };
      if (opening) backdrop = gate.animate({ visibility: ['visible', 'visible'] }, timing);
      handoff = cover.animate({ transform: [from, to] }, timing);
    }
    return {
      cancel,
      open() { if (scrollY < pin.end) cross(true); },
      home(scroll) {
        const arrive = () => {
          // An interrupted jump belongs to the visitor. Never pull them back.
          if (Math.abs(scrollY - pin.end) <= 1) cross(false);
        };
        if (scrollY > pin.end + 1) scroll(pin.end, { duration: .62, onComplete: arrive });
        else cross(false);
      },
    };
  }

  function traceWork(arc, bead, orbit, plotOrbit) {
    const track = document.querySelector('.orbit-path');
    const line = track.querySelector('path');
    const marker = document.querySelector('.work-satellite');
    const heading = document.querySelector('.work-head');
    const original = [track.getAttribute('viewBox'), line.getAttribute('d')];
    const state = { progress: 0 };
    // Sample geometry only after a resize. Reading an SVG point during a
    // scroll tick can force synchronous layout after other scene transforms.
    const points = [];
    const steps = 96;
    function draw() {
      if (!points.length) return;
      const index = state.progress * steps;
      const start = Math.min(steps - 1, Math.floor(index));
      const a = points[start], b = points[start + 1];
      const x = a.x + (b.x - a.x) * (index - start);
      const y = a.y + (b.y - a.y) * (index - start);
      line.style.strokeDashoffset = String(1 - state.progress);
      marker.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    }
    function measure() {
      if (arc.closest('.is-projecting')) {
        points.length = 0;
        return;
      }
      const bounds = track.getBoundingClientRect();
      const departure = arc.getPointAtLength(arc.getTotalLength() * .99);
      const point = new DOMPoint(departure.x, departure.y).matrixTransform(arc.getScreenCTM());
      const x = point.x - bounds.left, y = point.y - bounds.top;
      const w = bounds.width, h = bounds.height;
      const endX = heading.getBoundingClientRect().left - bounds.left;
      if (!w || !h) return;
      // Stay in the outer gutter until we have passed the intro controls.
      const edge = w * .978;
      track.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      line.setAttribute('d', [
        'M', x, y,
        'C', edge, y * .89, edge, y * .46, edge, -12,
        'C', edge, h * .56, w * .38, h * .9, endX, h * .88,
      ].join(' '));
      const length = line.getTotalLength();
      for (let i = 0; i <= steps; i++) points[i] = line.getPointAtLength(length * i / steps);
      draw();
    }
    // The opening temporarily projects the portrait into the laptop bezel.
    const measureOnce = () => { if (!points.length) measure(); };
    window.addEventListener('portfolio:opened', measureOnce);
    measure();
    gsap.set(marker, { left: 0, top: 0 });
    const sequence = gsap.timeline({
      defaults: { ease: 'none', duration: 1 },
      scrollTrigger: {
        trigger: '.work-band', start: 'top bottom', end: 'top top',
        scrub: true, onRefresh: measure,
      },
    });
    // Move the point between the two sections. Keep the portrait layers
    // available for pointer lean and the tap ripple without also rescaling
    // three transparent canvases on every scroll frame.
    sequence.to('.orbit-depth', { yPercent: 7, duration: 1 }, 0)
      .to(orbit, { travel: .05, duration: .09, onUpdate: plotOrbit }, 0)
      .to(bead, { opacity: 0, duration: .025 }, .075)
      .fromTo(marker, { opacity: 0 }, { opacity: 1, duration: .025 }, .075)
      .to(state, { progress: 1, duration: .73, ease: 'sine.inOut', onUpdate: draw }, .09);

    return () => {
      window.removeEventListener('portfolio:opened', measureOnce);
      track.setAttribute('viewBox', original[0]);
      line.setAttribute('d', original[1]);
      line.style.removeProperty('stroke-dashoffset');
      marker.style.removeProperty('transform');
    };
  }

  // The same quadratic as the paper edge, echoed into the dark side.
  function paperEdge(curve) {
    const onPaper = curve.parentElement.classList.contains('notebook-band');
    const echo = document.createElementNS(ns, 'g');
    echo.setAttribute('fill', 'none');
    echo.setAttribute('stroke', '#7098ff');
    for (let i = 0; i < 9; i++) {
      const line = document.createElementNS(ns, 'path');
      const depth = onPaper ? 160 - i * 23 : 190 + i * 23;
      line.setAttribute('d', 'M0 8 Q' + (onPaper ? 55 : 40) + ' ' + depth + ' 100 6');
      line.setAttribute('vector-effect', 'non-scaling-stroke');
      line.setAttribute('stroke-opacity', String(.68 - i * .067));
      echo.append(line);
    }
    curve.append(echo);
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: curve.parentElement, start: 'top bottom', end: 'top 16%', scrub: true },
    }).fromTo(curve, { scaleY: 1.15 }, { scaleY: 0, duration: 1 }, 0)
      .fromTo(echo, { opacity: 0 }, { opacity: 1, duration: .23 }, 0)
      .to(echo, { opacity: 0, duration: .42 }, .43);
    return () => echo.remove();
  }

  window.PortfolioContinuity = { coverLinks, traceWork, paperEdge };
})();
