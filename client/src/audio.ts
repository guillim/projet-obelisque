// Son synthétisé (aucun fichier) : moteurs (audio-moteur.ts), crissement en dérapage, musique du concert (T24).
import { brancherCorps, couperCorps } from './audio-corps';
import { brancherMoteur, couperMoteur, sonnerMoteur } from './audio-moteur';
let ctx: AudioContext | null = null;
// T1400 : tout ce que ce fichier fait entendre passe par ici ; fermé pendant le match, ville comprise
let sortie: GainNode, villeMuette = false;
let cityGain: GainNode, fountainGain: GainNode;
let sifOsc: OscillatorNode, sifGain: GainNode, sifV = 0;
let skidGain: GainNode, noiseBuf: AudioBuffer;

export function unlockAudio(): void {
  if (ctx) { void ctx.resume(); return; }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    sortie = ctx.createGain(); sortie.gain.value = villeMuette ? 0 : 1; sortie.connect(ctx.destination);
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 2.5;
    skidGain = ctx.createGain(); skidGain.gain.value = 0;
    noise.connect(bp).connect(skidGain).connect(sortie); noise.start();
    // Rumeur de ville (grave et continue) et bruissement des fontaines (selon la distance)
    const city = ctx.createBiquadFilter(); city.type = 'lowpass'; city.frequency.value = 260;
    cityGain = ctx.createGain(); cityGain.gain.value = 0.06; noise.connect(city).connect(cityGain).connect(sortie);
    const fo = ctx.createBiquadFilter(); fo.type = 'highpass'; fo.frequency.value = 2200;
    fountainGain = ctx.createGain(); fountainGain.gain.value = 0; noise.connect(fo).connect(fountainGain).connect(sortie);
    // T116 : voix des pas, des chutes et de la rumeur, créées ici (dans le geste qui ouvre le son sur iOS)
    brancherCorps(ctx, noiseBuf);
    brancherMoteur(ctx, noiseBuf);
    // T326 : le sifflement discret d'une trottinette électrique, créé ici et muet tant qu'on ne roule pas
    const so = ctx.createOscillator(); so.type = 'triangle'; so.frequency.value = 420; sifGain = ctx.createGain(); sifGain.gain.value = 0; so.connect(sifGain).connect(sortie); so.start(); sifOsc = so;
  } catch { ctx = null; }
}

/** Trottinette (T326), v : part de la vitesse maximale, 0 : silence. */
export function sifflet(v: number): void {
  if (!ctx || v === sifV) return;
  sifV = v;
  sifOsc.frequency.setTargetAtTime(420 + 560 * v, ctx.currentTime, 0.08);
  sifGain.gain.setTargetAtTime(0.012 * Math.min(1, v * 2), ctx.currentTime, 0.08);
}

/** Moteur et pneus (audio-moteur.ts) ; course : 0 voiture, 1 monoplace, 2 moto de course, 3 moto-cross, 4 quad. */
export function updateAudio(speed: number, throttle: number, slip: number, engineOn = true, course = 0): void {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (!engineOn) { couperMoteur(); skidGain.gain.setTargetAtTime(0, t, 0.05); return; }
  sonnerMoteur(speed, throttle, course);
  const s = Math.max(0, Math.min(1, (Math.abs(slip) - 2.5) / 6));
  skidGain.gain.setTargetAtTime(s * 0.11, t, 0.05);
}

