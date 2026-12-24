// T158 : ce que les gens portent : sac à dos, sacoche en bandoulière, casquette, chapeau de paille, lunettes de soleil. Formes
// faites par ce fichier (aucun fichier, aucune marque), quatre maillages instanciés qui partagent un matériau et un programme :
// au plus quatre appels de dessin, aucun quand personne n'en porte à portée. Chaque objet suit un os du corps dessiné (la matrice
// de peau de cet os, celle qui déforme le maillage : il suit donc chutes, relevés, prises et balancements) et est posé par modèle
// du paquet d'après son maillage au repos : ellipse de la tête au ras du front, plan du dos et de la poitrine, dessus de l'épaule,
// yeux. Un couvre-chef n'est donné qu'aux têtes qu'il recouvre sans rien traverser (ni chignon ni coiffure large).
// Loin, l'œil ne les lit plus : ils s'effacent en trame (aucune transparence) avant la distance où une personne des foules prend
// son corps complet, donc sans saut ; pendant un câlin ou une prise ils s'effacent aussi (les mains de l'autre se posent sur le dos).
import * as THREE from 'three';
import { B } from './squelette';
import { melange } from './motifs';
import type { Proche } from './proches';
import { WORLD } from '@shared/world';
import { OMBRE_U } from '../decor/sol-texture';
import { ombrePlateau, SH } from '../soleil';
import { partSoleil } from './materiaux';
import { feuSurCorps } from '../feux';

export const SAC = 1, SACOCHE = 2, CASQUETTE = 4, PAILLE = 8, LUNETTES = 16;
/** Distances à la caméra (m) : entier en deçà de la première, effacé au-delà de la seconde. Promeneurs (toujours en corps
 *  complet) : jusqu'où un sac se lit encore à la taille du téléphone (une personne fait 21 px à 22 m). Gens des foules : la seconde
 *  reste sous la distance où ils prennent un corps complet (14 m, PRES_D de concert.ts) : ils arrivent sans rien et l'objet se
 *  dessine en approchant ; ils le perdent avant de reprendre leur corps de foule (16 m). */
export const PORTEE = [19, 22] as const, PORTEE_FOULE = [11, 13.5] as const, PORTEE_LUNETTES = [6.5, 9] as const;
/** Vitesse (par seconde) à laquelle les objets s'effacent quand un câlin ou une prise commence, et reviennent ensuite. */
export const PRISE_S = 5;
/** Délai (s) entre la fin d'un câlin ou d'une prise et le début du retour des objets : les bras de l'autre quittent le dos en
 *  ligne droite pendant ce temps (poids de l'étreinte de calin.ts : nul 0,33 s après la fin au plus tôt). Revenu tout de suite, le
 *  sac réapparaissait autour de l'avant-bras encore posé (T164). */
export const DEGAGE_S = 0.4;
const TEINTES = [0x1c2b4a, 0xb3362b, 0x2f2f33, 0xd8a23a, 0x3f5f4a, 0xe9e2d0, 0x8a4b2b].map(h => new THREE.Color(h));
// profondeur du buste (dos → poitrine) et demi-largeur d'épaules du gabarit sur lequel sacs et bretelles sont dessinés
const BUSTE = 0.26, EPAULE = 0.21;

/** Ce que porte une personne, d'après sa graine : rien pour quatre sur dix, un objet pour la plupart des autres, deux pour 8 %. */
export function porte(g: number, chapeau: boolean): number {
  const u = melange(g ^ 0x51ed27) % 100;
  const q = u < 12 ? SAC : u < 22 ? SACOCHE : u < 31 ? CASQUETTE : u < 38 ? PAILLE : u < 50 ? LUNETTES : u < 55 ? SAC | LUNETTES : u < 58 ? SACOCHE | CASQUETTE : u < 60 ? PAILLE | LUNETTES : 0;
  return chapeau ? q : q & ~(CASQUETTE | PAILLE);
}

