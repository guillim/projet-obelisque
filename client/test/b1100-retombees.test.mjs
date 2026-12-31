// B1100 : retombé d'un envol, aucun corps (voiture, engin) n'est porté en un pas plus loin que sa vitesse ne l'explique, à une poussée ordinaire près ;
// personne ne rebondit sans fin, ne finit dans l'eau ni dans un solide, et l'on repart de là où l'on s'arrête, en avant ou en arrière, en
// quelques secondes (B1125 : une voiture restait prise sur le verre, contre la margelle, ou dans un coin entre deux bassins).
import { beforeAll, expect, it } from 'vitest';
import { ouvrirZone, staticGap, STATICS } from '@shared/world';
import { appui, DEMI_AUTO, estPente, hauteurPente, PENTES, relief } from '@shared/pentes';
import { DEFAULT_CAR, F1_CAR, makeCar, MOTO_CAR, planer, reliefAuto, stepCar } from '@shared/car';
import { ecartBassin, makeWalker } from '@shared/walker';
import { GENRES } from '@shared/montures';
import { descendre, M_DESCEND, M_ROULE, makeMonture, pasTrott } from '@shared/trottinette';
import { ZONES } from '@shared/zones';
import { charger } from './lieu/index.mjs';

const DT = 1 / 60, autour = { cars: [], props: [], gens: [], n: 0 };
// m par pas : la plus longue poussée d'un contact au sol (RENTRE de car.ts) ; avant B1100 il s'y ajoutait jusqu'à 3,5 m
const TOLERE = 0.25;
beforeAll(async () => {
  const { paquet } = await charger('louvre');
  // seuls comptent les solides autour des pyramides : sans les autres, le balayage va dix fois plus vite
  STATICS.splice(0);
  ouvrirZone({ ...paquet.sim, solides: paquet.sim.solides.filter(s => Math.hypot(s.x - 1200, s.y - 23) < 130) }, ZONES.find(z => z.nom === 'louvre').porte);
});

/** `pas()` jusqu'à 1 s au sol après le dernier envol : le plus long saut inexpliqué (m), les retombées, les rebonds de suite (un seul doit suffire), et comment cela finit. */
function suivre(st, r, vitesse, pas) {
  let vole = false, saut = 0, ou = '', poses = 0, suite = 0, sol = 0, i = 0;
  for (; i < 900 && sol < (vole ? 60 : 160); i++) {
    const x0 = st.x, y0 = st.y, air = r.air, v0 = vitesse(); pas();
    const e = Math.hypot(st.x - x0, st.y - y0) - Math.max(v0, vitesse()) * DT;
    if (r.air) { vole = true; sol = 0; } else sol++;
    // un départ peut être dans un solide : on ne juge qu'à partir de l'envol
    if (vole && e > saut) { saut = e; ou = `pas ${i}`; }
    if (air && !r.air) poses++;
    suite = Math.max(suite, r.nb ?? 0);
  }
  return { vole, saut, ou, poses, suite, fini: !r.air && i < 900 };
}
const horsSolides = st => STATICS.every(s => estPente(s.tag) || staticGap(s, st.x, st.y) > 0);
function voiture(c, x, y, h, v) {
  const s = makeCar(x, y, h, c === MOTO_CAR), r = relief(); s.vx = v * Math.cos(h); s.vy = v * Math.sin(h);
  const mener = (throttle, brake, steer = 0) => () => { const x0 = s.x, y0 = s.y; if (r.air) planer(s, c, DT); else stepCar(s, { steer, throttle, brake, handbrake: false }, c, DT); reliefAuto(s, r, x0, y0, true, DT, throttle > 0 || brake > 0); };
  return { s, r, mener, vitesse: () => Math.hypot(s.vx, s.vy) };
}
function engin(g, x, y, h) {
  const m = makeMonture(), w = makeWalker(x, y, h); m.e = M_ROULE; m.genre = g; m.v = 14; w.z = 0;
  return { m, w, vitesse: () => Math.max(m.v, Math.hypot(w.vx, w.vy)), pas: (mx, my) => pasTrott(m, [], w, mx, my, autour, DT) };
}
/** Départs autour de chaque pyramide : cap, décalage (part du demi-côté). */
function departs(caps, decales) {
  const D = [];
  for (const [i, p] of PENTES.entries()) for (let k = 0; k < caps; k++) for (const o of decales) {
    const h = k * 2 * Math.PI / caps + 0.07, R = p.demi + 5;
    D.push({ nom: `pyramide ${i} cap ${k} décalé ${o}`, h, x: p.x - Math.cos(h) * R - Math.sin(h) * o * p.demi, y: p.y - Math.sin(h) * R + Math.cos(h) * o * p.demi });
  }
  return D;
}

