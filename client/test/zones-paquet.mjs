// Paquet de zone d'essai et place réduite, pour les tests du moteur des zones.
import { deflateSync } from 'node:zlib';
import * as THREE from 'three';

export function paquet(cat, extra) {
  const tableaux = []; let taille = 0;
  const ajouter = a => { const o = taille; tableaux.push(Buffer.from(a.buffer)); taille += a.byteLength; return o; };
  const tri = () => ({ att: { position: [ajouter(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])), 9, 3] }, idx: [ajouter(new Uint32Array([0, 1, 2])), 3], u32: true, tri: 1, ombre: 0, ordre: 0 });
  const doc = { v: 2, nom: cat.nom, version: cat.version, source: 'essai', vie: { gens: [], garees: [], mobilier: [] }, tex: [], mats: [],
    sim: { aire: cat.aire, solides: [], trottoirs: [] }, mailles: [{ nom: 'royale-murs', mat: 'vcFlatP', ...tri() }, { nom: 'banc', mat: 'vcFlatP', modele: true, ...tri() }, { nom: 'tronc', mat: 'bois-arbre', modele: true, ...tri() }], inst: [] };
  for (const [nom, modele, poses] of extra) doc.inst.push({ nom, modele, poses: [ajouter(new Float32Array(poses)), poses.length] });
  let j = Buffer.from(JSON.stringify(doc)); while (j.length % 4) j = Buffer.concat([j, Buffer.from(' ')]);
  const tete = Buffer.alloc(8); tete.write('ZON1'); tete.writeUInt32LE(j.length, 4);
  const brut = Buffer.concat([tete, j, ...tableaux]), n = Buffer.alloc(4); n.writeUInt32LE(brut.length);
  return Buffer.concat([n, deflateSync(brut)]).toString('base64');
}
export function place() {
  const scene = new THREE.Scene();
  const inst = (nom, mat = new THREE.MeshBasicMaterial()) => { const w = new THREE.InstancedMesh(new THREE.BufferGeometry(), mat, 1); w.name = nom; scene.add(w); return w; };
  // T261 : le bois des arbres est nommé et n'existe qu'en instances dans la place ; un modèle de paquet le prend quand même
  const boisMat = new THREE.MeshBasicMaterial(); boisMat.name = 'bois-arbre';
  for (const n of ['t36-bois', 't36-bois-loin', 't250-voute', 't141-cartes', 't212-ecrans']) inst(n, n === 't36-bois' ? boisMat : undefined);
  scene.getObjectByName('t36-bois').userData.arbre = { pied: () => 1, carreau: () => new THREE.BufferGeometry(), massif: (m, x, y, hs, hx) => m.makeScale(hx, hs, hx).setPosition(x, 0, -y) };
  const plat = new THREE.MeshBasicMaterial(); plat.name = 'vcFlatP';
  inst('mobilier', plat); scene.add(new THREE.Mesh(new THREE.BufferGeometry(), plat));
  for (const n of ['royale-murs', 'royale-chaussee']) { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()); m.name = n; scene.add(m); }
  return scene;
}