export function muteAudio(): void { if (ctx) { sifGain.gain.value = 0; sifV = 0; couperMoteur(true); skidGain.gain.value = 0; fountainGain.gain.value = 0; if (musBus) musBus.gain.value = 0; couperCorps(); for (const f of coupures) f(); } }
/** T1400 : au match, plus rien de la ville ; les sons qui lui sont propres vont droit à `ctx.destination` (`sonCommun`). */
export function couperVille(on: boolean): void { villeMuette = on; if (!ctx) return; if (on) muteAudio(); sortie.gain.value = on ? 0 : 1; }
// T64d : ce que la techno de la nuit (techno.ts) partage avec le reste du son : le contexte et le bruit, la sourdine, et la part
// du concert quand elle joue plus près que lui (1 : concert seul)
export const sonCommun = () => (ctx ? { ctx: ctx as BaseAudioContext, bruit: noiseBuf } : null);
export const coupures: (() => void)[] = [];
let partConcert = 1;
export function baisserConcert(k: number): void { partConcert = k; }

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
    o.connect(g).connect(sortie); o.start(at); o.stop(at + 0.4); });
}

// Choc sourd (percussion grave) ; volume de 0 à 1.
export function thud(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
  g.gain.setValueAtTime(0.5 * volume, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  o.connect(g).connect(sortie); o.start(t); o.stop(t + 0.25);
}

// T64e : note brève de jeu en pixels, une par chevron de la mosaïque (gamme pentatonique montante, carré adouci).
export function pixel(i: number): void {
  if (!ctx) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = 'square'; o.frequency.value = [523, 587, 659, 784, 880][i % 5]; f.type = 'lowpass'; f.frequency.value = 1800;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  o.connect(f).connect(g).connect(sortie); o.start(t); o.stop(t + 0.18);
}

// Tôle froissée d'un choc entre voitures : bruit bref et mat dont le filtre descend ; volume de 0 à 1.
export function tole(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.3), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf;
  bp.type = 'bandpass'; bp.Q.value = 0.8; bp.frequency.setValueAtTime(1400, t); bp.frequency.exponentialRampToValueAtTime(260, t + 0.22); g.gain.value = 0.8 * volume;
  src.connect(bp).connect(g).connect(sortie); src.start(t);
}

// Vitre qui éclate : claquement clair, puis tintement de grains de verre qui tombent en pluie ; volume de 0 à 1.
export function verre(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, sr = ctx.sampleRate, n = Math.floor(sr * 0.75), buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0);
  for (let i = 0; i < n * 0.12; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / (n * 0.12)) ** 2;
  for (let k = 0; k < 34; k++) {
    const s = Math.floor(n * (0.03 + 0.9 * Math.random() ** 1.6)), hz = 3200 + Math.random() * 5200, a = 0.3 * Math.random() * (1 - s / n), l = Math.min(n - s, Math.floor(sr * 0.05));
    for (let i = 0; i < l; i++) d[s + i] += a * Math.sin(6.2832 * hz * i / sr) * Math.exp(-i / (sr * 0.011));
  }
  const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf;
  hp.type = 'highpass'; hp.frequency.value = 1500; g.gain.value = 0.55 * volume; src.connect(hp).connect(g).connect(sortie); src.start(t);
}

// Coup de batte sur la tôle : partiels d'une plaque qui sonne puis s'étouffe, sur un choc sourd ; volume de 0 à 1.
export function cogne(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, k = 0.9 + Math.random() * 0.25, g = ctx.createGain(); g.gain.value = volume; g.connect(sortie);
  for (const [hz, a, s] of [[187, 0.3, 0.26], [312, 0.2, 0.2], [523, 0.13, 0.15], [881, 0.07, 0.1]]) {
    const o = ctx.createOscillator(), e = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(hz * k * 1.06, t); o.frequency.exponentialRampToValueAtTime(hz * k, t + 0.05);
    e.gain.setValueAtTime(a, t); e.gain.exponentialRampToValueAtTime(0.001, t + s); o.connect(e).connect(g); o.start(t); o.stop(t + s + 0.02);
  }
  tole(0.7 * volume); thud(0.6 * volume);
}

