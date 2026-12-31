// Banc des policiers de la Butte (T1247) : le vrai sol et les vrais solides du paquet `butte`, et deux robots qui montent jusqu'au portillon.
import { poserNeigeButte } from '@shared/neige-butte';
import * as W from '@shared/world';
import * as P from '@shared/comportements/police';
import { BUTTE_POLICE, enMonde, PIED_BUTTE, PORTILLON } from '@shared/comportements/police-butte';
import { makeWalker, stepWalker } from '@shared/walker';
// @ts-expect-error module d'essai sans déclaration de types
import { charger } from './lieu/monde.mjs';

export const DT = 1 / 60, CHAUSSER_S = 1.2;
export async function ouvrirButte(): Promise<() => void> {
  const { paquet } = await charger('butte');
  W.ouvrirZone({ nom: 'butte', aire: paquet.sim.aire, solides: paquet.sim.solides, trottoirs: [], relief: paquet.sim.relief }, -2);
  // les policiers ne viennent qu'avec la neige : la piste est solide
  poserNeigeButte(true);
  return () => { poserNeigeButte(false); W.fermerZone('butte', -2); };
}
/** Les montées, en cotes du plan (u, v), sous la neige : la piste (u de 3,4 à 16,6) est fermée aux marcheurs. `centre` la longe par
 *  l'ouest, au plus près du milieu de la butte. */
export const CHEMINS: Record<string, number[][]> = {
  centre: [[11, -31], [-10, -31], [-18, -31], [-18, 5], [-0.5, 5], [-0.5, 18], [-0.5, 20], [-0.5, 50], [-0.5, 80], [-22, 80], [-27.5, 80.5], [-27.5, 106], [-0.5, 106], [-0.5, 110], [2, 124], [3, 128], [3, 146]],
  foyatier: [[-18, -44], [-45, -44], [-46, -20], [-55.5, -14], [-55.5, 56], [-55.5, 109], [-55.5, 137], [-50, 149], [-30, 150], [-4, 149], [3, 146]],
};
export interface Robot { chemin: keyof typeof CHEMINS; vitesse: number; cache: boolean; esquive: boolean }
export interface Partie { gagne: boolean; pris: boolean }

/** Une partie : les policiers à leur ronde (tirés de la graine), le robot au pied de la butte. */
export function jouer(graine: number, robot: Robot, voir?: (p: P.Police) => void): Partie {
  const tirage = { r: graine >>> 0 }, hasard = { r: (graine * 7919 + 13) >>> 0 };
  const corps = BUTTE_POLICE.rondes.map(() => makeWalker(0, 0, 0));
  const p = P.creerPolice(BUTTE_POLICE, corps, tirage);
  const moi = makeWalker(PIED_BUTTE.x + (P.tirer(hasard) - 0.5) * 3, PIED_BUTTE.y + (P.tirer(hasard) - 0.5) * 2, PIED_BUTTE.h);
  const esq = P.creerEsquive();
  const e: P.EntreePolice = { cible: moi, present: true, libre: true, intouchable: false, elance: false, appui: false, tirage, cars: [], props: [] };
  const route = CHEMINS[robot.chemin].map(([u, v]) => enMonde(u, v));
  let k = 0, t = 0, pieds = 0, reflexe = -1, attente = 0, coince = 0;
  for (; t < 90; t += DT) {
    const b = route[Math.min(k, route.length - 1)], d = Math.hypot(b.x - moi.x, b.y - moi.y);
    if (d < 0.8 && k < route.length - 1) { k++; coince = 0; continue; }
    const enChasse = p.agents.slice(0, p.effectif).some(a => a.etat === 'poursuite' || a.etat === 'ramasse' || a.etat === 'plonge');
    // se cacher : tant qu'on ne me poursuit pas, attendre qu'aucun policier ne regarde les prochains mètres
    let avance = true;
    if (robot.cache && !enChasse && attente < 6 && d > 0.8) {
      const nx = moi.x + (b.x - moi.x) / d * Math.min(d, 4), ny = moi.y + (b.y - moi.y) / d * Math.min(d, 4);
      for (let i = 0; i < p.effectif; i++) { const a = p.agents[i]; if (P.voit(a, { x: nx, y: ny, h: 0, vx: 0, vy: 0 }) && !P.voit(a, moi)) { avance = false; break; } }
      if (!avance) attente += DT;
    }
    if (avance) attente = Math.max(0, attente - DT * 2);
    const bouge = P.pasEsquive(esq, moi, [], DT);
    if (!bouge) {
      const s = avance && d > 0.3 ? 1 : 0, x0 = moi.x, y0 = moi.y;
      stepWalker(moi, s * (b.x - moi.x) / (d || 1), s * (b.y - moi.y) / (d || 1), { speed: robot.vitesse, accel: 34 }, [], DT);
      coince = s && Math.hypot(moi.x - x0, moi.y - y0) < 0.02 ? coince + DT : 0;
      // arrêté contre un mur après un pas de côté : revenir au point d'avant
      if (coince > 0.5 && k > 0) { k--; coince = 0; }
    }
    if (reflexe >= 0) {
      reflexe -= DT;
      if (reflexe < 0 && p.plaqueur >= 0) { const c = p.agents[p.plaqueur].corps; P.esquiver(esq, moi, -(c.y - moi.y), c.x - moi.x, c); }
    }
    const au = Math.hypot(PORTILLON.x - moi.x, PORTILLON.y - moi.y) < PORTILLON.r;
    pieds = au && k >= route.length - 1 ? pieds + DT : 0;
    e.intouchable = P.intouchable(esq); e.elance = pieds >= CHAUSSER_S;
    P.pasPolice(p, e, DT);
    voir?.(p);
    for (let i = 0; i < p.n; i++) {
      const ev = p.ev[i];
      if (ev.type === 'saisie') return { gagne: false, pris: true };
      // le réflexe d'un joueur : entre 0,2 et 0,32 s après le signal
      if (ev.type === 'ramasse' && robot.esquive) reflexe = 0.2 + P.tirer(hasard) * 0.12;
    }
    if (e.elance) return { gagne: true, pris: false };
  }
  return { gagne: false, pris: false };
}