it('le cas relevé : la voiture de course retombée dans un bassin en sort en volant, d\'un seul rebond', () => {
  const { s, r, mener, vitesse } = voiture(F1_CAR, 1247.97, 22.69, 9.0114, 18.67), f = suivre(s, r, vitesse, mener(1, 0));
  expect(f.saut, f.ou).toBeLessThan(TOLERE); expect(f.suite).toBe(1); expect(f.fini).toBe(true); expect(ecartBassin(s.x, s.y)).toBeGreaterThan(0);
});

it('voitures et moto lancées par les pyramides : ni saut, ni rebond sans fin, ni eau, ni solide', () => {
  const fautes = []; let vols = 0, rebonds = 0;
  for (const [nom, c] of [['voiture', DEFAULT_CAR], ['course', F1_CAR], ['moto', MOTO_CAR]]) for (const v of [12, 19]) for (const d of departs(24, [0])) {
    const { s, r, mener, vitesse } = voiture(c, d.x, d.y, d.h, v), f = suivre(s, r, vitesse, mener(1, 0)); if (!f.vole) continue;
    vols++; if (f.poses > 1) rebonds++;
    if (f.saut > TOLERE || f.suite > 1 || !f.fini || ecartBassin(s.x, s.y) <= 0 || !horsSolides(s)) fautes.push([nom, v, d.nom, +f.saut.toFixed(2), f.ou, f.suite, f.fini, +ecartBassin(s.x, s.y).toFixed(2)].join(' '));
  }
  expect(fautes).toEqual([]); expect(vols).toBeGreaterThan(350); expect(rebonds).toBeGreaterThan(50);
}, 120000);

it('chaque engin lancé par les pyramides : de même, et l\'on peut toujours en descendre', () => {
  const fautes = []; let vols = 0, rebonds = 0;
  for (let g = 0; g < GENRES.length; g++) for (const d of departs(24, [0])) {
    const { m, w, vitesse, pas } = engin(g, d.x, d.y, d.h), c = Math.cos(d.h), n = Math.sin(d.h), f = suivre(w, m.rel, vitesse, () => pas(c, n)); if (!f.vole) continue;
    vols++; if (f.poses > 1) rebonds++; descendre(m);
    if (f.saut > TOLERE || f.suite > 1 || !f.fini || m.e !== M_DESCEND || ecartBassin(w.x, w.y) <= 0 || !horsSolides(w)) fautes.push([GENRES[g].nom, d.nom, +f.saut.toFixed(2), f.ou, f.suite, f.fini, +ecartBassin(w.x, w.y).toFixed(2)].join(' '));
  }
  expect(fautes).toEqual([]); expect(vols).toBeGreaterThan(350); expect(rebonds).toBeGreaterThan(25);
}, 120000);

const PARTIR = 5;
/** Une commande tenue : en combien de temps (s) la voiture roule-t-elle libre (au sol, hors du verre, à 3 m, à plus de 2 m/s) ? et son plus long saut (m). */
function partir(c, s0, r0, throttle, brake, steer) {
  const { s, r, mener, vitesse } = voiture(c, 0, 0, 0, 0); Object.assign(s, s0); Object.assign(r, r0);
  const pas = mener(throttle, brake, steer); let saut = 0;
  for (let i = 1; i <= PARTIR * 60; i++) {
    const x0 = s.x, y0 = s.y, v0 = vitesse(); pas(); saut = Math.max(saut, Math.hypot(s.x - x0, s.y - y0) - Math.max(v0, vitesse()) * DT);
    if (!r.air && appui(s.x, s.y, s.h, DEMI_AUTO) === 0 && Math.hypot(s.x - s0.x, s.y - s0.y) > 3 && vitesse() > 2) return { t: i / 60, saut };
  }
  return { t: Infinity, saut };
}
const COMMANDES = [[1, 0, 0], [0, 1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1]];

it('le cas relevé dans le jeu (B1125) : gaz tenus, la voiture quitte le verre ; sans les gaz, elle y reste', () => {
  const bout = gaz => { const { s, r, mener } = voiture(DEFAULT_CAR, 1191.76, -30.88, 1.4566, 19), avance = mener(1, 0), repos = mener(0, 0); for (let i = 0; i < 560; i++) (i < 330 || gaz ? avance : repos)(); return hauteurPente(s.x, s.y); };
  expect(bout(true)).toBe(0); expect(bout(false)).toBeGreaterThan(1);
});

it('d\'un coin entre deux bassins, une commande tenue en sort, et aucune ne la jette de l\'autre côté', () => {
  for (const [x, y, h] of [[1207.47, 43.22, 2.69], [1208.28, 4.46, 1.12]]) {
    const { s, r } = voiture(F1_CAR, x, y, h, 0), sorties = COMMANDES.map(([t, b, st]) => partir(F1_CAR, s, r, t, b, st));
    expect(Math.max(...sorties.map(f => f.saut)), 'saut ' + x).toBeLessThan(TOLERE); expect(Math.min(...sorties.map(f => f.t)), 'départ ' + x).toBeLessThan(PARTIR);
  }
});

