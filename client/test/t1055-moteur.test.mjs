// T1055 : ce que le vrai moteur dessine de la cour Carrée et du Louvre, avec les vrais paquets : par le porche seulement, tant que l'œil est sur la
// place ; tout dès qu'il s'approche, que la trame ouvre les murs ou que la règle est coupée. Le tri lui-même : `t1055-porche.test.mjs`.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const trame = vi.hoisted(() => ({ on: false }));
vi.mock('../src/decor/devant', async original => ({ ...await original(), ouvert: () => trame.on }));
const { brancherZones, cadrerZones, ecranZones, etatZones, garderZones, imageZones, pasZones } = await import('../src/zones/zones');

const texte = nom => readFileSync(new URL(`../public/zones/${nom}`, import.meta.url), 'utf8'), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 2.16, 0.1, 2000);
const cat = ZONES.find(z => z.nom === 'colonnade'), NOMS = ['colonnade', 'carree', 'louvre'], pleins = new Map();
let t = 0, heure = 0;
/** L'œil à `s` m devant la porte, `lat` m de côté, à `h` m du sol, tourné vers la porte. */
function oeil(s, lat = 0, h = 2.4) {
  const x = cat.x + s * cat.nx - lat * cat.ny, y = cat.y + s * cat.ny + lat * cat.nx; camera.position.set(x, h, -y); camera.lookAt(x - cat.nx, h, -(y - cat.ny)); camera.updateMatrixWorld(true); cadrerZones();
}
const derriere = () => { const l = []; scene.traverse(o => { if (o.isMesh && o.geometry.index && /^zone-(carree|louvre)-/.test(o.name)) l.push(o); }); return l; };
/** Triangles dessinés des deux lieux de derrière. */
const dessines = () => derriere().reduce((n, o) => n + (o.visible ? Math.min(o.geometry.drawRange.count, o.geometry.index.count) / 3 * (o.isInstancedMesh ? o.count : 1) : 0), 0);
const entiers = () => derriere().filter(o => o.geometry.drawRange.start !== 0 || (pleins.has(o.name) && o.geometry.drawRange.count !== pleins.get(o.name) && o.geometry.drawRange.count !== Infinity)).map(o => o.name);

beforeAll(async () => {
  const noms = new Set();
  for (const c of NOMS.map(n => ZONES.find(z => z.nom === n))) {
    const s = texte(nomPaquet(c)), q = lirePaquet(await decompresser(deBase64(s)), c, s.length); for (const m of q.mats) noms.add(m.base);
    for (const m of [...q.mailles, ...q.inst ?? []]) if (m.mat) noms.add(m.mat); for (const m of q.mailles) pleins.set(`zone-${c.nom}-${m.nom}`, m.idx.length);
  }
  for (const n of noms) { const m = new THREE.MeshLambertMaterial(); m.name = n; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), m), new THREE.InstancedMesh(new THREE.BufferGeometry(), m, 1)); }
  // les arbres de la place, que le moteur va chercher par leur nom (comme `zones-paquet.mjs`)
  for (const n of ['t36-bois', 't36-bois-loin', 't250-voute', 't141-cartes', 't212-ecrans']) { const o = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial(), 1); o.name = n; scene.add(o); }
  scene.getObjectByName('t36-bois').userData.arbre = { pied: () => 1, carreau: () => new THREE.BufferGeometry(), massif: (m, x, y, hs, hx) => m.makeScale(hx, hs, hx).setPosition(x, 0, -y) };
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/', createElement: () => ({ style: {}, getContext: () => null }) });
  vi.stubGlobal('fetch', async u => new Response(texte(u.split('/').pop()))); vi.stubGlobal('DecompressionStream', undefined);
  vi.stubGlobal('createImageBitmap', async () => ({ width: 4, height: 4, close() {} }));
  vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.01, t * 1000)));
  brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera, veille: () => {} }); garderZones(NOMS);
  const prets = () => NOMS.every(n => etatZones()[ZONES.findIndex(z => z.nom === n)].vue);
  // comme un joueur : d'abord dans la cour, dont le carrefour charge les deux autres, puis par le porche jusque sur la place
  const image = async p => { t += 1 / 60; const x = cat.x + p * cat.nx, y = cat.y + p * cat.ny; pasZones(t, x, y, 0, 0, true, false, [], Infinity); camera.position.set(x, 2, -y); scene.updateMatrixWorld(); imageZones(false); await new Promise(r => setImmediate(r)); };
  for (let i = 0; i < 12000 && !prets(); i++) await image(-60);
  for (let p = -60; p < 40; p += 0.1) await image(p);
  if (!prets()) throw new Error(JSON.stringify(NOMS.map(n => { const e = etatZones()[ZONES.findIndex(z => z.nom === n)]; return [n, e.etat, e.vue, e.raison]; })));
}, 120_000);
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('sur la place, moins de la moitié des triangles de derrière est tracée ; règle coupée ou murs ouverts, tout revient', () => {
  for (const [s, lat] of [[60, 0], [45, 25], [100, -40]]) {
    oeil(s, lat); const avec = dessines(); trame.on = true; oeil(s, lat); const ouvert = dessines(), reste = entiers(); trame.on = false; ecranZones(false); oeil(s, lat); const sans = dessines(); ecranZones(true);
    expect(avec).toBeLessThan(0.5 * sans); expect(ouvert).toBe(sans); expect(reste).toEqual([]);
  }
});
it('la bascule suit l\'œil sans mémoire : à chaque bord de la région, et passé la façade, les maillages sont entiers', () => {
  const [s0, s1, t0, t1, z0, z1] = cat.porche.yeux;
  for (const [s, lat, h] of [[s0 - 0.2, 0, 2.4], [s1 + 0.2, 0, 2.4], [40, t0 - 0.2, 2.4], [40, t1 + 0.2, 2.4], [40, 0, z0 - 0.2], [40, 0, z1 + 0.2], [5, 0, 2.4], [-30, 0, 2.4]]) { oeil(s, lat, h); expect([s, lat, h, entiers()]).toEqual([s, lat, h, []]); }
  oeil(40); expect(entiers().length).toBeGreaterThan(5); oeil(-30); expect(entiers()).toEqual([]);
});
it('rien de neuf en passant le bord : mêmes maillages, mêmes géométries, mêmes tampons', () => {
  const cles = () => derriere().map(o => [o.uuid, o.geometry.uuid, o.geometry.index, o.geometry.index.version, o.material.uuid]); oeil(5); const a = cles(); oeil(40); oeil(5); oeil(60); expect(cles()).toEqual(a);
});
it('par le porche, l\'opaque de derrière est tracé après la façade, et reprend son rang ailleurs ; le transparent ne bouge jamais', () => {
  const rangs = () => new Map(derriere().map(o => [o, o.renderOrder])); oeil(5); const pres = rangs(); oeil(60); const loin = rangs(); let decales = 0;
  const facade = []; scene.traverse(o => { if (o.isMesh && o.visible && /^zone-colonnade-/.test(o.name) && !o.material.transparent) facade.push(o.renderOrder); });
  for (const [o, r] of loin) { if (o.material.transparent || !o.userData.vus) { expect(r).toBe(pres.get(o)); continue; } expect(r - pres.get(o)).toBe(0.5); if (pres.get(o) === 0) { decales++; expect(r).toBeGreaterThan(Math.max(...facade.filter(q => q < 1))); expect(r).toBeLessThan(1); } }
  expect(decales).toBeGreaterThan(10); oeil(5); expect([...rangs()]).toEqual([...pres]);
});
