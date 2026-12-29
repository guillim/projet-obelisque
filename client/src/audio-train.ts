// Sons synthétisés de la rame banlieue (gare Saint-Lazare ↔ Pont-Cardinet, PR 2 & PR 3) :
// bip de fermeture des portes, souffle pneumatique, ventilation, traction électrique, roulement sur rails et croisement.
import { coupures, sonCommun as sons } from './audio';

let amb: { g: GainNode; f: BiquadFilterNode } | null = null;
let trac: {
  mOsc: OscillatorNode;
  mGain: GainNode;
  rGain: GainNode;
  rFilt: BiquadFilterNode;
} | null = null;
let inscrit = false;

const couper = (): void => {
  if (amb) amb.g.gain.value = 0;
  if (trac) { trac.mGain.gain.value = 0; trac.rGain.gain.value = 0; }
};

function sonCommun(): ReturnType<typeof sons> {
  if (!inscrit) { inscrit = true; coupures.push(couper); }
  return sons();
}

/** Bip sonore d'avertissement avant la fermeture des portes (tonalité banlieue ~880 Hz). */
export function bipPortes(vol = 1): void {
  const c = sonCommun();
  if (!c || vol < 0.01) return;
  const { ctx } = c;
  const t = ctx.currentTime;
  for (const offset of [0, 0.24]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(880, t + offset);
    g.gain.setValueAtTime(0.0001, t + offset);
    g.gain.linearRampToValueAtTime(0.14 * vol, t + offset + 0.015);
    g.gain.setValueAtTime(0.14 * vol, t + offset + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0008, t + offset + 0.18);
    o.connect(g).connect(ctx.destination);
    o.start(t + offset);
    o.stop(t + offset + 0.19);
  }
}

/** Souffle pneumatique et glissement des portes coulissantes (`ferme` : true à la fermeture, false à l'ouverture). */
export function glissePortes(ferme: boolean, vol = 1): void {
  const c = sonCommun();
  if (!c || vol < 0.01) return;
  const { ctx, bruit } = c;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = bruit;
  s.loop = true;
  f.type = 'bandpass';
  f.Q.value = 1.6;
  f.frequency.setValueAtTime(ferme ? 1600 : 1200, t);
  f.frequency.exponentialRampToValueAtTime(ferme ? 520 : 1900, t + 0.85);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.18 * vol, t + 0.08);
  g.gain.exponentialRampToValueAtTime(0.0008, t + 0.9);
  s.connect(f).connect(g).connect(ctx.destination);
  s.start(t, Math.random());
  s.stop(t + 0.92);

  if (ferme) {
    const o = ctx.createOscillator();
    const go = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(115, t + 0.82);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.96);
    go.gain.setValueAtTime(0.0001, t + 0.82);
    go.gain.linearRampToValueAtTime(0.22 * vol, t + 0.84);
    go.gain.exponentialRampToValueAtTime(0.0008, t + 0.98);
    o.connect(go).connect(ctx.destination);
    o.start(t + 0.82);
    o.stop(t + 1.0);
  }
}

/** Ambiance douce de ventilation électrique quand le joueur est à l'intérieur de la rame (`vol` dans [0, 1]). */
export function ambianceRame(vol: number): void {
  const c = sonCommun();
  if (!c) return;
  const { ctx, bruit } = c;
  const t = ctx.currentTime;
  if (vol <= 0.005) {
    if (amb) amb.g.gain.setTargetAtTime(0, t, 0.25);
    return;
  }
  if (!amb) {
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = bruit;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 185;
    g.gain.value = 0;
    s.connect(f).connect(g).connect(ctx.destination);
    s.start();
    amb = { g, f };
  }
  amb.g.gain.setTargetAtTime(0.055 * vol, t, 0.25);
}

/** Traction électrique + roulement sur rails pendant le trajet (`v` en m/s, `tunnel` dans [0, 1], `vol` dans [0, 1]). */
export function tractionTrain(v: number, tunnel: number, vol: number): void {
  const c = sonCommun();
  if (!c) return;
  const { ctx, bruit } = c;
  const t = ctx.currentTime;
  const speed = Math.abs(v);
  if (vol <= 0.005 || speed < 0.15) {
    if (trac) {
      trac.mGain.gain.setTargetAtTime(0, t, 0.15);
      trac.rGain.gain.setTargetAtTime(0, t, 0.15);
    }
    return;
  }
  if (!trac) {
    const mOsc = ctx.createOscillator();
    const mFilt = ctx.createBiquadFilter();
    const mGain = ctx.createGain();
    mOsc.type = 'sawtooth';
    mFilt.type = 'bandpass';
    mFilt.frequency.value = 420;
    mFilt.Q.value = 2.2;
    mGain.gain.value = 0;
    mOsc.connect(mFilt).connect(mGain).connect(ctx.destination);
    mOsc.start();

    const rSrc = ctx.createBufferSource();
    const rFilt = ctx.createBiquadFilter();
    const rGain = ctx.createGain();
    rSrc.buffer = bruit;
    rSrc.loop = true;
    rFilt.type = 'lowpass';
    rFilt.frequency.value = 220;
    rGain.gain.value = 0;
    rSrc.connect(rFilt).connect(rGain).connect(ctx.destination);
    rSrc.start();

    trac = { mOsc, mGain, rGain, rFilt };
  }
  const k = Math.min(1, speed / 24);
  // Onduleur électrique : monte en fréquence à l'accélération comme une automotrice moderne
  trac.mOsc.frequency.setTargetAtTime(110 + 360 * k, t, 0.12);
  trac.mGain.gain.setTargetAtTime(0.055 * vol * Math.sin(Math.min(1, k * 1.2) * Math.PI * 0.75), t, 0.1);
  // Roulement sur rails amplifié et plus grave dans le tunnel des Batignolles
  trac.rFilt.frequency.setTargetAtTime(160 + 240 * k + 180 * tunnel, t, 0.12);
  trac.rGain.gain.setTargetAtTime(0.24 * vol * k * (1 + 0.55 * tunnel), t, 0.1);
}

/** Souffle aérodynamique Doppler au croisement d'une rame en sens inverse sur la voie 3. */
export function croisementTrain(vol = 1): void {
  const c = sonCommun();
  if (!c || vol < 0.01) return;
  const { ctx, bruit } = c;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = bruit;
  s.loop = true;
  f.type = 'bandpass';
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(980, t);
  f.frequency.exponentialRampToValueAtTime(240, t + 1.15);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.32 * vol, t + 0.35);
  g.gain.exponentialRampToValueAtTime(0.0008, t + 1.2);
  s.connect(f).connect(g).connect(ctx.destination);
  s.start(t, Math.random());
  s.stop(t + 1.25);
}
