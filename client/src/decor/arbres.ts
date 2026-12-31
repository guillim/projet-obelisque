// Arbres d'alignement (T36, vent T49), herbes folles, pelouses de l'ouest (T46, en différé).
import { trierInstances } from './fenetre';
import { arbreCache, MASQUE } from '../zones/masque';
import * as THREE from 'three';
import { OSM_REF, OSM_TREES } from '@shared/map-data';
import { treeWood, tuftTexture, VENT, ventFeuillage } from '../saison';
import { arbresLoin, CADRES_MASSIF, eventail, matriceMassif } from './arbres-loin';
import { allures, poserAllure } from './allure';
import { effacer } from './efface';
import { partirAvec } from './ouvre';
import { boisSousImage, cartes, couronne, JOUEUR, matFeuillage, piedFeuillage, VENT_ARBRES, VOUTE, voute, sansFeuilles } from './feuillage';
import { EDGE_LAMPS, groundAt, SCENERY_LAMPS, WORLD } from '@shared/world';
import { buildJardins } from '../sol-vie';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './outils';
import type { Decor } from './contexte';
import { hypot } from '@shared/maths';
import { glisserNuages } from './nuages';

/** Arbres des alignements hors de la place (positions OSM), du plus proche du bord au plus lointain. Partagés par les maillages
 *  et par les ombres cuites au sol (T36) ; `tint` : teinte du feuillage, variée d'un arbre à l'autre. */
const LAMPES = [...EDGE_LAMPS, ...SCENERY_LAMPS];
export const TREES = (() => {
  const r = rng(42), outside = (x: number, y: number) => Math.max(Math.abs(x) - WORLD.halfW, Math.abs(y) - WORLD.halfH);
  const zF = -OSM_REF.north.facadeY, BANK = -OSM_REF.south.bankY;
  return OSM_TREES.filter(([x, y]) => outside(x, y) > 1.5 && -y < BANK - 2 && !(y > -zF - 2 && Math.abs(x) < WORLD.halfW + 4)).sort((p, q) => outside(p[0], p[1]) - outside(q[0], q[1])).slice(0, 380)
    .map(([x, y]) => { const young = r() < 0.15, sc = young ? 0.55 + r() * 0.15 : 0.8 + r() * 0.5;
      const t = { x, y, sc, rot: r() * 6.3, sx: sc * (0.9 + r() * 0.2), sz: sc * (0.9 + r() * 0.2), bark: 0.82 + r() * 0.3, tint: [0.84 + r() * 0.3, 0.9 + r() * 0.18, 0.7 + r() * 0.5] as const };
      // T88 : une couronne adulte (dessous à 4,5 m, rayon 4,3 m × échelle) avalait la lanterne d'un lampadaire de 5 m planté à
      // son pied : elle est taillée pour passer à 0,9 m de lui (jamais sous 45 % de sa largeur)
      if (!young) for (const [lx, ly] of LAMPES) { const dl = Math.hypot(lx - x, ly - y), k = Math.max(0.45, (dl - 0.9) / (4.5 * Math.max(t.sx, t.sz))); if (k < 1) { t.sx *= k; t.sz *= k; } }
      return t; });
})();
/** T392 : l'allure de chacun (`allure.ts`). */
export const ALLURES = allures(TREES);
// m : en deçà, arbre détaillé, à 2 m près (marge du changement de niveau). Au-delà du fondu des feuilles (`FONDU`, 34 m) même en
// comptant les 4 m de déplacement entre deux réaffectations : un arbre ne change de niveau que là où les deux se confondent.
const CROWN_NEAR = 40;