class Forme {
  pos: number[] = []; nor: number[] = []; col: number[] = []; part: number[] = []; idx: number[] = [];
  /** Ajoute une géométrie : teinte de base (multipliée par la teinte de la personne, sauf `fixe`), sorte (couvre-chefs). */
  plus(g: THREE.BufferGeometry, hex: number, fixe = false, sorte = 0): this {
    const p = g.attributes.position, nm = g.attributes.normal, o = this.pos.length / 3, c = new THREE.Color(hex);
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(nm.getX(i), nm.getY(i), nm.getZ(i)); this.col.push(c.r, c.g, c.b); this.part.push(sorte * 2 + (fixe ? 1 : 0)); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(o + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.idx.push(o + i);
    return this;
  }
  fin(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), f = (a: number[], k: number) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('aCol', f(this.col, 3)); g.setAttribute('aPart', f(this.part, 1));
    g.setIndex(this.idx); return g;
  }
}
/** Pavé arrondi (sphère dont chaque coordonnée est élevée à la puissance p), demi-côtés (a, b, c), centré en (x, y, z). */
function pave(a: number, b: number, c: number, p: number, sw: number, sh: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, sw, sh), q = g.attributes.position as THREE.BufferAttribute, f = (v: number) => Math.sign(v) * Math.abs(v) ** p;
  for (let i = 0; i < q.count; i++) q.setXYZ(i, f(q.getX(i)) * a, f(q.getY(i)) * b, f(q.getZ(i)) * c);
  g.computeVertexNormals(); return g.translate(x, y, z);
}
/** Ruban le long d'une ligne de points, large de `l` dans la direction `w` de chaque point (ou une seule pour tous). */
function ruban(pts: THREE.Vector3[], w: THREE.Vector3 | THREE.Vector3[], l: number): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = [];
  pts.forEach((p, i) => { const d = Array.isArray(w) ? w[i] : w; pos.push(p.x - d.x * l / 2, p.y - d.y * l / 2, p.z - d.z * l / 2, p.x + d.x * l / 2, p.y + d.y * l / 2, p.z + d.z * l / 2); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Repère des sacs : x = 0 le plan du dos, x = BUSTE la poitrine, y = 0 le dessus de l'épaule, z les côtés (gauche : z négatif). */
export function formeSac(): THREE.BufferGeometry {
  const f = new Forme().plus(pave(0.07, 0.2, 0.135, 0.5, 10, 6, -0.078, -0.3, 0), 0xffffff).plus(pave(0.035, 0.1, 0.1, 0.5, 8, 5, -0.155, -0.37, 0), 0xbdbdbd);
  for (const s of [-1, 1]) {
    const pts = [V(-0.01, -0.13, 0.085), V(0.03, -0.035, 0.085), V(0.1, 0.012, 0.085), V(0.19, -0.03, 0.085), V(BUSTE + 0.012, -0.13, 0.085), V(BUSTE + 0.014, -0.24, 0.1), V(0.2, -0.33, 0.158), V(0.05, -0.4, 0.172), V(-0.01, -0.44, 0.135)];
    const w = pts.map((_, i) => i < 6 ? V(0, 0, 1) : V(0.3, 0.95, 0).normalize());
    f.plus(ruban(pts.map(p => V(p.x, p.y, p.z * s)), w, 0.04), 0x26262a, true);
  }
  return f.fin();
}
/** Sacoche en bandoulière : sangle de l'épaule gauche à la hanche droite, poche sur le bas du dos à droite. Même repère. */
export function formeSacoche(): THREE.BufferGeometry {
  const N = 16, pts: THREE.Vector3[] = [], e = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / 3);
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, s = e(Math.cos(a)), q = e(Math.sin(a)); pts.push(V(BUSTE / 2 + q * (BUSTE / 2 + 0.014), -0.248 + s * 0.26, 0.03 - s * 0.13)); }
  return new Forme().plus(ruban(pts, V(0, 0.13, 0.26).normalize(), 0.036), 0x8c8c8c).plus(pave(0.045, 0.085, 0.11, 0.5, 8, 5, -0.052, -0.45, 0.07), 0xffffff).fin();
}
/** Couvre-chefs dans le repère de la tête : y = 0 le ras du front, ellipse de la tête de demi-axes 1, hauteur de la calotte 1.
 *  Sorte 0 : casquette (calotte, visière vers +x) ; sorte 1 : chapeau de paille (calotte droite, ruban, bord large). */
