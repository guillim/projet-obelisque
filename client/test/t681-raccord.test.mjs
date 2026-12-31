// T681 : de l'avenue haute (`georgev`) à la place de l'Étoile (`etoile`) et retour, sans rupture. Les deux lieux sont hors du jeu : l'essai
// les met seuls au catalogue (comme `lieu.mjs` pour ses planches), avec leurs vrais paquets, le vrai moteur des zones, le vrai marcheur et la
// vraie voiture (`t550-conduite.mjs`). Les paquets disent le reste : vue lointaine sous son plafond, Arc lointain à la place du vrai, plus de
// mur derrière la porte, avenue aux jardins large de 120 m.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('../../shared/lieux/index.ts', async () => { const g = await import('../../shared/lieux/georgev.ts'), e = await import('../../shared/lieux/etoile.ts'); return { LIEUX: [{ ...g.lieu.zone, parent: undefined }, e.lieu.zone], HORS_JEU: [] }; });
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { lieu as G } from '@shared/lieux/georgev';
import { lieu as E } from '@shared/lieux/etoile';
import { charger } from './lieu/index.mjs';
import { brancher, DT, H, pas, poser, rouler, zone } from './t550-conduite.mjs';

const PORTE = [E.zone.x, E.zone.y], Y = -3, DEPART = [-1480, Y, Math.PI], OUVRIR = [[-1445, Y, 'georgev']];
// centre de l'Arc (docs/details-arc.md) ; l'avenue aux jardins part au cap 213° du jeu (`style.avenues`)
const CX = -2124.7, CY = -3.5, FOCH = 213 * Math.PI / 180;
const sommets = (P, re) => P.mailles.filter(m => re.test(m.nom)).flatMap(m => { const p = m.att.position.a, r = []; for (const j of m.idx) r.push({ x: p[3 * j], y: -p[3 * j + 2], z: p[3 * j + 1] }); return r; });
const triangles = (P, re) => { const s = sommets(P, re), r = []; for (let i = 0; i + 2 < s.length; i += 3) r.push(s.slice(i, i + 3)); return r; };
const boite = S => ({ haut: Math.max(...S.map(q => q.z)), est: Math.max(...S.map(q => q.x)), large: Math.max(...S.map(q => q.y)) - Math.min(...S.map(q => q.y)) });
const lus = Promise.all([charger('georgev'), charger('etoile')]).then(([g, e]) => ({ g: g.paquet, e: e.paquet }));

describe('T681, les deux paquets', () => {
  it('vue lointaine de l\'Étoile dans `georgev` : 6 maillages et 3 900 triangles (dont 1 190 de candélabres et de voitures, T702) au plus, tous remplacés par `etoile`, qui replie aussi l\'Arc peint', async () => {
    const { g, e } = await lus, loin = g.mailles.filter(m => m.nom.startsWith('loin-etoile')), repli = e.mailles.filter(m => m.nom.startsWith('repli'));
    expect(loin.length).toBeGreaterThanOrEqual(4); expect(loin.length).toBeLessThanOrEqual(6);
    expect(loin.reduce((n, m) => n + m.idx.length / 3, 0)).toBeLessThanOrEqual(3900);
    expect(E.zone.remplace).toEqual(['arc-loin', 'butte-loin', ...loin.map(m => 'zone-georgev-' + m.nom)]); expect(G.zone.remplace).toContain('arc-loin');
    expect(repli.length).toBeGreaterThanOrEqual(4); expect(E.zone.repli).toEqual(repli.map(m => m.nom)); expect(E.zone.parent).toBe('georgev');
    for (const n of ['porte-etoile']) expect(g.mailles.some(m => m.nom === n), n).toBe(true);
    expect(e.mailles.some(m => m.nom === 'porte')).toBe(true);
  });
  it('l\'Arc lointain est fait des triangles du vrai : même place au centimètre, même hauteur et même largeur à 1,5 m près', async () => {
    const { g, e } = await lus, loin = sommets(g, /^loin-etoile-arc/), vrai = sommets(e, /^etoile-arc/), cle = q => [q.x, q.y, q.z].map(v => Math.round(v * 20)).join(' '), V = new Set();
    for (const q of vrai) for (const dx of [-0.03, 0, 0.03]) for (const dy of [-0.03, 0, 0.03]) for (const dz of [-0.03, 0, 0.03]) V.add(cle({ x: q.x + dx, y: q.y + dy, z: q.z + dz }));
    expect(loin.length).toBeGreaterThan(300); expect(loin.filter(q => !V.has(cle(q))).length).toBe(0);
    const a = boite(loin), b = boite(vrai);
    expect(Math.abs(a.haut - b.haut)).toBeLessThan(1.5); expect(Math.abs(a.large - b.large)).toBeLessThan(1.5); expect(b.haut).toBeGreaterThan(45);
  });
  it('plus de mur en travers de l\'avenue entre la porte et le bord du cadre d\'`etoile`', async () => {
    const { e } = await lus, T = triangles(e, /^etoile-(murs|pierre|volumes)/);
    expect(T.length).toBeGreaterThan(3000);
    const travers = T.filter(t => t.every(q => q.x > PORTE[0] + 8 && Math.abs(q.y - Y) < 25) && Math.max(...t.map(q => q.z)) > 6);
    expect(travers.length).toBe(0);
  });
  // T702 : jusqu'à 350 m (300 avant) ; du côté 1, les façades d'avant 273 m, cachées de toute l'aire par un hôtel, sont ôtées du paquet (caches.txt)
  it('avenue aux jardins : passé le cadre, ses deux rangs de façades sont à 60 m de l\'axe, soit 120 m de large', async () => {
    const { e } = await lus, u = [Math.cos(FOCH), Math.sin(FOCH)];
    const S = sommets(e, /^etoile-murs/).map(q => ({ s: (q.x - CX) * u[0] + (q.y - CY) * u[1], d: (q.y - CY) * u[0] - (q.x - CX) * u[1] })).filter(q => q.s > 250 && q.s < 350 && Math.abs(q.d) < 75);
    for (const cote of [-1, 1]) { const D = S.filter(q => q.d * cote > 0).map(q => Math.abs(q.d)); expect(D.length, `côté ${cote}`).toBeGreaterThan(20); expect(Math.min(...D)).toBeGreaterThan(59.5); expect(Math.min(...D)).toBeLessThan(60.5); }
  });
});

