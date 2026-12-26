// Monde de Noël, côté jeu (Paul, 23 déc. ; règles : shared/noel.ts, shared/glisse.ts ; décor : decor/noel.ts ; matériel : equipement.ts) : patins ou
// skis aux pieds, promeneurs devenus patineurs, voitures prises dans la glace, scooter des neiges à la place de la moto. Propre à chaque téléphone.
import * as THREE from 'three';
import { CAR_SLOTS, COINS, MOTO_SLOT } from '@shared/proto';
import { A_PIED, cycle, elan, foulee, GLISSES, JUSTE, PATINS, SEMELLES, SKIS, stepFoulee, taper, type Equip, type Glisse } from '@shared/glisse';
import { depart, HALTE, occupe, patineur, traineau } from '@shared/noel';
import { DEUX_ROUES } from '@shared/deux-roues';
import { hauteur, tapis, TIR } from '@shared/stade';
import { rentrer, surPiste } from '@shared/vitesse';
import { BALLOON_SPOTS } from '@shared/balloon';
import type { PedGo } from '@shared/peds';
import { specX, specY } from '@shared/concert';
import { flying } from '@shared/balloon';
import { free } from '@shared/actor';
import { drop, K_NONE } from '@shared/but';
import { devantPorte, CABINES, GIVREE } from '@shared/passage';
import type { WalkerConfig } from '@shared/walker';
import { enNoel, heureNoel, heureTraineau } from '../decor/noel';
import { vcSmooth } from '../decor/outils';
import { construireEquipement, type Equipement } from '../equipement';
import { B } from '../personnages/squelette';
import { balancier, batons, CYCLE, G_ASSIS } from '../personnages/glisse';
import { enBonnet, laineDe } from '../personnages/hiver';
import type { Pose } from '../people';
import { crisse, grelots } from '../audio';
import { look, readStick } from '../input';
import { foot, setHiver } from '../tuning';
import { hypot } from '@shared/maths';   // et non Math.hypot, qui crée un tableau à chaque appel dans certains moteurs (Node 22)
import { groundAt } from '@shared/world';
import { mainsSelfie } from './emoticones';
import { remoteVisuals, type RemoteVisual } from './calins';
import { fleet, ai, balloons, camera, cars, coinGot, coins, concertView, crepes, crowd, DT, fx, goals, meBody, minds, PED_AMB, PED_N, pedGo, peds, NEAR_SPEC, pedSt, people, scene, shown, SLOT_ME, SLOT_PED, SLOT_SINGER, SLOT_SPEC, walker } from './monde';
import { abri, nowMs } from './etat';
import { ecarterFoule, nAbsents } from './foule';