// Pneu qui éclate : détonation sèche, puis l'air qui s'échappe ; volume de 0 à 1.
export function eclate(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.8), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) { const u = i / n; d[i] = (Math.random() * 2 - 1) * ((u < 0.06 ? 1 - u / 0.06 : 0) + 0.16 * (1 - u) ** 2); }
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf;
  bp.type = 'bandpass'; bp.Q.value = 0.5; bp.frequency.setValueAtTime(700, t); bp.frequency.linearRampToValueAtTime(3400, t + 0.12); g.gain.value = 0.9 * volume;
  src.connect(bp).connect(g).connect(sortie); src.start(t); thud(volume);
}

// Explosion (T1225) : claquement sec, souffle qui sature et se referme, coup grave qui descend, puis un roulement renvoyé par les
// façades et le crépitement des débris qui retombent ; volume de 0 à 1. Un seul bruit de 3,2 s, calculé une fois.
let detonation: AudioBuffer | null = null;
/** Les échantillons de l'explosion, à la cadence `sr`. */
export function onde(sr: number, alea: () => number = Math.random): Float32Array {
  const d = new Float32Array(Math.floor(sr * 3.2)), pas = 1 / sr; let b1 = 0, b2 = 0, b3 = 0, ph = 0, cr = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i * pas, w = alea() * 2 - 1;
    // souffle : bruit passé deux fois dans un filtre qui se ferme (de 5 kHz à 130 Hz) ; roulement : bruit très grave, en trois vagues
    const f = 130 + 4900 * Math.exp(-t * 9), k = 1 - Math.exp(-6.283 * f * pas); b1 += (w - b1) * k; b2 += (b1 - b2) * k;
    b3 += (w - b3) * (1 - Math.exp(-6.283 * 95 * pas));
    ph += 6.283 * (30 + 88 * Math.exp(-t * 7)) * pas;
    const roule = b3 * 5.5 * (Math.exp(-t * 1.5) + 0.6 * Math.exp(-(((t - 0.42) / 0.16) ** 2)) + 0.4 * Math.exp(-(((t - 0.95) / 0.25) ** 2)));
    // débris : petits chocs secs, de plus en plus rares
    if (t > 0.35 && alea() < 26 * Math.exp(-(t - 0.35) * 1.5) * pas) cr = 0.12 + alea() * 0.2; cr *= Math.exp(-pas * 260);
    const s = w * 0.9 * Math.exp(-t * 95) + b2 * (3.4 * Math.exp(-t * 4.2) + 1.1 * Math.exp(-t * 1.6)) + Math.sin(ph) * 1.1 * Math.exp(-t * 4.6) + roule * Math.min(1, t * 14) + w * cr;
    d[i] = Math.tanh(s * 1.5) * Math.min(1, (3.2 - t) * 2.5);
  }
  return d;
}
export function boom(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  if (!detonation || detonation.sampleRate !== ctx.sampleRate) { const d = onde(ctx.sampleRate); detonation = ctx.createBuffer(1, d.length, ctx.sampleRate); detonation.getChannelData(0).set(d); }
  // loin, l'air mange les aigus : il ne reste que le grondement
  const t = ctx.currentTime, src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = detonation; src.playbackRate.value = 0.93 + Math.random() * 0.14;
  lp.type = 'lowpass'; lp.frequency.value = 300 + 9000 * volume ** 1.5; g.gain.value = 0.72 * volume; src.connect(lp).connect(g).connect(sortie); src.start(t);
}

// Klaxon deux tons ; volume de 0 à 1.
export function honk(volume = 1, pitch = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2400;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11 * volume, t + 0.02); g.gain.setValueAtTime(0.11 * volume, t + 0.28); g.gain.linearRampToValueAtTime(0, t + 0.36);
  for (const hz of [415, 523]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = hz * pitch; o.connect(f); o.start(t); o.stop(t + 0.4); }
  f.connect(g).connect(sortie);
}

// Coup de poing qui porte : claquement bref (bruit filtré) sur un petit choc grave ; volume de 0 à 1.
export function smack(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.09), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf;
  bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.9; g.gain.value = 0.55 * volume;
  src.connect(bp).connect(g).connect(sortie); src.start(t);
  thud(0.6 * volume);
}

