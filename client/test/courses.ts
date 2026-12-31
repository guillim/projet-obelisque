// Courses honnêtes jouées avec les règles du jeu (T706), pour les traces du leaderboard : tour en voiture, étoiles, épreuves du stade et patinage.
import { F1_CAR, makeCar, MOTO_CAR, stepCar, type CarConfig } from '@shared/car';
import { COINS } from '@shared/proto';
import { ANNEAU, avancer, coureur, ecart, EPREUVES, finirTir, longer, mettreEnPiste, projeter, sortieAnneau, sortieTir, sur, surCouloir, TIR, traceDe, S_SORTIE, S_TIR, type Epreuve, type Pt, type Trace as Piste } from '@shared/stade';
import { grilleGlace, VITESSE } from '@shared/vitesse';
import { makeLap, stepLap } from '@shared/lap';
import { debut, finir, makeTrace, noter, sauter, suivreTour } from '@shared/trace/trace';

import { BARRIERES, COULOIR, courbure, demi, grille, nouvelleCourse, pose, projeter as projeterGp, stepCourse, TOURS as TOURS_GP, type Course as CourseGp } from '@shared/gp';
import { F1_DRS } from '@shared/drs';
import { STATICS } from '@shared/world';
import { desinscrire, inscrire } from '@shared/zones';

const DT = 1 / 60;
export interface Course { s: number; tr: string }
export const STADE: Epreuve[] = [...EPREUVES, VITESSE];

/** Un tour autour de l'obélisque, à `v` m/s au plus sur un cercle de rayon `R` ; `choc` : une bourrade en travers à mi-tour. */
export function tourEnVoiture(c: CarConfig = F1_CAR, v = 24, R = 40, choc = 0): Course {
  const car = makeCar(R, -4, Math.PI / 2), lap = makeLap(), trace = makeTrace(), inp = { steer: 0, throttle: 0, brake: 0, handbrake: false };
  for (let i = 0, cogne = false; i < 60 * 120; i++) {
    const a = Math.atan2(car.y, car.x) + (6 + Math.hypot(car.vx, car.vy) * 0.3) / R;
    let e = Math.atan2(R * Math.sin(a) - car.y, R * Math.cos(a) - car.x) - car.h; e = Math.atan2(Math.sin(e), Math.cos(e));
    inp.steer = Math.max(-1, Math.min(1, e * 2.5)); inp.throttle = Math.hypot(car.vx, car.vy) < v ? 1 : 0;
    const x = car.x, y = car.y;
    stepCar(car, inp, c, DT);
    if (choc && !cogne && lap.running && lap.time > 3) { cogne = true; car.vx += choc; car.vy -= choc; }
    stepLap(lap, x, y, car.x, car.y, DT);
    const tr = suivreTour(trace, lap, car.x, car.y);
    if (lap.justFinished) { if (!tr) throw new Error('trace du tour perdue'); return { s: Math.round(lap.last! * 100) / 100, tr }; }
  }
  throw new Error(`tour non fini (${car.x.toFixed(0)}, ${car.y.toFixed(0)})`);
}
export const TOURS: [string, CarConfig][] = [['monoplace', F1_CAR], ['moto', MOTO_CAR]];

/** Les étoiles, d'une ligne droite à l'autre à `v` m/s, avec la prise du jeu (jeu/pas.ts) ; `pause` : page cachée à mi-course. */
export function courseEtoiles(v = 30, reach = 2.4, pause = 0): Course {
  const trace = makeTrace(), pris = COINS.map(() => false);
  let x = COINS[0][0] - 5, y = COINS[0][1], t = 0, n = 0;
  for (let cible = 0; cible < COINS.length;) {
    const d = Math.hypot(COINS[cible][0] - x, COINS[cible][1] - y), p = Math.min(d, v * DT);
    if (d > 0) { x += (COINS[cible][0] - x) / d * p; y += (COINS[cible][1] - y) / d * p; }
    t += DT; if (pause && n === 6) { t += pause; pause = 0; }
    if (n) noter(trace, t, x, y);
    for (let i = 0; i < COINS.length; i++) {
      if (pris[i] || Math.abs(COINS[i][0] - x) > reach || Math.abs(COINS[i][1] - y) > reach) continue;
      pris[i] = true; if (!n++) { t = 0; debut(trace, x, y); } else noter(trace, t, x, y, true);
      if (n === COINS.length) return { s: Math.round(t * 100) / 100, tr: finir(trace, t, x, y)! };
    }
    if (pris[cible]) cible++;
  }
  throw new Error('étoiles non finies');
}

