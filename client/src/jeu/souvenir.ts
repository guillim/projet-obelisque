// T481 : en solo, la partie reprend là où la précédente s'est arrêtée. Seul le lieu est retenu (localStorage, rien n'est envoyé).
// Ni les pages « #test » ni le banc ne lisent ni n'écrivent ; en ligne non plus. Règles : jeu/lieu-memoire.ts.
import { enGp } from './gp-etat';
import { Carnet, decoderLieu, placeLibre, zoneAbsente, type Lieu } from './lieu-memoire';
import { GEL } from '../zones/cycle';
import { allCarStates, cars, el, sx0, sy0, sh0, TEST, walker, wPrev } from './monde';
import { driving, mode } from './voiture';
import { hypot } from '@shared/maths';
import { abri, setCamH, setFootYaw } from './etat';
import { noteCoupe } from './caracteres';
import { chargerZonesDe } from './zones';
import { CLE_LIEU as CLE, type ZoneAttendue } from './attente-lieu';
import { t } from './langue';

const coupe = TEST || (typeof location !== 'undefined' && /[?&]bench\b/.test(location.search));
let carnet: Carnet | null = null;
function lire(): Lieu | null { if (coupe) return null; try { return decoderLieu(localStorage.getItem(CLE)); } catch { return null; } }
function ecrire(t: string | null): void { if (t) try { localStorage.setItem(CLE, t); } catch { /* stockage bloqué */ } }

/** Derrière l'écran de chargement : ouvre la zone du lieu retenu, puis le dit sur le bouton JOUER. */
export async function preparerLieu(paquets: () => boolean, finesseMin: () => boolean, image: (l: readonly ZoneAttendue[], debit: number) => Promise<void>): Promise<void> {
  const l = lire(); if (!l) return;
  await chargerZonesDe(l.x, l.y, paquets, finesseMin, image);
  const p = placeLibre(l, allCarStates), note = el('go').querySelector('small');
  if (p && note && hypot(p.x - sx0, p.y - sy0) > 10) note.textContent = t('souvenir');
}
/** Départ en solo : pose le joueur à pied au lieu retenu (ou le laisse au départ habituel) et commence à le noter. */
export function reprendreLieu(): void {
  if (coupe) return;
  const l = lire(), p = l && placeLibre(l, allCarStates);
  if (p) {
    noteCoupe();
    Object.assign(walker, { x: p.x, y: p.y, h: p.h, vx: 0, vy: 0 }); Object.assign(wPrev, { x: p.x, y: p.y, h: p.h });
    setFootYaw(p.h); setCamH(p.h);
  }
  carnet = new Carnet(l && !p && zoneAbsente(l) ? { x: sx0, y: sy0, h: sh0 } : null);
}
/** Une image de jeu (rien n'est alloué ; le stockage n'est touché que toutes les quelques secondes). */
export function noterLieu(dt: number): void {
  if (!carnet) return;
  const s = mode === 'car' ? cars[driving].s : walker;
  // T1464 : dans une cabine (`abri`) non plus, un corps y est dans un solide : la partie reprendrait au départ
  ecrire(carnet.noter(dt, s.x, s.y, s.h, GEL.ailleurs || enGp() || abri));
}
// iOS ferme les pages sans prévenir : on écrit aussi dès que la page s'en va ou passe en arrière-plan
const partir = (): void => { if (carnet) ecrire(carnet.vider()); };
if (typeof addEventListener === 'function') {
  addEventListener('pagehide', partir);
  document.addEventListener?.('visibilitychange', () => { if (document.hidden) partir(); });
}
