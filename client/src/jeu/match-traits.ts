// T1399 : les traits de la moitié droite. Le doigt dessine où il veut : au lever, son trait est ramené au ballon, sur la pelouse, et donné au
// match entre deux pas (`jouerTrait`). La trace naît dans l'événement même du doigt. T1490 : tant que le doigt trace, le jeu lit le trait à chaque
// image sans rien jouer (`lireVisee`) ; la trace prend la couleur comprise et match-marques.ts montre la cible.
import { jouerTrait, viserTrait } from '@shared/match';
import { LU, hauteurTir } from '@shared/match-trait';
import { ORDRE, TERRAIN, TRAIT_MAX, type Match, type Trait } from '@shared/match-types';
import { hypot } from '@shared/maths';
import { ramenerTrait } from './match-camera';
import type { Visee } from './match-marques';
import { camera } from './monde';

/** Sous cette longueur (px CSS), c'est un toucher, pas un trait ; écart minimal entre deux points gardés ; temps de la trace après le lever (s). */
const TOUCHER = 14, ECART = 3, RESTE = 0.25;
/** Vitesse du doigt, en hauteurs d'écran par seconde : force 0, puis force 1. */
const LENT = 0.8, VIF = 5;
/** Ce qui a été compris : passe et remise, tir, tacle, dégagement ; gris : rien. */
const COULEURS: readonly string[] = ['#9aa0a8', '#58d7ff', '#ffc233', '#ff5f4a', '#ffffff', '#58d7ff'];
const BORD = 'rgba(8,14,26,.45)';

const pts = new Float32Array(2 * TRAIT_MAX), trait: Trait = { p: new Float32Array(2 * TRAIT_MAX), n: 0, duree: 0, force: 0, ecran: { p: new Float32Array(2 * TRAIT_MAX), h: new Float64Array(9) } };
export const visee: Visee = { ordre: 0, vers: -1, x: 0, y: 0, z: 0 };
let teinte = '#ffffff';
let n = 0, doigt = -1, t0 = 0, t1 = 0, long = 0, fini = false, touche = false, reste = 0, plein = false, x1 = 0, y1 = 0;
let zone: HTMLElement | null = null, toile: HTMLCanvasElement | null = null, g: CanvasRenderingContext2D | null = null, k = 1;

function ajouter(x: number, y: number): void {
  // plein : un point sur deux s'en va, la forme reste
  if (n === TRAIT_MAX) { for (let i = 1; i < TRAIT_MAX / 2; i++) { pts[2 * i] = pts[4 * i]; pts[2 * i + 1] = pts[4 * i + 1]; } n = TRAIT_MAX / 2; }
  pts[2 * n] = x; pts[2 * n + 1] = y; n++;
}
function effacer(): void { if (g && toile) { g.clearRect(0, 0, toile.width, toile.height); toile.style.display = 'none'; } reste = 0; }
function ouvrirToile(): void {
  if (!toile || !g) return;
  const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1);
  if (toile.width !== Math.round(w * d) || toile.height !== Math.round(h * d) || k !== d) { k = d; toile.width = Math.round(w * d); toile.height = Math.round(h * d); } else g.clearRect(0, 0, toile.width, toile.height);
  toile.style.display = 'block'; reste = 0;
}
function tracer(a: number, b: number, c: number, d: number): void {
  if (!g) return;
  g.lineCap = 'round';
  g.strokeStyle = BORD; g.lineWidth = 10 * k; g.beginPath(); g.moveTo(a * k, b * k); g.lineTo(c * k, d * k); g.stroke();
  g.strokeStyle = teinte; g.lineWidth = 5.5 * k; g.beginPath(); g.moveTo(a * k, b * k); g.lineTo(c * k, d * k); g.stroke();
}
function colorer(ordre: number, bord = 12, trait = 7.5): void {
  teinte = COULEURS[ordre];
  if (!g || !toile || n < 2) return;
  g.clearRect(0, 0, toile.width, toile.height); g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0] * k, pts[1] * k);
  for (let i = 1; i < n; i++) g.lineTo(pts[2 * i] * k, pts[2 * i + 1] * k);
  g.strokeStyle = BORD; g.lineWidth = bord * k; g.stroke(); g.strokeStyle = teinte; g.lineWidth = trait * k; g.stroke();
}
/** Doigt retiré par le téléphone, écran tourné, plan rapproché : le trait en cours ne compte pas. */
export function annulerTrait(): void { zone?.classList.remove('trace'); visee.ordre = 0; doigt = -1; n = 0; fini = touche = false; effacer(); }
/** Pendant un plan rapproché, tout l'écran se touche, et un trait n'est qu'un toucher. */
export function toutLEcran(on: boolean): void { if (plein === on) return; plein = on; annulerTrait(); zone?.classList.toggle('plein', on); }
/** Vrai une fois par toucher. */
export function prendreToucher(): boolean { const t = touche; touche = false; return t; }

