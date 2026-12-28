// Draw a family of twisted contours in the same coordinate space as the
// portrait's SVG orbit. Paint once per resize, then move the ribbons
// independently. Contact reuses the painted ribbons.
(() => {
  const TAU = 2 * Math.PI;
  const { cos, sin } = Math;

  function draw(canvas, width, height, start = 0, end = 106) {
    if (!width || !height) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(devicePixelRatio, 2, 1440 / width);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.scale(canvas.width / 600, canvas.height / 540);
    ctx.translate(300, 261);
    ctx.rotate(-.38);

    const ink = ctx.createLinearGradient(-220, -180, 165, 240);
    ink.addColorStop(0, '#90cbff');
    ink.addColorStop(.16, '#376bff');
    ink.addColorStop(.46, '#1134f5');
    ink.addColorStop(.76, '#2c54ff');
    ink.addColorStop(1, '#91caff');
    ctx.strokeStyle = ink;
    ctx.lineWidth = .84;
    for (let line = start; line < end; line++) {
      const t = line / 105;
      const twist = 2.38 * t;
      ctx.beginPath();
      for (let j = 0; j <= 240; j++) {
        const a = j / 240 * TAU;
        const ripple = sin(3 * a + twist);
        const x = (174 + 86 * t + 24 * ripple) * cos(a) + 12 * sin(2 * a - twist);
        const y = (78 + 102 * t + 28 * ripple) * sin(a) + 61 * sin(2 * a + twist + .6) + 18 * cos(3 * a);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
    canvas.classList.add('is-drawn');
  }

  const portrait = document.querySelector('.portrait .orbit-field');
  const ribbons = [portrait, portrait.cloneNode(), portrait.cloneNode()];
  portrait.after(...ribbons.slice(1));
  const fields = [portrait, document.querySelector('.contact-seal .orbit-field')];
  // Composite the already painted ribbons instead of rebuilding 106 paths
  // when the contact mark comes into view.
  function composite(target) {
    const ctx = target.getContext('2d');
    if (!ctx || !portrait.width || !target.clientWidth) return;
    if (!portrait.classList.contains('is-drawn')) {
      draw(target, target.clientWidth, target.clientHeight);
      return;
    }
    target.width = portrait.width;
    target.height = portrait.height;
    for (const ribbon of ribbons) ctx.drawImage(ribbon, 0, 0);
    target.classList.add('is-drawn');
  }
  const resize = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      const { width, height } = contentRect;
      if (target === portrait) {
        draw(ribbons[0], width, height, 0, 34);
        draw(ribbons[1], width, height, 34, 72);
        draw(ribbons[2], width, height, 72);
      } else if (width && height) {
        composite(target);
      }
    }
  });
  const near = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      resize.observe(target);
      near.unobserve(target);
    }
  }, { rootMargin: '320px' });
  fields.forEach(field => near.observe(field));
})();
