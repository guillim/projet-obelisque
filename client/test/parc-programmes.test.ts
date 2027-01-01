// T1397 : le Parc des Princes ne lie aucun programme. Ses matières sont des copies de trois matières du décor déjà liées au chargement
// (`PRETES`, decor/outils.ts) ; le jeu est chargé sans navigateur (faux-page.ts), puis le stade est compilé sur la même carte.
import { PROGRAMMES } from './faux-page';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { SITE } from '@shared/match-types';

let M: typeof import('../src/jeu/monde'), O: typeof import('../src/decor/outils'), r: THREE.WebGLRenderer, debut = 0;
beforeAll(async () => {
  M = await import('../src/jeu/monde'); O = await import('../src/decor/outils'); const D = await import('../src/decor/devant');
  await import('../src/jeu/crochets'); M.world.hater(); PROGRAMMES.length = 0;
  r = new THREE.WebGLRenderer({ canvas: document.createElement('canvas') }); r.shadowMap.enabled = M.renderer.shadowMap.enabled; r.shadowMap.type = M.renderer.shadowMap.type; r.toneMapping = M.renderer.toneMapping;
  D.inscrire(M.scene); D.avecTrame(true, () => { r.compile(M.scene, M.camera); }); r.compile(M.scene, M.camera); debut = PROGRAMMES.length;
}, 120000);

const carre = (couleurs: boolean) => { const g = new THREE.PlaneGeometry(1, 1); if (couleurs) { g.deleteAttribute('normal'); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(12), 3, true)); } return g; };
it('les trois matières prêtées, avec une autre image : aucun programme de plus', () => {
  expect(debut).toBeGreaterThan(90); expect(Object.keys(O.PRETES).sort()).toEqual(['carte', 'grille', 'plat']);
  for (const nom of ['plat', 'carte', 'grille'] as const) for (const ombre of [false, true]) {
    const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(carre(nom === 'plat'), O.preter(nom, t)); m.receiveShadow = ombre; M.scene.add(m); r.compile(m, M.camera, M.scene); M.scene.remove(m);
    expect(PROGRAMMES.length - debut, nom).toBe(0);
  }
});
it('le stade entier, monté depuis son paquet : aucun programme de plus', async () => {
  const P = await import('../src/decor/parc'), p = await P.lireParc(readFileSync(new URL(`../public/match/${P.PARC.FICHIER}`, import.meta.url), 'latin1')); let parc = null; while (!parc) parc = P.monterParc(p, 50);
  // les brins des plans rapprochés compris : montrés devant la caméra
  const c = M.camera.clone(); c.position.set(SITE.x, 1, -SITE.y + 2); (await import('../src/decor/parc-pelouse')).herbeDePres(c, 0, 0); const b = parc.groupe.getObjectByName('parc-brins') as THREE.InstancedMesh; expect(b.visible && b.count > 100).toBe(true);
  M.scene.add(parc.groupe); r.compile(parc.groupe, M.camera, M.scene); expect(parc.groupe.children.length).toBeGreaterThan(10); parc.liberer(); expect(PROGRAMMES.length - debut).toBe(0);
});
it('contrôle : une matière du même genre mais non prêtée en lie un, et le compte le voit', () => {
  const m = new THREE.Mesh(carre(true), new THREE.MeshLambertMaterial({ vertexColors: true, map: new THREE.DataTexture(new Uint8Array(4), 1, 1) }));
  M.scene.add(m); r.compile(m, M.camera, M.scene); M.scene.remove(m); expect(PROGRAMMES.length - debut).toBe(1);
});
