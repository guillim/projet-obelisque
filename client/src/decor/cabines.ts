// Toilettes de chantier du passage secret (T64a) : cinq cabines de plastique moulé (turquoise, bleu nuit, blanc), un peu
// poussiéreuses, alignées de travers au pied du pavillon de Lyon (shared/passage.ts). Un seul maillage à couleurs de sommets
// pour les cabines (matériau commun du mobilier : aucun programme nouveau), plus deux objets pour la cabine du passage : sa
// porte, sur ses gonds, et la lumière colorée qui passe dessous (invisible tant qu'elle est éteinte : aucun draw call).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundAt, SLAB_H } from '@shared/world';
import { ASSAUT, CABINE_DEMI as W, CABINE_H, COURSE, GIVREE, PIGEON, RUE, SECRETE, TOUTES_CABINES } from '@shared/passage';
import { box, colored, cyl, rng, vcFlat, type Part } from './outils';
import type { Decor } from './contexte';
import { ecrireBloc } from './fusion';
import { creerFeuille } from './feuille-records';

const COQUES = [0x1d3566, 0x2a9bb0, 0x2593a8, 0xe6e8e4, 0x1a2f5c, 0xd9822b, TOUTES_CABINES[PIGEON].hote!.teinte, TOUTES_CABINES[ASSAUT].hote!.teinte];   // une teinte par cabine (orange chantier : le Grand Prix ; gris-bleu de pigeon : T1323 ; gris des toilettes de rue : T1464) ; la cabine du passage : turquoise
const POUSSIERE = 0xb8a98a;
const ARC = [0xe8312f, 0xf08a24, 0xf2d230, 0x3fae4a, 0x2f6fd6, 0x7d3fb8];   // bande arc-en-ciel de la cabine du passage
const GIVRE = [0xffffff, 0xd8f0ff, 0xa9dcff, 0xd8f0ff, 0xffffff];   // cabine du monde de Noël : flocon et lueur glacée
const ROUCOULE = [0x2f8f6c, 0x6fdcae, 0xd6f3e6, 0x6fdcae, 0x2f8f6c];   // T1323 ; T1465 : le vert du cou d'un pigeon, celui de son titre (sans le violet, qui tirait vers l'arc-en-ciel)
const NEUTRE = [0xffffff];   // T1465 : une cabine sans couleur à elle ; l'arc-en-ciel est à la Playa seule
const OR_DOME = [0xc8962c, 0xe9b548, 0xfff0c0, 0xe9b548, 0xc8962c];   // T1435 : l'or du dôme des Invalides (T1464 : sur la porte de leurs toilettes)
const PORTE_L = 0.86, PORTE_H = 1.98, SEUIL = 0.14;

