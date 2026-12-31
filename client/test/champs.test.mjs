// T490 : le bas des Champs-Élysées (docs/lieux/champs.md) : on y entre et on y roule en voiture, jusqu'à la place Clemenceau et entre
// les deux palais ; silhouettes des palais ; le pont doré dans l'axe de l'avenue Winston-Churchill.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fermerZone, ouvrirZone, stepClosures } from '@shared/world';
import { DEFAULT_CAR, IDLE_INPUT, makeCar, stepCar } from '@shared/car';
import { OSM_REF } from '@shared/map-data';
import { buildLointain, CHAMPS_ZONE, MASSIFS_CHAMPS } from '../src/lointain';
import { dansUnMur, suivi, TAGS_PALAIS, tenirCamera } from '../src/zones/camera-mur';
import { foot } from '../src/tuning';
import { SH } from '../src/soleil';
import { PONT_OR, PONT_PRES, surPont } from '../src/decor/pont-or';
import { charger, preparer } from './lieu/index.mjs';

const ctx2d = () => new Proxy({}, { get: (_t, k) => k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {} });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };
const { cat, paquet } = await charger('champs'), k = preparer(cat, paquet), DT = 1 / 60;
/** Le plus haut sommet (m) des volumes de pierre à moins de `r` m d'un point du jeu. */
function sommet(x, y, r) {
  let h = 0;
  for (const m of paquet.mailles) if (m.nom.startsWith('champs-pierre')) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] - x, -p[i + 2] - y) < r) h = Math.max(h, p[i + 1]); }
  return h;
}
/** Conduit de `x, y` vers des points de passage, au volant : rend le dernier point atteint et la plus grande vitesse. */
function conduire(x, y, cap, points) {
  const c = makeCar(x, y, cap); let i = 0, vmax = 0;
  for (let t = 0; t < 120 / DT && i < points.length; t++) {
    const [px, py] = points[i], d = Math.atan2(Math.sin(Math.atan2(py - c.y, px - c.x) - c.h), Math.cos(Math.atan2(py - c.y, px - c.x) - c.h)), v = Math.hypot(c.vx, c.vy); vmax = Math.max(vmax, v);
    stepCar(c, { ...IDLE_INPUT, handbrake: false, steer: Math.max(-1, Math.min(1, d * 2.5)), throttle: v < (Math.abs(d) > 0.3 ? 6 : 16) ? 1 : 0, brake: 0 }, DEFAULT_CAR, DT);
    if (Math.hypot(px - c.x, py - c.y) < 5) i++;
  }
  return { i, x: Math.round(c.x), y: Math.round(c.y), vmax };
}

describe('bas des Champs-Élysées', () => {
  beforeAll(() => { ouvrirZone({ nom: cat.nom, pietons: !!cat.pietons, ...paquet.sim }, cat.porte); for (let i = 0; i < 4 / DT; i++) stepClosures([], DT); });
  afterAll(() => fermerZone(cat.nom, cat.porte));
  it('en voiture : de la place à la place Clemenceau, puis entre les deux palais, et retour', () => {
    const aller = [[-125, -3], [-300, -5], [-500, -3], [-560, -4], [-573, -20], [-556, -62], [-526, -138]];
    const a = conduire(-90, -3.3, Math.PI, aller); expect(a, JSON.stringify(a)).toMatchObject({ i: aller.length }); expect(a.vmax).toBeGreaterThan(12);
    const retour = [[-300, 3], [-125, -2], [-92, -3]], b = conduire(-450, 3, 0, retour); expect(b, JSON.stringify(b)).toMatchObject({ i: retour.length });
  });
  it('à pied : les gazons, les allées et le pied des perrons sont atteints, pas l\'intérieur des palais', () => {
    const atteint = (x, y) => k.g[k.G.c(x, y)] === 2;
    for (const [x, y] of [[-300, 60], [-250, -60], [-520, -130], [-560, 20], [-480, -40]]) expect([x, y, atteint(x, y)]).toEqual([x, y, true]);
    for (const [x, y] of [[-440, -140], [-590, -150]]) expect([x, y, atteint(x, y)]).toEqual([x, y, false]);
  });
  it('silhouettes : lanterne du Petit Palais vers 44 m, son grand arc vers 26 m, dôme de verre du Grand Palais vers 55 m', () => {
    expect(Math.abs(sommet(-460.6, -153.4, 4) - 44)).toBeLessThan(1); expect(Math.abs(sommet(-473.2, -158.4, 2.5) - 25.7)).toBeLessThan(1); expect(Math.abs(sommet(-600.5, -205.9, 6) - 55.4)).toBeLessThan(1);
  });
  it('le pont à pylônes dorés est dans l\'axe de l\'avenue Winston-Churchill, entre les deux façades, et ne barre plus le porche', () => {
    expect(PONT_OR.x).toBeGreaterThan(-520); expect(PONT_OR.x).toBeLessThan(-500); expect(CHAMPS_ZONE).toBe(-606);
  });
});