/** Une épreuve du stade ou de la glace, avec les sauts que le jeu fait (tapis, couloirs, retour en piste) ; `fautes` : plaques manquées par tir ;
 *  `egares` : sorties de piste par tour, chacune jusqu'à ce que le jeu y remette (jeu/stade.ts). */
export function courseStade(e: Epreuve, v = 9, fautes = 1, egares = 0): Course {
  const c = coureur(), trace = makeTrace(), t: Piste = traceDe(e), Q: Pt = { x: 0, y: 0, h: 0 };
  const recul = e.piste ? grilleGlace(0).recul : 2;
  mettreEnPiste(c, recul); sur(t, -recul, Q);
  let x = Q.x, y = Q.y, sortie: Piste | null = null, so = 0, soFin = 0, attente = 0, faits = 0, dehors = false, perdu = 0;
  debut(trace, x, y);
  const partir = (s: Piste, fin: number) => { sortie = s; so = 0; soFin = fin; surCouloir(s, 0, Q); sauter(trace); x = Q.x; y = Q.y; };
  for (let i = 0; i < 60 * 1500; i++) {
    c.t += DT;
    if (c.ph === 'tir') {
      if ((attente -= DT) <= 0) { finirTir(c, e, fautes); partir(sortieTir(e, TIR.x, (c.ph as string) === 'anneau'), TIR.x - 160 + 16); }
    } else if (sortie) {
      so = longer(sortie, x, y, so); surCouloir(sortie, so + 1.5, Q); const d = Math.hypot(Q.x - x, Q.y - y) || 1; x += (Q.x - x) / d * v * DT; y += (Q.y - y) / d * v * DT;
      if (c.ph !== 'anneau') c.s = Math.max(c.s, S_TIR + (soFin - S_TIR) * so / sortie.L);
      if (so >= sortie.L - 1.5) { c.a = c.ph === 'anneau' ? Math.max(0, projeter(ANNEAU, x, y, 0, 1, 5)) : c.a; if (c.ph !== 'anneau') c.s = projeter(t, x, y, soFin, 6, 6); sortie = null; }
    } else {
      const an = c.ph === 'anneau', p = an ? ANNEAU : t, s = an ? c.a : c.s;
      sur(p, s + 2 + v * 0.2, Q); if (dehors) { Q.x = x; Q.y = y; } const d = Math.hypot(Q.x - x, Q.y - y) || 1; x += (Q.x - x) / d * v * DT; y += (Q.y - y) / d * v * DT;
      // une sortie de piste, tout droit vers le côté, jusqu'à ce que le jeu m'y remette
      if (!an && !dehors && c.s > 60 && faits < c.tour * egares + egares * (c.s - 60) / (t.L - 70)) { dehors = true; faits++; }
      if (dehors) { sur(p, c.s, Q); const c0 = faits % 2 ? 1 : -1; x -= Math.sin(Q.h) * c0 * v * DT; y += Math.cos(Q.h) * c0 * v * DT; }
      const ev = avancer(c, e, projeter(p, x, y, s, an ? 1 : 2, an ? 5 : 8));
      if (dehors) { perdu = Math.abs(ecart.d) > (e.piste ? 5 : 9) ? perdu + DT : 0; if (perdu > 1.6 || Math.abs(ecart.d) > 26) { dehors = false; perdu = 0; sur(p, c.s, Q); sauter(trace); x = Q.x; y = Q.y; } }
      if (ev === 'tir') { sauter(trace); x = TIR.x; y = TIR.y0; attente = 6; }
      if (ev === 'sorti') { sortie = sortieAnneau(e); so = 0; soFin = S_SORTIE + 13; }
      if (ev === 'fini') return { s: Math.round(c.total * 100) / 100, tr: finir(trace, c.t, x, y)! };
    }
    noter(trace, c.t, x, y);
  }
  throw new Error(`${e.id} non finie (${c.ph} ${c.tour} ${c.s.toFixed(0)})`);
}


