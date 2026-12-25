// T303, seconde moitié : les foules (150 spectateurs, 200 personnes d'ambiance) portent sept des huit corps du paquet, dans des
// parts naturelles, sans deux voisins du même corps et des mêmes cheveux, et une personne garde son corps quand elle devient
// un personnage complet près de la caméra. Sans navigateur. T303_MESURE=1 affiche les chiffres.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY } from '@shared/concert';
import { addAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { buildConcertView, type ConcertView } from '../src/concert';
import { FOULE, PARTS, prefere, tenuesFoule, TENUE } from '../src/personnages/foule';
import { PROFILE_COUNT } from '../src/people';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const MESURE = !!process.env.T303_MESURE, dit = (...a: unknown[]) => { if (MESURE) process.stderr.write(a.join(' ') + '\n'); };
const NEAR = 24, c = addAmbient(makeCrowd(), makeProps()), n0 = c.n0 ?? c.n;
const marcheur = (i: number) => i >= n0 && c.loop[i] === 5;
const tn = tenuesFoule(c.n, c.hx, c.hy, marcheur), rang = (nom: string) => FOULE.findIndex(m => m.nom === nom);
/** Paires de personnes à l'arrêt à moins de d mètres l'une de l'autre qui satisfont `meme`. */
const paires = (d: number, meme: (i: number, j: number) => boolean) => { let n = 0, tout = 0; for (let i = 0; i < c.n; i++) for (let j = 0; j < i; j++) { if (marcheur(i) || marcheur(j) || Math.hypot(c.hx[i] - c.hx[j], c.hy[i] - c.hy[j]) >= d) continue; tout++; if (meme(i, j)) n++; } return [n, tout]; };
const cheveux = (i: number) => `${tn.t[i * TENUE + 6]},${tn.t[i * TENUE + 7]},${tn.t[i * TENUE + 8]}`;

describe('sept corps dans les foules (T303)', () => {
  it('les sept corps cuits, dans l\'ordre du paquet, et une part écrite pour chacun', () => {
    expect(FOULE.map(m => m.nom)).toEqual(['h1', 'f1', 'h3', 'f2', 'h4', 'h5', 'f3']);
    expect(Object.keys(PARTS).sort()).toEqual(FOULE.map(m => m.nom).sort());
    for (const m of FOULE) expect(m.niveaux.length, m.nom).toBe(3);
  });
  it('parts : environ un homme fort sur huit, une jupe sur sept, aucun corps sous une personne sur douze ; au concert comme sur la place', () => {
    for (const [nom, de, a] of [['concert', 0, n0], ['place', n0, c.n], ['tous', 0, c.n]] as [string, number, number][]) {
      const n = FOULE.map(() => 0); for (let i = de; i < a; i++) n[tn.modele[i]]++;
      const p = n.map(v => v / (a - de)); dit(nom, a - de, 'personnes :', FOULE.map((m, s) => `${m.nom} ${(100 * p[s]).toFixed(1)} %`).join(', '));
      // mesuré : h4 14,0 % au concert, 11,5 % sur la place, 12,6 % en tout ; f3 14,7 %, 14,0 % et 14,3 % ; le moins porté, h3 au
      // concert, 10,7 %. Sans le quota (QUOTA = 0) : h4 16,7 % et h3 7,3 % au concert, l'essai échoue.
      const tous = nom === 'tous';
      expect(p[rang('h4')], `h4, ${nom}`).toBeGreaterThan(tous ? 0.115 : 0.10); expect(p[rang('h4')], `h4, ${nom}`).toBeLessThan(tous ? 0.135 : 0.15);
      expect(p[rang('f3')], `f3, ${nom}`).toBeGreaterThan(tous ? 0.133 : 0.125); expect(p[rang('f3')], `f3, ${nom}`).toBeLessThan(tous ? 0.153 : 0.16);
      for (const [s, v] of p.entries()) { expect(v, `${FOULE[s].nom}, ${nom}`).toBeGreaterThan(1 / 12); expect(v, `${FOULE[s].nom}, ${nom}`).toBeLessThan(0.19); }
    }
  });
  it('voisins : aucune paire à moins de 1,5 m du même corps et des mêmes cheveux ; quatre fois moins de voisins du même corps que par les parts seules', () => {
    const [memes, tout] = paires(3, (i, j) => tn.modele[i] === tn.modele[j] && cheveux(i) === cheveux(j)), [corps] = paires(3, (i, j) => tn.modele[i] === tn.modele[j]);
    // témoin : le tirage par les parts seules (prefere), sans regarder les voisins
    const [seul] = paires(3, (i, j) => prefere(i) === prefere(j)), [pres] = paires(1.5, (i, j) => tn.modele[i] === tn.modele[j]), [presSeul] = paires(1.5, (i, j) => prefere(i) === prefere(j));
    const [memesPres, toutPres] = paires(1.5, (i, j) => tn.modele[i] === tn.modele[j] && cheveux(i) === cheveux(j));
    dit('à moins de 1,5 m :', toutPres, 'paires, même corps et mêmes cheveux', memesPres);
    dit('paires à moins de 3 m :', tout, '; même corps', corps, '(parts seules', seul + ') ; même corps et mêmes cheveux', memes, '; à moins de 1,5 m, même corps', pres, '(parts seules', presSeul + ')');
    // mesuré : 942 paires à moins de 1,5 m, 26 du même corps (138 par les parts seules, 152 sur `main` avec quatre corps), aucune du
    // même corps et des mêmes cheveux (1 sur `main`) ; 3 059 à moins de 3 m, 350 du même corps (435 par les parts seules, 731 sur
    // `main`), dont 50 des mêmes cheveux (216 sur `main`)
    expect(toutPres).toBeGreaterThan(500); expect(tout).toBeGreaterThan(2000);
    expect(memesPres).toBe(0);
    expect(pres).toBeLessThan(0.25 * presSeul); expect(corps).toBeLessThan(0.85 * seul); expect(memes).toBeLessThan(0.2 * corps);
  });
  describe('de la foule au personnage complet', () => {
    let b: Banc, vue: ConcertView; const cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
    beforeAll(async () => { b = await banc(1 + NEAR + 1); await chargerPaquet(b); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR); });
    it('une personne de chacun des sept corps, à 5 m de la caméra : le même corps du paquet, la même tenue', () => {
      const vus = new Set<number>();
      for (let s = 0; s < FOULE.length; s++) {
        // la première personne d'ambiance à l'arrêt de ce corps
        let i = -1; for (let q = n0; q < c.n && i < 0; q++) if (vue.tenues.modele[q] === s && !marcheur(q) && c.amb.kind[q] !== 1) i = q;
        expect(i, FOULE[s].nom).toBeGreaterThanOrEqual(0);
        const x = specX(c, i), y = specY(c, i); cam.position.set(x + 5, 1.7, -y); cam.lookAt(x, 1.2, -y); cam.updateMatrixWorld();
        for (let k = 0; k < 4; k++) vue.update(100 + s * 10 + k / 60, cam, 150, 100 + s * 10 + k / 60);
        const k = vue.near.indexOf(i); expect(k, `${FOULE[s].nom} en personnage complet`).toBeGreaterThanOrEqual(0);
        const g = b.P.gabarit(1 + k)!; expect(g.pf, FOULE[s].nom).toBe(PROFILE_COUNT + FOULE[s].rang); vus.add(g.pf);
        // le corps lu par les trois niveaux de foule et par la silhouette lointaine est le même rang
        expect(c.pf[i]).toBe(s);
      }
      expect(vus.size).toBe(FOULE.length);
    });
  });
});
