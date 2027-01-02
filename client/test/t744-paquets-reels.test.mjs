// T744 : les vrais paquets de la rue du Havre, lieu, devantures et métier, lus et montés par le vrai moteur (t744-reprises-hd.test.mjs : paquets d'essai).
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { brancherZones, etatZones, imageZones, pasZones, viserZones } from '../src/zones/zones';

const K = ZONES.findIndex(z => z.nom === 'havre'), TOUTES = ZONES[K].pres, LOIN = 'mcdonard', FICHES = TOUTES.filter(p => p.cle !== LOIN), texte = nom => readFileSync(new URL(`../public/zones/${nom}`, import.meta.url), 'utf8');
const scene = new THREE.Scene(), demandes = [], images = [], textures = new Set(), camera = new THREE.PerspectiveCamera(140);
let t = 0, heure = 0;
beforeAll(async () => {
  // les matériaux de la place que ces paquets citent
  const noms = new Set(); for (const c of [ZONES[K], ...FICHES.map(p => paquetPres('havre', p)), ...[...new Set(FICHES.flatMap(p => p.metier ?? []))].map(paquetMetier)]) {
    const s = texte(nomPaquet(c)), q = lirePaquet(await decompresser(deBase64(s)), c, s.length); for (const m of q.mats) noms.add(m.base); for (const m of [...q.mailles, ...q.inst ?? []]) if (m.mat) noms.add(m.mat);
  }
  for (const n of noms) { const m = new THREE.MeshLambertMaterial(); m.name = n; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), m), new THREE.InstancedMesh(new THREE.BufferGeometry(), m, 1)); }
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
  vi.stubGlobal('fetch', async u => { const nom = u.split('/').pop(); demandes.push(nom); return new Response(texte(nom)); });
  vi.stubGlobal('DecompressionStream', undefined);
  vi.stubGlobal('createImageBitmap', async () => { const b = { width: 4, height: 4, n: 0, close() { b.n++; } }; images.push(b); return b; });
  vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.01, t * 1000)));
  brancherZones({ scene, renderer: { initTexture(x) { textures.add(x); }, compileAsync: async () => {} }, camera, veille: () => {} });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('les trois devantures voisines se chargent, se montent et se montrent ensemble, dans les 24 Mio', async () => {
  const E = () => etatZones()[K], ici = FICHES.find(p => p.cle === 'marceau'), x = ici.x + 4 * ici.nx, y = ici.y + 4 * ici.ny;
  const jusqua = async f => { for (let i = 0; i < 3000 && !f(); i++) { t += 1 / 60; pasZones(t, x, y, 0, 0, true, false, [], Infinity); camera.position.set(x, 2, -y); scene.updateMatrixWorld(); imageZones(false); await new Promise(r => setImmediate(r)); } };
  viserZones(K, -1); await jusqua(() => E().vue); expect(E().raison).toBe(''); expect(E().vue).toBe(true); images.length = 0;
  await jusqua(() => FICHES.every(f => E().pres.find(p => p.cle === f.cle).montree)); expect(E().pres.map(p => [p.cle, p.montree, p.raison])).toEqual(TOUTES.map(p => [p.cle, p.cle !== LOIN, '']));
  // le 119 (T1397) est à 117 m de là : ni demandé, ni montré
  expect(demandes).not.toContain(nomPaquet(paquetPres('havre', TOUTES.find(p => p.cle === LOIN))));
  for (const p of FICHES) { expect(demandes.filter(n => n === nomPaquet(paquetPres('havre', p))).length, p.cle).toBe(1); const e = E().pres.find(q => q.cle === p.cle); expect(e.appels, p.cle).toBe(p.metier ? 3 : 2); if (p.metier) expect(e.metier.pret).toBe(true); }
  const metiers = new Map(E().pres.flatMap(p => (p.metier ? [[p.metier.nom, p.metier.octets]] : []))), tout = E().pres.reduce((n, p) => n + p.octets, 0) + [...metiers.values()].reduce((a, b) => a + b, 0);
  expect(tout).toBeGreaterThan(PRES.MEMOIRE / 4); expect(tout).toBeLessThan(PRES.MEMOIRE - PRES.ARRIVEE); expect(images.length).toBeGreaterThan(0); expect(images.map(b => b.n)).toEqual(images.map(() => 1));
}, 60000);
