// Les courses de lévriers de l'esplanade, en jeu (docs/domaines/jeu/levriers.md) : le cynodrome monté avec le lieu, les chiens posés à chaque
// image selon l'heure commune (la même course pour tous), le leurre, la poussière, les confettis et les sons. Le guichet, l'écran des paris
// et les caméras sont dans levriers-vue.ts ; la règle dans shared/levriers.ts.
import * as THREE from 'three';
import { BOITES, dansCycle, DISTANCE, ecrireCourse, ECURIE, etatChien, etatNeuf, HORAIRE, instantCycle, LICE_DEDANS, N_CHIENS, numeroCourse, rangees, RESULTAT, solidesLevriers, surPiste, T_LIGNE, tempsCourse, TOUR, type Course, type Etat } from '@shared/levriers';
import { hypot } from '@shared/maths';
import type { SolidShape } from '@shared/world';
import { aboiement, clameurPublic, foulee, ouverture } from '../audio-levriers';
import { petard, tumble } from '../audio';
import { CASAQUES, poseNeuve, type PoseChien } from '../decor/levrier';
import { GRAINS, monterCynodrome, poserBoites, SOL, type Cynodrome } from '../decor/levriers';
import { completerZone } from '../zones/zones';
import { heureCommune } from './horloge';
import { walker } from './monde';

let cyno: Cynodrome | null = null, montree = false; const quitteurs: (() => void)[] = [];
completerZone('esplanade', { solides: () => solidesLevriers() as SolidShape[], *mailles() { cyno = yield* monterCynodrome(); habille = -1; ecrit = ''; return cyno; }, montrer(on) { montree = on; if (cyno) for (const o of cyno.mobiles) o.visible = on; if (!on) { clameurPublic(0); for (const f of quitteurs) f(); } } });
/** Appelé quand l'esplanade se ferme. */
export const siFerme = (f: () => void): void => { quitteurs.push(f); };
export const cynodromeOuvert = (): boolean => montree && cyno !== null;

/** Ce qui se joue à cette image : numéro, instant du cycle, course écrite, état des dix chiens. */
export const piste = { n: -1, cy: 0, t: 0, course: null as Course | null, etats: Array.from({ length: N_CHIENS }, etatNeuf), poses: Array.from({ length: N_CHIENS }, poseNeuve), /** Le classement du moment, de la tête à la queue. */ rang: Array.from({ length: N_CHIENS }, (_, i) => i) };
/** Le numéro affiché : la combientième du jour. */
export const duJour = (n: number): number => n % 864 + 1;
/** La poussière : du sable au soleil, plus clair que la piste. */
const POUDRE = 0xf6e4c2;
let habille = -1, ecrit = '', decale = 0;
/** Essais : avance l'heure des courses de `s` secondes. */
export const decaler = (s: number): void => { decale = s; };
export const heureCourses = (): number => heureCommune() + decale;