/** Branche la zone des traits et sa toile, nées avec l'écran du match (match-hud.ts). */
export function brancherTraits(z: HTMLElement, c: HTMLCanvasElement): void {
  // appel reçu, page quittée : le lever du doigt n'arrive jamais, les traits remarchent au retour
  addEventListener('blur', annulerTrait); document.addEventListener('visibilitychange', annulerTrait);
  zone = z; toile = c; g = c.getContext('2d');
  z.addEventListener('pointerdown', e => {
    e.preventDefault(); if (doigt !== -1) return;
    doigt = e.pointerId; z.setPointerCapture(doigt); n = 0; long = 0; fini = touche = false; t0 = t1 = e.timeStamp; teinte = '#ffffff'; x1 = e.clientX; y1 = e.clientY; ajouter(x1, y1);
    if (!plein) ouvrirToile();
    z.classList.add('trace');
  });
  z.addEventListener('pointermove', e => {
    if (e.pointerId !== doigt) return;
    const d = hypot(e.clientX - x1, e.clientY - y1); if (d < ECART) return;
    if (!plein) tracer(x1, y1, e.clientX, e.clientY);
    long += d; t1 = e.timeStamp; x1 = e.clientX; y1 = e.clientY; ajouter(x1, y1);
  });
  z.addEventListener('pointerup', e => {
    if (e.pointerId !== doigt) return;
    doigt = -1; z.classList.remove('trace'); const d = hypot(e.clientX - x1, e.clientY - y1); if (d > 0) { ajouter(e.clientX, e.clientY); long += d; }
    if (plein || long < TOUCHER) { touche = true; n = 0; effacer(); return; }
    trait.duree = Math.max(0.016, (e.timeStamp - t0) / 1000); fini = true;
  });
  // `lostpointercapture` suit aussi un lever normal, où le doigt est déjà rendu
  const perdu = (e: PointerEvent) => { if (e.pointerId === doigt) annulerTrait(); };
  z.addEventListener('pointercancel', perdu); z.addEventListener('lostpointercapture', perdu);
}

/** Ramène le trait au ballon (match-camera.ts) ; la force vient de la vitesse du doigt. */
function ramener(m: Match, duree: number): void {
  const b = m.balle, h = innerHeight; ramenerTrait(camera, b.x, b.y, pts, n, innerWidth, h, trait);
  trait.force = Math.max(0, Math.min(1, (long / h / duree - LENT) / (VIF - LENT)));
}
/** À chaque image, doigt posé : ce que le trait vaudrait s'il était lâché maintenant, sans effet sur le match. */
export function lireVisee(m: Match): void {
  visee.ordre = ORDRE.rien;
  if (doigt === -1 || plein || long < TOUCHER) return;
  ramener(m, Math.max(0.016, (t1 - t0) / 1000));
  const ordre = viserTrait(m, trait); if (COULEURS[ordre] !== teinte) colorer(ordre, 10, 5.5);
  if (ordre === ORDRE.rien) return;
  // une remise se lit comme le coup qu'elle jouera
  visee.ordre = ordre === ORDRE.tacle ? ordre : LU.ordre; visee.vers = LU.vers; visee.x = LU.x; visee.y = LU.y;
  visee.z = visee.ordre === ORDRE.tir ? hauteurTir(hypot(TERRAIN.demiL - m.balle.x, m.balle.y - LU.y), LU.force) : 0;
}
/** Entre deux pas : donne au match le trait qui vient de finir. Rend ce qui en a été compris, ou -1 sans trait. */
export function donnerTraits(m: Match): number {
  if (!fini) return -1;
  fini = false; ramener(m, trait.duree); visee.ordre = ORDRE.rien; const ordre = jouerTrait(m, trait); colorer(ordre); reste = RESTE; n = 0; return ordre;
}
/** À chaque image : la trace s'en va `RESTE` s après le lever. */
export function imageTraits(dt: number): void { if (reste > 0 && doigt === -1 && (reste -= dt) <= 0) effacer(); }
