// Bords ouest et est : chevaux de Marly, chaussée de l'avenue, grilles du jardin, mur des Tuileries.
import { fenetrer } from './fenetre';
import { CHAMPS_ZONE } from '../lointain';
import { AMBASSADE } from './notables-loin';
import * as THREE from 'three';
import { EDGE, WORLD } from '@shared/world';
import { OSM_HORSES } from '@shared/map-data';
import { canvasTex, lam, PRETES, T } from './outils';
import { aile, groupe, marly, morceau, paire, proche } from './chevaux';
import { cuireMarbre, marbre, texturesMarbre } from './marbre';
import { grimeMaterial } from '../saison';
import { geometrieMur, GLSL_MUR, HEURE_MUR, MUR_FACE, MUR_TUILERIES, textureMur } from './mur';
import type { Decor } from './contexte';
import { ecrireBloc, VIDE } from './fusion';

/** T250 — grille du jardin : hauteur, part du haut (fer de lance et bague) et lignes de la texture qui lui reviennent. */
export const GRILLE = { haut: 3.4, tete: 0.5, rangs: 80, lignes: 128 } as const;
/** Le plan de la grille, en deux bandes : la tête lit les `rangs` lignes du haut de la texture, les barreaux le reste. */
export function grilleGeo(l: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(l, GRILLE.haut, 1, 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 2; i < 4; i++) { p.setY(i, GRILLE.haut / 2 - GRILLE.tete); uv.setY(i, 1 - GRILLE.rangs / GRILLE.lignes); }
  return g;
}
/** Ouest et est : chevaux, avenue, grilles du jardin, mur des Tuileries. */
export function bords(d: Decor): void {
  const { add, inst } = d;
  // --- Ouest et est : chevaux cabrés sur piédestaux ; chaussée de l'avenue (son décor et l'arc au bout : lointain.ts) ---
  // T210, T230 : groupes sculptés (`chevaux.ts`) sur le piédestal de toujours. Un maillage par paire, les deux groupes en
  // pendants (l'un est le miroir de l'autre, l'avant du cheval vers l'extérieur de la paire), et un second pour le niveau
  // lointain : un seul des deux est dessiné, selon la distance du joueur au milieu de la paire. Le piédestal seul d'abord ;
  // les figures sont maillées dans les travaux différés, avant le préchauffage, un morceau par tâche.
  const un = [new THREE.Matrix4()]; texturesMarbre();
  for (const [nom, fig, ms, pendant] of [['marly', marly, OSM_HORSES.map(([x, y]) => T(x - 1.2, 0, -y, Math.PI / 2)), [false, true]], ['ailes', aile, OSM_HORSES.map(([x, y]) => T(-x + 1.2, 0, -y, -Math.PI / 2)), [true, false]]] as const) {
    const nu = paire(groupe(), [...ms], [...pendant]), pres = inst(nu, marbre, un), loin = inst(nu, marbre, un), p = new THREE.Vector3(), c = new THREE.Vector3();
    for (const m of ms) c.add(p.setFromMatrixPosition(m).multiplyScalar(1 / ms.length));
    pres.name = 't230-' + nom; loin.name = 't230-' + nom + '-loin'; loin.visible = false;
    const poser = (im: THREE.InstancedMesh, morceaux: THREE.BufferGeometry[]) => { im.geometry = paire(groupe(morceaux), [...ms], [...pendant]); im.computeBoundingSphere(); if (im === pres) fenetrer(im); };   // T391
    let gros: THREE.BufferGeometry;
    const cuit = (quoi: 'gros' | 'fin' | 'loin') => { const s = fig(); return cuireMarbre(s, morceau(s, quoi), nom === 'marly' ? Math.PI / 2 : -Math.PI / 2); };   // T397
    d.differe.push(() => { gros = cuit('gros'); }, () => { poser(pres, [gros, cuit('fin')]); }, () => { poser(loin, [cuit('loin')]); nu.dispose(); });
    d.lods.push((px, py) => { const dx = px - c.x, dy = py + c.z; pres.visible = proche(pres.visible, Math.sqrt(dx * dx + dy * dy)); loin.visible = !pres.visible; });
  }
  // T146 : dans le plan du sol (0), comme la chaussée de la place qu'elle prolonge (2 cm plus haut, les roues du trafic y entraient)
  // T490 : les 500 premiers mètres sont un maillage à part, que la zone des Champs-Élysées remplace
  // T618 : la suite, jusqu'à la chaussée qui monte de la ville lointaine, est remplacée par le lieu `rondpoint`. Elle reste dans la feuille des aplats (même
  // matière, aucun maillage de plus : plafond de t390) ; son témoin nommé, sans dessin, est caché et montré par zones.ts (`remplace`), et son bloc
  // est alors replié sur un point ou reposé (`ecrireBloc`) : rien n'est écrit tant que le témoin ne change pas
  { const loin = -WORLD.halfW - 600, pres = add(new THREE.PlaneGeometry(-WORLD.halfW - CHAMPS_ZONE, EDGE.avenueHalf * 2).rotateX(-Math.PI / 2), lam(0x8d8882), (CHAMPS_ZONE - WORLD.halfW) / 2, 0, 0); pres.name = 'champs-chaussee';
    const suite = add(new THREE.PlaneGeometry(CHAMPS_ZONE - loin, EDGE.avenueHalf * 2).rotateX(-Math.PI / 2), lam(0x8d8882), (loin + CHAMPS_ZONE) / 2, 0, 0), temoin = new THREE.Object3D(), prev = d.scene.onBeforeRender;
    let ecrire = (_m: THREE.Matrix4) => {}, vue = true;
    temoin.name = 'rondpoint-chaussee'; d.scene.add(temoin); { const plat = suite.geometry.toNonIndexed(); d.fondre('aplats', suite, { pose: (h, o) => { ecrire = m => ecrireBloc(h, o, plat, m); } }); }   // la feuille n'a pas d'indices
    d.scene.onBeforeRender = (...a) => { prev.apply(d.scene, a); if (temoin.visible !== vue) { vue = temoin.visible; ecrire(vue ? suite.matrixWorld : VIDE); } }; }

  // --- Grilles du jardin, à l'est et à l'ouest ---
  // T250 : les pointes étaient de gros cônes jaune mat (15 cm de large, 32 cm de haut, 2,6 cm par texel). Même texture de
  // 64 × 128, autrement employée : deux barreaux par répétition (8 mm par texel en largeur) et les `GRILLE.rangs` lignes du haut
  // pour les `GRILLE.tete` m du haut de la grille (6 mm par texel : fer de lance, bague), le reste étiré sur les barreaux, qui
  // ne varient pas en hauteur. Fer de lance élancé (6 cm × 21 cm), doré à deux pans (un au soleil, un à l'ombre) avec un filet
  // clair sur l'arête : le métal est peint, le matériau n'est pas éclairé. Deux triangles de plus par côté.
  const fence = canvasTex(64, 128, (g, w, h) => { g.clearRect(0, 0, w, h); const R = GRILLE.rangs;
    for (let i = 0; i < 2; i++) { const x = i * 32 + 16;
      g.fillStyle = '#1f2a26'; g.fillRect(x - 2, 44, 4, h - 44);
      const lame = (sg: number) => { g.beginPath(); g.moveTo(x, 2); g.bezierCurveTo(x + sg * 1.2, 10, x + sg * 4.6, 20, x + sg * 3.4, 27); g.bezierCurveTo(x + sg * 2.6, 32, x + sg * 1.4, 35, x + sg * 1.3, 38); g.lineTo(x, 38); g.closePath(); g.fill(); };
      g.fillStyle = '#f8d977'; lame(-1); g.fillStyle = '#b98a2a'; lame(1);
      g.fillStyle = '#fff3c4'; g.fillRect(x - 0.7, 7, 0.9, 26);
      g.fillStyle = '#d6a636'; g.beginPath(); g.ellipse(x, 41.5, 2.7, 2.8, 0, 0, 6.2832); g.fill(); }
    g.fillStyle = '#1f2a26'; g.fillRect(0, R + 4, w, 2); g.fillRect(0, h - 5, w, 2); });
  fence.wrapS = THREE.RepeatWrapping;
  // T256 : une seule face, tournée vers la place. Dos à la grille, la caméra est dans le jardin : barreaux et fers de lance
  // barraient tout l'écran devant le joueur. Vue de derrière, la grille n'est plus tracée ; elle revient par la tranche quand
  // la caméra repasse son plan (rien ne saute), son ombre reste au sol.
  // B886 : un paquet de zone en dérive ses grilles (nom) avec un seuil presque nul : ses barreaux se fondent au lieu d'être coupés
  // (uniforme, même programme). Ici le seuil reste 0,4 : les lances lointaines doivent disparaître (T250).
  const fenceMat = new THREE.MeshBasicMaterial({ map: fence, transparent: true, alphaTest: 0.4 }); fenceMat.name = 'grille-fer'; fenceMat.userData.seuilZone = 0.02; PRETES.grille = fenceMat;
  const sideL = WORLD.halfH - EDGE.gateHalf, sideZ = (WORLD.halfH + EDGE.gateHalf) / 2;
  fence.repeat.x = Math.round(sideL / 0.53);
  for (const sz of [-1, 1]) d.fondre('grille-ouest', add(grilleGeo(sideL), fenceMat, -WORLD.halfW - 0.5, 1.7, sz * sideZ, Math.PI / 2));
  // T558 : la grille de l'ambassade des États-Unis, tournée vers l'avenue Gabriel, dans le même maillage
  { const [[x0, y0], [x1, y1]] = AMBASSADE.grille, l = Math.hypot(x1 - x0, y1 - y0), g = grilleGeo(l), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * l / sideL);
    d.fondre('grille-ouest', add(g, fenceMat, (x0 + x1) / 2, 1.7, -(y0 + y1) / 2, Math.atan2(y1 - y0, x1 - x0))); }
  // mur de soutènement des Tuileries (T394, `mur.ts`) : coulures grises sous la corniche, pied verdi (T16 D-5), appareil déréglé
  // (T111, B199). T256 : aucune face tournée vers le jardin ; dos au mur, la caméra est derrière lui et ne voit rien de lui.
  // T256 : ce qui dépasse encore vu de derrière (flancs des pilastres et des piles de la grille, saillie du chaperon) est
  // ramené dans le plan de la face à mesure que la caméra s'enfonce dans le mur (`aplatiMur`), où tout lui tourne le dos. Dans
  // le vertex shader du mur seul : aucun pixel de plus, aucun rejet, aucun programme de plus.
  const murMat = grimeMaterial({ vertexColors: true, flatShading: true }, [MUR_TUILERIES.haut], 0.5, 'mur', 0.3, MUR_TUILERIES.joints, true, MUR_TUILERIES.echelle, GLSL_MUR()), avant = murMat.onBeforeCompile, cle = murMat.customProgramCacheKey, carte = { value: textureMur() };
  murMat.onBeforeCompile = (sh, r) => { avant.call(murMat, sh, r); sh.uniforms.murMap = carte; sh.uniforms.uMur = HEURE_MUR; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D murMap; uniform vec4 uMur;'); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + APLATI_VERT); };
  murMat.customProgramCacheKey = () => cle.call(murMat) + '|aplati';
  add(geometrieMur(), murMat, MUR_FACE, 0, 0).name = 'd5-mur';
}

