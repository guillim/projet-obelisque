// T241 (B308) : coup de pied parti dans les dixièmes de seconde qui suivent un demi-tour en pleine course ; les mains rejoignent la garde sans
// saut, et les jambes frappent comme avant (l'entrée plus lente ne vaut que pour le haut du corps).
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, joueur, type Banc } from './banc-pose';

let b: Banc; beforeAll(async () => { b = await banc(4); });
const T = 2.5;
describe('coup de pied après un demi-tour (B308)', () => {
  it('mains : au plus 14 cm par image à 60 Hz, sur les dix profils et les trois coups', () => {
    let pire = 0, debout = 0; const l: number[] = [];
    for (const act of [7, 13, 14]) for (let pf = 0; pf < 10; pf++) {
      const pic = (o: { t: number; mains: number }[]) => 100 * Math.max(...o.filter(x => x.t > T && x.t < T + 0.9).map(x => x.mains));
      debout = Math.max(debout, pic(joueur(b, 1, pf, 60, 3.5, t => t < T ? { mx: 0 } : { mx: 0, gel: true }, t => t > T ? { act, actT: t - T } : {})));
      for (const d of [0.1, 0.2, 0.3, 0.4]) l.push(pic(joueur(b, 0, pf, 60, 3.5, t => t < T - d ? { mx: 1 } : t < T ? { mx: -1 } : { mx: 0, gel: true }, t => t > T ? { act, actT: t - T } : {})));
    }
    pire = Math.max(...l); const moy = l.reduce((x, y) => x + y, 0) / l.length;
    console.log(`B308 : ${pire.toFixed(1)} cm au plus, ${moy.toFixed(1)} en moyenne ; debout ${debout.toFixed(1)}`);
    // avant T241 : 18,2 au plus, 13,1 en moyenne
    expect(pire).toBeLessThan(14); expect(moy).toBeLessThan(11);
  }, 30000);
});
