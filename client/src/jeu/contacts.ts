// Contacts que les pas des voitures ne voient pas (T98, shared/contacts.ts) : voiture libre contre la circulation, voiture contre personne au sol.
import { makeCar } from '@shared/car';
import { aloft } from '@shared/balloon';
import { heurteAuto, voitureSurCorps } from '@shared/contacts';
import { thud } from '../audio';
import { car as carCfg, carOf } from '../tuning';
import { ai, AI_N, cars, DT, meBody, PED_N, peds, shown, world } from './monde';
import { driving, mode } from './voiture';
import { K_ME, recoitAuSol } from './coups';
import { crash } from './explosions';
import { enLAir } from './looping';
import { nowMs, setShake, shake } from './etat';
import { simulated } from './reseau';

const tmp = makeCar(0, 0, 0), touche = new Map<number, number>();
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
  // Personne au sol (moi, promeneur) contre toute voiture : partagée, ou de la circulation.
  for (let k = -1; k < PED_N; k++) {
    const moi = k < 0;
    if (moi ? mode !== 'foot' : !shown(k)) continue;
    const p = moi ? meBody : peds[k]; if (p.down <= 0 || aloft(p.fly)) continue;
    for (let i = 0; i < cars.length + AI_N; i++) {
      const a = i < cars.length ? null : ai[i - cars.length];
      if (a ? a.gone !== 0 : enLAir(i)) continue;
      let s = a ? a.st : cars[i].s;
      // voiture tenue par un autre joueur : je ne la déplace pas, mais elle emporte le corps à sa vraie vitesse
      if (!a && !simulated(i)) s = Object.assign(tmp, s, { vx: cars[i].rvx, vy: cars[i].rvy });
      const v = voitureSurCorps(s, p, a ? carCfg : carOf(i), world.props, DT); if (v < 0) continue;
      if (a) a.v *= 0.9;
      // un sursaut et un bruit sourd au début du contact, pas à chaque pas
      const key = moi ? K_ME : k, debut = nowMs - (touche.get(key) ?? -1e9) > 600; touche.set(key, nowMs);
      if (!debut || v < 0.8) continue;
      const d = Math.hypot(p.st.x - s.x, p.st.y - s.y) || 1, mienne = mode === 'car' && i === driving;
      recoitAuSol(key, (p.st.x - s.x) / d, (p.st.y - s.y) / d, mienne);
      thud(Math.min(1, 0.3 + v / 14)); if (mienne || moi) setShake(Math.max(shake, Math.min(0.6, 0.2 + v / 30)));
    }
  }
}
