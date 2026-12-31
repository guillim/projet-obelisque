// Le public du Grand Prix (T737b, T759) : deux cent trente-deux personnes derrière les barrières, des deux côtés, serrées à la
// ligne de départ, par groupes de six ailleurs, surtout le long des lignes droites et des trois endroits larges (T762). Ni squelette, ni texture, ni animation : les corps
// simplifiés de la foule du concert (personnages/foule.ts), leurs bras posés une fois au chargement, fondus dans un seul maillage à
// couleurs de sommets. Un appel de dessin, rien à recalculer pendant la course ; aucune autre foule du jeu ne change. Les deux porteurs
// de drapeau, qui bougent, ont leur propre maillage (gp-drapeaux.ts).
import * as THREE from 'three';
import { bordure, DEPART_S, pose } from '@shared/gp';
import { COURSE, TOUTES_CABINES } from '@shared/passage';
import { SLAB_H } from '@shared/world';
import { FOULE, geometriesFoule } from '../personnages/foule';
import { rng, vcSmooth } from './outils';

/** Un groupe : de l'abscisse `de` à `a` (m), de quel côté (1 : à gauche de la course), combien, et si on le voit à l'arrêt, de près. */
interface Groupe { de: number; a: number; cote: number; n: number; pres?: true }
/** Un groupe de six le long de la barrière. */
const six = (de: number, cote: number): Groupe => ({ de, a: de + 7, cote, n: 6 });
export const GROUPES: readonly Groupe[] = [
  // la ligne de départ, des deux côtés : ce que la grille regarde en attendant les feux
  { de: DEPART_S - 12, a: DEPART_S + 36, cote: 1, n: 21, pres: true }, { de: DEPART_S + 1, a: DEPART_S + 40, cote: -1, n: 19, pres: true },
  // puis dans l'ordre du tour, à droite et à gauche : le Rond-Point, les lignes droites, l'Étoile et le pied de l'Arc, le retour, l'épingle
  ...[165, 303, 508, 605, 652, 700, 875, 1108, 1180, 1246, 1500, 1668, 1905, 2340, 2400, 2720, 3074, 3120, 3450, 3712, 3768].map(s => six(s, -1)),
  ...[165, 535, 1190, 1435, 1820, 2050, 2300, 2445, 3225, 3450, 3600].map(s => six(s, 1)),
];
/** Un porteur de drapeau, debout sur sa marche derrière la barrière : tourné vers la piste, un peu vers les voitures qui arrivent. */
export interface Porteur { x: number; y: number; h: number; corps: number; damier: boolean; /** cap de la piste, et de quel côté il se tient (1 : à gauche) */ cap: number; cote: number }
const porteur = (s: number, cote: number, corps: number, damier: boolean): Porteur => { const p = pose(s, cote * (bordure(s) + 0.85)); return { x: p.x, y: p.y, h: p.h - cote * (Math.PI / 2 + 0.5), corps, damier, cap: p.h, cote }; };
export const PORTEURS: readonly Porteur[] = [porteur(DEPART_S - 14, 1, 0, false), porteur(DEPART_S - 9, -1, 1, true)];
export interface Spectateur { x: number; y: number; /** vers la piste */ h: number; taille: number; corps: number; geste: number; haut: number; pres: boolean }
/** Rouge, blanc, noir et les teintes des monoplaces : ce que portent les supporters ; -1 : le haut du modèle. */
const HAUTS = [0xb51c22, 0x1466c8, 0xe6e6e0, 0x1b1c20, 0xd96a16, 0x1e8a50, 0xd9ae1c, -1, -1, -1];
/** Qui est là, et où : tirage fixe ; deux rangs contre la barrière, personne devant la porte de la cabine ni contre un porteur de drapeau. */
export function spectateurs(): Spectateur[] {
  const r = rng(737), out: Spectateur[] = [], cab = TOUTES_CABINES[COURSE];
  for (const g of GROUPES) for (let k = 0; k < g.n; k++) {
    const rang = k % 3 === 2 ? 1 : 0, s = g.de + (g.a - g.de) * (k + 0.25 + 0.5 * r()) / g.n, p = pose(s, g.cote * (bordure(s) + 0.45 + rang * 0.75 + 0.2 * r()));
    const q: Spectateur = { x: p.x, y: p.y, h: p.h - g.cote * (Math.PI / 2 + (r() - 0.5) * 0.7), taille: 0.94 + 0.13 * r(), corps: Math.floor(r() * FOULE.length), geste: Math.floor(r() * GESTES.length), haut: HAUTS[Math.floor(r() * HAUTS.length)], pres: !!g.pres };
    if (Math.hypot(q.x - cab.x, q.y - cab.y) > 2.2 && PORTEURS.every(o => Math.hypot(q.x - o.x, q.y - o.y) > 1.1)) out.push(q);
  }
  return out;
}

