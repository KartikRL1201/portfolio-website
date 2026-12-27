// A continuous 44-slice elevation visualization of the same ridge field as terrasentinel.svg.
// The range takes over from playback as soon as it receives focus.
window.createTerrain = function createTerrain() {
  const plate = document.querySelector('.terrain-plate');
  const canvas = plate?.querySelector('canvas.relief');
  if (!plate || !canvas) return null;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx || !window.ResizeObserver) return null;

  const slider = plate.querySelector('.terrain-slice');
  let manual = false;
  const progressBar = plate.querySelector('.terrain-progress');
  const fallbackImg = plate.querySelector('.plate-art > img');
  // Leave the illustration in place until the first live frame is ready.
  canvas.style.visibility = 'hidden';

  const { abs, exp, sin, cos, max, min, round } = Math;
  const rows = 44, cols = 54;
  const invCols = 2 / cols;
  const invRows = 2 / (rows - 1);
  const relief = Array.from({ length: rows }, (_, j) => {
    const y = j * invRows - 1;
    const rowArr = new Float32Array(cols + 1);
    for (let i = 0; i <= cols; i++) {
      const x = i * invCols - 1;
      const ridge = abs(x + .43 * y - .12 * sin(4 * y) + .15);
      const peaks = .83 * exp(-4.4 * ridge ** 1.35) * (1 - .64 * abs(y + .1)) + .46 * exp(-7 * ((x - .42) ** 2 + 1.4 * (y - .04) ** 2)) + .18 * exp(-9 * ((x + .45) ** 2 + (y - .47) ** 2));
      rowArr[i] = peaks * (1 + .10 * sin(11 * x + 5 * y) + .066 * sin(16 * y - 4 * x) + .033 * sin(25 * y + 6 * x) + .024 * sin(27 * x - 13 * y)) * (1 - abs(x) ** 3) * (1 - abs(y) ** 3);
    }
    return rowArr;
  });

  // Reusable zero-allocation projection buffers + offscreen mountain sprite cache (<1ms/frame)
  const prevX = new Float32Array(cols + 1);
  const prevY = new Float32Array(cols + 1);
  const currX = new Float32Array(cols + 1);
  const currY = new Float32Array(cols + 1);
  const mountainCache = document.createElement('canvas');
  const mCtx = mountainCache.getContext('2d', { alpha: false });

  const state = { cut: 31 };
  let width = 0, height = 0, dpr = 1, visible = false, frame = 0, motion = false, loopTl = null;
  let steerTween = null, pointerHovering = false;
  const clamp = (n, lo, hi) => max(lo, min(hi, n));

  function updateReadout() {
    const n = clamp(round(state.cut), 1, rows);
    if (slider) slider.value = n;
    if (progressBar) progressBar.style.transform = `scaleX(${n / rows})`;
    plate.dispatchEvent(new CustomEvent('terrain:slice', { detail: { slice: n, ratio: n / rows } }));
  }

  let lastCut = -1;
  function invalidate() {
    if (window.PortfolioScenes?.moving()) {
      window.PortfolioScenes.whenStill(invalidate);
      return;
    }
    const slice = round(state.cut);
    if (slice === lastCut) return;
    lastCut = slice;
    updateReadout();
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(paint);
  }

  function projectRow(j, fraction, dx, dy, ax, ay, outX, outY) {
    const y = j * invRows - 1;
    const rowData = relief[j];
    const baseDx = dy * y, baseAx = ay * y, zMult = 153 * fraction;
    for (let i = 0; i <= cols; i++) {
      const x = i * invCols - 1;
      outX[i] = dx * x + baseDx;
      outY[i] = ax * x + baseAx - rowData[i] * zMult;
    }
  }

  function strokeArr(targetCtx, xs, ys, stroke, weight) {
    targetCtx.beginPath();
    targetCtx.moveTo(xs[0], ys[0]);
    for (let i = 1; i <= cols; i++) targetCtx.lineTo(xs[i], ys[i]);
    targetCtx.lineWidth = weight;
    targetCtx.strokeStyle = stroke;
    targetCtx.stroke();
  }

  function rebuildMountainCache() {
    if (!width || !height) return;
    mountainCache.width = round(width * dpr);
    mountainCache.height = round(height * dpr);
    mCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mCtx.fillStyle = '#102f2b';
    mCtx.fillRect(0, 0, width, height);

    const s = min(width / 695, height / 318);
    const spacing = max(12, 27 * s);
    mCtx.beginPath();
    for (let x = (width * 0.5) % spacing; x < width; x += spacing) { mCtx.moveTo(x, 0); mCtx.lineTo(x, height); }
    for (let y = (height * 0.5) % spacing; y < height; y += spacing) { mCtx.moveTo(0, y); mCtx.lineTo(width, y); }
    mCtx.strokeStyle = '#24463e';
    mCtx.lineWidth = .65;
    mCtx.stroke();

    mCtx.translate(width * 0.5, height * 0.5 + 39 * s);
    mCtx.scale(s, s);
    const dx = 180, dy = 112, ax = -42, ay = 49;

    for (const k of [16, 10, 5, 0]) {
      mCtx.beginPath();
      mCtx.moveTo(-dx - dy, -ax - ay + k);
      mCtx.lineTo(dx - dy, ax - ay + k);
      mCtx.lineTo(dx + dy, ax + ay + k);
      mCtx.lineTo(-dx + dy, -ax + ay + k);
      mCtx.closePath();
      mCtx.fillStyle = k ? '#173d34' : '#204337';
      mCtx.fill();
      mCtx.lineWidth = .85;
      mCtx.strokeStyle = '#6b9781';
      mCtx.stroke();
    }

    const grad = mCtx.createLinearGradient(0, -129, 0, 92);
    grad.addColorStop(0, '#83c398');
    grad.addColorStop(.54, '#488c71');
    grad.addColorStop(1, '#173c33');

    projectRow(0, 1, dx, dy, ax, ay, prevX, prevY);
    for (let j = 1; j < rows; j++) {
      projectRow(j, 1, dx, dy, ax, ay, currX, currY);
      mCtx.beginPath();
      mCtx.moveTo(prevX[0], prevY[0]);
      for (let i = 1; i <= cols; i++) mCtx.lineTo(prevX[i], prevY[i]);
      for (let i = cols; i >= 0; i--) mCtx.lineTo(currX[i], currY[i]);
      mCtx.closePath();
      mCtx.fillStyle = grad;
      mCtx.fill();

      strokeArr(mCtx, currX, currY, `rgba(199,242,171,${.54 + .16 * cos(j / 14)})`, 1.0);
      prevX.set(currX);
      prevY.set(currY);
    }

    const left = -width / (2 * s) + 23, bottom = (height * 0.5) / s - 54;
    mCtx.beginPath();
    mCtx.moveTo(left, bottom);
    mCtx.lineTo(left + 17, bottom - 5);
    mCtx.lineTo(left + 13, bottom - 7);
    mCtx.lineWidth = 1.3;
    mCtx.strokeStyle = '#c4dcc8';
    mCtx.stroke();
    mCtx.fillStyle = '#c4dcc8';
    mCtx.font = max(11, 10 / s) + 'px "JetBrains Mono", monospace';
    mCtx.fillText('N', left + 20, bottom - 5);
  }

  function paint(initial = false) {
    frame = 0;
    if ((!visible && initial !== true) || document.hidden || !width || !height) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(mountainCache, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const s = min(width / 695, height / 318);
    ctx.translate(width * 0.5, height * 0.5 + 39 * s);
    ctx.scale(s, s);
    const dx = 180, dy = 112, ax = -42, ay = 49;

    const jLast = clamp(round(state.cut) - 1, 0, rows - 1);
    projectRow(jLast, 1, dx, dy, ax, ay, prevX, prevY);

    const cutY = jLast * invRows - 1;
    ctx.beginPath();
    ctx.moveTo(prevX[0], prevY[0]);
    for (let i = 1; i <= cols; i++) ctx.lineTo(prevX[i], prevY[i]);
    ctx.lineTo(dx + dy * cutY, ax + ay * cutY);
    ctx.lineTo(-dx + dy * cutY, -ax + ay * cutY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(65, 84, 58, 0.72)';
    ctx.fill();

    for (const level of [.22, .45, .68]) {
      projectRow(jLast, level, dx, dy, ax, ay, currX, currY);
      strokeArr(ctx, currX, currY, '#acab66', .85);
    }
    strokeArr(ctx, prevX, prevY, '#ffdb55', 2.8);

    let crestIdx = 0;
    for (let i = 1; i <= cols; i++) {
      if (prevY[i] < prevY[crestIdx]) crestIdx = i;
    }
    const x = prevX[crestIdx], y = prevY[crestIdx];
    // Leave room for the slice number at the far edge of the ridge.
    const label = 'S' + String(jLast + 1).padStart(2, '0');
    ctx.font = max(12, 11 / s) + 'px "JetBrains Mono", monospace';
    const labelWidth = ctx.measureText(label).width;
    const edge = width / (2 * s) - 10 / s;
    const labelX = min(x + 46, edge - labelWidth);
    const labelY = max(y - 32, -height / (2 * s) - 39 + 18 / s);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(labelX - 8, labelY);
    ctx.lineTo(labelX - 3, labelY);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = '#ffdf71';
    ctx.stroke();

    ctx.fillStyle = '#ffdf71';
    ctx.beginPath();
    ctx.arc(x, y, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.fillText(label, labelX, labelY);
  }

  function size() {
    // Use the layout dimensions, independent of scroll tilt and zoom.
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    dpr = min(window.devicePixelRatio || 1, 1.5);
    if (canvas.width !== round(width * dpr) || canvas.height !== round(height * dpr)) {
      canvas.width = round(width * dpr);
      canvas.height = round(height * dpr);
      rebuildMountainCache();
      paint(true);
      if (fallbackImg) fallbackImg.hidden = true;
      canvas.style.removeProperty('visibility');
    }
  }

  function syncLoop() {
    loopTl?.kill();
    loopTl = null;
    if (manual || !motion || !visible || pointerHovering || !window.gsap) return;
    loopTl = gsap.timeline({ repeat: -1, yoyo: true })
      .fromTo(state, { cut: 22 }, {
        cut: 37,
        duration: 4.8,
        ease: 'sine.inOut',
        onUpdate: invalidate,
      });
  }

  function scrubToClientX(clientX) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const px = clamp((clientX - rect.left) / rect.width, 0, 1);
    const targetCut = round(6 + px * (rows - 10));
    loopTl?.kill();
    loopTl = null;
    steerTween?.kill();
    if (!motion || !window.gsap) {
      state.cut = targetCut;
      invalidate();
    } else {
      steerTween = gsap.to(state, {
        cut: targetCut,
        duration: .2,
        ease: 'power2.out',
        onUpdate: invalidate,
      });
    }
  }

  if (slider) {
    slider.hidden = false;
    if (slider.labels?.length) slider.labels[0].hidden = false;
    const takeControl = () => {
      manual = true;
      loopTl?.kill();
      steerTween?.kill();
    };
    slider.addEventListener('focus', takeControl);
    slider.addEventListener('input', () => {
      takeControl();
      state.cut = slider.valueAsNumber;
      invalidate();
    });
  }

  const hitArea = plate.querySelector('.plate-art') || canvas;
  hitArea.style.cursor = 'crosshair';
  hitArea.addEventListener('pointerenter', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointerHovering = true;
    scrubToClientX(e.clientX);
  });
  hitArea.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointerHovering = true;
    scrubToClientX(e.clientX);
  });
  hitArea.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointerHovering = false;
    steerTween?.kill();
    steerTween = null;
    syncLoop();
  });
  hitArea.addEventListener('click', (e) => {
    if (e.pointerType !== 'mouse') scrubToClientX(e.clientX);
  });

  canvas.hidden = false;
  // Prepare the ridge while the visitor reads the cover, outside the first
  // Work scroll. A late load keeps the SVG visible until scrolling settles.
  const prepare = () => {
    dirtySize = false;
    size();
  };

  let dirtySize = true;
  let inRange = false;
  let ro = null;

  const observer = new IntersectionObserver(([entry]) => {
    const near = Boolean(entry?.isIntersecting);
    visible = near;
    lastCut = -1;
    if (near) {
      if (!inRange) inRange = true;
      if (dirtySize) {
        if (window.PortfolioScenes?.moving()) window.PortfolioScenes.whenStill(prepare);
        else prepare();
      }
      invalidate();
      syncLoop();
    } else {
      loopTl?.kill();
      loopTl = null;
    }
  }, { rootMargin: '450px 0px' });
  observer.observe(canvas);
  ro = new ResizeObserver(() => {
    dirtySize = true;
    if (window.PortfolioScenes) window.PortfolioScenes.whenStill(prepare);
    else if (visible || inRange) prepare();
  });
  ro.observe(canvas);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      loopTl?.kill();
      loopTl = null;
    } else if (visible) {
      lastCut = -1;
      invalidate();
      syncLoop();
    }
  });

  return {
    enable(active) {
      motion = active;
      if (!active) {
        loopTl?.kill();
        loopTl = null;
        if (!manual) state.cut = 31;
        invalidate();
      } else {
        syncLoop();
      }
    },
    enter() {
      if (manual || !motion || !window.gsap) return;
      loopTl?.kill();
      loopTl = gsap.fromTo(state, { cut: 14 }, {
        cut: 32,
        duration: .95,
        ease: 'power3.out',
        onUpdate: invalidate,
        onComplete: syncLoop,
      });
    },
  };
};
