// All sound is synthesized with WebAudio — no audio files, no network. A tiny
// helper plays short oscillator blips; each game event gets its own little phrase.
export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, at, dur, type, vol) {
    const c = ensure();
    if (!c || !enabled) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime + at);
    gain.gain.setValueAtTime(0.0001, c.currentTime + at);
    gain.gain.exponentialRampToValueAtTime(vol, c.currentTime + at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(c.currentTime + at);
    osc.stop(c.currentTime + at + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    toggle() { enabled = !enabled; return enabled; },
    plant() { tone(220, 0, 0.12, 'triangle', 0.18); tone(330, 0.06, 0.14, 'triangle', 0.14); },
    water() { tone(880, 0, 0.08, 'sine', 0.10); tone(660, 0.07, 0.08, 'sine', 0.10); tone(520, 0.14, 0.12, 'sine', 0.10); },
    harvest() { tone(523, 0, 0.1, 'triangle', 0.18); tone(659, 0.08, 0.1, 'triangle', 0.18); tone(784, 0.16, 0.18, 'triangle', 0.2); },
    weed() { tone(180, 0, 0.09, 'square', 0.08); tone(320, 0.06, 0.1, 'square', 0.08); },
    pest() { tone(1200, 0, 0.05, 'square', 0.06); tone(1500, 0.05, 0.06, 'square', 0.06); },
    buy() { tone(440, 0, 0.08, 'triangle', 0.14); tone(587, 0.07, 0.1, 'triangle', 0.14); },
    error() { tone(140, 0, 0.16, 'sawtooth', 0.08); },
    dayEnd() { tone(392, 0, 0.14, 'sine', 0.14); tone(523, 0.12, 0.2, 'sine', 0.14); },
    season() { tone(523, 0, 0.12, 'triangle', 0.16); tone(659, 0.1, 0.12, 'triangle', 0.16); tone(784, 0.2, 0.12, 'triangle', 0.16); tone(1047, 0.3, 0.24, 'triangle', 0.18); },
    rain() { tone(700, 0, 0.1, 'sine', 0.07); tone(500, 0.1, 0.14, 'sine', 0.07); },
  };
}
