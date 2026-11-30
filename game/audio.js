// EMBERFALL VALE — sound: tiny WebAudio bleeps, no audio files, no network.
// Every sound is synthesized at runtime from one oscillator.
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g); g.connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  const sounds = {
    chop: () => { tone(180, 0.08, 'square', 0.1); tone(90, 0.1, 'triangle', 0.12); },
    mine: () => { tone(320, 0.05, 'square', 0.09); tone(140, 0.09, 'triangle', 0.1); },
    pickup: () => tone(660, 0.12, 'sine', 0.12, 990),
    hit: () => { tone(220, 0.1, 'sawtooth', 0.12, 90); },
    hurt: () => { tone(300, 0.25, 'sawtooth', 0.14, 110); },
    eat: () => { tone(520, 0.1, 'sine', 0.1); setTimeout(() => tone(700, 0.1, 'sine', 0.1), 90); },
    drink: () => { tone(440, 0.14, 'sine', 0.09, 660); },
    craft: () => { tone(392, 0.1, 'triangle', 0.12); setTimeout(() => tone(523, 0.14, 'triangle', 0.12), 100); },
    deny: () => tone(160, 0.18, 'square', 0.09, 120),
    dodge: () => tone(500, 0.12, 'sine', 0.07, 900),
    wolf: () => { tone(240, 0.7, 'sawtooth', 0.06, 420); },
    night: () => { tone(196, 0.5, 'triangle', 0.08, 130); },
    storm: () => { tone(90, 0.8, 'sawtooth', 0.1, 60); },
    cook: () => { tone(800, 0.08, 'sine', 0.08); setTimeout(() => tone(1000, 0.08, 'sine', 0.08), 80); },
    death: () => { tone(220, 1.2, 'sawtooth', 0.12, 55); },
  };
  return {
    play(name) { try { if (sounds[name]) sounds[name](); } catch { /* sound is optional */ } },
    unlock() { ensure(); },
  };
}
