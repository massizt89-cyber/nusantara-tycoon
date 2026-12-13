// audio.js — one job: every sound in the game, synthesised with WebAudio.
// No audio files are shipped; each effect is a few oscillators. M toggles mute.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() {
      ensure();
    },
    // A coin landing in the till: bright two-note ding.
    coin() {
      tone(1318, 0.09, 'sine', 0.12);
      tone(1760, 0.16, 'sine', 0.1, 0.07);
    },
    // A hammer thud when a building goes up.
    build() {
      tone(180, 0.12, 'triangle', 0.22, 0, 90);
      tone(320, 0.1, 'triangle', 0.14, 0.1, 160);
    },
    // Cash-register cha-ching at the end of a day.
    dayEnd() {
      tone(523, 0.1, 'square', 0.07);
      tone(659, 0.1, 'square', 0.07, 0.09);
      tone(784, 0.22, 'square', 0.08, 0.18);
    },
    // A soft pop for opening a menu.
    click() {
      tone(660, 0.05, 'sine', 0.08);
    },
    // A low buzz when the player cannot afford something.
    denied() {
      tone(140, 0.18, 'sawtooth', 0.1, 0, 90);
    },
    // Festival fanfare: a little rising arpeggio.
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.09));
    },
    // A sad descending line when the run ends in bankruptcy.
    bankrupt() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, i * 0.16));
    },
  };
}
