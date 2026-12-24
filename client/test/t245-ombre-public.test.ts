// T245 : l'ombre au sol du public du concert. Le tri (personnages/ombre-public.ts) laisse de côté ceux qui sont debout dans l'ombre de leurs
// voisins, et la vue du concert pose les autres dans la nappe commune (`ombres-personnes`). T245_MESURE=1 affiche les chiffres sans juger.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { makeCrowd } from '@shared/concert';
import { banc } from './banc-pose';
import { buildConcertView } from '../src/concert';
import { posentOmbre } from '../src/personnages/ombre-public';
import { SH } from '../src/soleil';

// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T245_MESURE;
const c = makeCrowd(), n = c.n, o = posentOmbre(c.hx, c.hy, n), gardes = [...o.keys()].filter(i => o[i]);
/** Nombre d'ombres (bandes de 1,7 m de haut, 0,28 m de demi-largeur) qui passent sur un point du sol. */
const couches = (x: number, y: number, qui: number[]) => qui.filter(j => { const dx = x - c.hx[j], dy = y - c.hy[j], a = dx * SH.dx + dy * SH.dy; return a >= 0 && a <= 1.7 * SH.k && Math.abs(dy * SH.dx - dx * SH.dy) < 0.28; }).length;

describe('ombre au sol du public du concert', () => {
  it('chacun pose son ombre ou est debout dans celle des autres, sans empilement', () => {
    const tous = [...o.keys()]; let pire = 0, pireTous = 0, sansRien = 0;
    for (const i of tous) {
      let dans = 0; for (let p = 0; p < 8; p++) { const a = 1.7 * SH.k * (p + 0.5) / 8, x = c.hx[i] + a * SH.dx, y = c.hy[i] + a * SH.dy, k = couches(x, y, gardes); if (k) dans++; pire = Math.max(pire, k); pireTous = Math.max(pireTous, couches(x, y, tous)); }
      if (!o[i] && dans < 0.45 * 8) sansRien++;
    }
    if (MESURE) { console.log(`${gardes.length} ombres pour ${n} spectateurs ; couches au plus ${pire} (${pireTous} si tous) ; sans ombre ni voisin ${sansRien}`); return; }
    expect(sansRien).toBe(0); expect(gardes.length).toBeGreaterThan(n / 4); expect(gardes.length).toBeLessThan(n); expect(pire).toBeLessThan(pireTous);
  });
  it('seul ou loin des autres, on garde toujours son ombre', () => {
    expect([...posentOmbre([0], [0], 1)]).toEqual([1]); expect([...posentOmbre([0, 5, 10], [0, 5, -5], 3)]).toEqual([1, 1, 1]);
    expect([...posentOmbre([0, 0.3 * SH.dx], [0, 0.3 * SH.dy], 2)]).toEqual([1, 0]);
  });
  it('la vue du concert, à 25 m, pose ces ombres-là et pas une de plus', async () => {
    const cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500); let mx = 0, my = 0; for (let i = 0; i < n; i++) { mx += c.hx[i] / n; my += c.hy[i] / n; }
    cam.position.set(mx + 25, 2.9, -my); cam.lookAt(mx, 1.2, -my); cam.updateMatrixWorld();
    // taches dans la nappe avec `montres` spectateurs ; sans aucun, il reste celle de la chanteuse
    const taches = async (montres: number) => {
      const b = await banc(7), vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, 6); vue.quota(0);
      for (let k = 0; k < 3; k++) { vue.update(100 + k / 60, cam, montres, 100 + k / 60); b.P.commit(cam.position.x, cam.position.z, cam); }
      return (b.S.getObjectByName('ombres-personnes') as THREE.InstancedMesh).count;
    };
    const avec = await taches(n), sans = await taches(0);
    if (MESURE) { console.log(`${avec} taches dans la nappe, ${sans} sans public, ${gardes.length} attendues`); return; }
    expect(sans).toBe(1); expect(avec - sans).toBe(gardes.length);
  });
});
