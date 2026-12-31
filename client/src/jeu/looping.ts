// Looping (règles : shared/looping.ts) : la voiture que je conduis entre, tourne, ressort ou s'écrase ; caméra de côté le temps du tour.
import { HAUT_AUTO } from '@shared/car';
import { FIXE } from '@shared/dommages';
import { MOTO_SLOT } from '@shared/proto';
import { approche, centre, entre, LOOP, LOOP_V, LOOP_V_SCOOTER, stepTour } from '@shared/looping';
import { thud } from '../audio';
import { enNoel } from '../decor/noel';
import { setShake, shake } from './etat';
import { obstacle } from './explosions';
import { cars } from './monde';
import { t } from './langue';

/** La voiture i est-elle dans la boucle, au-dessus de ce qui passe au sol ? (la mienne ou celle d'un autre joueur) */
export const enLAir = (i: number) => cars[i].pose.z > HAUT_AUTO;
/** Vitesse qu'il faut à la voiture i pour passer la boucle (m/s) : 50 km/h pour le scooter des neiges. */
export const vitesseBoucle = (i: number) => i === MOTO_SLOT && enNoel() ? LOOP_V_SCOOTER : LOOP_V;
/** Après stepCar : la voiture i vient-elle de passer la porte ? */
export function entreLooping(i: number): void { const c = cars[i]; if (!c.tour) { c.tour = entre(c.s, c.py, vitesseBoucle(i)); if (c.tour) c.pose.z = c.pose.p = c.pose.l = c.pose.z0 = c.pose.p0 = 0; } }
/** Un pas dans la boucle ; faux si la voiture i n'y est pas. */
export function looping(i: number, dt: number): boolean {
  const c = cars[i]; if (!c.tour) return false;
  c.pose.z0 = c.pose.z; c.pose.p0 = c.pose.p; c.px = c.s.x; c.py = c.s.y; c.ph = c.s.h;
  const tombe = c.tour.chute !== null, fin = stepTour(c.tour, c.s, c.pose, dt);
  if (!tombe && c.tour.chute) setShake(Math.max(shake, 0.35));   // les roues décollent
  if (!fin) return true;
  const v = c.tour.v; c.tour = null; c.pose.z0 = c.pose.p0 = 0; c.px = c.s.x; c.py = c.s.y; c.ph = c.s.h;
  if (fin === 3) {
    // écrasée : comptée comme un choc à très haute vitesse contre un obstacle fixe, d'où l'épave, l'explosion et le conducteur éjecté
    const cx = Math.cos(c.s.h), cy = Math.sin(c.s.h);
    obstacle(i, c.s.x + cx * 2, c.s.y + cy * 2, -cx, -cy, Math.max(30, v), FIXE);
  } else if (Math.abs(v) > 12) { thud(0.25); setShake(Math.max(shake, 0.12)); }
  return true;
}

// Caméra : elle quitte la poursuite pour regarder la boucle de côté, glisse vers la seconde le long du plat, puis revient.
// k : part de cette vue (0 à 1) ; cy : milieu regardé.
let k = 0, cy = LOOP.y;
export function camLooping(i: number, dt: number, pos: { x: number; y: number; z: number }, vise: { x: number; y: number; z: number }, x: number, y: number, z: number): number {
  const c = i >= 0 ? cars[i] : null, tour = c?.tour, dedans = !!tour;
  if (tour) { const u = tour.plat >= 0 ? tour.plat / LOOP.e : 0, a = centre(tour.dir, tour.n); cy = a + (centre(tour.dir, 1) - a) * u * u * (3 - 2 * u); }
  k = Math.max(0, Math.min(1, k + (dedans ? dt / 0.45 : -dt / 0.6))); if (k <= 0 || !c) return 0;
  const f = k * k * (3 - 2 * k), dir = Math.sin(c.s.h) > 0 ? 1 : -1;
  // derrière l'entrée, décalée vers le milieu de la place : la boucle se lit en trois quarts, la voiture toujours dans le champ
  // première boucle vers le nord : plus de côté, sinon le pavillon à statue (x 82 à 90, y −91 à −83) la cache
  const w = dir > 0 ? Math.max(0, Math.min(1, (LOOP.y + LOOP.e / 2 - cy) / LOOP.e)) : 0, px = LOOP.x - 13 - 4 * w, py = cy - dir * (17 - 9 * w);
  pos.x += (px - pos.x) * f; pos.y += (6.2 - pos.y) * f; pos.z += (-py - pos.z) * f;
  vise.x += (LOOP.x * 0.4 + x * 0.6 - vise.x) * f; vise.y += (3.2 + z * 0.55 - vise.y) * f; vise.z += (-(cy * 0.4 + y * 0.6) - vise.z) * f;
  return f;
}
export const razCamLooping = () => { k = 0; };

// À l'approche : la vitesse à tenir, en vert dès qu'elle est atteinte. Pour tous les véhicules (Paul, 25 déc. : « l'interfacer »).
let plaque: HTMLElement | null = null, texte = '';
export function hudLooping(i: number): void {
  const d = i >= 0 && !cars[i].tour ? approche(cars[i].s) : -1; if (d < 0 && !plaque) return;
  if (!plaque) {
    const st = document.createElement('style'); st.textContent = '#boucle{position:fixed;left:50%;top:calc(58px + env(safe-area-inset-top));transform:translateX(-50%);display:none;padding:7px 16px;border-radius:99px;background:rgba(196,40,32,.92);color:#fff;font-weight:800;font-size:15px;white-space:nowrap;pointer-events:none;z-index:3}#boucle.on{display:block}#boucle.ok{background:rgba(26,142,72,.94)}';
    document.head.append(st); plaque = document.createElement('div'); plaque.id = 'boucle'; document.body.append(plaque);
  }
  plaque.classList.toggle('on', d >= 0); if (d < 0) return;
  const but = Math.ceil(vitesseBoucle(i) * 3.6), ok = cars[i].s.vf >= vitesseBoucle(i), mot = ok ? t('loopingPasse') : t('loopingAccelere', { but });
  plaque.classList.toggle('ok', ok); if (mot !== texte) plaque.textContent = texte = mot;
}
