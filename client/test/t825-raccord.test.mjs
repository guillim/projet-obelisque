// T825, raccord (i) `pontneuf`–`orfevres` : une porte, une barrière qui se voit, deux paquets taillés à la même ligne, rien en double quand les deux sont montrés.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SPRINT } from '@shared/sprint';
import { ecartV, rayonV } from '@shared/car';
import { charger } from './lieu/index.mjs';
import { chaine } from './lieu/route.mjs';
import { passer } from './porte-voiture.mjs';
import { brancher, H } from './t550-conduite.mjs';

// les copies et la décompression ne jouent aucun rôle dans un trajet (comme t822)
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
vi.mock('../src/zones/paquet', async o => { const m = await o(), vus = new Map(); return { ...m, decompresser: async f => { const k = f.length + ':' + f[9]; if (!vus.has(k)) vus.set(k, await m.decompresser(f)); return vus.get(k); } }; });

const P = await charger('pontneuf'), O = await charger('orfevres'), q = O.cat;
const maille = (z, n) => z.paquet.mailles.find(m => m.nom === n);
/** Centres (x, y, z) des triangles d'un maillage, en mètres du jeu. */
const centres = m => { const p = m.att.position.a, L = []; for (let i = 0; i < m.idx.length; i += 3) { const s = k => (p[m.idx[i] * 3 + k] + p[m.idx[i + 1] * 3 + k] + p[m.idx[i + 2] * 3 + k]) / 3; L.push([s(0), -s(2), s(1)]); } return L; };
/** La ligne des deux fiches (`style.partage`) : à l'est, `orfevres`. */
const est = ([x, y]) => x - (1910 + (y + 145.5) * (1910 - 1848.9) / (400 - 145.5));

describe('raccord pontneuf – orfevres (T825)', () => {
  it('une porte de normale unitaire, enfant de `pontneuf`, au niveau 21', () => {
    expect([q.parent, q.proto, q.x, q.y]).toEqual(['pontneuf', 21, 1850, -271]); expect(Math.hypot(q.nx, q.ny)).toBeCloseTo(1, 4);
  });
  it('la barrière se dresse 1,2 m après la porte, en travers du quai', () => {
    const p = maille(P, 'porte-orfevres').att.position.a, U = [], V = [];
    for (let i = 0; i < p.length; i += 3) { const x = p[i] - q.x, y = -p[i + 2] - q.y; U.push(x * q.nx + y * q.ny); V.push(Math.abs(x * q.ny - y * q.nx)); }
    expect(Math.min(...U)).toBeGreaterThan(0.8); expect(Math.max(...U)).toBeLessThan(1.6); expect(Math.max(...V)).toBeGreaterThan(7);
  });
  it('chaque lieu s\'arrête à la ligne ; ce qu\'il dessine au-delà est dans une vue que le catalogue éteint', () => {
    // hors de la rive droite et du grand bras, que `pontneuf` garde seul
    const loin = (z, sens) => ['quais', 'seine', 'volumes', 'volumes1', 'volumes2', 'sol'].map(s => maille(z, `${z.cat.nom}-${s}`)).filter(Boolean).flatMap(centres).filter(c => c[1] < -170 && est(c) * sens > 6);
    expect(loin(P, 1)).toEqual([]); expect(loin(O, -1)).toEqual([]);
    const vues = (z, pre) => z.paquet.mailles.map(m => m.nom).filter(n => n.startsWith(pre));
    expect(vues(P, 'loin-orfevres-').length).toBe(2); for (const n of vues(P, 'loin-orfevres-')) expect(q.remplace).toContain(`zone-pontneuf-${n}`);
    expect(vues(O, 'repli-').length).toBe(3); for (const n of vues(O, 'repli-')) expect(q.repli).toContain(n);
  });
  it('le bout est, vers `notredame` : une barrière entière, et aucun pied de meuble resté seul au-delà', () => {
    const p = O.paquet.mailles.find(m => /^(fermee|porte)-notredame$/.test(m.nom)).att.position.a, h = [], y = []; for (let i = 0; i < p.length; i += 3) { h.push(p[i + 1]); y.push(-p[i + 2]); }
    expect(Math.max(...h)).toBeGreaterThan(0.9); expect(Math.min(...h)).toBeLessThan(0.1); expect(Math.min(...y)).toBeLessThan(-364); expect(Math.max(...y)).toBeGreaterThan(-358.4);
    expect(O.paquet.mailles.filter(m => m.nom.startsWith('orfevres-mobilier')).flatMap(centres).filter(c => c[0] > 2270.6)).toEqual([]);
  });
  it('`orfevres` éteint, `pontneuf` montre le Palais, la rive gauche et l\'eau jusqu\'au-delà de 2 080 m', () => {
    const V = centres(maille(P, 'loin-orfevres-volumes')), dans = (x0, x1, y0, y1, z) => V.some(c => c[0] > x0 && c[0] < x1 && c[1] > y0 && c[1] < y1 && c[2] > z);
    expect(dans(1900, 1940, -275, -175, 15)).toBe(true); expect(dans(2015, 2035, -340, -325, 25)).toBe(true); expect(dans(1860, 2080, -460, -385, 12)).toBe(true);
    const p = maille(P, 'loin-orfevres-seine').att.position.a; expect(Math.max(...p.filter((_, i) => i % 3 === 0))).toBeGreaterThan(2080);
  });
});

