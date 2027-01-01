// T1399 : apprendre sans bouton. Au premier match, un doigt fantôme trace la passe, puis le tir, puis le tacle, chacun au moment où il sert ; la leçon
// s'en va dès que le joueur l'a réussie, et ne revient plus (téléphone : `obelisque.match`). L'animation ne bouge que `transform` et `opacity`.
import { ORDRE, PHASE, PSG, TERRAIN, campDe, type Match } from '@shared/match-types';
import { hypot } from '@shared/maths';
import { t, type Cle } from './langue';
import { P, versEcran } from './match-camera';
import { camera } from './monde';

/** Dans l'ordre où elles s'apprennent ; bit de `vus`. */
const LECONS: readonly { cle: Cle; ordre: number }[] = [{ cle: 'matchLeconPasse', ordre: ORDRE.passe }, { cle: 'matchLeconTir', ordre: ORDRE.tir }, { cle: 'matchLeconTacle', ordre: ORDRE.tacle }];
/** Secondes où le moment doit durer avant que la leçon paraisse, puis où elle reste après lui ; portée du tir et du tacle (m), avec leur marge de sortie. */
const AVANT = 0.35, APRES = 0.8, TIR_M = 26, TACLE_M = 7, MARGE = 3;
let el: HTMLElement | null = null, mot: HTMLElement | null = null, doigt: HTMLElement | null = null, vus = 0, montree = -1, prete = 0, perdue = 0, angle = 999;

export function brancherLecon(ecran: HTMLElement): void {
  el = document.createElement('div'); el.id = 'match-lecon'; doigt = document.createElement('i'); mot = document.createElement('b'); el.append(doigt, mot); ecran.append(el);
}
export function ouvrirLecon(appris: number): void { vus = appris; fermerLecon(); }
export function fermerLecon(): void { montree = -1; prete = perdue = 0; angle = 999; el?.classList.remove('on'); }

/** Le coéquipier que la passe montre : le plus proche devant, sinon le plus proche. */
function ami(m: Match): number {
  let mieux = -1, d0 = 1e9;
  for (let j = 1; j < 11; j++) { if (j === m.actif) continue; const dx = m.x[j] - m.balle.x, d = hypot(dx, m.y[j] - m.balle.y) + (dx < 0 ? 12 : 0); if (d > 5 && d < d0) { d0 = d; mieux = j; } }
  return mieux;
}
/** Le moment de la leçon `k` : est-ce maintenant ? `marge` (m) en plus une fois qu'elle est montrée. */
function moment(m: Match, k: number, marge: number): boolean {
  const b = m.balle, i = m.actif;
  if (k === 0) return b.porteur === i && (m.phase === PHASE.jeu || m.phase === PHASE.engagement || m.phase === PHASE.touche);
  if (m.phase !== PHASE.jeu) return false;
  if (k === 1) return b.porteur === i && hypot(TERRAIN.demiL - b.x, b.y) < TIR_M + marge;
  return b.porteur > 10 && campDe(b.porteur) !== PSG && hypot(m.x[i] - b.x, m.y[i] - b.y) < TACLE_M + marge;
}
function montrer(m: Match, k: number): void {
  if (montree !== k) { montree = k; if (mot) mot.textContent = t(LECONS[k].cle); el?.classList.add('on'); }
  const b = m.balle, j = k === 0 ? ami(m) : -1, x = k === 0 ? m.x[Math.max(0, j)] : k === 1 ? TERRAIN.demiL : b.x, y = k === 0 ? m.y[Math.max(0, j)] : k === 1 ? 0 : b.y;
  // le tacle part du joueur dirigé, les deux autres du ballon
  if (k === 2) versEcran(camera, m.x[m.actif], m.y[m.actif], 0); else versEcran(camera, b.x, b.y, 0);
  const x0 = P.x, y0 = P.y; versEcran(camera, x, y, 0);
  const a = Math.round(Math.atan2(-(P.y - y0) * innerHeight, (P.x - x0) * innerWidth) * 180 / Math.PI / 5) * 5;
  if (a !== angle && doigt) { angle = a; doigt.style.transform = `rotate(${a}deg)`; }
}
/** Après chaque pas, hors plan rapproché. */
export function pasDeLecon(m: Match, dt: number): void {
  if (vus === 7) return;
  // but, mi-temps, fin : la leçon laisse la place au mot du match
  if (m.phase >= PHASE.but) { if (montree >= 0) fermerLecon(); return; }
  let k = 0; while (vus >> k & 1) k++;
  // le tacle n'attend pas les deux autres : Arsenal peut avoir le ballon d'abord ; le tir si l'on est devant la cage
  if (k < 2 && !(vus & 4) && moment(m, 2, montree === 2 ? MARGE : 0)) k = 2; else if (k === 0 && !(vus & 2) && moment(m, 1, montree === 1 ? MARGE : 0)) k = 1;
  if (moment(m, k, montree === k ? MARGE : 0)) { perdue = 0; prete += dt; if (prete >= AVANT) montrer(m, k); }
  else { prete = 0; if (montree >= 0 && (perdue += dt) > APRES) fermerLecon(); }
}
/** Un trait compris : sa leçon est sue. Rend ce qui est su, à garder. */
export function lecon(ordre: number): number {
  const k = ordre === ORDRE.remise ? 0 : LECONS.findIndex(l => l.ordre === ordre);
  if (k >= 0 && !(vus >> k & 1)) { vus |= 1 << k; fermerLecon(); }
  return vus;
}
