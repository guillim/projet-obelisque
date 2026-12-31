// T1227 : les réactions visibles dans le jeu. Le cerveau est pur (shared/comportements/reactions.ts) ; ici, ce qu'il sait des corps, des
// joueurs et des voitures, les consignes de pieds qu'il obtient, et ce que le rendu écrit dans la pose. Local à chaque téléphone.
import { bruit, fuite, frappe, interrompre, makeActeur, makeReac, makeSujet, nuanceDe, pasReaction, rase, raz, reconnu, type Acteur, type Reac,
  AUTO_M, AUTO_V, BRUIT_M, O_FACE, O_PAS, O_PRESSE, O_RIEN, OUBLI_M } from '@shared/comportements/reactions';
import { auteurDe, C_GARDE, M_FLEE, M_IDLE, NPC_FLEE } from '@shared/npc';
import { C_PEUREUX, souvenirDe } from '@shared/comportements/memoire';
import { free } from '@shared/actor';
import { REAC_EMPOIGNE, REAC_EMPOIGNE_SUBIE } from '@shared/comportements/reaction-genres';
import { surfaceAt } from '@shared/world';
import { retours } from '@shared/comportements/assis';
import type { PedGo } from '@shared/peds';
import { degage } from '@shared/comportements/voie';
import type { Pose } from '../people';
import { enNoel } from '../decor/noel';
import { posing, remoteVisuals, ridOfKey, RK } from './calins';
import { acts, hugLulled, K_ME } from './coups';
import { abri, lerpAngle, nowMs } from './etat';
import { surMesJambes } from './jambes';
import { jeSuisAssis } from './siege';
import { net } from '../net';
import { readStick } from '../input';
import { bruitDansLaFoule, foule, foulesOublient, pasFoule } from './reactions-foule';
import { enGeste } from './foule';
import { ai, cars, crowd, DT, meBody, minds, PED_AMB, PED_N, pedGo, peds, promo, shown, SLOT_ME, SLOT_PED, walker, world } from './monde';
import { remotes } from './reseau';
import { FOULE } from '@shared/comportements/temoins';
import { mode } from './voiture';

export const reacs: Reac[] = Array.from({ length: PED_N }, (_, i) => makeReac(i));
const sujet = makeSujet();
const causes: Acteur[] = Array.from({ length: 12 }, makeActeur); let nCauses = 0;
// T1228 : le plafond des réactions sociales compte aussi les foules
export const tous: Reac[] = [...reacs, ...foule.reacs];
const gos: PedGo[] = Array.from({ length: PED_N }, () => ({ dx: 0, dy: 0, speed: 0 }));
export const cles = new Int32Array(PED_N).fill(-1); const nuances = new Uint8Array(PED_N);
// événements de l'esprit, gardés jusqu'à ce que le corps soit libre : protestation (1 + cap), reconnaissance (0, 1 mauvais, 2 bon), fuite
const grief = new Int32Array(PED_N).fill(K_ME - 1000), revu = new Uint8Array(PED_N), fuyait = new Uint8Array(PED_N);
const pas = new Uint8Array(PED_N), allure = new Float64Array(PED_N);
const AUCUN = K_ME - 1000;
// poussé par d'autres, je ne suis venu vers personne : ma vitesse ne compte que si je l'ai voulue (stick, engin), un instant de plus après
const VOULU_S = 0.3; let voulu = 0;
let tic = 0;

/** Chemin droit libre (marche à sec) et bourrade (moi seul : un autre téléphone ne la verrait pas) : donnés par pnj.ts. */
export interface Outils { peutMarcher(i: number): boolean; libre(x: number, y: number, tx: number, ty: number): boolean; pousser(dx: number, dy: number): void }

/** L'ordinaire vient de protester (esprit.ts : émoji de colère) contre la clé `k`. */
export function noterGrief(i: number, k: number): void { grief[i] = k; }
/** Il vient de reconnaître quelqu'un. */
export function noterRevu(i: number, k: number): void {
  const m = minds[i]; revu[i] = souvenirDe(m.pers, auteurDe(minds, k))?.bon ? 2 : 1; reacs[i].acteur = k;
}

