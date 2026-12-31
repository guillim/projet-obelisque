// T701 : allées taillées, haies et encadrements du Rond-Point, lus dans le paquet. Chaque essai tombe sur rondpoint v13 : houppiers en
// boules au-dessus de l'avenue, bacs gris sous les haies, pelouse sous les rangs, aile du théâtre à un seul niveau de baies sans cadre.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

describe('T701 : le Rond-Point, allées, haies, théâtre', () => {
  let M, P;
  beforeAll(async () => {
    P = (await charger('rondpoint')).paquet; M = {};
    // par maillage, un triangle : [[x, y du jeu, hauteur] × 3]
    for (const m of P.mailles) { const p = m.att?.position?.a; if (!p) continue; const L = M[m.nom.replace(/^zone-/, '')] = []; for (let k = 0; k < m.idx.length; k += 3) L.push([0, 1, 2].map(j => { const i = m.idx[k + j] * 3; return [p[i], -p[i + 2], p[i + 1]]; })); }
  });
  const de = re => Object.entries(M).filter(([n]) => re.test(n)).flatMap(([, L]) => L);
  const bas = t => Math.min(...t.map(v => v[2])), haut = t => Math.max(...t.map(v => v[2])), milieu = t => [0, 1, 2].map(k => (t[0][k] + t[1][k] + t[2][k]) / 3);

  it('les quatre rangs de l’avenue sont des rideaux : sur 180 m, un dessous de feuilles entre 5 et 5,6 m sans trou de plus de 3 m, et rien ne descend sous 4 m', () => {
    // le dessous d'un bloc : des triangles couchés, à 5,35 m
    const F = de(/^rondpoint-platanes/), plats = F.filter(t => haut(t) - bas(t) < 0.05 && bas(t) > 5 && haut(t) < 5.6);
    for (const [y0, y1] of [[13, 19], [32, 39], [-20, -14], [-35, -29]]) {
      const l = plats.filter(t => { const y = milieu(t)[1]; return y > y0 && y < y1; }).map(t => [Math.min(...t.map(v => v[0])), Math.max(...t.map(v => v[0]))]);
      const vides = []; for (let x = -820; x < -640; x++) if (!l.some(([a, b]) => a <= x && x <= b)) vides.push(x);
let suite = 0, pire = 0; for (let x = -820; x < -640; x++) { suite = vides.includes(x) ? suite + 1 : 0; pire = Math.max(pire, suite); }
      expect(pire, `rang y ${y0} à ${y1}, plus long trou (m)`).toBeLessThanOrEqual(3); expect(vides.length, `rang y ${y0} à ${y1}, mètres sans feuilles`).toBeLessThanOrEqual(30);
    }
    expect(F.filter(t => { const [x, y] = milieu(t); return x > -820 && x < -640 && y > -40 && y < 39 && haut(t) > 2 && bas(t) < 4; }).length).toBe(0);
  });

  it('chaque tronc d’un rang porte son solide, et un seul', () => {
    const inst = P.inst.find(i => /platanes$/.test(i.nom)), S = P.sim.solides.filter(s => s.tag === 'zone-arbre'); let n = 0;
    for (let k = 0; k < inst.poses.length; k += 5) {
      const x = inst.poses[k], y = -inst.poses[k + 2]; if (x < -830 || x > -610 || Math.abs(y) > 40) continue;
      n++; expect(S.filter(s => Math.hypot(s.x - x, s.y - y) < 0.1).length, `tronc (${x.toFixed(1)}, ${y.toFixed(1)})`).toBe(1);
    }
    expect(n).toBeGreaterThan(60);
  });

  it('la haie du bord nord sort de terre : ses feuilles descendent à 2 cm du sol, sur toute sa longueur', () => {
    const S = P.sim.solides.filter(s => s.tag === 'zone-jardiniere' && Math.abs(s.y - 130) < 2 && s.x > -850 && s.x < -606 && Math.max(s.hw, s.hh) > 5); expect(S.length).toBeGreaterThan(0);
    const F = de(/^rondpoint-platanes/).filter(t => haut(t) < 1.7 && haut(t) > 1.3 && bas(t) < 0.02 && Math.abs(milieu(t)[1] - 130) < 2);
    for (const s of S) { const d = Math.max(s.hw, s.hh); for (let x = s.x - d + 0.5; x < s.x + d - 0.5; x += 1) expect(F.some(t => Math.min(...t.map(v => v[0])) <= x && x <= Math.max(...t.map(v => v[0]))), `haie en x ${x.toFixed(1)}`).toBe(true); }
  });

  it('l’aile du théâtre : huit fenêtres sur deux niveaux à l’ouest, chacune son vitrage entre deux jambages en saillie de 7 cm', () => {
    // façade ouest à x -811,2 : vitrages 22 cm derrière, encadrements 7 cm devant
    const T = de(/^rondpoint-mobilier/).filter(t => milieu(t)[1] > -119.5 && milieu(t)[1] < -83), plan = x => T.filter(t => t.every(v => Math.abs(v[0] - x) < 0.012));
    const vitres = plan(-810.98), cadres = plan(-811.27);
    for (const [za, zb] of [[1.15, 2.75], [4, 5.4]]) {
      const v = new Set(vitres.filter(t => Math.abs(bas(t) - za) < 0.02 && Math.abs(haut(t) - zb) < 0.02).map(t => Math.round((Math.min(...t.map(q => q[1])) + Math.max(...t.map(q => q[1]))) / 2 * 20) / 20)); expect(v.size, `vitrages à ${za} m`).toBe(8);
      for (const y of v) expect(cadres.filter(t => Math.abs(bas(t) - za) < 0.02 && Math.abs(haut(t) - zb) < 0.02 && Math.abs(Math.abs(milieu(t)[1] - y) - 0.67) < 0.12).length, `jambages en y ${y}`).toBe(4);
    }
  });

  // T701b : les vues lointaines des voisins. Ces cas tombent sur rondpoint v14, champs v13 et elysees v13.
  const lire = m => { const p = m.att.position.a, L = []; for (let k = 0; k < m.idx.length; k += 3) L.push([0, 1, 2].map(j => { const i = m.idx[k + j] * 3; return [p[i], -p[i + 2], p[i + 1]]; })); return L; };
  const aire2 = t => Math.hypot((t[1][1] - t[0][1]) * (t[2][2] - t[0][2]) - (t[1][2] - t[0][2]) * (t[2][1] - t[0][1]), (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]), (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]));
  it('le relief du Grand Palais est dans la vue de `champs` : les mêmes triangles, au moins 80 % d’entre eux', async () => {
    const vrai = (await charger('champs')).paquet.mailles.find(m => m.nom === 'champs-palais-ouest'), cle = t => t.map(v => v.map(c => Math.round(c * 64)).join()).sort().join(' ');
    const ici = new Set(de(/^repli-volumes$/).map(cle)), V = lire(vrai);
    expect(V.length).toBeGreaterThan(2000); expect(V.filter(t => ici.has(cle(t))).length / V.length).toBeGreaterThan(0.8);
  });

  it.each([['champs', 'loin-rondpoint-sol'], ['elysees', 'repli-sol']])('porte fermée, le sol du Rond-Point continue derrière la barrière de `%s` : la feuille entière, au niveau du sol', async (nom, sol) => {
    const T = lire((await charger(nom)).paquet.mailles.find(m => m.nom === sol)).filter(t => t.every(v => Math.abs(v[2]) < 0.005));
    // le cadre du Rond-Point : 400 m sur 260
    expect(T.reduce((s, t) => s + aire2(t) / 2, 0)).toBeGreaterThan(400 * 260 * 0.98);
  });

  it('le pied d’une haie est le sol d’à côté, un peu plus sombre, pas une bande de terre brune', () => {
    // la feuille de sol lue le long de la haie du bord nord (y 130,3) et 1,8 m devant ; une dalle dit où une place du jeu tombe sur la feuille
    const m = P.mailles.find(q => q.nom === 'rondpoint-sol'), p = m.att.position.a, uv = m.att.uv.a, D = [];
    for (let i = 0; i < p.length / 3; i++) if (Math.abs(p[i * 3 + 1] - 0.1) < 0.005) D.push([p[i * 3], -p[i * 3 + 2], uv[i * 2], uv[i * 2 + 1]]);
    // u suit y, v suit x : une droite entre les deux sommets les plus éloignés
    const droite = (k, c) => { const L = [...D].sort((a, b) => a[k] - b[k]), a = L[0], b = L.at(-1); return q => a[c] + (b[c] - a[c]) * (q - a[k]) / (b[k] - a[k]); }, u = droite(1, 2), v = droite(0, 3);
    const lire1 = (nom, c, y) => { const t = P.tex.find(q => q.nom === nom); let s = 0, n = 0; for (let x = -840; x < -755; x += 0.5) { const a = Math.floor((u(y) % 1) * t.l), b = Math.floor((v(x) % 1) * t.h); s += t.data[(b * t.l + a) * t.c + c]; n++; } return s / n; };
    // mesuré : 0,82 et 2 points de teinte ; la terre de la v14, 0,74 et 11 points
    expect(lire1('sol', 0, 130.3) / lire1('sol', 0, 128.5)).toBeGreaterThan(0.78); expect(lire1('sol', 0, 130.3) / lire1('sol', 0, 128.5)).toBeLessThan(0.9);
    expect(Math.abs(lire1('sol-c', 1, 130.3) - lire1('sol-c', 1, 128.5))).toBeLessThan(6);
  });
});
