// Choix du mouvement capturé d'un promeneur (T1495), dans la banque de T1494 : départ (droit, ou en tournant), arrêt, virage sur place, attentes,
// et sa marche à lui. Rien n'est cherché à chaque image : un clip se choisit au changement d'état, par l'angle à prendre, la phase du pas et la
// distance qui reste ; raccord.ts fond le passage, pieds.ts tient les pieds.
// La simulation part et s'arrête en 0,2 s et tourne en 0,3 s, trop vite pour un corps. Le corps dessiné la suit donc d'un peu de retard sur SON
// trajet (RETARD m en marche, 0 à l'arrêt), jamais à côté ni devant : là où il passe, elle est passée. Ce retard se prend au départ (le clip part
// plus lentement qu'elle) et se rend à l'arrêt (il reste de quoi finir ses pas). Ni la simulation ni le réseau n'en savent rien.
// Éteint sans banque (`armer`), sans `Pose.choix`, et dès qu'autre chose prend le corps : l'allure d'aujourd'hui, retard rendu en 0,2 s.
import { hypot } from '@shared/maths';
import { ORDRE, type FabriqueCouche, type Pose } from './couche';
import { alea } from './maintiens';
import { B, FS, NB, sstep, type Clip } from './squelette';
import { lireMouvement, miroir, PAS, type Banque, type Mouvement } from './mouvements';

/** LIBRE : l'allure d'aujourd'hui. */
const LIBRE = 0, ATTENTE = 1, DEPART = 2, MARCHE = 3, ARRET = 4, VIRAGE = 5;
/** m : retard en marche, et au plus ; rythme des clips (1 : celui de la capture) */
export const RETARD_MAX = 0.45;
const RETARD = 0.3, MOU = 0.05, RYTHME = [1.25, 1.8], RYTHME_VIRAGE = 1.6;
// m/s : en route (V_PART) ou arrêté (V_STOP), marge contre le battement ; au-delà de V_COURT il court : l'allure d'aujourd'hui
const V_PART = 0.45, V_STOP = 0.3, V_COURT = 2.3;
// vitesse (m/s) à laquelle un câlin, un coup ou une chute reprend le retard ; `Pose.choix` sous lequel ni départ ni arrêt capturé ne commence,
// et sous lequel celui qui est en cours lâche (deux valeurs : sans battement autour du seuil)
const RENDU_GESTE = 1.4, PRES = 0.5, LACHE = 0.3;
// m/s : vitesse à laquelle le retard se rend ; rad : en deçà de SUIT le corps se tourne sans bouger les pieds ; jusqu'à DEMI, les petits pas d'aujourd'hui ; au-delà, un virage capturé
const RENDU = 0.7, SUIT = 0.35, DEMI = 0.87, W_SUIT = 1.2;
/** de la phase de la banque (0 : pied droit posé, gauche qui part) à celle de locomotion.ts (pieds côte à côte à 0,25 et 0,75) */
const DECALAGE = 0.25;
const IMAGES = 32, TRACE = 64, MAILLE = 0.015, ATTENTES = ['calme', 'appui', 'pas', 'regard', 'longue'], MAINTIEN = ATTENTES.length;
const SORTES = ['', '_souple', '_tranquille', '_flaneur', '_vive', '_pressee'];
const JAMBES = [B.thigh_l, B.calf_l, B.foot_l, B.thigh_r, B.calf_r, B.foot_r];

/** Un clip et ce que le choix en lit, par image : chemin fait vers sa direction finale (hauteurs de hanche), part du virage faite, phase du pas (sans retour à 0). */
export interface Piste { m: Mouvement; av: Float32Array; part: Float32Array; ph: Float32Array }
/** Les clips d'un sexe ; `tournants` : vers la gauche puis la droite, à 60, 120 et 180°. */
export interface Jeu { departs: [Piste, Piste]; tournants: [Piste[], Piste[]]; arrets: [Piste, Piste]; virages: [Piste[], Piste[]]; attentes: Mouvement[]; marches: Clip[] }

