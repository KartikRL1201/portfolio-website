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
    const { width, height } = layer.getBoundingClientRect();
    // Scale a clipping frame and its contents independently so the artwork
    // stays in proportion throughout the change from landscape to portrait.
    function paint() {
      const rect = element.getBoundingClientRect();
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
        if (entering) layer.remove();
        done();
      },
    });
    tl.to(motion, {
      progress: entering ? 0 : 1,
      duration: entering ? .7 : .55,
      ease: entering ? 'power3.out' : 'power2.inOut',
      onUpdate: paint,
    }, 0);
    // The real stage may be a live terrain canvas or a working SVG demo.
    if (entering) tl.to(layer, { opacity: 0, duration: .22 }, .47);
    else tl.from(layer, { opacity: 0, duration: .12 }, 0);
    return tl;
  }

  window.PortfolioArtwork = { animate, target };
})();
