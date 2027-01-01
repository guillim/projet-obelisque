// T1403 : les ombres des 22 joueurs et de l'arbitre. Chaque corps posé prête ses os à treize fuseaux grossiers, d'un seul maillage instancié que
// seule la carte d'ombre du soleil dessine : l'ombre suit la foulée, se détache des pieds en l'air, ne noircit pas deux fois et s'efface d'elle-même
// sous le toit. La boîte de cette carte, faite pour Paris, est recadrée sur l'action, puis rendue à la sortie. S'y ajoutent des taches douces sous
// chaque chaussure et sous un corps couché, et la silhouette au sol de qui est hors de la boîte ou de tous si le garde-fou coupe la carte.
// Aucun programme de plus : matière et taches sont celles de la ville. Rien n'est alloué par image.
import * as THREE from 'three';
import { N_CORPS, SITE } from '@shared/match-types';
import { CORPS_MARGE, TACHE, taches } from '../contact';
import { vcSmooth } from '../decor/outils';
import { B, sstep } from '../personnages/squelette';
import type { People } from '../personnages/rendu';
import { OMBRE_CENTRE, SH, soleilStade } from '../soleil';

/** Fuseaux : os porteur, articulation de départ, d'arrivée (-1 : droit vers le haut), ce qui dépasse aux deux bouts (m), demi-épaisseurs (m) d'avant en arrière et en travers. */
const FUSEAUX: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [B.spine_01, B.pelvis, B.spine_03, 0.13, 0.08, 0.125, 0.175], [B.spine_03, B.spine_03, B.neck_01, 0.08, 0.03, 0.125, 0.195], [B.head, B.head, -1, 0.06, 0.24, 0.1, 0.085],
  ...[[B.upperarm_l, B.lowerarm_l, B.hand_l, B.thigh_l, B.calf_l, B.foot_l, B.ball_l], [B.upperarm_r, B.lowerarm_r, B.hand_r, B.thigh_r, B.calf_r, B.foot_r, B.ball_r]].flatMap(([bras, avant, main, cuisse, mollet, pied, pointe]) => [
    [bras, bras, avant, 0.05, 0.03, 0.06, 0.06], [avant, avant, main, 0.03, 0.15, 0.045, 0.045], [cuisse, cuisse, mollet, 0.06, 0.05, 0.1, 0.095], [mollet, mollet, pied, 0.05, 0.05, 0.062, 0.062], [pied, pied, pointe, 0.07, 0.08, 0.045, 0.045],
  ] as [number, number, number, number, number, number, number][]),
];
const NF = FUSEAUX.length, PIEDS = [[B.foot_l, B.ball_l], [B.foot_r, B.ball_r]] as const;
/** Boîte de la carte d'ombre (m) : demi-largeurs en travers du soleil et le long de sa montée (deux fois plus au sol), flou en texels. Vue de jeu ; ralenti et présentation ; visages. */
export const BOITE = { jeu: { u: 38, v: 22, flou: 1 }, moyen: { u: 25, v: 18, flou: 1.5 }, pres: { u: 14, v: 9, flou: 2 } } as const;
type Cadre = keyof typeof BOITE;
/** Tache d'une chaussure : longueur, largeur (m), hauteur de semelle où elle a disparu. */
const SEMELLE = { l: 0.46, e: 0.27, haut: 0.2 } as const;

