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

  // The orbit runs down the outside of each illustration and changes sides
  // in the space between projects. Each bend is a separate, shallow SVG so
  // moving the point never requires repainting a page-sized drawing.
  function throughProjects(track, marker, heading) {
    const rows = [...document.querySelectorAll('.work-entry')];
    const stamp = document.querySelector('.stamp-stage');
    const gallery = document.querySelector('.cert-gallery');
    const seal = document.querySelector('.contact-seal');
    const bead = seal?.querySelector('.contact-bead');
    if (!rows.length || !stamp || !gallery || !bead) return () => {};
    const layer = document.createElement('div');
    layer.className = 'work-orbit';
    track.after(layer);
    const legs = [];
    let origin, handoff, atStamp, middle, atSeal;

    // A leg uses one cubic for both the printed line and the travelling
    // point. Extra contours only fan out where the line crosses the page.
    function leg(start, end, points, fan = 0) {
      const [x, y, a, b, c, d, u, v] = points;
      const svg = document.createElementNS(ns, 'svg');
      const top = Math.min(y, v);
      svg.style.top = top + 'px';
      svg.style.height = Math.abs(v - y) + 'px';
      function stroke(group, offset) {
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', ['M', x, y - top, 'C', a, b - top + offset,
          c, d - top - offset, u, v - top].join(' '));
        group.append(path);
      }
      let contours;
      if (fan) {
        contours = document.createElementNS(ns, 'g');
        for (let i = 1; i <= 14; i++) {
          stroke(contours, i * fan / 14);
          stroke(contours, -i * fan / 14);
        }
        svg.append(contours);
      }
      stroke(svg, 0);
      layer.append(svg);
      legs.push({ start, end, points, contours });
    }

    function measure(self) {
      const base = track.getBoundingClientRect();
      const margin = heading.getBoundingClientRect().left - base.left;
      const entries = rows.map(row => row.getBoundingClientRect());
      const target = stamp.getBoundingClientRect();
      const cards = gallery.getBoundingClientRect();
      const contact = seal.getBoundingClientRect();
      const closing = document.querySelector('.contact-band').getBoundingClientRect().top - base.top;
      const edge = Math.max(10, margin * .45);
      const w = base.width;
      const last = entries[entries.length - 1];
      const seam = document.querySelector('.work-band').getBoundingClientRect().bottom - base.top;
      const radius = Math.min(target.height, target.width) * .39;
      const cx = target.left - base.left + target.width / 2;
      const cy = target.top - base.top + target.height / 2;
      origin = [margin, base.height * .88];
      layer.replaceChildren();
      legs.length = 0;
      let x = edge, y = entries[0].top - base.top, at = y;
      leg(origin[1], at, [...origin, edge, origin[1], edge, origin[1] + 24, x, y]);

      for (let i = 1; i < entries.length; i++) {
        const bottom = entries[i - 1].bottom - base.top;
        const gap = entries[i].top - base.top - bottom;
        const next = i % 2 ? w - edge : edge;
        const bend = gap * .55;
        // Give the crossing more scroll distance than its vertical height.
        const lead = Math.min(gap * .85, entries[i - 1].height * .3, entries[i].height * .3);
        leg(at, bottom - lead, [x, y, x, y + 36, x, bottom - bend - 36, x, bottom - bend]);
        y = bottom + gap + bend;
        at = bottom + gap + lead;
        leg(bottom - lead, at, [x, bottom - bend, x, bottom + gap * 1.7,
          next, bottom - gap * .7, next, y], gap * .55);
        x = next;
      }

      // Approach the sculpture from the left, beneath the Profile title,
      // even when a catalog edit leaves the last illustration on the right.
      const bottom = last.bottom - base.top;
      if (entries.length % 2 === 0) {
        leg(at, bottom, [x, y, x, y + 36, x, bottom - 36, x, bottom]);
        at = y = seam;
        leg(bottom, at, [x, bottom, x, at, edge, bottom, edge, y], (seam - bottom) * .22);
      }
      const turn = cy - radius * .82;
      leg(at, turn, [edge, y, edge, y + (turn - y) / 3, edge, turn - (turn - y) / 3, edge, turn]);
      const dock = cx - radius;
      const elbow = (edge + dock) / 2;
      leg(turn, cy, [edge, turn, edge, cy - 18, elbow, cy - 18, dock, cy - 18]);
      const exit = cy + radius;
      leg(cy, exit, [dock, cy + 18, elbow, cy + 18, edge, cy + 18, edge, exit]);

      // Stay outside the fanned scans and the controls on the stacked layout.
      // Cross the paper edge below the last credential, then join the actual
      // orbit at its right-hand tip (48% radius, tilted by -22 degrees).
      const padding = closing - (cards.bottom - base.top);
      const fold = closing - padding * .32;
      const span = padding * .58;
      const right = w - edge;
      const angle = -22 * Math.PI / 180;
      const rx = contact.width * .48;
      const tip = contact.left - base.left + contact.width / 2 + rx * Math.cos(angle);
      handoff = contact.top - base.top + contact.height / 2 + rx * Math.sin(angle);
      const straight = (fold - span - exit) / 3;
      leg(exit, fold - span, [edge, exit, edge, exit + straight, edge, exit + straight * 2, edge, fold - span]);
      leg(fold - span, fold + span, [edge, fold - span, edge, fold + span, right, fold - span, right, fold + span], span * .7);
      leg(fold + span, handoff, [right, fold + span, right, handoff - 90, tip - 24, handoff - 60, tip, handoff]);

      // Keep the point near the middle of the viewport as each section
      // passes. Reserve the last part of the scroll for the closing orbit.
      const travel = self.end - self.start;
      atStamp = cy;
      middle = cy - innerHeight * .32;
      atSeal = Math.min(travel - 120, handoff - innerHeight * .32);
    }

    function paint(self) {
      if (!legs.length) return;
      const scroll = self.progress * (self.end - self.start);
      const position = scroll < middle
        ? origin[1] + (atStamp - origin[1]) * scroll / middle
        : atStamp + (handoff - atStamp) * Math.min(1, (scroll - middle) / (atSeal - middle));
      for (const part of legs) {
        const t = Math.max(0, Math.min(1, (position - part.start) / (part.end - part.start)));
        if (part.t === t) continue;
        part.t = t;
        // A crest of colour follows the point without distorting its path.
        if (part.contours) part.contours.style.opacity = .18 + .82 * Math.sin(Math.PI * t);
      }
      const { points, t } = legs.find(part => position <= part.end) || legs[legs.length - 1];
      const s = 1 - t;
      const axis = i => s ** 3 * points[i] + 3 * s * s * t * points[i + 2] +
        3 * s * t * t * points[i + 4] + t ** 3 * points[i + 6];
      marker.style.translate = (axis(0) - origin[0]) + 'px ' + (axis(1) - origin[1]) + 'px';
      const size = Math.min(1, Math.abs(position - atStamp) / 30);
      marker.style.clipPath = size < 1 ? 'circle(' + size * 10 + 'px)' : '';
      const landed = scroll >= atSeal;
      marker.style.visibility = landed ? 'hidden' : '';
      bead.style.visibility = landed ? '' : 'hidden';
      if (landed) bead.style.offsetDistance = 50 * (scroll - atSeal) / (self.end - self.start - atSeal) + '%';
    }

    ScrollTrigger.create({
      trigger: track, start: 'top 18%', end: 'max',
      onRefresh(self) { measure(self); paint(self); },
      onUpdate: paint,
    });
    // Different certificate titles change the height of the phone layout.
    let previousHeight;
    const observer = new ResizeObserver(([entry]) => {
      const height = entry.contentRect.height;
      if (previousHeight !== undefined && previousHeight !== height) ScrollTrigger.refresh(true);
      previousHeight = height;
    });
    observer.observe(gallery);
    return () => {
      observer.disconnect();
      layer.remove();
      bead.style.removeProperty('visibility');
      bead.style.removeProperty('offset-distance');
      marker.style.removeProperty('visibility');
      marker.style.removeProperty('translate');
      marker.style.removeProperty('clip-path');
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

    const release = throughProjects(track, marker, heading);
    return () => {
      release();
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
