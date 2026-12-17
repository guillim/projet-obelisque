// Son synthétisé (aucun fichier) : moteur lié à la vitesse, crissement en dérapage.
let ctx: AudioContext | null = null;
let cityGain: GainNode, fountainGain: GainNode;
let o1: OscillatorNode, o2: OscillatorNode, engGain: GainNode, lp: BiquadFilterNode, skidGain: GainNode;

export function unlockAudio(): void {
  if (ctx) { void ctx.resume(); return; }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    engGain = ctx.createGain(); engGain.gain.value = 0;
    o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o2 = ctx.createOscillator(); o2.type = 'square';
    const g2 = ctx.createGain(); g2.gain.value = 0.35;
    o1.connect(lp); o2.connect(g2).connect(lp); lp.connect(engGain).connect(ctx.destination);
    o1.start(); o2.start();
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 2.5;
    skidGain = ctx.createGain(); skidGain.gain.value = 0;
    noise.connect(bp).connect(skidGain).connect(ctx.destination); noise.start();
    // Rumeur de ville (grave et continue) et bruissement des fontaines (selon la distance)
    const city = ctx.createBiquadFilter(); city.type = 'lowpass'; city.frequency.value = 260;
    cityGain = ctx.createGain(); cityGain.gain.value = 0.06; noise.connect(city).connect(cityGain).connect(ctx.destination);
    const fo = ctx.createBiquadFilter(); fo.type = 'highpass'; fo.frequency.value = 2200;
    fountainGain = ctx.createGain(); fountainGain.gain.value = 0; noise.connect(fo).connect(fountainGain).connect(ctx.destination);
  } catch { ctx = null; }
}

const GEARS = [0, 9, 17, 26, 40];

export function updateAudio(speed: number, throttle: number, slip: number, engineOn = true): void {
  if (!ctx) return;
  if (!engineOn) { engGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1); skidGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05); return; }
  const v = Math.abs(speed);
  let gi = 0; while (gi < GEARS.length - 2 && v > GEARS[gi + 1]) gi++;
  const frac = Math.min(1, (v - GEARS[gi]) / (GEARS[gi + 1] - GEARS[gi]));
  const f = 48 + frac * 78 + gi * 9;
  const t = ctx.currentTime;
  o1.frequency.setTargetAtTime(f, t, 0.05); o2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
  lp.frequency.setTargetAtTime(320 + frac * 700 + throttle * 500, t, 0.08);
  engGain.gain.setTargetAtTime(0.035 + throttle * 0.045, t, 0.08);
  const s = Math.max(0, Math.min(1, (Math.abs(slip) - 2.5) / 6));
  skidGain.gain.setTargetAtTime(s * 0.11, t, 0.05);
}

export function muteAudio(): void { if (ctx) { engGain.gain.value = 0; skidGain.gain.value = 0; fountainGain.gain.value = 0; } }

// dist : distance à la fontaine la plus proche (m).
export function updateAmbience(dist: number): void {
  if (!ctx) return;
  fountainGain.gain.setTargetAtTime(0.05 * Math.max(0, 1 - dist / 45) ** 2, ctx.currentTime, 0.2);
}

// Tintement d'une pièce ramassée ; final = fanfare de fin.
export function ding(final = false): void {
  if (!ctx) return;
  const t = ctx.currentTime;
  (final ? [660, 880, 1320] : [990, 1480]).forEach((hz, i) => { const o = ctx!.createOscillator(), g = ctx!.createGain(), at = t + i * (final ? 0.11 : 0.06);
    o.type = 'sine'; o.frequency.value = hz; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.16, at + 0.01); g.gain.exponentialRampToValueAtTime(0.001, at + 0.35);
    o.connect(g).connect(ctx!.destination); o.start(at); o.stop(at + 0.4); });
}

// Choc sourd (percussion grave) ; volume de 0 à 1.
export function thud(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
  g.gain.setValueAtTime(0.5 * volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.25);
}

// Klaxon deux tons ; volume de 0 à 1.
export function honk(volume = 1, pitch = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11 * volume, t + 0.02); g.gain.setValueAtTime(0.11 * volume, t + 0.28); g.gain.linearRampToValueAtTime(0, t + 0.36);
  for (const hz of [415, 523]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = hz * pitch; o.connect(f); o.start(t); o.stop(t + 0.4); }
  f.connect(g).connect(ctx.destination);
}

// Coup de poing qui porte : claquement bref (bruit filtré) sur un petit choc grave ; volume de 0 à 1.
export function smack(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.09), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf;
  bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.9; g.gain.value = 0.55 * volume;
  src.connect(bp).connect(g).connect(ctx.destination); src.start(t);
  thud(0.6 * volume);
}

// Coup dans le vide : souffle court.
export function whoosh(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.16), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf;
  bp.type = 'bandpass'; bp.frequency.setValueAtTime(500, t); bp.frequency.linearRampToValueAtTime(1600, t + 0.15); bp.Q.value = 1.4; g.gain.value = 0.12 * volume;
  src.connect(bp).connect(g).connect(ctx.destination); src.start(t);
}

// Plaquage : froissement de vêtements à la saisie, puis choc sourd et mat quand la cible touche le sol (delay s plus tard).
export function tumble(volume = 1, delay = 0.38): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.3), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n) ** 2;
  const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf;
  lp.type = 'lowpass'; lp.frequency.value = 900; g.gain.value = 0.3 * volume;
  src.connect(lp).connect(g).connect(ctx.destination); src.start(t);
  const at = t + delay, o = ctx.createOscillator(), h = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(36, at + 0.2);
  h.gain.setValueAtTime(0, t); h.gain.setValueAtTime(0.55 * volume, at); h.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
  o.connect(h).connect(ctx.destination); o.start(at); o.stop(at + 0.32);
}