const melange = (a: number, b: number, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();

const MUR = 0.05, NOIR = 0x101216;   // épaisseur des parois et teinte de l'intérieur de la cabine du passage

/** Cabine du passage : une vraie embrasure de porte et un intérieur sombre (sol, parois, fond), au lieu d'un bloc plein. */
function creuse(sale: number, teinte: number, socle: number): Part[] {
  const bas = 0.46, haut = CABINE_H - 0.1, dedans = W - MUR, cote = W - PORTE_L / 2, linteau = SEUIL + PORTE_H;
  const p: Part[] = [
    [box(2 * W, 0.02, 2 * W, 0, 0.01, 0), NOIR],                                        // plancher, au ras du sol
    [box(0.01, haut, 2 * dedans, -dedans + 0.005, haut / 2, 0), NOIR],                  // doublure du fond
    [box(2 * dedans, 0.01, 2 * dedans, 0, haut - 0.005, 0), NOIR],                      // plafond
    [box(MUR, 0.12, 2 * W + 0.06, -W + MUR / 2 - 0.03, 0.06, 0), socle],
    [box(MUR, CABINE_H - 0.1 - linteau, PORTE_L, W - MUR / 2, (CABINE_H - 0.1 + linteau) / 2, 0), teinte],   // linteau
  ];
  // parois : bas poudré de poussière, puis la teinte
  for (const [y0, y1, c] of [[0, bas, sale], [bas, haut, teinte]]) {
    const h = y1 - y0, y = y0 + h / 2;
    p.push([box(MUR, h, 2 * W, -W + MUR / 2, y, 0), c]);
    for (const s of [-1, 1]) p.push([box(2 * W, h, MUR, 0, y, s * (W - MUR / 2)), c], [box(MUR, h, cote, W - MUR / 2, y, s * (W - cote / 2)), c]);
  }
  for (const s of [-1, 1]) p.push(
    [box(2 * dedans, haut, 0.01, 0, haut / 2, s * (dedans - 0.005)), NOIR],             // doublures des flancs
    [box(2 * W + 0.06, 0.12, MUR, 0, 0.06, s * (W + 0.005)), socle],
    [box(MUR, 0.12, cote + 0.03, W - MUR / 2 + 0.03, 0.06, s * (PORTE_L / 2 + (cote + 0.03) / 2)), socle]);
  return p;
}

/** Le tour d'un corps de rue (T1464), élargi de `e` : de la façade (+x) au bout +z, au dos, au bout -z et retour ; `ouvert` : sans le passage de la porte. */
function tour(e: number, ouvert = false): [number, number][] {
  const { r, cote, recul } = RUE, n = 8, l: [number, number][] = [];
  for (const s of [0, 1]) for (let k = 0; k <= n; k++) { const a = Math.PI * (s + k / n); l.push([(r + e) * Math.cos(a) - recul, (r + e) * Math.sin(a) + (s ? -cote : cote)]); }
  const bord = PORTE_L / 2; if (ouvert) { l.unshift([W - MUR, bord], [W, bord]); l.push([W, -bord], [W - MUR, -bord]); } else l.push(l[0]);
  return l;
}
const maille = (pos: number[], nor: number[]) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
/** Paroi dressée sur un tour, de y0 à y1, vue du dehors (ou du dedans). */
function paroi(l: [number, number][], y0: number, y1: number, dedans = false): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], s = dedans ? -1 : 1;
  for (let k = 1; k < l.length; k++) {
    const [x0, z0] = l[k - 1], [x1, z1] = l[k], d = Math.hypot(x1 - x0, z1 - z0) * s, A = [x0, y0, z0], B = [x1, y0, z1], C = [x1, y1, z1], D = [x0, y1, z0];
    for (const q of dedans ? [A, C, D, A, B, C] : [A, D, C, A, C, B]) { pos.push(...q); nor.push((z1 - z0) / d, 0, (x0 - x1) / d); }
  }
  return maille(pos, nor);
}
/** Dessus (ou dessous) plat d'un tour fermé, à la hauteur y. */
function plateau(l: [number, number][], y: number, dessous = false): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [];
  for (let k = 1; k < l.length; k++) { const [p, q] = dessous ? [l[k - 1], l[k]] : [l[k], l[k - 1]]; pos.push(-RUE.recul, y, 0, p[0], y, p[1], q[0], y, q[1]); for (let j = 0; j < 3; j++) nor.push(0, dessous ? -1 : 1, 0); }
  return maille(pos, nor);
}
/** T1464 : des toilettes publiques de rue, grises, aux bouts arrondis, sans marque ni mot : creuses, sans leur porte. Le solide suit (`solidesCabine`). */
function toilettes(teinte: number): THREE.BufferGeometry {
  const sombre = melange(teinte, 0x000000, 0.45), clair = melange(teinte, 0xffffff, 0.3), linteau = SEUIL + PORTE_H, haut = CABINE_H - 0.04, y = 1.52, z = PORTE_L / 2 + 0.2;
  const p: Part[] = [
    [paroi(tour(0.015, true), 0, 0.14), sombre], [paroi(tour(0, true), 0.14, linteau), teinte], [paroi(tour(0.008), linteau, haut), clair],
    [paroi(tour(0.07), haut, haut + 0.1), sombre], [plateau(tour(0.07), haut, true), sombre], [plateau(tour(0.07), haut + 0.1), melange(teinte, 0xffffff, 0.12)],
    [paroi(tour(-MUR, true).slice(2, -2), 0, haut - 0.01, true), NOIR], [plateau(tour(-MUR), 0.02), NOIR], [plateau(tour(-MUR), haut - 0.01, true), NOIR],
    // l'enseigne : une femme et un homme, blancs sur une plaque sombre
    [box(0.02, 0.2, 0.22, W + 0.01, y, z), 0x2f3a40]];
  for (const s of [-1, 1]) p.push([box(0.01, 0.035, 0.035, W + 0.022, y + 0.06, z + s * 0.05), 0xf2f4f2], [box(0.01, 0.1, s < 0 ? 0.035 : 0.06, W + 0.022, y - 0.02, z + s * 0.05), 0xf2f4f2]);
  return colored(p);
}

