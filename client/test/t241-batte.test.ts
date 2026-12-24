// T241 (B309) : armé du coup de batte de haut. La main gauche monte à vitesse régulière au lieu de partir d'un coup ; la frappe est la même.
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, joueur, type Banc } from './banc-pose';

let b: Banc; beforeAll(async () => { b = await banc(4); });
/** Plus grand pas d'une main (cm par image) entre le départ et 0,45 s. */
const pas = (hz: number, mx: number, e: number) => Math.max(...[0, 1, 2, 4, 7].map(pf => {
  const z = joueur(b, 0, pf, hz, 3.2, t => t < 2 ? { mx } : { mx: 0, gel: true }, t => t > 2 ? { batte: true, batteT: t - 2, batteV: 1 } : { batte: true }).filter(x => x.t > 2 - 1.5 / hz && x.t < 2.45);
  return Math.max(...z.slice(1).map((x, k) => 100 * Math.hypot(x.main[e][0] - z[k].main[e][0], x.main[e][1] - z[k].main[e][1], x.main[e][2] - z[k].main[e][2])));
}));
describe('coup de batte de haut (B309)', () => {
  it('main gauche : au plus 14 cm par image à 120 Hz, debout et en courant ; la main droite, elle, n\'accélère pas', () => {
    const l = [pas(120, 0, 0), pas(120, 1, 0), pas(120, 0, 1)]; console.log('B309 : gauche debout, gauche en course, droite :', l.map(x => x.toFixed(1)).join(', '));
    // avant T241 : 17,8 debout, 17,3 en course, 13,8 à droite
    expect(l[0]).toBeLessThan(14); expect(l[1]).toBeLessThan(14); expect(l[2]).toBeLessThan(14.5);
  });
});