// Claque d'une main à plat sur le sol (abandon dans la prise au sol, T28) : bouffée de bruit brève et claire, avec un petit corps grave ; volume de 0 à 1.
export function slap(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.1), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), o = ctx.createOscillator(), og = ctx.createGain(); src.buffer = buf;
  bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.7;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * volume, t + 0.003); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  src.connect(bp).connect(g).connect(sortie); src.start(t);
  o.type = 'sine'; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(95, t + 0.07);
  og.gain.setValueAtTime(0.22 * volume, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  o.connect(og).connect(sortie); o.start(t); o.stop(t + 0.1);
}

// Coup dans le vide : souffle court.
export function whoosh(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.16), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf;
  bp.type = 'bandpass'; bp.frequency.setValueAtTime(500, t); bp.frequency.linearRampToValueAtTime(1600, t + 0.15); bp.Q.value = 1.4; g.gain.value = 0.12 * volume;
  src.connect(bp).connect(g).connect(sortie); src.start(t);
}

// Envol d'une volée de pigeons (T39) : une seconde de battements d'ailes serrés (bruit filtré haché à 13 Hz) qui s'éloigne.
export function flap(volume = 1): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 1.1), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0), ph = Math.random() * 6;
  for (let i = 0; i < n; i++) { const u = i / n, s = i / ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.max(0, Math.sin(s * 2 * Math.PI * 13 + ph) * 0.6 + Math.sin(s * 2 * Math.PI * 9.5) * 0.4) ** 2 * Math.min(1, u * 12) * (1 - u) ** 1.5; }
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf;
  bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.8; g.gain.value = 0.2 * volume;
  src.connect(bp).connect(g).connect(sortie); src.start(t);
}

// Plaquage : froissement de vêtements à la saisie, puis choc sourd et mat quand la cible touche le sol (delay s plus tard).
export function tumble(volume = 1, delay = 0.38): void {
  if (!ctx || volume <= 0.02) return;
  const t = ctx.currentTime, n = Math.floor(ctx.sampleRate * 0.3), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n) ** 2;
  const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = buf;
  lp.type = 'lowpass'; lp.frequency.value = 900; g.gain.value = 0.3 * volume;
  src.connect(lp).connect(g).connect(sortie); src.start(t);
  const at = t + delay, o = ctx.createOscillator(), h = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(36, at + 0.2);
  h.gain.setValueAtTime(0, t); h.gain.setValueAtTime(0.55 * volume, at); h.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
  o.connect(h).connect(sortie); o.start(at); o.stop(at + 0.32);
}

