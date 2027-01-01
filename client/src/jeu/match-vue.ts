// Le pas et l'image du match, à la place de ceux de Paris (une ligne en tête de `step` et de `render`, T1400). T1399 : la régie. Un seul plan à la fois :
// la caméra de côté (match-camera.ts), l'entrée des équipes, le buteur, le ralenti du but. Rien n'est alloué par image.
import { creerMatch, passerEntree, pasMatch } from '@shared/match';
import { EV, EV_N, GESTE, N_CORPS, ORDRE, PAS, PHASE, PSG, TERRAIN, campDe, type Manche, type Match } from '@shared/match-types';
import { sonsDuPas } from '../audio-match';
import { jumeler } from '../decor/devant';
import { look, readStick } from '../input';
import type { BallonVue, CorpsMatch, Parc } from '../match/types';
import { nowMs } from './etat';
import { leMatch } from './match-etat';
import { poserCamera, suivre, viser } from './match-camera';
import { imageEcran } from './match-hud';
import { fermerLecon, lecon, pasDeLecon } from './match-lecon';
import type { Marques } from './match-marques';
import { balayer, suivreCiel } from './match-paris';
import { annulerTrait, donnerTraits, imageTraits, prendreToucher, toutLEcran } from './match-traits';
import { camera, people, renderer, scene, world } from './monde';

/** Ce que l'entrée a monté (match-entree.ts). `appris` : les leçons sues, à garder ; `fini` : le match est joué, l'instant de la carte. */
export interface Plateau { parc: Parc; corps: CorpsMatch; ballon: BallonVue; marques: Marques; appris: (vus: number) => void; fini: (m: Match) => void }
let plateau: Plateau | null = null, fovAvant = 0, images = 0, danger = 0, plan = -1, debout: MediaQueryList | null = null, conclu = false;
const manche: Manche = { x: 0, y: 0 };

/** Les plans : la vue de jeu, puis les plans rapprochés, qu'un toucher passe. */
const PLAN = { jeu: 0, tunnel: 1, rangs: 2, buteur: 3, ralenti: 4 } as const;
/** Instants (s) : l'entrée passe du dos aux visages ; après le but, le buteur, puis le ralenti ; la carte vient après le dernier sifflet. */
const TEMPS = { rangs: 3.3, buteur: 1.1, ralenti: 3.3, carte: 2.2 } as const;
/** Pas joués d'un coup quand on passe la joie d'un but (elle dure six secondes). */
const SAUTE = 120;

// Ralenti : les derniers pas du jeu, dans un tampon pris d'avance. Huit nombres par corps, dix pour le ballon.
const FILM = { n: 190, apres: 0.55, vitesse: 0.8 } as const, PAR = N_CORPS * 8 + 10;
let film: Float32Array | null = null, rejeu: Match | null = null, ecrits = 0, lu = 0;
function filmer(m: Match): void {
  const f = film!, b = m.balle; let k = ecrits++ % FILM.n * PAR;
  for (let i = 0; i < N_CORPS; i++) { f[k++] = m.x[i]; f[k++] = m.y[i]; f[k++] = m.h[i]; f[k++] = m.v[i]; f[k++] = m.geste[i]; f[k++] = m.gesteT[i]; f[k++] = m.gesteD[i]; f[k++] = m.gesteK[i]; }
  f[k++] = b.x; f[k++] = b.y; f[k++] = b.z; f[k++] = b.vx; f[k++] = b.vy; f[k++] = b.vz; f[k++] = b.effet; f[k++] = b.porteur; f[k++] = m.actif; f[k] = m.vise;
}
/** Remet dans `rejeu` le pas `s` du film (0 : le plus ancien), et celui d'avant. Rend la part d'image entre les deux. */
function relire(s: number): number {
  const r = rejeu!, f = film!, b = r.balle, n = Math.min(ecrits, FILM.n), i1 = Math.min(n - 1, Math.floor(s) + 1), i0 = Math.max(0, i1 - 1), du = ecrits - n;
  let p = (du + i0) % FILM.n * PAR, k = (du + i1) % FILM.n * PAR;
  for (let i = 0; i < N_CORPS; i++, p += 8, k += 8) {
    r.px[i] = f[p]; r.py[i] = f[p + 1]; r.ph[i] = f[p + 2]; r.x[i] = f[k]; r.y[i] = f[k + 1]; r.h[i] = f[k + 2]; r.v[i] = f[k + 3]; r.geste[i] = f[k + 4]; r.gesteT[i] = f[k + 5]; r.gesteD[i] = f[k + 6]; r.gesteK[i] = f[k + 7];
  }
  b.px = f[p]; b.py = f[p + 1]; b.pz = f[p + 2]; b.x = f[k]; b.y = f[k + 1]; b.z = f[k + 2]; b.vx = f[k + 3]; b.vy = f[k + 4]; b.vz = f[k + 5]; b.effet = f[k + 6]; b.porteur = f[k + 7]; r.actif = f[k + 8]; r.vise = f[k + 9];
  return Math.min(1, Math.max(0, s - i0));
}