/** Trois tours de Grand Prix conduits à la limite : volet ouvert partout, à `bord` de la piste (-1 : le muret de droite, 0 : l'axe,
 *  1 : celui de gauche ; 'zigzag' : d'un bord à l'autre), `audace` fois l'adhérence des concurrents les plus adroits dans les virages.
 *  `pas` : après chaque pas de course, comme jeu/gp.ts. */
export function courseGp(bord: number | 'zigzag', audace: number, pas: (c: CourseGp, s: { x: number; y: number; vx: number; vy: number }, dt: number) => void,
  reglage: (tour: number, s: number) => CarConfig = () => F1_DRS): CourseGp {
  const c = nouvelleCourse(), autos = c.grille.map(r => { const g = grille(r); return makeCar(g.x, g.y, g.h); }), a = autos[0];
  const inp = { steer: 0, throttle: 0, brake: 0, handbrake: false }, lat = 15 * audace;
  STATICS.push(...BARRIERES); inscrire(COULOIR);
  try {
    for (let i = 0; i < 60 * 900 && c.pilotes[0].tour < TOURS_GP; i++) {
      const n = projeterGp(a.x, a.y, c.pilotes[0].s), v = Math.hypot(a.vx, a.vy);
      const cote = bord === 'zigzag' ? Math.sin(n.s / 40) : bord, ecart = cote * (demi(n.s + 8) - 0.9);
      const vise = pose(n.s + 5 + v * 0.3, ecart);
      let e = Math.atan2(vise.y - a.y, vise.x - a.x) - a.h; e = Math.atan2(Math.sin(e), Math.cos(e));
      const roues = Math.atan2(2 * F1_DRS.wheelbase * Math.sin(e), Math.max(3, Math.hypot(vise.x - a.x, vise.y - a.y)));
      inp.steer = Math.max(-1, Math.min(1, roues * (1 + v / F1_DRS.steerFalloff) / F1_DRS.steerMax));
      const f = reglage(c.pilotes[0].tour, n.s);
      let sure = f.maxSpeed;
      for (let d = 0; d < 150; d += 5) { const k = Math.abs(courbure(n.s + d + 6)); if (k > 1e-3) sure = Math.min(sure, Math.sqrt(lat / k + 2 * 22 * Math.max(0, d - 4))); }
      inp.throttle = v < sure ? 1 : 0; inp.brake = v > sure + 1.5 ? 1 : 0;
      if (c.ph !== 'feux') stepCar(a, inp, f, DT);
      stepCourse(c, autos, DT); pas(c, a, DT);
    }
  } finally {
    desinscrire(COULOIR.nom);
    for (const b of BARRIERES) STATICS.splice(STATICS.indexOf(b), 1);
  }
  return c;
}
/** Les tours d'une course conduite ainsi, chacun avec sa trace. */
export function toursGp(bord: number | 'zigzag' = 0, audace = 1, reglage?: (tour: number, s: number) => CarConfig): Course[] {
  const tr = makeTrace(), tours: Course[] = []; let depuis = 0, tour = 0, parti = false;
  courseGp(bord, audace, (c, a) => {
    if (c.ph === 'feux') return;
    if (!parti) { const g = grille(c.grille[0]); debut(tr, g.x, g.y); parti = true; }
    if (c.pilotes[0].tour > tour) {
      const t = c.t - depuis; tour = c.pilotes[0].tour; depuis = c.t;
      tours.push({ s: Math.round(t * 100) / 100, tr: finir(tr, t, a.x, a.y)! }); debut(tr, a.x, a.y);
    } else noter(tr, c.t - depuis, a.x, a.y);
  }, reglage);
  return tours;
}
