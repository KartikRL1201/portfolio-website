// Scroll in either direction along the same drawing, including after a resize.
(() => {
  const ns = 'http://www.w3.org/2000/svg';

  function traceWork(arc, bead, orbit, plotOrbit) {
    const track = document.querySelector('.orbit-path');
    const line = track.querySelector('path');
    const marker = document.querySelector('.work-satellite');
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
      if (arc.closest('.is-projecting')) return;
      const bounds = track.getBoundingClientRect();
      const departure = arc.getPointAtLength(arc.getTotalLength() * .99);
      const point = new DOMPoint(departure.x, departure.y).matrixTransform(arc.getScreenCTM());
      const x = point.x - bounds.left, y = point.y - bounds.top;
      const w = bounds.width, h = bounds.height;
      // Stay in the outer gutter until we have passed the intro controls.
      const edge = w * .978;
      track.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      line.setAttribute('d', [
        'M', x, y,
        'C', edge, y * .89, edge, y * .46, edge, -12,
        'C', edge, h * .56, w * .38, h * .9, w * .06, h * .88,
      ].join(' '));
      const length = line.getTotalLength();
      for (let i = 0; i <= steps; i++) points[i] = line.getPointAtLength(length * i / steps);
      draw();
    }
    // The opening temporarily projects the portrait into the laptop bezel.
    window.addEventListener('portfolio:opened', measure);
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
      window.removeEventListener('portfolio:opened', measure);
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

  window.PortfolioContinuity = { traceWork, paperEdge };
})();