/** Triangles des volumes de pierre et du mobilier (au sol du jeu : x, y, hauteur) dont le milieu passe le filtre. */
function faces(garde) {
  const r = [];
  for (const m of paquet.mailles) if (/^champs-(pierre|mobilier)/.test(m.nom)) { const p = m.att.position.a; for (let i = 0; i < m.idx.length; i += 3) {
    const q = [0, 1, 2].map(k => m.idx[i + k]).map(v => [p[3 * v], -p[3 * v + 2], p[3 * v + 1]]), c = [0, 1, 2].map(a => (q[0][a] + q[1][a] + q[2][a]) / 3); if (garde(...c)) r.push(c); } }
  return r;
}
/** Repère de la façade du Grand Palais : mètres le long du mur depuis les Champs-Élysées, mètres vers l'avenue. */
const facade = (x, y) => { const [ax, ay, bx, by] = [-591.1, -92.7, -516.8, -282.7], L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L; return [(x - ax) * ux + (y - ay) * uy, (y - ay) * ux - (x - ax) * uy]; };

describe('T562 : les notables des Champs-Élysées', () => {
  it('Grand Palais : porche droit, trois baies entre deux massifs de pierre, groupes sculptés au faîte', () => {
    const F = faces((x, y) => { const [s, d] = facade(x, y); return s > 60 && s < 150 && d > -3 && d < 12; }).map(([x, y, h]) => [...facade(x, y), h]), n = (s0, s1, h0, h1, d0 = -3) => F.filter(([s, d, h]) => s > s0 && s < s1 && h > h0 && h < h1 && d > d0).length;
    // les trois baies sont vides jusqu'à l'architrave (droite, pas en arc), les colonnes entre elles sont là
    for (const [a, b] of [[90, 96], [101.5, 107], [112.8, 118.6]]) expect([a, n(a, b, 6, 17)]).toEqual([a, 0]);
    for (const x of [87.8, 97.7, 99.5, 109, 110.8, 120.6]) expect([x, n(x - 1, x + 1, 5, 17) > 10]).toEqual([x, true]);
    // les groupes : au-dessus de tout le reste du porche, sur les seuls massifs
    for (const m of [79.2, 129.2]) expect([m, n(m - 4, m + 4, 31, 42) > 150]).toEqual([m, true]);
    expect(n(92, 117, 34, 60)).toBe(0);
  });
  it('quadriges de bronze aux deux bouts du palais', () => {
    for (const s0 of [8.5, 195.5]) expect([s0, faces((x, y, h) => { const [s, d] = facade(x, y); return Math.abs(s - s0) < 8 && Math.abs(d) < 8 && h > 21.5 && h < 28; }).length > 300]).toEqual([s0, true]);
  });
  it('grille du Coq : porte de plus de 7 m, fermée au joueur ; théâtre Marigny à sa place, plus de front d\'immeubles', () => {
    expect(faces((x, y, h) => Math.abs(x + 533.1) < 1 && Math.abs(y - 109.8) < 1 && h > 7.2).length).toBeGreaterThan(20);
    for (const x of [-540, -533, -526]) { expect(k.g[k.G.c(x, 106.5)]).toBe(2); expect(k.g[k.G.c(x, 113)]).not.toBe(2); }
    expect(faces((x, y, h) => Math.hypot(x + 646.7, y - 86.9) < 34 && h > 5).length).toBeGreaterThan(150);
    const scene = new THREE.Scene(); buildLointain(scene, SH, 0xc4d4e4, OSM_REF.south.bankY, OSM_REF.south.farBankY); const p = scene.getObjectByName('lointain-ville').geometry.attributes.position.array; let n = 0;
    for (let i = 0; i < p.length; i += 3) if (p[i] > -768 && p[i] < -616 && -p[i + 2] > 38 && -p[i + 2] < 188 && p[i + 1] > 14.5) n++;
    expect(n).toBe(0);
  });
  it('Clemenceau et le marcheur : une copie chacun, sur un socle qui arrête, à la place du relevé', () => {
    for (const [nom, x, y, h] of [['clemenceau', -522.2, -53.6, 1.6], ['marcheur', -594.4, -39.4, 3.3]]) { const c = paquet.inst.find(i => i.nom === 'i-b-' + nom), q = [...(c.poses.a ?? c.poses)]; expect([nom, q.length, q[0], q[1], -q[2]].map(v => typeof v === 'number' ? Math.round(v * 10) / 10 : v)).toEqual([nom, 5, x, h, y]); expect([nom, k.g[k.G.c(x, y)]]).not.toEqual([nom, 2]); }
  });
  it('pont : aucun pylône entre l\'avenue et le porche ; ils ferment la vue au bout de l\'aile, avant l\'autre rive', () => {
    const bank = OSM_REF.south.bankY, X = [-1, 1].map(s => surPont(bank, s * PONT_OR.ecart, PONT_OR.culee)), [[ax, ay], [bx, by]] = [[-582, -108], [-531, -238]].map(([x, y]) => [x + 9.3, y + 3.6]);
    // de tout point de l'avenue où l'on marche, l'angle du porche et de ses massifs ne contient aucun des deux pylônes proches
    for (let y = -174; y <= -100; y += 4) for (let u = -14; u <= 14; u += 4) { const px = -522 - (y + 147) * 0.39 + u, dans = (x, yy) => Math.atan2(yy - y, x - px);
      const norme = a => (a + 2 * Math.PI) % (2 * Math.PI), d0 = norme(dans(ax, ay)), d1 = norme(dans(bx, by)); for (const [x, yy] of X) { const q = norme(dans(x, yy)); expect([px, y, q > Math.min(d0, d1) && q < Math.max(d0, d1)]).toEqual([px, y, false]); } }
    for (const [, y] of X) { expect(y).toBeLessThan(bank - 40); expect(y).toBeGreaterThan(OSM_REF.south.farBankY + 40); }
  });
  it('pont : son détail ne se montre que de près, sans battre autour du seuil', () => {
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(); buildLointain(scene, SH, 0xc4d4e4, OSM_REF.south.bankY, OSM_REF.south.farBankY);
    const o = scene.getObjectByName('pont-dore'), a = d => { cam.position.set(PONT_OR.x + d, 0, -OSM_REF.south.bankY); cam.updateMatrixWorld(); scene.onBeforeRender(null, scene, cam); return o.visible; };
    expect(o.visible).toBe(false); expect(o.geometry.index.count / 3).toBeGreaterThan(1000);
    // un pas de 20 cm de part et d'autre du seuil : un seul changement à l'aller, un seul au retour, passé la marge
    const S = PONT_PRES.a, M = S + PONT_PRES.marge;
    expect([500, S + 0.2, S - 0.2, S + 0.2, S - 0.2, M - 0.2, M + 0.2, M - 0.2, S + 0.2].map(a)).toEqual([false, false, true, true, true, true, false, false, false]);
  });
});

