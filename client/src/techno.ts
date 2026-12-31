// T64d — la techno de la nuit du festival : boucle originale synthétisée, comme la musique du concert (audio.ts, T24), sans aucun
// fichier, aucun morceau ni aucun air existants. Grosse caisse sur tous les temps, basse qui roule entre deux coups, charleston à
// contretemps, filtre qui s'ouvre lentement, et un cycle de 32 mesures (shared/cube.ts : rythme, plein, pause, montée, chute) pour
// ne pas lasser. Même horloge et même tempo que le concert (120 à la minute), même tonalité (la mineur) : les deux tombent ensemble,
// et la plus proche fait baisser l'autre (jeu/cube.ts).
// Pour un haut-parleur de téléphone, qui ne rend presque rien sous 200 Hz (revue du 23 déc. : 92 % de l'énergie de la chute y
// était) : la grosse caisse a un corps (elle part de 230 Hz) et un clic (bruit vers 3 kHz), et le bas passe par une saturation
// douce qui lui donne des harmoniques ; les mesures d'une même section diffèrent (basse, charleston, accords : des calculs sur le
// numéro de la mesure, pas un air).
// Coût sur un téléphone : 28 nœuds audio créés quand on entre à portée, de nuit ; ensuite AUCUN nœud par note, seulement des
// automations sur ces voix tenues (le concert, lui, crée ~40 nœuds par seconde). Hors de portée, de jour ou en sourdine : tout est
// arrêté et débranché, rien n'est programmé.
import { BAR } from '@shared/concert';
import { CHUTE, CYCLE, DOUBLE, energie, MONTEE, PAUSE, PLEIN_JEU, sectionDe } from '@shared/cube';
import { coupures, sonCommun } from './audio';
import { sourdine } from './audio-sourdine';

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
// Quatre mesures : la mineur, la mineur, fa, sol (fondamentales de la basse, accords plaqués)
const BASSE = [33, 33, 29, 31], ACCORDS = [[57, 60, 64], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
// Gamme de l'arpège : la mineur pentatonique sur deux octaves ; le motif est un calcul, pas un air
const GAMME = [57, 60, 62, 64, 67, 69, 72, 74, 76];
export const NIVEAU_MIX = 1;

export interface Techno {
  /** Programme le pas k (double croche n° k de l'horloge) à l'instant `at` du contexte. */
  pas(k: number, at: number): void;
  arreter(at: number): void;
}
/** Les voix, tenues : on n'en crée plus ensuite. `dest` reçoit le mélange. */
export function creerTechno(c: BaseAudioContext, bruit: AudioBuffer, dest: AudioNode): Techno {
  const gain = (v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
  const osc = (type: OscillatorType, f: number) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const filtre = (type: BiquadFilterType, f: number, q: number) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const mix = gain(NIVEAU_MIX); mix.connect(dest);
  // le bas (grosse caisse et basse) dans une saturation douce : des harmoniques de 150 à 900 Hz, audibles sur un téléphone ;
  // sa sortie est ramenée à 0,75 pour que le grave ne couvre pas le reste
  const sat = c.createWaveShaper(), courbe = new Float32Array(257); for (let i = 0; i < 257; i++) courbe[i] = 0.75 * Math.tanh(2.2 * (i / 128 - 1)) / Math.tanh(2.2);
  sat.curve = courbe; sat.connect(mix);
  // grosse caisse
  const ko = osc('sine', 46), kg = gain(); ko.connect(kg).connect(sat);
  // basse : dent de scie dans un passe-bas résonant (c'est lui qui s'ouvre)
  const bo = osc('sawtooth', 55), bf = filtre('lowpass', 300, 5), bg = gain(); bo.connect(bf).connect(bg).connect(sat);
  // bruit : charleston, claquement, souffle de la montée
  const ns = c.createBufferSource(); ns.buffer = bruit; ns.loop = true;
  const hf = filtre('highpass', 8500, 0.7), hg = gain(); ns.connect(hf).connect(hg).connect(mix);
  const cf = filtre('bandpass', 1700, 1.1), cg = gain(); ns.connect(cf).connect(cg).connect(mix);
  const rf = filtre('bandpass', 300, 2.5), rg = gain(); ns.connect(rf).connect(rg).connect(mix);
  // le clic de la grosse caisse : un éclat de bruit vers 3 kHz
  const kf = filtre('bandpass', 3000, 0.9), kc = gain(); ns.connect(kf).connect(kc).connect(mix);
  // accords plaqués : trois dents de scie
  const so = [osc('sawtooth', 220), osc('sawtooth', 262), osc('sawtooth', 330)], sf = filtre('lowpass', 900, 1.5), sg = gain();
  for (const o of so) o.connect(sf); sf.connect(sg).connect(mix);
  // arpège, avec un écho (croche pointée)
  const ao = osc('square', 440), af = filtre('lowpass', 2400, 2), ag = gain(), ad = c.createDelay(1), ar = gain(0.38);
  ad.delayTime.value = 3 * DOUBLE; ao.connect(af).connect(ag); ag.connect(mix); ag.connect(ad); ad.connect(ar).connect(ad); ad.connect(mix);
  const sources: AudioScheduledSourceNode[] = [ko, bo, ns, ...so, ao];
  for (const s of sources) s.start();
  // une note : attaque courte, extinction ; les pas arrivent dans l'ordre, chaque enveloppe finit avant la suivante
  const note = (g: GainNode, at: number, vol: number, dur: number) => { g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); };
  return {
    pas(k, at) {
      const m = Math.floor(k / 16), s = k - m * 16, b = s & 3, sec = sectionDe(m), mc = ((m % CYCLE) + CYCLE) % CYCLE, e = energie(k * DOUBLE);
      const bat = sec !== PAUSE && sec !== MONTEE, riche = sec === PLEIN_JEU || sec === CHUTE;
      // d'une mesure à l'autre : v, sa place dans la phrase de quatre ; impaire ou non ; un accent qui tourne
      const v = mc & 3, impaire = (mc & 1) === 1, accent = ((s * 3 + mc * 5) % 7) / 6;
      // le filtre de la basse suit l'énergie, et s'ouvre lentement sur huit mesures
      bf.frequency.setTargetAtTime(170 + 2300 * e * e * (0.55 + 0.45 * ((mc % 8) * 16 + s) / 128), at, 0.04);
      // grosse caisse sur tous les temps ; elle se tait deux temps avant la pause
      if (bat && b === 0 && !(mc === 15 && s >= 8)) {
        ko.frequency.setValueAtTime(230, at); ko.frequency.exponentialRampToValueAtTime(48, at + 0.13); note(kg, at, 1, 0.34);
        note(kc, at, 0.4, 0.012);
      }
      // basse qui roule : les trois doubles croches entre deux coups ; l'octave et l'accent changent de place à chaque mesure,
      // et la dernière mesure de la phrase finit en montant
      if (bat && b !== 0) {
        const haut = riche && b === 3 && (s === (impaire ? 3 : 7) || s === 15), monte = v === 3 && s >= 13 ? [0, 3, 5, 7][s - 12] : 0;
        bo.frequency.setValueAtTime(hz(BASSE[m & 3] + (haut ? 12 : 0) + monte), at); note(bg, at, 0.36 + 0.16 * accent, 0.11);
      }
      // sans grosse caisse (pause, montée) : la basse tient une note grave par mesure, pour que le fond ne se vide pas
      if (!bat && s === 0) {
        bo.frequency.setValueAtTime(hz(BASSE[m & 3]), at);
        bg.gain.setValueAtTime(0.0001, at); const tenue = sec === MONTEE ? 0.075 : 0.1;
        bg.gain.linearRampToValueAtTime(tenue, at + 0.06); bg.gain.setValueAtTime(tenue, at + 1.5); bg.gain.linearRampToValueAtTime(0.0001, at + 1.9);
      }
      // charleston : ouvert à contretemps (et une levée à la fin des mesures impaires), fermé entre deux quand la musique est
      // pleine ; dans la montée, il se resserre
      if (sec === MONTEE) note(hg, at, 0.05 + 0.08 * e, 0.03);
      else if (b === 2 || (impaire && s === 15 && bat)) note(hg, at, sec === PAUSE ? 0.12 : b === 2 ? 0.3 : 0.18, 0.1);
      else if (riche && b !== 0) note(hg, at, 0.05 + 0.07 * accent, 0.03);
      // claquement sur 2 et 4, un coup fantôme en fin de phrase ; roulement de la montée : croches, puis doubles croches
      if (riche && (s === 4 || s === 12)) note(cg, at, 0.4, 0.13);
      else if (riche && ((v === 3 && s === 15) || (v === 1 && s === 11))) note(cg, at, 0.14, 0.08);
      if (sec === MONTEE && (mc >= 22 || (s & 1) === 0)) note(cg, at, 0.07 + 0.17 * (mc - 20 + s / 16) / 4, 0.07);
      // souffle qui monte pendant les quatre mesures de la montée, coupé net à la chute
      if (mc === 20 && s === 0) {
        const T = 4 * BAR;
        rf.frequency.setValueAtTime(300, at); rf.frequency.exponentialRampToValueAtTime(6500, at + T - 0.05);
        rg.gain.setValueAtTime(0.0001, at); rg.gain.exponentialRampToValueAtTime(0.2, at + T - 0.06); rg.gain.linearRampToValueAtTime(0.0001, at + T - 0.01);
      }
      // accords plaqués à contretemps : deux rythmes, selon que la mesure est paire ou impaire
      if (riche && (s === 2 || s === 10 || s === (impaire ? 7 : sec === CHUTE ? 6 : -1) || (sec === CHUTE && impaire && s === 14))) {
        const ch = ACCORDS[m & 3]; for (let i = 0; i < 3; i++) so[i].frequency.setValueAtTime(hz(ch[i]) * (1 + 0.003 * (i - 1)), at);
        sf.frequency.setTargetAtTime(600 + 2600 * e, at, 0.02); note(sg, at, 0.3, 0.2);
      }
      // arpège : dans la pause, la montée, la chute, et la seconde moitié du plein ; des silences calculés
      if ((sec === PAUSE || sec === MONTEE || sec === CHUTE || (sec === PLEIN_JEU && mc >= 12)) && (s * 7 + m) % 3 !== 0) {
        ao.frequency.setValueAtTime(hz(GAMME[(s * 5 + (m & 3) * 3 + (s >> 2) * 2) % GAMME.length]), at);
        af.frequency.setTargetAtTime(900 + 3200 * e, at, 0.02); note(ag, at, sec === CHUTE ? 0.12 : sec === PLEIN_JEU ? 0.1 : sec === MONTEE ? 0.12 : 0.15, 0.1);
      }
    },
    arreter(at) {
      for (const s of sources) s.stop(at);
      ko.onended = () => { for (const n of [mix, sat, kg, kf, kc, bf, bg, hf, hg, cf, cg, rf, rg, sf, sg, af, ag, ad, ar, ...sources]) n.disconnect(); };
    },
  };
}

// --- En jeu : selon le niveau (0 de jour ou hors de portée), sur l'horloge du concert ---
export const VOLUME = 0.3, SEUIL_MARCHE = 0.008, SEUIL_ARRET = 0.004, REPOS = 2;
interface Etat { t: Techno; bus: GainNode; lp: BiquadFilterNode }
let jeu: Etat | null = null, suivant = -1, arret = -1e9;
coupures.push(() => { if (jeu) jeu.bus.gain.value = 0; });
/** niveau : 0..1 (shared/cube.ts, niveauTechno) ; t : horloge du concert (s). Rien n'est créé ni programmé sous SEUIL_ARRET. */
export function majTechno(niveau: number, t: number, son = sonCommun()): void {
  if (!son) return;
  niveau *= 1 - sourdine.k;   // la grande tente l'étouffe (audio-sourdine.ts)
  const c = son.ctx, now = c.currentTime;
  if (!jeu) {
    // REPOS : au bord de la portée, on ne recrée pas les voix à chaque pas
    if (niveau < SEUIL_MARCHE || Math.abs(now - arret) < REPOS) return;
    const bus = c.createGain(), lp = c.createBiquadFilter(); bus.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 400;
    bus.connect(lp).connect(c.destination);
    jeu = { t: creerTechno(c, son.bruit, bus), bus, lp }; suivant = -1;
  }
  const j = jeu;
  if (niveau < SEUIL_ARRET) {
    j.bus.gain.setTargetAtTime(0, now, 0.05); j.t.arreter(now + 0.3);
    setTimeout(() => { j.bus.disconnect(); j.lp.disconnect(); }, 600);
    jeu = null; arret = now; return;
  }
  // de loin, les aigus se perdent : il ne reste que le battement sourd
  j.bus.gain.setTargetAtTime(VOLUME * niveau, now, 0.3); j.lp.frequency.setTargetAtTime(260 + 15000 * niveau * niveau, now, 0.3);
  const fin = Math.floor((t + 0.3) / DOUBLE);
  for (let k = Math.max(suivant, Math.ceil(t / DOUBLE)); k <= fin; k++) j.t.pas(k, now + (k * DOUBLE - t));
  suivant = fin + 1;
}
export const technoJoue = () => jeu !== null;
