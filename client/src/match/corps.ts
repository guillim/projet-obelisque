// T1398 : les 22 joueurs et l'arbitre, sur les corps du paquet, aux places de spectateurs proches du concert (rendues à la sortie).
import * as THREE from 'three';
import { N_CORPS, N_J, SITE, type Match } from '@shared/match-types';
import { concertView, people, scene } from '../jeu/monde';
import { GENRE_FOULE } from '../personnages/rendu';
import type { Habit } from '../personnages/caracteres/allure';
import type { Pose } from '../personnages/couche';
import { codeFoot } from '../personnages/motifs';
import { ballonVu } from '../personnages/football';
import { ALLURES, tenueDe, type Allure } from './allures';
import { coudre, type Cousu } from './cousu';
import { monterOmbres, retirerOmbres } from './ombres';
import type { CorpsMatch, MonterCorps } from './types';

/** Corps d'homme du paquet : rang, profil de secours, taille du modèle (m), gain qui ramène sa peau à celle du plus clair. */
export const MODELES = { court: { rang: 0, profil: 0, stature: 1.8, peau: 1 }, long: { rang: 6, profil: 8, stature: 1.82, peau: 1.45 }, crepu: { rang: 3, profil: 0, stature: 1.81, peau: 3.2 } } as const;
const lin = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const rvb = (h: number): [number, number, number] => [lin(h >> 16 & 255), lin(h >> 8 & 255), lin(h & 255)];
/** Nombres de tenue (foule.ts) du joueur `i` : maillot, short, cheveux, gain de la peau, taille, carrure, maintien. */
export function nombres(i: number, a: Allure): Float32Array {
  const m = MODELES[a.corps], t = tenueDe(i), k = a.taille / m.stature;
  return Float32Array.from([...rvb(t.haut), ...rvb(t.bas), ...rvb(a.cheveux), a.peau * m.peau, k, k * a.carrure, 3]);
}
export const habitDe = (i: number, a: Allure): Habit => {
  const m = MODELES[a.corps], t = tenueDe(i);
  return { corps: m.rang, profil: m.profil, coiffure: 0, haut: rvb(t.haut), bas: rvb(t.bas), motif: codeFoot(i === N_CORPS - 1 || i < N_J / 2 ? 0 : 1, t.uni, a.chaussures, a.barbe, a.coupe, a.visage, a.clairs, a.pousse, a.nuance) };
};

/** Champs de football de `Pose` (personnages/football.ts), ici toujours remplis ; `footV` à 1 : le buste penche dans les virages. */
type PoseMatch = Pose & Required<Pick<Pose, 'foot' | 'footT' | 'footD' | 'footK' | 'footV' | 'footB'>>;
const TOUR = Math.PI * 2, REBUT = new THREE.Vector3();

export const monterCorps: MonterCorps = (place0): CorpsMatch | null => {
  if (Object.values(MODELES).some(m => !people.modelePret(m.rang))) return null;
  concertView.near.fill(-1);
  const poses: PoseMatch[] = [];
  for (let i = 0; i < N_CORPS; i++) {
    const s = place0 + i, a = ALLURES[i], m = MODELES[a.corps];
    people.ailleurs(s, false); people.hide(s); people.look(s, m.profil, tenueDe(i).haut, GENRE_FOULE, { rang: m.rang, t: nombres(i, a), o: 0 }); people.habiller(s, habitDe(i, a)); people.entree(s, i * 0.381966 % 1);
    poses.push({ x: 0, y: 0, h: 0, phase: 0, speed: 0, loin: true, floor: 0, foot: 0, footT: 0, footD: 0, footK: 0, footV: 1, footB: new Float32Array(6) });
  }
  let dos: Cousu | null = null;
  monterOmbres(scene, people, place0);
  return {
    poser(m: Match, alpha, _dt, tS) {
      for (let i = 0; i < N_CORPS; i++) {
        const p = poses[i]; let d = (m.h[i] - m.ph[i]) % TOUR; if (d > Math.PI) d -= TOUR; else if (d < -Math.PI) d += TOUR;
        p.x = SITE.x + m.px[i] + (m.x[i] - m.px[i]) * alpha; p.y = SITE.y + m.py[i] + (m.y[i] - m.py[i]) * alpha; p.h = m.ph[i] + d * alpha;
        p.speed = m.v[i]; p.foot = m.geste[i]; p.footT = m.gesteT[i]; p.footD = m.gesteD[i]; p.footK = m.gesteK[i]; if (i < N_J) ballonVu(p.footB, m, i, alpha);
        people.pose(place0 + i, p, tS);
      }
      // les corps prennent leur tenue au `commit` qui suit la première pose : les dos se cousent à l'image d'après
      if (!dos) { if (people.habille(place0) < 0 || people.habille(place0 + N_J - 1) < 0) return; dos = coudre(people, place0, ALLURES.slice(0, N_J)); scene.add(dos.maille); }
      dos.poser();
    },
    tete(i: number, vers: THREE.Vector3): boolean { return people.hand(place0 + i, REBUT, vers); },
    rendre() {
      dos?.liberer(); dos = null; retirerOmbres();
      for (let i = 0; i < N_CORPS; i++) { people.hide(place0 + i); people.habiller(place0 + i, null); }
      concertView.near.fill(-1);
    },
  };
};