function cause(id: number, x: number, y: number, vx: number, vy: number, occupe: boolean): void {
  const a = causes[nCauses]; if (!a) return; nCauses++;
  a.id = id; a.x = x; a.y = y; a.vx = vx; a.vy = vy; a.rancune = false; a.occupe = occupe;
}
export function sujetDe(i: number, out = sujet): void {
  const sujet = out;
  const p = peds[i], m = minds[i], s = p.st, cle = i < PED_AMB ? i : FOULE + promo[i - PED_AMB];
  if (cles[i] !== cle) { cles[i] = cle; nuances[i] = nuanceDe(cle); raz(reacs[i]); grief[i] = AUCUN; revu[i] = fuyait[i] = 0; }
  sujet.x = s.x; sujet.y = s.y; sujet.h = s.h; sujet.v = Math.sqrt(s.vx * s.vx + s.vy * s.vy);
  sujet.caractere = m.pers.caractere; sujet.nuance = nuances[i]; sujet.enfant = !!p.enf;
  sujet.garde = m.pers.caractere === C_GARDE || m.calm || m.fr > 0;
}
export const la = (i: number) => shown(i) && !peds[i].absent && (i < PED_AMB || promo[i - PED_AMB] >= 0);
// qui retourne s'asseoir (rasseoir.ts) : 1 en chemin ou tourné vers son siège, 2 en train de s'asseoir
const retour = (i: number) => (i < PED_AMB ? 0 : retours(crowd).get(promo[i - PED_AMB])?.etat ?? 0);
// debout et sans geste : sinon tout cède (coup, chute, étreinte, vol, geste en cours, assise en cours)
export const debout = (i: number) => { const p = peds[i]; return free(p) && p.tilt <= 0.05 && p.lull <= 0 && p.z <= 0.05 && !enGeste(i) && retour(i) !== 2; };

function raser(i: number, s: { x: number; y: number }, vx: number, vy: number): void {
  const dx = sujet.x - s.x; if (dx > AUTO_M || dx < -AUTO_M) return;
  const dy = sujet.y - s.y; if (dy > AUTO_M || dy < -AUTO_M || dx * dx + dy * dy > AUTO_M * AUTO_M) return;
  const v2 = vx * vx + vy * vy; if (v2 < AUTO_V * AUTO_V) return;
  // il bondit du côté où il est déjà, à angle droit de la voiture
  const v = Math.sqrt(v2), c = vx * dy - vy * dx >= 0 ? 1 : -1;
  rase(reacs[i], tous, sujet, Math.atan2(-dy, -dx), -vy / v * c, vx / v * c);
}