const tour = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** Valeur d'une table du clip à l'instant t. */
const lire = (p: Piste, a: Float32Array, t: number) => { const f = Math.max(0, Math.min(1, t / p.m.dur)) * (p.m.n - 1), i = Math.min(p.m.n - 2, Math.floor(f)); return a[i] + (a[i + 1] - a[i]) * (f - i); };
/** Écart de deux images aux jambes, et au sens où elles vont. */
function ecartJambes(a: Float32Array, o: number, da: number, b: Float32Array, p: number, db: number): number {
  let s = 0; for (const j of JAMBES) { let d = 0, v = 0; for (let k = j * 4; k < j * 4 + 4; k++) { d += a[o + k] * b[p + k]; }
    const sg = d < 0 ? -1 : 1; for (let k = j * 4; k < j * 4 + 4; k++) v += ((a[o + da + k] - a[o - da + k]) * sg - (b[p + db + k] - b[p - db + k])) ** 2; s += 1 - d * d + 0.15 * v; }
  return s;
}
function piste(m: Mouvement, marche: Clip): Piste {
  const { n: nf, data } = m, av = new Float32Array(nf), part = new Float32Array(nf), ph = new Float32Array(nf), a = m.tourne * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  for (let f = 0; f < nf; f++) {
    const o = f * PAS + FS, d = (data[o] - data[FS]) * c - (data[o + 1] - data[FS + 1]) * s, w = a ? (data[o + 2] - data[FS + 2]) / a : sstep(0, 0.6, f / (nf - 1));
    av[f] = f ? Math.max(av[f - 1], d) : 0; part[f] = f ? Math.max(part[f - 1], Math.min(1, w)) : 0;
  }
  // phase : de proche en proche, depuis le bout qui est en marche ; la marche neutre du même sexe sert de règle
  const arret = m.famille === 'arret', k0 = arret ? 0 : nf - 1, pas = arret ? 1 : -1, dt = m.dur / (nf - 1), max = dt * 1.5 / marche.dur;
  ph[k0] = (arret ? m.debut : m.fin).phase ?? 0; if (!arret && ph[k0] < 0.5) ph[k0] += 1;
  for (let f = k0 + pas; f >= 0 && f < nf; f += pas) {
    let mieux = 1e9, u = 0; if (f > 0 && f < nf - 1) for (let j = 0; j <= 8; j++) {
      const p = (ph[f - pas] + pas * max * j / 8 + 2) % 1, e = ecartJambes(data, f * PAS, PAS, marche.data, (1 + Math.round((p + DECALAGE) * IMAGES) % IMAGES) * FS, FS); if (e < mieux) { mieux = e; u = max * j / 8; }
    }
    ph[f] = ph[f - pas] + pas * u;
  }
  return { m, av, part, ph };
}
/** Une marche de la banque, une foulée, à la phase de locomotion.ts ; une image de plus à chaque bout pour lire son sens. */
function marcheDe(m: Mouvement): Clip {
  const data = new Float32Array((IMAGES + 2) * FS), lu = new Float32Array(PAS);
  for (let f = -1; f <= IMAGES; f++) {
    lireMouvement(m, ((f / IMAGES - DECALAGE + 2) % 1) * m.dur, 0, FS, lu); let d = 0;
    for (let b = 0; b < NB; b++) { d = 0; const k = b * 4, o = (f + 1) * FS + k, l = hypot(hypot(lu[k], lu[k + 1]), hypot(lu[k + 2], lu[k + 3]));
      if (f >= 0) for (let j = 0; j < 4; j++) d += lu[k + j] * data[o - FS + j];
      for (let j = 0; j < 4; j++) data[o + j] = lu[k + j] / l * (d < 0 ? -1 : 1); }
    for (let j = NB * 4; j < FS; j++) data[(f + 1) * FS + j] = lu[j];
  }
  return { n: IMAGES, dur: m.dur, loop: true, speed: m.vit[1], data };
}
/** Les clips d'un sexe, lus une fois (8 ms par sexe sur un ordinateur : le jeu laisse passer une image entre les deux). */
export function preparer(b: Banque, x: 'h' | 'f'): Jeu {
  const regle = marcheDe(b[x + '_marche']), p = (nom: string) => piste(b[x + nom], regle); let rang = Object.keys(b).length + (x === 'h' ? 0 : 20);
  // des deux côtés captés, celui qui avance assez vite pour que la simulation ne prenne pas trop d'avance ; l'autre côté est son miroir
  const mieux = (a: number): [Piste, Piste] => {
    const [g, d] = ['_g', '_d'].map(c => p(`_depart${a}${c}`)), perd = (q: Piste) => q.m.dur - q.av[q.m.n - 1], q = perd(g) <= perd(d) ? g : d, r = piste(miroir(q.m, q.m.nom + '_m', rang++), regle);
    return q === g ? [g, r] : [r, d];
  };
  const t = [60, 120, 180].map(mieux), cote = (c: string) => [p('_virage90' + c), p('_virage180' + c)];
  return { departs: [p('_depart'), p('_depart_m')], tournants: [t.map(q => q[0]), t.map(q => q[1])], arrets: [p('_arret'), p('_arret_m')], virages: [cote('_g'), cote('_d')],
    attentes: ATTENTES.map(a => b[`${x}_attente_${a}`]), marches: SORTES.map(s => { const c = marcheDe(b[`${x}_marche${s}`]); return { ...c, data: c.data.subarray(FS, (IMAGES + 1) * FS) }; }) };
}
let jeux: [Jeu, Jeu] | null = null;
/** Les clips sont prêts (hommes, femmes) ; `null` : l'allure d'aujourd'hui pour tous. */
export function armer(j: [Jeu, Jeu] | null): void { jeux = j; }

