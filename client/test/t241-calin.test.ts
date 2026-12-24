// T241 (B188) : la peau de l'avant-bras dans les vêtements de l'autre, sur les 25 couples de corps du paquet, et les mêmes contrôles que
// l'étape de navigateur `calin` (etreinte.mjs), joués ici sans page : l'étreinte ne s'est pas ouverte.
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { enlace, pageDe } from './peau-calin';
// @ts-expect-error script de navigateur, sans types
import { etreinte } from './etreinte.mjs';
import S from './etreinte-seuils.json';

let b: Banc;
beforeAll(async () => { b = await banc(10); await chargerPaquet(b); });
describe('étreinte entre corps du paquet (B188)', () => {
  it('l\'avant-bras reste à la surface des vêtements de l\'autre', () => {
    for (let i = 0; i < 10; i++) b.P.look(i, i, 0x808080);
    const place: number[][] = [], par = { dessus: [] as number[], dessous: [] as number[] };
    for (let a = 0; a < 5; a++) for (let c = 0; c < 5; c++) for (const r of enlace(b, a, 5 + c, [0.8, 1.45], 60, 100 + (a * 5 + c) * 10)) { par[r.fond.bras].push(r.fond.prof * 100); if (r.fond.bras === 'dessus') place.push([r.fond.colonne, r.fond.sous, r.fond.coude].map(v => 100 * v)); }
    const moy = (l: number[]) => l.reduce((x, y) => x + y, 0) / l.length;
    console.log(`B188 : dessus ${Math.max(...par.dessus).toFixed(1)} cm au plus, ${moy(par.dessus).toFixed(2)} en moyenne ; dessous ${Math.max(...par.dessous).toFixed(1)} et ${moy(par.dessous).toFixed(2)}`);
    const [colonne, sous, coude] = [0, 1, 2].map(k => moy(place.map(p => p[k]))); console.log(`B188 : main du dessus à ${colonne.toFixed(1)} cm de la colonne, ${sous.toFixed(1)} sous l'épaule, coude ${coude.toFixed(1)} cm en dehors`);
    // avant T241 : 5,7 cm au plus des deux côtés, 2,6 et 1,5 en moyenne
    expect(par.dessus.length + par.dessous.length).toBe(200);
    expect(Math.max(...par.dessus)).toBeLessThan(4.8); expect(moy(par.dessus)).toBeLessThan(1.7); expect(Math.max(...par.dessous)).toBeLessThan(4.8); expect(moy(par.dessous)).toBeLessThan(1);
    // et l'étreinte ne s'ouvre pas pour autant : la main du dessus reste sur l'omoplate, le coude rentré
    // avant T241 : 12,8, 0,7 et 3,7 cm ; premier réglage de T241 : 18,5, 6,7 et 8,6
    expect(colonne).toBeLessThan(16); expect(sous).toBeLessThan(2.5); expect(coude).toBeLessThan(6);
  }, 60000);
  it('paumes sur le dos, coudes pliés, aucun bras devant un visage', async () => {
    const l: [string, boolean][] = []; await etreinte(pageDe(b), (n: string, ok: boolean) => l.push([n, ok]), S);
    // T245 (B513) : toute la liste passe, genoux et vitesse des mains compris (genoux −30 à −32°, mains 10,2 cm par image avant)
    expect(l.length).toBeGreaterThanOrEqual(17); for (const [n, ok] of l) expect.soft(ok, n).toBe(true);
  }, 60000);
});
