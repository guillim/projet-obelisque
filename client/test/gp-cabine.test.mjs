// T759 : de la place de la Concorde à la cabine du Grand Prix, à pied. Vrai moteur des lieux, vrai catalogue, vraies aires et vrais solides
// (`lieu/chaine-reelle.mjs`). Pas d'écran.
import { describe, expect, it, vi } from 'vitest';

const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false } }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
import { ARRET, CABINE_R, COURSE, devantPorte, HOTE, presPorte, TOUTES_CABINES } from '@shared/passage';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { inWorld, STATICS } from '@shared/world';
import { aller, B, DT, NOMS, rester, vues } from './lieu/chaine-reelle.mjs';

const C = TOUTES_CABINES[COURSE], P = devantPorte(C, ARRET), V = DEFAULT_WALKER.speed;
// par la porte des Champs-Élysées, le bas de l'avenue, puis l'avenue Winston-Churchill
const ALLER = [[-103, -3.4], [-235.6, -62.9], [-301.9, -63.4], [-352.4, -68.1], [-513.4, -96.6], [P.x, P.y]];
const solide = () => STATICS.filter(s => s.tag === 'cabine' && s.x === C.x && s.y === C.y);
/** Pousse droit sur la cabine pendant 3 s, depuis 1,5 m devant sa porte ; rend le plus près qu'on s'en approche. */
const pousser = () => { const d = devantPorte(C, 1.5), w = makeWalker(d.x, d.y, 0); let m = Infinity; for (let i = 0; i < 180; i++) { stepWalker(w, -Math.cos(C.h), -Math.sin(C.h), DEFAULT_WALKER, [], DT); m = Math.min(m, Math.hypot(w.x - C.x, w.y - C.y)); } return m; };

describe('la cabine du Grand Prix, à pied depuis la place', () => {
  it('on marche de la place à sa porte et on en revient, sans saut ni arrêt ; l\'invite paraît devant elle, et là seulement', async () => {
    const s = makeWalker(-60, 0, Math.PI); await rester(s, 1); expect(inWorld(s.x, s.y)).toBe(true);
    let premier = null; B.voir = w => { if (!premier && presPorte(w.x, w.y, COURSE)) premier = Math.hypot(w.x - C.x, w.y - C.y); };
    for (const [points, fin] of [[ALLER, [P.x, P.y]], [[...ALLER].reverse().slice(1).concat([[-60, 0]]), [-60, 0]]]) {
      const r = await aller(s, points, V); expect(r.saut).toBeLessThan(V * DT * 1.05 + 0.01); expect(r.retenu, r.ou).toBe(0); expect(Math.hypot(s.x - fin[0], s.y - fin[1])).toBeLessThan(0.51);
      if (points === ALLER) { expect(NOMS[B.ici]).toBe(HOTE); expect(vues()).toContain(HOTE); expect(presPorte(s.x, s.y, COURSE)).toBe(true); expect(premier).toBeLessThan(2.5); }
    }
    expect(inWorld(s.x, s.y)).toBe(true);
  }, 120000);
  it('son lieu fermé, on n\'y va pas : la marche s\'arrête à la porte des Champs-Élysées', async () => {
    B.bloque = HOTE; const s = makeWalker(-60, 0, Math.PI); await rester(s, 1);
    for (let i = 0; i < 600; i++) stepWalker(s, -1, 0, DEFAULT_WALKER, [], DT);
    expect(s.x).toBeGreaterThan(-112);
  });
  it('solide tant que son lieu est ouvert, partie avec lui ; sans son solide, on la traverse', async () => {
    const s = makeWalker(-60, 0, Math.PI); await rester(s, 1); expect(solide()).toEqual([]);
    await aller(s, ALLER.slice(0, 5), V); expect(solide().length).toBe(1);
    expect(pousser()).toBeGreaterThan(CABINE_R + WALKER_R - 0.05);
    const [q] = solide(), i = STATICS.indexOf(q); STATICS.splice(i, 1);
    try { expect(pousser()).toBeLessThan(0.2); } finally { STATICS.splice(i, 0, q); }
    B.force = true; await rester(makeWalker(-60, -100, 0), 0.1); expect(NOMS[B.ici] ?? 'place').toBe('place'); expect(solide()).toEqual([]);
  }, 120000);
});
