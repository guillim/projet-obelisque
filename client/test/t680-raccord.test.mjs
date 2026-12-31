// T680 : la porte des Champs-Élysées vers le Rond-Point (`champs` → `rondpoint`, x -600), jouée avec le vrai moteur, le vrai catalogue
// et les vraies aires et solides des deux paquets (maillages réduits à un triangle, `lieu/chaine-reelle.mjs`). Pas d'écran.
import { describe, expect, it, vi } from 'vitest';

const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false } }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));

import { makeCar, stepCar } from '@shared/car';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { ZONES } from '@shared/zones';
import { car as REGLAGE } from '../src/tuning';
import { charger } from './lieu/index.mjs';
import { aller, B, DT, dessine, paquetDe, pas, rang, rester, souffler, toutes, vues } from './lieu/chaine-reelle.mjs';

const C = rang('champs'), R = rang('rondpoint'), PORTE = ZONES[R], GORGE = 11;
// T684 : la porte entière, chaussée et promenades (`style.porte_large` de la fiche du Rond-Point), et une ligne droite par trottoir et par allée,
// à l'écart du mobilier : bords des promenades, leurs axes au relevé (y -24 et 22,3), les deux trottoirs de la chaussée
const LARGE = [-40, 37], LIGNES = [-37, -24, -19, 11.5, 22.3, 35], DEHORS = [-45, 42];
// l'axe de l'avenue : du bout est des Champs (44 m passé les lisses de la place ; le trajet de T684 part, lui, de la place) au bout ouest
// du Rond-Point, dont l'aire finit à x -993,75
const ALLER = [[-590, -3], [-640, -3], [-988, -3]], RETOUR = [[-640, -3], [-590, -3], [-150, -3.3]];
/** Les Champs ouverts depuis la place, puis le joueur posé dans l'avenue. */
async function avenue(x = -150) { const s = makeWalker(-60, -3.3, Math.PI); await rester(s, 3); s.x = x; s.y = -3.3; await rester(s, 0.5); return s; }
/** La barrière des Champs devant le Rond-Point est-elle dessinée ? */
const dessineBarriere = () => dessine('zone-champs-porte-rondpoint');
/** Les x (repère du jeu) des sommets des maillages du paquet dont le nom commence par un des `debuts`. */
const xs = (p, ...debuts) => p.mailles.filter(m => !m.modele && debuts.some(d => m.nom.startsWith(d))).flatMap(m => { const a = m.att.position.a, r = []; for (let i = 0; i < a.length; i += 3) r.push(a[i]); return r; });
/** À chaque image du trajet : chaque lieu est là, ou son image, jamais les deux ni aucune. */
function surveiller(s, faux, rangs) {
  B.voir = () => {
    rangs.add(B.ici); const V = vues(), dire = m => faux.add(`${m} (x ${Math.round(s.x / 10) * 10})`);
    if (V.includes('champs') && toutes('champs', 'loin-rondpoint') !== +!V.includes('rondpoint')) dire('Rond-Point vu des Champs');
    if (V.includes('rondpoint') && toutes('rondpoint', 'repli') !== +!V.includes('champs')) dire('Champs vus du Rond-Point');
  };
}