/** Point du jeu à `s` m le long de la façade du Grand Palais, `d` m devant elle. */
const devantPalais = (s, d) => { const [ax, ay, bx, by] = [-591.1, -92.7, -516.8, -282.7], L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L; return [ax + s * ux - d * uy, ay + s * uy + d * ux]; };
/** Triangles d'une famille de maillages : [milieu x, y, hauteur, normale x, y, plus haut sommet]. */
function pans(famille, garde) {
  const r = [];
  for (const m of paquet.mailles) if (famille.test(m.nom)) { const p = m.att.position.a; for (let i = 0; i < m.idx.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => m.idx[i + k]).map(v => [p[3 * v], -p[3 * v + 2], p[3 * v + 1]]), g = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3); if (!garde(g[0], g[1])) continue;
    const u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; r.push([...g, n[0] / l, n[1] / l, Math.max(a[2], b[2], c[2])]); } }
  return r;
}

describe('T572 : porche ouvert, pont en vue, bosquets ronds', () => {
  const atteint = (x, y) => k.g[k.G.c(x, y)] === 2;
  it('on longe à pied toutes les marches du Grand Palais, d\'un massif à l\'autre, sans y monter ni passer le muret', () => {
    for (let s = 90; s <= 134; s += 2) expect([s, atteint(...devantPalais(s, 9.5)), s < 119 && atteint(...devantPalais(s, 3.5)), s > 95 && atteint(...devantPalais(s, 13.4))]).toEqual([s, true, false, false]);
  });
  it('entre les deux palais, rien ne cache le pont : la limite de l\'aire reste sous 1,2 m', () => {
    const F = pans(/^champs-(feuillage|mobilier|pierre)/, (x, y) => x > -544 && x < -467 && y < -175.8 && y > -178); expect(F.length).toBeGreaterThan(20); expect(Math.max(...F.map(f => f[5]))).toBeLessThan(1.2);
  });
  it('la caméra à pied n\'entre jamais dans un palais ; avec les murs d\'avant (ordinaires), si', () => {
    const palais = k.monde.statics.filter(s => TAGS_PALAIS.has(s.tag)), murs = palais.map(s => ({ ...s, tag: 'zone-terrasse' })); let poses = 0, dedans = 0, avant = 0;
    for (const [x0, y0, x1, y1] of [[-565, -176, -538, -150], [-500, -176, -480, -130], [-490, -100, -400, -84]]) for (let x = x0; x <= x1; x += 1.5) for (let y = y0; y <= y1; y += 1.5) { if (!atteint(x, y)) continue;
      for (let h = 0; h < 12; h++) { const cx = Math.cos(h * Math.PI / 6), cy = Math.sin(h * Math.PI / 6), c = { x: x - cx * foot.camDist, y: foot.camHeight, z: -(y - cy * foot.camDist) }; poses++;
        if (dansUnMur(murs, c.x, -c.z)) avant++; tenirCamera(suivi(), palais, TAGS_PALAIS, k.monde.sim.aire, false, c, { x: x + cx * 2, y: 1.5, z: -(y + cy * 2) }, x, y, cx, cy, 1); if (dansUnMur(murs, c.x, -c.z)) dedans++; } }
    expect(poses).toBeGreaterThan(5000); expect(dedans).toBe(0); expect(avant).toBeGreaterThan(100);
  });
  it('bosquets : les houppiers ronds du paquet ont la taille de ceux que le lointain montrait, et dépassent le bloc de feuilles', () => {
    const scene = new THREE.Scene(); buildLointain(scene, SH, 0xc4d4e4, OSM_REF.south.bankY, OSM_REF.south.farBankY);
    const moy = l => l.reduce((a, b) => a + b, 0) / l.length, loin = [], pres = []; for (let i = 0; i < MASSIFS_CHAMPS.length; i += 5) if (MASSIFS_CHAMPS[i] > -260) loin.push(MASSIFS_CHAMPS[i + 2]);
    const q = paquet.inst.find(i => i.nom === 'houppiers'), P = [...(q.poses.a ?? q.poses)]; for (let i = 0; i < P.length; i += 5) if (P[i] > -260) pres.push(P[i + 4]);
    expect(pres.length).toBeGreaterThan(0.5 * loin.length); expect(moy(pres) / moy(loin)).toBeGreaterThan(0.8); expect(moy(pres) / moy(loin)).toBeLessThan(1.25);
    expect(Math.max(...pans(/^champs-feuillage/, x => x > -260).map(f => f[5]))).toBeLessThan(9);
  });
  it('haies basses : chaque bout ouvert est fermé d\'un pan de feuilles', () => {
    const bouts = new Map(); for (const s of k.monde.statics) if (s.tag === 'zone-haie') { const L = s.hw - (s.hw <= 1.05 ? 0.3 : 0), ca = s.ca ?? 1, sa = s.sa ?? 0; for (const e of [-1, 1]) { const x = s.x + e * L * ca, y = s.y + e * L * sa; bouts.set(`${x} ${y}`, [x, y, ca, sa]); } }
    const B = [...bouts.values()], seuls = B.filter((a, i) => !B.some((b, j) => j !== i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.7)); expect(seuls.length).toBeGreaterThan(1);
    for (const [x, y, ca, sa] of seuls) expect([x, y, pans(/^champs-feuillage/, (a, b) => Math.hypot(a - x, b - y) < 0.5).some(f => Math.abs(f[3] * ca + f[4] * sa) > 0.97)]).toEqual([x, y, true]);
  });
});

