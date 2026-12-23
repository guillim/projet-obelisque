// Sons des corps (T116) : pas, chute d'une personne, rumeur des gens autour. Tout est synthétisé. Les voix sont créées une
// fois, à l'ouverture du son (geste d'iOS), et tournent à vide : jouer un son ne fait que programmer des gains, sans créer de
// nœud. Leur nombre borne ce qui peut sonner à la fois ; au-delà, la plus ancienne est reprise.
import type { Surface } from '@shared/world';

export const VOIX_PAS = 4, VOIX_CHUTE = 2;
/** Gains, réglés sur des rendus hors ligne (chiffres dans PROGRESS.md, T116) : pas et rumeur au-dessus du fond de ville, sous le
 *  moteur au ralenti ; chute sous le coup de poing. */
export const PAS_VOL = 0.23, PAS_COURSE = 0.14, CHUTE_VOL = 0.3, RUMEUR_VOL = 0.12;
// Timbre d'un pas selon le sol : [fréquence du filtre (Hz), résonance, durée (s), gain]. Enrobé mat (relevé : grave, il porte moins), demi-place intermédiaire, dalles claires.
const SOLS: Record<Surface, [number, number, number, number]> = {
  road: [650, 0.9, 0.07, 1.25], plaza: [1100, 1, 0.08, 1], walk: [1800, 1.2, 0.06, 1], island: [1800, 1.2, 0.06, 1], block: [1800, 1.2, 0.06, 1],
};

interface Voix { g: GainNode; f: BiquadFilterNode }
let ctx: AudioContext | null = null, rumeur: GainNode | null = null, niPas = 0, niChute = 0;
const pas: Voix[] = [], chutes: Voix[] = [];

function voix(c: AudioContext, bruit: AudioBuffer, type: BiquadFilterType, hz: number, q: number, debut: number): Voix {
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = bruit; src.loop = true;
  f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0;
  src.connect(f).connect(g).connect(c.destination); src.start(0, debut);
  return { g, f };
}

/** bruit : une seconde de bruit blanc (celle d'audio.ts) ; chaque voix la lit à partir d'un autre endroit. */
export function brancherCorps(c: AudioContext, bruit: AudioBuffer): void {
  ctx = c; pas.length = chutes.length = 0; niPas = niChute = 0;
  for (let i = 0; i < VOIX_PAS; i++) pas.push(voix(c, bruit, 'bandpass', 1000, 1, 0.23 * i));
  for (let i = 0; i < VOIX_CHUTE; i++) {
    // bruit ouvert jusqu'à 900 Hz (un haut-parleur de téléphone ne rend presque rien sous 250 Hz) sur un grave discret
    const v = voix(c, bruit, 'lowpass', 900, 0.7, 0.11 + 0.4 * i), o = c.createOscillator(), grave = c.createGain(); o.type = 'sine'; o.frequency.value = 68 + 9 * i; grave.gain.value = 0.3;
    o.connect(grave).connect(v.g); o.start(); chutes.push(v);
  }
  // Rumeur : deux bandes de la voix humaine, chacune hachée à son rythme (syllabes), sous un niveau commun
  rumeur = c.createGain(); rumeur.gain.value = 0; rumeur.connect(c.destination);
  for (const [hz, lent, debut] of [[380, 3.1, 0.37], [920, 4.7, 0.71]]) {
    const src = c.createBufferSource(), f = c.createBiquadFilter(), m = c.createGain(), lfo = c.createOscillator(), prof = c.createGain();
    src.buffer = bruit; src.loop = true; f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = 1.6; m.gain.value = 0.65; lfo.frequency.value = lent; prof.gain.value = 0.35;
    lfo.connect(prof).connect(m.gain); src.connect(f).connect(m).connect(rumeur); src.start(0, debut); lfo.start();
  }
}

export const corpsPret = (): boolean => ctx !== null;

function frappe(v: Voix, vol: number, attaque: number, duree: number): void {
  const t = ctx!.currentTime, g = v.g.gain;
  g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(vol, t + attaque);
  g.exponentialRampToValueAtTime(0.0001, t + duree); g.setValueAtTime(0, t + duree + 0.01);
}

/** Un pied se pose. vol : 0 à 1 (distance) ; course : 0 marche → 1 course. */
export function pasSon(sol: Surface, vol: number, course: number): void {
  if (!ctx || vol <= 0.05) return;
  const v = pas[niPas++ % VOIX_PAS], [hz, q, duree, gain] = SOLS[sol];
  // un pied n'en vaut pas un autre : un peu plus grave un pas sur deux
  v.f.frequency.setValueAtTime(hz * (niPas % 2 ? 1 : 0.88), ctx.currentTime); v.f.Q.value = q;
  frappe(v, (PAS_VOL + PAS_COURSE * course) * gain * Math.min(1, vol), 0.004, duree);
}

/** Quelqu'un touche le sol : choc mou, sans claquement. */
export function chuteSon(vol: number): void {
  if (!ctx || vol <= 0.05) return;
  frappe(chutes[niChute++ % VOIX_CHUTE], CHUTE_VOL * Math.min(1, vol), 0.012, 0.24);
}

/** niveau : 0 (personne) à 1 (foule serrée). */
export function murmure(niveau: number): void {
  if (!ctx || !rumeur) return;
  rumeur.gain.setTargetAtTime(RUMEUR_VOL * Math.max(0, Math.min(1, niveau)), ctx.currentTime, 0.7);
}

/** Page cachée : tout se tait ; la rumeur revient à la mise à jour suivante. */
export function couperCorps(): void {
  if (!ctx || !rumeur) return;
  const t = ctx.currentTime;
  for (const v of [...pas, ...chutes, { g: rumeur }]) { v.g.gain.cancelScheduledValues(0); v.g.gain.setValueAtTime(0, t); }
}
