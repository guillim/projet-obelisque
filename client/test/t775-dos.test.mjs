// T775 : on va à pied derrière les deux cabines, à portée de lecture de leur feuille. Vrais solides ; la cabine du Grand Prix par le vrai moteur des lieux.
import { describe, expect, it, vi } from 'vitest';

const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false } }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', () => ({ placeLibre: () => true, aSaPlace: () => {} }));
import { ARRET, COURSE, devantPorte, GIVREE, TOUTES_CABINES } from '@shared/passage';
import { DEFAULT_WALKER, makeWalker } from '@shared/walker';
import { STATICS } from '@shared/world';
import { aller, rester } from './lieu/chaine-reelle.mjs';
import { auDos, LIT, peutLire } from '../src/jeu/feuilles-plan';

const V = DEFAULT_WALKER.speed, LOIN = [[-103, -3.4], [-235.6, -62.9], [-301.9, -63.4], [-352.4, -68.1], [-513.4, -96.6]];
/** Point à `s` m du dos (négatif : côté porte) et `l` m de côté. */
const lieu = (i, s, l) => { const c = TOUTES_CABINES[i], u = Math.cos(c.h), v = Math.sin(c.h), d = 0.56 + s; return [c.x - u * d - v * l, c.y - v * d + u * l]; };

describe('derrière les cabines', () => {
  it.each([['de Noël', GIVREE, []], ['du Grand Prix', COURSE, LOIN]])('cabine %s : de la porte au dos en la contournant, puis contre la feuille ; sans elle, on passe au travers', async (_, i, route) => {
    const s = makeWalker(-60, 0, Math.PI), P = devantPorte(TOUTES_CABINES[i], ARRET); await rester(s, 1);
    if (route.length) await aller(s, route, V); else { [s.x, s.y] = [P.x, P.y]; await rester(s, 0.2); }
    // le côté dégagé : à l'opposé des autres cabines
    const cote = [1, -1].find(k => !STATICS.some(q => q.tag === 'cabine' && Math.hypot(q.x - lieu(i, -0.56, 1.6 * k)[0], q.y - lieu(i, -0.56, 1.6 * k)[1]) < 0.9));
    const r = await aller(s, [lieu(i, -2.2, 0), lieu(i, -2, 1.7 * cote), lieu(i, 1, 1.7 * cote), lieu(i, 1.4, 0)], V);
    expect(r.retenu, r.ou).toBe(0); expect(peutLire(i, s.x, s.y, TOUTES_CABINES[i].h, false)).toBe(true);
    const pousser = async () => { await aller(s, [lieu(i, -0.2, 0)], V).catch(() => {}); return auDos(i, s.x, s.y).s; };
    const contre = await pousser(); expect(contre).toBeGreaterThan(0.3); expect(contre).toBeLessThan(LIT.s);
    const k = STATICS.findIndex(q => q.tag === 'cabine' && Math.hypot(q.x - TOUTES_CABINES[i].x, q.y - TOUTES_CABINES[i].y) < 0.01), [q] = STATICS.splice(k, 1);
    try { expect(await pousser()).toBeLessThan(0.3); } finally { STATICS.splice(k, 0, q); }
  }, 120000);
});