describe('T687 : le tour du Grand Palais est fermé, vu aussi du Rond-Point', () => {
  // pans de l'emprise relevée que personne ne dessinait (bout nord-ouest de l'aile, retour, mur ouest, palais d'Antin) : p vers q, le dehors à gauche
  const PANS = [[-667.6, -114.4, -648.2, -99.7], [-674.6, -135.9, -678.7, -125.3], [-656.9, -175.3, -672.5, -135.1], [-682.0, -185.1, -656.9, -175.3], [-668.1, -291.4, -715.1, -198.1], [-715.1, -198.1, -689.9, -188.2]];
  it('chaque pan a son mur de pierre, tourné vers le dehors, du soubassement à la corniche', () => {
    for (const [px, py, qx, qy] of PANS) {
      const L = Math.hypot(qx - px, qy - py), ux = (qx - px) / L, uy = (qy - py) / L, nx = -uy, ny = ux;
      const mur = pans(/^champs-pierre/, (x, y) => { const s = (x - px) * ux + (y - py) * uy; return s > 0 && s < L && Math.abs((x - px) * nx + (y - py) * ny) < 0.3; }).filter(f => f[3] * nx + f[4] * ny > 0.95);
      // soubassement (sous 2,3 m), mur nu (jusqu'à 17,6 m), deux triangles chacun au moins
      expect([px, mur.filter(f => f[5] < 2.4).length >= 2, mur.filter(f => f[2] > 2.4 && f[5] > 17.5 && f[5] < 17.7).length >= 2]).toEqual([px, true, true]);
    }
  });
  it('aucun solide de plus : ceux du tour étaient déjà là, un par pan', () => {
    for (const [px, py, qx, qy] of PANS) expect([px, k.monde.statics.filter(s => s.tag === 'zone-palais' && Math.hypot(s.x - (px + qx) / 2, s.y - (py + qy) / 2) < 1).length]).toEqual([px, 1]);
  });
});

