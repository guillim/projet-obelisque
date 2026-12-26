// Contexte partagé des pièces du décor (T59d) : la scène, les listes tenues à jour à chaque image, et ce qu'une pièce laisse
// aux suivantes. Les pièces sont appelées dans l'ordre de la liste de `scene.ts` : cet ordre est celui de création des
// maillages et des matériaux, dont dépendent le tri du rendu (`material.id`), le préchauffage (T34) et les tâches différées.
import { fenetrer, trierInstances } from './fenetre';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three';
import type { Prop } from '@shared/world';
import { vcMetal } from '../ornements';
import type { stageGeo } from '../concert';
import type { Groundmaps } from './sol-texture';
import type { PalaisMat } from './palais';
import type { RenduDeuxRoues } from './deux-roues';
import { hypot } from '@shared/maths';
import { effacable } from './efface';
import { depliee, ecrireBloc, VIDE, type AFondre } from './fusion';

/** Une pièce du décor : construit sa part de la place dans `d.scene`. */
/** T444 : une pièce longue est un générateur ; chaque `yield` rend la main à l'écran de chargement, une promesse rendue est attendue. */
export type Piece = (d: Decor) => void | Generator<Promise<unknown> | undefined, void, void>;

/** Exemplaires de `lodSet` retirés pour un temps (réverbères sur la piste de la patinoire de Noël, decor/noel.ts) ; `n` change quand la liste change. */
export const RETIRES: { f: ((x: number, y: number) => boolean) | null; n: number } = { f: null, n: 0 };
export class Decor {
  /** Niveaux de détail réaffectés selon la position du joueur, dans l'ordre de création. */
  readonly lods: ((px: number, py: number) => void)[] = [];
  /** Constructions différées après la scène (niveaux proches sculptés, jardins), une par tâche, dans cet ordre (T34). */
  readonly differe: (() => unknown)[] = [];
  /** Animations à chaque image (soleil, eau, embruns, objets qui tombent, lisses, vent, drapeaux). */
  readonly maj: ((t: number, px: number, py: number) => void)[] = [];
  /** Métal fixe que `reverberes` fusionne avec les ornements de la place (T297) : une pièce bâtie avant elle y pousse sa géométrie `vcMetal`. */
  readonly metal: THREE.BufferGeometry[] = [];
  /** T390 : pièces immobiles de même matière, par groupe, que `fusion` (dernière pièce) réunit en un maillage chacun. */
  readonly groupes = new Map<string, AFondre[]>();
  readonly fondre = <M extends THREE.Mesh>(groupe: string, m: M, o: Partial<Omit<AFondre, 'm'>> = {}): M => { const l = this.groupes.get(groupe) ?? []; this.groupes.set(groupe, l); l.push({ m, garde: false, ...o }); return m; };
  /** T390 : niveaux lointains des familles bâties avant `reverberes`, qui les prend tous dans le maillage des ornements. */
  readonly loins: { geo: THREE.BufferGeometry; rejoindre(hote: THREE.BufferGeometry, debut: number): void }[] = [];
  // Laissés par une pièce aux suivantes
  skyTex!: THREE.CanvasTexture; env!: THREE.Texture; sun!: THREE.DirectionalLight; sunDir!: THREE.Vector3;   // ciel
  pal!: PalaisMat;                                       // materiauxPalais
  sol!: Groundmaps; detail!: THREE.DataTexture;          // sols
  pavM!: THREE.Matrix4[];                                // guerites
  stage!: ReturnType<typeof stageGeo>;                   // reverberes
  props!: Prop[]; knockProp!: (i: number, dx: number, dy: number, now: number) => void; deuxRoue!: RenduDeuxRoues['placer'];   // renversables
  constructor(readonly scene: THREE.Scene, readonly renderer: THREE.WebGLRenderer) {}

