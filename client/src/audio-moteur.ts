// Bruit des moteurs (T1224). Une dent de scie et un carré dans un filtre sonnaient comme un jouet. Ici chaque moteur est une suite de
// combustions : une détente brève par cylindre, à son angle de vilebrequin, un peu différente d'un cylindre et d'un tour à l'autre (c'est ce
// qui fait gronder), jouée en boucle à la vitesse du régime ; puis la ligne d'échappement et la caisse, des résonances fixes, qui ne suivent
// pas le régime. Deux boucles par moteur : en charge, et pied levé. Aucun nœud créé en roulant : des vitesses de lecture et des gains.

export interface Moteur {
  /** Angles d'allumage (degrés de vilebrequin, sur les 720 d'un cycle). */
  feux: readonly number[];
  ralenti: number; rouge: number;          // tr/min
  /** Vitesse (m/s) atteinte au régime maximal, rapport par rapport. */
  rapports: readonly number[];
  /** Durée d'une détente (part du cycle), part de souffle dans la combustion, écart d'un cylindre à l'autre. */
  pouls: number; souffle: number; ecart: number;
  /** Échappement : résonances fixes [Hz, gain dB, acuité] et coupure (Hz) pied levé, pied au plancher. */
  corps: readonly (readonly [number, number, number])[]; coupe: readonly [number, number];
  /** Gain au ralenti, à fond. */
  vol: readonly [number, number];
  /** Inertie : secondes pour rejoindre un régime. */
  vif: number;
}
const reguliers = (n: number): number[] => Array.from({ length: n }, (_, i) => i * 720 / n);
/** 0 voiture (quatre cylindres), 1 monoplace (dix cylindres), 2 moto de course (quatre cylindres, calage décalé), 3 moto-cross
 *  (monocylindre), 4 quad (monocylindre plus sourd). Les rangs de `updateAudio`. */
export const MOTEURS: readonly Moteur[] = [
  { feux: reguliers(4), ralenti: 850, rouge: 6200, rapports: [10.5, 17.5, 25, 34, 46], pouls: 0.055, souffle: 0.35, ecart: 0.34, corps: [[95, 7, 1.1], [240, 5, 1.4], [620, 3, 1.2]], coupe: [520, 2100], vol: [0.046, 0.124], vif: 0.1 },
  { feux: reguliers(10), ralenti: 4200, rouge: 15500, rapports: [19, 28, 37, 47, 58, 72], pouls: 0.03, souffle: 0.3, ecart: 0.42, corps: [[180, 5, 1], [900, 5, 1.1], [2300, 5, 1.4]], coupe: [1700, 6200], vol: [0.037, 0.105], vif: 0.045 },
  { feux: [0, 270, 450, 540], ralenti: 1900, rouge: 14500, rapports: [19, 27, 36, 46, 57, 70], pouls: 0.05, souffle: 0.36, ecart: 0.3, corps: [[130, 6, 1], [520, 5, 1.2], [1500, 5, 1.3]], coupe: [1100, 5200], vol: [0.046, 0.118], vif: 0.05 },
  { feux: [0], ralenti: 1700, rouge: 9800, rapports: [6, 9.5, 13.5, 18, 24], pouls: 0.09, souffle: 0.5, ecart: 0.2, corps: [[140, 7, 1.2], [430, 6, 1.3], [1300, 4, 1.2]], coupe: [900, 3600], vol: [0.056, 0.124], vif: 0.07 },
  { feux: [0], ralenti: 1400, rouge: 7600, rapports: [6, 10, 15, 22], pouls: 0.11, souffle: 0.4, ecart: 0.18, corps: [[85, 8, 1.1], [260, 6, 1.3], [700, 3, 1.2]], coupe: [600, 2200], vol: [0.056, 0.124], vif: 0.1 },
];

