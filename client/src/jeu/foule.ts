// Foule du concert et personnes d'ambiance (T24, T39) : poussées par tous les corps, spectateurs promus le temps d'une action.
import { effraie } from '@shared/comportements/caracteres/dame';
import { caracteres, noel } from './caracteres';
import { INFLUENCEUR } from '@shared/comportements/caracteres/postes';
import { JAMBES } from '@shared/comportements/caracteres/influenceur';
import { hypot } from '@shared/maths';
import { CAR_OFF, CAR_R, carVsCircle, ecartV, enHauteur, rayonV } from '@shared/car';
import { makeWalker, WALKER_R } from '@shared/walker';
import { BODY_R, knockPed, makeBody, type Ped, type PedGo } from '@shared/peds';
import { M_IDLE, makeMind, vise, type Vu } from '@shared/npc';
import { flying } from '@shared/balloon';
import { AIRES, bornerCorps } from '@shared/zones';
import { boxU, boxV, pushFromProps, STATICS, turnX, turnY } from '@shared/world';
import { nearCrowd, rejoin, specX, specY, SPEC_N, SPEC_R, stepCrowd, type Pusher } from '@shared/concert';
import { stepAmbient, surTrajet } from '@shared/ambiance';
import { placeEnfant } from '@shared/comportements/enfants';
import { lever, touches, type Assis } from '@shared/comportements/assis';
import { assisHeurtes, coteHeurt, jetAssis, placeLevee, type Corps, type Sortie } from '@shared/comportements/lever';
import { seLever } from './vie-zones';
import { pasFlaner } from './flaner';
import { contourner, pasRasseoir, oublierGeste, retourGo, seRassied } from './rasseoir';
import { aCeder, habiller, menace, oublierPassants, quitter, rappeler } from './foule-memoire';
import { stepHumeur, VU_BAGARRE } from '@shared/foule-humeur';
import { fleeBonus } from '../densite';
import { car as carCfg } from '../tuning';
import { thud } from '../audio';
import { camera, crowdShown, pedVus, setPedVus, ai, cars, crowd, DT, meBody, minds, PARK, PED_AMB, PED_N, pedGo, peds, people, pedSt, concertView, promo, PROMO_N, promoCalm, refreshPedOn, shown, SLOT_PED, specPos, TEST, walker, world } from './monde';
import { eclaircir, type Eclaircie } from '../personnages/eclaircie';
import { acting } from '@shared/actor';
import * as THREE from 'three';
import { driving, mode } from './voiture';
import { impacts, pedAct } from './coups';
import { PEDK, posing } from './calins';
import { DEVANT, jeBouscule, toucher } from './bousculade';
import { nowMs, setShake, shake } from './etat';
import { remotes } from './reseau';

// --- Garde-fou de fluidité : les promeneurs retirés partent quelques-uns à la fois (T220, B391), une fois par image dessinée ---
const promeneurs: Eclaircie = { n: PED_AMB, att: 0, depuis: 0 }, cadre = new THREE.Frustum(), PV = new THREE.Matrix4(), corps = new THREE.Sphere(new THREE.Vector3(), 1.5);
const vuA = (i: number) => { const s = pedSt[i]; corps.center.set(s.x, 0.9, -s.y); return cadre.intersectsSphere(corps) ? hypot(s.x - camera.position.x, s.y + camera.position.z) : -1; };
/** Le promeneur i est dans un geste, le sien ou celui d'un autre (câlin, prise au sol, coup parti vers lui ou reçu), à terre ou se relève : il reste dessiné. */
export function enGeste(i: number): boolean {
  const p = peds[i];
  return p.duo > 0 || p.down > 0 || p.stag > 0 || p.tk > 0 || p.tilt > 0 || acting(p) || pedAct[i] >= 0 || (posing.get(PEDK(i)) ?? 0) > nowMs || impacts.some(q => q.to === i || q.from === i);
}
export function eclaircirPromeneurs(dt: number): void {
  if (pedVus === crowdShown) return;
  camera.updateMatrixWorld(); cadre.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  promeneurs.n = pedVus; eclaircir(promeneurs, crowdShown, vuA, enGeste, dt); if (promeneurs.n !== pedVus) setPedVus(promeneurs.n);
}

