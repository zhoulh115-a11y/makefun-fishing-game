// Every sound is synthesized with WebAudio at the moment it is needed — a
// plop, a bell-bright bite, the click of the reel — so the game ships no audio
// files and stays silent until the angler first touches it (browsers insist).

export function createAudio() {
  let context = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    }
    try {
      context = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freqFrom, freqTo, seconds, type, gainPeak, when = 0) {
    const ctx = ensure();
    if (!ctx) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  function noiseBurst(seconds, filterFrom, filterTo, gainPeak) {
    const ctx = ensure();
    if (!ctx) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFrom, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterTo), ctx.currentTime + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  return {
    unlock() {
      ensure();
    },
    cast() {
      noiseBurst(0.28, 2400, 300, 0.08);
    },
    plop() {
      tone(420, 90, 0.16, 'sine', 0.16);
      noiseBurst(0.08, 900, 300, 0.05);
    },
    nibble() {
      tone(660, 520, 0.07, 'sine', 0.05);
    },
    bite() {
      tone(880, 880, 0.09, 'triangle', 0.14);
      tone(1318, 1318, 0.12, 'triangle', 0.12, 0.09);
    },
    hookSet() {
      noiseBurst(0.12, 1800, 500, 0.1);
      tone(300, 520, 0.1, 'square', 0.05);
    },
    reelClick() {
      noiseBurst(0.03, 3200, 2600, 0.04);
    },
    strain() {
      tone(1400, 1500, 0.06, 'sawtooth', 0.03);
    },
    snap() {
      noiseBurst(0.2, 3000, 200, 0.16);
      tone(700, 60, 0.3, 'square', 0.08);
    },
    landed(rarity) {
      const base = 523 + rarity * 60;
      tone(base, base, 0.12, 'triangle', 0.12);
      tone(base * 1.25, base * 1.25, 0.12, 'triangle', 0.12, 0.1);
      tone(base * 1.5, base * 1.5, 0.22, 'triangle', 0.13, 0.2);
      if (rarity >= 3) tone(base * 2, base * 2, 0.3, 'triangle', 0.1, 0.32);
    },
    coin() {
      tone(1568, 1568, 0.07, 'square', 0.05);
      tone(2093, 2093, 0.14, 'square', 0.05, 0.06);
    },
    denied() {
      tone(220, 160, 0.14, 'square', 0.06);
    },
  };
}