/** Ce que j'ai aux pieds. */
export let equip: Equip = A_PIED;
let mat: Equipement | null = null, choixFin = 0, freine = 0, bruitA = 0, grelotA = 0;
/** La carabine est dans mes mains (au stand de tir seulement) : plus sur son support. */
let epaulee = false; export const setEpaulee = (on: boolean) => { epaulee = on; };
const gel: { i: number; x: number; y: number; h: number; loin?: boolean }[] = [];
const N = PED_N + 1, MOI = PED_N, phase = new Float32Array(N).map((_, i) => (i * 0.37) % 1), effort = new Float32Array(N), toupie = new Float32Array(N), lacet = new Float32Array(N), fondu = new Float32Array(N), oeuf = new Float32Array(N);
/** Phase affichée : elle rattrape celle du jeu comme un ressort sans rebond, à chaque image. Les temps d'attente entre deux foulées et les pas de calcul ne se voient plus. */
const vue = phase.slice(), vueV = new Float32Array(N), vueT = new Float32Array(N), RESSORT = 9;
function suivre(k: number): number {
  const dt = nowMs - vueT[k]; vueT[k] = nowMs; const da = Math.max(0, dt) / 1000; if (dt > 400 || dt < 0) { vue[k] = phase[k]; vueV[k] = 0; } else if (da > 0) {
    let e = vue[k] - phase[k]; e -= Math.round(e); const b = (vueV[k] + RESSORT * e) * da, x = Math.exp(-RESSORT * da), n = (e + b) * x; vueV[k] = (vueV[k] - RESSORT * b) * x; vue[k] = (((vue[k] + n - e) % 1) + 1) % 1; }
  fondu[k] += (effort[k] - fondu[k]) * (1 - Math.exp(-Math.min(1, da) * 5)); return vue[k];
}
/** Mon pas de patineur à skis : une tape, une poussée. */
/** Retouches du stade (stade.ts) : ce qu'il tient à la place des patineurs, et ce qu'il ajoute aux poses. */
export interface Tenue { tient(i: number): boolean; pose(i: number, p: Pose): boolean; skieur(i: number): boolean }
let tenue: Tenue | null = null; export const setTenue = (t: Tenue) => { tenue = t; };
export const F = foulee(); let jugeA = 0, jugeQ = 0, peine = 0;
/** Course sur glace (stade.ts) : les patins avancent alors comme les skis, à coups de POUSSER, et la ronde laisse le couloir libre. */
let course = false; export const courseGlace = (on: boolean) => { course = on; };
const COURSE: { vmax: number; g: Glisse } = { vmax: 7, g: { pousse: 5, frotte: 0.4, carre: 8, vire: [5, 2.4], frein: 9 } };
const enFoulee = () => equip === SKIS || (course && equip === PATINS), lance = () => enFoulee() && !abri && !epaulee && !flying(meBody.fly) && free(meBody);
export const peutPousser = () => enNoel() && lance() && !bloque;
/** Avant le départ d'une course, les skis attendent. */
let bloque = false; export const bloquer = (on: boolean) => { bloque = on; };
/** Vitesse d'une poussée qui reste à donner : elle passe dans les skis en un quart de seconde, sans à-coup. */
let reste = 0;
export function pousser(): void {
  if (!peutPousser()) return; const q = taper(F), v = hypot(walker.vx, walker.vy), st = readStick();
  if (st.y > -0.5) { const d = elan(F, q, v); reste += d; }
  jugeA = nowMs + 420; jugeQ = q; peine = Math.min(1, peine + (q === 1 ? 0.2 : 0.32)); crisse(0.12 + 0.35 * q);
}
/** Effort du moment pour le cœur (0 à 1) : pousser fatigue, pousser n'importe comment encore plus. */
export const effortSkis = () => peine;
/** En schuss (0 à 1), on récupère : la peine s'efface et le cœur redescend vite. */
let repos = 0; export const enRepos = () => repos; export const souffler = (k: number): void => { repos = k; peine *= 1 - k * 1.6 * DT; };
/** Anneau du bouton POUSSER : avancement de la foulée, et jugement de la dernière tape (−1 : rien à dire). */
export const rythme = () => ({ s: F.s, juste: JUSTE, auto: F.auto, q: nowMs < jugeA ? jugeQ : -1, serie: F.serie });

export function chausser(e: Equip): void { if (!enNoel()) return; equip = e; choixFin = 0; reste = 0; Object.assign(F, foulee()); if (e) crisse(0.5); }
/** Le choix PATINS / SKIS s'affiche en sortant de la cabine, ou à la demande. */
export const demanderChoix = (fermer = false) => { choixFin = fermer || choixFin > nowMs ? 0 : nowMs + 6000; };
const seuil = devantPorte(CABINES[GIVREE], 1.6);
export const choixOuvert = () => enNoel() && (choixFin > nowMs || (equip === A_PIED && hypot(walker.x - seuil.x, walker.y - seuil.y) < 4.5));

