// T1399 : lire le jeu au sol. Le joueur dirigé porte un anneau doré et une pointe au-dessus de la tête ; le receveur de la passe, un anneau bleu ; s'il
// est hors de l'écran, une flèche au bord, sur la pelouse, montre où il court. T1490 : sous le doigt, la cible comprise : anneau bleu du coéquipier,
// anneau jaune debout dans la cage, anneau rouge sous l'adversaire à tacler. La matière des phares, déjà dans le jeu : aucun programme de plus.
import * as THREE from 'three';
import { ORDRE, SITE, type Match } from '@shared/match-types';
import { hypot } from '@shared/maths';
import { matierePhares } from '../decor/phares';
import { P, versEcran } from './match-camera';
import { camera } from './monde';

const SOL = 0.04, BORD = 0.9;
/** Sommets (x, y, z, opacité) et triangles d'une forme. */
type Forme = { v: number[]; i: number[] };
function anneau(f: Forme, rayons: readonly (readonly [number, number])[], n = 28): void {
  const d = f.v.length / 4, r = rayons.length;
  for (let k = 0; k <= n; k++) for (const [x, o] of rayons) f.v.push(Math.cos(k / n * 2 * Math.PI) * x, SOL, -Math.sin(k / n * 2 * Math.PI) * x, o);
  for (let k = 0; k < n; k++) for (let q = 0; q < r - 1; q++) { const a = d + k * r + q; f.i.push(a, a + 1, a + r, a + 1, a + r + 1, a + r); }
}
function maille(nom: string, f: Forme, teinte: number): THREE.Mesh {
  const n = f.v.length / 4, pos = new Float32Array(n * 3), col = new Float32Array(n * 4), nor = new Float32Array(n * 3), g = new THREE.BufferGeometry(), c = new THREE.Color(teinte);
  for (let k = 0; k < n; k++) { pos.set(f.v.slice(4 * k, 4 * k + 3), 3 * k); col.set([c.r, c.g, c.b, f.v[4 * k + 3]], 4 * k); nor[3 * k + 1] = 1; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(f.i);
  const mat = matierePhares(); mat.setValues({ blending: THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const m = new THREE.Mesh(g, mat); m.name = 'match-' + nom; m.frustumCulled = false; m.visible = false; m.userData.devant = false; return m;
}
/** Ce que vaudrait le trait sous le doigt : ORDRE (0 : rien à montrer), le corps visé (-1 : aucun), le point visé du tir. */
export interface Visee { ordre: number; vers: number; x: number; y: number; z: number }
export interface Marques { readonly groupe: THREE.Group; image(m: Match, alpha: number, montrer: boolean, vise?: Readonly<Visee>): void; liberer(): void }
export function monterMarques(): Marques {
  const dirige: Forme = { v: [], i: [] }, recoit: Forme = { v: [], i: [] }, bord: Forme = { v: [], i: [] }, cage: Forme = { v: [], i: [] }, adverse: Forme = { v: [], i: [] };
  anneau(cage, [[0.3, 0], [0.4, 1], [0.62, 1], [0.7, 0]]); anneau(adverse, [[0.25, 0], [0.72, 0.3], [0.74, 1], [0.95, 1], [1.02, 0]]);
  anneau(dirige, [[0.25, 0], [0.72, 0.28], [0.74, 1], [0.95, 1], [1.02, 0]]); anneau(recoit, [[0.25, 0], [0.72, 0.2], [0.74, 0.9], [0.9, 0.9], [0.97, 0]]);
  // la pointe fait face à la caméra de côté
  const d = dirige.v.length / 4; dirige.v.push(-0.3, 2.62, 0, 1, 0.3, 2.62, 0, 1, 0, 2.2, 0, 1); dirige.i.push(d, d + 2, d + 1);
  bord.v.push(0.9, SOL, 0, 1, -0.5, SOL, 0.75, 1, -0.15, SOL, 0, 1, -0.5, SOL, -0.75, 1); bord.i.push(0, 2, 1, 0, 3, 2);
  const a = maille('dirige', dirige, 0xffd84a), r = maille('receveur', recoit, 0x58d7ff), f = maille('fleche', bord, 0x58d7ff), t = maille('cage', cage, 0xffc233), o = maille('adverse', adverse, 0xff5f4a), groupe = new THREE.Group();
  const tous = [a, r, f, t, o];
  // debout, face à la caméra de côté
  t.rotation.x = Math.PI / 2;
  for (const q of tous) (q.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide;
  groupe.name = 'match-marques'; groupe.add(...tous);
  const poser = (o: THREE.Mesh, x: number, y: number) => o.position.set(SITE.x + x, 0, -(SITE.y + y));
  return {
    groupe,
    image(m, alpha, montrer, vise) {
      const i = m.actif, ordre = vise && montrer ? vise.ordre : ORDRE.rien; a.visible = montrer; r.visible = f.visible = t.visible = o.visible = false; if (!montrer) return;
      // la cible sous le doigt remplace le receveur de la passe précédente
      const v = ordre === ORDRE.passe ? vise!.vers : ordre === ORDRE.rien ? m.vise : -1;
      if (ordre === ORDRE.tir) { t.position.set(SITE.x + vise!.x, vise!.z, -(SITE.y + vise!.y)); t.visible = true; }
      if (ordre === ORDRE.tacle) { const j = vise!.vers; if (j < 0) poser(o, m.balle.x, m.balle.y); else poser(o, m.px[j] + (m.x[j] - m.px[j]) * alpha, m.py[j] + (m.y[j] - m.py[j]) * alpha); o.visible = true; }
      poser(a, m.px[i] + (m.x[i] - m.px[i]) * alpha, m.py[i] + (m.y[i] - m.py[i]) * alpha);
      if (v < 0 || v === i) return;
      const x = m.px[v] + (m.x[v] - m.px[v]) * alpha, y = m.py[v] + (m.y[v] - m.py[v]) * alpha; versEcran(camera, x, y, 1);
      if (P.ok && Math.abs(P.x) < 1 && Math.abs(P.y) < 1) { poser(r, x, y); r.visible = true; return; }
      // hors de l'écran : le dernier point visible, du ballon vers lui
      const b = m.balle; let bas = 0, haut = 1;
      for (let k = 0; k < 8; k++) { const q = (bas + haut) / 2; versEcran(camera, b.x + (x - b.x) * q, b.y + (y - b.y) * q, 0); if (P.ok && Math.abs(P.x) < BORD && Math.abs(P.y) < BORD) bas = q; else haut = q; }
      if (bas > 0) { poser(f, b.x + (x - b.x) * bas, b.y + (y - b.y) * bas); f.rotation.y = Math.atan2(y - b.y, x - b.x); f.visible = hypot(x - b.x, y - b.y) > 2; }
    },
    liberer() { for (const q of tous) { q.geometry.dispose(); (q.material as THREE.Material).dispose(); } },
  };
}
