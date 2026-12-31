// T1253 : les sons de la descente à ski, faits par le code : la glisse (souffle grave), les carres (crissement aigu quand on tourne) et la
// réception. Deux boucles de bruit, réglées à chaque pas ; rien ne joue tant que le son n'est pas débloqué (audio.ts).
import { coupures, sonCommun, thud } from './audio';

interface Voie { s: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode }
let glisse: Voie | null = null, carre: Voie | null = null, inscrit = false;
const couper = (): void => { if (glisse) glisse.g.gain.value = 0; if (carre) carre.g.gain.value = 0; };

/** `v` : vitesse (m/s) ; `c` : part de carre (0 à 1). v = 0 : silence. */
export function sonSki(v: number, c: number): void {
  const son = sonCommun(); if (!son) return; const { ctx, bruit } = son;
  if (!glisse || !carre) {
    if (v <= 0) return;
    if (!inscrit) { inscrit = true; coupures.push(couper); }
    const voie = (type: BiquadFilterType, hz: number): Voie => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = bruit; s.loop = true; f.type = type; f.frequency.value = hz; g.gain.value = 0; s.connect(f).connect(g).connect(ctx.destination); s.start(); return { s, f, g }; };
    glisse = voie('lowpass', 700); carre = voie('bandpass', 3200);
  }
  const t = ctx.currentTime, k = Math.min(1, v / 14);
  glisse.g.gain.setTargetAtTime(0.32 * k, t, 0.08); glisse.f.frequency.setTargetAtTime(350 + 900 * k, t, 0.1); carre.g.gain.setTargetAtTime(0.28 * k * c, t, 0.05);
}
export function reception(force = 1): void { thud(0.45 * force); }
export function finSonSki(): void {
  for (const v of [glisse, carre]) if (v) { v.s.stop(); v.g.disconnect(); }
  glisse = carre = null;
}
