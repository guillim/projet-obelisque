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
import { OMBRE_U } from '../decor/sol-texture';
import { tondre } from '../decor/parc-pelouse';
import { OMBRE_K } from '../personnages/materiaux';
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

/** Fuseau de rayon 1 et de longueur 1 le long de y, quatre pans, ouvert au pied : 12 triangles. Un texel de la carte fait 7 cm à la caméra du match : plus fin ne s'y voit pas. */
function fuseau(): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry([[1.06, 0.03], [0.96, 0.92], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 4), c = new Float32Array(g.attributes.position.count * 3).fill(1);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv');
  // l'anneau de chaque pôle est réduit à un point : ses triangles plats sont retirés
  const i = g.index!.array, p = g.attributes.position, garde: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (let t = 0; t < i.length; t += 3) { a.fromBufferAttribute(p, i[t]); b.fromBufferAttribute(p, i[t + 1]).sub(a); d.fromBufferAttribute(p, i[t + 2]).sub(a); if (b.cross(d).length() > 1e-6) garde.push(i[t], i[t + 1], i[t + 2]); }
  g.setIndex(garde); return g;
}

/** L'ombre du toit, dans la couche d'ombre cuite que les corps lisent déjà à chaque sommet et qui est vide hors de la place : la couche du match prend sa place
 *  et son échelle, puis rend les deux. Rien n'est donc calculé de plus à Paris. La lecture est centrée sur (0, 0) : d'où une image haute, utile au bout. */
