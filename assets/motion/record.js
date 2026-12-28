// The two equal paper leaves meet along one moving crease. Only the native
// details toggle changes layout, so scrolling can continue through the fold.
(() => {
  const record = document.querySelector('.academic-record');
  if (!record) return;
  const summary = record.querySelector('summary');
  const sheet = record.querySelector('.record-fold');
  const [upper, lower] = sheet.children;
  const editorial = record.closest('.study-editorial');
  const panel = record.closest('.sheet');
  const links = record.nextElementSibling;
  const root = document.documentElement;

  const gauges = [...upper.querySelectorAll('.study-stat')].map(stat => {
    const value = stat.dataset.stat;
    const percent = parseFloat(value) * (value.endsWith('%') ? 1 : 10);
    const arc = 'M20.3 79.7 A42 42 0 1 1 79.7 79.7';
    stat.insertAdjacentHTML('afterbegin', `
      <svg class="record-gauge" viewBox="0 0 100 86" aria-hidden="true">
        <path d="${arc}" pathLength="100" stroke-width="7" stroke-dasharray=".56 1.44" opacity=".52"/>
        <path class="record-arc" d="${arc}" pathLength="100" stroke-width="4"/>
        <path class="record-hand" d="M45 0 H55 L50 15 Z"/>
      </svg>`);
    const arcLine = stat.querySelector('.record-arc');
    const hand = stat.querySelector('.record-hand');
    return progress => {
      arcLine.setAttribute('stroke-dasharray', percent * progress + ' 100');
      hand.style.transform = 'rotate(' + (2.7 * percent * progress - 135) + 'deg)';
    };
  });
  gauges.forEach(draw => draw(1));
  if (!window.gsap) return;

  let timeline;
  let opening;
  let shift = 0;
  function settle() {
    timeline?.kill();
    timeline = null;
    record.open = opening;
    record.removeAttribute('data-folding');
    editorial.style.removeProperty('translate');
    links.style.removeProperty('translate');
    upper.style.removeProperty('transform');
    lower.style.removeProperty('transform');
    sheet.style.removeProperty('--shade');
    gauges.forEach(draw => draw(1));
  }

  function unfold() {
    const height = sheet.offsetHeight;
    const paper = { angle:90 };
    const tl = gsap.timeline({ paused:true, onComplete:settle, onReverseComplete:settle });
    function fold() {
      const angle = paper.angle;
      const closed = 1 - Math.cos(angle * Math.PI / 180);
      upper.style.transform = 'rotateX(-' + angle + 'deg)';
      lower.style.transform = 'translateY(-' + closed * 200 + '%) rotateX(' + angle + 'deg)';
      links.style.translate = '0 ' + (-height * closed) + 'px';
      editorial.style.translate = '0 ' + (shift * closed) + 'px';
      sheet.style.setProperty('--shade', angle / 90);
    }
    tl.to(paper, { angle:0, duration:.74, ease:'sine.inOut', onUpdate:fold }, 0);
    gauges.forEach((draw,i) => {
      const dial = { turn:0 };
      tl.to(dial, {
        turn:1, duration:.62, ease:'power2.inOut',
        onUpdate:() => draw(dial.turn),
      }, .16 + i * .08);
    });
    if (opening) {
      fold();
      gauges.forEach(draw => draw(0));
    } else {
      tl.progress(1, true);
    }
    return tl;
  }

  summary.addEventListener('click', event => {
    if (event.defaultPrevented || root.dataset.motion !== 'on') return;
    event.preventDefault();
    opening = timeline ? !opening : !record.open;
    window.PortfolioReel?.frameRecord(opening);
    record.toggleAttribute('data-folding', !opening);
    if (!timeline) {
      if (opening) {
        const before = summary.getBoundingClientRect().top;
        record.open = true;
        shift = before - summary.getBoundingClientRect().top;
        window.PortfolioStamp?.pulse();
      }
      timeline = unfold();
    }
    if (opening) timeline.timeScale(1).play();
    else if (timeline.time()) timeline.timeScale(1.45).reverse();
    else settle();
  });

  const interrupt = new MutationObserver(() => {
    if (timeline && (root.dataset.motion !== 'on' || panel.inert)) settle();
  });
  interrupt.observe(root, { attributes:true, attributeFilter:['data-motion'] });
  interrupt.observe(panel, { attributes:true, attributeFilter:['inert'] });
})();