/** Où était chaque promeneur en quittant Paris : il y est rendu au retour, l'écran encore noir (sinon tous repartiraient du milieu de la place, où ils patinaient). */
const places = peds.map(() => ({ x: 0, y: 0, h: 0, su: false }));
function rendrePlaces(): void {
  for (let i = 0; i < PED_AMB; i++) {
    const p = peds[i], q = places[i]; if (!q.su || !shown(i) || !free(p) || flying(p.fly) || p.fly.alt > 0 || minds[i].fr > 0) continue;
    p.st.x = q.x; p.st.y = q.y; p.st.h = q.h; p.st.vx = p.st.vy = 0;
  }
}
/** Où la patinoire a besoin de la place : la piste de vitesse et la halte du traîneau. */
const gene = (x: number, y: number) => surPiste(x, y, 2.6) || (Math.abs(x - HALTE.x) < 6 && Math.abs(y - HALTE.y) < 8);
/** Véhicules laissés là : le temps de Noël ils sont chez eux, sur ce téléphone seulement, puis rendus où ils étaient. */
const ranges: { i: number; x: number; y: number; h: number }[] = [];
function poserVoiture(i: number, x: number, y: number, h: number): void { const c = cars[i]; c.s.x = c.px = x; c.s.y = c.py = y; c.s.h = c.ph = h; c.s.vx = c.s.vy = 0; }
function degager(i: number): void {
  const c = cars[i]; if (c.remote || !gene(c.s.x, c.s.y)) return;
  ranges.push({ i, x: c.s.x, y: c.s.y, h: c.s.h }); const [x, y, h] = CAR_SLOTS[i]; poserVoiture(i, x, y, h);
}
/** Ceux qui n'ont pas bougé depuis, et que personne d'autre ne conduit, retrouvent leur place. */
function rendreVoitures(): void {
  for (const r of ranges) { const c = cars[r.i], [x, y] = CAR_SLOTS[r.i]; if (!c.remote && hypot(c.s.x - x, c.s.y - y) < 0.5) poserVoiture(r.i, r.x, r.y, r.h); }
  ranges.length = 0;
}
/** Pièces d'or sur la piste de vitesse : ni montrées ni ramassées pendant Noël. */
const PIECES = COINS.map(([x, y]) => surPiste(x, y));
export const pieceCachee = (i: number): boolean => PIECES[i] && enNoel();
export function entrerNoel(): void {
  if (!mat) { const g = construireEquipement(vcSmooth); for (;;) { const r = g.next(); if (r.done) { mat = r.value; break; } } scene.add(...mat.objets); }
  setHiver(true); equip = A_PIED; choixFin = 0; for (let i = 0; i < goals.n; i++) goals.kind[i] = K_NONE;
  for (let i = 0; i < PED_N; i++) {                                              // chacun chausse ses patins, à sa place sur sa figure
    const p = peds[i], q = places[i]; q.x = p.st.x; q.y = p.st.y; q.h = p.st.h; q.su = shown(i) && !(p.fly.alt > 0);
    if (!shown(i) || !free(p) || flying(p.fly) || p.fly.alt > 0 || minds[i].fr > 0) continue;
    const d = depart(i); Object.assign(p.st, { x: d.x, y: d.y, h: d.h, vx: 0, vy: 0 });
  }
  ecarterFoule(occupe);
  ranges.length = 0; cars.forEach((_, i) => degager(i)); PIECES.forEach((p, i) => { if (p) coins.show(i, false); });
  fleet.figees(true); people.detaillees(1); people.hiver(true); gel.length = 0; cars.forEach((c, i) => { if (i !== MOTO_SLOT) gel.push({ i, x: c.s.x, y: c.s.y, h: c.s.h }); });
}
export function sortirNoel(): void { rendreVoitures(); PIECES.forEach((p, i) => { if (p) coins.show(i, !coinGot[i]); }); ecarterFoule(null); rendrePlaces(); for (let i = 0; i < goals.n; i++) drop(goals, i, peds[i], 1); setHiver(false);   // de retour à Paris, qui patinait sur la chaussée regagne un trottoir
  equip = A_PIED; epaulee = false; fleet.figees(false); people.detaillees(); people.hiver(false); gel.length = 0; if (mat) { mat.debut(); mat.fin(); } }