export function ouvrirVue(p: Plateau): void {
  plateau = p; images = 0; fovAvant = camera.fov; debout ??= matchMedia('(orientation:portrait) and (pointer:coarse)'); film ??= new Float32Array(FILM.n * PAR); rejeu ??= creerMatch(0); nouveauMatch();
}
/** Un match commence : l'entrée ou « rejouer ». */
export function nouveauMatch(): void { danger = ecrits = lu = 0; plan = -1; conclu = false; annulerTrait(); prendreToucher(); }
/** Rend ce qui était monté, à libérer. */
export function fermerVue(): Plateau | null {
  const p = plateau; if (!p) return null;
  plateau = null; film = null; rejeu = null; toutLEcran(false); annulerTrait(); fermerLecon(); camera.fov = fovAvant; camera.updateProjectionMatrix(); return p;
}
/** Images du match tracées depuis l'entrée. */
export const imagesMatch = (): number => images;

/** Le buteur que la caméra cherche : celui du but, ou l'avant-centre du camp qui fête un but contre son camp. */
function celuiDuBut(m: Match): number { const k = m.nButs - 1, c = m.butsCamp[k], i = m.buts[k]; return campDe(i) === c && i % 11 ? i : c * 11 + 9; }
function planDe(m: Match): number {
  const t = m.phaseT;
  if (m.phase === PHASE.entree) return t < TEMPS.rangs ? PLAN.tunnel : PLAN.rangs;
  if (m.phase === PHASE.but && t > TEMPS.buteur) return t < TEMPS.ralenti || ecrits < 60 ? PLAN.buteur : PLAN.ralenti;
  return PLAN.jeu;
}
/** Le danger, de 0 à 1 : près du but attaqué par l'équipe qui a le ballon ; plein après un but du PSG. La foule du Parc y croit plus pour lui. */
function craindre(m: Match): number {
  const b = m.balle, c = b.porteur < 0 ? -1 : campDe(b.porteur);
  if (m.phase === PHASE.but) return m.remise.camp === PSG ? 0.1 : 1;
  if (m.phase === PHASE.entree) return 0.55;
  const k = Math.max(0, Math.min(1, ((c === PSG ? b.x : c < 0 ? Math.abs(b.x) : -b.x) + 5) / (TERRAIN.demiL - 5))); return (c === PSG ? 1 : 0.75) * k * k;
}
function unPas(m: Match): void {
  const p = plateau!; pasMatch(m, manche);
  if (m.phase === PHASE.jeu || (m.phase === PHASE.but && m.phaseT < FILM.apres)) filmer(m);
  danger += (craindre(m) - danger) * (1 - Math.exp(-1.6 * PAS)); sonsDuPas(m, danger);
  for (let i = 0; i < m.nEv; i++) if (m.ev[i * EV_N] === EV.filet) p.parc.filet(m.ev[i * EV_N + 2] > 0 ? 1 : 0, m.ev[i * EV_N + 2], m.ev[i * EV_N + 3], m.balle.z);
}
export function pasDuMatch(): void {
  const m = leMatch()!, p = plateau!;
  // téléphone debout : l'écran demande de le tourner, le match attend dessous
  if (debout?.matches) { annulerTrait(); return; }
  const s = readStick(), n = Math.max(1, Math.sqrt(s.x * s.x + s.y * s.y)), gros = planDe(m) !== PLAN.jeu || m.phase === PHASE.miTemps || m.phase === PHASE.fin;
  manche.x = s.x / n; manche.y = s.y / n; toutLEcran(gros);
  if (gros) {
    if (prendreToucher()) { if (m.phase === PHASE.but) for (let k = 0; k < SAUTE * 4 && m.phase === PHASE.but; k++) pasMatch(m, manche); else passerEntree(m); }
  } else {
    const ordre = donnerTraits(m); if (ordre > ORDRE.rien) p.appris(lecon(ordre));
  }
  unPas(m);
  if (gros) fermerLecon(); else pasDeLecon(m, PAS);
  if (m.phase === PHASE.fin && !conclu && m.phaseT > TEMPS.carte) { conclu = true; p.fini(m); }
}