// B1128 : le saut se fait attendre 2 s là où une autre commande suffit, 0,6 s ailleurs
const attente = (c, x, y, h, steer, gaz) => { const { r, mener } = voiture(c, x, y, h, 0), pas = mener(gaz ? 1 : 0, gaz ? 0 : 1, steer); for (let i = 0; i < 300; i++) { pas(); if (r.air) return i / 60; } return Infinity; };
it('sur le verre, le saut attend 2 s si la voiture peut partir seule, 0,6 s sinon', () => {
  const v = [];
  // au pied de la face, un braquage la sort sans saut
  for (const d of [[F1_CAR, 1219.14, 17.12, 3.737, 0, true], [DEFAULT_CAR, 1222.37, 20.9, 4.309, -0.89, false], [F1_CAR, 1222.62, 30.61, 5.283, 0.67, false]]) v.push(attente(...d));
  for (const t of v) { expect(t).toBeGreaterThan(1.9); expect(t).toBeLessThan(2.4); }
  // de l'eau de tous côtés
  for (const d of [[DEFAULT_CAR, 1206.91, 9.51, -0.601, 0, true], [F1_CAR, 1204.3, 40.97, 4.544, 0, false], [MOTO_CAR, 1206.31, 25.91, 0.276, 0, true]]) { const t = attente(...d); expect(t).toBeGreaterThan(0.55); expect(t).toBeLessThan(0.9); }
});

it('voitures et moto, à plusieurs vitesses et décalages : 7 s après le départ, une commande tenue les fait repartir', () => {
  const fautes = []; let vols = 0, verre = 0;
  for (const [nom, c] of [['voiture', DEFAULT_CAR], ['course', F1_CAR], ['moto', MOTO_CAR]]) for (const v of [9, 12, 19]) for (const d of departs(12, [-0.5, 0.5])) {
    const { s, r, mener } = voiture(c, d.x, d.y, d.h, v), pas = mener(1, 0); let vole = false;
    for (let i = 0; i < 420; i++) { pas(); vole ||= r.air; }
    if (!vole) continue; vols++; const z = appui(s.x, s.y, s.h, DEMI_AUTO); if (z > 0) verre++; else if (Math.hypot(s.vx, s.vy) > 2) continue;
    let libre = false; for (const [t, b, st] of COMMANDES) { const f = partir(c, s, r, t, b, st); if (f.saut > TOLERE) fautes.push([nom, v, d.nom, 'saut', f.saut.toFixed(2)].join(' ')); if (f.t < PARTIR) { libre = true; break; } }
    if (!libre) fautes.push([nom, v, d.nom, 'prise', s.x.toFixed(2), s.y.toFixed(2), z.toFixed(2)].join(' '));
  }
  expect(fautes).toEqual([]); expect(vols).toBeGreaterThan(350); expect(verre).toBeGreaterThan(20);
}, 180000);

it('chaque engin, à plusieurs décalages : arrêté, un côté du manche le ramène au sol, hors du verre, en moins de 12 s (la rosalie, 6 m/s, repasse par-dessus la grande pyramide)', () => {
  const fautes = []; let vols = 0;
  for (let g = 0; g < GENRES.length; g++) for (const d of departs(12, [-0.5, 0.5])) {
    const e = engin(g, d.x, d.y, d.h), f = suivre(e.w, e.m.rel, e.vitesse, () => e.pas(Math.cos(d.h), Math.sin(d.h))); if (!f.vole) continue; vols++;
    const { x, y } = e.w; let libre = false;
    for (let k = 0; k < 8 && !libre; k++) { const { m, w, pas } = engin(g, x, y, e.w.h); Object.assign(m, e.m); m.rel = { ...e.m.rel }; Object.assign(w, e.w);
      for (let i = 0; i < 720 && !libre; i++) { pas(Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)); libre = !m.rel.air && hauteurPente(w.x, w.y) === 0 && Math.hypot(w.x - x, w.y - y) > 3 && m.v > 2; } }
    if (!libre) fautes.push([GENRES[g].nom, d.nom, x.toFixed(2), y.toFixed(2)].join(' '));
  }
  expect(fautes).toEqual([]); expect(vols).toBeGreaterThan(300);
}, 120000);

it('chaque engin posé dans l\'eau : au plus 0,16 m en un pas de plus que sa vitesse', () => {
  const eau = []; for (let x = 1150; x < 1250; x += 5) for (let y = -25; y < 75; y += 5) if (ecartBassin(x, y) <= 0) eau.push([x, y]);
  let pire = 0;
  for (let g = 0; g < GENRES.length; g++) for (const [x, y] of eau) { const { m, w, pas } = engin(g, x, y, 0.3); m.v = 0;
    for (let i = 0; i < 90; i++) { const x0 = w.x, y0 = w.y, v0 = m.v; pas(1, 0); pire = Math.max(pire, Math.hypot(w.x - x0, w.y - y0) - Math.max(v0, m.v, Math.hypot(w.vx, w.vy)) * DT); } }
  expect(eau.length).toBeGreaterThan(100); expect(pire).toBeLessThan(0.16);
}, 120000);
