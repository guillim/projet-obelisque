// T1285 : la place de l'Étoile montée par le vrai moteur (zones/zones.ts, vrai paquet), sans navigateur : ce que chaque image dessine vraiment.
import * as THREE from 'three';
import { vi } from 'vitest';
import { ARC } from '@shared/arc';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
// @ts-expect-error : pas de types de Node dans ce projet
import { readFileSync } from 'node:fs';

const texte = (n: string): string => readFileSync(new URL(`../public/zones/${n}`, import.meta.url), 'utf8');
export type Vues = { triangles: number; appels: number };
export interface PlaceArc { mailles: THREE.Mesh[]; image: (x: number, y: number) => Promise<void>; cadrer: () => void; compter: () => Vues }
/** Le paquet de la place tel qu'il est écrit. */
export const paquetArc = async () => { const cat = ZONES.find(z => z.nom === 'etoile')!, s = texte(nomPaquet(cat)); return lirePaquet(await decompresser(deBase64(s)), cat, s.length); };
/** Monte la place, mon joueur au pied de l'Arc ; `compter` recadre pour la caméra telle qu'elle est. L'appelant défait ses remplaçants (`vi.unstubAllGlobals`, `vi.restoreAllMocks`). */
export async function placeArc(camera: THREE.PerspectiveCamera): Promise<PlaceArc> {
  const Z = await import('../src/zones/zones'), scene = new THREE.Scene(), cat = ZONES.find(z => z.nom === 'etoile')!, rang = ZONES.indexOf(cat);
  const q = await paquetArc(), noms = new Set<string>(['vcMetal']);
  for (const m of q.mats) noms.add(m.base); for (const m of [...q.mailles, ...q.inst]) if (m.mat) noms.add(m.mat);
  const lot = (nom: string, m = new THREE.MeshLambertMaterial()) => { const o = new THREE.InstancedMesh(new THREE.BufferGeometry(), m, 1); o.name = nom; scene.add(o); return o; };
  for (const n of noms) { const m = new THREE.MeshLambertMaterial(); m.name = n; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), m)); lot('', m); }
  for (const n of ['t36-bois-loin', 't250-voute', 't141-cartes', 't212-ecrans', 't321-affiches']) lot(n);
  lot('t36-bois').userData.arbre = { pied: () => 1, carreau: () => new THREE.BufferGeometry(), massif: (m: THREE.Matrix4, x: number, y: number, hs: number, hx: number) => m.makeScale(hx, hs, hx).setPosition(x, 0, -y) };
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/', createElement: () => ({ style: {}, getContext: () => null }) });
  vi.stubGlobal('fetch', async (u: string) => new Response(texte(u.split('/').pop()!))); vi.stubGlobal('DecompressionStream', undefined);
  vi.stubGlobal('createImageBitmap', async () => ({ width: 4, height: 4, close() {} }));
  let t = 0, heure = 0; vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.01, t * 1000)));
  Z.brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera, veille: () => {} } as never); Z.garderZones(['etoile']);
  const etat = () => Z.etatZones()[rang] as unknown as { vue: boolean; etat: string; raison: string };
  const image = async (x: number, y: number) => { t += 1 / 60; Z.pasZones(t, x, y, 0, 0, true, false, [], Infinity); camera.position.set(x, 2, -y); Z.imageZones(false); await new Promise(r => setTimeout(r, 0)); };
  for (let i = 0; i < 20000 && !etat().vue; i++) await image(ARC.x + 30, ARC.y); if (!etat().vue) throw new Error(JSON.stringify(etat()));
  const mailles: THREE.Mesh[] = []; scene.traverse(o => { if ((o as THREE.Mesh).isMesh && /^zone-etoile-/.test(o.name)) mailles.push(o as THREE.Mesh); }); scene.updateMatrixWorld(true);
  const F = new THREE.Frustum(), M = new THREE.Matrix4(), cadrer = () => { Z.cadrerZones(); scene.updateMatrixWorld(); };
  return { mailles, image, cadrer, compter() {
    cadrer(); F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert())); let triangles = 0, appels = 0;
    for (const o of mailles) {
      if (!o.visible || o.frustumCulled && !F.intersectsObject(o)) continue;
      const g = o.geometry, n = Math.min(g.drawRange.count, (g.index ?? g.attributes.position).count - g.drawRange.start) / 3 * (o instanceof THREE.InstancedMesh ? o.count : 1); if (n > 0) { triangles += n; appels++; }
    }
    return { triangles, appels };
  } };
}
