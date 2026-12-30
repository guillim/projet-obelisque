// T1070 : modèles proches du mobilier des rues (docs/lieux/moteur.md, « Mobilier commun »). Hauteurs absolues (le trottoir est à `DALLE`), aux cotes
// des pièces simples cuites dans les paquets (tools/lieux/commun/mobilier_rue.py, voirie.py) : ni la silhouette ni le solide ne bougent à l'échange.
// Métal, pierre et peinture sur `vcMetal`, affiches et marches sur `t321-affiches` : les matériaux de la place, aucun programme de plus.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cyl, lathe } from '../decor/outils';
import { borneNoire, feuTricolore } from '../decor/mobilier';
import { boucheMetro, image, ouvertureBouche } from '../decor/mobilier-pres';
import { candelabra, lampA, MAT, mparts, type MP } from '../ornements';

export const DALLE = 0.1;
/** Métal, puis images. */
export type Modele = [metal: THREE.BufferGeometry, images?: THREE.BufferGeometry];
const { stone, glow, bronze } = MAT;
const sin = Math.sin, cos = Math.cos, PI = Math.PI;
/** Ramène entre 0 et 1. */
export const part = (v: number) => Math.min(1, Math.max(0, v));
const lisse = (a: number, b: number, v: number) => { const t = part((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bruit = (a: number, b: number) => { const s = sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
const deplacer = (g: THREE.BufferGeometry, f: (p: THREE.Vector3) => void) => { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { f(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); } return g; };
/** Défauts d'usage, dans les couleurs de sommet : pied sali d'éclaboussures, coulures verticales, taches ; `force` 0 à 1. Le verre et les lampes restent propres. */
function user(g: THREE.BufferGeometry, force: number, haut = 0.45): THREE.BufferGeometry {
  const p = g.attributes.position.array, c = g.attributes.color.array;
  for (let i = 0, j = 0; i < p.length; i += 3, j += 4) {
    if (c[j + 3] > 0.9) continue;
    const y = p[i + 1], a = Math.round(Math.atan2(p[i + 2], p[i]) * 5), n = bruit(a, Math.round(y * 9)), pied = 1 - lisse(DALLE, DALLE + haut * (0.6 + 0.8 * bruit(a, 3)), y);
    const k = 1 - force * (0.5 * pied + 0.32 * n);
    c[j] *= k; c[j + 1] *= k * (1 - 0.06 * pied); c[j + 2] *= k * (1 - 0.14 * pied);
  }
  return g;
}
export const F = new THREE.Triangle();
/** Aire du triangle qui commence à l'indice `i`. */
export const aire = (P: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, I: ArrayLike<number>, i: number) => F.setFromAttributeAndIndices(P as THREE.BufferAttribute, I[i], I[i + 1], I[i + 2]).getArea();
const finir = (parts: MP[], force: number, haut?: number) => {
  const g = mergeVertices(user(mparts(parts), force, haut), 1e-3), a = [...g.index!.array];
  // la pointe d'un tour laisse un triangle sans aire par côté : jamais vu, toujours payé
  return g.setIndex(a.filter((_, i) => aire(g.attributes.position, a, i - i % 3)));
};

/** Borne de granit tournée à tête de fonte. */
const borne = (): Modele => [finir([
  [lathe([[0.2, 0], [0.2, 0.14], [0.17, 0.45], [0.15, 0.5]], 12), 0x9c9382, stone],
  [lathe([[0.125, 0.5], [0.13, 0.52], [0.115, 0.585], [0.09, 0.64], [0.045, 0.672], [0, 0.68]], 10), 0x35302a, 0.2],
], 0.8, 0.25)];
/** Potelet : la borne noire de la place, à la hauteur et au pied de celui des rues ; 8 côtés, et sans l'anneau du pied, que le trottoir couvre. */
const potelet = (): Modele => [finir(borneNoire(8, [[0.118, 0]]).map(([g, c]): MP => [g.scale(0.72, 1.17, 0.72), c, 0.25]), 0.6)];
/** Feu : les caissons de celui de la place, tête ramenée à 3,4 m ; fût rond sur embase évasée, lentilles bombées sous visières rondes ; le vert allumé. */
function feu(): Modele {
  const P: MP[] = [[lathe([[0.14, 0], [0.14, 0.14], [0.08, 0.55], [0.05, 0.62], [0.05, 2.65]], 8), 0x3a3d3b, 0.3]];
  // ni le fût ni les visières plates ; ce qui a moins de 6 cm d'épaisseur est une lentille (ou le bouton)
  feuTricolore().forEach(([g, c], k) => {
    g.computeBoundingBox(); const b = g.boundingBox!, m = b.getCenter(new THREE.Vector3()), r = (b.max.y - b.min.y) * 0.58, y = m.y > 2.4 ? -0.4 : 0, s = Math.sign(m.x), devant = m.y > 3 && m.x > 0.1, tourner = (q: THREE.BufferGeometry, x: number) => q.rotateZ(-s * PI / 2).translate(m.x + s * x, m.y + y, 0);
    if (k < 2 || c === 0x16181a) return;
    if (b.max.x - b.min.x > 0.06) return void P.push([g.translate(0, y, 0), c, 0.2]);
    // les trois grandes lentilles sont bombées ; les petites, presque plates, affleurent leur caisson
    P.push([tourner(lathe(devant ? [[r, 0], [r * 0.7, r * 0.35], [0, r * 0.5]] : [[r, 0.015], [0, 0.03]], 10), -0.015), c, k === 5 ? MAT.ecran : 0.3]);
    // visière : demi-tube, dehors puis dedans (le miroir retourne ses faces)
    if (devant) for (const z of [1, -1]) P.push([tourner(new THREE.CylinderGeometry(0.115, 0.115, 0.14, 6, 1, true, PI, PI).scale(1, 1, z), 0.05), 0x16181a, 0.2]);
  });
  return [finir(P, 0.7, 0.6)];
}
/** Mât moderne de 7 m : platine boulonnée, gaine, fût rond conique, crosse et tête plate à diodes vers +x. */
function mat(): Modele {
  const gris = 0x4a4f53, sombre = 0x383c40, P: MP[] = [
    [box(0.38, 0.03, 0.38, 0, DALLE + 0.012, 0), sombre, 0.3], [lathe([[0.16, 0.1], [0.155, 0.19], [0.135, 0.21], [0.13, 1.02], [0.1, 1.12], [0.08, 3.4], [0.06, 6.9], [0.066, 6.96], [0, 7]], 14), gris, 0.35],
    
    [cyl(0.17, 0.12, 0.09, 14).scale(2.05, 1, 0.82).translate(0.4, 6.945, 0), sombre, 0.35], [box(0.44, 0.012, 0.17, 0.43, 6.894, 0), 0xf0ead2, glow],
  ];
  for (let k = 0; k < 4; k++) P.push([cyl(0.02, 0.022, 0.045, 6, 0.155, DALLE + 0.045, 0.155).rotateY(k * PI / 2), 0x9a9c9a, bronze]);
  return [finir(P, 0.55, 0.9)];
}
/** Le candélabre à trois lanternes de la place, ramené à la hauteur et au pied de celui des rues. */
function candelabre(): Modele {
  const g = deplacer(candelabra(), p => { const k = p.y < 0.33 ? 0.55 : p.y < 1.29 ? 0.72 : 0.94; p.x *= k; p.z *= k; p.y *= 0.93; });
  return [mergeVertices(user(g, 0.45, 0.8), 1e-3)];
}
/** Kiosque à journaux vert à huit pans : soubassement à panneaux, vitrines d'affiches et de journaux, marquise à festons, dôme à côtes, épi. */
function kiosque(): Modele {
  const V = 0x28543f, C = 0x3a6b53, Q = PI / 8, F = 0.3, P: MP[] = [], I: THREE.BufferGeometry[] = [];
  const pans = (rt: number, rb: number, y0: number, y1: number, c: number) => { const g = cyl(rt, rb, y1 - y0, 8, 0, (y0 + y1) / 2).rotateY(Q).toNonIndexed(); g.computeVertexNormals(); P.push([g, c, F]); };
  pans(1.46, 1.48, 0, 0.24, 0x1d3d2f); pans(1.38, 1.38, 0.24, 0.86, V); pans(1.5, 1.42, 0.84, 0.92, C); pans(1.34, 1.34, 0.92, 2.24, 0x1a2420); pans(1.86, 1.86, 2.32, 2.5, V); pans(1.72, 1.96, 2.5, 2.6, C);
  // les quatre affiches de la bande (`ZONES.bande`, 512 × 288 px en haut à gauche de la texture) : début et largeur
  const A = [[0, 156], [156, 106], [264, 154], [420, 92]];
  for (let k = 0; k < 8; k++) {
    // `d` : distance au centre d'une face ; +z avant la rotation `a`
    const a = k * PI / 4, pose = (g: THREE.BufferGeometry) => g.rotateY(a), d = 1.38 * cos(Q), e = 1.34 * cos(Q);
    for (const [w, h, y, z, c] of [[0.9, 0.48, 0.55, 0.012, C], [0.78, 0.36, 0.55, 0.024, V]] as const) P.push([pose(box(w, h, 0.03, 0, y, d + z)), c, F]);
    P.push([cyl(0.05, 0.06, 1.34, 8, 1.39 * sin(a + Q), 1.57, 1.39 * cos(a + Q)), C, F]);
    for (const [w, h, x, y] of [[0.98, 0.05, 0, 0.95], [0.04, 1.24, -0.46, 1.56], [0.04, 1.24, 0.46, 1.56]]) P.push([pose(box(w, h, 0.05, x, y, e + 0.02)), V, F]);
    if (k % 2) {
      // affiche
      const [u, w] = A[(k >> 1) % 4]; I.push(pose(image(0.86, 1.14, [u, 2, w, 284]).translate(0, 1.555, e + 0.008)));
    } else for (let r = 0; r < 3; r++) {
      // présentoir : trois rangs de couvertures, morceaux des mêmes images
      P.push([pose(box(0.88, 0.025, 0.09, 0, 1.0 + r * 0.38, e + 0.045)), C, F]);
      for (let j = 0; j < 4; j++) { const n = k * 12 + r * 4 + j; I.push(pose(image(0.19, 0.26, [bruit(n, 1) * 450, bruit(n, 2) * 206, 58, 78]).translate(-0.33 + j * 0.22, 1.155 + r * 0.38, e + 0.04))); }
    }
  }
  // festons de la marquise : une jupe ronde au bord ondulé
  P.push([deplacer(new THREE.CylinderGeometry(1.88, 1.88, 0.1, 96, 1, true).translate(0, 2.29, 0), p => { if (p.y < 2.3) p.y -= 0.05 * Math.abs(cos(Math.atan2(p.x, p.z) * 16)); }), C, F]);
  // dôme : entre deux arêtes la toiture se bombe
  const dome = lathe([[1.8, 2.58], [1.66, 2.72], [1.36, 3.05], [1.08, 3.26], [0.76, 3.42], [0.5, 3.5]], 48);
  deplacer(dome, p => { const m = Math.abs(sin((Math.atan2(p.x, p.z) - Q) * 4)), r = 0.93 + 0.07 * Math.sqrt(m); p.x *= r; p.z *= r; }); dome.computeVertexNormals(); P.push([dome, 0x4a7362, 0.34]);
  P.push([lathe([[0.54, 3.48], [0.42, 3.6], [0.42, 3.72], [0.5, 3.76], [0.12, 3.92], [0.07, 3.98], [0.12, 4.07], [0, 4.3]], 14), V, F]);
  return [finir(P, 0.75, 0.8), mergeGeometries(I)!];
}
/** Demi-longueur du modèle de métro des rues, et ce qu'il ouvre dans le sol : [x0, x1, demi-largeur], descente vers +x. */
const METRO_L = 2.9, METRO_K = 1.905 / METRO_L;
export const ouvertureRue = (): [number, number, number] => { const [a, b, w] = ouvertureBouche(METRO_L, 0.9); return [a * METRO_K, b * METRO_K, w]; };
/** La bouche de la place, raccourcie aux cotes de la rue ; son mât (quatre dernières pièces de fonte, quatre premières images) est posé sur son solide. */
function metro(): Modele {
  const b = boucheMetro(METRO_L, 0.9), adapter = (g: THREE.BufferGeometry, mat = false) => deplacer(g, p => {
    if (mat) { p.x += METRO_L - 0.2 - 2.2; p.z -= 0.05; } else p.x *= METRO_K;
    p.y += DALLE;
  });
  const images = [b.pierre, ...b.images].map((g, k) => adapter(g.index ? g.toNonIndexed() : g, k > 0 && k < 5));
  return [mergeVertices(user(mergeGeometries([adapter(mparts(b.fonte.slice(0, -4))), adapter(mparts(b.fonte.slice(-4)), true)])!, 0.4), 1e-3), mergeVertices(mergeGeometries(images)!)];
}
/** Corbeille de rue à sac apparent : poteau sur platine, cerceau, sac de plastique vert pendu, son bord retourné par-dessus. `n` (0 à 1) : la copie
 *  (tour, plis, remplissage, penchant). Le sac est opaque, dans la classe du verre dépoli (`glow` : sans métal, reflet doux, un reste de clarté) ;
 *  ce qui le fait croire translucide est dans ses couleurs : clair là où il est vide, sombre et tacheté là où l'on devine le contenu. */
function corbeille(n = 0.5): Modele {
  const N = 16, h = (i: number, k: number) => bruit(i + 31 * n, k + 7.3) * 2 - 1, plein = 0.42 + 0.2 * h(1, 90), V = 0x358650;
  type Rang = (i: number, c: number, s: number) => number[];
  // une nappe de rangs de N points [x, y, z, r, v, b], du haut vers le bas, vue du dehors (`dedans` : du dedans, le troisième rang réduit à un point)
  const nappe = (rangs: Rang[], dedans = false): MP => {
    const p: number[] = [], c: number[] = [], I: number[] = [];
    rangs.forEach((f, q) => { for (let i = 0; i < N; i++) {
      const a = i * 2 * PI / N, [x, y, z, ...t] = f(i, cos(a), sin(a)); p.push(x, y, z); c.push(...t, glow);
      if (q) { const j = (i + 1) % N, u = q * N, v = u - N, t = [v + i, v + j, u + j, v + i, u + j, u + i]; I.push(...dedans ? t.reverse() : t); }
    } });
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(I); g.computeVertexNormals(); return [g, -1, glow];
  };
  // un pli sur deux rentre, inégal
  const pli = (i: number) => (i % 2 ? -1 : 1) * (0.65 + 0.35 * h(i, 1));
  // un rang simple : hauteur, rayon, clarté du vert, puis leurs écarts (ourlet, plis)
  const rang = (y: number, R: number, k: number, dy = 0, dR = 0, dk = 0): Rang => (i, c, s) => { const r = R + dR * pli(i), v = k + dk * pli(i); return [c * r, y + dy * h(i, 4), s * r, 0.3 * v, 0.62 * v, 0.26 * v]; };
  // hauteur, rayon, force des plis, aplatissement (le bas finit en couture)
  const sac = ([[0.88, 0.215, 0.022, 1], [0.69, 0.188, 0.03, 1], [0.5, 0.198, 0.02, 1], [0.36, 0.202, 0.014, 0.88], [0.25, 0.145, 0.016, 0.52], [0.205, 0.09, 0, 0.1]] as const).map(([y, r, f, e], q): Rang => (i, c, s) => {
    const b = 0.05 * (1 - y / 0.9), R = r + f * pli(i) + 0.012 * h(i, q + 10), bas = lisse(plein + 0.1, plein - 0.06, y);
    // vide : clair, un pli sur l'autre, quelques arêtes presque blanches ; plein : sombre, puis des papiers clairs derrière le vert
    const k = (0.8 + 17 * f * pli(i) + 0.12 * h(i, q + 20) + 0.5 * Math.max(0, h(i, 8) - 0.45)) * (1 - 0.6 * bas), t = h(i, q + 40), w = bas * 0.8 * Math.max(0, t - 0.15);
    return [c * R + b * h(3, 3), y + b * c * h(5, 5) / 2, s * R * e + b * h(4, 4), k * 0.3 + w, k * 0.62 + w * 1.1, k * 0.24 + w * 0.7];
  });
  const P: MP[] = [
    nappe(sac),
    // le bord retourné : il bouffe sous le cerceau, son ourlet ondule
    nappe([rang(0.918, 0.232, 1.18), rang(0.785, 0.258, 0.78, 0.045, 0.018, 0.5)]),
    // l'élastique qui le serre
    nappe([rang(0.888, 0.25, 0.05), rang(0.868, 0.254, 0.05)]),
    // la bouche : le sac vu du dedans, de plus en plus sombre
    nappe([rang(0.918, 0.232, 1), rang(0.76, 0.19, 0.33, 0, 0.015, 0.1), rang(0.6, 0, 0.08)], true),
    [cyl(0.03, 0.03, 0.95, 6, 0.27, 0.575), V, 0.3], [box(0.07, 0.09, 0.05, 0.245, 0.9), V, 0.3], [cyl(0.13, 0.135, 0.02, 8, 0.2, DALLE + 0.01), V, stone],
  ];
  return [finir(P, 0.7, 0.3).rotateY(0.2 * h(2, 2))];
}
/** Grille de fonte au pied d'un arbre : trois rangs de lames rayonnantes dans un cadre carré, la terre dessous. */
function grille(): Modele {
  const p: number[] = [], N = 28, y = DALLE + 0.022;
  for (let k = 0; k < N; k++) for (const u0 of [0, 0.36, 0.72]) {
    const pt = (t: number, u: number) => { const a = (k + t) * 2 * PI / N, c = 0.68 / Math.max(Math.abs(cos(a)), Math.abs(sin(a))), r = 0.46 + (c - 0.46) * u; return [cos(a) * r, y, sin(a) * r]; };
    const a = pt(0.2, u0), b = pt(0.8, u0), c = pt(0.8, u0 + 0.28), d = pt(0.2, u0 + 0.28); p.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const lames = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); lames.computeVertexNormals();
  const P: MP[] = [[lames, 0x8a7c64, 0.1], [new THREE.PlaneGeometry(1.4, 1.4).rotateX(-PI / 2).translate(0, DALLE + 0.008, 0), 0x3a2a18, stone]];
  for (let k = 0; k < 4; k++) P.push([box(1.44, 0.035, 0.06, 0.03, DALLE + 0.012, 0.72).rotateY(k * PI / 2), 0x94866c, 0.1]);
  return [finir(P, 0.35, 0.1)];
}
/** Un tube couché le long de x, de `a` à `b`. */
const tube = (r: number, n: number, [xa, ya]: number[], [xb, yb]: number[], rangs = 1) => new THREE.CylinderGeometry(r, r, Math.hypot(xb - xa, yb - ya), n, rangs, true).rotateZ(Math.atan2(yb - ya, xb - xa) - PI / 2).translate((xa + xb) / 2, (ya + yb) / 2, 0);
/** La peinture s'en va là où l'on s'appuie et là où l'on cogne : le fer clair par endroits, sur ce qui regarde le ciel. */
function ecailler(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const { position: p, normal: n, color: c } = g.attributes;
  for (let i = 0; i < p.count; i++) if (n.getY(i) > 0.4 && p.getY(i) > 0.6) { const k = 1 + 2.4 * bruit(Math.round(p.getX(i) * 9), Math.round(p.getY(i) * 40)) ** 2; c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k * 0.96); }
  return g;
}
/** Travée de barrière de trottoir, longue de 2 m le long de x : poteau rond à tête sur sa platine, deux lisses, une croix de Saint-André et sa rosace ;
 *  `n` = 1 : la dernière de la rangée, ses deux poteaux. Le pied traverse le trottoir : la même va sur la chaussée. */
function travee(n = 0): Modele {
  const c = 0x3a423e, P: MP[] = [];
  for (const x of n === 1 ? [-1, 1] : [-1]) P.push([lathe([[0.07, 0], [0.066, 0.12], [0.034, 0.17], [0.031, 0.98], [0.048, 1.02], [0.042, 1.065], [0, 1.09]], 7).translate(x, 0, 0), c, 0.3]);
  for (const y of [0.255, 0.955]) P.push([tube(0.027, 6, [-1, y], [1, y], 2), c, 0.3]);
  for (const s of [1, -1]) P.push([tube(0.016, 5, [-0.97, 0.605 - 0.33 * s], [0.97, 0.605 + 0.33 * s]), c, 0.3]);
  P.push([lathe([[0, 0.028], [0.05, 0.022], [0.05, -0.022], [0, -0.028]].reverse() as [number, number][], 7).rotateX(PI / 2).translate(0, 0.605, 0), c, 0.3]);
  return [ecailler(finir(P, 0.6, 0.35))];
}
/** Borne de fonte tournée et la lisse ronde qui va à la suivante, mêmes conventions que `travee`. */
function chaine(n = 0): Modele {
  const c = 0x28302c, P: MP[] = [[tube(0.03, 6, [-1, 0.675], [1, 0.675], 2), c, 0.3]];
  for (const x of n === 1 ? [-1, 1] : [-1]) P.push([lathe([[0.095, 0], [0.095, 0.15], [0.066, 0.2], [0.05, 0.6], [0.064, 0.63], [0.064, 0.72], [0.048, 0.75], [0.044, 0.8], [0.064, 0.84], [0.05, 0.9], [0, 0.935]], 8).translate(x, 0, 0), c, 0.3]);
  return [ecailler(finir(P, 0.6, 0.35))];
}
/** Le réverbère à une lanterne de la place, son verre à la hauteur et à la largeur de celui des abords de l'Opéra (3,3 à 3,75 m) ; l'arête de sa cage vers +x. */
const lanterne = (): Modele => [mergeVertices(user(deplacer(lampA(), p => { const k = p.y < 0.96 ? 0.72 : p.y < 4.4 ? 0.7 : 0.88; p.x *= k; p.z *= k; p.y *= 0.739; }), 0.45, 0.8), 1e-3)];
export const MODELES = { borne, potelet, feu, mat, candelabre, kiosque, metro, grille, corbeille, travee, chaine, lanterne };
export type Genre = keyof typeof MODELES;

// ---------- Platane proche ----------
// Mêmes chemins que le modèle du paquet (tools/map/zones_royale_platanes.py, `bois` : un fût de 7 anneaux à 8 côtés, puis 4 charpentières de 4 anneaux
// à 3 côtés), relus dans ses sommets ; plus de côtés et de rangs. Les hauteurs sont celles que le shader du bois attend (`vers_modele`).
const ECORCE = [[0.74, 0.68, 0.5], [0.12, 0.13, 0.075], [0.42, 0.3, 0.15]], BOIS = [0.47, 0.41, 0.28];
export const SOMMETS_PLATANE = 104;
export function platanePres(p: ArrayLike<number>): { position: Float32Array; normal: Float32Array; color: Float32Array; index: Uint16Array } {
  const P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = [];
  const anneaux = (k0: number, m: number, n: number) => Array.from({ length: m }, (_, q) => {
    const c = [0, 0, 0], o = (k0 + q * n) * 3; for (let i = 0; i < n * 3; i++) c[i % 3] += p[o + i] / n;
    return [...c, Math.hypot(p[o] - c[0], p[o + 2] - c[2])];
  });
  const tube = (rangs: number[][], n: number, pente: number) => rangs.forEach(([x, y, z, r], q) => {
    const k0 = P.length / 3;
    for (let i = 0; i < n; i++) {
      const t = 2 * PI * i / n + q * 0.35, f = sin(2 * t + 2.9 * y + 0.5) + sin(3 * t - 4.3 * y + 2) + 0.5 * sin(t + 7.1 * y), b = r * (1 + 0.06 * sin(3 * t + 1.7 * y) + 0.04 * sin(5 * t - 2.3 * y));
      // vers la cime, les plaques se fondent dans la teinte moyenne du bois : la tuile d'écorce s'efface à la fourche (B650) sans que le ton saute
      const k = (1 - pente * q) * (0.6 + 0.4 * Math.min(1, y / 0.9)), m = 0.55 * lisse(2.6, 5, y), c = ECORCE[f > 0.1 ? 0 : f < -0.7 ? 1 : 2];
      P.push(x + b * cos(t), y, z - b * sin(t)); N.push(cos(t), 0, -sin(t)); C.push(...c.map((v, j) => k * (v + (BOIS[j] - v) * m)));
      if (q) { const j = (i + 1) % n, a = k0 - n; I.push(a + i, a + j, k0 + j, a + i, k0 + j, k0 + i); }
    }
  });
  const fut = anneaux(0, 7, 8), [x, y, z] = fut[6]; tube([...fut, [x, y + 0.5, z, 0.02]], 10, 0);
  for (let c = 0; c < 4; c++) {
    // la charpentière naît dans le fût et en sort élargie
    const l = anneaux(56 + c * 12, 4, 3), v = l.map(([x, y, z]) => new THREE.Vector3(x, y, z)), ligne = new THREE.CatmullRomCurve3([v[0].clone().setY(3.6), ...v]);
    tube(Array.from({ length: 9 }, (_, q) => { const e = (q / 8) ** 1.25, o = ligne.getPoint(e); return [o.x, o.y, o.z, l[0][3] * (1.08 - 0.96 * e ** 0.8) + Math.max(0, 0.07 - 0.35 * e)]; }), 6, 0.04);
  }
  return { position: new Float32Array(P), normal: new Float32Array(N), color: new Float32Array(C), index: new Uint16Array(I) };
}
