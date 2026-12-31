// T825, étape 2 : les façades d'`orfevres` : pierre du Palais et maisons percées en vrai retrait (0,30 à 0,45 m) avec leurs encadrements en saillie,
// deux voisines jamais pareilles, une clef par devanture ordinaire, l'or de la grille et les médaillons du pont.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const racine = path.resolve(import.meta.dirname, '../..'), { paquet } = await charger('orfevres');
const { fleuve, partage, facade_cite: { palais, maisons } } = JSON.parse(readFileSync(path.join(racine, 'tools/lieux/orfevres/fiche.json'), 'utf8')).paquet.style, { masses } = fleuve;
const tour = P => P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) > 0 ? P : [...P].reverse();
/** Chaque front dessiné de près : volume, côté, bouts, modèle (les fronts peints de la rive gauche à part). */
const FRONTS = masses.flatMap((g, i) => { const P = tour(g.poly); return Object.entries(g.cotes ?? {}).filter(([, c]) => typeof c === 'object' && !c.loin).map(([j, c]) => ({ i, j, a: P[+j], b: P[(+j + 1) % P.length], c })); });
const PALAIS = FRONTS.filter(f => f.c.p), MAISONS = FRONTS.filter(f => f.c.m), nom = f => `${f.i}/${f.j} ${f.c.p ?? f.c.m}`, long = f => Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
const triangles = mailles => mailles.flatMap(m => { const p = m.att.position.a, q = m.idx, T = []; for (let k = 0; k < q.length; k += 3) T.push([0, 1, 2].map(e => { const o = q[k + e] * 3; return [p[o], -p[o + 2], p[o + 1]]; })); return T; });
const murs = triangles(paquet.mailles.filter(m => /-maisons\d(-dos)?$/.test(m.nom)));
/** T993 : un front tout entier dans une boîte `labas` du partage est dessiné par le lieu voisin, pas ici. */
const cede = f => partage.some(l => l.garde && l.labas?.some(([x0, x1, y0, y1]) => [f.a, f.b].every(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1)));

/** Bas et haut d'un étage : les hauteurs du modèle sont étirées du pied à 0,7 m sous l'égout ; le premier descend sous le trottoir. */
const niveau = (f, i) => { const R = palais[f.c.p].rangs, k = (masses[f.i].egout - 0.7) / R.reduce((s, r) => s + r[0], 0), z = R.slice(0, i).reduce((s, r) => s + r[0], 0) * k; return [i ? z - 0.15 : -1, z + R[i][0] * k + 0.15]; };

/** Part (m²) des triangles d'un front vus de la rue, entre deux profondeurs derrière le nu et deux hauteurs. */
function surface(f, d0, d1, h0, h1, M = murs, bord = 0.1) {
  const { a, b } = f, L = long(f), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [t[1], -t[0]]; let s = 0;
  for (const V of M) {
    const T = V.map(([x, y, z]) => [(x - a[0]) * t[0] + (y - a[1]) * t[1], z, -((x - a[0]) * n[0] + (y - a[1]) * n[1])]);
    if (T.every(([u, z, d]) => u > -bord && u < L + bord && z > h0 && z < h1 && d > d0 && d < d1)) s += Math.abs((T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[2][0] - T[0][0]) * (T[1][1] - T[0][1])) / 2;
  }
  return s;
}