export function formeChapeau(): THREE.BufferGeometry {
  const f = new Forme().plus(new THREE.SphereGeometry(1, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2), 0xffffff, false, 0);
  const vis: THREE.Vector3[] = [], w: THREE.Vector3[] = [];
  for (let i = 0; i <= 6; i++) { const a = (i / 6 - 0.5) * 2.1, r = 1.38 + 0.42 * Math.cos(a * 1.5); vis.push(V((1 + r) / 2 * Math.cos(a), 0.06 - 0.07 * (r - 1), (1 + r) / 2 * Math.sin(a))); w.push(V(Math.cos(a), -0.1, Math.sin(a)).multiplyScalar(r - 0.97)); }
  f.plus(ruban(vis, w, 1), 0xd4d4d4, false, 0);
  const tronc = new THREE.CylinderGeometry(0.88, 1, 1, 10, 2, true).translate(0, 0.5, 0), ty = tronc.attributes.position;
  // le ruban : l'anneau du milieu descendu au tiers de la calotte, la bande du bas en brun
  for (let i = 0; i < ty.count; i++) if (Math.abs(ty.getY(i) - 0.5) < 0.01) { ty.setY(i, 0.3); const k = 1 - 0.12 * 0.3; ty.setX(i, ty.getX(i) / 0.94 * k); ty.setZ(i, ty.getZ(i) / 0.94 * k); }
  const bas = tronc.clone(), haut = tronc.clone(), tri = (g: THREE.BufferGeometry, garde: (y: number) => boolean) => { const ix = g.index!, out: number[] = []; for (let i = 0; i < ix.count; i += 3) { const y = (ty.getY(ix.getX(i)) + ty.getY(ix.getX(i + 1)) + ty.getY(ix.getX(i + 2))) / 3; if (garde(y)) out.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)); } g.setIndex(out); return g; };
  f.plus(tri(haut, y => y > 0.3), 0xd9b877, true, 1).plus(tri(bas, y => y <= 0.3), 0x3a2a20, true, 1);
  f.plus(new THREE.CircleGeometry(0.88, 10).rotateX(-Math.PI / 2).translate(0, 1, 0), 0xcfae6c, true, 1);
  const bord = new THREE.RingGeometry(1, 1.85, 12, 1).rotateX(-Math.PI / 2), by = bord.attributes.position;
  for (let i = 0; i < by.count; i++) if (Math.hypot(by.getX(i), by.getZ(i)) > 1.4) by.setY(i, -0.12);
  bord.computeVertexNormals(); f.plus(bord, 0xd9b877, true, 1);
  return f.fin();
}
/** Lunettes de soleil, en mètres : origine entre les yeux sur le plan des verres, +x devant ; branches vers les oreilles (z = ±0,09). */
export function formeLunettes(): THREE.BufferGeometry {
  const f = new Forme();
  for (const s of [-1, 1]) {
    f.plus(new THREE.CircleGeometry(1, 6).rotateY(Math.PI / 2).scale(1, 0.019, 0.027).translate(0, 0, s * 0.033), 0x0b0b0e, true);
    f.plus(ruban([V(0, 0.006, s * 0.058), V(-0.1, 0.012, s * 0.09)], V(0, 1, 0), 0.007), 0x0b0b0e, true);
  }
  return f.plus(ruban([V(0, 0.007, -0.01), V(0, 0.007, 0.01)], V(0, 1, 0), 0.006), 0x0b0b0e, true).fin();
}