// --- Concert (T24) : boucle originale synthétisée, jouée sur l'horloge partagée des boucles de danse (shared/concert.ts : 120 battements
// par minute, mesure de 2 s). Quatre mesures (la mineur, fa, do, sol : une grille courante, sans mélodie) : grosse caisse sur 1 et 3,
// caisse claire sur 2 et 4, charleston en croches, basse sur la fondamentale, accords plaqués à contretemps, nappe douce.
// Aucun morceau ni air existant. Volume selon la distance à la scène, coupé au-delà de 60 m (rien n'est alors programmé).
const STEP16 = 0.125, CHORDS = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]];   // notes MIDI des quatre accords
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
let musBus: GainNode | null = null, musLp: BiquadFilterNode, musNext = -1;
function tone(type: OscillatorType, f: number, at: number, dur: number, vol: number, f1 = f, cut = 0): void {
  const c = ctx!, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, at);
  if (f1 !== f) o.frequency.exponentialRampToValueAtTime(f1, at + dur * 0.6);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  let out: AudioNode = g;
  if (cut) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = cut; g.connect(f2); out = f2; }
  o.connect(g); out.connect(musBus!); o.start(at); o.stop(at + dur + 0.02);
}
function hiss(at: number, dur: number, vol: number, type: BiquadFilterType, f: number): void {
  const c = ctx!, src = c.createBufferSource(), bq = c.createBiquadFilter(), g = c.createGain(); src.buffer = noiseBuf;
  bq.type = type; bq.frequency.value = f; bq.Q.value = 0.8; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  src.connect(bq).connect(g).connect(musBus!); src.start(at, Math.random() * 0.5); src.stop(at + dur + 0.02);
}
function musStep(k: number, at: number): void {
  const s = k % 16, ch = CHORDS[Math.floor(k / 16) % 4], root = ch[0] - 24;
  if (s === 0 || s === 8 || (s === 11 && (k >> 4) % 2 === 1)) tone('sine', 130, at, 0.3, 0.9, 42);           // grosse caisse
  if (s === 4 || s === 12) { hiss(at, 0.18, 0.35, 'bandpass', 1900); tone('triangle', 200, at, 0.09, 0.25, 150); }   // caisse claire
  if (s % 2 === 0) hiss(at, s === 14 ? 0.16 : 0.035, s % 4 === 2 ? 0.09 : 0.06, 'highpass', 7500);          // charleston
  if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) tone('sawtooth', hz(s === 14 ? root + 7 : root), at, 0.22, 0.2, hz(s === 14 ? root + 7 : root), 420);   // basse
  if (s === 2 || s === 6 || s === 10 || s === 14) for (const m of ch) tone('square', hz(m), at, 0.16, 0.035, hz(m), 1800);   // accords plaqués
  if (s === 0) for (const m of ch) { tone('sine', hz(m + 12), at, 1.9, 0.025); tone('sine', hz(m + 12) * 1.004, at, 1.9, 0.02); }   // nappe
}
/** dist : distance de l'auditeur à la scène (m) ; t : horloge des boucles de danse (s). */
export function updateConcert(dist: number, t: number): void {
  if (!ctx || villeMuette) { musNext = -1; return; }
  const k = Math.max(0, 1 - dist / 60), vol = 0.32 * k ** 1.7 * partConcert;
  if (!musBus) { musBus = ctx.createGain(); musBus.gain.value = 0; musLp = ctx.createBiquadFilter(); musLp.type = 'lowpass'; musLp.frequency.value = 2000; musBus.connect(musLp).connect(sortie); }
  musBus.gain.setTargetAtTime(vol, ctx.currentTime, 0.3); musLp.frequency.setTargetAtTime(700 + 11000 * k * k, ctx.currentTime, 0.3);   // de loin, les aigus se perdent
  if (vol < 0.002) { musNext = -1; return; }
  const end = Math.floor((t + 0.3) / STEP16);
  for (let j = Math.max(musNext, Math.ceil(t / STEP16)); j <= end; j++) musStep(j, ctx.currentTime + (j * STEP16 - t));
  musNext = end + 1;
}

// Passage secret (T64a) : grondement électronique lointain qui monte derrière la porte fermée, puis s'éteint. Basse tenue qui
// ondule, battement sourd étouffé (comme une fête entendue à travers une paroi), sur `duree` s.
export function grondement(duree = 6): void {
  if (!ctx) return;
  const c = ctx, t = c.currentTime, out = c.createGain(), lp = c.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(140, t); lp.frequency.linearRampToValueAtTime(420, t + duree * 0.55); lp.frequency.linearRampToValueAtTime(160, t + duree);
  out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.32, t + duree * 0.45); out.gain.setValueAtTime(0.32, t + duree * 0.7); out.gain.exponentialRampToValueAtTime(0.0008, t + duree);
  lp.connect(out).connect(c.destination);
  const b = c.createOscillator(), b2 = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain();
  b.type = 'sawtooth'; b.frequency.value = 41; b2.type = 'square'; b2.frequency.value = 55.2; lfo.frequency.value = 0.7; lg.gain.value = 6;
  lfo.connect(lg).connect(b.frequency); const bg = c.createGain(); bg.gain.value = 0.35; b.connect(lp); b2.connect(bg).connect(lp);
  for (const o of [b, b2, lfo]) { o.start(t); o.stop(t + duree + 0.05); }
  // battement à 124 temps par minute : grosse caisse étouffée
  for (let at = t + 0.4; at < t + duree - 0.2; at += 60 / 124) {
    const k = c.createOscillator(), kg = c.createGain(); k.type = 'sine'; k.frequency.setValueAtTime(110, at); k.frequency.exponentialRampToValueAtTime(38, at + 0.12);
    kg.gain.setValueAtTime(0.9, at); kg.gain.exponentialRampToValueAtTime(0.001, at + 0.2); k.connect(kg).connect(lp); k.start(at); k.stop(at + 0.22);
  }
}