  readonly add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, ry = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m); return m;
  };
  readonly inst = (geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[]) => { const im = new THREE.InstancedMesh(geo, mat, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); this.scene.add(im); return im; };
  // Deux niveaux de détail par famille (proche ≤ R m, 45 par défaut ; lointain), réaffectés quand le joueur s'est déplacé de plus de 4 m :
  // 2 draw calls par famille. Couleurs d'instance facultatives (statues noircies ou restaurées), suivies lors des réaffectations.
  // Un niveau proche donné comme fonction (figures sculptées, T7) est calculé plus tard, une famille par tâche après la construction
  // de la scène : le chargement n'attend pas, et d'ici là le niveau proche montre la géométrie lointaine.
  // efface (T251) : [rayon, hauteur] d'une famille haute et mince, dont le niveau proche s'efface entre la caméra et le joueur (efface.ts) ;
  // T256 : suivis des demi-côtés d'une boîte pour ce qui est posé sur un corps large (statue d'une guérite).
  readonly lodSet = (near: THREE.BufferGeometry | (() => THREE.BufferGeometry), farG: THREE.BufferGeometry, ms: THREE.Matrix4[], R = 45, cols?: THREE.Color[], efface?: number[], seul?: { geo: THREE.BufferGeometry; R: number; marge: number }) => {
    if (farG.index && !seul) farG = farG.toNonIndexed();   // T390 : comme les ornements, qu'il rejoint
    const a = new THREE.InstancedMesh(typeof near === 'function' ? farG : near, efface ? effacable(vcMetal, efface[0], efface[1], efface.length > 2 ? [efface[2], efface[3]] : undefined) : vcMetal, ms.length), b = new THREE.InstancedMesh(farG, vcMetal, ms.length), p = new THREE.Vector3(), at = { x: 1e9, y: 1e9 };
    this.scene.add(a, b); if (cols) { a.setColorAt(0, cols[0]); b.setColorAt(0, cols[0]); }
    // T456 : une famille qui s'efface sans teinte en reçoit une blanche (× 1), pour le même programme que les statues teintées des guérites
    else if (efface) a.setColorAt(0, new THREE.Color(1, 1, 1));
    // tri hors champ (revue T7) : sphère englobante des seules instances affichées, recalculée à chaque réaffectation
    // T390 : une fois pris dans les ornements (`loins`), le niveau lointain n'est plus un maillage : chaque exemplaire y a son bloc de
    // sommets. `seul` : une famille lourde et groupée (figures des fontaines, 14 744 triangles) garde le sien : un maillage
    // pour tous les exemplaires, avec leurs deux niveaux lointains (T432 : `seul.geo` au-delà de `seul.R` m), dont un seul part
    let hote: THREE.BufferGeometry | null = null, debut = 0; const loin = ms.map(() => true), niv = new Uint8Array(ms.length);
    if (seul) { b.removeFromParent(); const l = ms.flatMap(m => [farG, seul.geo].map(g => g.clone().applyMatrix4(m))), coupes: number[] = []; l.reduce((n, g) => (coupes.push(n), n + g.index!.count), 0);
      const m = new THREE.Mesh(mergeGeometries(l)!, vcMetal); m.name = 'fontaines-loin'; m.matrixAutoUpdate = false; this.scene.add(m); fenetrer(m, coupes.slice(1), Infinity, p => niv[p >> 1] === (p & 1) + 1); }
    if (!cols) trierInstances(a);   // T432 : le niveau proche aussi (une colonne rostrale en vue en envoyait trois derrière la caméra)
    if (!seul) this.loins.push({ geo: depliee(farG, ms, cols), rejoindre: (h, o) => { hote = h; debut = o; b.removeFromParent(); at.x = 1e9; f(0, 0); } });
    const xy = ms.map(m => { p.setFromMatrixPosition(m); return [p.x, -p.z]; });
    let vu = 0; const f = (px: number, py: number) => { if (vu === RETIRES.n && hypot(px - at.x, py - at.y) < 4) return; const change = vu !== RETIRES.n; vu = RETIRES.n; at.x = px; at.y = py;
      let n = 0, k = 0; ms.forEach((m, i) => { const dist = hypot(xy[i][0] - px, xy[i][1] - py), pres = dist < R;
        const parti = RETIRES.f !== null && RETIRES.f(xy[i][0], xy[i][1]);
        if (seul) niv[i] = pres ? 0 : dist > seul.R + (niv[i] === 2 ? -seul.marge : seul.marge) ? 2 : 1;
        if (hote && (change || loin[i] === pres)) ecrireBloc(hote, debut + i * farG.attributes.position.count, farG, (loin[i] = !pres) && !parti ? m : VIDE);
        if (parti) return;
        const [o, j] = pres ? [a, n++] : [b, k++]; o.setMatrixAt(j, m); if (cols) o.setColorAt(j, cols[i]); });
      a.count = n; b.count = k; a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
      if (cols) a.instanceColor!.needsUpdate = b.instanceColor!.needsUpdate = true;
      a.computeBoundingSphere(); b.computeBoundingSphere(); };
    f(0, 0); this.lods.push(f);
    if (typeof near === 'function') this.differe.push(() => { a.geometry = near(); a.computeBoundingSphere(); });
  };
}