/** La circulation ne roule pas sur la glace : hors du monde le temps du séjour. */
export function garerCirculation(): void { if (!enNoel()) return; for (const a of ai) { a.st.x = 4000; a.st.y = 4000; a.st.vx = a.st.vy = 0; }
  for (const i of SOUS_GLACE) balloons.left[i] = Math.max(balloons.left[i], 0.5); }
/** Ballons dont le poteau est sur la piste de vitesse : absents avec lui (decor/noel.ts). */
const SOUS_GLACE = BALLOON_SPOTS.flatMap(([x, y], i) => (surPiste(x, y) ? [i] : []));
/** Une voiture prise dans la glace (toutes, sauf le scooter et celles que conduit un autre joueur). */
export const gelee = (i: number) => enNoel() && i !== MOTO_SLOT;
/** Après les contacts : la glace ne lâche pas les voitures. */
export function retenir(): void {
  if (!enNoel()) return;
  for (let k = 0; k < gel.length; k++) { const g = gel[k], c = cars[g.i]; if (c.remote) { g.x = c.s.x; g.y = c.s.y; g.h = c.s.h; g.loin = true; continue; }
    // lâchée par un autre joueur au milieu de la patinoire : rangée à son tour
    if (g.loin) { g.loin = false; c.s.x = g.x; c.s.y = g.y; degager(g.i); g.x = c.s.x; g.y = c.s.y; g.h = c.s.h; } c.s.x = c.px = g.x; c.s.y = c.py = g.y; c.s.h = c.ph = g.h; c.s.vx = c.s.vy = 0; }
  const m = cars[MOTO_SLOT]; if (m.cabre.a < 0) m.cabre.a = 0; if (m.cabre.a > 0.32) m.cabre.a = 0.32;   // il lève à peine les skis, et ne pique jamais du nez
}
const CONSIGNES: PedGo[] = Array.from({ length: PED_N }, () => ({ dx: 0, dy: 0, speed: 0 })), VISEE = { x: 0, y: 0, v: 0, vrille: 0 };   // réutilisées à chaque pas
/** Les promeneurs sans autre consigne patinent, chacun sa figure. */
export function patiner(): void {
  if (!enNoel()) return; const t = heureNoel();
  for (let i = 0; i < PED_N; i++) {
    toupie[i] = 0; const p = peds[i]; if (tenue?.tient(i)) { const c = CONSIGNES[i]; c.dx = c.dy = c.speed = 0; c.fh = c.sep = c.keep = c.grimpe = c.attend = c.vrille = undefined; c.glisse = GLISSES[SKIS].g; pedGo[i] = c; continue; } if (!shown(i) || !free(p) || flying(p.fly) || p.fly.alt > 0) continue;
    if (!pedGo[i] && crepes.hold[i] > 0 && p.wait > 0) continue;   // servi à l'instant : il reste au comptoir le temps que la crêpe passe dans sa main (B313)
    const g = GLISSES[PATINS].g, c = CONSIGNES[i], voulu = pedGo[i];
    if (voulu) { if (voulu.speed > 0) { c.fh = c.sep = c.keep = c.grimpe = c.attend = c.vrille = undefined; pedGo[i] = Object.assign(c, voulu); c.glisse = g; } continue; }
    const q = patineur(i, t, p.st, VISEE); if (course) rentrer(q); const dx = q.x - p.st.x, dy = q.y - p.st.y, d = hypot(dx, dy); toupie[i] = q.vrille;
    const va = d >= 0.4 && q.v !== 0; c.dx = va ? dx / d : 0; c.dy = va ? dy / d : 0; c.speed = va ? q.v : 0; c.sep = va || undefined; c.vrille = va ? undefined : q.vrille; c.glisse = g; c.fh = c.keep = c.grimpe = c.attend = undefined; pedGo[i] = c;
  }
}
const TR = traineau(0), BAL = { cote: 0, lacet: 0 };   // réutilisés à chaque image
const cfg: WalkerConfig = { speed: 0, accel: 0 };
/** Réglages de ma marche : semelles qui patinent, ou lames et skis. */
export function marche(): WalkerConfig {
  if (!enNoel()) return foot;
  if (equip === A_PIED) return Object.assign(cfg, SEMELLES, { glisse: null });
  const q = course && equip === PATINS ? COURSE : GLISSES[equip]; cfg.speed = q.vmax; cfg.accel = foot.accel; cfg.glisse = q.g; cfg.freine = 0; return cfg;
}
/** Après mon pas : freinage de côté, gerbe et bruit des lames. */
export function pasGlisse(): void {
  if (!enNoel()) return;
  freine = equip && !flying(meBody.fly) ? cfg.freine ?? 0 : 0; const v = hypot(walker.vx, walker.vy);
  if (freine > 0.25 && nowMs > bruitA) { bruitA = nowMs + 130; crisse(Math.min(1, freine)); fx.puff(walker.x + Math.cos(walker.h) * 0.4, walker.y + Math.sin(walker.h) * 0.4, nowMs); }
  else if (equip && v > 2 && nowMs > bruitA) { bruitA = nowMs + CYCLE[equip] * 450; crisse(0.1 + 0.02 * v); }
  const st = readStick(), m = Math.min(1, hypot(st.x, st.y)), k = equip ? CYCLE[equip] : 1; peine *= 1 - DT * 0.5;
  // à bord du traîneau (à l'abri), les tapes sont pour sa vue et aucun élan ne s'accumule
  if (look.tapes && !abri) { look.tapes = 0; pousser(); }
  if (!enFoulee() || abri || freine > 0.2 || bloque) reste = 0; else if (reste > 0) { const d = reste * Math.min(1, DT * 7); reste -= d; walker.vx += Math.cos(walker.h) * d; walker.vy += Math.sin(walker.h) * d; }
  if (enFoulee()) { stepFoulee(F, bloque || freine > 0.2 ? 0 : m, DT); effort[MOI] = freine > 0.2 ? 0 : F.force; phase[MOI] = cycle(F); }
  else if ((effort[MOI] = freine > 0.2 ? 0 : m, v > 0.4)) phase[MOI] = (phase[MOI] + DT / k * (0.7 + 0.3 * Math.min(1, v / 8))) % 1;
  for (let i = 0; i < PED_N; i++) { const s = pedSt[i], w = hypot(s.vx, s.vy), T = tenue?.skieur(i) ? CYCLE[2] : CYCLE[1]; if (w > 0.4) phase[i] = (phase[i] + DT / T * (0.7 + 0.35 * Math.min(1, w / 7))) % 1; effort[i] = w > 0.7 && Math.sin(nowMs * 0.0006 + i * 2.1) > -0.45 ? 1 : 0; }
  // les grelots du traîneau quand il passe près de moi
  if (nowMs > grelotA) { grelotA = nowMs + 260; const q = traineau(heureTraineau(nowMs / 1000), 0, TR); grelots(1 / (1 + (hypot(hypot(q.x - walker.x, q.y - walker.y), q.z) / 14) ** 2)); }
}
/** Ajoute la glisse à la pose d'un promeneur (i) ou à la mienne (−1). */
export function poseGlisse(i: number, p: Pose): Pose {
  if (!enNoel()) return p;
  const k = i < 0 ? MOI : i, e: Equip = i < 0 ? equip : tenue?.skieur(i) ? SKIS : PATINS; if (tenue?.pose(i, p) || !e || (p.hang ?? 0) > 0 || p.grimpe) return p;
  oeuf[k] += ((p.schuss ?? 0) - oeuf[k]) * 0.14; p.glisse = e; p.gPhase = suivre(k); p.gPousse = effort[k];
  if (toupie[k] < 1 || i < 0) {   // le corps passe d'une jambe à l'autre : il ondule autour de sa route
    balancier(e, vue[k], fondu[k], hypot(i < 0 ? walker.vx : pedSt[i].vx, i < 0 ? walker.vy : pedSt[i].vy), BAL); const d = BAL.cote, l = BAL.lacet; p.x += Math.sin(p.h) * d; p.y -= Math.cos(p.h) * d; p.h += l; lacet[k] = l;
  } else lacet[k] = 0;
  p.vrille = i < 0 ? 0 : toupie[i]; p.lift = (p.lift ?? 0) + (e === PATINS ? 0.088 : 0.045); return p;
}
/** Ma pose au guidon du scooter. */
export function poseScooter(x: number, y: number, h: number, roulis: number): void {
  // dans la boucle, la racine du corps suit la machine, tête en bas s'il le faut
  if (vueS.tour) { W.copy(vueS.m).multiply(T.makeTranslation(-0.42, 0.28, 0)); people.pose(SLOT_ME, { x: W.elements[12], y: -W.elements[14], h, phase: 0, speed: 0, lift: W.elements[13], near: true, sobre: true, glisse: G_ASSIS, assisRoulis: 0, wagon: W }, nowMs / 1000); return; }
  // reculé sur la selle, penché avec la machine
  people.pose(SLOT_ME, { x: x - Math.cos(h) * 0.42, y: y - Math.sin(h) * 0.42, h, phase: 0, speed: 0, lift: 0.28, near: true, sobre: true, glisse: G_ASSIS, assisRoulis: roulis }, nowMs / 1000);
}

