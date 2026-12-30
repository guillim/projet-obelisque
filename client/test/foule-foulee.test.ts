// T120 (B196) : les marcheurs de la foule d'ambiance avancent leur cycle de marche de la longueur de pas de leur corps (modèle et
// carrure depuis T220, l'échelle du corps dans le sens de la marche), plus d'une longueur commune. La vue du concert est construite sans page (banc-pose.ts), la simulation est celle du jeu.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd } from '@shared/concert';
import { addAmbient, stepAmbient, STRIDE } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { buildConcertView, type ConcertView } from '../src/concert';
import { FOULE, fouleeFoule, TENUE } from '../src/personnages/foule';
import { META } from '../src/humans-data';

const NEAR = 4;
let b: Banc, vue: ConcertView;
const c = addAmbient(makeCrowd(), makeProps()), kind = c.amb.kind;
const cam = new THREE.PerspectiveCamera(60, 2, 0.5, 600);
beforeAll(async () => { b = await banc(1 + NEAR); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR); cam.position.set(0, 300, 0); cam.lookAt(0, 0, 0); });

describe('foulée des marcheurs de la foule d\'ambiance (B196)', () => {
  it('le cycle dessiné avance de la longueur de pas du corps, celle du personnage complet', () => {
    const tn = vue.tenues, marcheurs = [...kind.keys()].filter(i => kind[i] === 1), L = new Set<string>();
    expect(marcheurs.length).toBeGreaterThan(20);
    const x0 = marcheurs.map(i => [c.hx[i], c.hy[i]]), tours = marcheurs.map(() => 0), dist = marcheurs.map(() => 0), avant = marcheurs.map(() => -1), arret = marcheurs.map(() => 0);
    let t = 0;
    for (let k = 0; k < 600; k++, t += 1 / 60) {
      stepAmbient(c, 1 / 60); vue.update(t, cam, 0, t);
      marcheurs.forEach((i, j) => {
        const p = vue.pas(i), d = Math.hypot(c.hx[i] - x0[j][0], c.hy[i] - x0[j][1]); x0[j] = [c.hx[i], c.hy[i]];
        // on ne compte que les marcheurs qui n'ont pas cessé de marcher (un demi-tour remet le cycle à celui de la simulation)
        if (c.loop[i] !== 5) arret[j] = 1;
        if (avant[j] >= 0 && !arret[j]) { let dp = p - avant[j]; dp -= Math.round(dp); tours[j] += dp; dist[j] += d; }
        avant[j] = p;
      });
    }
    let vus = 0, pire = 0, loin = 0;
    marcheurs.forEach((i, j) => {
      if (arret[j] || dist[j] < 8) return;
      const l = fouleeFoule(c.pf[i], tn.t[i * TENUE + 11]), mesure = dist[j] / tours[j]; vus++; L.add(l.toFixed(2));
      pire = Math.max(pire, Math.abs(mesure / l - 1));
      if (Math.abs(STRIDE / l - 1) > 0.03) loin++;
    });
    console.log(`B196 : ${vus} marcheurs suivis sur 10 s, écart au pas de leur corps ${(100 * pire).toFixed(2)} %, longueurs de pas ${[...L].sort().join(', ')} m (simulation : ${STRIDE.toFixed(2)} m)`);
    expect(vus).toBeGreaterThan(10);
    expect(pire).toBeLessThan(0.01);
    // la longueur commune de la simulation est hors de la tolérance pour la plupart : le test échoue sur le code d'avant
    expect(loin).toBeGreaterThan(vus / 2);
    expect(L.size).toBeGreaterThan(4);
  });

  it('la longueur de pas est celle que locomotion.ts donne à un personnage complet de même hauteur de bassin', () => {
    const { P } = b, pf = 0, attendu = fouleeFoule(0, 1) / FOULE[0].joints[0][1] * META.profiles[pf].joints[0][1];
    P.look(0, pf, 0x808080); P.entree(0, 0);
    let t = 50, tours = 0, av = 0; const v = 1.15;
    for (let k = 0; k < 600; k++, t += 1 / 60) { P.pose(0, { x: 0, y: k * v / 60, h: Math.PI / 2, phase: 0, speed: v, propre: 1 }, t); let d = P.foulee(0) - av; d -= Math.round(d); tours += d; av = P.foulee(0); }
    const mesure = 599 * v / 60 / tours;
    console.log(`B196 : personnage complet (profil 0) ${mesure.toFixed(3)} m par cycle, formule ${attendu.toFixed(3)} m`);
    // le tirage par personne de locomotion.ts (PAS) est de ±5 %
    expect(Math.abs(mesure / attendu - 1)).toBeLessThan(0.055);
  });
});
