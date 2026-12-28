// The end frame on one page is the first frame on the next. Only the
// illustration URL crosses documents. Each page measures its own layout.
(() => {
  function target(token) {
    if (!token.returnSlug) return document.querySelector('.cs-stage-visual');
    const entry = Array.from(document.querySelectorAll('.work-entry'))
      .find(item => item.dataset.slug === token.returnSlug);
    return entry?.querySelector('.plate-art');
  }

  function animate(element, src, entering, done) {
    const layer = document.createElement('div');
    layer.className = 'art-flight';
    layer.setAttribute('aria-hidden', 'true');
    const frame = document.createElement('div');
    const image = new Image();
    image.alt = '';
    image.src = src;
    frame.append(image);
    layer.append(frame);
    document.body.append(layer);

    const motion = { progress: entering ? 1 : 0 };
    let rect, width, height;
    function measure() {
      rect = element.getBoundingClientRect();
      width = layer.clientWidth;
      height = layer.clientHeight;
    }
    // Measure once, then update only when the page actually moves. Repeated
    // geometry reads here would flush layout between the two scale writes.
    measure();
    const controller = new AbortController();
    const options = { passive: true, signal: controller.signal };
    window.addEventListener('resize', measure, options);
    window.addEventListener('scroll', measure, options);
    // Scale a clipping frame and its contents independently so the artwork
    // stays in proportion throughout the change from landscape to portrait.
    function paint() {
      const t = motion.progress;
      const w = rect.width * (1 - t) + width * t;
      const h = rect.height * (1 - t) + height * t;
      const x = (rect.left + (rect.width - width) / 2) * (1 - t);
      const y = (rect.top + (rect.height - height) / 2) * (1 - t);
      const sx = w / width, sy = h / height;
      const ratio = image.naturalWidth / image.naturalHeight || 780 / 370;
      const scale = Math.max(w, h * ratio) / width;
      frame.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + sx + ',' + sy + ')';
      image.style.transform = 'scale(' + scale / sx + ',' + scale / sy + ')';
    }
    paint();
    const tl = gsap.timeline({
      onComplete() {
        controller.abort();
        if (entering) layer.remove();
        done();
      },
    });
    tl.to(motion, {
      progress: entering ? 0 : 1,
      duration: entering ? .56 : .4,
      ease: entering ? 'power3.out' : 'power2.inOut',
      onUpdate: paint,
    }, 0);
    // The real stage may be a live terrain canvas or a working SVG demo.
    if (entering) tl.to(layer, { opacity: 0, duration: .18 }, .37);
    else tl.from(layer, { opacity: 0, duration: .12 }, 0);
    return tl;
  }

  window.PortfolioArtwork = { animate, target };
})();