describe('façades d\'orfevres (T825)', () => {
  it('le Palais, la caserne et le tribunal : chaque rez-de-chaussée en relief a ses baies 0,30 à 0,45 m derrière le mur', () => {
    const F = PALAIS.filter(f => palais[f.c.p].rangs[0][1] > 0 && !cede(f)); expect(F.length).toBeGreaterThan(15);
    for (const f of F) {
      const [z0, z1] = niveau(f, 0), creux = surface(f, 0.3, 0.45, z0, z1), nu = surface(f, -0.02, 0.02, z0, z1);
      // une baie d'au moins 1,5 m² toutes les deux travées ; le mur tient encore plus de place qu'elles
      expect(creux, nom(f)).toBeGreaterThan(f.c.n / 2 * 1.5); expect(nu, nom(f)).toBeGreaterThan(creux * 0.8);
    }
  });
  it('le pavillon d\'angle, cédé à `notredame` : plus rien ici, le mur entier là-bas', async () => {
    const F = PALAIS.filter(cede); expect(F.map(nom)).toEqual(['35/0 caserne-pavillon', '35/3 caserne-pavillon']);
    const { paquet: N } = await charger('notredame'), [x, haut, b, h, e] = N.inst.find(i => i.modele === 'masses').poses, c = Math.cos(h) * e, s = Math.sin(h) * e;
    const la = triangles(N.mailles.filter(m => m.nom === 'masses')).map(T => T.map(([u, v, w]) => [x + u * c - v * s, -b + u * s + v * c, haut + w * e]));
    // au plus le bout de la corniche voisine (0,33 m² mesurés), contre plus de 200 m² de mur
    for (const f of F) { expect(surface(f, -1, 1, -1, 30), nom(f)).toBeLessThan(1); expect(surface(f, -1, 1, -1, 31, la, 0.6), nom(f)).toBeGreaterThan(long(f) * 20); }
  });
  it('des encadrements en saillie de 4 à 12 cm sur les étages nobles du quai', () => {
    const F = PALAIS.filter(f => palais[f.c.p].rangs[1][1] === 2 && f.c.p !== 'angle'); expect(F.length).toBeGreaterThan(4);
    for (const f of F) expect(surface(f, -0.12, -0.04, ...niveau(f, 1)), nom(f)).toBeGreaterThan(f.c.n * 0.6);
  });
  it('la façade sud change de corps : au moins quatre ordonnances sur ses 260 m', () => {
    expect(new Set(PALAIS.filter(f => [0, 1, 2, 3, 4, 6].includes(f.i)).map(f => f.c.p)).size).toBeGreaterThan(3);
  });
  it('les maisons : portes et vitrines en retrait, deux qui se touchent jamais du même modèle ni de la même teinte', () => {
    for (const f of MAISONS) expect(surface(f, 0.25, 0.47, 0, 5.2), nom(f)).toBeGreaterThan(1);
    let n = 0; const mur = m => maisons[m].famille + maisons[m].etages[0][1];
    for (const f of MAISONS) for (const g of MAISONS) if (f.i < g.i && [f.a, f.b].some(p => [g.a, g.b].some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.5))) { n++; expect(f.c.m, `${nom(f)} et ${nom(g)}`).not.toBe(g.c.m); expect(mur(f.c.m), `${nom(f)} et ${nom(g)}`).not.toBe(mur(g.c.m)); }
    // les cinq maisons à l'ouest de la rue de Harlay sont celles de `pontneuf` depuis le raccord : il reste deux voisinages ici
    expect(n).toBe(2);
  });
  it('une clef par devanture ordinaire, et une vraie prendrait sa place', () => {
    if (spawnSync('python3', ['-V']).status !== 0) return;
    const code = `import json, sys\nsys.path.insert(0, 'tools/lieux/commun')\nimport boutiques_dauphine as BD\nM = json.load(open('tools/lieux/orfevres/fiche.json'))['paquet']['style']['fleuve']['masses']
M = [dict(g, cotes={k: c for k, c in g.get('cotes', {}).items() if isinstance(c, dict) and 'rez' in c}) for g in M]
class NU:
    facades = {}
    appliquer = staticmethod(lambda l, a: (l, []))
print(json.dumps([q[3] for q in BD.Numeros(None, M, NU).L]))`;
    const r = spawnSync('python3', ['-c', code], { cwd: racine, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }); expect(r.stderr).toBe('');
    const clefs = JSON.parse(r.stdout), vitrines = MAISONS.flatMap(f => f.c.rez.filter(q => q[0].startsWith('v_')));
    expect(vitrines.length).toBe(18); expect(clefs).toHaveLength(vitrines.length); expect(new Set(clefs).size).toBe(clefs.length); for (const c of clefs) expect(c).toMatch(/^(orfevres|palais|marche)-\d+$/);
  });
  it('la grille porte son écu couronné au-dessus des 7 m du portail, et le pont ses médaillons devant les piles', () => {
    const T = triangles(paquet.mailles.filter(m => !/-maisons\d/.test(m.nom)));
    expect(T.filter(V => V.every(([x, y, z]) => Math.abs(x - 2111) < 0.4 && Math.abs(y + 208.1) < 0.6 && z > 7.35)).length, 'écu').toBeGreaterThan(20);
    // nu du pont à 15,05 m de l'axe ; un médaillon est un disque de 0,72 m posé dessus, au droit de chaque pile, des deux côtés (rive 0 : à gauche de l'axe)
    const [[ax, ay], [bx, by]] = fleuve.ponts_pierre[0].axe, l = Math.hypot(bx - ax, by - ay), t = [(bx - ax) / l, (by - ay) / l];
    for (const [k, cote] of [[0, -1], [1, 1]]) for (const p of fleuve.ponts_pierre[0].piles) {
      const s = p[k], pres = T.filter(V => V.every(([x, y, z]) => { const u = (x - ax) * t[0] + (y - ay) * t[1], v = ((x - ax) * t[1] - (y - ay) * t[0]) * cote; return Math.abs(u - s) < 0.8 && v > 14.9 && v < 15.8 && z < -0.6 && z > -4.6; }));
      expect(pres.length, `pile ${s}, rive ${k}`).toBeGreaterThan(8);
    }
  });
});