/** Un pas, après toutes les consignes de marche (pnj.ts) : on n'en donne qu'à qui n'en a pas, ou est déjà sur place. */
export function pasReactions(o: Outils): void {
  tic++;
  if (enNoel()) { for (let i = 0; i < PED_N; i++) { raz(reacs[i]); rendreAllure(i); } foulesOublient(); return; }
  nCauses = 0;
  // occupe couvre tout ce qui refuse la bourrade (pnj.ts : npcReady) et l'abri : ni prise, ni tête tournée pour rien
  const st = readStick(); voulu = st.x !== 0 || st.y !== 0 || !surMesJambes() ? VOULU_S : voulu - DT;
  const v = voulu > 0 ? 1 : 0;
  if (mode === 'foot' && meBody.down <= 0 && meBody.fly.ph === 0) cause(K_ME, walker.x, walker.y, walker.vx * v, walker.vy * v, !surMesJambes() || abri || hugLulled(K_ME) || !free(meBody) || meBody.sur > 0 || meBody.z > 0.05 || jeSuisAssis() || (posing.get(net.id) ?? 0) > nowMs);
  for (let j = 0; j < remotes.length; j++) { const r = remotes[j]; if (r.m === 0 && r.tilt <= 0.3) cause(RK(r.id), r.x, r.y, r.vx ?? 0, r.vy ?? 0, acts.has(r.id) || r.bh === 1 || (posing.get(r.id) ?? 0) > nowMs); }
  for (let i = 0; i < PED_N; i++) {
    const k = reacs[i];
    if (!la(i)) { if (cles[i] >= 0) { raz(k); cles[i] = -1; } rendreAllure(i); continue; }
    sujetDe(i);
    const m = minds[i], mode0 = m.mode;
    // la cause la plus proche
    let a: Acteur | null = null, mieux = OUBLI_M * OUBLI_M;
    for (let j = 0; j < nCauses; j++) { const c = causes[j], dx = c.x - sujet.x, dy = c.y - sujet.y, d = dx * dx + dy * dy; if (d < mieux) { mieux = d; a = c; } }
    // voitures : un tiers des promeneurs par pas (celle qu'un autre conduit est immobile ici : sa vraie vitesse est rvx, rvy)
    if (i % 3 === tic % 3) { for (let c = 0; c < cars.length; c++) { const v = cars[c]; raser(i, v.s, v.remote ? v.rvx : v.s.vx, v.remote ? v.rvy : v.s.vy); } for (let c = 0; c < ai.length; c++) { const s = ai[c].st; raser(i, s, s.vx, s.vy); } }
    // presque tous : personne autour, rien en cours ni en attente ; on s'arrête là, avant tout le reste
    if (!a && mode0 === M_IDLE && k.genre === 0 && k.ordre === O_RIEN && k.suivant === 0 && k.acteur === -99 && k.averti === 0 && grief[i] === AUCUN && !revu[i]) {
      if (k.reposS > 0) k.reposS -= DT; if (k.reposR > 0) k.reposR -= DT; fuyait[i] = 0; rendreAllure(i); continue;
    }
    if (!debout(i) || m.bg || (mode0 !== M_IDLE && mode0 !== M_FLEE)) { interrompre(k); fuyait[i] = 0; rendreAllure(i); continue; }
    const fuit = mode0 === M_FLEE && m.speed >= NPC_FLEE;
    if (fuit && !fuyait[i]) fuite(k, tous, sujet, Math.atan2(-m.fy, -m.fx));
    fuyait[i] = fuit ? 1 : 0;
    if (grief[i] !== AUCUN) {
      for (let j = 0; j < nCauses; j++) if (causes[j].id === grief[i]) { frappe(k, Math.atan2(causes[j].y - sujet.y, causes[j].x - sujet.x)); k.acteur = grief[i]; }
      grief[i] = AUCUN;
    }
    if (revu[i]) {
      for (let j = 0; j < nCauses; j++) if (causes[j].id === k.acteur) reconnu(k, tous, sujet, Math.atan2(causes[j].y - sujet.y, causes[j].x - sujet.x), revu[i] === 2);
      revu[i] = 0;
    }
    if (a) a.rancune = sujet.caractere === C_PEUREUX && souvenirDe(m.pers, auteurDe(minds, a.id))?.bon === false;
    pasReaction(k, tous, sujet, a, DT);
    // tourné vers lui comme on le voit, pour que la bourrade parte de face
    if (k.pousse && a && a.id === K_ME) { walker.h = Math.atan2(sujet.y - a.y, sujet.x - a.x); const dx = a.x - sujet.x, dy = a.y - sujet.y, d = Math.sqrt(dx * dx + dy * dy) || 1; o.pousser(dx / d, dy / d); }
    consigne(i, o);
  }
  outils = o; pasFoule(causes, nCauses, tous, libreFoule);
}
let outils: Outils;
const libreFoule = (x: number, y: number, ox: number, oy: number) => libreDevant(x, y, ox, oy, outils);

