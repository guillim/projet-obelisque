// T1226 : comme alloc-nuit.test.ts, où la jauge a son témoin ; le dessin des pigeons ne crée aucun objet par image, un maillage ou les deux.
import './faux-page';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeFlocks } from '@shared/pigeons';
import { dessinerPigeons } from '../src/pigeons-dessin';
import { objets } from './jauge-alloc';

// Seuil : moins d'un objet par image en moyenne (le profileur et le banc en créent quelques-uns par série, pas par appel).
const SEUIL = 1;

function scene() {
  const sc = new THREE.Scene(), { flocks, off } = makeFlocks(), dessin = dessinerPigeons(sc, flocks, off), f = flocks[0], cam = new THREE.PerspectiveCamera();
  const leger = sc.getObjectByName('pigeons') as THREE.InstancedMesh, pres = sc.getObjectByName('pigeons-pres') as THREE.InstancedMesh;
  const envois = [leger, pres].flatMap(m => [m.instanceMatrix, m.geometry.getAttribute('aVie') as THREE.BufferAttribute]);
  /** Une image, la caméra à d m du centre de la volée ; puis ce que fait three de chaque envoi (WebGLAttributes, updateBuffer). */
  const image = (d: number, t: number): void => {
    cam.position.set(f.a[0] + d, f.ga + 1, -f.a[1]); dessin.debut(cam, 900, 900); dessin.volee(f, t); dessin.fin();
    for (let k = 0; k < 4; k++) envois[k].clearUpdateRanges();
  };
  return { f, leger, pres, envois, image, dessin, cam };
}

describe('le dessin des pigeons', () => {
  it('n’alloue rien par image : volée au loin, à cheval sur la bascule, en vol', () => {
    for (const [nom, d, vol] of [['au loin', 30, 0], ['à cheval', 13, 0], ['en vol', 25, 1]] as [string, number, number][]) {
      const s = scene(); let t = 100, n = 0; s.image(d, t);
      if (d === 13) { expect(s.leger.count).toBeGreaterThan(0); expect(s.pres.count).toBeGreaterThan(0); }
      const o = objets(() => { t += 1 / 60; if (vol) s.f.t0 = t - 0.2 - (n++ % 180) / 60; s.image(d, t); });
      console.log(`pigeons ${nom} : ${o.parAppel.toFixed(2)} objets par image (${o.ou})`);
      expect(o.parAppel, nom).toBeLessThan(SEUIL);
    }
  });
  it('seuls les oiseaux dessinés partent à la carte graphique, image après image', () => {
    const s = scene();
    for (const d of [30, 13, 5, 30, 13]) {
      s.image(d, 100); const v = s.envois.map(a => a.version);
      // `image` a fini comme three, en vidant les listes : l'image suivante doit redemander ses oiseaux, et eux seuls
      s.cam.position.set(s.f.a[0] + d, s.f.ga + 1, -s.f.a[1]); s.dessin.debut(s.cam, 900, 900); s.dessin.volee(s.f, 100.02); s.dessin.fin();
      expect(s.leger.count + s.pres.count).toBe(s.f.n);
      s.envois.forEach((a, j) => { const n = (j < 2 ? s.leger : s.pres).count; expect(a.version - v[j]).toBe(n ? 1 : 0); if (n) expect(a.updateRanges).toEqual([{ start: 0, count: n * a.itemSize }]); });
    }
  });
});