const vues = debut => { const r = []; H.scene.traverse(o => { if (o.name.startsWith(debut)) r.push(o.visible); }); return r; };
/** Marche vers chaque point, comme le stick poussé vers lui ; compte les pas où le joueur n'avance presque pas, et relève à chaque pas ce qui est montré. */
async function marcher(s, points, v, voir = () => {}) {
  let retenu = 0;
  for (const [x, y] of points) for (let n = 0; Math.hypot(x - s.x, y - s.y) > 0.5; n++) {
    if (n > 60 * 300) throw new Error(`arrêté en (${s.x.toFixed(1)}, ${s.y.toFixed(1)}) vers (${x}, ${y})`);
    const d = Math.hypot(x - s.x, y - s.y), x0 = s.x, y0 = s.y; stepWalker(s, (x - s.x) / d, (y - s.y) / d, { ...DEFAULT_WALKER, speed: v }, [], DT);
    if (n > 60 && Math.hypot(s.x - x0, s.y - y0) < 0.3 * v * DT) retenu++;
    await pas(s); voir(s);
  }
  return retenu;
}
const pieton = async x => { const c = await poser(x, Y, Math.PI, 0, OUVRIR); return makeWalker(c.x, c.y, Math.PI); };

describe('T681, la traversée', () => {
  beforeAll(() => brancher(vi)); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  it('à pied de x -1480 à 65 m du centre de l\'Arc et retour : jamais retenu, la vue lointaine cède au vrai lieu, le repli ne se montre que `georgev` parti', async () => {
    const s = await pieton(DEPART[0]), R = { loinSeul: 0, deux: 0, faux: [] };
    const voir = s => {
      const g = zone('georgev').vue, e = zone('etoile').vue, loin = vues('zone-georgev-loin-etoile'), repli = vues('zone-etoile-repli');
      if (g && !e) { R.loinSeul++; if (!loin.length || !loin.every(Boolean)) R.faux.push(`vue lointaine absente à x ${s.x.toFixed(0)}`); }
      if (g && e) { R.deux++; if (loin.some(Boolean)) R.faux.push(`vue lointaine sur le vrai lieu à x ${s.x.toFixed(0)}`); if (repli.some(Boolean)) R.faux.push(`repli sur georgev à x ${s.x.toFixed(0)}`); }
      if (!e && s.x < PORTE[0] - 1) R.faux.push(`dans etoile sans lui à x ${s.x.toFixed(0)}`);
    };
    expect(await marcher(s, [[-1880, Y], [-1900, Y], [-2060, Y]], 7, voir)).toBe(0);
    expect(R.faux.slice(0, 3)).toEqual([]); expect(R.loinSeul).toBeGreaterThan(600); expect(R.deux).toBeGreaterThan(300);
    // 30 s au bord de l'anneau : `georgev` s'en va (20 s passé 150 m), le repli le remplace
    s.vx = s.vy = 0; for (let i = 0; i < 30 * 60; i++) await pas(s);
    expect(zone('georgev').vue).toBe(false); const repli = vues('zone-etoile-repli'); expect(repli.length).toBe(E.zone.repli.length); expect(repli.every(Boolean)).toBe(true);
    R.faux.length = 0; expect(await marcher(s, [[-1900, Y], [-1880, Y], [-1700, Y]], 7, voir)).toBe(0);
    expect(R.faux.slice(0, 3)).toEqual([]); expect(zone('georgev').vue).toBe(true);
  }, 240000);
  it('T683 (B987) : dans l\'axe, de la porte jusque sous la grande arche, 65 m de l\'autre côté et retour, jamais retenu ; à 8 m de l\'axe, une chaîne dessinée arrête', async () => {
    const { e } = await lus;
    // deux voitures garées à 53 m du centre, en travers de l'axe, arrêtaient le marcheur à x -2069,7 (paquet v6) : plus aucune dans les deux axes de l'Arc
    expect(e.vie.garees.filter(([x, y]) => Math.hypot(x - CX, y - CY) < 110 && (Math.abs(y - CY) < 6 || Math.abs(x - CX) < 6))).toEqual([]);
    const s = await pieton(-1880);
    for (let i = 0; i < 20 * 60 && !zone('etoile').vue; i++) await pas(s);
    expect(zone('etoile').vue).toBe(true);
    expect(await marcher(s, [[-1900, Y], [-2060, CY], [CX, CY], [CX - 65, CY]], 7)).toBe(0);
    expect(await marcher(s, [[CX, CY], [-2060, CY], [-2060, CY + 8.3]], 7)).toBe(0);
    // témoin : à 8,3 m de l'axe (15° vu du centre, entre deux ouvertures de la couronne), 10 s de marche vers l'Arc ; la chaîne arrête à
    // 32 m du centre (x = CX + 30,9 pour la chaîne, 0,4 m de plus pour le marcheur), et ce qui arrête est dessiné
    for (let i = 0; i < 600; i++) { stepWalker(s, -1, 0, { ...DEFAULT_WALKER, speed: 7 }, [], DT); await pas(s); }
    expect(s.x).toBeGreaterThan(CX + 30.5); expect(s.x).toBeLessThan(CX + 32);
    const bas = sommets(e, /^etoile-mobilier/).filter(q => q.z < 0.9 && Math.hypot(q.x - s.x, q.y - s.y) < 2.2);
    expect(bas.length).toBeGreaterThan(5);
  }, 240000);
  it('témoin : paquet d\'`etoile` lent à venir (15 s), le marcheur est retenu à la barrière puis passe', async () => {
    const s = await pieton(-1800); H.reseau = 15;
    try { let devant = 0; const n = await marcher(s, [[-1900, Y]], 7, s => { if (!zone('etoile').vue) devant = Math.min(devant, s.x - PORTE[0]); }); expect(n).toBeGreaterThan(200); expect(devant).toBeGreaterThan(-1.5); }
    finally { H.reseau = 0.5; }
  }, 240000);
  for (const v of [8, 14]) it(`en voiture à ${v} m/s, aller puis retour : aucun choc, barrière ouverte à l'arrivée, vitesse tenue à la porte`, async () => {
    const s = await poser(...DEPART, v, OUVRIR), a = await rouler(s, [[-1700, Y], [-1880, Y], [-1900, Y], [-2000, Y], [-2040, Y]], v, { porte: PORTE });
    expect([a.chocs, a.arrive, a.frein]).toEqual([[], true, 1]); expect(a.vmin).toBeGreaterThan(v * 0.9); expect(a.lieux).toBe(2);
    for (let i = 0; i < 30 * 60; i++) await pas(s);
    Object.assign(s, { h: 0, vx: v, vy: 0, vf: v }); const b = await rouler(s, [[-1950, Y], [-1900, Y], [-1880, Y], [-1700, Y], [-1500, Y]], v, { porte: PORTE });
    expect([b.chocs, b.arrive, b.frein]).toEqual([[], true, 1]); expect(b.vmin).toBeGreaterThan(v * 0.9);
  }, 240000);
});
