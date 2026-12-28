// The iris behind the laptop is sampled at two depths. The camera advances
// through the cached contours without regenerating the wire mesh on scroll.
window.mountLaunch = function mountLaunch(gate) {
  const field = document.createElement('div');
  field.className = 'launch is-asleep';
  field.setAttribute('aria-hidden', 'true');
  const layers = [0, 1].map(() => {
    const plane = document.createElement('div');
    plane.className = 'launch-plane';
    const canvas = document.createElement('canvas');
    plane.append(canvas);
    field.append(plane);
    return { plane, canvas };
  });
  gate.append(field);
  let progress = 1, width = 0, height = 0, frame = 0;
  const tau = 2 * Math.PI;
  const { cos, sin } = Math;

  function draw({ canvas }, near) {
    const context = canvas.getContext('2d');
    if (!context) return;
    const ratio = Math.min(devicePixelRatio, 1.65, 1800 / Math.max(width, height));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.scale(ratio, ratio);
    context.translate(width * .49, height * .52);
    const portrait = width < height;
    const rx = width * (portrait ? .51 : .49);
    const ry = height * (portrait ? .39 : .48);
    let seed = 845 + near;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }

    // Successive cross-sections tilt, buckle and roll around the optical axis.
    const point = (t, a) => {
      const roll = t * 3.5 - .76;
      const scale = .31 + .92 * t;
      const u = a + roll;
      const r = scale * (1 + .19 * cos(2 * a) + .16 * sin(3 * a + t * 4) + .064 * sin(5 * a - t * 2));
      return [rx * (r * cos(u) + .15 * sin(roll)), ry * (r * sin(u) + .12 * cos(roll * 1.25))];
    };
    context.globalCompositeOperation = 'lighter';
    const start = near ? .54 : 0;
    const end = near ? 1 : .54;
    const steps = near ? 42 : 62;
    const contour = (t) => {
      context.beginPath();
      for (let j = 0; j < 210; j++) context.lineTo(...point(t, j * tau / 210));
      context.closePath();
    };
    for (let i = 0; i < steps; i++) {
      const t = start + i / steps * (end - start);
      contour(t);
      context.lineWidth = i % 9 ? .76 : 1.05;
      context.globalAlpha = (.30 + .12 * sin(13 * t)) * (near ? .85 : 1);
      context.strokeStyle = i % 9 ? '#154eff' : '#76baff';
      context.stroke();
    }
    for (let i = 0; i < 104; i++) {
      const a = tau * i / 104;
      context.beginPath();
      for (let j = 0; j <= 38; j++) context.lineTo(...point(start + (end - start) * j / 38, a));
      context.globalAlpha = i % 8 ? .09 : .23;
      context.strokeStyle = '#589bff';
      context.lineWidth = .68;
      context.stroke();
    }
    // Survey lines, nodes and the occasional brass glint on the curved surface.
    for (let i = 0; i < 550; i++) {
      const a = random() * tau;
      const t = start + (end - start) * random();
      const [x, y] = point(t, a);
      const gold = i % 19 === 0;
      const radius = random() ** 5 * (near ? 1.35 : .94) + .32;
      context.globalAlpha = .25 + .72 * random();
      context.fillStyle = gold ? '#ffca3d' : '#9ecbff';
      context.beginPath();
      context.arc(x, y, gold ? radius + .6 : radius, 0, tau);
      context.fill();
      if (gold || i % 31 === 0) {
        context.strokeStyle = gold ? '#fcbc33' : '#a0d1ff';
        context.lineWidth = gold ? 1.3 : .8;
        context.beginPath();
        for (let j = 0; j < 12; j++) context.lineTo(...point(t, a + j * .008));
        context.stroke();
      }
    }
  }

  function resize() {
    frame = 0;
    if (progress >= .9 || document.hidden) return;
    const w = gate.clientWidth, h = gate.clientHeight;
    if (!w || !h || (width === w && height === h)) return;
    width = w;
    height = h;
    layers.forEach(draw);
  }
  function update(p) {
    progress = p;
    const asleep = p >= .9 || document.hidden;
    field.classList.toggle('is-asleep', asleep);
    field.style.opacity = Math.max(0, Math.min(1, (.9 - p) * 3));
    if (asleep) return;
    if (!width && !frame) frame = requestAnimationFrame(resize);
    layers.forEach(({ plane }, i) => {
      const zoom = 1 + p * (i ? 1.65 : .62);
      plane.style.transform = 'rotate(' + p * (i ? 15 : -8) + 'deg) scale(' + zoom + ')';
    });
  }
  function hover(event) {
    if (progress > .75 || event.pointerType !== 'mouse') return;
    const x = .5 - event.clientX / innerWidth, y = .5 - event.clientY / innerHeight;
    layers.forEach(({ plane }, i) => {
      const range = (i ? 38 : 14) * (1 - progress);
      plane.style.translate = x * range + 'px ' + y * range + 'px';
    });
  }
  function visibility() { update(progress); }
  const observer = new ResizeObserver(() => {
    if (!frame && progress < .9) frame = requestAnimationFrame(resize);
    else if (progress >= .9) width = 0;
  });
  observer.observe(gate);
  gate.parentElement.addEventListener('pointermove', hover, { passive: true });
  document.addEventListener('visibilitychange', visibility);
  return {
    update,
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      gate.parentElement.removeEventListener('pointermove', hover);
      document.removeEventListener('visibilitychange', visibility);
      field.remove();
    },
  };
};