function rendreAllure(i: number): void { if (allure[i]) { peds[i].speed = allure[i]; allure[i] = 0; } }
// Un mètre devant lui, point par point : ni mur, ni mobilier, ni chaussée, ni bord de carte
function libreDevant(x: number, y: number, ox: number, oy: number, o: Outils): boolean {
  for (let d = 0.2; d <= 1.01; d += 0.2) { const px = x + ox * d, py = y + oy * d; if (surfaceAt(px, py) === 'road' || !degage(px, py, world.props)) return false; }
  return o.libre(x, y, x + ox, y + oy);
}
// La consigne de pieds : seulement à qui est libre de sa marche et hors de la chaussée ; qui va s'asseoir n'en est pas détourné
function consigne(i: number, o: Outils): void {
  const k = reacs[i], m = minds[i], p = peds[i], deja = pedGo[i];
  if (k.ordre !== O_PRESSE) rendreAllure(i);
  if (k.ordre !== O_PAS) pas[i] = 0;
  if (k.ordre === O_RIEN || m.mode !== M_IDLE || m.fr > 0 || m.calm || (deja && ((deja.speed > 0 && !k.impose) || deja.attend || deja.glisse)) || !o.peutMarcher(i) || retour(i) || surfaceAt(p.st.x, p.st.y) === 'road') return;
  if (k.ordre === O_PRESSE) { if (!allure[i]) { allure[i] = p.speed; p.speed *= 1.45; } return; }
  const g = gos[i]; g.fh = k.ofh; g.pivot = 3.5; g.keep = true; g.face = k.ofa; g.sep = k.impose;
  if (k.ordre === O_FACE) { g.dx = g.dy = g.speed = 0; }
  else {
    // un pas : le chemin est essayé à son départ ; bouché (mur, borne, chaussée), il se contente de se tourner
    if (!pas[i]) pas[i] = libreDevant(p.st.x, p.st.y, k.ox, k.oy, o) ? 1 : 2;
    const va = pas[i] === 1; g.dx = va ? k.ox : 0; g.dy = va ? k.oy : 0; g.speed = va ? k.ov : 0;
  }
  pedGo[i] = g;
}

/** Un coup vu ou un bruit fort en (x, y) : qui est à moins de BRUIT_M sursaute. `sauf` : l'auteur et la victime (clés de corps). */
export function bruitReactions(x: number, y: number, sauf = -1, sauf2 = -1): void {
  if (enNoel()) return;
  bruitDansLaFoule(tous, x, y);
  for (let i = 0; i < PED_N; i++) {
    if (i === sauf || i === sauf2 || !la(i)) continue;
    const s = peds[i].st, dx = x - s.x, dy = y - s.y; if (dx * dx + dy * dy > BRUIT_M * BRUIT_M || !debout(i) || minds[i].bg || minds[i].mode !== M_IDLE) continue;
    sujetDe(i);
    bruit(reacs[i], tous, sujet, Math.atan2(dy, dx), Math.sqrt(dx * dx + dy * dy));
  }
}

/** Écrit la réaction en cours dans la pose (le corps fait seul montée, tenue et descente). */
export function poseReaction(i: number, q: Pose): Pose {
  const k = reacs[i]; if (k.genre !== 0) { q.reac = k.genre; q.reacT = k.t; q.reacD = k.d; q.reacVers = k.vers; q.reacW = 1; if (k.genre === REAC_EMPOIGNE) q.reacSur = placeDe(k.acteur); }
  return q;
}
/** Place de rendu d'une cause (moi, un autre joueur), -1 si elle n'en a pas. */
const placeDe = (cle: number): number => cle === K_ME ? SLOT_ME : remoteVisuals.get(ridOfKey(cle))?.slot ?? -1;
/** T1230 : le corps de la personne `cle` (moi, un autre joueur) pendant qu'un promeneur la tient : elle se tourne vers lui et résiste.
 *  Rien que l'image : la marche n'est jamais retenue, et partir défait la prise. */
export function poseSaisi(cle: number, q: Pose): Pose {
  for (let i = 0; i < PED_N; i++) {
    const k = reacs[i]; if (k.genre !== REAC_EMPOIGNE || k.acteur !== cle || k.tient <= 0) continue;
    q.reac = REAC_EMPOIGNE_SUBIE; q.reacT = k.tient; q.reacD = k.tient + k.d - k.t; q.reacVers = k.vers + Math.PI; q.reacW = 1; q.reacSur = SLOT_PED + i;
    const u = Math.min(1, k.tient / 0.3); q.h = lerpAngle(q.h, q.reacVers, u * u * (3 - 2 * u)); break;
  }
  return q;
}
