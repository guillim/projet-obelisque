// T685 : du Rond-Point (`rondpoint`) à l'avenue (`elysees`) et retour par la porte de x -1000, large de toute l'avenue : chaussée et les deux
// trottoirs. Comme `t681-raccord` : les deux lieux seuls au catalogue (le Rond-Point y pend à la place de `champs`), leurs vrais paquets, le
// vrai moteur des zones, le vrai marcheur et la vraie voiture (`t550-conduite.mjs`).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
vi.mock('../../shared/lieux/index.ts', async () => { const r = await import('../../shared/lieux/rondpoint.ts'), e = await import('../../shared/lieux/elysees.ts'); return { LIEUX: [{ ...r.lieu.zone, parent: undefined }, e.lieu.zone], HORS_JEU: [] }; });
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
import { readFileSync } from 'node:fs';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { lieu as R } from '@shared/lieux/rondpoint';
import { lieu as E } from '@shared/lieux/elysees';
import { charger } from './lieu/index.mjs';
import { brancher, DT, H, pas, poser, rouler, zone } from './t550-conduite.mjs';

const PORTE = [E.zone.x, E.zone.y], Y = -3, OUVRIR = [[R.zone.x + 20, Y, 'rondpoint']];
// les bords de l'avenue à la porte : ceux de l'aire d'`elysees` qui la touche
const BORDS = (() => { const B = E.zone.aire.filter(b => b.length === 4 && b[0] + b[2] > PORTE[0] + 2); return [Math.min(...B.map(b => b[1] - b[3])), Math.max(...B.map(b => b[1] + b[3]))]; })();
// trottoir sud, chaussée, trottoir nord : entre les deux rangs d'arbres de chaque trottoir (`voies.py` du chantier : 1,7 et 2,0 m de tout solide)
const VOIES = [['le trottoir sud', -25], ['la chaussée', Y], ['le trottoir nord', 26]];
const sommets = (P, re) => P.mailles.filter(m => re.test(m.nom)).flatMap(m => { const p = m.att.position.a, r = []; for (const j of m.idx) r.push({ x: p[3 * j], y: -p[3 * j + 2], z: p[3 * j + 1] }); return r; });
const lus = Promise.all([charger('rondpoint'), charger('elysees')]).then(([r, e]) => ({ r: r.paquet, e: e.paquet }));