describe('T680 : des Champs-Élysées au Rond-Point', () => {
  it('le Rond-Point est dans le jeu, enfant des Champs, sa porte à x -600', () => {
    expect(R).toBeGreaterThan(C); expect(PORTE.parent).toBe('champs'); expect([PORTE.x, PORTE.y, PORTE.nx, PORTE.ny]).toEqual([-600, -3, -1, 0]);
  });

  it('les deux sols s’arrêtent à la porte, la vue lointaine de chacun commence où l’autre finit (témoin : les paquets d’avant, sol jusqu’à x -606 et -599)', async () => {
    const c = (await charger('champs')).paquet, r = (await charger('rondpoint')).paquet, AU_SOL = n => [`${n}-sol`, `${n}-bordures`, `${n}-peinture`];
    // T688 : au sud du cadre de `rondpoint` (y -130) lui ne dessine rien : le sol des Champs y continue jusqu'à leur cadre (x -606), et nulle part ailleurs
    const SUD = -130, auSol = c.mailles.filter(m => AU_SOL('champs').includes(m.nom)).flatMap(m => { const p = m.att.position.a; return Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3], -p[i * 3 + 2]]); });
    expect(Math.min(...auSol.filter(q => q[1] > SUD + 0.005).map(q => q[0]))).toBeCloseTo(PORTE.x, 2); expect(Math.max(...auSol.filter(q => q[0] < PORTE.x - 0.005).map(q => q[1]))).toBeCloseTo(SUD, 2);
    expect(Math.min(...auSol.map(q => q[0]))).toBeCloseTo(-606, 2); expect(Math.max(...xs(r, ...AU_SOL('rondpoint')))).toBeCloseTo(PORTE.x, 2);
    expect(Math.max(...xs(c, 'loin-rondpoint-sol'))).toBeCloseTo(PORTE.x, 2); expect(Math.min(...xs(r, 'repli-sol'))).toBeCloseTo(PORTE.x, 2);
    // le théâtre Marigny (x -722 à -600) est dessiné par les Champs : il est dans leur image, sinon il disparaîtrait du Rond-Point avec eux (témoin : image prise à l'est de la porte seulement)
    expect(Math.min(...xs(c, 'champs-pierre'))).toBeLessThan(-700); expect(Math.min(...xs(r, 'repli-volumes'))).toBeLessThan(-660);
  });

  it('la barrière des Champs est 0,45 m passé leur bord, large comme la porte ; plus aucun solide en travers de l’avenue (témoin : les bacs de la v7)', async () => {
    const c = (await charger('champs')).paquet, b = c.mailles.find(m => m.nom === 'porte-rondpoint').att.position.a; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < b.length; i += 3) { x0 = Math.min(x0, b[i]); x1 = Math.max(x1, b[i]); y0 = Math.min(y0, -b[i + 2]); y1 = Math.max(y1, -b[i + 2]); }
    expect(x0).toBeGreaterThan(PORTE.x - 0.85); expect(x1).toBeLessThan(PORTE.x - 0.05); expect(y0).toBeCloseTo(LARGE[0], 0); expect(y1).toBeCloseTo(LARGE[1], 0);
    // dans la gorge, à moins de 4 m du bord : ni bac, ni rien sur la chaussée (un réverbère et un banc restent sur le trottoir sud, y < -11)
    const dans = c.sim.solides.filter(q => q.x - q.hw < PORTE.x + 4 && q.x + q.hw > PORTE.x - 2 && q.y + q.hh > PORTE.y - GORGE && q.y - q.hh < PORTE.y + GORGE);
    expect(dans.filter(q => q.tag === 'zone-jardiniere' || q.y + q.hh > -11).map(q => q.tag)).toEqual([]);
    // T684 : sur toute la porte, plus un bac ni une haie en travers (témoin : la v8, fermée hors des 22 m de chaussée)
    expect(c.sim.solides.filter(q => q.tag === 'zone-jardiniere' && q.x + q.hw > PORTE.x - 2 && q.x - q.hw < PORTE.x + 4 && q.y + q.hh > LARGE[0] && q.y - q.hh < LARGE[1]).length).toBe(0);
    // hors de la porte, le bord ouest reste fermé par quelque chose de solide ou par le bord de l'aire : l'aire des Champs ne dépasse pas x -600
    expect(Math.min(...ZONES[C].aire.filter(a => a.length === 4).map(a => a[0] - a[2]))).toBeGreaterThanOrEqual(PORTE.x - 1);
  });

  it('chaque pièce qui tient la place du voisin est nommée au catalogue, sinon elle resterait sur le vrai lieu', () => {
    const loin = paquetDe('champs').mailles.map(m => m.nom).filter(n => n.startsWith('loin-rondpoint')); expect(loin.length).toBe(5);
    for (const n of loin) expect(PORTE.remplace, n).toContain(`zone-champs-${n}`);
    const d = paquetDe('rondpoint'), repli = [...d.mailles, ...d.inst].map(m => m.nom).filter(n => n.startsWith('repli')); expect(repli.length).toBe(5);
    expect([...PORTE.repli].sort()).toEqual(repli.sort());
    // le lointain de la place, dans le cadre de l'un, se cache aussi quand c'est l'autre qu'on voit
    for (const n of ['loin', 'massifs', 'chaussee']) { expect(ZONES[C].remplace).toContain(`rondpoint-${n}`); expect(PORTE.remplace).toContain(`champs-${n}`); }
  });

  it('à pied du bout est des Champs au bout du Rond-Point et retour : rien n’arrête, deux lieux au plus, chaque lieu ou son image à chaque pas', async () => {
    const s = await avenue(), faux = new Set(), rangs = new Set(); surveiller(s, faux, rangs);
    for (const [P, v] of [[ALLER, 12], [RETOUR, 12]]) { const r = await aller(s, P, v); expect(r.saut).toBeLessThan(v * DT * 1.05 + 0.01); expect(r.retenu, r.ou).toBeLessThan(5); expect(vues().length).toBeLessThanOrEqual(2); if (P === ALLER) { expect(s.x).toBeLessThan(-987); expect(B.ici).toBe(R); } }
    B.voir = null; expect(s.x).toBeGreaterThan(-151); expect(B.ici).toBe(C); expect([...rangs].sort((a, b) => a - b)).toEqual([C, R].sort((a, b) => a - b));
    expect([...faux].slice(0, 3)).toEqual([]); expect(B.retraits).toEqual([]);
  }, 120000);

  it('au pas d’un marcheur (1,6 m/s), de 40 m avant la porte à 40 m après et retour : pas un pas retenu', async () => {
    const s = await avenue(-560); await rester(s, 3);
    for (const P of [[[-640, -3]], [[-560, -3]]]) { const r = await aller(s, P, 1.6); expect(r.retenu, r.ou).toBe(0); }
    // de biais, d'un bord à l'autre de la gorge
    for (const P of [[[-590, -3 - GORGE + 1]], [[-615, -3 + GORGE - 1]], [[-590, -3 + GORGE - 1]], [[-615, -3 - GORGE + 1]]]) { const r = await aller(s, P, 6); expect(r.retenu, r.ou).toBeLessThan(5); }
  }, 120000);

  it('témoin : paquet du Rond-Point refusé, la barrière tient le marcheur à la porte ; rendu, il passe en moins d’une minute', async () => {
    const s = await avenue(-520); B.bloque = 'rondpoint';
    for (let i = 0; i < 20 / DT; i++) { stepWalker(s, -1, 0, { ...DEFAULT_WALKER, speed: 6 }, [], DT); pas(s); if (i % 4 === 0) await souffler(); }
    expect(s.x).toBeGreaterThan(PORTE.x - 1.5); expect(s.x).toBeLessThan(PORTE.x + 3); expect(vues()).toEqual(['champs']); expect(toutes('champs', 'loin-rondpoint')).toBe(1);
    B.bloque = ''; let n = 0;
    for (; s.x > -620 && n < 60 / DT; n++) { stepWalker(s, -1, 0, { ...DEFAULT_WALKER, speed: 6 }, [], DT); pas(s); if (n % 4 === 0) await souffler(); }
    expect(s.x).toBeLessThanOrEqual(-620); expect(vues().sort()).toEqual(['champs', 'rondpoint']); expect(toutes('champs', 'loin-rondpoint')).toBe(0);
  }, 120000);

  it('T684, à pied depuis la place : les lisses levées, puis tout droit par chaque trottoir et chaque allée jusqu’au Rond-Point, aller et retour', async () => {
    // de la place même : les Champs s'ouvrent, leurs lisses se lèvent, on passe à pied sous celle du nord (y -1,2) ; dans l'axe exact (y -3,3) l'îlot
    // entre les deux lisses arrête : c'est lui, et non les lisses, qui retenait le banc de T680
    const s = makeWalker(-60, -3.3, Math.PI); await rester(s, 3); const r0 = await aller(s, [[-100, -1.2], [-125, -1.2], [-560, -3]], 12); expect(r0.retenu, r0.ou).toBeLessThan(5); expect(B.ici).toBe(C); await rester(s, 3);
    const droit = async (x, y, v) => { let ecart = 0, n = 0, lent = 0; for (; Math.abs(s.x - x) > 0.3 && n < 40 / DT; n++) { const x0 = s.x; stepWalker(s, Math.sign(x - s.x), 0, { ...DEFAULT_WALKER, speed: v }, [], DT); ecart = Math.max(ecart, Math.abs(s.y - y)); if (n > 30 && Math.abs(s.x - x0) < 0.5 * v * DT) lent++; pas(s); if (n % 4 === 0) await souffler(); } return { ecart, lent, x: s.x }; };
    // chaque ligne visée, décalée au plus de 3 m pour passer à 0,8 m de tout solide des deux paquets (arbres d'alignement, bancs, potelets)
    const S = [...paquetDe('champs').sim.solides, ...paquetDe('rondpoint').sim.solides].filter(q => q.x > -629 && q.x < -581), libre = y => S.every(q => Math.abs(q.y - y) > Math.max(q.hw ?? q.r, q.hh ?? q.r) + 0.8);
    const pres = y0 => { for (let d = 0; d <= 3; d += 0.25) for (const y of [y0 + d, y0 - d]) if (y > LARGE[0] + 1 && y < LARGE[1] - 1 && libre(y)) return y; throw new Error(`aucune ligne libre près de y ${y0}`); };
    for (const y of LIGNES.map(pres)) {
      await aller(s, [[-585, y]], 6); await rester(s, 0.2); s.y = y;
      const a = await droit(-625, y, 1.6); expect(a.x, `aller y ${y}`).toBeLessThan(-624.5); expect(a.ecart, `aller y ${y}`).toBeLessThan(0.01); expect(a.lent, `aller y ${y}`).toBe(0); expect(B.ici).toBe(R);
      const b = await droit(-585, y, 1.6); expect(b.x, `retour y ${y}`).toBeGreaterThan(-585.5); expect(b.ecart, `retour y ${y}`).toBeLessThan(0.01); expect(b.lent, `retour y ${y}`).toBe(0); expect(B.ici).toBe(C);
    }
    // témoin : hors de la porte (haie des Champs, muret du Rond-Point), le même marcheur est arrêté au bord
    for (const y of DEHORS) { await aller(s, [[-590, y]], 6); await rester(s, 0.2); const a = await droit(-625, y, 1.6); expect(a.x, `dehors y ${y}`).toBeGreaterThan(PORTE.x - 1); expect(B.ici).toBe(C); }
    // retour à la place par les lisses
    const r1 = await aller(s, [[-560, -3], [-125, -5.4], [-100, -5.4], [-60, -3.3]], 12); expect(r1.retenu, r1.ou).toBeLessThan(5); expect(B.ici).toBe(-1); expect(vues().length).toBeLessThanOrEqual(2);
  }, 240000);

  it('T684, témoin : Rond-Point refusé, la barrière tient aussi sur les promenades ; rendu, on y passe', async () => {
    const s = await avenue(-520); B.bloque = 'rondpoint';
    for (const y of [LIGNES[0], LIGNES[4]]) {
      await aller(s, [[-585, y]], 6);
      for (let i = 0; i < 15 / DT; i++) { stepWalker(s, -1, 0, { ...DEFAULT_WALKER, speed: 6 }, [], DT); pas(s); if (i % 4 === 0) await souffler(); }
      expect(s.x, `y ${y}`).toBeGreaterThan(PORTE.x - 1.5); expect(s.x, `y ${y}`).toBeLessThan(PORTE.x + 3); expect(vues()).toEqual(['champs']); expect(dessineBarriere()).toBe(true);
    }
    B.bloque = ''; let n = 0;
    for (; s.x > -620 && n < 60 / DT; n++) { stepWalker(s, -1, 0, { ...DEFAULT_WALKER, speed: 6 }, [], DT); pas(s); if (n % 4 === 0) await souffler(); }
    expect(s.x).toBeLessThanOrEqual(-620); expect(vues().sort()).toEqual(['champs', 'rondpoint']);
  }, 120000);

  it('en voiture du bout est des Champs au bout du Rond-Point et retour, pleins gaz : aucun choc, elle reste dans l’axe, les deux portes franchies', async () => {
    const faux = new Set(), rangs = new Set(); await avenue();
    for (const [x0, h, fin] of [[-150, Math.PI, x => x < -960], [-975, 0, x => x > -170]]) {
      const c = makeCar(x0, -3.3, h); await rester(c, 1); surveiller(c, faux, rangs); let n = 0, choc = 0, travers = 0, vite = 0;
      for (; !fin(c.x) && n < 90 / DT; n++) {
        const reste = h ? c.x + 960 : -170 - c.x, v = Math.hypot(c.vx, c.vy), frein = v * v / 14 > reste;
        stepCar(c, { steer: 0, throttle: frein ? 0 : 1, brake: frein ? 1 : 0, handbrake: false }, REGLAGE, DT); choc = Math.max(choc, c.hit); travers = Math.max(travers, Math.abs(c.y + 3.3)); vite = Math.max(vite, v); pas(c); if (n % 4 === 0) await souffler();
      }
      B.voir = null; expect(fin(c.x), `arrêtée à x ${c.x.toFixed(1)}`).toBe(true); expect(choc).toBe(0); expect(travers).toBeLessThan(0.5); expect(vite).toBeGreaterThan(25); expect(vues().length).toBeLessThanOrEqual(2);
    }
    expect([...rangs].sort((a, b) => a - b)).toEqual([C, R].sort((a, b) => a - b)); expect([...faux].slice(0, 3)).toEqual([]);
  }, 120000);
});
