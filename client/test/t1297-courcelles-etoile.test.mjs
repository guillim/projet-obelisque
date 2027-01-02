// T1297 à T1299 : ce qui fait reconnaître le chemin du parc Monceau à l'Étoile, lu dans les vrais paquets, sans écran (docs/details-courcelles.md, details-ternes.md, details-wagram.md).
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const remettre = (a, pas) => { const n = a.length / pas, r = Buffer.alloc(a.length); for (let i = 0; i < pas; i++) for (let k = 0; k < n; k++) r[k * pas + i] = a[i * n + k]; return r; };
/** Un paquet et son repère : x en travers de la rue, y le long, vers l'Étoile. */
function lire(nom) {
  const { paquet, catalogue } = JSON.parse(readFileSync(new URL(`../../tools/lieux/${nom}/fiche.json`, import.meta.url), 'utf8')), { version, style } = paquet;
  const b = inflateSync(Buffer.from(readFileSync(new URL(`../public/zones/${nom}-v${version}.txt`, import.meta.url), 'utf8'), 'base64').subarray(4)), n = b.readUInt32LE(4), d = JSON.parse(b.subarray(8, 8 + n)), o = b.subarray(8 + n);
  const [ox, oy, cap] = style.repere, a = cap * Math.PI / 180, lieu = (X, Y) => { const dx = X - ox, dy = Y - oy; return [dx * Math.sin(a) - dy * Math.cos(a), dx * Math.cos(a) + dy * Math.sin(a)]; };
  const points = noms => d.mailles.filter(m => noms.test(m.nom)).flatMap(m => { const [de, k, t] = m.att.position, q = o.subarray(de, de + 4 * k), v = m.plans ? remettre(q, 4 * t) : q;
    return Array.from({ length: k / t }, (_, i) => { const p = j => v.readFloatLE(4 * (i * t + j)); return [...lieu(p(0), -p(2)), p(1)]; }); });
  return { nom, style, catalogue, annexes: paquet.annexes, tout: points(new RegExp(`^${nom}-(?!ciel)`)), pieces: points(new RegExp(`^${nom}-(mobilier|volumes)`)), feuilles: points(new RegExp(`^${nom}-platanes`)), solides: d.sim.solides.map(s => [...lieu(s.x, s.y), s]) };
}
const dans = (P, x0, x1, y0, y1) => P.filter(p => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1), haut = (...q) => dans(...q).reduce((m, p) => Math.max(m, p[2]), 0);
const C = lire('courcelles'), T = lire('ternes'), W = lire('wagram');

describe('T1297 à T1299 : du parc Monceau à l’Étoile', () => {
  it('courcelles : la grille du parc sans trou, des massifs derrière', () => {
    for (let y = 6; y < 246; y += 6) {
      expect(haut(C.pieces, -19.6, -17.6, y - 4, y + 4), `grille en y ${y}`).toBeGreaterThan(1.2);
      if (y < 194 || y > 218) expect(dans(C.feuilles, -45, -18, y - 7, y + 7).length, `massif en y ${y}`).toBeGreaterThan(0);
    }
  });
  it('ternes : les halles aux fleurs ont leur toit à 4 m et leurs solides', () => {
    expect(T.style.marche.halles).toHaveLength(4);
    for (const [[x, y]] of T.style.marche.halles) {
      const h = haut(T.pieces, x - 6.5, x + 6.5, y - 6.5, y + 6.5); expect(h, `halle ${x} ${y}`).toBeGreaterThan(3.8); expect(h).toBeLessThan(5.5);
      expect(T.solides.some(s => Math.hypot(s[0] - x, s[1] - y) < 7), `solide ${x} ${y}`).toBe(true);
    }
  });
  it('ternes : la cathédrale au bout de la rue Pierre-le-Grand, sa grande flèche, rien devant elle', () => {
    const [[cx, cy]] = T.style.cathedrale, h = haut(T.tout, cx - 30, cx + 5, cy - 25, cy + 20);
    expect(h).toBeGreaterThan(44); expect(h).toBeLessThan(55);
    // l'axe de la rue Pierre-le-Grand (relevé), du boulevard au porche : ni mur ni maison en travers
    for (let k = 0; k <= 1; k += 0.03) { const x = -20 - 90 * k, y = 122.3 - 29.7 * k; expect(dans(T.tout, x - 2, x + 2, y - 2, y + 2).filter(p => p[2] > 5), `en (${x.toFixed(0)} ; ${y.toFixed(0)})`).toEqual([]); }
  });
  it('wagram : l’hôtel de verre et le Céramic Hôtel de part et d’autre', () => {
    expect(W.style.vagues).toBeTruthy(); expect(W.style.ceramic).toBeTruthy();
    expect(haut(W.tout, 15, 24, 78, 92)).toBeGreaterThan(18); expect(haut(W.tout, -24, -15, 88, 98)).toBeGreaterThan(18);
  });
  it('la chaîne des portes : monceau, courcelles, ternes, wagram, puis l’Étoile par un lien', () => {
    expect(C.catalogue.parent).toBe('monceau'); expect(T.catalogue.parent).toBe('courcelles'); expect(W.catalogue.parent).toBe('ternes');
    expect(W.catalogue.liens).toEqual([expect.objectContaining({ avec: 'etoile', ny: 1 })]);
    for (const [a, b, v] of [['wagram', 'etoile', W.annexes.find(x => x.voisin === 'etoile').version], ['etoile', 'wagram', 1]]) expect(readFileSync(new URL(`../public/zones/${a}-${b}-v${v}.txt`, import.meta.url), 'utf8').length).toBeLessThan(560000);
  });
});