describe('raccord pontneuf – orfevres : traversées', () => {
  beforeAll(() => { brancher(vi); H.etapes = 2700; });
  afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); H.etapes = 0; H.niveau = Infinity; });
  const L = [[-60, 0], [-30, 0], [-10, 0], [15, 0], [40, 0]], modes = [{ pied: true, v: 6, allure: SPRINT.v }, { v: 8 }, { v: 14 }];
  const aller = (vers, o) => passer({ nom: 'orfevres', vers, chaine: chaine(vers === 'orfevres' ? 'pontneuf' : 'orfevres'), points: (vers === 'orfevres' ? L : [...L].reverse()).map(k => [...k, o.v]), ...o });
  it('à pied et en voiture, aller et retour ; son paquet pas encore reçu, on reste à la barrière qui se voit', async () => {
    const reseau = globalThis.fetch; let attendu = 0;
    vi.stubGlobal('fetch', u => (String(u).includes('orfevres-v') ? (attendu++, new Promise(() => {})) : reseau(u)));
    try {
      for (const o of modes) {
        const t = await aller('orfevres', o), u = (t.fin[0] - q.x) * q.nx + (t.fin[1] - q.y) * q.ny + (o.pied ? 0 : ecartV({}) + rayonV({}));
        expect([t.arrive, t.ouverte], `fermée, ${o.v} m/s`).toEqual([false, null]); expect(u).toBeLessThan(1.6); expect(u).toBeGreaterThan(-1.5);
      }
      expect(attendu).toBeGreaterThan(0);
    } finally { vi.stubGlobal('fetch', reseau); }
    for (const vers of ['orfevres', 'pontneuf']) for (const o of modes) { const t = await aller(vers, o); expect(t.arrive, `vers ${vers}, ${o.v} m/s, arrêt ${t.fin.map(Math.round)}`).toBe(true); expect(t.chocs).toEqual([]); }
  }, 240_000);
  it('un serveur de niveau 20 laisse `orfevres` fermé, à pied et en voiture ; au niveau 21, il s\'ouvre', async () => {
    for (const niveau of [20, 21]) for (const o of modes) {
      const t = await aller('orfevres', { ...o, niveau }), u = (t.fin[0] - q.x) * q.nx + (t.fin[1] - q.y) * q.ny;
      H.niveau = Infinity;
      expect(t.arrive, `niveau ${niveau}, ${o.v} m/s, arrêt ${t.fin.map(Math.round)}`).toBe(niveau >= 21);
      // au niveau 20, on reste à la porte, même si les données du lieu sont déjà là
      if (niveau < 21) expect(Math.abs(u)).toBeLessThan(8);
    }
  }, 240_000);
});