describe('T703 : le côté ouest du Grand Palais a sa façade', () => {
  const o = paquet.mailles.find(m => m.nom === 'champs-palais-ouest'), P = o?.att.position.a ?? [], C = o?.att.color.a ?? [], I = o?.idx ?? [];
  /** Les triangles du pan p vers q (dehors à gauche) : le long du mur, écart au mur, hauteurs, clarté. */
  const surPan = ([px, py, qx, qy]) => {
    const L = Math.hypot(qx - px, qy - py), ux = (qx - px) / L, uy = (qy - py) / L, r = [];
    for (let i = 0; i < I.length; i += 3) {
      const v = [0, 1, 2].map(j => { const k = 3 * I[i + j], x = P[k] - px, y = -P[k + 2] - py; return { s: x * ux + y * uy, d: -x * uy + y * ux, z: P[k + 1], c: C[k] + C[k + 1] + C[k + 2] }; });
      if (v.every(q => q.s > -1 && q.s < L + 1 && q.d > -0.05 && q.d < 1.3)) r.push({ s: (v[0].s + v[1].s + v[2].s) / 3, d: Math.max(...v.map(q => q.d)), z0: Math.min(...v.map(q => q.z)), z1: Math.max(...v.map(q => q.z)), c: (v[0].c + v[1].c + v[2].c) / 3 });
    }
    return { L, r };
  };
  const LONG = [-667.6, -114.4, -648.2, -99.7], VUS = [LONG, [-675.2, -115.3, -669.0, -112.9], [-674.7, -120.3, -675.2, -115.3], [-678.7, -125.3, -674.7, -120.3]];
  it('le pan de 24 m : quatre travées, chacune sa baie sombre à chaque étage, entre cinq pilastres en relief', () => {
    const { L, r } = surPan(LONG), pierre = Math.max(...r.map(t => t.c)), sombre = r.filter(t => t.c < pierre * 0.2 && t.d < 0.1), l = L / 4;
    for (let i = 0; i < 4; i++) for (const [bas, haut] of [[3.5, 9.3], [11.1, 13.8]]) expect([i, bas, sombre.some(t => Math.abs(t.s - (i + 0.5) * l) < 1.5 && t.z0 >= bas && t.z1 <= haut)]).toEqual([i, bas, true]);
    for (let i = 0; i < 5; i++) { const x = Math.min(Math.max(i * l, 0.8), L - 0.8); expect([i, r.some(t => Math.abs(t.s - x) < 0.4 && t.d > 0.3 && t.z0 < 3.2 && t.z1 > 15.5)]).toEqual([i, true]); }
  });
  it('chaque pan que l\'on longe a sa corniche en saillie et une balustrade au-dessus du toit', () => {
    for (const pan of VUS) { const { r } = surPan(pan); expect([pan[0], r.some(t => t.d > 1 && t.z1 > 18.9 && t.z1 < 19.1), r.some(t => t.z1 > 20.1)]).toEqual([pan[0], true, true]); }
  });
  it('sous la tête, le relief ne dépasse pas de 25 cm un mur où l\'on peut s\'adosser', () => {
    for (const pan of VUS) { const bas = surPan(pan).r.filter(t => t.z0 < 2.1 && t.s > 0.3 && t.s < surPan(pan).L - 0.3); expect([pan[0], bas.length > 5, bas.every(t => t.d <= 0.25)]).toEqual([pan[0], true, true]); }
  });
  it('rien de plus à dessiner de loin : le maillage a sa portée, le mur nu reste derrière', () => { expect(o.portee).toBeGreaterThan(0); expect(o.portee).toBeLessThanOrEqual(130); });
});