/** La marche d'une personne : tirée parmi celles que sa vitesse (hauteurs de hanche par seconde) peut jouer sans courir ni traîner. */
export function marcheChoisie(j: Jeu, cle: number, v: number): number {
  let n = 0, tire = alea(cle, 71), mieux = 0, e = 9;
  const va = (k: number) => { const r = v / j.marches[k].speed; return r > 0.72 && r < 1.45; };
  for (let k = 0; k < j.marches.length; k++) { if (va(k)) n++; const d = Math.abs(Math.log(v / j.marches[k].speed)); if (d < e) { e = d; mieux = k; } }
  if (!n) return mieux; tire = Math.floor(tire * n);
  for (let k = 0; k < j.marches.length; k++) if (va(k) && tire-- === 0) return k;
  return mieux;
}
/** Rien d'autre que marcher, se tenir debout ou se tourner. */
const ordinaire = (q: Pose) => q.choix !== undefined && !((q.tilt ?? 0) > 0) && !((q.lift ?? 0) > 0.01) && !((q.hang ?? 0) > 0) && !q.hug && !q.lull && q.act === undefined && !q.selfie && !q.huddle && !q.sert
  && q.loop === undefined && !q.parle && q.maintien === undefined && q.carac === undefined && !q.grimpe && !q.pente && !q.elan && !q.arc && !q.glisse && !q.ski && !q.trott && !q.assise && !q.appui && !q.pierre && !q.wagon && !q.batte && !q.menottes
  && q.emo === undefined && q.reac === undefined && q.ax === undefined && !q.loin && !q.crowd;