/** T256 — part (0 à 1) dont le mur est ramené dans le plan de sa face : 0 tant que la caméra est devant la face, 1 quand elle
 *  est `aplati.prof` m derrière ; rien vu de haut (ballon), fondu entre `aplati.haut[0]` et `[1]` m au-dessus du mur. */
export function aplatiMur(camX: number, camY: number): number {
  const l = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, { prof, haut } = MUR_TUILERIES.aplati;
  return l(0, prof, camX - MUR_FACE) * (1 - l(MUR_TUILERIES.haut + haut[0], MUR_TUILERIES.haut + haut[1], camY));
}
/** Le même calcul dans le vertex shader du mur (son maillage n'est ni tourné ni mis à l'échelle : x local 0 = la face). */
export const APLATI_VERT = `
	transformed.x *= 1.0 - smoothstep( 0.0, ${MUR_TUILERIES.aplati.prof.toFixed(3)}, cameraPosition.x - ${MUR_FACE.toFixed(3)} ) * ( 1.0 - smoothstep( ${(MUR_TUILERIES.haut + MUR_TUILERIES.aplati.haut[0]).toFixed(3)}, ${(MUR_TUILERIES.haut + MUR_TUILERIES.aplati.haut[1]).toFixed(3)}, cameraPosition.y ) );`;