/** L'angle du buteur, adouci : il tourne vite, la caméra non. */
let cap = 0, loin = 4.4;
/** Recul libre derrière le buteur `i`, vers (c, s) : un coéquipier qui accourt laisserait sa nuque devant l'image, la caméra passe devant lui. */
function reculLibre(m: Match, i: number, x: number, y: number, c: number, s: number): number {
  let d = 4.4;
  for (let k = 0; k < N_CORPS; k++) {
    if (k === i) continue;
    const u = m.x[k] - x, v = m.y[k] - y, a = u * c + v * s; if (a > 1.9 && a < 5.4 && Math.abs(v * c - u * s) < 1.3) d = Math.min(d, a - 0.9);
  }
  return Math.max(2.2, d);
}
function cadrerGros(m: Match, alpha: number, dt: number, coupe: boolean): void {
  const i = plan === PLAN.tunnel ? 4 : celuiDuBut(m), x = m.px[i] + (m.x[i] - m.px[i]) * alpha, y = m.py[i] + (m.y[i] - m.py[i]) * alpha;
  if (plan === PLAN.tunnel) { viser(x - 4.6, y - 6.2, 2.1, x + 0.9, y + 2.5, 1.15, 34); return; }
  if (plan === PLAN.rangs) { const a = -13.5 + 3.4 * (m.phaseT - TEMPS.rangs); viser(a, -12.6, 1.75, a + 2.6, -5, 1.15, 34); return; }
  let d = (m.h[i] - cap) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; cap += d * (coupe ? 1 : 1 - Math.exp(-1.5 * dt));
  // de trois quarts dans son dos, du côté de la tribune : le nom et le numéro, et la foule devant lui
  const q = cap + Math.PI + (y < 0 ? 0.62 : -0.62), libre = reculLibre(m, i, x, y, Math.cos(q), Math.sin(q));
  loin = coupe ? libre : loin + (libre - loin) * (1 - Math.exp(-(libre < loin ? 9 : 1.5) * dt));
  const bx = Math.max(-56, Math.min(56, x + loin * Math.cos(q))), by = Math.max(-38, Math.min(38, y + loin * Math.sin(q)));
  viser(bx, by, 1.9, x + 0.5 * Math.cos(cap), y + 0.5 * Math.sin(cap), 1.2, 34);
}
function cadrerRalenti(b: Match['balle'], alpha: number): void {
  const s = b.x > 0 ? 1 : -1, x = b.px + (b.x - b.px) * alpha, y = b.py + (b.y - b.py) * alpha, cx = s * 41, cy = -19, d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy) + 9);
  viser(cx, cy, 4, x, y * 0.85, 1.1, Math.atan(4.6 / d) * 360 / Math.PI);
}

/** Ballon en main sans geste (la remise en touche qui attend) : ce joueur, sinon -1. Au pied, le ballon reste sous 0,6 m. */
const tientBallon = (m: Match): number => { const i = m.balle.porteur; return i >= 0 && m.geste[i] === GESTE.aucun && m.balle.z > 0.6 ? i : -1; };
/** Pose les corps ; celui qui tient le ballon garde la fin de `capte`, le temps du dessin seulement : la règle n'en sait rien. */
function poserCorps(c: Plateau['corps'], m: Match, alpha: number, dt: number, t: number): void {
  const i = tientBallon(m); if (i < 0) { c.poser(m, alpha, dt, t); return; }
  const T = m.gesteT[i], D = m.gesteD[i], K = m.gesteK[i];
  m.geste[i] = GESTE.capte; m.gesteT[i] = m.gesteD[i] = 0.5; m.gesteK[i] = 0; c.poser(m, alpha, dt, t); m.geste[i] = GESTE.aucun; m.gesteT[i] = T; m.gesteD[i] = D; m.gesteK[i] = K;
}

export function imageMatch(alpha: number, dt: number): void {
  const m = leMatch()!, p = plateau!, b = m.balle, t = nowMs / 1000, q = planDe(m), coupe = q !== plan;
  // le glissé de caméra ne sert qu'à Paris : accumulé, il la ferait tourner d'un coup à la sortie
  look.dx = look.dy = 0; balayer(); plan = q;
  let vu = m, part = alpha;
  if (plan === PLAN.jeu) suivre(m, b.px + (b.x - b.px) * alpha, b.py + (b.y - b.py) * alpha, dt, coupe || (m.phase === PHASE.engagement && m.phaseT < 2 * PAS));
  else if (plan === PLAN.ralenti) { if (coupe) lu = Math.max(0, Math.min(ecrits, FILM.n) - 1 - (6 - TEMPS.ralenti) * FILM.vitesse / PAS); part = relire(lu); lu += dt * FILM.vitesse / PAS; vu = rejeu!; cadrerRalenti(vu.balle, part); }
  else cadrerGros(m, alpha, dt, coupe);
  poserCamera(camera);
  suivreCiel(); world.update(t, camera.position.x, -camera.position.z); balayer();
  p.parc.ambiance(danger); p.parc.image(t, dt); poserCorps(p.corps, vu, part, dt, t); p.ballon.image(vu, part, camera);
  p.marques.image(m, alpha, plan === PLAN.jeu && m.phase !== PHASE.fin && m.phase !== PHASE.miTemps && m.phase !== PHASE.but);
  imageEcran(m, plan !== PLAN.jeu || m.phase === PHASE.miTemps); imageTraits(dt);
  people.commit(camera.position.x, camera.position.z, camera);
  jumeler(renderer, camera, scene); renderer.render(scene, camera); images++;
}