/** Corps d'une cabine, porte face à +x (repère local, sol à 0) ; la cabine du passage (`passage`) est creuse et sans sa porte. */
function coque(teinte: number, r: () => number, passage: boolean): THREE.BufferGeometry {
  const sale = melange(teinte, POUSSIERE, 0.28 + r() * 0.12), toit = 0xf1f1ec, socle = 0x3a3e44;
  const corps: Part[] = passage ? creuse(sale, teinte, socle) : [
    [box(2 * W + 0.06, 0.12, 2 * W + 0.06, 0, 0.06, 0), socle],                         // socle moulé
    [box(2 * W, 0.34, 2 * W, 0, 0.12 + 0.17, 0), sale],                                 // bas des parois poudré de poussière
    [box(2 * W, CABINE_H - 0.12 - 0.34 - 0.1, 2 * W, 0, 0.46 + (CABINE_H - 0.56) / 2, 0), teinte],
  ];
  const p: Part[] = [
    ...corps,
    [box(2 * W + 0.1, 0.07, 2 * W + 0.1, 0, CABINE_H - 0.07, 0), toit],                 // toit translucide blanc
    [box(1.4 * W, 0.08, 1.4 * W, 0, CABINE_H + 0.01, 0), toit],
    [cyl(0.05, 0.05, 0.5, 6, -W * 0.6, CABINE_H + 0.2, W * 0.55), 0x2d3035],            // évent
    [box(0.02, 0.08, 1.6 * W, -W - 0.005, CABINE_H - 0.3, 0), melange(teinte, 0x000000, 0.35)],   // grille d'aération du fond
  ];
  // nervures verticales des flancs (moulage), un peu plus sombres
  for (const s of [-1, 1]) for (const u of [-0.3, 0.05, 0.4]) p.push([box(0.08, CABINE_H - 0.6, 0.03, u, 0.3 + (CABINE_H - 0.6) / 2, s * (W + 0.012)), melange(teinte, 0x000000, 0.12)]);
  // cadre de porte
  p.push([box(0.04, CABINE_H - 0.3, 0.06, W + 0.015, 0.12 + (CABINE_H - 0.3) / 2, PORTE_L / 2 + 0.05), melange(teinte, 0x000000, 0.2)]);
  p.push([box(0.04, CABINE_H - 0.3, 0.06, W + 0.015, 0.12 + (CABINE_H - 0.3) / 2, -PORTE_L / 2 - 0.05), melange(teinte, 0x000000, 0.2)]);
  if (!passage) for (const g of porte(teinte, false)) p.push([g[0].translate(W + 0.02, 0, PORTE_L / 2), g[1]]);
  return colored(p);
}

