// T1250 : on monte à pied l'escalier et le quai du grand huit, et les marches de la grande roue, sans s'y enfoncer (capture de Paul, 31 déc.) ;
// passants, voitures et montures y sont arrêtés. Sur le vrai paquet du jardin, avec les solides de la foire.
import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { DEFAULT_CAR, makeCar, stepCar } from '@shared/car';
import { M_HUIT, quaiProche, ROUE, solidesFoire } from '@shared/foire';
import { GARE } from '@shared/foire-rail';
import { estPente, hauteurPente, pasRelief, relief } from '@shared/pentes';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { fermerZone, ouvrirZone } from '@shared/world';
import { nomPaquet, ZONES } from '@shared/zones';

const DT = 1 / 60, Z = ZONES.find(z => z.nom === 'tuileries'), txt = fs.readFileSync(new URL('../public/zones/' + nomPaquet(Z), import.meta.url), 'utf8');
const { sim } = lirePaquet(await decompresser(deBase64(txt)), Z, txt.length), S = solidesFoire();
beforeAll(() => ouvrirZone({ ...sim, solides: [...sim.solides, ...S] }, Z.porte));
afterAll(() => fermerZone(Z.nom, Z.porte));
/** Marche `n` pas dans une direction ; `moi` : le joueur (il a une hauteur), sinon un promeneur. */
const marcher = (s, r, dx, dy, n, moi = true) => { let haut = 0; for (let i = 0; i < n; i++) { const x0 = s.x, y0 = s.y; stepWalker(s, dx, dy, DEFAULT_WALKER, [], DT); if (moi) { pasRelief(r, s, x0, y0, false, DT); s.z = r.z; expect(r.air).toBe(false); } haut = Math.max(haut, r.z); } return haut; };
const moi = (x, y) => { const s = makeWalker(x, y, Math.PI / 2); s.z = 0; return s; };
const XM = GARE.x + 6.5;

describe('T1250 : marches de la foire', () => {
  it('la surface suit les marches dessinées, à moins de 17 cm', () => {
    // decor/foire-fixe.ts, `gare` : quatre marches de 30 cm, tous les 32 cm ; `roueFixe` : deux marches de 18 cm, tous les 35 cm
    for (let k = 0; k < 4; k++) expect(Math.abs(hauteurPente(XM, 135.6 - 0.2 - k * 0.32) - (1.45 - 0.3 * (k + 1)))).toBeLessThan(0.17);
    for (let k = 0; k < 2; k++) expect(Math.abs(hauteurPente(ROUE.x, ROUE.y - 2.1 - k * 0.35) - (0.36 - 0.18 * k))).toBeLessThan(0.17);
    expect(hauteurPente(XM + 5, 136.4)).toBe(1.45); expect(hauteurPente(XM, 133.9)).toBe(0); expect(hauteurPente(XM + 3, 135)).toBe(0);
  });
  it('à pied : je monte sur le quai, j’en fais le tour sans tomber, le manège reste proposé, et je redescends', () => {
    const s = moi(XM, 132.5), r = relief(); expect(marcher(s, r, 0, 1, 240)).toBeCloseTo(1.45, 2);
    expect(s.y).toBeGreaterThan(136); expect(s.y).toBeLessThan(137.2); expect(quaiProche(s.x, s.y)).toBe(M_HUIT);
    for (const d of [1, -1]) { marcher(s, r, d, 0, 400); expect(r.z).toBeCloseTo(1.45, 2); expect(Math.abs(s.x - XM)).toBeLessThan(7.5); expect(Math.abs(s.x - XM)).toBeGreaterThan(5.5); }
    for (let i = 0; i < 400 && Math.abs(s.x - XM) > 0.3; i++) marcher(s, r, Math.sign(XM - s.x), 0, 1);
    marcher(s, r, 0, -1, 240); expect(r.z).toBe(0); expect(s.y).toBeLessThan(134);
  });
  it('du sol, on n’entre dans le quai ni par les bouts, ni par la rambarde, ni par le côté de l’escalier', () => {
    for (const [x, y, dx, dy] of [[XM - 9, 136.4, 1, 0], [XM + 9, 136.4, -1, 0], [XM + 5, 133, 0, 1], [XM - 5, 133, 0, 1], [XM + 4, 135, -1, 0]]) { const s = moi(x, y); expect(marcher(s, relief(), dx, dy, 200), `${x} ${y}`).toBe(0); }
  });
  it('un promeneur et une voiture sont arrêtés au pied', () => {
    const p = makeWalker(XM, 132.5, Math.PI / 2); marcher(p, relief(), 0, 1, 240, false); expect(hauteurPente(p.x, p.y)).toBe(0);
    const c = makeCar(XM, 128, Math.PI / 2); for (let i = 0; i < 240; i++) stepCar(c, { steer: 0, throttle: 1, brake: 0, handbrake: false }, DEFAULT_CAR, DT); expect(hauteurPente(c.x, c.y)).toBe(0);
    expect(estPente('foire-marches')).toBe(false);
  });
  it('sur les marches de la grande roue, je monte aussi', () => { const s = moi(ROUE.x, 143.5), r = relief(); expect(marcher(s, r, 0, 1, 200)).toBeGreaterThan(0.17); expect(s.y).toBeLessThan(ROUE.y - 1.9); });
});