describe('T685, les deux paquets', () => {
  it('`elysees` est dans le jeu, enfant de `rondpoint`, fermé par une barrière ; la place reste dessinée dans toute son aire', () => {
    const fiche = JSON.parse(readFileSync(new URL('../../tools/lieux/elysees/fiche.json', import.meta.url), 'utf8'));
    expect('horsJeu' in fiche).toBe(false); expect([E.zone.parent, E.zone.fermeture, E.zone.porte]).toEqual(['rondpoint', 'barriere', -2]);
    const fond = Math.max(...E.zone.aire.filter(b => b.length === 4).map(b => PORTE[0] - (b[0] - b[2])));
    expect(fond).toBeGreaterThan(460); expect(E.zone.sansPlace).toBeGreaterThan(fond);
  });
  it('vue lointaine de l\'avenue dans `rondpoint` : 6 maillages et 4 000 triangles au plus, tous remplacés par `elysees` avec les trois `rondpoint-*` ; l\'Arc peint reste le même des deux côtés', async () => {
    const { r, e } = await lus, loin = r.mailles.filter(m => m.nom.startsWith('loin-elysees')), repli = e.mailles.filter(m => m.nom.startsWith('repli'));
    expect(loin.length).toBeGreaterThanOrEqual(4); expect(loin.length).toBeLessThanOrEqual(6);
    expect(loin.reduce((n, m) => n + m.idx.length / 3, 0)).toBeLessThanOrEqual(4000);
    expect(E.zone.remplace).toEqual(['rondpoint-loin', 'rondpoint-massifs', 'rondpoint-chaussee', ...loin.map(m => 'zone-rondpoint-' + m.nom)]);
    expect(repli.length).toBeGreaterThanOrEqual(4); expect(E.zone.repli).toEqual(repli.map(m => m.nom));
    // la carte de l'Arc est celle de l'horizon peint dans les deux lieux : aucun ne la replie, elle ne change donc pas à la porte
    expect([R.zone.remplace.includes('arc-loin'), E.zone.remplace.includes('arc-loin')]).toEqual([false, false]);
  });
  it('rideau d\'arbres taillés dans la vue lointaine : des feuilles des deux côtés de la chaussée, de la porte à 300 m et plus, toutes au-dessus de 3,5 m', async () => {
    const { r, e } = await lus, F = sommets(r, /^loin-elysees-feuilles$/), vrai = sommets(e, /^elysees-platanes$/);
    expect(F.length).toBeGreaterThan(900); expect(F.length).toBeLessThan(vrai.length);
    for (const cote of [-1, 1]) {
      const C = F.filter(q => (q.y - Y) * cote > 8);
      expect(C.length, `côté ${cote}`).toBeGreaterThan(300); expect(Math.max(...C.map(q => q.x))).toBeGreaterThan(PORTE[0] - 12); expect(Math.min(...C.map(q => q.x))).toBeLessThan(PORTE[0] - 300);
    }
    expect(F.filter(q => Math.abs(q.y - Y) < 8).length).toBe(0); expect(Math.min(...F.map(q => q.z))).toBeGreaterThan(3.5);
    // les triangles mêmes du vrai rideau : chaque sommet lointain est un sommet du vrai, au centimètre
    const cle = q => [q.x, q.y, q.z].map(v => Math.round(v * 20)).join(' '), V = new Set();
    for (const q of vrai) for (const dx of [-0.03, 0, 0.03]) for (const dy of [-0.03, 0, 0.03]) for (const dz of [-0.03, 0, 0.03]) V.add(cle({ x: q.x + dx, y: q.y + dy, z: q.z + dz }));
    expect(F.filter(q => !V.has(cle(q))).length).toBe(0);
  });
  it('une barrière de chaque côté, d\'un mur à l\'autre de l\'avenue ; rien d\'autre ne barre le passage, les sols se joignent à la porte', async () => {
    const { r, e } = await lus;
    for (const [P, nom, x] of [[r, 'porte-elysees', PORTE[0] - 0.45], [e, 'porte', PORTE[0] + 3.45]]) {
      const S = sommets(P, new RegExp('^' + nom + '$')); expect(S.length, nom).toBeGreaterThan(1000);
      expect(Math.abs(Math.min(...S.map(q => q.y)) - BORDS[0]), nom).toBeLessThan(0.3); expect(Math.abs(Math.max(...S.map(q => q.y)) - BORDS[1]), nom).toBeLessThan(0.3);
      expect(Math.max(...S.map(q => Math.abs(q.x - x))), nom).toBeLessThan(0.4);
    }
    // l'aire du Rond-Point va jusqu'à la porte, à la largeur de celle d'`elysees` ; aucun solide plus long que 1 m en travers
    const b = R.zone.aire.filter(b => b.length === 4 && Math.abs(b[0] - b[2] - PORTE[0]) < 0.01);
    expect(b.length).toBe(1); expect([b[0][1] - b[0][3], b[0][1] + b[0][3]].map(v => +v.toFixed(2))).toEqual(BORDS.map(v => +v.toFixed(2)));
    const travers = [...r.sim.solides, ...e.sim.solides].filter(s => Math.abs(s.x - PORTE[0]) < 9.5 && s.y + s.hh > BORDS[0] && s.y - s.hh < BORDS[1] && Math.max(s.hw, s.hh) > 1);
    expect(travers.map(s => `${s.tag} (${s.x}, ${s.y})`)).toEqual([]);
    const sol = (P, re) => sommets(P, re).filter(q => q.z < 0.2 && q.y > BORDS[0] && q.y < BORDS[1]).map(q => q.x);
    expect(Math.min(...sol(r, /^rondpoint-sol$/))).toBeCloseTo(PORTE[0], 1); expect(Math.max(...sol(e, /^elysees-sol$/))).toBeCloseTo(PORTE[0], 1);
  });
});

const vues = debut => { const r = []; H.scene.traverse(o => { if (o.name.startsWith(debut)) r.push(o.visible); }); return r; };
/** Marche vers chaque point, comme le stick poussé vers lui ; rend les endroits où le joueur n'avance presque pas (un par pas), et relève à chaque pas ce qui est montré. */
async function marcher(s, points, v, voir = () => {}) {
  const retenu = [];
  for (const [x, y] of points) for (let n = 0; Math.hypot(x - s.x, y - s.y) > 0.5; n++) {
    if (n > 60 * 300) throw new Error(`arrêté en (${s.x.toFixed(1)}, ${s.y.toFixed(1)}) vers (${x}, ${y})`);
    const d = Math.hypot(x - s.x, y - s.y), x0 = s.x, y0 = s.y; stepWalker(s, (x - s.x) / d, (y - s.y) / d, { ...DEFAULT_WALKER, speed: v }, [], DT);
    if (n > 60 && Math.hypot(s.x - x0, s.y - y0) < 0.3 * v * DT) retenu.push(`(${s.x.toFixed(1)}, ${s.y.toFixed(1)})`);
    await pas(s); voir(s);
  }
  return retenu;
}
const pieton = async x => { const c = await poser(x, Y, Math.PI, 0, OUVRIR); return makeWalker(c.x, c.y, Math.PI); };