/** Écoute : 1 à l'écran des paris, sinon selon la distance. */
let presse = 0; export const ecouter = (k: number): void => { presse = k; };
const phases = new Float64Array(N_CHIENS), grainsV = new Float32Array(GRAINS * 8), teinte = new THREE.Color(), M = new THREE.Matrix4(), V = new THREE.Vector3(), E = new THREE.Vector3(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = { x: 0, y: 0, h: 0 };
// un grain : x, y, z, vitesse x, y, z, âge (négatif : libre), taille ; les confettis ont une taille négative
grainsV.fill(-1); let prochain = 0, avantT = 0, cyAvant = 0;
function grain(x: number, y: number, z: number, vx: number, vy: number, vz: number, taille: number, couleur: number): void {
  const i = prochain; prochain = (prochain + 1) % GRAINS; const o = i * 8; grainsV[o] = x; grainsV[o + 1] = y; grainsV[o + 2] = z; grainsV[o + 3] = vx; grainsV[o + 4] = vy; grainsV[o + 5] = vz; grainsV[o + 6] = 0; grainsV[o + 7] = taille; cyno!.grains.setColorAt(i, teinte.setHex(couleur));
}
function poserGrains(dt: number): void {
  const g = cyno!.grains; let n = 0;
  for (let i = 0; i < GRAINS; i++) {
    const o = i * 8; if (grainsV[o + 6] < 0) { M.makeScale(0, 0, 0); g.setMatrixAt(i, M); continue; }
    const conf = grainsV[o + 7] < 0, vie = conf ? 3.2 : 0.55; grainsV[o + 6] += dt; const a = grainsV[o + 6] / vie; if (a >= 1) { grainsV[o + 6] = -1; M.makeScale(0, 0, 0); g.setMatrixAt(i, M); continue; }
    n = i + 1; const f = conf ? Math.exp(-1.6 * dt) : Math.exp(-3 * dt); grainsV[o + 3] *= f; grainsV[o + 5] *= f; grainsV[o + 4] = grainsV[o + 4] * f - (conf ? 3.4 : 2) * dt;
    for (let k = 0; k < 3; k++) grainsV[o + k] += grainsV[o + 3 + k] * dt; if (grainsV[o + 1] < SOL + 0.02) { grainsV[o + 1] = SOL + 0.02; grainsV[o + 3] = grainsV[o + 5] = 0; }
    const r = conf ? -grainsV[o + 7] : grainsV[o + 7] * (0.45 + 0.9 * a) * (1 - a * a); if (conf) E.set(r, r * 0.12, r * 0.7); else E.set(r, r * 0.7, r);
    M.compose(V.set(grainsV[o], grainsV[o + 1], grainsV[o + 2]), Q.setFromEuler(EU.set(i + a * (conf ? 19 : 1), i * 2 + a * (conf ? 13 : 1), 0)), E); g.setMatrixAt(i, M);
  }
  g.count = n; if (n) { g.instanceMatrix.needsUpdate = true; g.instanceColor!.needsUpdate = true; }
}
/** Une gerbe de confettis au-dessus d'un point de la piste. */
function confettis(s: number, lat: number): void { surPiste(s, lat, P); for (let i = 0; i < 26; i++) { const a = i * 2.4, v = 1 + (i % 5) * 0.8; grain(P.x, 1.6, -P.y, Math.cos(a) * v, 4 + (i % 4) * 0.9, Math.sin(a) * v, -0.075, CASAQUES[i % 10][0]); } }

/** La pose d'un chien selon son état. `t` : heure continue. */
function poser(c: number, e: Etat, p: PoseChien, t: number, dt: number): void {
  surPiste(e.s, e.lat, P); const demi = Math.cos(e.tourne) < 0 ? -1 : 1; p.x = P.x; p.z = -P.y; p.y = SOL; p.h = P.h + e.tourne; p.visible = e.allure !== 'cache';
  p.roulis = p.mou = p.assiette = p.assis = p.pipi = p.nez = 0; p.tete = 0; p.galop = 0; p.pas = 0; p.queue = 0; void demi;
  // la foulée avance avec le sol parcouru : 4,6 m par foulée au galop, 0,9 m au pas
  const g = Math.max(0, Math.min(1, (e.v - 3) / 5)); phases[c] += dt * e.v / (4.6 * g + 0.9 * (1 - g)) * 2 * Math.PI; if (phases[c] > 1e4) phases[c] -= 1e4 - (1e4 % (2 * Math.PI)); p.phase = phases[c];
  if (e.allure === 'galop') { p.galop = g; p.pas = 1 - g; }
  else if (e.allure === 'pas') { p.pas = 1; p.queue = Math.sin(t * 6 + c) * 0.7; p.tete = 0.35 * Math.sin(t * 0.7 + c * 1.9); p.nez = 0.08 * Math.sin(t * 0.5 + c); }
  else if (e.allure === 'boite') { p.queue = Math.sin(t * 9 + c) * 0.5; p.tete = 0.1 * Math.sin(t * 1.3 + c); p.nez = -0.12; p.y = SOL + Math.max(0, Math.sin(t * 5 + c * 2.7) - 0.93) * 0.5; }
  else if (e.allure === 'arret') { p.queue = Math.sin(t * 11 + c); p.tete = 0.5 * Math.sin(t * 0.9 + c * 2); }
  else if (e.allure === 'pipi') { const k = Math.min(1, (e.u - 0.6) / 0.35, (2.9 - e.u) / 0.3); p.pipi = k; p.tete = -0.7 * k + 0.15 * Math.sin(t * 2); p.nez = 0.12 * k; }
  else if (e.allure === 'assis') { const k = Math.min(1, (e.u - 0.7) / 0.35, (2.7 - e.u) / 0.35); p.assis = k * k * (3 - 2 * k); p.tete = 0.6 * Math.sin((e.u - 0.7) * 2.2); p.nez = 0.3 * k; p.queue = Math.sin(t * 10) * 0.8; }
  else if (e.allure === 'chute') {
    // deux tonneaux dans la poussière, une seconde sur le dos à agiter les pattes, puis debout
    const u = e.u, r = u < 1 ? u : 1, roule = r * r * (3 - 2 * r) * 3 * Math.PI; p.galop = u < 0.15 ? 1 - u / 0.15 : u > 1.9 ? Math.min(1, (u - 1.9) / 0.5) : 0; p.mou = u < 0.15 ? u / 0.15 : u < 1.55 ? 1 : Math.max(0, 1 - (u - 1.55) / 0.3);
    p.roulis = u < 1.35 ? roule : 3 * Math.PI + Math.PI * Math.min(1, (u - 1.35) / 0.3); p.y = SOL + (u < 1 ? 0.5 * Math.abs(Math.sin(u * 2 * Math.PI)) * (1 - u) : 0); if (u > 1 && u < 1.4) p.phase = t * 22;
  }
  for (let i = 0; i < piste.course!.incidents.length; i++) { const x = piste.course!.incidents[i]; if (x.quoi === 'trebuche' && x.chien === c && piste.t > x.t0 && piste.t < x.t1) p.assiette = -0.42 * Math.sin(Math.PI * (piste.t - x.t0) / 1.1); }
}

/** Chaque image, l'esplanade ouverte : écrit la course, pose les chiens, fait le bruit. */
export function imageLevriers(dt: number): void {
  if (!cynodromeOuvert()) return; const c = cyno!, h = heureCourses(), n = numeroCourse(h), cy = dansCycle(h);
  if (piste.n !== n) { piste.n = n; piste.course = ecrireCourse(n); cyAvant = cy; }
  const k = piste.course!; if (habille !== n) { habille = n; c.meute.habiller(k.partants.map(p => ECURIE[p.chien].robe)); }
  const quoi = cy < HORAIRE.ferme ? 'ouvert' : cy < HORAIRE.depart ? 'ferme' : cy < RESULTAT ? 'course' : 'fini', cle = quoi + n; if (cle !== ecrit) { ecrit = cle; c.ecrire(duJour(n), k.partants, quoi, k.arrivee); }
  piste.cy = cy; const t = piste.t = tempsCourse(cy), ralenti = cy > HORAIRE.depart && t > T_LIGNE - 0.55 && t < T_LIGNE + 0.35, pas = ralenti ? dt * 0.25 : dt;
  for (let i = 0; i < N_CHIENS; i++) { etatChien(k, i, cy, piste.etats[i]); poser(i, piste.etats[i], piste.poses[i], h, pas); }
  // classement : une insertion suffit, l'ordre change peu d'une image à l'autre ; après la ligne, c'est l'arrivée
  if (t > T_LIGNE + 2) for (let i = 0; i < N_CHIENS; i++) piste.rang[i] = k.arrivee[i];
  else for (let i = 1; i < N_CHIENS; i++) { const x = piste.rang[i]; let j = i - 1; while (j >= 0 && devant(x, piste.rang[j], k, t)) { piste.rang[j + 1] = piste.rang[j]; j--; } piste.rang[j + 1] = x; }
  c.meute.poser(piste.poses, SOL);
  // le leurre : posé devant les boîtes, il part avant les chiens et garde une dizaine de mètres sur le premier
  const d = t < -1.5 ? 0 : t < 0 ? (t + 1.5) * 5 : 0, tete = piste.etats[piste.rang[0]].s, s = t < 0 ? BOITES + 6 + d : Math.min(TOUR * 0.18, Math.max(BOITES + 13.5, tete + 11)); surPiste(s, LICE_DEDANS, P); c.meute.leurre(P.x, SOL + 0.36, -P.y, P.h, h); c.meute.finir();
  poserBoites(c, rangees(cy), t < 0 ? Math.max(0, 1 - Math.max(0, cy - 1) / 3) : Math.min(1, t / 0.16));
  c.portes.visible = t < 0.16;
  // poussière sous les pattes, confettis pour le vainqueur
  if (t > 0 && avantT <= t && t < 40) for (let i = 0; i < N_CHIENS; i++) { const e = piste.etats[i], p = piste.poses[i]; if (e.v > 7 && Math.random() < pas * (e.allure === 'chute' ? 60 : 7)) grain(p.x - Math.cos(p.h) * 0.5, SOL + 0.06, p.z + Math.sin(p.h) * 0.5, -Math.cos(p.h) * 1.6 + Math.random() - 0.5, 0.9 + Math.random(), Math.sin(p.h) * 1.6 + Math.random() - 0.5, 0.05 + 0.07 * Math.random(), POUDRE); }
  avantT = t; poserGrains(pas); sonner(k, cy, t);
}
/** `a` est-il devant `b` ? À la ligne, l'heure de passage départage. */
function devant(a: number, b: number, k: Course, t: number): boolean { const p = k.temps[a] <= t, q = k.temps[b] <= t; return p && q ? k.temps[a] < k.temps[b] : p !== q ? p : piste.etats[a].s > piste.etats[b].s; }
const FIN = instantCycle(T_LIGNE);
function sonner(k: Course, cy: number, t: number): void {
  surPiste(piste.etats[piste.rang[0]].s, 3, P); const ouie = presse || Math.max(0, 1 - hypot(P.x - walker.x, P.y - walker.y) / 75) * 0.8, passe = (x: number): boolean => cyAvant < x && cy >= x && cy - cyAvant < 1;
  if (passe(HORAIRE.depart)) { ouverture(); aboiement(ouie, 1); aboiement(ouie * 0.8, 1.3, 0.12); aboiement(ouie * 0.7, 0.8, 0.3); }
  if (cy < HORAIRE.depart && Math.floor(cy / 3.7) !== Math.floor(cyAvant / 3.7)) aboiement(ouie * 0.5, 0.8 + (Math.floor(cy * 7) % 5) * 0.14);
  if (t > 0 && t < T_LIGNE + 1 && Math.floor(t * 6.4) !== Math.floor(tempsCourse(cyAvant) * 6.4)) foulee(ouie * 0.8);
  for (let i = 0; i < k.incidents.length; i++) { const x = k.incidents[i]; if (passe(instantCycle(x.t0 + 0.1))) { if (x.quoi === 'chute') tumble(0.7 * ouie, 0.1); else aboiement(ouie, 1.2); } }
  const v = k.arrivee[0]; for (let i = 0; i < 3; i++) if (passe(FIN + 3.2 + i * 1.5)) { petard(0.35 * ouie); confettis(piste.etats[v].s, piste.etats[v].lat); if (!i) aboiement(ouie, 1.05); }
  clameurPublic(ouie * (cy < HORAIRE.depart || t > T_LIGNE + 7 ? 0 : t < T_LIGNE - 5 ? 0.35 : t < T_LIGNE + 2.5 ? 1 : 0.6)); cyAvant = cy;
}
export const etatLevriers = () => ({ piste, montree, cyno, decale, decaler, heure: heureCourses(), resultat: RESULTAT, distance: DISTANCE });