/** Fuseau de rayon 1 et de longueur 1 le long de y, cinq pans : 20 triangles. */
function fuseau(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry([[0, 0], [1, 0.14], [0.88, 0.92], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 5), c = new Float32Array(g.attributes.position.count * 3).fill(1);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv');
  // l'anneau de chaque pôle est réduit à un point : ses triangles plats sont retirés
  const i = g.index!.array, p = g.attributes.position, garde: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (let t = 0; t < i.length; t += 3) { a.fromBufferAttribute(p, i[t]); b.fromBufferAttribute(p, i[t + 1]).sub(a); d.fromBufferAttribute(p, i[t + 2]).sub(a); if (b.cross(d).length() > 1e-6) garde.push(i[t], i[t + 1], i[t + 2]); }
  g.setIndex(garde); return g;
}

interface Ombres { groupe: THREE.Group; image(x: number, y: number, cadre: Cadre): void; liberer(): void }
let montees: Ombres | null = null;
/** Les corps `place0`… reçoivent leur ombre dans `scene` ; `retirerOmbres` rend la carte d'ombre à Paris. */
export function monterOmbres(scene: THREE.Scene, people: People, place0: number): void { retirerOmbres(); montees = creer(scene, people, place0); }
export function retirerOmbres(): void { montees?.liberer(); montees = null; }
/** À chaque image, une fois les corps posés et la caméra placée : (x, y), mètres du terrain, est le milieu de ce que l'on voit. */
export function imageOmbres(x: number, y: number, cadre: Cadre): void { montees?.image(x, y, cadre); }

function creer(scene: THREE.Scene, people: People, place0: number): Ombres {
  const groupe = new THREE.Group(), geo = fuseau(), N = N_CORPS * NF, corps = new THREE.InstancedMesh(geo, vcSmooth, N), { im: sol, tuile } = taches(N_CORPS * 4);
  groupe.name = 'match-ombres'; corps.name = 'match-ombres-corps'; sol.name = 'match-ombres-sol';
  for (const o of [corps, sol]) { o.userData.devant = false; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
  tuile.setUsage(THREE.DynamicDrawUsage); sol.renderOrder = 1; sol.count = 0;
  // dans l'image : aucun exemplaire, donc aucun appel ; dans la carte d'ombre : tous
  corps.count = 0; corps.castShadow = true; corps.onBeforeShadow = () => { corps.count = N; }; corps.onAfterShadow = () => { corps.count = 0; };
  groupe.add(corps, sol); scene.add(groupe);

  const soleil = scene.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight && o.castShadow) as THREE.DirectionalLight, cam = soleil.shadow.camera, avant = { l: cam.left, r: cam.right, b: cam.bottom, t: cam.top, flou: soleil.shadow.radius };
  const L = Math.hypot(SH.dx, SH.dy), gx = SH.dx / L, gy = SH.dy / L, montee = Math.hypot(1, SH.k * L), vers = new THREE.Vector3(-SH.dx * SH.k, 1, SH.dy * SH.k).normalize().multiplyScalar(80);
  let reglee: typeof BOITE[Cadre] | null = null, cu = 0, cs = 0;
  function cadrer(x: number, y: number, cadre: Cadre): void {
    const b = BOITE[cadre];
    if (b !== reglee) { reglee = b; cam.left = -b.u; cam.right = b.u; cam.bottom = -b.v; cam.top = b.v; cam.updateProjectionMatrix(); soleil.shadow.radius = b.flou; }
    // centre par texels entiers de la carte, vus du soleil : l'ombre ne scintille pas quand la caméra glisse
    const tu = 2 * b.u / soleil.shadow.mapSize.x, ts = 2 * b.v / soleil.shadow.mapSize.y * montee, X = SITE.x + x, Y = SITE.y + y;
    cu = Math.round((X * gy - Y * gx) / tu) * tu; cs = Math.round((X * gx + Y * gy) / ts) * ts;
    const cx = cu * gy + cs * gx, cy = cs * gy - cu * gx;
    soleil.target.position.set(cx, 0, -cy); soleil.position.copy(soleil.target.position).add(vers); soleil.target.updateMatrixWorld();
  }

  // forme de chaque fuseau dans le corps au repos, refaite quand le corps d'une place change
  const locales = new Float32Array(N * 16), faits = new Int16Array(N_CORPS).fill(-9), O = new THREE.Matrix4(), M = new THREE.Matrix4(), R = new THREE.Vector3(), A = new THREE.Vector3(), E = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), cap = Math.atan2(SH.dy, SH.dx);
  function tailler(i: number): void {
    for (let f = 0; f < NF; f++) {
      const [, de, a, d0, d1, ex, ez] = FUSEAUX[f]; people.os(place0 + i, de, O, A); if (a < 0) E.copy(A).setY(A.y + 1e-3); else people.os(place0 + i, a, O, E);
      E.sub(A); const l = E.length(); E.divideScalar(l); A.addScaledVector(E, -d0);
      // z du corps (en travers) reste en travers, sauf pour un bras tendu de côté
      X.set(0, 0, 1); if (Math.abs(E.z) > 0.9) X.set(1, 0, 0); X.cross(E).normalize(); if (X.lengthSq() < 0.5) X.set(1, 0, 0); Z.crossVectors(X, E).normalize();
      O.makeBasis(X.multiplyScalar(ex), E.multiplyScalar((a < 0 ? 0 : l) + d0 + d1), Z.multiplyScalar(ez)).setPosition(A).toArray(locales, (i * NF + f) * 16);
    }
  }
  let n = 0;
  function tache(t: number, x: number, z: number, c: number, l: number, e: number): void { tuile.array[n] = t; M.makeRotationY(c).scale(Z.set(l, 1, e)).setPosition(x, 0, z); sol.setMatrixAt(n++, M); }
  const rien = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    groupe,
    image(x, y, cadre) {
      cadrer(x, y, cadre); n = 0;
      for (let i = 0; i < N_CORPS; i++) {
        const p = place0 + i, e = people.habille(p), vu = people.os(p, B.pelvis, O, R);
        if (!vu) { for (let f = 0; f < NF; f++) corps.setMatrixAt(i * NF + f, rien); continue; }
        if (faits[i] !== e) { tailler(i); faits[i] = e; }
        for (let f = 0; f < NF; f++) { people.os(p, FUSEAUX[f][0], O, R); corps.setMatrixAt(i * NF + f, O.multiply(M.fromArray(locales, (i * NF + f) * 16))); }
        let bas = 9;
        for (let k = 0; k < 2; k++) {
          people.os(p, PIEDS[k][1], O, E); people.os(p, PIEDS[k][0], O, A); const repos = E.y; A.applyMatrix4(O); E.applyMatrix4(O);
          const h = Math.max(0, E.y - repos), f = 1 - sstep(0.02, SEMELLE.haut, h); bas = Math.min(bas, h);
          if (f > 0) tache(TACHE.PIEDS, A.x * 0.4 + E.x * 0.6, A.z * 0.4 + E.z * 0.6, Math.atan2(A.z - E.z, E.x - A.x), SEMELLE.l * f, SEMELLE.e * f);
        }
        // couché ou assis : le bassin touche l'herbe
        people.os(p, B.spine_03, O, E); E.applyMatrix4(O); people.os(p, B.pelvis, O, A); A.applyMatrix4(O); const couche = 1 - sstep(0.18, 0.5, A.y);
        if (couche > 0) tache(TACHE.PIEDS, (A.x + E.x) / 2, (A.z + E.z) / 2, Math.atan2(A.z - E.z, E.x - A.x), 0.95 * couche, 0.6 * couche);
        // hors de la boîte, ou carte coupée par le garde-fou : la silhouette au sol, plus étroite à l'approche du bord ; aucune sous le toit
        const Y = -A.z, b = reglee!, dehors = Math.max(Math.abs(A.x * gy - Y * gx - cu) - b.u, Math.abs(A.x * gx + Y * gy - cs) - b.v * montee);
        const w = (OMBRE_CENTRE.on ? sstep(-0.5, 2.5, dehors) : 1) * soleilStade(A.x, Y);
        if (w > 0.01) { const len = 1.7 * SH.k * (1 - 0.72 * couche) + CORPS_MARGE, o = len / 2 - CORPS_MARGE + Math.min(3, bas) * SH.k; tache(TACHE.CORPS, A.x + SH.dx * o, A.z - SH.dy * o, cap, len, 0.62 * w); }
      }
      sol.count = n; sol.instanceMatrix.needsUpdate = tuile.needsUpdate = corps.instanceMatrix.needsUpdate = true;
    },
    liberer() {
      groupe.removeFromParent(); geo.dispose(); corps.dispose(); sol.geometry.dispose(); sol.dispose();
      cam.left = avant.l; cam.right = avant.r; cam.bottom = avant.b; cam.top = avant.t; cam.updateProjectionMatrix(); soleil.shadow.radius = avant.flou;
    },
  };
}