describe('T685, la traversée', () => {
  beforeAll(() => brancher(vi)); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  for (const [nom, y] of VOIES) it(`à pied par ${nom} de x -650 à x -1440 et retour : jamais retenu, la vue lointaine cède au vrai lieu, le repli ne se montre que \`rondpoint\` parti`, async () => {
    const s = await pieton(-650), R_ = { loinSeul: 0, deux: 0, faux: [], sans: 0 };
    const voir = s => {
      const r = zone('rondpoint').vue, e = zone('elysees').vue, loin = vues('zone-rondpoint-loin-elysees'), repli = vues('zone-elysees-repli');
      // les maillages suivent l'état à l'image suivante, soit deux pas du banc (30 images par seconde) : une absence ne compte que si elle dure plus
      R_.sans = r && !e && !(loin.length && loin.every(Boolean)) ? R_.sans + 1 : 0;
      if (r && !e) { R_.loinSeul++; if (R_.sans > 2) R_.faux.push(`vue lointaine absente à x ${s.x.toFixed(0)}`); }
      if (r && e) { R_.deux++; if (loin.some(Boolean)) R_.faux.push(`vue lointaine sur le vrai lieu à x ${s.x.toFixed(0)}`); if (repli.some(Boolean)) R_.faux.push(`repli sur rondpoint à x ${s.x.toFixed(0)}`); }
      if (!e && s.x < PORTE[0] - 1) R_.faux.push(`dans elysees sans lui à x ${s.x.toFixed(0)}`);
      if (!r && s.x > PORTE[0] + 1) R_.faux.push(`dans rondpoint sans lui à x ${s.x.toFixed(0)}`);
    };
    expect((await marcher(s, [[-960, Y], [-984, y], [-1440, y]], 7, voir)).slice(0, 3)).toEqual([]);
    expect(R_.faux.slice(0, 3)).toEqual([]); expect(R_.loinSeul).toBeGreaterThan(600); expect(R_.deux).toBeGreaterThan(300);
    // 30 s au bout de l'avenue : `rondpoint` s'en va (20 s passé 150 m), le repli le remplace
    s.vx = s.vy = 0; for (let i = 0; i < 30 * 60; i++) await pas(s);
    expect(zone('rondpoint').vue).toBe(false); const repli = vues('zone-elysees-repli'); expect(repli.length).toBe(E.zone.repli.length); expect(repli.every(Boolean)).toBe(true);
    R_.faux.length = 0; expect((await marcher(s, [[-984, y], [-960, Y], [-650, Y]], 7, voir)).slice(0, 3)).toEqual([]);
    expect(R_.faux.slice(0, 3)).toEqual([]); expect(zone('rondpoint').vue).toBe(true);
  }, 240000);
  it('témoin : paquet d\'`elysees` lent à venir (15 s), le marcheur est retenu à la barrière puis passe', async () => {
    const s = await pieton(-900); H.reseau = 15;
    try { let devant = 0; const n = await marcher(s, [[-1020, Y]], 7, s => { if (!zone('elysees').vue) devant = Math.min(devant, s.x - PORTE[0]); }); expect(n.length).toBeGreaterThan(200); expect(devant).toBeGreaterThan(-1.5); }
    finally { H.reseau = 0.5; }
  }, 240000);
  for (const v of [8, 14]) it(`en voiture à ${v} m/s, aller puis retour : aucun choc, barrière ouverte à l'arrivée, vitesse tenue à la porte`, async () => {
    const s = await poser(-650, Y, Math.PI, v, OUVRIR), a = await rouler(s, [[-800, Y], [-980, Y], [-1020, Y], [-1200, Y], [-1440, Y]], v, { porte: PORTE });
    expect([a.chocs, a.arrive, a.frein]).toEqual([[], true, 1]); expect(a.vmin).toBeGreaterThan(v * 0.9); expect(a.lieux).toBe(2);
    for (let i = 0; i < 30 * 60; i++) await pas(s);
    Object.assign(s, { h: 0, vx: v, vy: 0, vf: v }); const b = await rouler(s, [[-1200, Y], [-1020, Y], [-980, Y], [-800, Y], [-650, Y]], v, { porte: PORTE });
    expect([b.chocs, b.arrive, b.frein]).toEqual([[], true, 1]); expect(b.vmin).toBeGreaterThan(v * 0.9);
  }, 240000);
});