export type V = readonly [number, number, number];
/** Les bras d'un geste : direction du bras puis de l'avant-bras, à gauche puis à droite (x devant, y en haut, z du côté du bras). */
export const PEND: readonly [V, V] = [[0.05, -1, 0.16], [0.2, -0.97, 0.05]];
export type Geste = readonly [readonly [V, V], readonly [V, V]];
const GESTES: readonly Geste[] = [
  // les deux bras levés, un poing levé (chaque main), les mains qui applaudissent, accoudé à la barrière, le téléphone tendu
  [[[0.15, 0.75, 0.55], [0.1, 0.95, 0.15]], [[0.15, 0.75, 0.55], [0.1, 0.95, 0.15]]],
  [[[0.2, 0.8, 0.4], [0.15, 0.97, -0.05]], PEND], [PEND, [[0.2, 0.8, 0.4], [0.15, 0.97, -0.05]]],
  [[[0.4, -0.85, 0.25], [0.8, 0.4, -0.42]], [[0.4, -0.85, 0.25], [0.8, 0.4, -0.42]]],
  [[[0.5, -0.85, 0.15], [0.92, -0.1, -0.15]], [[0.5, -0.85, 0.15], [0.92, -0.1, -0.15]]],
  [PEND, [[0.65, -0.7, 0.1], [0.7, 0.7, -0.15]]],
];
/** Rangs des os d'un bras dans les corps de foule : épaule, coude, poignet, à gauche (z négatif) puis à droite. */
const BRAS = [[7, 8, 9], [11, 12, 13]] as const;

/** Un corps posé : positions, normales (la longueur d'une normale porte l'ombre cuite, foule-ombre.ts), part de chaque sommet
 *  tenue par le bras droit, épaule et main droites. */
export function poser(g: THREE.BufferGeometry, corps: number, geste: Geste): { pos: Float32Array; nor: Float32Array; bras: Float32Array; epaule: THREE.Vector3; main: THREE.Vector3 } {
  const j = FOULE[corps].joints.map(p => new THREE.Vector3(...(p as [number, number, number]))), os = new Map<number, THREE.Matrix4>();
  BRAS.forEach(([e, c, m], i) => {
    const vers = (v: V) => new THREE.Vector3(v[0], v[1], i ? v[2] : -v[2]).normalize(), [b, a] = geste[i];
    const tour = (o: THREE.Vector3, de: number, a2: number, d: THREE.Vector3) => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(j[a2].clone().sub(j[de]).normalize(), d)).setPosition(o);
    // chaque os tourne autour de son articulation, que l'os d'avant a déplacée
    const bras = tour(j[e], e, c, vers(b)), coude = j[c].clone().sub(j[e]).applyMatrix4(bras), avant = tour(coude, c, m, vers(a));
    const nu = (q: THREE.Vector3) => new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z);
    os.set(e, bras.multiply(nu(j[e]))); os.set(c, avant.multiply(nu(j[c]))); os.set(m, os.get(c)!);
  });
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), b = g.getAttribute('aOs'), w = g.getAttribute('aPoids'), pos = new Float32Array(p.count * 3), nor = new Float32Array(p.count * 3), bras = new Float32Array(p.count), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) for (let q = 0; q < 2; q++) {
    const k = q ? 1 - w.getX(i) : w.getX(i), m = os.get(b.getComponent(i, q)); if (!k) continue; if (m && b.getComponent(i, q) >= BRAS[1][0]) bras[i] += k;
    v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); pos[i * 3] += v.x * k; pos[i * 3 + 1] += v.y * k; pos[i * 3 + 2] += v.z * k;
    v.fromBufferAttribute(n, i); if (m) { const l = v.length(); v.transformDirection(m).multiplyScalar(l); } nor[i * 3] += v.x * k; nor[i * 3 + 1] += v.y * k; nor[i * 3 + 2] += v.z * k;
  }
  return { pos, nor, bras, epaule: j[BRAS[1][0]], main: j[BRAS[1][2]].clone().applyMatrix4(os.get(BRAS[1][2])!) };
}

