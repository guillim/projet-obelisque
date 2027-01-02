// Les courses de lévriers de l'esplanade, en jeu (docs/domaines/jeu/levriers.md) : le cynodrome monté avec le lieu, les chiens posés à chaque
// image selon l'heure commune (la même course pour tous), le leurre, la poussière, les confettis et les sons. Le guichet, l'écran des paris
// et les caméras sont dans levriers-vue.ts ; la règle dans shared/levriers.ts.
import * as THREE from 'three';
import { BOITES, dansCycle, DISTANCE, ecrireCourse, ECURIE, etatChien, etatNeuf, HORAIRE, instantCycle, LICE_DEDANS, N_CHIENS, numeroCourse, rangees, rideaux, RESULTAT, solidesLevriers, surPiste, T_LIGNE, tempsCourse, TOUR, type Course, type Etat } from '@shared/levriers';
import { hypot } from '@shared/maths';
import type { SolidShape } from '@shared/world';
import { aboiement, clameurPublic, foulee as bruitFoulee, corne, ouverture, tambour } from '../audio-levriers';
import { petard, tumble } from '../audio';
import { CASAQUES, foulee, poseNeuve, type PoseChien } from '../decor/levrier';
import { GRAINS, monterCynodrome, poserBoites, poserRideaux, SOL, type Cynodrome } from '../decor/levriers';
import { animerTribune, choisirPublic } from '../decor/tribune';
import { completerZone } from '../zones/zones';
import { heureCommune } from './horloge';
import { camera, walker } from './monde';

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
const phases = Float64Array.from({ length: N_CHIENS }, (_, i) => i * 2.4), grainsV = new Float32Array(GRAINS * 8), teinte = new THREE.Color(), M = new THREE.Matrix4(), V = new THREE.Vector3(), E = new THREE.Vector3(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = { x: 0, y: 0, h: 0 };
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

/** Allure visée de chaque chien, sans douceur ; la pose affichée la rejoint. */
const vues = Array.from({ length: N_CHIENS }, poseNeuve), vus = new Float64Array(N_CHIENS), Q2 = { x: 0, y: 0, h: 0 };
/** Rejoint `b` en gros en `tau` secondes, sans à-coup. */
const vers = (a: number, b: number, dt: number, tau: number): number => a + (b - a) * (1 - Math.exp(-dt / tau));
const doux = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (x * (6 * x - 15) + 10));
/** La pose d'un chien selon son état. `t` : heure continue ; `dt` : le temps de la course, ralenti à l'arrivée. */
function poser(c: number, e: Etat, p: PoseChien, t: number, dt: number): void {
  const b = vues[c], x0 = p.x, z0 = p.z, etait = p.visible; surPiste(e.s, e.lat, P); p.x = P.x; p.z = -P.y; p.y = SOL; p.visible = e.allure !== 'cache';
  // le cap suit le chemin parcouru : la courbe de la piste et les écarts pour doubler
  let cap = P.h; if (Math.abs(e.v) > 0.5 || Math.abs(e.cote) > 0.2) { surPiste(e.s + Math.max(2.5, Math.abs(e.v)) * 0.05, e.lat + e.cote * 0.05, Q2); cap = Math.atan2(Q2.y - P.y, Q2.x - P.x); }
  let dh = cap - P.h; dh -= Math.round(dh / (2 * Math.PI)) * 2 * Math.PI; const hPiste = P.h; surPiste(e.s + 2, e.lat, Q2); let virage = Q2.h - hPiste; virage -= Math.round(virage / (2 * Math.PI)) * 2 * Math.PI;
  b.roulis = b.mou = b.assiette = b.assis = b.pipi = b.nez = b.tete = b.queue = 0; p.y = SOL;
  const v = Math.abs(e.v), g = doux((v - 2.2) / 5.5); b.galop = g; b.pas = Math.min(1, v / 0.8) * (1 - g); b.gueule = 0.25 + 0.6 * g; b.pench = Math.max(-0.22, Math.min(0.22, -virage / 2 * v * v / 9.81 * 0.45));
  if (e.allure === 'pas') { b.queue = Math.sin(t * 6 + c) * 0.7; b.tete = 0.35 * Math.sin(t * 0.7 + c * 1.9); b.nez = 0.08 * Math.sin(t * 0.5 + c); }
  else if (e.allure === 'boite') { b.queue = Math.sin(t * 9 + c) * 0.5; b.tete = 0.1 * Math.sin(t * 1.3 + c); b.nez = -0.12; const s = (t * 0.8 + c * 0.37) % 1.7; p.y = SOL + (s < 0.3 ? 0.05 * Math.sin(Math.PI * s / 0.3) ** 2 : 0); }
  else if (e.allure === 'arret') { b.queue = Math.sin(t * 9 + c); b.tete = 0.5 * Math.sin(t * 0.9 + c * 2); }
  else if (e.allure === 'pipi') { const k = doux(Math.min((e.u - 0.6) / 0.5, (2.95 - e.u) / 0.45)); b.pipi = k; b.tete = -0.7 * k + 0.15 * Math.sin(t * 2); b.nez = 0.12 * k; }
  else if (e.allure === 'assis') { b.assis = doux(Math.min((e.u - 0.7) / 0.5, (2.75 - e.u) / 0.5)); b.tete = 0.6 * Math.sin((e.u - 0.7) * 2.2); b.nez = 0.3 * b.assis; b.queue = Math.sin(t * 9) * 0.8; }
  else if (e.allure === 'chute') {
    // un tonneau et demi dans la poussière, un instant sur le dos à agiter les pattes, puis un demi-tour et debout
    const u = e.u; b.mou = u < 1.4 ? doux(u / 0.25) : doux((1.95 - u) / 0.5); b.roulis = (3 * doux(u / 1.05) + doux((u - 1.35) / 0.5)) * Math.PI; p.y = SOL + (u < 1 ? 0.45 * Math.sin(u * 2 * Math.PI) ** 2 * (1 - u) : 0); b.gueule = 0.9;
  }
  for (let i = 0; i < piste.course!.incidents.length; i++) { const x = piste.course!.incidents[i]; if (x.quoi === 'trebuche' && x.chien === c && piste.t > x.t0 && piste.t < x.t1) b.assiette = -0.36 * Math.sin(Math.PI * (piste.t - x.t0) / 1.1) ** 2; }
  // un chien qui paraît, ou l'heure qui saute : la pose est prise d'un coup ; sinon chaque part de l'allure est rejointe en douceur
  const neuf = !etait || hypot(p.x - x0, p.z - z0) > 2.5, d = neuf ? 1e3 : dt; vus[c] = vers(vus[c], v, d, 0.08);
  p.galop = vers(p.galop, b.galop, d, 0.16); p.pas = vers(p.pas, b.pas, d, 0.13); p.tete = vers(p.tete, b.tete, d, 0.16); p.nez = vers(p.nez, b.nez, d, 0.16); p.queue = vers(p.queue, b.queue, d, 0.06); p.gueule = vers(p.gueule, b.gueule, d, 0.2); p.pench = vers(p.pench, b.pench, d, 0.25);
  p.assis = vers(p.assis, b.assis, d, 0.05); p.pipi = vers(p.pipi, b.pipi, d, 0.05); p.mou = vers(p.mou, b.mou, d, 0.04); p.assiette = b.assiette; p.roulis = b.roulis; cotes[c] = vers(cotes[c], dh, d, 0.07); p.h = hPiste + cotes[c] + e.tourne;
  // la foulée avance avec le sol parcouru : le pied posé ne glisse pas
  phases[c] += dt * (vus[c] / foulee(p.galop) * 2 * Math.PI * (1 - p.mou) + 13 * p.mou); if (phases[c] > 1e4) phases[c] -= Math.floor(1e4 / (2 * Math.PI)) * 2 * Math.PI; p.phase = phases[c];
}
let temps = -1;
const cotes = new Float64Array(N_CHIENS), PRES = 28;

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
  // l'œil à plus de PRES m de tous les chiens, hors de l'écran des paris : les corps allégés
  let pres = presse > 0; for (let i = 0; i < N_CHIENS && !pres; i++) { const p = piste.poses[i]; pres = p.visible && hypot(p.x - camera.position.x, p.z - camera.position.z) < PRES; } c.meute.deLoin(!pres);
  // le leurre : posé devant les boîtes, il part avant les chiens et garde une dizaine de mètres sur le premier
  const d = t < -1.5 ? 0 : t < 0 ? (t + 1.5) * 5 : 0, tete = piste.etats[piste.rang[0]].s, s = t < 0 ? BOITES + 6 + d : Math.min(TOUR * 0.18, Math.max(BOITES + 13.5, tete + 11)); surPiste(s, LICE_DEDANS, P); c.meute.leurre(P.x, SOL + 0.36, -P.y, P.h, h); c.meute.finir();
  poserBoites(c, rangees(cy), t < 0 ? Math.max(0, 1 - Math.max(0, cy - 1) / 3) : Math.min(1, t / 0.16));
  c.portes.visible = t < 0.16; poserRideaux(c, rideaux(cy));
  // la tribune : calme aux paris, une ola de temps en temps, debout aux boîtes, folle quand la meute passe devant et à l'arrivée
  const sTete = ((tete % TOUR) + TOUR) % TOUR, passage = t > 0 && t < T_LIGNE ? Math.max(pres2(sTete, 111, 34), pres2(sTete, TOUR - 40, 30)) : 0;
  const voulu = cy < 34 ? 0.12 : cy < HORAIRE.depart ? 0.3 + 0.35 * doux((cy - 40) / 8) : t < T_LIGNE - 5 ? 0.55 + 0.45 * passage : t < T_LIGNE + 6 ? 1 : Math.max(0.15, 1 - (t - T_LIGNE - 6) / 9); feu = Math.abs(voulu - feu) > 0.9 ? voulu : vers(feu, voulu, dt, 0.5);
  const o = cy % 22, ola = cy < 40 || cy > 92 ? 76 + o * 9 : -99, tifo = cy < 41 || cy > HORAIRE.depart + 1 ? 0 : Math.min(doux((cy - 41) / 1.6), doux((HORAIRE.depart + 1 - cy) / 1.2));
  const jet = (a: number, b: number): number => cy > a && cy < b ? Math.min(1, (cy - a) * 5, (b - cy) * 3) : 0, gaz = Math.max(jet(HORAIRE.depart, HORAIRE.depart + 2.2), passage > 0.8 && t > 8 ? 1 : 0, jet(FIN, FIN + 1.4), jet(FIN + 2, FIN + 3.4), jet(FIN + 4, FIN + 6));
  choisirPublic(c.tribune, camera.position); animerTribune(c.tribune, h, feu, ola, ola > 0 ? 1 : 0, tifo, gaz, Math.min(doux((cy - HORAIRE.depart + 6) / 4), doux((94 - cy) / 6)));
  // poussière sous les pattes, confettis pour le vainqueur
  if (t > 0 && avantT <= t && t < 40) for (let i = 0; i < N_CHIENS; i++) { const e = piste.etats[i], p = piste.poses[i]; if (e.v > 7 && Math.random() < pas * (e.allure === 'chute' ? 60 : 7)) grain(p.x - Math.cos(p.h) * 0.5, SOL + 0.06, p.z + Math.sin(p.h) * 0.5, -Math.cos(p.h) * 1.6 + Math.random() - 0.5, 0.9 + Math.random(), Math.sin(p.h) * 1.6 + Math.random() - 0.5, 0.05 + 0.07 * Math.random(), POUDRE); }
  avantT = t; poserGrains(pas); sonner(k, cy, t);
}
/** `a` est-il devant `b` ? À la ligne, l'heure de passage départage. */
function devant(a: number, b: number, k: Course, t: number): boolean { const p = k.temps[a] <= t, q = k.temps[b] <= t; return p && q ? k.temps[a] < k.temps[b] : p !== q ? p : piste.etats[a].s > piste.etats[b].s; }
/** À quel point `s` est près de `m`, à `l` m près : 1 dedans, 0 au-delà. */
const pres2 = (s: number, m: number, l: number): number => doux(2 - Math.abs(s - m) / (l * 0.6));
let feu = 0;
const FIN = instantCycle(T_LIGNE);
function sonner(k: Course, cy: number, t: number): void {
  surPiste(piste.etats[piste.rang[0]].s, 3, P); const ouie = presse || Math.max(0, 1 - hypot(P.x - walker.x, P.y - walker.y) / 75) * 0.8, passe = (x: number): boolean => cyAvant < x && cy >= x && cy - cyAvant < 1;
  if (passe(HORAIRE.depart)) { ouverture(); aboiement(ouie, 1); aboiement(ouie * 0.8, 1.3, 0.12); aboiement(ouie * 0.7, 0.8, 0.3); }
  if (cy < HORAIRE.depart && Math.floor(cy / 3.7) !== Math.floor(cyAvant / 3.7)) aboiement(ouie * 0.5, 0.8 + (Math.floor(cy * 7) % 5) * 0.14);
  if (t > 0 && t < T_LIGNE + 1 && Math.floor(t * 6.4) !== Math.floor(tempsCourse(cyAvant) * 6.4)) bruitFoulee(ouie * 0.8);
  for (let i = 0; i < k.incidents.length; i++) { const x = k.incidents[i]; if (passe(instantCycle(x.t0 + 0.1))) { if (x.quoi === 'chute') tumble(0.7 * ouie, 0.1); else aboiement(ouie, 1.2); } }
  // boum, boum, clap-clap-clap : plus vite quand ça chauffe ; la corne aux grands moments
  if (feu > 0.28 && ouie > 0.03) { const b = 2.6 + 1.6 * feu, x = Math.floor(cy * b) % 8; if (x !== temps) { temps = x; const w = ouie * (0.25 + 0.5 * feu); if (x === 0 || x === 2) tambour(w); else if (x > 3 && x < 7) { tambour(w * 0.9, true); if (x === 6) tambour(w * 0.7, false, 0.5 / b); } } }
  for (const x of [HORAIRE.depart - 7, HORAIRE.depart + 15, FIN + 0.6, FIN + 2.2]) if (passe(x)) corne(ouie, x > FIN + 1 ? 1.19 : 1);
  const v = k.arrivee[0]; for (let i = 0; i < 3; i++) if (passe(FIN + 3.2 + i * 1.5)) { petard(0.35 * ouie); confettis(piste.etats[v].s, piste.etats[v].lat); if (!i) aboiement(ouie, 1.05); }
  clameurPublic(ouie * (cy < HORAIRE.depart || t > T_LIGNE + 7 ? 0 : t < T_LIGNE - 5 ? 0.35 : t < T_LIGNE + 2.5 ? 1 : 0.6)); cyAvant = cy;
}
export const etatLevriers = () => ({ piste, montree, cyno, decale, decaler, heure: heureCourses(), resultat: RESULTAT, distance: DISTANCE });
