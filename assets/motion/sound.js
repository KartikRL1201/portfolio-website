// Minimalist synthesized Web Audio cues (sound-cues.md pattern).
// Strictly muted by default; unlocked only via explicit user toggle in #site-index or ⌘K.
(() => {
  let on = false;
  let ctx = null;
  let master = null;
  let voiceCount = 0;
  const lastAt = new Map();

  try {
    on = localStorage.getItem('portfolio-sound') === 'on';
  } catch {}

  function ensureAudio() {
    if (!on) return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!ctx) {
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.24;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx.state === 'running';
  }

  function gate(key, minGapMs = 45) {
    if (!on || document.hidden || voiceCount >= 5) return false;
    const now = performance.now();
    if (now - (lastAt.get(key) ?? -Infinity) < minGapMs) return false;
    lastAt.set(key, now);
    return ensureAudio();
  }

  function playTone(key, { fStart, fEnd, dur, type = 'triangle', vol = 0.22, filterFreq = 0 }) {
    if (!gate(key)) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const detune = (Math.random() - 0.5) * 40;

    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(fStart, now);
    if (fEnd && fEnd !== fStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), now + dur);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (filterFreq > 0) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = filterFreq;
      osc.connect(lp).connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(master);

    voiceCount += 1;
    osc.onended = () => {
      voiceCount = Math.max(0, voiceCount - 1);
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  function syncUi() {
    document.documentElement.dataset.sound = on ? 'on' : 'off';
    const btn = document.querySelector('.sound-switch');
    if (btn) {
      btn.setAttribute('aria-pressed', String(on));
      const label = btn.querySelector('span');
      if (label) label.textContent = on ? 'Sound: On' : 'Sound: Off';
    }
  }

  // Unlock automatically on first user gesture if user previously opted in
  const primeOnGesture = () => {
    if (on) ensureAudio();
  };
  document.addEventListener('pointerdown', primeOnGesture, { once: true, passive: true });
  document.addEventListener('keydown', primeOnGesture, { once: true, passive: true });

  window.PortfolioSound = {
    isEnabled() { return on; },
    setEnabled(next) {
      on = Boolean(next);
      try { localStorage.setItem('portfolio-sound', on ? 'on' : 'off'); } catch {}
      syncUi();
      if (on && ensureAudio()) {
        this.tick();
      } else if (!on && ctx?.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    },
    tick() { playTone('tick', { fStart: 1240, fEnd: 480, dur: 0.018, type: 'sine', vol: 0.16 }); },
    thock() { playTone('thock', { fStart: 220, fEnd: 68, dur: 0.036, type: 'triangle', vol: 0.28, filterFreq: 860 }); },
    flip() { playTone('flip', { fStart: 620, fEnd: 290, dur: 0.026, type: 'sine', vol: 0.15, filterFreq: 1600 }); },
    stamp() { playTone('stamp', { fStart: 138, fEnd: 46, dur: 0.065, type: 'sine', vol: 0.34, filterFreq: 420 }); },
    ping() { playTone('ping', { fStart: 660, fEnd: 990, dur: 0.09, type: 'sine', vol: 0.18 }); },
    syncUi,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncUi);
  } else {
    syncUi();
  }
})();