/** Bruit bref filtré : `s` s, enveloppe `env(u)`, filtre de `f0` à `f1` Hz. */
function bruit(s: number, env: (u: number, i: number) => number, type: BiquadFilterType, f0: number, f1: number, vol: number, retard = 0): void {
  const t = ctx!.currentTime + retard, n = Math.floor(ctx!.sampleRate * s), buf = ctx!.createBuffer(1, n, ctx!.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * env(i / n, i);
  const src = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain(); src.buffer = buf;
  f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + s); g.gain.value = vol; src.connect(f).connect(g).connect(sortie); src.start(t);
}
// Jet de feu des éléphants de la nuit : grondement soufflé de deux secondes ; volume de 0 à 1.
export function souffle(volume = 1): void {
  if (!ctx || volume <= 0.03) return;
  bruit(2.2, u => Math.min(1, u * 12) * (1 - u) ** 0.6 * (0.75 + 0.25 * Math.sin(u * 90)), 'lowpass', 900, 320, 0.6 * volume);
}
// Barrissement : note cuivrée qui monte, tremble et retombe ; `h` : hauteur de la voix.
export function barrit(volume = 1, h = 1): void {
  if (!ctx || volume <= 0.03) return;
  const t = ctx.currentTime, g = ctx.createGain(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 1150 * h; f.Q.value = 0.9;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32 * volume, t + 0.08); g.gain.setValueAtTime(0.32 * volume, t + 0.55); g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
  lfo.frequency.value = 27; lg.gain.value = 38 * h; lfo.connect(lg); lfo.start(t); lfo.stop(t + 1);
  for (const k of [1, 1.503]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(330 * h * k, t); o.frequency.exponentialRampToValueAtTime(760 * h * k, t + 0.18); o.frequency.linearRampToValueAtTime(690 * h * k, t + 0.55); o.frequency.exponentialRampToValueAtTime(380 * h * k, t + 0.95); lg.connect(o.frequency); o.connect(f); o.start(t); o.stop(t + 1); }
  f.connect(g).connect(sortie);
}
// Fusée qui éclate au loin : coup sourd, et pour les saules un long crépitement.
export function petard(volume = 1, crepite = false): void {
  if (!ctx || volume <= 0.03) return;
  bruit(0.9, u => (1 - u) ** 4, 'lowpass', 900, 90, 0.8 * volume);
  if (crepite) bruit(1.6, u => (Math.random() < 0.004 ? 9 : 0) * (1 - u), 'highpass', 1800, 2600, 0.25 * volume, 0.35);
}

