// T826, raccord (i) `orfevres`–`notredame` : une porte à pied, des bornes qui arrêtent la voiture, deux paquets taillés à la même ligne, la cathédrale à sa place vue du quai.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SPRINT } from '@shared/sprint';
import { ecartV, rayonV } from '@shared/car';
import { charger, lignee, ZONES } from './lieu/index.mjs';
import { depuis, passer } from './porte-voiture.mjs';
import { brancher, H } from './t550-conduite.mjs';

// les copies et la décompression ne jouent aucun rôle dans un trajet (comme t822)
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
vi.mock('../src/zones/paquet', async o => { const m = await o(), vus = new Map(); return { ...m, decompresser: async f => { const k = f.length + ':' + f[9]; if (!vus.has(k)) vus.set(k, await m.decompresser(f)); return vus.get(k); } }; });

const O = await charger('orfevres'), N = await charger('notredame'), q = N.cat;
const maille = (z, n) => z.paquet.mailles.find(m => m.nom === n);
/** Centres (x, y, z) des triangles d'un maillage, en mètres du jeu. */
const centres = m => { const p = m.att.position.a, L = []; for (let i = 0; i < m.idx.length; i += 3) { const s = k => (p[m.idx[i] * 3 + k] + p[m.idx[i + 1] * 3 + k] + p[m.idx[i + 2] * 3 + k]) / 3; L.push([s(0), -s(2), s(1)]); } return L; };
/** La ligne des deux fiches (`style.partage`) : à l'est, `notredame`. */
const est = ([x, y]) => x - (2280.2 + (y + 60) * (2280.2 - 2265.9) / (480 - 60));
const vues = (z, pre) => z.paquet.mailles.map(m => m.nom).filter(n => n.startsWith(pre));

describe('raccord orfevres – notredame (T826)', () => {
  it('une porte de normale unitaire, enfant d\'`orfevres`, au niveau 21', () => {
    expect([q.parent, q.proto, q.x, q.y]).toEqual(['orfevres', 21, 2270, -360.4]); expect(Math.hypot(q.nx, q.ny)).toBeCloseTo(1, 6);
  });
  it('la barrière se dresse 1,2 m après la porte, en travers du quai', () => {
    const p = maille(O, 'porte-notredame').att.position.a, U = [], V = [];
    for (let i = 0; i < p.length; i += 3) { const x = p[i] - q.x, y = -p[i + 2] - q.y; U.push(x * q.nx + y * q.ny); V.push(x * q.ny - y * q.nx); }
    expect(Math.min(...U)).toBeGreaterThan(0.8); expect(Math.max(...U)).toBeLessThan(1.6); expect(Math.min(...V)).toBeLessThan(-6); expect(Math.max(...V)).toBeGreaterThan(11);
  });
  it('chaque lieu s\'arrête à la ligne ; toute vue de l\'autre est éteinte par un nom qui existe', () => {
    const loin = (z, sens) => ['quais', 'seine', 'volumes', 'volumes1', 'volumes2', 'sol', 'cathedrale', 'masses', 'pierre'].map(s => maille(z, `${z.cat.nom}-${s}`)).filter(Boolean).flatMap(centres).filter(c => est(c) * sens > 15 && c[0] > 2150 && c[1] > -480 && c[1] < -340);
    expect(loin(O, 1)).toEqual([]); expect(loin(N, -1)).toEqual([]);
    // le pavillon d'angle de la préfecture : sa face du parvis est à `notredame`, aucun relief d'`orfevres` ne la perce
    expect(O.paquet.mailles.filter(m => m.nom.startsWith('orfevres-maisons')).flatMap(centres).filter(c => c[0] > 2281.65 && c[1] > -351.5 && c[1] < -335 && c[2] < 29).length).toBe(0);
    // dans les deux sens : un nom mal écrit au catalogue laisserait la vue allumée par-dessus le vrai lieu
    expect([...q.remplace].sort()).toEqual(vues(O, 'loin-notredame-').map(n => `zone-orfevres-${n}`).sort());
    expect([...q.repli].sort()).toEqual(vues(N, 'repli-').sort());
  });
  it('vue du quai, la cathédrale est à sa place et à sa taille : celles de son propre paquet', () => {
    const tours = L => { const T = L.filter(c => c[0] > 2430 && c[0] < 2456 && c[1] > -352 && c[1] < -300 && c[2] > 45); return ['min', 'max'].flatMap(f => [0, 1].map(k => Math[f](...T.map(c => c[k])))).concat(Math.max(...T.map(c => c[2]))); };
    const V = centres(maille(O, 'loin-notredame-volumes')), i = N.paquet.inst.find(e => e.modele === 'cathedrale'), P = i.poses.a ?? i.poses, vraie = [];
    for (let k = 0; k < P.length; k += 5) { const [x, z, b, r, e] = P.slice(k, k + 5), c = Math.cos(r), s = Math.sin(r); for (const [u, v, h] of centres(maille(N, 'cathedrale'))) vraie.push([x + (u * c - v * s) * e, -b + (u * s + v * c) * e, z + h * e]); }
    const a = tours(V), b = tours(vraie); a.forEach((m, k) => expect(Math.abs(m - b[k]), `borne ${k} : ${a} / ${b}`).toBeLessThan(1.5));
    expect(Math.max(...V.filter(c => c[0] > 2480 && c[0] < 2530 && c[1] > -345 && c[1] < -310).map(c => c[2]))).toBeGreaterThan(85);
  });
});

