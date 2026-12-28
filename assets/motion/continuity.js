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
    const lab = document.querySelector('#assembly');
    const baseplate = document.querySelector('.cert-base');
    const gallery = document.querySelector('.cert-gallery');
    const seal = document.querySelector('.contact-seal');
    const bead = seal?.querySelector('.contact-bead');
    const contactBand = document.querySelector('.contact-band');
    if (!rows.length || !lab || !baseplate || !gallery || !bead || !contactBand) return () => {};
    const layer = document.createElement('div');
    layer.className = 'work-orbit';
    track.after(layer);
    const legs = [];
    let origin, handoff, gather, resume, atSeal, liftOff, touchDown;
    let previousLayout = [];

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
      const spindle = baseplate.getBoundingClientRect();
      const cards = gallery.getBoundingClientRect();
      const contact = seal.getBoundingClientRect();
      const closing = contactBand.getBoundingClientRect().top - base.top;
      const edge = Math.max(10, margin * .45);
      const w = base.width;
      const seam = lab.getBoundingClientRect().top - base.top;

      // ScrollTrigger can refresh several times during startup. Reuse the
      // paths for the same layout, even when the scroll limits have changed.
      const layout = [margin, w, base.height, seam, closing,
        spindle.top - base.top, spindle.left - base.left, spindle.width, spindle.height,
        cards.bottom - base.top, contact.top - base.top, contact.left - base.left,
        contact.width, contact.height,
        ...entries.flatMap(r => [r.top - base.top, r.bottom - base.top])];
      const unchanged = layout.every((value, i) => Math.abs(value - previousLayout[i]) < .05);
      if (!unchanged) {
        previousLayout = layout;
        buildLegs();
      }

      // Keep the point near the middle of the viewport as each section
      // passes. Reserve the last part of the scroll for the closing orbit.
      const travel = self.end - self.start;
      liftOff = gather - innerHeight*.48;
      atSeal = Math.min(travel-120,handoff-innerHeight*.32);
      touchDown = Math.min(atSeal-120,resume-innerHeight*.32);

      function buildLegs() {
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

        // The project line winds into the particle field. While the bezel
        // is the moving object, the original satellite stays off the page.
        gather = seam;
        leg(at, gather, [x,y,x,seam-30,w*.5,seam-100,w*.5,seam],32);

        // A gold tick leaves the turntable, clearing the scan buttons on its
        // way to the closing KL. The two tracks never overlap the Profile.
        resume = spindle.top - base.top + spindle.height*.5;
        const lead = spindle.left - base.left + spindle.width*.05;
        const exit = Math.max(resume+20,cards.bottom-base.top);
        leg(resume,exit,[lead,resume,lead-60,resume,edge,resume,edge,exit]);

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
      }
    }

    function paint(self) {
      if (!legs.length) return;
      const scroll = self.progress * (self.end - self.start);
      const position = scroll < liftOff
        ? origin[1] + (gather-origin[1])*scroll/liftOff
        : resume + (handoff-resume)*Math.max(0,Math.min(1,(scroll-touchDown)/(atSeal-touchDown)));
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
      const size = Math.min(1,Math.abs(position - gather)/30,Math.abs(position - resume)/30);
      marker.style.clipPath = size < 1 ? 'circle(' + size * 10 + 'px)' : '';
      const landed = scroll >= atSeal;
      marker.style.visibility = landed || (scroll>=liftOff && scroll<=touchDown) ? 'hidden' : '';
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

  // Read SVG geometry in one pass. Animation and pointer frames then use
  // the same arc-length coordinates without forcing style or layout updates.
  function samplePath(path, steps = 96) {
    const length = path.getTotalLength();
    const points = Array.from({length:steps + 1}, (_,i) => path.getPointAtLength(length*i/steps));
    return progress => interpolate(points, Math.max(0, Math.min(1, progress)) * steps);
  }

  function interpolate(points, index) {
    const start = Math.min(points.length - 2, Math.floor(index));
    const a = points[start], b = points[start + 1], t = index - start;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  // The portrait uses an ellipse. Build its arc-length table from the
  // radii to avoid hundreds of browser path measurements at startup.
  function sampleEllipse(ellipse, steps = 360) {
    const [cx, cy, rx, ry] = ['cx', 'cy', 'rx', 'ry'].map(key => ellipse[key].baseVal.value);
    const points = [];
    let length = 0;
    for (let i = 0; i <= steps; i++) {
      const angle = i * 2 * Math.PI / steps;
      const x = cx + rx * Math.cos(angle), y = cy + ry * Math.sin(angle);
      if (i) length += Math.hypot(x - points[i - 1].x, y - points[i - 1].y);
      points.push({ x, y, length });
    }
    return progress => {
      const distance = Math.max(0, Math.min(1, progress)) * length;
      let low = 0, high = steps;
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (points[middle].length > distance) high = middle;
        else low = middle;
      }
      const start = points[low].length;
      return interpolate(points, low + (distance - start) / (points[high].length - start));
    };
  }

  function traceWork(arc, bead, orbit, plotOrbit, departure) {
    const track = document.querySelector('.orbit-path');
    const line = track.querySelector('path');
    const marker = document.querySelector('.work-satellite');
    const heading = document.querySelector('.work-head');
    const original = [track.getAttribute('viewBox'), line.getAttribute('d')];
    const state = { progress: 0 };
    let pointAt, previousPath;
    function draw() {
      if (!pointAt) return;
      const { x, y } = pointAt(state.progress);
      line.style.strokeDashoffset = String(1 - state.progress);
      marker.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    }
    function measure() {
      if (arc.closest('.is-projecting')) {
        pointAt = null;
        return;
      }
      const bounds = track.getBoundingClientRect();
      const point = new DOMPoint(departure.x, departure.y).matrixTransform(arc.getScreenCTM());
      const x = point.x - bounds.left, y = point.y - bounds.top;
      const w = bounds.width, h = bounds.height;
      const endX = heading.getBoundingClientRect().left - bounds.left;
      if (!w || !h) return;
      // Stay in the outer gutter until we have passed the intro controls.
      const edge = w * .978;
      const path = [
        'M', x, y,
        'C', edge, y * .89, edge, y * .46, edge, -12,
        'C', edge, h * .56, w * .38, h * .9, endX, h * .88,
      ].join(' ');
      if (pointAt && path === previousPath) return;
      previousPath = path;
      track.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      line.setAttribute('d', path);
      pointAt = samplePath(line);
      draw();
    }
    // The opening temporarily projects the portrait into the laptop bezel.
    const measureOnce = () => { if (!pointAt) measure(); };
    window.addEventListener('portfolio:opened', measureOnce);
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

  window.PortfolioContinuity = { coverLinks, traceWork, samplePath, sampleEllipse };
})();