export const choix: FabriqueCouche = k => {
  const { n, femme } = k;
  // par personne : état, clip en cours (rang dans sa liste), combien d'attentes jouées, pied du dernier arrêt, marche (-1 : pas encore tirée)
  const et = new Uint8Array(n), clip = new Uint8Array(n), nb = new Int16Array(n), pied = new Uint8Array(n), joue = new Uint8Array(n).fill(9), mar = new Int8Array(n).fill(-1);
  // instant dans le clip, rythme, temps dans l'état, temps où le corps est libre ; cap dessiné, au début du clip, angle à prendre ; écart de cap rendu peu à peu
  const tc = new Float32Array(n), ry = new Float32Array(n), te = new Float32Array(n), calme = new Float32Array(n), cap = new Float64Array(n), h0 = new Float64Array(n), ang = new Float32Array(n), eh = new Float32Array(n);
  // chemin : fait par la simulation, fait par le corps, au début du clip (ou longueur de ce qui reste à l'arrêt) ; vitesse lissée, direction du mouvement, temps que le cap de la simulation ne bouge plus, durée du maintien
  const sim = new Float64Array(n), des = new Float64Array(n), base = new Float64Array(n), vm = new Float32Array(n), dir = new Float64Array(n), fixe = new Float32Array(n), hs = new Float64Array(n), fin = new Float32Array(n), derive = new Float32Array(n), foulee = new Float32Array(n);
  // trace de la simulation : place, cap et chemin tous les MAILLE m
  const tx = new Float64Array(n * TRACE), ty = new Float64Array(n * TRACE), th = new Float64Array(n * TRACE), ts = new Float64Array(n * TRACE), it = new Uint8Array(n), lx = new Float64Array(n), ly = new Float64Array(n);
  let X = 0, Y = 0, H = 0;
  const note = (i: number, x: number, y: number, h: number) => { const o = i * TRACE + (it[i] = (it[i] + 1) % TRACE); tx[o] = x; ty[o] = y; th[o] = h; ts[o] = sim[i]; };
  /** place et cap de la simulation quand elle avait fait le chemin s (dans X, Y, H) */
  const place = (i: number, q: Pose, s: number) => {
    X = q.x; Y = q.y; H = q.h; let s1 = sim[i];
    for (let j = 0; j < TRACE; j++) {
      const o = i * TRACE + (it[i] - j + TRACE) % TRACE;
      if (ts[o] <= s) { const u = s1 > ts[o] ? (s - ts[o]) / (s1 - ts[o]) : 1; X = tx[o] + (X - tx[o]) * u; Y = ty[o] + (Y - ty[o]) * u; H = th[o] + tour(H - th[o]) * u; return; }
      X = tx[o]; Y = ty[o]; H = th[o]; s1 = ts[o];
    }
  };
  /** chemin du corps : jamais devant la simulation, jamais plus de RETARD_MAX derrière ; là, il avance à sa vitesse à elle (`pas` m), pas par les sauts de ses pas à 60 Hz */
  const tenir = (i: number, pas: number, s: number) => Math.min(sim[i], Math.max(s, sim[i] - RETARD_MAX - MOU, Math.min(des[i] + pas, sim[i] - RETARD_MAX)));
  const entre = (i: number, e: number) => { et[i] = e; te[i] = tc[i] = 0; };
  const attend = (i: number, cle: number, maintien = 0) => {
    entre(i, ATTENTE); derive[i] = 0; const c = Math.floor(alea(cle, 500 + (nb[i]++ & 4095)) * (MAINTIEN + 1));
    // jamais la même attente deux fois de suite : le raccord ne verrait pas qu'elle recommence
    clip[i] = maintien ? MAINTIEN : c === joue[i] ? (c + 1) % (MAINTIEN + 1) : c; joue[i] = clip[i]; fin[i] = maintien || 9 + 5 * alea(cle, 300 + (nb[i] & 4095));
  };
  const marche = (i: number) => { entre(i, MARCHE); };
  // tout près du joueur, pas de clip qui prend du retard : il part du pas d'aujourd'hui
  const part = (i: number, j: Jeu, q: Pose) => {
    if (q.choix! < PRES) { place(i, q, des[i]); eh[i] = tour(cap[i] - H); marche(i); return; }
    const a = tour(dir[i] - cap[i]), c = Math.round(Math.abs(a) / (Math.PI / 3)); entre(i, DEPART); h0[i] = cap[i]; ang[i] = a; base[i] = des[i]; ry[i] = RYTHME[0];
    clip[i] = c === 0 ? pied[i] : 2 + (a > 0 ? 0 : 3) + c - 1;
  };
  const pisteDepart = (i: number, j: Jeu) => clip[i] < 2 ? j.departs[clip[i]] : j.tournants[clip[i] < 5 ? 0 : 1][(clip[i] - 2) % 3];
  const pisteVirage = (i: number, j: Jeu) => j.virages[clip[i] >> 1][clip[i] & 1];
  /** l'arrêt qui convient : le pied et l'instant où le clip est à la même phase du pas, avec à peu près le chemin qui reste */
  const arrete = (i: number, j: Jeu, reste: number, phase: number, hanche: number) => {
    let mieux = 1e9; entre(i, ARRET); base[i] = reste;
    for (let a = 0; a < 2; a++) { const p = j.arrets[a], F = p.m.n - 1;
      for (let f = 0; f < F; f++) { const r = (p.av[F] - p.av[f]) * hanche; if (r < 0.03) break;
        const e = (tour((p.ph[f] + DECALAGE - phase) * 2 * Math.PI) / (2 * Math.PI) / 0.1) ** 2 + (Math.log(reste / r) / 0.45) ** 2; if (e < mieux) { mieux = e; clip[i] = a; tc[i] = f / F * p.m.dur; fin[i] = p.av[F] - p.av[f]; } } }
    const p = j.arrets[clip[i]], v = (lire(p, p.av, tc[i] + 0.1) - lire(p, p.av, tc[i])) / 0.1 / fin[i] * reste; pied[i] = clip[i]; ry[i] = Math.max(0.8, Math.min(1.5, vm[i] / Math.max(0.1, v)));
  };
  return {
    etat: [et, clip, nb, pied, joue, mar, tc, ry, te, calme, cap, h0, ang, eh, sim, des, base, vm, dir, fixe, hs, fin, derive, foulee, tx, ty, th, ts, it, lx, ly],
    etapes: [{ ordre: ORDRE.CHOIX, run(c) {
      if (!jeux || c.q.choix === undefined && et[c.i] === LIBRE && !c.fresh) return;
      const { i, q, dt } = c, j = jeux[femme[c.pf] ? 1 : 0], cle = q.cle ?? i, hanche = c.hipH * c.ex, v = q.speed;
      const dx = q.x - lx[i], dy = q.y - ly[i], saut = c.fresh || hypot(dx, dy) > 1, d = saut ? 0 : hypot(dx, dy), libre = ordinaire(q), h1 = hs[i]; lx[i] = q.x; ly[i] = q.y; hs[i] = q.h;
      if (saut) {
        // personne nouvelle, ou déplacée : là où est la simulation, déjà en train de faire ce qu'elle fait
        sim[i] = des[i] = 0; for (let m = 0; m < TRACE; m++) { const o = i * TRACE + m; tx[o] = q.x; ty[o] = q.y; th[o] = q.h; ts[o] = 0; }
        it[i] = 0; cap[i] = q.h; eh[i] = 0; vm[i] = v; dir[i] = q.h; fixe[i] = 0; mar[i] = -1; calme[i] = 1; nb[i] = pied[i] = 0; joue[i] = 9; et[i] = LIBRE;
        if (libre && v < V_STOP) { attend(i, cle); tc[i] = clip[i] === MAINTIEN ? 0 : alea(cle, 77) * j.attentes[clip[i]].dur; } else if (libre && v < V_COURT) marche(i);
      } else {
        sim[i] += d; if (d > 0.002) dir[i] = Math.atan2(dy, dx);
        if (sim[i] - ts[i * TRACE + it[i]] >= MAILLE) note(i, q.x, q.y, q.h);
        fixe[i] = Math.abs(tour(q.h - h1)) < 0.5 * dt ? fixe[i] + dt : 0; vm[i] += (Math.min(v, 3) - vm[i]) * c.ease(v > vm[i] ? 9 : 5); te[i] += dt; calme[i] = libre ? calme[i] + dt : 0;
        if (v > 0.9 && v < V_COURT && Math.abs(v - vm[i]) < 0.1) { const r = mar[i] < 0 ? 0 : v / hanche / j.marches[mar[i]].speed; if (r < 0.62 || r > 1.6) mar[i] = marcheChoisie(j, cle, v / hanche); }
        const e = et[i];
        if (!libre || v > V_COURT || (e === DEPART || e === MARCHE) && te[i] > 0.5 && v > V_PART && Math.abs(tour(q.h - dir[i])) > 1) { if (e !== LIBRE) { entre(i, LIBRE); eh[i] = tour(cap[i] - q.h); } calme[i] = 0; }
        else if (e === LIBRE) { if (calme[i] > 0.35 && sim[i] - des[i] < 0.03) { if (v < V_STOP) attend(i, cle, 2); else if (v > V_PART) marche(i); } }
        else if (e === ATTENTE || e === VIRAGE) { if (v > V_PART) part(i, j, q); }
        else if (e === ARRET) { if (v > V_PART) { const p = j.arrets[clip[i]]; if (lire(p, p.av, tc[i]) < p.av[p.m.n - 1] - 0.2 && Math.abs(tour(dir[i] - cap[i])) < 0.5) { q.pas = lire(p, p.ph, tc[i]) + DECALAGE; marche(i); } else part(i, j, q); } else if (q.choix! < LACHE) { entre(i, LIBRE); eh[i] = tour(cap[i] - q.h); } }
        else if (e === DEPART && q.choix! < LACHE) { place(i, q, des[i]); eh[i] = tour(cap[i] - H); marche(i); }
        else if (v < V_STOP) { const reste = sim[i] - des[i]; if (reste > 0.12 && q.choix! >= PRES && vm[i] > 0.5) { const ph = e === DEPART ? lire(pisteDepart(i, j), pisteDepart(i, j).ph, tc[i]) + DECALAGE : foulee[i]; arrete(i, j, reste, ph, hanche); h0[i] = cap[i]; } else if (e === MARCHE || te[i] > 0.25) { entre(i, LIBRE); calme[i] = 0; eh[i] = tour(cap[i] - q.h); } }
      }
      switch (et[i]) {
        case ATTENTE: {
          // le retard qui reste se rend ; poussé, il fait les petits pas d'aujourd'hui
          des[i] += (sim[i] - des[i]) * c.ease(8); derive[i] += d; let e = tour(q.h - cap[i]);
          if (Math.abs(e) > DEMI && (fixe[i] > 0.08 || te[i] > 0.5 && fixe[i] === 0 && Math.abs(e) > 1.5)) { entre(i, VIRAGE); clip[i] = (e > 0 ? 0 : 2) + (Math.abs(e) > 2.36 ? 1 : 0); h0[i] = cap[i]; ang[i] = e; q.mvt = pisteVirage(i, j).m; break; }
          if (clip[i] !== MAINTIEN && (derive[i] > 0.1 || Math.abs(e) > SUIT && Math.abs(e) <= DEMI && fixe[i] > 0.3)) { attend(i, cle, 3); }
          // la simulation pivote vite : il attend de savoir de combien, et prend le virage capturé s'il le faut
          if (clip[i] === MAINTIEN) { if (Math.abs(e) <= DEMI && Math.abs(tour(q.h - h1)) <= 2 * dt) cap[i] += e * c.ease(6); if (te[i] > fin[i] && Math.abs(e) < 0.05) attend(i, cle); }
          else { if (Math.abs(e) <= SUIT) cap[i] += Math.max(-W_SUIT * dt, Math.min(W_SUIT * dt, e)); const m = j.attentes[clip[i]]; tc[i] += dt; if (tc[i] >= m.dur) attend(i, cle); }
          if (clip[i] !== MAINTIEN) q.mvt = j.attentes[clip[i]];
          break;
        }
        case VIRAGE: {
          const p = pisteVirage(i, j); tc[i] += dt * RYTHME_VIRAGE; ang[i] += tour(q.h - h0[i] - ang[i]) * c.ease(8); cap[i] = h0[i] + ang[i] * lire(p, p.part, tc[i]); des[i] += (sim[i] - des[i]) * c.ease(8);
          q.mvt = p.m; if (tc[i] >= p.m.dur) { attend(i, cle); tc[i] = 0; if (clip[i] !== MAINTIEN) q.mvt = j.attentes[clip[i]]; else q.mvt = undefined; }
          break;
        }
        case DEPART: {
          const p = pisteDepart(i, j), s0 = des[i], a0 = ang[i], loin = sim[i] - des[i]; ang[i] += tour(dir[i] - h0[i] - a0) * c.ease(8);
          ry[i] += (RYTHME[0] + (RYTHME[1] - RYTHME[0]) * sstep(0.1, 0.35, loin) - ry[i]) * c.ease(12); tc[i] += dt * ry[i];
          const w = lire(p, p.part, tc[i]); cap[i] = h0[i] + ang[i] * w;
          des[i] = tenir(i, v * dt, Math.max(des[i], base[i] + lire(p, p.av, tc[i]) * hanche));
          q.mvt = p.m; q.pas = lire(p, p.ph, tc[i]) + DECALAGE;
          if (tc[i] >= p.m.dur || w > 0.85 && sim[i] - des[i] > RETARD_MAX - 0.05 && p.ph[p.m.n - 1] + DECALAGE - q.pas < 0.3) { place(i, q, des[i]); eh[i] = tour(cap[i] - H); marche(i); q.mvt = undefined; q.marche = j.marches[Math.max(0, mar[i])]; }
          if (dt > 0) q.speed = Math.min(v, (des[i] - s0) / dt); break;
        }
        case MARCHE: {
          const but = RETARD * q.choix! * (1 - sstep(1.9, V_COURT, v)), e = sim[i] - des[i] - but;
          des[i] = tenir(i, v * dt, des[i] + (v + Math.max(-0.22 * v, Math.min(0.25 * v + 0.8 * (1 - q.choix!), e * 2.5))) * dt);
          place(i, q, des[i]); eh[i] *= Math.exp(-7 * dt); cap[i] = H + eh[i]; if (mar[i] >= 0) q.marche = j.marches[mar[i]];
          break;
        }
        case ARRET: {
          const p = j.arrets[clip[i]], F = p.m.n - 1; tc[i] += dt * ry[i]; ry[i] += (1.15 - ry[i]) * c.ease(3); const r = (p.av[F] - lire(p, p.av, tc[i])) / fin[i] * base[i], s0 = des[i];
          des[i] = Math.max(des[i], sim[i] - r); cap[i] += tour(h0[i] - cap[i]); q.mvt = p.m; if (dt > 0) q.speed = (des[i] - s0) / dt;
          if (tc[i] >= p.m.dur) { attend(i, cle); q.mvt = clip[i] === MAINTIEN ? undefined : j.attentes[clip[i]]; }
          break;
        }
        default: if (!q.choix && des[i] === sim[i] && eh[i] === 0) return; {
          // le retard se rend : d'un trait quand un geste l'attend à sa place, sinon sans que les jambes s'emballent
          const l = Math.max(0, sim[i] - des[i] - d), geste = !!q.hug || q.act !== undefined || q.reac !== undefined || !!q.tilt, u = l * (1 - Math.exp(-12 * dt));
          const r = l < 0.004 ? l : Math.min(u, (geste ? RENDU_GESTE : RENDU + 0.8 * (1 - (q.choix ?? 1))) * dt); des[i] = sim[i] - (l - r);
          // à l'arrêt, il y va en marchant, pas en glissant
          if (!geste && dt > 0 && q.speed < r / dt) q.speed = r / dt;
        }
        eh[i] *= Math.exp(-12 * dt); if (Math.abs(eh[i]) < 0.002) eh[i] = 0; cap[i] = q.h + eh[i];
      }
      if (q.mvt) q.mvtT = tc[i];
      place(i, q, des[i]); q.x = X; q.y = Y; q.h = cap[i];
    } }, { ordre: ORDRE.ALLURE + 0.5, run(c) { foulee[c.i] = c.foulee; } }],
  };
};