describe('raccord orfevres – notredame : traversées', () => {
  beforeAll(() => { brancher(vi); H.etapes = 2700; });
  afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); H.etapes = 0; H.niveau = Infinity; });
  const bout = z => z.aire.flatMap(([x, y, , h, a = 0]) => [1, -1].map(k => [x - k * (h - 4) * Math.sin(a * Math.PI / 180), y + k * (h - 4) * Math.cos(a * Math.PI / 180)])).reduce((m, k) => (Math.hypot(k[0] - z.x, k[1] - z.y) > Math.hypot(m[0] - z.x, m[1] - z.y) ? k : m));
  const chaine = de => [...lignee(ZONES.find(z => z.nom === de)).slice(0, -1).flatMap(z => [[...depuis(z.nom, 20, 0), z.nom], [...bout(z), z.nom, 26]]), de];
  const L = [[-60, 0], [-30, 0], [-10, 0], [15, 0], [40, 0]];
  const aller = (vers, o) => passer({ nom: 'notredame', vers, chaine: chaine(vers === 'notredame' ? 'orfevres' : 'notredame'), points: (vers === 'notredame' ? L : [...L].reverse()).map(k => [...k, o.v]), ...o });
  const pied = { pied: true, v: 6, allure: SPRINT.v }, u = t => (t.fin[0] - q.x) * q.nx + (t.fin[1] - q.y) * q.ny;
  it('à pied, aller et retour ; paquet pas encore reçu, on reste à la barrière ; en voiture, on s\'arrête aux bornes', async () => {
    const reseau = globalThis.fetch; let attendu = 0;
    vi.stubGlobal('fetch', a => (String(a).includes('notredame-v') ? (attendu++, new Promise(() => {})) : reseau(a)));
    try { const t = await aller('notredame', pied); expect([t.arrive, t.ouverte]).toEqual([false, null]); expect(u(t)).toBeLessThan(1.6); expect(u(t)).toBeGreaterThan(-1.5); expect(attendu).toBeGreaterThan(0); }
    finally { vi.stubGlobal('fetch', reseau); }
    for (const vers of ['notredame', 'orfevres']) { const t = await aller(vers, pied); expect(t.arrive, `vers ${vers}, arrêt ${t.fin.map(Math.round)}`).toBe(true); }
    for (const v of [8, 14]) { const t = await aller('notredame', { v }); expect(t.arrive, `voiture, ${v} m/s`).toBe(false); expect(u(t) + ecartV({}) + rayonV({})).toBeLessThan(0.5); expect(u(t)).toBeGreaterThan(-8); }
  }, 240_000);
  it('un serveur de niveau 20 laisse `notredame` fermé ; au niveau 21, il s\'ouvre', async () => {
    for (const niveau of [20, 21]) {
      const t = await aller('notredame', { ...pied, niveau }); H.niveau = Infinity;
      expect(t.arrive, `niveau ${niveau}, arrêt ${t.fin.map(Math.round)}`).toBe(niveau >= 21);
      // au niveau 20, on reste à la porte, même si les données du lieu sont déjà là
      if (niveau < 21) expect(Math.abs(u(t))).toBeLessThan(8);
    }
  }, 240_000);
  it('devant les bornes, la voiture a la place de faire demi-tour', async () => {
    for (const w of [3, 5]) { const t = await passer({ nom: 'notredame', vers: 'notredame', chaine: chaine('orfevres'), points: [[-40, 0], [-22, -4], [-14, -5], [-9, 0], [-14, 4], [-22, 3], [-40, 1]].map(k => [...k, w]), v: w }); expect([t.arrive, t.chocs], `${w} m/s, arrêt ${t.fin.map(Math.round)}`).toEqual([true, []]); }
  }, 240_000);
});