/** Arbres d'alignement en feuilles (T36) et vent (T49) ; pelouses de l'ouest en différé (T46). */
/** T256 — tronc : rayon et hauteur du bois (m, à l'échelle 1 de l'arbre) pour la règle d'effacement (`efface.ts`). */
export const EFFACE_TRONC: [number, number] = [0.3, 7];
export function arbres(d: Decor): void {
  const { scene, lods } = d;
  // --- Arbres en alignements, en feuilles (T36, été ; feuillage T80, `feuillage.ts`). Deux niveaux de détail. Près (≤ 40 m) :
  // bois (116 triangles), cœur bosselé et touffes (139), cartes de feuilles à alpha testé (80) ; loin : bois (20), cœur et touffes
  // opaques (55). Réaffectés quand le joueur s'est déplacé de plus de 4 m, avec 2 m de marge de part et d'autre du seuil (un arbre
  // ne change pas de niveau à chaque pas). Les cartes sont dessinées après tout l'opaque (`renderOrder`) : ce que les cœurs, les
  // façades ou les gens cachent est rejeté par le test de profondeur avant le shader. Sept maillages d'arbres depuis T212 : ces
  // cinq-ci, puis les images des arbres et leurs écrans opaques (`arbres-loin.ts`) ; celui des cœurs lointains est presque toujours vide au sol.
  { const q = (t: typeof TREES[number]) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.rot);
    const trees = TREES.map(t => new THREE.Matrix4().compose(new THREE.Vector3(t.x, 0, -t.y), q(t), new THREE.Vector3(t.sx, t.sc, t.sz)));
    const feuil = TREES.map((t, i) => { const a = ALLURES[i]; return poserAllure(new THREE.Matrix4().compose(new THREE.Vector3(t.x, piedFeuillage(t.sc), -t.y), q(t), new THREE.Vector3(t.sx * a.large, t.sc, t.sz * a.large)), a); });
    const N = trees.length, bc = new THREE.Color(), { opaque, carte, voute: voutMat, bois: boisMat } = matFeuillage();
    // T49 — le vent : couronnes et charpentières qui les portent ; sous 4,6 m le tronc ne bouge pas. Une seule horloge pour la place.
    ventFeuillage(boisMat, 't49-bois', 4.6, 8, VENT_ARBRES.houle, 0, 0, VENT_ARBRES.vite);
    // T256 : un tronc entre la caméra et le joueur s'efface comme un fût (`efface.ts`), fourche comprise ; sa couronne s'ouvre
    // quand elle passe devant lui (B874, `ouvre.ts`). Sur le matériau du bois lui-même, proche et lointain : aucun programme de plus.
    // T261 : nommé, le bois sert aux troncs du paquet d'une zone (cœur des bosquets des Tuileries, docs/domaines/zones.md)
    boisMat.name = 'bois-arbre';
    effacer(boisMat, EFFACE_TRONC[0], EFFACE_TRONC[1]);
    const mk = (g: THREE.BufferGeometry, m: THREE.Material, nom: string, ordre = 0) => { const w = new THREE.InstancedMesh(g, m, N);
      // T34 : couleur par instance créée d'emblée (sinon le premier arbre proche crée un tampon et change de programme en plein jeu)
      w.setColorAt(0, bc); w.frustumCulled = false; w.name = nom; w.renderOrder = ordre; scene.add(w); return w; };
    const pres = [mk(treeWood(true), boisMat, 't36-bois'), mk(couronne(true), opaque, 't36-couronnes'), mk(cartes(), carte, 't80-cartes', 1)];
    // T192 : ce qu'il faut pour planter ces arbres dans une zone (zones/inst.ts)
    pres[0].userData.arbre = { pied: piedFeuillage, carreau: () => eventail(CADRES_MASSIF), massif: matriceMassif };
    const loin = [mk(treeWood(), boisMat, 't36-bois-loin'), mk(couronne(false), opaque, 't36-couronnes-loin')];
    // T392 : l'allure de chaque arbre (hauteur du houppier, largeur, image, port, ton : `allure.ts`), dans sa matrice et sa couleur
    const tons = TREES.map((t, i) => ALLURES[i].ton.map((v, k) => v * (0.75 + 0.25 * t.tint[k])));
    // T141 : au loin, une image d'arbre à la place du cœur et des touffes (`arbres-loin.ts`) ; `null` sous `?feuilles=0`
    const cl = arbresLoin(scene, loin[0], N), ton = new THREE.Color(); if (cl) boisSousImage(boisMat);
    partirAvec(boisMat);   // B1051 : l'arbre part et revient entier
    // T250 : la voûte fixe des arbres voisins du joueur (dessous et bas des flancs), avec le bois détaillé ; au-delà, le tronc seul
    const vout = cl ? mk(voute(), voutMat, 't250-voute') : null, voisin = new Uint8Array(N);
    const at = { x: 1e9, y: 1e9 }, proche = new Uint8Array(N); let masque = 0;
    const f = (px: number, py: number) => { if (hypot(px - at.x, py - at.y) < 4 && !cl?.perime() && masque === MASQUE.version) return; masque = MASQUE.version; at.x = px; at.y = py; let n = 0, k = 0, nc = 0, kc = 0; cl?.debut();
      const sol = !cl || cl.auSol(); let nv = 0;
      trees.forEach((m, i) => { const t = TREES[i]; if (arbreCache(t.x, t.y)) return; const dd = hypot(t.x - px, t.y - py); if (dd < CROWN_NEAR - 2) proche[i] = 1; else if (dd > CROWN_NEAR + 2) proche[i] = 0;
        if (dd < VOUTE.liste[0]) voisin[i] = 1; else if (dd > VOUTE.liste[1]) voisin[i] = 0;
        const [, ...feuilles] = proche[i] ? pres : loin, detail = cl ? !!voisin[i] : !!proche[i], bois = detail ? pres[0] : loin[0], j = detail ? n++ : k++;
        bois.setMatrixAt(j, m); bois.setColorAt(j, bc.setScalar(t.bark)); bc.setRGB(tons[i][0], tons[i][1], tons[i][2]);
        if (vout && sol && voisin[i]) { vout.setMatrixAt(nv, feuil[i]); vout.setColorAt(nv++, bc); }
        const coeur = !cl || cl.arbre(i, dd, !!proche[i], feuil[i], ton.setRGB(tons[i][0], tons[i][1], tons[i][2])), jc = !coeur ? -1 : proche[i] ? nc++ : kc++;
        if (jc >= 0) for (const w of feuilles) { w.setMatrixAt(jc, feuil[i]); w.setColorAt(jc, bc); } });
      pres[0].count = n; pres[1].count = pres[2].count = nc; loin[0].count = k; loin[1].count = kc; cl?.fin();
      if (vout) { vout.count = nv; vout.instanceMatrix.needsUpdate = true; vout.instanceColor!.needsUpdate = true; }
      for (const w of [...pres, ...loin]) { w.instanceMatrix.needsUpdate = true; w.instanceColor!.needsUpdate = true; } };
    trierInstances(loin[0], { large: 6 });   // T432 : les troncs lointains hors de l'image ne partent plus
    f(0, 0); lods.push(f);
    if (sansFeuilles()) pres[2].visible = false; }
  d.maj.push((t, px, py) => { VENT.value = t; glisserNuages(t); JOUEUR.value.set(px, -py); });
  // T46 : pelouses, massifs et allée derrière la grille ouest (gravier du détail, ombre des arbres), construits avec
  // les figures, avant le préchauffage qui les dessine (T34)
  d.differe.push(() => { scene.add(buildJardins(d.detail, TREES, scene)); });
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
    const f = (px: number, py: number) => { if (hypot(px - at.x, py - at.y) < 4) return; at.x = px; at.y = py; let n = 0;
      for (let i = 0; i < lm.length; i++) if (Math.abs(lxy[i][0] - px) < 16 && Math.abs(lxy[i][1] - py) < 16) { leafMesh.setMatrixAt(n, lm[i]); leafMesh.setColorAt(n++, lcol.setScalar(lc[i])); }
      leafMesh.count = n; leafMesh.instanceMatrix.needsUpdate = true; if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true; };
    leafMesh.setColorAt(0, lcol);   // T34 : tampon de couleur créé avant la première touffe proche
    f(0, 0); lods.push(f); }
}