/** Tours par minute auxquels une boucle est écrite. */
export const REPERE = (m: Moteur): number => Math.sqrt(m.ralenti * m.rouge);
const TOURS = 28;                          // cycles par boucle : assez pour que l'oreille n'y entende pas un motif
/** La boucle d'un moteur : `charge` 1 pied au plancher, 0 pied levé. Le bout rejoint le début sans couture. */
export function boucle(m: Moteur, charge: number, hz: number): Float32Array<ArrayBuffer> {
  const pas = Math.round(hz * 120 / REPERE(m)), n = pas * TOURS, d = new Float32Array(n);
  let g = 12345; const alea = () => (g = (g * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff * 2 - 1;
  const force = m.feux.map(() => 1 + m.ecart * alea());
  const T = m.pouls * pas * (charge ? 1 : 1.5), long = Math.ceil(T * 7), monte = Math.max(1, T * 0.22);
  for (let c = 0; c < TOURS; c++) for (let k = 0; k < m.feux.length; k++) {
    // d'un tour à l'autre : pied levé, la combustion est plus irrégulière
    const a = force[k] * (1 + (charge ? 0.1 : 0.3) * alea()), i0 = Math.round((c + m.feux[k] / 720 + 0.004 * alea()) * pas);
    let r = 0;
    for (let i = 0; i < long; i++) {
      const e = i < monte ? i / monte : Math.exp(-(i - monte) / T); r += (alea() - r) * 0.45;
      // la détente, puis la dépression qui la suit dans le tuyau ; le souffle de la combustion en est modulé
      d[((i0 + i) % n + n) % n] += a * e * (Math.cos(Math.min(3.6, i / T) * 0.9) + r * m.souffle * (charge ? 1.5 : 1));
    }
  }
  // sans composante continue, adoucie en haut, à force égale quel que soit le moteur
  let moy = 0; for (const v of d) moy += v / n;
  let s = 0; for (let i = 0; i < n; i++) { d[i] -= moy; s += d[i] * d[i]; }
  const k = 0.42 / Math.sqrt(s / n); for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * k * 1.25) / 1.25;
  return d;
}

export interface Regime { tr: number; rapport: number; coupure: number; charge: number }
export const regimeNeuf = (): Regime => ({ tr: 0, rapport: 0, coupure: 0, charge: 0 });
const PASSAGE = 0.13;                      // s : embrayage, le temps d'un changement de rapport
/** Un pas du régime : v (m/s, sans signe), gaz de 0 à 1. Il monte les rapports plus tôt à petits gaz, et ne chasse pas entre deux. */
export function pasRegime(r: Regime, m: Moteur, v: number, gaz: number, dt: number): Regime {
  const de = (k: number) => m.rouge * v / m.rapports[k], haut = m.rouge * (0.52 + 0.42 * gaz), bas = m.rouge * (0.24 + 0.22 * gaz);
  if (r.tr <= 0) { r.tr = m.ralenti; r.rapport = 0; r.coupure = 0; }
  r.coupure = Math.max(0, r.coupure - dt);
  if (r.coupure <= 0) {
    if (r.rapport < m.rapports.length - 1 && de(r.rapport) > haut) { r.rapport++; r.coupure = PASSAGE; }
    else if (r.rapport > 0 && de(r.rapport) < bas && de(r.rapport - 1) < haut * 0.94) { r.rapport--; r.coupure = PASSAGE; }
  }
  // en première, l'embrayage patine : le moteur prend ses tours avant les roues
  const patine = r.rapport === 0 ? m.ralenti + gaz * (m.rouge - m.ralenti) * 0.3 : m.ralenti;
  const but = Math.min(m.rouge * 1.01, Math.max(patine, de(r.rapport)));
  r.tr += (but - r.tr) * Math.min(1, dt / m.vif);
  r.charge += ((r.coupure > 0 ? 0 : gaz) - r.charge) * Math.min(1, dt / 0.06);
  return r;
}

interface Voix { charge: GainNode; leve: GainNode; a: AudioBufferSourceNode; b: AudioBufferSourceNode }
let ctx: BaseAudioContext | null = null, bruit: AudioBuffer | null = null, sortie: GainNode, passe: BiquadFilterNode, corps: BiquadFilterNode[] = [], air: GainNode, airF: BiquadFilterNode;
let voix: Voix | null = null, genre = -1, reg = regimeNeuf(), dernier = 0, sonne = false;
const RETARD = 0.03;
/** Les nœuds communs, créés une fois, dans le geste qui ouvre le son. `b` : une seconde de bruit blanc. */
export function brancherMoteur(c: BaseAudioContext, b: AudioBuffer): void {
  ctx = c; bruit = b; voix = null; genre = -1; reg = regimeNeuf(); dernier = 0; sonne = false;
  passe = c.createBiquadFilter(); passe.type = 'lowpass'; passe.frequency.value = 600; passe.Q.value = 0.6;
  corps = [0, 1, 2].map(() => { const f = c.createBiquadFilter(); f.type = 'peaking'; return f; });
  sortie = c.createGain(); sortie.gain.value = 0;
  corps[0].connect(corps[1]); corps[1].connect(corps[2]); corps[2].connect(passe); passe.connect(sortie); sortie.connect(c.destination);
  // l'air et les pneus sur la chaussée, avec la vitesse
  const s = c.createBufferSource(); s.buffer = bruit; s.loop = true; airF = c.createBiquadFilter(); airF.type = 'lowpass'; airF.frequency.value = 300; air = c.createGain(); air.gain.value = 0;
  s.connect(airF); airF.connect(air); air.connect(c.destination); s.start();
}
const HZ = 24000;
const faites = new Map<number, [AudioBuffer, AudioBuffer]>();
function installer(k: number): void {
  const c = ctx!, m = MOTEURS[k];
  if (voix) { voix.a.stop(); voix.b.stop(); voix.charge.disconnect(); voix.leve.disconnect(); }
  let l = faites.get(k);
  if (!l) { l = [1, 0].map(q => { const d = boucle(m, q, HZ), t = c.createBuffer(1, d.length, HZ); t.copyToChannel(d, 0); return t; }) as [AudioBuffer, AudioBuffer]; faites.set(k, l); }
  const v = l.map(t => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = t; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(corps[0]); s.start(); return { s, g }; });
  voix = { charge: v[0].g, leve: v[1].g, a: v[0].s, b: v[1].s }; genre = k; reg = regimeNeuf();
  m.corps.forEach(([f, g, q], i) => { corps[i].frequency.value = f; corps[i].gain.value = g; corps[i].Q.value = q; });
}
/** À chaque image : v (m/s), gaz de 0 à 1, k rang du moteur. */
export function sonnerMoteur(v: number, gaz: number, k: number): void {
  if (!ctx) return;
  const t = ctx.currentTime, m = MOTEURS[k] ?? MOTEURS[0];
  if (k !== genre) { installer(k); dernier = t; }
  if (!sonne) { reg = regimeNeuf(); sonne = true; dernier = t; }
  pasRegime(reg, m, Math.abs(v), gaz, Math.min(0.1, Math.max(0, t - dernier))); dernier = t;
  const x = Math.max(0, Math.min(1, (reg.tr - m.ralenti) / (m.rouge - m.ralenti))), q = reg.charge, vit = reg.tr / REPERE(m);
  voix!.a.playbackRate.setTargetAtTime(vit, t, RETARD); voix!.b.playbackRate.setTargetAtTime(vit, t, RETARD);
  voix!.charge.gain.setTargetAtTime(Math.sqrt(q), t, RETARD); voix!.leve.gain.setTargetAtTime(Math.sqrt(1 - q) * 0.8, t, RETARD);
  passe.frequency.setTargetAtTime(m.coupe[0] + (m.coupe[1] - m.coupe[0]) * (0.35 * x + 0.65 * q * (0.35 + 0.65 * x)), t, 0.05);
  sortie.gain.setTargetAtTime(m.vol[0] + (m.vol[1] - m.vol[0]) * (0.45 * x + 0.55 * q), t, 0.05);
  const a = Math.min(1, Math.abs(v) / 45); airF.frequency.setTargetAtTime(260 + 900 * a, t, 0.1); air.gain.setTargetAtTime(0.1 * a * a, t, 0.1);
}
export function couperMoteur(net = false): void {
  if (!ctx || (!sonne && !net)) return; sonne = false;
  if (net) { sortie.gain.value = 0; air.gain.value = 0; return; }
  sortie.gain.setTargetAtTime(0, ctx.currentTime, 0.1); air.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
}
