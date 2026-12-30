// T686 : de l'avenue basse (`elysees`) à l'avenue haute (`georgev`) et retour, sans rupture : la porte à x -1465 s'ouvre sur toute la
// largeur (chaussée et deux trottoirs), le rideau de platanes taillés et les dalles grises continuent d'un lieu à l'autre. L'essai met les trois lieux de la chaîne au catalogue (`elysees` sans son parent), avec
// leurs vrais paquets, le vrai moteur des zones, le vrai marcheur et la vraie voiture (`t550-conduite.mjs`).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
vi.mock('../../shared/lieux/index.ts', async () => {
  const e = await import('../../shared/lieux/elysees.ts'), g = await import('../../shared/lieux/georgev.ts'), t = await import('../../shared/lieux/etoile.ts');
  return { LIEUX: [{ ...e.lieu.zone, parent: undefined, repli: undefined }, g.lieu.zone, t.lieu.zone], HORS_JEU: [] };
});
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { lieu as E } from '@shared/lieux/elysees';
import { lieu as G } from '@shared/lieux/georgev';
import { lieu as T } from '@shared/lieux/etoile';
import { charger } from './lieu/index.mjs';
import { brancher, DT, H, pas, poser, rouler, zone } from './t550-conduite.mjs';

const PX = G.zone.x, PORTE = [PX, G.zone.y], Y = -3, OUVRIR = [[E.zone.x + 20, Y, 'elysees']];
// les quatre rangs de platanes du relevé de la Ville, les mêmes dans les deux lieux (y du jeu)
const RANGS = [-27.7, -18.0, 13.4, 23.1];
// couloirs de marche sans mobilier (relevé des solides des deux paquets) : trottoir nord entre ses deux rangs d'arbres, trottoir sud entre le second rang et les fronts
const NORD = 18.5, SUD = -29.4;
const fiche = nom => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${nom}/fiche.json`, import.meta.url), 'utf8'));
const sommets = (P, re) => P.mailles.filter(m => re.test(m.nom)).flatMap(m => { const p = m.att.position.a, r = []; for (const j of m.idx) r.push({ x: p[3 * j], y: -p[3 * j + 2], z: p[3 * j + 1] }); return r; });
const triangles = (P, re) => { const s = sommets(P, re), r = []; for (let i = 0; i + 2 < s.length; i += 3) r.push(s.slice(i, i + 3)); return r; };
const mini = V => V.reduce((a, b) => Math.min(a, b), Infinity), maxi = V => V.reduce((a, b) => Math.max(a, b), -Infinity);
const boite = S => ({ haut: Math.max(...S.map(q => q.z)), large: Math.max(...S.map(q => q.y)) - Math.min(...S.map(q => q.y)), y0: Math.min(...S.map(q => q.y)), y1: Math.max(...S.map(q => q.y)) });
const lus = Promise.all(['elysees', 'georgev', 'etoile'].map(n => charger(n))).then(([e, g, t]) => ({ e: e.paquet, g: g.paquet, t: t.paquet }));
/** Largeur jouable d'un lieu au plan x (boîtes droites de son aire qui le contiennent). */
const large = (z, x) => { const B = z.aire.filter(b => b.length === 4 && Math.abs(x - b[0]) <= b[2]); return [Math.min(...B.map(b => b[1] - b[3])), Math.max(...B.map(b => b[1] + b[3]))]; };

describe('T686, les paquets', () => {
  it('catalogue : la chaîne va jusqu\'à l\'Étoile, chaque vue lointaine est remplacée par le vrai lieu, `georgev` a son repli', async () => {
    const { e, g } = await lus, loin = e.mailles.filter(m => m.nom.startsWith('loin-georgev')), repli = g.mailles.filter(m => m.nom.startsWith('repli'));
    expect(G.zone.parent).toBe('elysees'); expect(T.zone.parent).toBe('georgev');
    // `georgev` et `etoile` s'ouvrent avec `elysees`, leur ancêtre : un enfant en jeu derrière un parent hors jeu est refusé par la règle `catalogue`
    for (const n of ['georgev', 'etoile']) expect(!!fiche(n).horsJeu, `${n} : \`horsJeu\` va avec celui d'\`elysees\` (l'ôter, puis lieu.py --catalogue)`).toBe(!!fiche('elysees').horsJeu);
    expect(loin.length).toBeGreaterThanOrEqual(5); expect(repli.length).toBeGreaterThanOrEqual(5);
    for (const m of loin) expect(G.zone.remplace, m.nom).toContain('zone-elysees-' + m.nom);
    expect(G.zone.repli).toEqual(repli.map(m => m.nom));
    // l'Arc : `elysees` garde la carte peinte de l'horizon, la même que `rondpoint` (T685) ; `georgev` la remplace par les triangles du vrai (T681)
    expect(E.zone.remplace).not.toContain('arc-loin'); expect(G.zone.remplace).toContain('arc-loin');
  });
  it('rien de bâti ne passe le plan de la porte : ni sol ni façade en double d\'un lieu sur l\'autre', async () => {
    const { e, g } = await lus;
    const ici = sommets(e, /^elysees-/), la = sommets(g, /^georgev-/);
    expect(ici.length).toBeGreaterThan(50000); expect(la.length).toBeGreaterThan(50000);
    // mesuré : 3 coins de triangles d'`elysees` (2 sommets) passent le plan, une chaîne d'angle de 3,9 m derrière l'alignement du sud (y -38,3)
    expect(sommets(e, /^elysees-(?!platanes)/).filter(q => q.x < PX - 0.05).length).toBeLessThanOrEqual(3);
    expect(mini(sommets(e, /^elysees-platanes/).map(q => q.x))).toBeGreaterThan(PX - 5.5);
    // les blocs de feuillage débordent d'un demi-pas d'arbre au plus, les fronts et le sol s'arrêtent au plan
    // T1033 : seule exception, 1,4 m de maison au nord, là où `elysees` ne dessine rien (sa première maison commence à -1463,6)
    const jour = q => q.y > 32.1 && q.x < PX + 1.45;
    expect(maxi(sommets(g, /^georgev-(?!platanes)/).filter(q => !jour(q)).map(q => q.x))).toBeLessThan(PX + 0.05);
    expect(sommets(e, /^elysees-(?!platanes)/).filter(q => q.y > 32.1 && q.z > 0.3 && q.x < PX + 1.35).length).toBe(0);
    expect(maxi(sommets(g, /^georgev-platanes/).map(q => q.x))).toBeLessThan(PX + 5.5);
  });
  it('barrières : celle de chaque paquet ferme toute la largeur de son bord, trottoirs compris', async () => {
    const { e, g } = await lus, a = boite(sommets(e, /^porte-georgev$/)), b = boite(sommets(g, /^porte$/)), le = large(E.zone, PX + 0.5), lg = large(G.zone, PX - 0.5);
    expect(le[1] - le[0]).toBeGreaterThan(60); expect(lg[1] - lg[0]).toBeGreaterThan(60);
    expect(a.y0).toBeLessThan(le[0] + 0.6); expect(a.y1).toBeGreaterThan(le[1] - 0.6);
    expect(b.y0).toBeLessThan(lg[0] + 0.6); expect(b.y1).toBeGreaterThan(lg[1] - 0.6);
    expect(a.haut).toBeGreaterThan(1); expect(a.haut).toBeLessThan(1.3);
  });
  it('rideau de platanes : mêmes réglages, mêmes hauteurs, et chaque rang continu à travers la porte (aucune carte de fin de rang, aucun jour)', async () => {
    const { e, g } = await lus, se = fiche('elysees').paquet.style, sg = fiche('georgev').paquet.style;
    expect(sg.arbres_tailles).toEqual(se.arbres_tailles); expect(sg.dalles_grises).toEqual(se.dalles_grises); expect(sg.arbres_haut).toBe(se.arbres_haut);
    const F = [...triangles(e, /^elysees-platanes/), ...triangles(g, /^georgev-platanes/)], Z = 9.5;
    for (const y of RANGS) {
      // faces debout du rang, tournées vers la chaussée ou le trottoir, qui passent à 9,5 m de haut : leurs intervalles en x
      const I = F.filter(t => t.every(q => Math.abs(q.y - y) < 4.2) && Math.max(...t.map(q => q.y)) - Math.min(...t.map(q => q.y)) < 1.2 && Math.min(...t.map(q => q.z)) < Z && Math.max(...t.map(q => q.z)) > Z)
        .map(t => [Math.min(...t.map(q => q.x)), Math.max(...t.map(q => q.x))]).filter(([a, b]) => b > PX - 40 && a < PX + 40).sort((a, b) => a[0] - b[0]);
      let fin = I[0][1], jour = 0; for (const [a, b] of I) { jour = Math.max(jour, a - fin); fin = Math.max(fin, b); }
      expect(I[0][0], `rang ${y}`).toBeLessThan(PX - 30); expect(fin, `rang ${y}`).toBeGreaterThan(PX + 30); expect(jour, `rang ${y} : jour`).toBeLessThan(0.3);
      // carte en travers (fin de rang) : une face debout large en y, mince en x, à moins de 6 m de la porte
      const travers = F.filter(t => t.every(q => Math.abs(q.y - y) < 4.2 && Math.abs(q.x - PX) < 6) && Math.max(...t.map(q => q.x)) - Math.min(...t.map(q => q.x)) < 0.6 && Math.max(...t.map(q => q.y)) - Math.min(...t.map(q => q.y)) > 3 && Math.max(...t.map(q => q.z)) - Math.min(...t.map(q => q.z)) > 3);
      expect(travers.length, `rang ${y} : carte de fin de rang à la porte`).toBe(0);
    }
    // même haut et même bas de bloc des deux côtés, sur 120 m
    const cote = (P, re, x0, x1) => { const S = sommets(P, re).filter(q => q.x > x0 && q.x < x1); return [mini(S.map(q => q.z)), maxi(S.map(q => q.z))]; };
    const a = cote(e, /^elysees-platanes/, PX, PX + 120), b = cote(g, /^georgev-platanes/, PX - 120, PX);
    expect(Math.abs(a[0] - b[0])).toBeLessThan(0.4); expect(Math.abs(a[1] - b[1])).toBeLessThan(0.6); expect(b[0]).toBeGreaterThan(4.2); expect(b[1]).toBeLessThan(16.2);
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
const pieton = async (x, y) => { const c = await poser(x, y, Math.PI, 0, OUVRIR); return makeWalker(c.x, c.y, Math.PI); };
/** Ce qui doit être montré à chaque pas : la vue lointaine tant que `georgev` n'est pas là, jamais sur lui ; le repli jamais sur `elysees`. */
const temoin = R => s => {
  const e = zone('elysees').vue, g = zone('georgev').vue, loin = vues('zone-elysees-loin-georgev'), repli = vues('zone-georgev-repli');
  // le banc dessine une image tous les deux pas : la vue lointaine revient à l'image qui suit le départ de `georgev`, pas au pas même
  R.sans = e && !g && !(loin.length && loin.every(Boolean)) ? (R.sans ?? 0) + 1 : 0;
  if (e && !g) { R.loinSeul++; if (R.sans > 2) R.faux.push(`vue lointaine absente à x ${s.x.toFixed(0)}`); }
  if (e && g) { R.deux++; if (loin.some(Boolean)) R.faux.push(`vue lointaine sur le vrai lieu à x ${s.x.toFixed(0)}`); if (repli.some(Boolean)) R.faux.push(`repli sur elysees à x ${s.x.toFixed(0)}`); }
  if (!g && s.x < PX - 1) R.faux.push(`dans georgev sans lui à x ${s.x.toFixed(0)}`);
  if (!e && s.x > PX + 1) R.faux.push(`dans elysees sans lui à x ${s.x.toFixed(0)}`);
};

describe('T686, la traversée', () => {
  beforeAll(() => brancher(vi)); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  for (const [nom, y] of [['trottoir nord', NORD], ['trottoir sud', SUD]]) it(`à pied par le ${nom} (y ${y}), de x -1020 à x -1870 et retour : jamais retenu, chaque lieu ou son image à chaque pas`, async () => {
    const s = await pieton(-1020, y), R = { loinSeul: 0, deux: 0, faux: [] };
    expect(await marcher(s, [[PX + 10, y], [PX - 10, y], [-1870, y]], 12, temoin(R))).toBe(0);
    expect(R.faux.slice(0, 3)).toEqual([]); expect(R.loinSeul).toBeGreaterThan(600); expect(R.deux).toBeGreaterThan(300);
    expect(s.x).toBeLessThan(-1869); expect(Math.abs(s.y - y)).toBeLessThan(1);
    // 30 s au bout de l'avenue haute : `elysees` s'en va (20 s passé 150 m), le repli le remplace
    s.vx = s.vy = 0; for (let i = 0; i < 30 * 60; i++) await pas(s);
    expect(zone('elysees').vue).toBe(false); const repli = vues('zone-georgev-repli'); expect(repli.length).toBe(G.zone.repli.length); expect(repli.every(Boolean)).toBe(true);
    R.faux.length = 0; expect(await marcher(s, [[PX - 10, y], [PX + 10, y], [-1020, y]], 12, temoin(R))).toBe(0);
    expect(R.faux.slice(0, 3)).toEqual([]); expect(zone('elysees').vue).toBe(true); expect(s.x).toBeGreaterThan(-1021);
  }, 400000);
  it('à pied au pas (1,6 m/s) par la chaussée, puis de biais d\'un mur à l\'autre à travers la porte, aller et retour : jamais retenu', async () => {
    const s = await pieton(PX + 70, Y), R = { loinSeul: 0, deux: 0, faux: [] }, le = large(E.zone, PX + 0.5), lg = large(G.zone, PX - 0.5), sud = Math.max(le[0], lg[0]) + 1.2, nord = Math.min(le[1], lg[1]) - 1.2;
    expect(await marcher(s, [[PX + 12, Y], [PX - 12, Y]], 1.6, temoin(R))).toBe(0);
    // contre chaque mur dans les deux sens, 8 m de part et d'autre du plan (une terrasse d'`elysees` commence à x -1454 contre le mur sud) ; les rangs d'arbres sont passés entre deux troncs
    const tour = [[PX - 8, sud], [PX + 8, sud], [PX - 8, sud], [PX + 8, sud], [-1461.5, -24], [-1461.5, -8], [-1464.3, 8], [-1464.3, 27], [PX + 8, nord], [PX - 8, nord], [PX + 8, nord], [PX - 8, nord], [-1473.4, 27], [-1473.4, 8], [-1469.7, -8], [-1469.7, -24], [PX - 8, sud]];
    expect(await marcher(s, [[-1469.7, -8], [-1469.7, -24], ...tour], 7, temoin(R))).toBe(0);
    expect(R.faux.slice(0, 3)).toEqual([]);
  }, 240000);
  it('témoin : paquet de `georgev` lent à venir (15 s), le marcheur du trottoir est retenu à la barrière puis passe', async () => {
    const s = await pieton(PX + 100, NORD); H.reseau = 15;
    try { let devant = 0; const n = await marcher(s, [[PX - 30, NORD]], 7, s => { if (!zone('georgev').vue) devant = Math.min(devant, s.x - PX); }); expect(n).toBeGreaterThan(200); expect(devant).toBeGreaterThan(-1.5); }
    finally { H.reseau = 0.5; }
  }, 240000);
  for (const v of [8, 14]) it(`en voiture à ${v} m/s, de x -1020 à x -1870 puis retour : aucun choc, barrière ouverte à l'arrivée, vitesse tenue à la porte`, async () => {
    const s = await poser(-1020, Y, Math.PI, v, OUVRIR), a = await rouler(s, [[-1200, Y], [PX + 20, Y], [PX - 20, Y], [-1700, Y], [-1870, Y]], v, { porte: PORTE });
    expect([a.chocs, a.arrive, a.frein]).toEqual([[], true, 1]); expect(a.vmin).toBeGreaterThan(v * 0.9); expect(a.lieux).toBeLessThanOrEqual(2);
    for (let i = 0; i < 30 * 60; i++) await pas(s);
    Object.assign(s, { h: 0, vx: v, vy: 0, vf: v }); const b = await rouler(s, [[-1700, Y], [PX - 20, Y], [PX + 20, Y], [-1200, Y], [-1020, Y]], v, { porte: PORTE });
    expect([b.chocs, b.arrive, b.frein]).toEqual([[], true, 1]); expect(b.vmin).toBeGreaterThan(v * 0.9);
  }, 240000);
});
