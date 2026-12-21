// Arbres d'alignement (T36, vent T49), herbes folles, pelouses de l'ouest (T46, en différé).
import * as THREE from 'three';
import { OSM_REF, OSM_TREES } from '@shared/map-data';
import { crownTexture, leafCrown, treeWood, tuftTexture, VENT, ventFeuillage } from '../saison';
import { groundAt, WORLD } from '@shared/world';
import { buildJardins } from '../sol-vie';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './outils';
import type { Decor } from './contexte';

/** Arbres des alignements hors de la place (positions OSM), du plus proche du bord au plus lointain. Partagés par les maillages
 *  et par les ombres cuites au sol (T36) ; `tint` : teinte du feuillage, variée d'un arbre à l'autre. */
export const TREES = (() => {
  const r = rng(42), outside = (x: number, y: number) => Math.max(Math.abs(x) - WORLD.halfW, Math.abs(y) - WORLD.halfH);
  const zF = -OSM_REF.north.facadeY, BANK = -OSM_REF.south.bankY;
  return OSM_TREES.filter(([x, y]) => outside(x, y) > 1.5 && -y < BANK - 2 && !(y > -zF - 2 && Math.abs(x) < WORLD.halfW + 4)).sort((p, q) => outside(p[0], p[1]) - outside(q[0], q[1])).slice(0, 380)
    .map(([x, y]) => { const young = r() < 0.15, sc = young ? 0.55 + r() * 0.15 : 0.8 + r() * 0.5;
      return { x, y, sc, rot: r() * 6.3, sx: sc * (0.9 + r() * 0.2), sz: sc * (0.9 + r() * 0.2), bark: 0.82 + r() * 0.3, tint: [0.84 + r() * 0.3, 0.9 + r() * 0.18, 0.7 + r() * 0.5] as const }; });
})();
const CROWN_NEAR = 36;                         // m : en deçà, couronne d'arbre détaillée (T36)

/** Arbres d'alignement en feuilles (T36) et vent (T49) ; pelouses de l'ouest en différé (T46). */
export function arbres(d: Decor): void {
  const { scene, lods } = d;
  // --- Arbres en alignements, en feuilles (T36, été) : tronc et charpentières instanciés (un seul niveau : la couronne cache le
  // reste), couronnes opaques en deux niveaux de détail (≤ 36 m : 5 lobes bosselés, 400 triangles ; au-delà : un ellipsoïde bosselé
  // de 48), réaffectés quand le joueur s'est déplacé de plus de 4 m, comme les réverbères. Tout est opaque : aucun remplissage
  // en alpha (les ramilles de décembre en coûtaient). Trois draw calls, comme avant.
  { const trees = TREES.map(t => new THREE.Matrix4().compose(new THREE.Vector3(t.x, 0, -t.y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot), new THREE.Vector3(t.sx, t.sc, t.sz)));
    const wood = new THREE.InstancedMesh(treeWood(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), trees.length), bc = new THREE.Color();
    trees.forEach((m, i) => { wood.setMatrixAt(i, m); wood.setColorAt(i, bc.setScalar(TREES[i].bark)); });
    wood.frustumCulled = false; wood.name = 't36-bois'; scene.add(wood);
    // T49 — le vent : couronnes (les deux niveaux partagent le matériau, donc le mouvement) et charpentières qui les portent ;
    // sous 4,6 m le tronc ne bouge pas. Tout est dans le vertex shader, une seule horloge pour la place.
    ventFeuillage(wood.material as THREE.Material, 't49-bois', 4.6, 8, 0.42, 0);
    const leafMat = new THREE.MeshLambertMaterial({ map: crownTexture(), vertexColors: true }); ventFeuillage(leafMat, 't49-couronnes', 4.6, 8, 0.42, 0.07, 0.12, 1, 0.04);
    const cn = new THREE.InstancedMesh(leafCrown(), leafMat, trees.length), cf = new THREE.InstancedMesh(leafCrown(true), leafMat, trees.length);
    cn.frustumCulled = cf.frustumCulled = false; cn.name = 't36-couronnes'; cf.name = 't36-couronnes-loin'; scene.add(cn, cf);
    const at = { x: 1e9, y: 1e9 };
    const f = (px: number, py: number) => { if (Math.hypot(px - at.x, py - at.y) < 4) return; at.x = px; at.y = py; let n = 0, k = 0;
      trees.forEach((m, i) => { const t = TREES[i]; bc.setRGB(t.tint[0], t.tint[1], t.tint[2]); if (Math.hypot(t.x - px, t.y - py) < CROWN_NEAR) { cn.setMatrixAt(n, m); cn.setColorAt(n++, bc); } else { cf.setMatrixAt(k, m); cf.setColorAt(k++, bc); } });
      cn.count = n; cf.count = k; for (const w of [cn, cf]) { w.instanceMatrix.needsUpdate = true; if (w.instanceColor) w.instanceColor.needsUpdate = true; } };
    // T34 : couleur par instance créée d'emblée sur les deux niveaux (sinon le premier arbre proche crée un tampon et change de programme en plein jeu)
    cn.setColorAt(0, bc); cf.setColorAt(0, bc);
    f(0, 0); lods.push(f); }
  d.maj.push(t => { VENT.value = t; });
  // T46 : pelouses, massifs et allée derrière la grille ouest (deux moitiés, gravier du détail, ombre des arbres), construits avec
  // les figures, avant le préchauffage qui les dessine (T34)
  d.differe.push(() => { for (const m of buildJardins(d.detail, TREES, scene)) scene.add(m); });
}

