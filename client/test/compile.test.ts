// T1443 : le lieu compilé (`src/compile.ts`). Ce qui se fond, ce qui ne se fond pas, et la géométrie fondue.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cle, compiler, basculerCompile, decompiler, fondre, fusible, grouper } from '../src/compile';

const mat = new THREE.MeshStandardMaterial();
function mur(nom: string, x = 0, m: THREE.Material = mat): THREE.Mesh {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.name = nom; o.position.x = x; o.updateMatrix(); return o;
}

describe('lieu compilé (T1443)', () => {
  it('ne fond que les maillages simples et opaques d\'une zone', () => {
    expect(fusible(mur('zone-royale-a'))).toBe(true);
    expect(fusible(mur('facades'))).toBe(false);
    expect(fusible(mur('zone-royale-vitre', 0, new THREE.MeshStandardMaterial({ transparent: true })))).toBe(false);
    expect(fusible(mur('zone-royale-feuilles', 0, new THREE.MeshStandardMaterial({ alphaToCoverage: true })))).toBe(false);
    const regle = mur('zone-royale-b'); regle.userData.vus = { tout: 6 }; expect(fusible(regle)).toBe(false);
    const coupe = mur('zone-royale-c'); coupe.geometry.setDrawRange(0, 3); expect(fusible(coupe)).toBe(false);
    const fenetre = mur('zone-royale-d'); fenetre.onBeforeRender = () => {}; expect(fusible(fenetre)).toBe(false);
    expect(fusible(new THREE.InstancedMesh(new THREE.PlaneGeometry(), mat, 2))).toBe(false);
  });
  it('sépare par matériau, ordre de tracé, couche et ombre', () => {
    const a = mur('zone-a'), k = cle(a);
    expect(cle(mur('zone-b', 5))).toBe(k);
    expect(cle(mur('zone-c', 0, new THREE.MeshStandardMaterial()))).not.toBe(k);
    const o = mur('zone-d'); o.renderOrder = 1; expect(cle(o)).not.toBe(k);
    const l = mur('zone-e'); l.layers.set(31); expect(cle(l)).not.toBe(k);
    const r = mur('zone-f'); r.receiveShadow = true; expect(cle(r)).not.toBe(k);
    const c = mur('zone-g'); c.castShadow = true; expect(cle(c)).not.toBe(k);
  });
  it('fond les sommets à leur place, une partie par source', () => {
    const a = mur('zone-a'), b = mur('zone-b', 10), f = fondre([a, b], 'compile-a'), p = f.geometry.attributes.position;
    expect(p.count).toBe(8); expect(f.geometry.index!.count).toBe(12); expect(f.userData.coupes).toEqual([6]);
    expect(p.getX(0)).toBe(-1); expect(p.getX(4)).toBe(9);
    // les indices de la seconde source visent ses propres sommets
    expect(Math.min(...Array.from(f.geometry.index!.array).slice(6))).toBe(4);
    expect(f.material).toBe(mat); expect(f.frustumCulled).toBe(false);
  });
  it('groupe une scène : un lot par clé, une source seule reste telle quelle, la fenêtre suit la visibilité voulue', () => {
    const scene = new THREE.Scene(), autre = new THREE.MeshStandardMaterial();
    scene.add(mur('zone-a'), mur('zone-b', 10), mur('zone-c', 20), mur('zone-seul', 0, autre), mur('facades', 30));
    const lots = grouper(scene);
    expect(lots.length).toBe(1); expect(lots[0].sources.map(s => s.name)).toEqual(['zone-a', 'zone-b', 'zone-c']);
    expect(lots[0].fusion.geometry.index!.count).toBe(18); expect(lots[0].fusion.onBeforeRender).not.toBe(THREE.Object3D.prototype.onBeforeRender);
    // plus de sources que la fenêtre n'a de suites : plusieurs lots
    const grande = new THREE.Scene(); for (let i = 0; i < 30; i++) grande.add(mur('zone-' + i, i * 3));
    expect(grouper(grande).map(l => l.sources.length)).toEqual([23, 7]);
  });
  it('cède la place pendant le rendu, la rend après, et lâche une source que le jeu retouche', () => {
    const scene = new THREE.Scene(), a = mur('zone-a'), b = mur('zone-b', 10), c = mur('zone-c', 20), faux = { setOpaqueSort: () => {} } as unknown as THREE.WebGLRenderer;
    scene.add(a, b, c); b.visible = false;
    basculerCompile(faux, true); compiler(faux, scene);
    const f = scene.children.find(o => o.name === 'compile-zone-a') as THREE.Mesh;
    expect(f.visible).toBe(true); expect([a.visible, b.visible, c.visible]).toEqual([false, false, false]);
    decompiler(); expect([a.visible, b.visible, c.visible, f.visible]).toEqual([true, false, true, false]);
    expect(basculerCompile(faux, true).sources).toBe(3);
    // des sommets réécrits : la source n'est plus du décor fixe, le lot est refait sans elle
    // (une ou deux retouches sont tolérées : le lot est seulement refait)
    for (let i = 0; i < 2; i++) { a.geometry.attributes.position.needsUpdate = true; compiler(faux, scene); decompiler(); }
    expect(fusible(a)).toBe(true); expect(basculerCompile(faux, true).sources).toBe(3);
    a.geometry.attributes.position.needsUpdate = true; compiler(faux, scene); decompiler();
    expect(fusible(a)).toBe(false); expect(basculerCompile(faux, true).noms).toEqual(['zone-b+zone-c']);
    // une source déplacée de même
    for (let i = 0; i < 3; i++) { c.position.x = 21 + i; c.updateMatrix(); compiler(faux, scene); decompiler(); }
    expect(basculerCompile(faux, true).lots).toBe(0); expect(a.visible && c.visible).toBe(true);
    expect(basculerCompile(faux, false).lots).toBe(0); expect(scene.children.length).toBe(3);
  });
});