const assisTouches: number[] = [];
// --- Concert (T24) : la foule est poussée par tous les corps ; un spectateur visé par un geste sort de la foule le temps d'agir ---
// Même règle pour tous : une fois sorti, c'est un promeneur comme les autres (coups, plaquage, câlin, ami, riposte, voiture).
export const specSkip = (i: number) => !concertView.montre(i) || crowd.out[i] === 1;
// motif (T315) : 2 il reçoit un geste, 1 son groupe, 0 un souvenir ; toutes les places prises, le plus fort en libère une (foule-memoire.ts)
// T341 : qui est assis se lève là où il y a la place, devant son siège ou à côté, sans passer à travers personne ni rester sous une voiture
const voisins: Corps[] = [], autos: (typeof cars)[number]['s'][] = [];
/** Les corps debout et les voitures au sol, le promeneur `sauf` excepté (T352). */
export function alentour(sauf = -1): { voisins: Corps[]; autos: (typeof cars)[number]['s'][] } {
  voisins.length = autos.length = 0;
  if (mode === 'foot') voisins.push(walker);
  for (let i = 0; i < PED_N; i++) if (i !== sauf && shown(i)) voisins.push(pedSt[i]);
  for (const r of remotes) if (r.m === 0) voisins.push(r);
  for (const c of cars) if (!enHauteur(c.s)) autos.push(c.s);
  for (const a of ai) autos.push(a.st);
  return { voisins, autos };
}
function sortie(s: Assis, cote = 0): Sortie | null {
  alentour();
  return placeLevee(s, voisins, autos, carCfg, cote);
}
/** Où se tiendra la personne assise i une fois debout (sans place libre : droit devant). */
export function deboutDe(i: number): Corps | null { const s = crowd.assis?.[i]; if (!s) return null; const q = sortie(s); return q ? { x: q.x, y: q.y } : { x: s.sx, y: s.sy }; }
// T352 : qui est en train de se rasseoir ne cède pas sa place non plus
const occupe = (p: number) => enGeste(p) || seRassied(p);
/** T482 : qui n'est ni saisi ni câliné : un absent, ou un enfant. */
export const specSkipEnf = (i: number) => specSkip(i) || placeEnfant(crowd, i);
export function promote(i: number, motif = 2, cote = 0): number {
  if (i < 0 || i >= crowd.n) return -1;
  let k = promo.indexOf(i); if (k >= 0) { rappeler(k, motif); return PED_AMB + k; }
  k = promo.indexOf(-1);
  if (k < 0) { k = aCeder(motif, occupe, ecartPlace, reculCamera); if (k < 0) return -1; rendre(k); }   // personne à déloger : il reste dans la foule
  const p = PED_AMB + k, q = peds[p], st = q.st;
  const enf = placeEnfant(crowd, i), calme = minds[p].calm && !q.enf || enf;
  Object.assign(q, makeBody(st), { zone: 3, speed: 1.1, enf });
  // T280 : assis, il est pris devant son siège (T341 : ou à côté, là où il y a la place)
  const siege = crowd.assis?.[i], ou = siege ? sortie(siege, cote) ?? (cote ? sortie(siege, -cote) : null) ?? { x: siege.sx, y: siege.sy, t: 0 } : null;
  st.x = ou ? ou.x : specX(crowd, i); st.y = ou ? ou.y : specY(crowd, i); st.h = crowd.h[i]; st.vx = st.vy = 0;
  Object.assign(minds[p], makeMind(9001 + i * 31, calme)); pedAct[p] = -1; habiller(i, k, motif);
  promo[k] = i; promoCalm[k] = 0; crowd.out[i] = 1;
  concertView.look(SLOT_PED + p, i);
  // B197 : il sort de la foule au même endroit de sa foulée que le corps qu'il quitte (place de détail ou corps de foule)
  people.entree(SLOT_PED + p, concertView.pas(i)); concertView.sortir(SLOT_PED + p, i);   // T241 : téléphone en main compris
  if (siege && ou) {
    lever(crowd, i); seLever(p, siege, ou);
    // il va ensuite s'écarter droit devant l'endroit où il s'est levé
    crowd.hx[i] += ou.x - siege.sx; crowd.hy[i] += ou.y - siege.sy;
  }
  refreshPedOn(); return p;
}
// T345 : rendu à la foule loin de sa place, il y retourne sous les yeux (0,7 m/s) : tant qu'on le voit, il garde sa place de réserve,
// sauf pour un geste reçu (aCeder)
const DE_PLACE = 1.5, VU_GLISSE = 80;   // m : en deçà du premier le retour ne se remarque pas, au-delà du second non plus
const reculCamera = (p: number) => hypot(peds[p].st.x - camera.position.x, peds[p].st.y + camera.position.z);
function ecartPlace(p: number): number {
  const i = promo[p - PED_AMB], s = peds[p].st, d = hypot(crowd.hx[i] - s.x, crowd.hy[i] - s.y);
  if (d <= DE_PLACE) return d;
  camera.updateMatrixWorld(); cadre.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const vu = vuA(p);
  return vu >= 0 && vu < VU_GLISSE ? Infinity : d;
}
/** Un spectateur pourrait-il sortir de la foule pour ce motif ? */
export const placePossible = (motif: number) => promo.indexOf(-1) >= 0 || aCeder(motif, occupe, ecartPlace, reculCamera) >= 0;
export function promoteFor(si: number): void { if (si >= 0) promote(si); }
// Rendu à la foule : à sa place, debout et calme depuis 1,5 s (ou bloqué en chemin depuis 8 s : il reprend sa place de là où il est)
export function rendre(k: number): void {
  const i = promo[k], p = PED_AMB + k, s = peds[p].st;
  rejoin(crowd, i, s.x, s.y); quitter(k); oublierGeste(p); promo[k] = -1; s.x = PARK[0]; s.y = PARK[1]; s.vx = s.vy = 0; pedAct[p] = -1; refreshPedOn();
}
/** T270 : une zone se ferme, ses passants sortis de la foule y rentrent sur-le-champ (`rangs` : les siens ; sans, toute la réserve). */
export function rendrePassants(rangs?: readonly number[]): void { for (let k = 0; k < PROMO_N; k++) if (rangs ? rangs.includes(promo[k]) : promo[k] >= crowd.amb.fin) rendre(k); oublierPassants(rangs); }
// Mondes de nuit et de Noël : qui a sa place ou son trajet là où passent les éléphants ou les skieurs reste hors de la foule le temps du séjour
let absents = new Set<number>();
/** Au changement de monde, écran noir : fait sortir de la foule ceux que `gene` désigne, et rend les précédents (null : tout le monde revient). */
export function ecarterFoule(gene: ((x: number, y: number) => boolean) | null): void {
  for (const i of absents) if (!promo.includes(i)) crowd.out[i] = 0;
  absents = new Set(gene ? surTrajet(crowd, gene) : []);
  for (const i of absents) { const k = promo.indexOf(i); if (k >= 0 && minds[PED_AMB + k].fr <= 0) rendre(k); if (promo.indexOf(i) < 0) crowd.out[i] = 1; }
}
/** Pour les tests : combien sont écartés. */
export const nAbsents = () => absents.size;
const promoGos: PedGo[] = Array.from({ length: PROMO_N }, () => ({ dx: 0, dy: 0, speed: 0 }));
export function promoGo(ou: (k: number) => Vu | null): void {
  pasRasseoir();
  pasFlaner();
  for (let k = 0; k < PROMO_N; k++) {
    const i = promo[k], p = PED_AMB + k; if (i < 0) continue;
    const q = peds[p], m = minds[p], s = q.st, hx = crowd.hx[i], hy = crowd.hy[i], d = hypot(hx - s.x, hy - s.y);
    const calm = pedGo[p] === null && q.down <= 0 && q.stag <= 0 && q.tk === 0 && q.lull <= 0 && q.tilt === 0 && q.lg.dur === 0 && q.lock <= 0 && m.fr <= 0 && m.mode === M_IDLE && m.pours <= 0 && !flying(q.fly) && !vise(minds, p);   // T311 : qui vient à lui, il l'attend
    promoCalm[k] = calm ? promoCalm[k] + DT : 0;
    if (pedGo[p] || absents.has(i)) continue;   // sa place est prise par ce monde : il flâne comme un promeneur jusqu'au retour
    const g = promoGos[k];
    // T352 : il retourne s'asseoir
    // T353 : qui marche (vers un siège ou sa place) s'écarte des promeneurs et ne les traverse pas
    if (retourGo(k, calm, g)) { g.sep = g.speed > 0; promoCalm[k] = 0; pedGo[p] = g; continue; }
    // T315 : un peureux dont la personne est près de lui ou de sa place n'y retourne pas encore
    if (menace(p, hx, hy, ou)) { promoCalm[k] = 0; g.dx = g.dy = g.speed = 0; g.fh = undefined; } else if (d > 0.2) { g.dx = (hx - s.x) / d; g.dy = (hy - s.y) / d; g.speed = Math.min(1.1, 0.4 + d); g.fh = undefined; contourner(i, s.x, s.y, hx, hy, g); } else { g.dx = g.dy = g.speed = 0; g.fh = crowd.h[i]; }
    g.sep = g.speed > 0; pedGo[p] = g;
    // bloqué : le temps de rentrer au pas, plus 8 s
    if ((promoCalm[k] > 1.5 && d < 0.3) || promoCalm[k] > 8 + d) rendre(k);
  }
}
/** Gros corps qui ne dévient pas (éléphants de la nuit, elephants.ts) : ils écartent la foule comme les voitures, et les marcheurs les voient venir. */
export const gros: Pusher[] = [];
const pushPool: Pusher[] = Array.from({ length: 192 }, () => ({ x: 0, y: 0, r: 0 })), pushList: Pusher[] = [];
const pushAt = (x: number, y: number, r: number) => { if (pushList.length >= pushPool.length || !nearCrowd(crowd, x, y, r)) return; const q = pushPool[pushList.length]; q.x = x; q.y = y; q.r = r; q.coureur = null; pushList.push(q); };
/** T1318 : le corps d'un promeneur ou d'un policier ; s'il court, la foule lui coûte son allure. */
function pushPed(p: Ped): void { const n = pushList.length; pushAt(p.st.x, p.st.y, BODY_R); if (pushList.length > n && (p.cvx || p.cvy)) pushList[n].coureur = p; }
const pushCar = (x: number, y: number, h: number, v: { fin?: boolean } = {}) => { if (!nearCrowd(crowd, x, y, CAR_OFF + CAR_R)) return; for (const o of [-ecartV(v), 0, ecartV(v)]) pushAt(x + Math.cos(h) * o, y + Math.sin(h) * o, rayonV(v)); };
// Décor fixe et mobilier autour de la foule (retenus une fois) : un spectateur poussé n'y entre pas
const CB = crowd.box, nearBox = (x: number, y: number, m: number) => x > CB[0] - m && x < CB[1] + m && y > CB[2] - m && y < CB[3] + m;
const specStatics = STATICS.filter(q => nearBox(q.x, q.y, 8)), specProps = world.props.filter(q => nearBox(q.x, q.y, 8)), specW = makeWalker(0, 0, 0);
function specCollide(pt: { x: number; y: number }): void {
  const conc = nearBox(pt.x, pt.y, 2);   // hors du concert (foule d'ambiance, T39) : tout le décor et tout le mobilier
  for (const q of conc ? specStatics : STATICS) {
    if (q.kind === 'circle') { const dx = pt.x - q.x, dy = pt.y - q.y, d = hypot(dx, dy), r = q.r + SPEC_R; if (d < r && d > 1e-6) { pt.x = q.x + dx / d * r; pt.y = q.y + dy / d * r; } continue; }
    const u = boxU(q, pt.x, pt.y), w = boxV(q, pt.x, pt.y), ex = q.hw + SPEC_R - Math.abs(u), ey = q.hh + SPEC_R - Math.abs(w); if (ex <= 0 || ey <= 0) continue;
    const du = ex < ey ? Math.sign(u || 1) * ex : 0, dv = ex < ey ? 0 : Math.sign(w || 1) * ey;
    pt.x += turnX(q, du, dv); pt.y += turnY(q, du, dv);
  }
  if (AIRES.length) bornerCorps(pt, SPEC_R);   // T270 : au-delà de la place, les façades d'une zone sont les bords de son aire
  specW.x = pt.x; specW.y = pt.y; pushFromProps(conc ? specProps : world.props, specW, SPEC_R); pt.x = specW.x; pt.y = specW.y;
}
// Pigeons (T39) : quelqu'un d'autre que moi se tient-il à moins de r m de (x, y) ? Promeneurs affichés, foule d'ambiance, autres joueurs
// (à pied ou au volant). Avec vite, le rayon de chacun grandit avec sa vitesse (fleeBonus : qui court fait fuir de plus loin) ; les
// marcheurs d'ambiance vont au pas, leur rayon ne change pas.
export function someoneNear(x: number, y: number, r: number, vite = false, qui?: { x: number; y: number }): boolean {
  const R = vite ? r + 6 : r;
  const oui = (q: { x: number; y: number }): boolean => { if (qui) { qui.x = q.x; qui.y = q.y; } return true; };
  // la dame aux pigeons n'effraie pas les siens (T872)
  for (let i = 0; i < PED_N; i++) { const q = pedSt[i]; if (shown(i) && effraie(caracteres, i) && Math.abs(q.x - x) < R && hypot(q.x - x, q.y - y) < (vite ? r + fleeBonus(hypot(q.vx, q.vy)) : r)) return oui(q); }
  for (const q of remotes) if ((vite || q.m !== 1) && hypot(q.x - x, q.y - y) < (vite ? r + fleeBonus(hypot(q.vx ?? 0, q.vy ?? 0)) : r)) return oui(q);
  if (nearCrowd(crowd, x, y, r)) for (let i = SPEC_N; i < crowd.n; i++) if (!specSkip(i) && Math.abs(specPos[i].x - x) < r && hypot(specPos[i].x - x, specPos[i].y - y) < r) return oui(specPos[i]);
  return false;
}
/** Les mêmes gens que `someoneNear`, relevés d'un coup : écrit x, y de chacun dans `out` (jamais raccourci) et rend le nombre de valeurs écrites. */
export function gensAutour(x: number, y: number, r: number, out: number[]): number {
  let n = 0;
  for (let i = 0; i < PED_N; i++) { const q = pedSt[i]; if (shown(i) && hypot(q.x - x, q.y - y) < r) { out[n++] = q.x; out[n++] = q.y; } }
  for (let i = 0; i < remotes.length; i++) { const q = remotes[i]; if (q.m !== 1 && hypot(q.x - x, q.y - y) < r) { out[n++] = q.x; out[n++] = q.y; } }
  if (nearCrowd(crowd, x, y, r)) for (let i = SPEC_N; i < crowd.n; i++) { const q = specPos[i]; if (Math.abs(q.x - x) < r && !specSkip(i) && hypot(q.x - x, q.y - y) < r) { out[n++] = q.x; out[n++] = q.y; } }
  return n;
}
// Bagarres que la foule remarque (B43) : quiconque titube ou est au sol, promeneur, spectateur sorti, moi ; un autre joueur au sol
const bag: { x: number; y: number }[] = [];
const secoue = (q: { stag: number; down: number; tk: number }) => q.stag > 0 || q.down > 0 || q.tk > 0;
function bagarres(): { x: number; y: number }[] {
  bag.length = 0;
  const voit = (x: number, y: number) => { if (nearCrowd(crowd, x, y, VU_BAGARRE)) bag.push({ x, y }); };
  for (let i = 0; i < PED_N; i++) if (shown(i) && secoue(peds[i])) voit(pedSt[i].x, pedSt[i].y);
  if (mode === 'foot' && secoue(meBody)) voit(walker.x, walker.y);
  for (const r of remotes) if (r.m !== 1 && r.tilt > 0.3) voit(r.x, r.y);
  return bag;
}
/** m : ma distance à quelqu'un de la foule que je touche (celle où pushOut l'écarte). */
const CONTACT = WALKER_R + SPEC_R, SENTI = CONTACT + DEVANT;
export function stepConcert(place = true): void {
  pushList.length = 0;
  if (mode === 'foot' && meBody.z + meBody.fly.alt < 1) pushAt(walker.x, walker.y, WALKER_R);
  for (let i = 0; i < PED_N; i++) if (shown(i) && peds[i].z + peds[i].fly.alt < 1) pushPed(peds[i]);
  for (const r of remotes) { if (r.m === 1) pushCar(r.x, r.y, r.h); else if (r.fy + r.z < 1) pushAt(r.x, r.y, WALKER_R); }
  for (const c of cars) if (!enHauteur(c.s)) pushCar(c.s.x, c.s.y, c.s.h, c.s);
  for (const a of ai) pushCar(a.st.x, a.st.y, a.st.h);
  for (const q of gros) pushAt(q.x, q.y, q.r);
  // B1366 : le trépied de l'influenceur, debout au sol : la foule de fond le contourne
  const tr = caracteres.c[INFLUENCEUR]; if (tr.rang >= 0 && tr.ah && !tr.cas && !noel.actif()) pushAt(tr.ax, tr.ay, JAMBES);
  // Ma voiture lancée renverse qui elle touche (comme un promeneur : il sort de la foule et tombe), au plus autant que de places de réserve ;
  // les autres sont écartés. Chaque choc la freine un peu.
  if (mode === 'car') {
    // hit : la vitesse du choc contre le bassin ou le banc, quand stepCar vient de l'arrêter
    const ps = cars[driving].s, sp = hypot(ps.vx, ps.vy), choc = Math.max(sp, ps.hit);
    // T341 : assis, on est heurté aux jambes ; il tombe le long du siège, à côté de la voiture
    if (choc > 1.6 && !enHauteur(ps)) for (const i of assisHeurtes(crowd, ps, carCfg)) {
      const s = crowd.assis![i]!, cote = coteHeurt(ps, s), p = promote(i, 2, cote); if (p < 0) break;
      const t = (peds[p].st.x - s.sx) * -Math.sin(s.h) + (peds[p].st.y - s.sy) * Math.cos(s.h), v = jetAssis(s, t < 0 ? -1 : t > 0 ? 1 : cote, choc);
      knockPed(peds[p], v.vx, v.vy); ps.vx *= 0.95; ps.vy *= 0.95; thud(Math.min(1, choc / 14)); setShake(Math.max(shake, Math.min(0.7, choc / 25)));
    }
    if (sp > 1.6 && !enHauteur(ps) && nearCrowd(crowd, ps.x, ps.y, CAR_OFF + CAR_R)) for (let i = 0; i < crowd.n; i++) {
      if (specSkip(i) || crowd.assis?.[i] || Math.abs(specPos[i].x - ps.x) > 4 || Math.abs(specPos[i].y - ps.y) > 4 || carVsCircle(ps, carCfg, specPos[i].x, specPos[i].y, SPEC_R, false) < 0) continue;
      const p = promote(i); if (p < 0) break;
      knockPed(peds[p], ps.vx, ps.vy); ps.vx *= 0.95; ps.vy *= 0.95; thud(Math.min(1, sp / 14)); setShake(Math.max(shake, Math.min(0.7, sp / 25)));
    }
  }
  // T280 : toucher quelqu'un d'assis le fait se lever (sans place de réserve libre, il reste assis)
  for (const i of touches(crowd, pushList, assisTouches)) { const s = crowd.assis![i]!; if (sortie(s)) promote(i); }
  // T1316 : la foule cède, mais me coûte mon allure ; lue avant qu'elle s'écarte, et seulement quand j'y suis
  if (mode === 'foot' && meBody.sur <= 0 && meBody.z + meBody.fly.alt < 1 && jeBouscule() && nearCrowd(crowd, walker.x, walker.y, SENTI)) for (let i = 0; i < crowd.n; i++) {
    const dx = specPos[i].x - walker.x, dy = specPos[i].y - walker.y;
    if (Math.abs(dx) < SENTI && Math.abs(dy) < SENTI && !specSkip(i) && dx * dx + dy * dy < SENTI * SENTI) toucher(dx, dy, 0, 0, dx * dx + dy * dy < CONTACT * CONTACT);
  }
  stepAmbient(crowd, DT, pushList, place);   // les marcheurs voient les mêmes corps que ceux qui les poussent
  stepCrowd(crowd, pushList, DT, specCollide);
  stepHumeur(crowd, pushList, bagarres(), DT);
  for (let i = 0; i < crowd.n; i++) { specPos[i].x = specX(crowd, i); specPos[i].y = specY(crowd, i); }
}
// Horloge de la musique et des boucles de danse : l'heure du téléphone (les téléphones voient la même chose au même moment) ;
// en mode test, l'horloge du jeu
export const concertClock = () => (TEST ? nowMs : Date.now()) / 1000;