/** Herbes folles en relief (T16 D-5). */
export function herbes(d: Decor): void {
  const { scene, lods } = d;
  const gt = d.sol;
  // --- Herbes folles en relief (T16 D-5, gardées en été) : de près, la texture de sol (11 cm par texel) ne montre qu'une tache ;
  // des touffes aux mêmes endroits que celles peintes au pied des murs, balustrades, guérites et bassins. Un maillage instancié
  // de deux quads croisés ; seules celles à moins de 16 m du joueur sont dessinées (réaffectées tous les 4 m de déplacement).
  { const rl = rng(61), lm: THREE.Matrix4[] = [], lc: number[] = [], q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const [x, y] of gt.tufts) { const w = 0.22 + rl() * 0.22, h = 0.14 + rl() * 0.24;
      lm.push(new THREE.Matrix4().compose(sv.set(x, groundAt(x, y), -y), q.setFromEuler(e.set(0, rl() * 6.3, 0)), sc.set(w, h, w))); lc.push(0.8 + rl() * 0.4); }
    const lgeo = mergeGeometries([0, Math.PI / 2].map(ry => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(ry)))!;
    const leafMesh = new THREE.InstancedMesh(lgeo, new THREE.MeshLambertMaterial({ map: tuftTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), lm.length);
    leafMesh.frustumCulled = false; leafMesh.name = 'd5-herbes'; scene.add(leafMesh);
    ventFeuillage(leafMesh.material as THREE.Material, 't49-herbes', 0, 1, 0.045, 0.012, 0, 2.2);   // T49 : la pointe des brins plie au vent
    const lxy = lm.map(m => [m.elements[12], -m.elements[14]]), at = { x: 1e9, y: 1e9 }, lcol = new THREE.Color();
    const f = (px: number, py: number) => { if (Math.hypot(px - at.x, py - at.y) < 4) return; at.x = px; at.y = py; let n = 0;
      for (let i = 0; i < lm.length; i++) if (Math.abs(lxy[i][0] - px) < 16 && Math.abs(lxy[i][1] - py) < 16) { leafMesh.setMatrixAt(n, lm[i]); leafMesh.setColorAt(n++, lcol.setScalar(lc[i])); }
      leafMesh.count = n; leafMesh.instanceMatrix.needsUpdate = true; if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true; };
    leafMesh.setColorAt(0, lcol);   // T34 : tampon de couleur créé avant la première touffe proche
    f(0, 0); lods.push(f); }
}