// Monde de Noël. Lame qui mord la glace ou ski qui racle : souffle aigu et bref ; volume de 0 à 1.
export function crisse(volume = 1): void { if (ctx && volume > 0.03) bruit(0.16 + 0.16 * volume, u => Math.sin(Math.PI * Math.min(1, u * 1.6)) * (1 - u), 'bandpass', 2600, 4600, 0.5 * volume); }
/** Note de cloche : partiels inharmoniques qui s'éteignent. */
function cloche(f: number, vol: number, duree: number, retard = 0): void {
  const t = ctx!.currentTime + retard; for (const [r, a, d] of [[1, 1, 1], [2.76, 0.5, 0.6], [5.4, 0.25, 0.35]]) { const o = ctx!.createOscillator(), g = ctx!.createGain(); o.frequency.value = f * r; g.gain.setValueAtTime(vol * a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + duree * d); o.connect(g).connect(sortie); o.start(t); o.stop(t + duree * d); }
}
/** Grelots du traîneau. */
export function grelots(volume = 1): void { if (!ctx || volume <= 0.04) return; for (let k = 0; k < 4; k++) cloche(2350 + 420 * Math.random(), 0.035 * volume, 0.16, k * 0.035 + 0.02 * Math.random()); }
/** Coup de carabine : claquement sec, souffle, écho des façades. */
export function coupDeFeu(volume = 1): void { if (!ctx) return; bruit(0.05, u => (1 - u) ** 2, 'highpass', 1800, 900, 0.9 * volume); bruit(0.3, u => (1 - u) ** 4, 'lowpass', 1500, 180, 0.8 * volume); bruit(0.7, u => (1 - u) ** 3, 'lowpass', 700, 200, 0.16 * volume, 0.19); }
/** Plaque d'acier touchée. */
export function plaque(volume = 1): void { if (ctx) cloche(1180, 0.22 * volume, 0.9, 0.05); }
/** Battement de cœur : deux coups sourds. */
export function coeur(volume = 1): void { if (!ctx) return; bruit(0.09, u => Math.sin(Math.PI * u), 'lowpass', 90, 55, 1.6 * volume); bruit(0.08, u => Math.sin(Math.PI * u), 'lowpass', 75, 50, 1.1 * volume, 0.16); }
/** Culasse : deux clics. */
export function culasse(): void { if (!ctx) return; bruit(0.03, u => 1 - u, 'highpass', 2400, 1800, 0.35, 0.12); bruit(0.04, u => 1 - u, 'highpass', 1900, 1500, 0.4, 0.26); }
/** Sifflet à bille du voiturier : deux coups, le second plus long, roulés par la bille. */
export function coupDeSifflet(volume = 1): void {
  if (!ctx || volume <= 0.04) return;
  const c = ctx, t0 = c.currentTime + 0.25;
  for (const [d, l] of [[0, 0.16], [0.24, 0.5]]) {
    const o = c.createOscillator(), r = c.createOscillator(), rg = c.createGain(), g = c.createGain(), t = t0 + d;
    o.type = 'triangle'; o.frequency.setValueAtTime(2250, t); o.frequency.linearRampToValueAtTime(2420, t + 0.05); o.frequency.linearRampToValueAtTime(2300, t + l);
    r.frequency.value = 34; rg.gain.value = 130; r.connect(rg).connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07 * volume, t + 0.02); g.gain.setValueAtTime(0.07 * volume, t + l - 0.05); g.gain.linearRampToValueAtTime(0, t + l);
    o.connect(g).connect(c.destination); o.start(t); r.start(t); o.stop(t + l + 0.02); r.stop(t + l + 0.02);
  }
  bruit(0.7, u => (u < 0.24 || u > 0.35 ? 1 : 0) * 0.5, 'highpass', 2600, 2600, 0.02 * volume, 0.25);
}
/** Sonnette de vélo (T866b) : deux coups de timbre, « dring-dring ». */
export function sonnette(volume = 1): void { if (!ctx || volume <= 0.04) return; for (const r of [0, 0.045, 0.14, 0.185]) cloche(r < 0.1 ? 2090 : 2160, 0.075 * volume, 0.42, r); }
/** Tasse posée sur le marbre (T856b) : soucoupe, puis cuillère. */
export function tasse(volume = 1, retard = 0): void { if (!ctx || volume <= 0.04) return; cloche(1900, 0.05 * volume, 0.1, retard); cloche(3150, 0.03 * volume, 0.22, retard + 0.07); }
/** Une page qu'on tourne, un livre qu'on secoue (T868b) : papier froissé, puis la page qui retombe. */
export function feuillet(volume = 1, retard = 0): void { if (!ctx || volume <= 0.04) return; bruit(0.22, u => Math.sin(Math.PI * u) * (0.5 + 0.5 * Math.random()), 'bandpass', 2400, 5200, 0.3 * volume, retard); bruit(0.05, u => (1 - u) ** 2, 'lowpass', 1500, 600, 0.35 * volume, retard + 0.2); }
/** La paume sur les lattes d'un banc (T867b). */
export function tapote(volume = 1, retard = 0): void { if (!ctx || volume <= 0.04) return; bruit(0.07, u => (1 - u) ** 3, 'lowpass', 520, 190, 0.8 * volume, retard); }
/** Boule de pétanque qui tombe dans le sable (T859b) ; `choc` : elle en a touché une autre, acier contre acier. */
export function boule(volume = 1, choc = false): void { if (!ctx || volume <= 0.04) return; bruit(0.12, u => (1 - u) ** 3, 'lowpass', 420, 120, 0.9 * volume); if (choc) { cloche(2150, 0.11 * volume, 0.16); cloche(2830, 0.08 * volume, 0.12, 0.012); } }
/** Le téléphone de l'influenceur (T870b) : deux bips du retardateur, puis l'obturateur, au bout de ses trois pas. */
export function declencheur(volume = 1): void { if (!ctx || volume <= 0.04) return; for (const r of [2.5, 3.1]) cloche(1760, 0.022 * volume, 0.07, r); for (const [r, f] of [[3.7, 4200], [3.78, 2600]]) bruit(0.035, u => (1 - u) ** 3, 'bandpass', f, f * 0.7, 0.5 * volume, r); }
/** Papier du sac de miettes (T872b) : trois froissements. */
export function papier(volume = 1, retard = 0): void { if (!ctx || volume <= 0.04) return; for (const r of [0, 0.09, 0.2]) bruit(0.07, u => Math.sin(Math.PI * u) * (Math.random() < 0.35 ? 1 : 0.15), 'highpass', 2600, 3800, 0.16 * volume, retard + r); }
/** Un cahot de valise à roulettes sur le pavé (T857b) : deux petites roues dures, jamais tout à fait pareilles. */
export function roulette(volume = 1): void { if (!ctx || volume <= 0.04) return; const f = 700 + 500 * Math.random(); for (const r of [0, 0.028]) bruit(0.035, u => (1 - u) ** 2, 'bandpass', f, f * 0.6, 0.4 * volume, r); }
/** La serpillière mouillée passée sur le trottoir (T865b) : deux allers-retours de drap trempé. */
export function serpilliere(volume = 1): void { if (!ctx || volume <= 0.04) return; for (const [r, f] of [[0, 900], [0.32, 1250]]) bruit(0.28, u => Math.sin(u * Math.PI) ** 2, 'bandpass', f, f * 1.6, 0.32 * volume, r); }
/** Le seau de fer posé et qui prend un poids (T865b). */
export function seau(volume = 1): void { if (!ctx || volume <= 0.04) return; cloche(410, 0.1 * volume, 0.35, 0.3); cloche(655, 0.06 * volume, 0.25, 0.32); bruit(0.09, u => (1 - u) ** 2, 'lowpass', 500, 160, 0.5 * volume, 0.3); }
/** Un ticket arraché du rouleau, d'un coup sec (T871b), `retard` secondes plus tard. */
export function ticket(volume = 1, retard = 0): void { if (!ctx || volume <= 0.04) return; bruit(0.13, (u, i) => (i % 190 < 95 ? 1 : 0.35) * (1 - u), 'highpass', 1700, 4200, 0.3 * volume, retard); }
