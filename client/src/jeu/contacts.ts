// Contacts que les pas des voitures ne voient pas (T98, shared/contacts.ts) : voiture libre contre la circulation, voiture contre personne au sol.
import { hypot } from '@shared/maths';
import { makeCar, type CarState } from '@shared/car';
import { aloft } from '@shared/balloon';
import { heurteAuto, voituresSurCorps } from '@shared/contacts';
import { thud } from '../audio';
import { car as carCfg } from '../tuning';
import { ai, AI_N, cars, DT, meBody, PED_N, peds, shown, world } from './monde';
import { driving, mode } from './voiture';
import { K_ME, recoitAuSol } from './coups';
import { crash } from './explosions';
import { enLAir } from './looping';
import { nowMs, setShake, shake } from './etat';
import { simulated } from './reseau';

const touche = new Map<number, number>(), autos: CarState[] = [], rang: number[] = [], copies: CarState[] = [];
let corps = 0;
export function stepContacts(): void {
  // Voiture libre que ce téléphone déplace (poussée, qui glisse) : la circulation ne dévie pas, elle non plus ne la traverse pas.
  // La voiture conduite a son propre contact (pas.ts).
  for (let i = 0; i < cars.length; i++) {
    if ((mode === 'car' && i === driving) || !simulated(i) || enLAir(i)) continue;
    for (let k = 0; k < AI_N; k++) {
      const a = ai[k]; if (a.gone !== 0) continue;
      const v = heurteAuto(cars[i].s, a.st, carCfg); if (v > 0) { a.v *= 0.6; crash(i, cars.length + k, v); }
    }
  }
  // Toutes les voitures au sol : partagées, puis circulation. rang : leur numéro (cars.length + k pour la circulation).
  autos.length = rang.length = 0;
  for (let i = 0; i < cars.length; i++) {
    if (enLAir(i)) continue;
    let s = cars[i].s;
    // voiture tenue par un autre joueur : je ne la déplace pas (copie), mais elle emporte le corps à sa vraie vitesse
    if (!simulated(i)) { s = Object.assign(copies[i] ?? (copies[i] = makeCar(0, 0, 0)), s); s.vx = cars[i].rvx; s.vy = cars[i].rvy; }
    autos.push(s); rang.push(i);
  }
  for (let k = 0; k < AI_N; k++) if (ai[k].gone === 0) { autos.push(ai[k].st); rang.push(cars.length + k); }
  // Personne au sol (moi, promeneur) contre toutes ces voitures à la fois.
  for (let k = -1; k < PED_N; k++) {
    const moi = k < 0;
    if (moi ? mode !== 'foot' : !shown(k)) continue;
    const p = moi ? meBody : peds[k];
    if (p.down <= 0 && p.tilt <= 0) p.roue = false;
    if (aloft(p.fly) || p.sur > 0) continue;   // là-haut (B247), aucune roue ne l'atteint
    corps = k;
    voituresSurCorps(p, autos, world.props, DT, contact);
  }
}
function contact(j: number, v: number, arret: boolean): void {
  const i = rang[j], a = i < cars.length ? null : ai[i - cars.length];
  if (a) a.v = arret ? 0 : a.v * 0.9;
  // un sursaut et un bruit sourd au début du contact, pas à chaque pas
  const moi = corps < 0, key = moi ? K_ME : corps, debut = nowMs - (touche.get(key) ?? -1e9) > 600; touche.set(key, nowMs);
  if (!debut || v < 0.8) return;
  const s = autos[j], b = (moi ? meBody : peds[corps]).st, d = hypot(b.x - s.x, b.y - s.y) || 1, mienne = mode === 'car' && i === driving;
  recoitAuSol(key, (b.x - s.x) / d, (b.y - s.y) / d, mienne);
  thud(Math.min(1, 0.3 + v / 14)); if (mienne || moi) setShake(Math.max(shake, Math.min(0.6, 0.2 + v / 30)));
}