/** Des sommets à fondre en un maillage : position, normale et couleur, tournées et posées avec la personne qui les porte. */
export class Tas {
  pos: number[] = []; nor: number[] = []; col: number[] = []; idx: number[] = []; c = new THREE.Color();
  sommet(s: { x: number; y: number; h: number }, x: number, y: number, z: number, nx: number, ny: number, nz: number, gain = 1): void {
    const ch = Math.cos(s.h), sh = Math.sin(s.h), c = this.c;
    this.pos.push(s.x + x * ch + z * sh, SLAB_H + y, -s.y - x * sh + z * ch); this.nor.push(nx * ch + nz * sh, ny, nz * ch - nx * sh); this.col.push(c.r * gain, c.g * gain, c.b * gain);
  }
  /** Un corps posé, son haut teint (-1 : celui du modèle), les pieds à `sol` au-dessus du trottoir. */
  personne(s: { x: number; y: number; h: number }, g: THREE.BufferGeometry, q: ReturnType<typeof poser>, taille: number, haut: number, sol = 0): void {
    const k = g.getAttribute('aClasse'), a = g.getAttribute('aCouleur'), de = this.pos.length / 3, teinte = new THREE.Color(haut >= 0 ? haut : 0);
    for (let i = 0; i < q.pos.length; i += 3) {
      const nx = q.nor[i], ny = q.nor[i + 1], nz = q.nor[i + 2], ombre = Math.min(1, Math.hypot(nx, ny, nz)), l = ombre || 1, v = i / 3;
      if (haut >= 0 && k.getX(v) === HAUT) this.c.copy(teinte); else this.c.setRGB(a.getX(v), a.getY(v), a.getZ(v), THREE.SRGBColorSpace);
      this.sommet(s, q.pos[i] * taille, sol + q.pos[i + 1] * taille, q.pos[i + 2] * taille, nx / l, ny / l, nz / l, ombre);
    }
    const ix = g.index!; for (let i = 0; i < ix.count; i++) this.idx.push(de + ix.getX(i));
  }
  geometrie(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry(); for (const [n, t] of [['position', this.pos], ['normal', this.nor], ['color', this.col]] as const) geo.setAttribute(n, new THREE.Float32BufferAttribute(t, 3));
    geo.setIndex(this.idx); return geo;
  }
}
/** Classe d'un sommet de vêtement du haut dans les corps de foule. */
const HAUT = 1;

/** Le public, caché : un maillage d'une seule instance (`vcSmooth` n'est préchauffé qu'en instances : aucun programme de plus). */
export function publicGp(corps = geometriesFoule()): THREE.InstancedMesh {
  const t = new Tas();
  for (const s of spectateurs()) { const g = corps[s.corps][s.pres ? 1 : 2]; t.personne(s, g, poser(g, s.corps, GESTES[s.geste]), s.taille, s.haut); }
  const m = new THREE.InstancedMesh(t.geometrie(), vcSmooth, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.name = 'gp-public'; return m;
}