const TOIT = { l: 128, h: 2048, demiX: 64, demiY: 2200 } as const;
function ombrerCorps(): () => void {
  const { l, h, demiX, demiY } = TOIT, d = new Uint8Array(l * h);
  for (let j = 0; j < h; j++) { const y = (0.5 - (j + 0.5) / h) * 2 * demiY; if (Math.abs(y - SITE.y) < 75) for (let i = 0; i < l; i++) d[j * l + i] = Math.round(255 * (1 - soleilStade(((i + 0.5) / l - 0.5) * 2 * demiX, y))); }
  const t = new THREE.DataTexture(d, l, h, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const K = OMBRE_K.value, x = K.x, y = K.y, paris = OMBRE_U.value; OMBRE_U.value = t; K.x = 0.5 / demiX; K.y = 0.5 / demiY;
  return () => { if (OMBRE_U.value === t) OMBRE_U.value = paris; K.x = x; K.y = y; t.dispose(); };
}

/** Côté d'une case (m), et plus grande étendue d'un triangle vu du soleil (`match-ombres.test.ts` la vérifie). */
const CASE = 4, PLUS = 7;
/** Lire la carte d'ombre sur toute la pelouse coûtait 10 % du temps d'image. Ses triangles (5 m au plus) sont donc rangés à chaque image en deux dessins de
 *  mêmes points et même matière : ceux qu'une ombre peut toucher la lisent, les autres non. L'image est la même. Les couper en quatre coûte bien plus en points (+17 % au lieu de +4 %) que les pixels épargnés. */
class Pelouse {
  private readonly lit: THREE.Mesh; private readonly reste: THREE.BufferGeometry; private readonly index: THREE.BufferAttribute;
  private readonly bornes: Float32Array; private readonly touche: Int32Array; private readonly debut: Uint16Array; private readonly ranges: Uint16Array;
  private readonly u: number; private readonly s: number; private readonly nu: number; private readonly ns: number; private tour = 1; private lus = 0; readonly zones = new Float32Array(N_CORPS * 4); n = 0;
  constructor(private readonly o: THREE.Mesh, gx: number, gy: number) {
    const g = this.reste = o.geometry, P = g.attributes.position, I = g.index!, T = I.count / 3; this.touche = new Int32Array(T); this.bornes = new Float32Array(T * 4);
    for (let t = 0; t < T; t++) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let k = 0; k < 3; k++) { const j = I.getX(t * 3 + k), x = SITE.x + P.getX(j), y = SITE.y - P.getZ(j), u = x * gy - y * gx, s = x * gx + y * gy; a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, s); d = Math.max(d, s); } this.bornes.set([a, b, c, d], t * 4); }
    // rangés par case de CASE m (coin du triangle), vues du soleil : un corps ne regarde que les siennes, et celles d'un triangle avant
    const B = this.bornes; let u = 1e9, s = 1e9, U = -1e9, S = -1e9; for (let b = 0; b < T * 4; b += 4) { u = Math.min(u, B[b]); s = Math.min(s, B[b + 2]); U = Math.max(U, B[b]); S = Math.max(S, B[b + 2]); }
    this.u = u; this.s = s; const nu = this.nu = Math.floor((U - u) / CASE) + 1, ns = this.ns = Math.floor((S - s) / CASE) + 1, de = this.debut = new Uint16Array(nu * ns + 1), ou = (t: number) => Math.floor((B[t * 4 + 2] - s) / CASE) * nu + Math.floor((B[t * 4] - u) / CASE);
    this.ranges = Uint16Array.from({ length: T }, (_, t) => t).sort((p, q) => ou(p) - ou(q)); for (let t = 0; t < T; t++) de[ou(t) + 1]++; for (let k = 0; k < nu * ns; k++) de[k + 1] += de[k];
    const copie = (): THREE.BufferGeometry => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(this.index); q.boundingSphere = g.boundingSphere; return q; };
    this.index = new THREE.BufferAttribute(new Uint16Array(I.array), 1); this.index.setUsage(THREE.DynamicDrawUsage); o.geometry = copie(); g.dispose();
    const m = this.lit = new THREE.Mesh(copie(), o.material); m.name = 'parc-pelouse-ombres'; m.userData.devant = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.renderOrder = o.renderOrder; tondre(m); o.parent!.add(m); m.updateMatrixWorld(true); o.receiveShadow = false;
  }
  /** `zones` : pour chacun des `n` corps, l'emprise de son ombre au sol, en travers du soleil puis le long. */
  ranger(): void {
    const B = this.bornes, Z = this.zones, F = this.touche, T = F.length, { nu, ns, debut, ranges } = this, tour = ++this.tour; let change = tour === 2, c = 0;
    for (let z = 0; z < this.n * 4; z += 4) {
      const u0 = Z[z], u1 = Z[z + 1], s0 = Z[z + 2], s1 = Z[z + 3], i0 = Math.max(0, Math.floor((u0 - PLUS - this.u) / CASE)), i1 = Math.min(nu - 1, Math.floor((u1 - this.u) / CASE)), j1 = Math.min(ns - 1, Math.floor((s1 - this.s) / CASE));
      if (i1 < i0) continue;
      for (let j = Math.max(0, Math.floor((s0 - PLUS - this.s) / CASE)); j <= j1; j++) for (let k = debut[j * nu + i0], fin = debut[j * nu + i1 + 1]; k < fin; k++) {
        const t = ranges[k], b = t * 4; if (F[t] === tour || B[b + 1] <= u0 || B[b] >= u1 || B[b + 3] <= s0 || B[b + 2] >= s1) continue;
        if (F[t] !== tour - 1) change = true; F[t] = tour; c++;
      }
    }
    if (c !== this.lus) { this.lus = c; change = true; } if (!change) return;
    const de = this.reste.index!.array, a = this.index.array; let i = 0, j = c * 3;
    for (let t = 0, k = 0; t < T; t++, k += 3) if (F[t] === tour) { a[i++] = de[k]; a[i++] = de[k + 1]; a[i++] = de[k + 2]; } else { a[j++] = de[k]; a[j++] = de[k + 1]; a[j++] = de[k + 2]; }
    this.index.needsUpdate = true; this.lit.geometry.setDrawRange(0, c * 3); this.lit.visible = c > 0; this.o.geometry.setDrawRange(c * 3, (T - c) * 3);
  }
  liberer(): void { this.lit.removeFromParent(); this.lit.geometry.dispose(); this.o.geometry.dispose(); this.o.geometry = this.reste; this.o.receiveShadow = true; }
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
  corps.count = 0; corps.castShadow = true; corps.onBeforeShadow = () => { corps.count = nf; }; corps.onAfterShadow = () => { corps.count = 0; };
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
  // la pelouse arrive dans la scène après les corps
  let pelouse: Pelouse | null = null; const rendreCouche = ombrerCorps(), GROS = Math.max(...FUSEAUX.map(f => Math.max(f[5], f[6])));
  let n = 0, nf = 0;
  function tache(t: number, x: number, z: number, c: number, l: number, e: number): void { tuile.array[n] = t; M.makeRotationY(c).scale(Z.set(l, 1, e)).setPosition(x, 0, z); sol.setMatrixAt(n++, M); }
  return {
    groupe,
    image(x, y, cadre) {
      cadrer(x, y, cadre); n = nf = 0;
      if (!pelouse) { const o = scene.getObjectByName('parc-pelouse') as THREE.Mesh | undefined; if (o) pelouse = new Pelouse(o, gx, gy); }
      // marge : rayon du fuseau (sa hauteur glisse aussi le long du soleil), flou et filtre de la carte
      const tu = 2 * reglee!.u / soleil.shadow.mapSize.x, ts = 2 * reglee!.v / soleil.shadow.mapSize.y * montee, mu = GROS + (reglee!.flou + 1.5) * tu, ms = GROS * (1 + SH.k * L) + (reglee!.flou + 1.5) * ts; let nz = 0;
      for (let i = 0; i < N_CORPS; i++) {
        const p = place0 + i, e = people.habille(p), vu = people.os(p, B.pelvis, O, R);
        if (!vu) continue;
        if (faits[i] !== e) { tailler(i); faits[i] = e; }
        let u0 = 1e9, u1 = -1e9, s0 = 1e9, s1 = -1e9;
        for (let f = 0; f < NF; f++) {
          people.os(p, FUSEAUX[f][0], O, R); corps.setMatrixAt(nf + f, O.multiply(M.fromArray(locales, (i * NF + f) * 16)));
          for (let k = 0, q = O.elements; k < 2; k++) { const X = q[12] + k * q[4], Y = -q[14] - k * q[6], u = X * gy - Y * gx, s = X * gx + Y * gy + (q[13] + k * q[5]) * SH.k * L; u0 = Math.min(u0, u); u1 = Math.max(u1, u); s0 = Math.min(s0, s); s1 = Math.max(s1, s); }
        }
        // un corps dont l'ombre n'atteint pas la boîte : le suivant prend sa place
        u0 -= mu; u1 += mu; s0 -= ms; s1 += ms; const lu = u1 > cu - reglee!.u && u0 < cu + reglee!.u && s1 > cs - reglee!.v * montee && s0 < cs + reglee!.v * montee; if (lu) nf += NF;
        if (pelouse && lu && OMBRE_CENTRE.on) { const Z = pelouse.zones; Z[nz] = u0; Z[nz + 1] = u1; Z[nz + 2] = s0; Z[nz + 3] = s1; nz += 4; }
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
      if (pelouse) { pelouse.n = nz / 4; pelouse.ranger(); }
      sol.count = n; sol.instanceMatrix.needsUpdate = tuile.needsUpdate = corps.instanceMatrix.needsUpdate = true;
    },
    liberer() {
      pelouse?.liberer(); rendreCouche(); groupe.removeFromParent(); geo.dispose(); corps.dispose(); sol.geometry.dispose(); sol.dispose();
      cam.left = avant.l; cam.right = avant.r; cam.bottom = avant.b; cam.top = avant.t; cam.updateProjectionMatrix(); soleil.shadow.radius = avant.flou;
    },
  };
}