/** T393 : bonnet et écharpe en volume des gens des foules, en deçà de ces distances à la caméra (m) ; au-delà, la laine peinte sur leur corps suffit. Sur
 *  le dernier tronçon ils grandissent depuis l'intérieur du corps : aucun saut. */
const LAINE_D = 7.5, ECHARPE_D = 5.5, LAINE_FONDU = 1.5, LAINE_K = new THREE.Vector3(1, 1, 1);
const W = new THREE.Matrix4(), M = new THREE.Matrix4(), T = new THREE.Matrix4(), E = new THREE.Euler(), R = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), V = new THREE.Vector3(), q0 = new THREE.Quaternion(), UN = new THREE.Vector3(1, 1, 1), BAS = new THREE.Vector3(0, -1, 0);
function habiller(slot: number, e: Equip, h: number, sol: number, k: number, pres = 1, presE = 1): void {
  const code = people.code(slot), laine = laineDe(code);
  h += lacet[k];
  if (e) for (let c = 0; c < 2; c++) if (people.os(slot, c ? B.foot_r : B.foot_l, M, R)) {
    M.multiply(T.makeTranslation(R.x, 0, R.z)); if (e === PATINS) { mat!.poser('patin', M); continue; }
    // talon libre : la chaussure se lève, le ski reste presque à plat, posé sous la pointe du pied
    const m = M.elements, ca = Math.atan2(-m[2], m[0]), pi = Math.asin(Math.max(-1, Math.min(1, m[1]))) * 0.35; P.set(0.13, 0, 0).applyMatrix4(M); P.y = Math.max(sol + 0.004 + Math.abs(Math.sin(pi)) * 0.5, P.y);
    mat!.poser('ski', M.makeRotationFromEuler(E.set(0, ca, pi, 'YZX')).setPosition(P.x - Math.cos(ca) * 0.13, P.y, P.z + Math.sin(ca) * 0.13));
  }
  if (e === SKIS && !epauleeDe(slot)) for (let c = 0; c < 2; c++) {
    const droite = c && !mainsSelfie.includes(slot), ha = droite ? B.hand_r : B.hand_l, av = droite ? B.lowerarm_r : B.lowerarm_l; if (!people.os(slot, ha, M, R)) continue; P.copy(R).applyMatrix4(M); people.os(slot, av, M, R); Q.copy(R).applyMatrix4(M).sub(P).normalize(); P.addScaledVector(Q, -0.075); if (c && !droite) P.addScaledVector(V.set(Math.cos(h), 0, -Math.sin(h)), 0.035);   // la main droite tient le téléphone d'un selfie : les deux bâtons dans la gauche
    const y = Math.min(1.3, Math.max(0.3, P.y - sol)), d = Math.sqrt(1.38 * 1.38 - y * y), w = batons(vue[k]), leve = 0.3 * (1 - fondu[k]) + fondu[k] * (w < 0.42 ? 0 : Math.min(1, (w - 0.42) / 0.12) * Math.min(1, (1 - w) / 0.16)) * 0.42;
    // plantés, les bâtons touchent la neige ; au retour, leurs pointes traînent en l'air derrière
    V.set(-Math.cos(h) * d, -y * (1 - leve), Math.sin(h) * d).normalize(); if (oeuf[k] > 0.01) V.lerp(Q.set(-Math.cos(h), 0.1, Math.sin(h)), oeuf[k]).normalize();   // en schuss, serrés sous les bras
    mat!.poser('baton', M.compose(P, q0.setFromUnitVectors(BAS, V), UN));
  }
  LAINE_K.setScalar(0.8 + 0.2 * pres);
  // les corps du paquet portent le leur (bonnets.ts, T437) ; celui-ci coiffe les corps intégrés à la page
  if (!people.coiffe(slot) && enBonnet(code) && people.os(slot, B.head, M, R)) mat!.poser('bonnet', M.multiply(T.makeTranslation(R.x + 0.012, people.height(slot) - 0.012, 0)).scale(LAINE_K), laine);
  if (presE > 0 && people.os(slot, B.neck_01, M, R)) mat!.poser('echarpe', M.multiply(T.makeTranslation(R.x + 0.005, R.y + 0.015, 0)).scale(LAINE_K.setScalar(0.8 + 0.2 * presE)), laine);
}
/** Mon tapis du stand des Tuileries : la carabine y attend. */
const LA = { x: tapis(TIR.moi), y: TIR.y0, z: hauteur(tapis(TIR.moi), TIR.y0) };
/** T437 (B747) : un autre joueur porte l'écharpe de la laine que peint son corps ; rien ne passe par le réseau. */
const habillerAutre = (rv: RemoteVisual): void => habiller(rv.slot, A_PIED, 0, 0, 0);
const epauleeDe = (slot: number) => slot === SLOT_ME && epaulee;
/** Une fois toutes les poses calculées : patins, skis, bonnets, scooter et glace des voitures. `auVolant` : je conduis. */
export function renderNoel(auVolant: boolean): void {
  if (!mat || !enNoel()) return; mat.debut();
  for (let i = 0; i < PED_N; i++) { if (!shown(i)) continue; const s = pedSt[i]; if (hypot(s.x - camera.position.x, -s.y - camera.position.z) > (tenue?.skieur(i) ? 55 : 22)) continue; habiller(SLOT_PED + i, tenue?.tient(i) ? tenue.skieur(i) ? SKIS : A_PIED : PATINS, s.h, groundAt(s.x, s.y), i); }
  // T393 : les gens des foules en corps complet, bonnet et écharpe de la laine que peint leur corps (hiver.ts) ; ni patins ni skis
  for (let k = 0; k < NEAR_SPEC; k++) { const i = concertView.near[k]; if (i < 0) continue; const d = hypot(specX(crowd, i) - camera.position.x, -specY(crowd, i) - camera.position.z); if (d >= LAINE_D) continue; habiller(SLOT_SPEC + k, A_PIED, 0, 0, 0, Math.min(1, (LAINE_D - d) / LAINE_FONDU), Math.min(1, (ECHARPE_D - d) / LAINE_FONDU)); }
  habiller(SLOT_SINGER, A_PIED, 0, 0, 0);
  remoteVisuals.forEach(habillerAutre);
  if (!epaulee) habiller(SLOT_ME, auVolant ? A_PIED : equip, walker.h, groundAt(walker.x, walker.y), MOI);
  // la carabine reste au stand, couchée sur son support : on ne la prend que pour tirer (en joue, on regarde dans l'œilleton)
  if (!epaulee && hypot(LA.x - camera.position.x, -LA.y - camera.position.z) < 45) mat.poser('carabine', M.makeRotationFromEuler(E.set(Math.PI / 2, Math.PI / 2, 0, 'YXZ')).setPosition(LA.x + 1.38, LA.z + 0.875, -LA.y + 0.2));
  for (let k = 0; k < gel.length; k++) { const c = cars[gel[k].i]; if (!c.remote && hypot(c.s.x - camera.position.x, -c.s.y - camera.position.z) < 70) mat.poser('gangue', M.makeRotationY(c.s.h).setPosition(c.s.x, groundAt(c.s.x, c.s.y), -c.s.y)); }
  const m = cars[MOTO_SLOT], s = m.s; M.makeRotationFromEuler(E.set(m.roll * 0.35, vueS.h, m.cabre.a * 0.6 + m.pitch, 'YZX')).setPosition(vueS.x, groundAt(s.x, s.y) + 0.02 + Math.sin(m.cabre.a * 0.6) * 0.7, -vueS.y);
  if (vueS.tour) M.copy(vueS.m);
  const dS = hypot(s.x - camera.position.x, -s.y - camera.position.z); if (dS < 60) mat.poser('scooter', M); mat.ombre(dS < 14); for (const f of baliseurs) f(mat, M); mat.fin();
}
/** Flèches et carabines du stade (stade.ts), posées avec le reste. */
const baliseurs: ((m: Equipement, M: THREE.Matrix4) => void)[] = []; export const setBalises = (f: (m: Equipement, M: THREE.Matrix4) => void) => { baliseurs.push(f); };
/** Pose lissée du scooter à cette image. */
export const vueS = { x: 0, y: 0, h: 0, tour: false, m: new THREE.Matrix4() };
/** Dans le looping : hauteur z, cabré p et lacet l de la piste (sans cela il restait dessiné au sol, pendant que la caméra faisait le tour). */
export function scooterEnBoucle(z: number, p: number, l: number): void { vueS.tour = true; vueS.m.makeRotationFromEuler(E.set(0, vueS.h + l, p, 'YZX')).setPosition(vueS.x, z + 0.02, -vueS.y); }
/** Les deux-roues où ils sont vraiment (trottinette.ts les donne) ; à défaut, leurs places d'origine. */
let roues: readonly { x: number; y: number; absente?: boolean; prise?: boolean }[] = DEUX_ROUES;
export const setDeuxRoues = (l: typeof roues): void => { roues = l; };
/** Je suis à côté d'une voiture, d'un scooter ou d'une moto pris dans la glace. */
export const presGelee = () => { for (let k = 0; k < gel.length; k++) { const s = cars[gel[k].i].s; if (hypot(s.x - walker.x, s.y - walker.y) < 2.9) return true; }
  for (let k = 0; k < roues.length; k++) { const d = roues[k]; if (!d.absente && !d.prise && hypot(d.x - walker.x, d.y - walker.y) < 1.8) return true; }
  return false; };
/** Pour les tests : personnes de la foule encore affichées sur la patinoire ou dans un objet. */
const genants = () => { let n = 0; for (let i = 0; i < crowd.n; i++) if (!crowd.out[i] && occupe(specX(crowd, i), specY(crowd, i))) n++; return n; };
export const etatGlisse = () => ({ equip, freine, choix: choixOuvert(), foulee: { ...F }, phase: phase[MOI], gelees: gel.length, absents: nAbsents(), genants: genants(), outils: mat ? Object.fromEntries(mat.objets.map(o => [o.name, o.count])) : null });