/** Porte (gond à l'origine, la porte s'étend vers −z), avec poignée et voyant ; `arc` : celle d'un passage, pleine jusqu'au plancher ; `playa` : sa bande arc-en-ciel. */
function porte(teinte: number, arc: boolean, flocon = false, damier = false, pigeon = false, dome = false, playa = false): Part[] {
  const p: Part[] = [
    [box(0.04, PORTE_H, PORTE_L, 0, SEUIL + PORTE_H / 2, -PORTE_L / 2), melange(teinte, 0x000000, 0.08)],
    [box(0.03, PORTE_H * 0.32, PORTE_L * 0.9, 0.02, SEUIL + 0.17, -PORTE_L / 2), melange(teinte, POUSSIERE, 0.3)],   // bas de porte poussiéreux
    [box(0.05, 0.14, 0.04, 0.035, SEUIL + 1.0, -PORTE_L + 0.1), 0x2b2d31],               // poignée
    [box(0.025, 0.05, 0.16, 0.03, SEUIL + 1.18, -PORTE_L + 0.14), dome ? 0x3c9a5a : 0xb3262a],   // voyant « occupé » (rouge, sans texte), ou libre (vert) aux toilettes de rue
  ];
  // le bas de la porte du passage descend jusqu'au plancher : fermée, elle ne laisse pas voir l'intérieur
  if (arc) p.push([box(0.04, SEUIL - 0.02, PORTE_L, 0, (SEUIL + 0.02) / 2, -PORTE_L / 2), 0x3a3e44]);
  if (flocon) {   // flocon à six branches, et le givre qui monte du bas de la porte
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, b = (d: number, w: number, r: number, t = 0) => box(0.012, w, 0.022, 0, w / 2, 0).rotateX(t).translate(0, d, 0).rotateX(a).translate(0.027, SEUIL + 1.45 + r, -0.27);
      p.push([b(0, 0.17, 0), 0xf2faff], [b(0.08, 0.06, 0, 0.9), 0xf2faff], [b(0.08, 0.06, 0, -0.9), 0xf2faff]); }
    for (let k = 0; k < 9; k++) p.push([box(0.012, 0.05 + 0.13 * Math.abs(Math.sin(k * 2.4)), 0.1, 0.042, SEUIL + 0.04, -0.05 - k * 0.095), 0xdcefff]);
  } else if (damier) {   // T733 : un petit drapeau à damier collé sur la porte
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) p.push([box(0.012, 0.07, 0.07, 0.026, SEUIL + 1.5 - j * 0.07, -0.12 - i * 0.07), (i + j) % 2 ? 0x15161a : 0xf4f4f0]);
  } else if (pigeon) {   // T1323 : une silhouette de pigeon posée sur un fil, petite, collée près de la poignée
    const y = SEUIL + 1.5, z = -0.27, rond = (r: number, h: number, dz: number, sy: number, c: number) => p.push([cyl(r, r, 0.012, 12).rotateZ(Math.PI / 2).scale(1, sy, 1).translate(0.027, y + h, z + dz), c]);
    rond(0.062, 0, 0, 0.72, 0x2c333f); rond(0.03, 0.055, 0.05, 1, 0x2c333f); rond(0.011, -0.085, -0.035, 1.5, 0xf4f4f0);
    p.push([box(0.012, 0.03, 0.09).rotateX(0.35).translate(0.027, y + 0.018, z - 0.085), 0x2c333f], [box(0.012, 0.012, 0.03).translate(0.027, y + 0.05, z + 0.088), 0xe0702c], [box(0.012, 0.01, 0.26).translate(0.027, y - 0.056, z), 0x2c333f]);
  } else if (dome) {   // T1435 : un petit dôme doré, sa flèche et son tambour, sans un mot
    const y = SEUIL + 1.42, z = -0.27, or_ = OR_DOME[1];
    const bloc = (l: number, h: number, dy: number, c = or_) => p.push([box(0.012, h, l, 0.027, y + dy, z), c]);
    bloc(0.19, 0.016, 0); bloc(0.13, 0.05, 0.033); bloc(0.15, 0.012, 0.064);
    [0.138, 0.128, 0.108, 0.078, 0.04].forEach((l, k) => bloc(l, 0.018, 0.079 + k * 0.018));
    bloc(0.02, 0.03, 0.18); bloc(0.008, 0.05, 0.218);
  } else if (playa) ARC.forEach((c, i) => p.push([box(0.012, 0.05, 0.26, 0.026, SEUIL + 1.55 - i * 0.05, -0.22), c]));   // petit autocollant arc-en-ciel
  return p;
}

