// Objets rigides de la scène (T1434) : armes en main et tombées, grenades en vol, charge, en un seul dessin. Chaque place garde les sommets de
// son objet dans un tampon commun ; changer d'arme recopie un millier de sommets, sans allocation ni appel de plus.
import * as THREE from 'three';
import type { ObjetId } from '@shared/assaut/types';
import { ARMES, OBJETS } from './armes';
import { dessinerCharge } from './armes-petites';
import { MATIERE_DURE, SOMMET, SORTIE, uniformes } from './lumiere';
import { Mailleur } from './mailleur';

export type Objet = ObjetId | 'charge';
const SOM = 1900;
export interface Objets { mesh: THREE.Mesh; /** Matrices des places (écrites par les soldats et les effets). */ M: THREE.Matrix4[]; soleil: Float32Array; /** `sol` : dessin allégé d'une arme posée. */ poser(place: number, o: Objet | null, sol?: boolean): void; voyant(k: number): void; /** Indices occupés par les places avant `place`. */ avant(place: number): number; triangles(): number; liberer(): void }
export function creerObjets(places: number): Objets {
  const sources = {} as Record<Objet, THREE.BufferGeometry>, poses = {} as Record<Objet, THREE.BufferGeometry>; let maxS = 0, maxI = 0;
  for (const id of [...OBJETS, 'charge'] as Objet[]) { const m = new Mailleur(false); if (id === 'charge') dessinerCharge(m); else ARMES[id].dessin(m); const g = sources[id] = m.geometrie(); if (id !== 'charge') { const l = new Mailleur(false); l.leger = true; l.seuil = 0.045; ARMES[id].dessin(l); poses[id] = l.geometrie(); } else poses[id] = g; maxS = Math.max(maxS, g.attributes.position.count); maxI = Math.max(maxI, g.index!.count); }
  if (maxS > SOM) throw new Error(`arme trop lourde : ${maxS} sommets`);
  const NV = maxS * places, g = new THREE.BufferGeometry(), noms = ['position', 'normal', 'uv', 'aTeinte', 'aMat'] as const, cible = {} as Record<typeof noms[number], THREE.BufferAttribute>;
  for (const n of noms) { const a = sources.assaut.attributes[n] as THREE.BufferAttribute, C = a.array.constructor as new (k: number) => THREE.TypedArray; cible[n] = new THREE.BufferAttribute(new C(NV * a.itemSize), a.itemSize, a.normalized); cible[n].setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, cible[n]); }
  const place = new Uint8Array(NV * 2); for (let p = 0; p < places; p++) for (let k = 0; k < maxS; k++) place[(p * maxS + k) * 2] = p;
  const aPlace = new THREE.BufferAttribute(place, 2); g.setAttribute('aPlace', aPlace);
  const ix = new THREE.BufferAttribute(new Uint32Array(maxI * places), 1); ix.setUsage(THREE.DynamicDrawUsage); g.setIndex(ix); g.setDrawRange(0, 0);
  const M = Array.from({ length: places }, () => new THREE.Matrix4().makeScale(0, 0, 0)), soleil = new Float32Array(places).fill(1), la: (Objet | null)[] = Array(places).fill(null), leg = new Uint8Array(places), voy = { value: 0 }, debut = new Uint32Array(places + 1); let change = false;
  const mat = new THREE.ShaderMaterial({ fog: true, uniforms: uniformes({ uM: { value: M }, uJour: { value: soleil }, uVoyant: voy }), vertexShader: /* glsl */`
${SOMMET}
attribute vec2 aPlace; uniform mat4 uM[ ${places} ]; uniform float uJour[ ${places} ]; varying float vVoyant;
#include <fog_pars_vertex>
void main() { int k = int( aPlace.x + 0.5 ); vec4 w = uM[ k ] * vec4( position, 1.0 ); habiller( w.xyz, mat3( uM[ k ] ) * normal, uJour[ k ] ); vVoyant = aPlace.y; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
	#include <fog_vertex>
}`, fragmentShader: /* glsl */`
${MATIERE_DURE}
uniform float uVoyant; varying float vVoyant;
#include <fog_pars_fragment>
void main() { vec3 c = matiere( vec3( 0.0 ) ); c += vec3( 1.0, 0.1, 0.04 ) * uVoyant * step( 0.5, vVoyant ); gl_FragColor = vec4( c, 1.0 );
	${SORTIE}
}` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false;
  function ranger(): void { let n = 0; const d = ix.array as Uint32Array; for (let p = 0; p < places; p++) { debut[p] = n; const o = la[p]; if (!o) continue; const s = (leg[p] ? poses : sources)[o].index!, b = p * maxS; for (let k = 0; k < s.count; k++) d[n++] = (s.array as Uint16Array)[k] + b; } debut[places] = n; ix.clearUpdateRanges(); ix.addUpdateRange(0, n); ix.needsUpdate = true; g.setDrawRange(0, n); mesh.visible = n > 0; }
  mesh.onBeforeRender = () => { for (const n of noms) cible[n].clearUpdateRanges(); };
  return {
    mesh, M, soleil, triangles: () => g.drawRange.count / 3, voyant(k) { voy.value = k; }, avant: p => debut[p],
    liberer() { g.dispose(); mat.dispose(); for (const k in sources) { sources[k as Objet].dispose(); poses[k as Objet].dispose(); } },
    poser(p, o, sol = false) {
      if (la[p] === o && (!o || leg[p] === (sol ? 1 : 0))) return; la[p] = o; leg[p] = sol ? 1 : 0; change = true;
      if (o) { const s = (sol ? poses : sources)[o], n = s.attributes.position.count; for (const q of noms) { const c = cible[q], a = s.attributes[q] as THREE.BufferAttribute; (c.array as Float32Array).set(a.array as Float32Array, p * maxS * a.itemSize); c.addUpdateRange(p * maxS * a.itemSize, n * a.itemSize); c.needsUpdate = true; }
        const vp = s.attributes.aPiece; for (let k = 0; k < n; k++) place[(p * maxS + k) * 2 + 1] = o === 'charge' && vp.getX(k) === 1 ? 1 : 0; aPlace.needsUpdate = true; }
      if (change) { ranger(); change = false; }
    },
  };
}