export interface Ajustement { sac: THREE.Matrix4; sacoche: THREE.Matrix4; chapeau: THREE.Matrix4 | null; lunettes: THREE.Matrix4 }
/** Pose des objets sur un modèle du paquet, d'après son maillage au repos (+x devant, y en haut, z côtés). */
export function ajuster(m: Proche): Ajustement {
  const P = m.pos, n = P.length / 3, os = new Uint8Array(n);
  for (let i = 0; i < n; i++) { let k = 0; for (let j = 1; j < 4; j++) if (m.bw[i * 4 + j] > m.bw[i * 4 + k]) k = j; os[i] = m.bi[i * 4 + k]; }
  // tête : sommet, bande sous le sommet (une coiffure large ou un chignon y dépasse), ellipse au ras du front
  let top = -9; for (let i = 0; i < n; i++) if (os[i] === B.head) top = Math.max(top, P[i * 3 + 1]);
  const boite = (y0: number, y1: number) => { let a = 9, b = -9, c = 0; for (let i = 0; i < n; i++) { const y = P[i * 3 + 1]; if (os[i] !== B.head || y < y0 || y > y1) continue; a = Math.min(a, P[i * 3]); b = Math.max(b, P[i * 3]); c = Math.max(c, Math.abs(P[i * 3 + 2])); } return { cx: (a + b) / 2, a: (b - a) / 2, b: c }; };
  const haut = boite(top - 0.05, top - 0.02), yB = top - 0.075, ras = boite(yB, yB + 0.03), H = top - yB;
  let chapeau: THREE.Matrix4 | null = null;
  if (haut.a <= 0.095 && haut.b <= 0.085) {
    let s = 1; for (let i = 0; i < n; i++) if (os[i] === B.head && P[i * 3 + 1] >= yB) s = Math.max(s, Math.hypot((P[i * 3] - ras.cx) / ras.a, P[i * 3 + 2] / ras.b, (P[i * 3 + 1] - yB) / H));
    chapeau = new THREE.Matrix4().makeTranslation(ras.cx, yB, 0).scale(V(ras.a * s + 0.005, H * s + 0.006, ras.b * s + 0.005));
  }
  // yeux : les sommets du globe, au même endroit de l'atlas de tous les modèles (le clignement de proches.ts les y trouve)
  let ex = 0, ey = 0, ek = 0, tempe = 0;
  for (let i = 0; i < n; i++) if (os[i] === B.head && Math.hypot((m.uv[i * 2] - 0.1325) / 0.035, (m.uv[i * 2 + 1] - 0.975) / 0.0233) < 1) { ex += P[i * 3]; ey += P[i * 3 + 1]; ek++; }
  ex /= Math.max(ek, 1); ey /= Math.max(ek, 1);
  for (let i = 0; i < n; i++) if (os[i] === B.head && Math.abs(P[i * 3 + 1] - ey) < 0.02 && P[i * 3] > ex - 0.11) tempe = Math.max(tempe, Math.abs(P[i * 3 + 2]));
  const lunettes = new THREE.Matrix4().makeTranslation(ex + 0.026, ey, 0).scale(V(1, 1, Math.min(1.1, Math.max(0.9, (tempe + 0.004) / 0.09))));
  // buste : plan du dos et de la poitrine entre les épaules et la taille, dessus de l'épaule à 10 cm de l'axe
  const ep = m.joints[B.upperarm_l], tronc = new Set([B.spine_01, B.spine_02, B.spine_03, B.clavicle_l, B.clavicle_r]);
  let dos = 9, poitrine = -9, dessus = -9;
  for (let i = 0; i < n; i++) { const y = P[i * 3 + 1], z = Math.abs(P[i * 3 + 2]); if (!tronc.has(os[i])) continue;
    if (z < 0.1 && y > ep.y - 0.34 && y < ep.y - 0.02) { dos = Math.min(dos, P[i * 3]); poitrine = Math.max(poitrine, P[i * 3]); }
    if (Math.abs(z - 0.1) < 0.015) dessus = Math.max(dessus, y); }
  const buste = new THREE.Matrix4().makeTranslation(dos, dessus, 0).scale(V((poitrine - dos) / BUSTE, 1, Math.abs(ep.z) / EPAULE));
  return { sac: buste, sacoche: buste.clone(), chapeau, lunettes };
}

export interface Accessoires {
  /** Un modèle du paquet est arrivé : sa pose des objets (rang = son rang parmi les corps dessinés du paquet). */
  modele(rang: number, m: Proche): void;
  debut(): void;
  /** La personne de graine g, dessinée sur le modèle `rang` avec les matrices de peau `mats` (12 nombres par os, à partir de off),
   *  à d mètres de la caméra ; k : 1, ou moins pendant un câlin ou une prise ; foule : personne des foules en corps complet. */
  poser(rang: number, g: number, mats: Float32Array, off: number, d: number, k: number, foule: boolean): void;
  fin(): void;
  /** Monde de Noël : tête nue sous le bonnet (ni couvre-chef d'été ni lunettes de soleil) ; les sacs restent. */
  hiver(on: boolean): void;
  /** Tests : les quatre maillages (sac, sacoche, couvre-chef, lunettes). */
  mailles: THREE.InstancedMesh[];
}
const fondu = (d: number, p: readonly [number, number]) => Math.min(1, Math.max(0, (p[1] - d) / (p[1] - p[0])));