export interface VuePassage {
  /** Ouverture de la porte de la cabine du passage, de 0 (fermée) à 1 (grande ouverte, vers l'extérieur). */
  ouvrir(k: number, i?: number): void;
  /** T737b : une cabine hors de la place n'est dessinée que si la caméra (sa place dans la simulation) en est proche. */
  pres(x: number, y: number): void;
  /** Lumière colorée sous la porte, de 0 (éteinte) à 1. */
  lueur(k: number, t: number, i?: number): void;
}
export let vuePassage: VuePassage | null = null;
/** Une cabine hors de la place paraît à moins de VUE m, et s'efface MARGE_VUE m plus loin. */
const VUE = 120, MARGE_VUE = 10;

/** Les cabines, la porte et la lueur du passage. */
export function cabines(d: Decor): void {
  const r = rng(64), parts: THREE.BufferGeometry[] = [];
  /** Celles d'un lieu (`hote`) : maillage à part. */
  const logees = new Map<number, THREE.BufferGeometry>();
  TOUTES_CABINES.forEach((c, i) => {
    const g = c.rue ? toilettes(COQUES[i]) : coque(COQUES[i], r, i === SECRETE || i === GIVREE || !!c.hote);
    // T737b : dans un lieu, hors des pièces de la place
    if (c.hote) { logees.set(i, g); return; }
    g.applyMatrix4(new THREE.Matrix4().makeRotationY(c.h)).translate(c.x, groundAt(c.x, c.y), -c.y);
    parts.push(g);
  });
  // vcFlat : la variante non instanciée de ce matériau existe déjà (mobilier fixe) ; vcSmooth n'est dessiné qu'en instances, et un
  // maillage simple lui faisait lier un programme de plus au préchauffage. Des boîtes : le rendu à facettes est le même.
  d.fondre('mobilier-fixe', d.add(mergeGeometries(parts)!, vcFlat)).name = 't64-cabines';

  // Porte d'une cabine de passage : objet à part, pivoté autour de son gond
  const vues = [SECRETE, GIVREE, COURSE, PIGEON, ASSAUT].map(i => {
  const givre = i === GIVREE, damier = i === COURSE, oiseau = i === PIGEON, dome = i === ASSAUT, corpsG = logees.get(i), BANDE = givre ? GIVRE : oiseau ? ROUCOULE : dome ? OR_DOME : i === SECRETE ? ARC : NEUTRE, s = TOUTES_CABINES[i], z0 = corpsG ? SLAB_H : groundAt(s.x, s.y);
  const cab = new THREE.Group(); cab.position.set(s.x, z0, -s.y); cab.rotation.y = s.h; d.scene.add(cab);
  const gond = new THREE.Mesh(colored(porte(COQUES[i], true, givre, damier, oiseau, dome, i === SECRETE)), vcFlat); gond.name = givre ? 'noel-porte-cabine' : damier ? 'gp-porte-cabine' : oiseau ? 'pigeon-porte-cabine' : dome ? 'assaut-porte-cabine' : 't64-porte';
  gond.position.set(W + 0.02, 0, PORTE_L / 2); cab.add(gond);
  // T390 : dessinée avec le mobilier fixe, où elle réécrit ses sommets quand elle tourne ; l'objet reste, invisible, pour ses axes
  const v = { ecrire() {} };
  if (corpsG) { const corps = new THREE.Mesh(corpsG, vcFlat); corps.name = damier ? 'gp-cabine' : dome ? 'assaut-cabine' : 'pigeon-cabine'; cab.add(corps); cab.visible = false; }
  else d.fondre('mobilier-fixe', gond, { garde: true, pose: (h, o) => { v.ecrire = () => ecrireBloc(h, o, gond.geometry, gond.matrixWorld); } });
  // T775 : la feuille des records, scotchée au dos (celui de la cabine de Noël est à l'ombre, l'autre au soleil)
  if (damier || givre) cab.add(creerFeuille(i, damier ? 0.036 : -0.027, damier ? 1 : -1, damier ? 0.9 : 2.4));
  // Lueur : fine bande sous la porte et halo au sol devant elle (arc-en-ciel, givre ou damier), additives, hors tonalité
  const lg: THREE.BufferGeometry[] = [];
  const bande = new THREE.PlaneGeometry(PORTE_L, SEUIL - 0.02, damier ? 9 : 1, damier ? 2 : 1).rotateY(Math.PI / 2).translate(W + 0.045, SEUIL / 2, 0);
  const halo = new THREE.PlaneGeometry(1.5, PORTE_L + 0.5, damier ? 5 : 1, damier ? 6 : 4).rotateX(-Math.PI / 2).translate(W + 0.8, 0.012, 0);   // en bandes : bords éteints (en cases au Grand Prix)
  for (const plan of [bande, halo]) {
    // T734 : au Grand Prix, des sommets propres à chaque triangle, pour des cases franches de damier
    const g = damier ? plan.toNonIndexed() : plan;
    const pos = g.attributes.position, col = new Float32Array(pos.count * 4), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getZ(i) / (PORTE_L + 0.2) + 0.5) * (BANDE.length - 1); c.setHex(BANDE[Math.max(0, Math.min(BANDE.length - 1, Math.round(u)))]);
      // une case : les deux triangles (six sommets) d'un carreau du plan
      if (damier) { const k = Math.floor(i / 6), col_ = plan === bande ? 9 : 5; c.setHex((k % col_ + Math.floor(k / col_)) % 2 ? 0x000000 : 0xf4f4f0); }
      const loin = plan === halo ? Math.max(0, 1 - (pos.getX(i) - W) / 1.6) * (Math.abs(pos.getZ(i)) > PORTE_L / 2 ? 0 : 1) : 1;   // halo : s'éteint en s'éloignant et sur les bords
      col.set([c.r, c.g, c.b, loin], i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 4)); lg.push(g);
  }
  const lmat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const lueur = new THREE.Mesh(mergeGeometries(lg)!, lmat); lueur.name = givre ? 'noel-lueur-cabine' : damier ? 'gp-lueur-cabine' : oiseau ? 'pigeon-lueur-cabine' : dome ? 'assaut-lueur-cabine' : 't64-lueur'; lueur.visible = false; cab.add(lueur);
  if (corpsG) cab.traverse(o => { o.userData.mobile = true; });
  return { i, s, logee: !!corpsG, cab, gond, lueur, lmat, v };
  });
  const de = (i: number) => vues.find(v => v.i === i)!;
  vuePassage = {
    pres(x, y) { for (const { logee, cab, s } of vues) if (logee) cab.visible = Math.hypot(x - s.x, y - s.y) < VUE + (cab.visible ? MARGE_VUE : 0); },
    ouvrir(k, i = SECRETE) { const { gond, v } = de(i), a = -1.75 * Math.max(0, Math.min(1, k)); if (a === gond.rotation.y) return;
      gond.rotation.y = a; gond.updateWorldMatrix(true, false); v.ecrire(); },
    lueur(k, t, i = SECRETE) { const v = de(i); v.lueur.visible = k > 0.002; v.lmat.opacity = Math.min(1, k) * (0.85 + 0.15 * Math.sin(t * 9.0)); },
  };
}
