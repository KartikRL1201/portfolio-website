// The fitted scan and the enlarged scan share the same image. Native scrolling
// handles touch panning and pinch zoom remains available to the browser.
window.createScanViewer = function createScanViewer(dialog, step) {
  const stage = dialog.querySelector('.cert-lb-stage');
  const frame = stage.querySelector('.cert-lb-frame');
  const image = stage.querySelector('img');
  const zoom = dialog.querySelector('[data-cert-zoom]');
  let enlarged = false;
  let gesture;
  let ratio = 1;

  function fit() {
    if (dialog.hidden) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    const width = Math.min(w - 16, (h - 16) * ratio);
    if (width <= 0) return;
    // Keep small type readable on narrow phones, including portrait scans.
    const scale = enlarged ? Math.max(2, Math.min(4, 980 / width)) : 1;
    image.style.width = Math.round(width * scale) + 'px';
    image.style.height = Math.round(width * scale / ratio) + 'px';
  }

  function setZoom(value, x = .5, y = .5) {
    enlarged = value;
    stage.classList.toggle('is-zoomed', enlarged);
    zoom.setAttribute('aria-pressed', String(enlarged));
    zoom.setAttribute('aria-label', enlarged ? 'Fit certificate' : 'Zoom in');
    fit();
    stage.scrollLeft = enlarged ? frame.offsetWidth * x - stage.clientWidth / 2 : 0;
    stage.scrollTop = enlarged ? frame.offsetHeight * y - stage.clientHeight / 2 : 0;
  }

  zoom.addEventListener('click', () => setZoom(!enlarged));
  new ResizeObserver(fit).observe(stage);
  // A drag or the synthetic mousedown after a touch open can blur the dialog control.
  stage.addEventListener('mousedown', e => {
    if (e.button === 0) e.preventDefault();
  });
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) {
      gesture = null;
      return;
    }
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY,
      left: stage.scrollLeft, top: stage.scrollTop, scan: frame.contains(e.target) };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!enlarged || e.pointerType !== 'mouse' || gesture?.id !== e.pointerId) return;
    stage.scrollLeft = gesture.left + gesture.x - e.clientX;
    stage.scrollTop = gesture.top + gesture.y - e.clientY;
  });
  stage.addEventListener('pointercancel', () => { gesture = null; });
  stage.addEventListener('pointerup', e => {
    if (gesture?.id !== e.pointerId) return;
    const { x, y, scan } = gesture;
    gesture = null;
    const dx = e.clientX - x, dy = e.clientY - y;
    if (!enlarged && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      step(dx < 0 ? 1 : -1);
    } else if (scan && Math.hypot(dx, dy) < 6) {
      const r = image.getBoundingClientRect();
      setZoom(!enlarged, (x - r.left) / r.width, (y - r.top) / r.height);
    }
  });

  return {
    show(source) {
      ratio = Number(source.getAttribute('width')) / Number(source.getAttribute('height')) || 1;
      image.src = source.currentSrc || source.src;
      image.alt = source.alt;
      setZoom(false);
    },
    fit,
    reset() { setZoom(false); },
    key(e) {
      const pan = { ArrowUp: [0, -80], ArrowDown: [0, 80], ArrowLeft: [-80, 0], ArrowRight: [80, 0] };
      if (enlarged && pan[e.key]) stage.scrollBy(...pan[e.key]);
      else if (['+', '=', '-', '0'].includes(e.key)) setZoom(e.key === '+' || e.key === '=');
      else return false;
      return true;
    },
  };
};