export function accessoires(cap: number, scene: THREE.Scene): Accessoires {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uOmbre = OMBRE_U; sh.uniforms.uOmbreK = { value: new THREE.Vector4(0.5 / WORLD.halfW, 0.5 / WORLD.halfH, SH.dx * SH.k, SH.dy * SH.k) };
    // aAcc : teinte de la personne, puis 2 × sorte + présence (0 à 1) ; aPart : 2 × sorte + 1 si la couleur du sommet est fixe.
    // L'ombre cuite de la place est lue une fois par sommet, comme sur les personnes (materiaux.ts, ombreRecue).
    sh.vertexShader = 'attribute vec3 aCol; attribute float aPart; attribute vec4 aAcc; uniform sampler2D uOmbre; uniform vec4 uOmbreK; varying vec3 vAccC; varying float vAccF; varying float vSoleil;\n' + sh.vertexShader.replace('#include <project_vertex>', `float accS = floor( aAcc.a * 0.5 + 0.01 );
	vAccF = aAcc.a - 2.0 * accS; vAccC = mix( aCol * aAcc.rgb, aCol, mod( aPart, 2.0 ) );
	{ vec3 wpA = ( instanceMatrix * vec4( transformed, 1.0 ) ).xyz; vec2 gs = vec2( wpA.x, -wpA.z ) + uOmbreK.zw * max( wpA.y, 0.0 );
	vSoleil = ${partSoleil('gs')};${ombrePlateau('wpA', 'vSoleil')} }
#include <project_vertex>
	if ( abs( floor( aPart * 0.5 + 0.01 ) - accS ) > 0.5 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );`);
    sh.fragmentShader = 'varying vec3 vAccC; varying float vAccF; varying float vSoleil;\n' + sh.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color * vSoleil;'))
      .replace('#include <color_fragment>', `diffuseColor.rgb *= vAccC;
	// présence partielle : trame fixe à l'écran, sans transparence
	if ( vAccF < 0.999 && vAccF <= fract( dot( floor( gl_FragCoord.xy ), vec2( 0.7548776662, 0.5698402910 ) ) ) ) discard;`);
    feuSurCorps(sh, '( instanceMatrix * vec4( transformed, 1.0 ) ).xyz', 'normalize( mat3( instanceMatrix ) * objectNormal )');
    if (!sh.vertexShader.includes('vAccF = aAcc.a') || !sh.fragmentShader.includes('directLight.color * vSoleil;') || !sh.fragmentShader.includes('vAccF <= fract')) throw new Error('accessoires : nuanceur');
  };
  mat.customProgramCacheKey = () => 'accessoires'; mat.userData.nue = true;   // porté par quelqu'un qui bouge : la neige n'y tient pas (neige.ts)
  const mailles = [formeSac(), formeSacoche(), formeChapeau(), formeLunettes()].map((g, j) => {
    const acc = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); acc.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAcc', acc);
    const im = new THREE.InstancedMesh(g, mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.name = `accessoires-${['sac', 'sacoche', 'chapeau', 'lunettes'][j]}`; scene.add(im); return im;
  });
  const aj: (Ajustement | undefined)[] = [], M = new THREE.Matrix4(), nb = [0, 0, 0, 0]; let garde = ~0;
  const un = (j: number, mats: Float32Array, o: number, L: THREE.Matrix4, t: THREE.Color | null, a: number) => {
    const im = mailles[j], k = nb[j]; if (k >= cap) return; nb[j]++;
    M.set(mats[o], mats[o + 1], mats[o + 2], mats[o + 3], mats[o + 4], mats[o + 5], mats[o + 6], mats[o + 7], mats[o + 8], mats[o + 9], mats[o + 10], mats[o + 11], 0, 0, 0, 1).multiply(L);
    im.setMatrixAt(k, M); (im.geometry.attributes.aAcc as THREE.InstancedBufferAttribute).setXYZW(k, t ? t.r : 1, t ? t.g : 1, t ? t.b : 1, a);
  };
  return {
    mailles,
    modele(rang, m) { aj[rang] = ajuster(m); },
    debut() { nb.fill(0); },
    hiver(on) { garde = on ? SAC | SACOCHE : ~0; },
    poser(rang, g, mats, off, d, k, foule) {
      const a = aj[rang]; if (!a) return;
      const q = porte(g, !!a.chapeau) & garde; if (!q) return;
      const f = fondu(d, foule ? PORTEE_FOULE : PORTEE) * k, fl = fondu(d, PORTEE_LUNETTES) * k;
      if (f > 0) {
        if (q & SAC) un(0, mats, off + B.spine_03 * 12, a.sac, TEINTES[(g >>> 8) % 7], f);
        if (q & SACOCHE) un(1, mats, off + B.spine_02 * 12, a.sacoche, TEINTES[(g >>> 8) % 7], f);
        if (q & (CASQUETTE | PAILLE) && a.chapeau) un(2, mats, off + B.head * 12, a.chapeau, TEINTES[(g >>> 12) % 7], (q & PAILLE ? 2 : 0) + f);
      }
      if (q & LUNETTES && fl > 0) un(3, mats, off + B.head * 12, a.lunettes, null, fl);
    },
    fin() { mailles.forEach((im, j) => { im.count = nb[j]; if (!nb[j]) return; const at = im.geometry.attributes.aAcc as THREE.InstancedBufferAttribute;
      im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, nb[j] * 16); im.instanceMatrix.needsUpdate = true; at.clearUpdateRanges(); at.addUpdateRange(0, nb[j] * 4); at.needsUpdate = true; }); },
  };
}
