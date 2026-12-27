// The small experiments work immediately, even before the SVG layers load.
// Selection lives here. The motion module only animates the corresponding part.
(() => {
  const samples = [
    ['helko', 'hello'], ['tyoe', 'type'], ['bram', 'beam'], ['wlrd', 'word'],
  ];

  function keyboard(plate, art, button) {
    const raw = plate.querySelector('.kl-raw');
    const decoded = plate.querySelector('.kl-ctx');
    let selected = 0;
    function word(element, text, mark, tag) {
      const highlight = document.createElement(tag);
      highlight.textContent = text[mark];
      element.replaceChildren(text.slice(0, mark), highlight, text.slice(mark + 1));
    }
    function select(i) {
      if (!samples[i] || selected === i) return;
      selected = i;
      const [typo, correction] = samples[i];
      const mark = [...typo].findIndex((c, index) => c !== correction[index]);
      word(raw, typo, mark, 'em');
      word(decoded, correction, mark, 'strong');
    }
    function next() {
      select((selected + 1) % samples.length);
      art.dispatchEvent(new CustomEvent('key:press', { detail: selected }));
    }
    art.addEventListener('key:preview', e => select(e.detail));
    art.addEventListener('click', e => {
      if (e.target.closest('[data-key-index]')) return;
      next();
    });
    button.addEventListener('click', next);
  }

  function admissions(plate, art, button) {
    const slips = [...plate.querySelectorAll('.admit-slip')];
    const seats = plate.querySelector('.seat-counter');
    let winner = 0;
    function show(assigned) {
      seats.textContent = assigned ? '0 seats' : '1 seat';
      slips.forEach((slip, i) => {
        const state = !assigned ? 'Queued' : i === winner ? 'Assigned' : 'Blocked';
        slip.dataset.outcome = state.toLowerCase();
        slip.textContent = 'Req ' + (i ? 'B' : 'A') + ' · ' + state;
      });
    }
    function run() {
      previous = true;
      winner = 1 - winner;
      show(true);
      art.dispatchEvent(new Event('seats:run'));
    }
    let previous = true;
    art.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = art.getBoundingClientRect();
      const assigned = e.clientX >= r.left + r.width * .48;
      if (previous !== assigned) show(assigned);
      previous = assigned;
    });
    art.addEventListener('pointerleave', () => { previous = true; show(true); });
    art.addEventListener('click', run);
    button.addEventListener('click', run);
  }

  for (const button of document.querySelectorAll('[data-experiment]')) {
    const plate = button.closest('.plate');
    const art = plate.querySelector('.plate-art');
    const setup = button.dataset.experiment === 'keys' ? keyboard : admissions;
    setup(plate, art, button);
    button.hidden = false;
  }
})();
