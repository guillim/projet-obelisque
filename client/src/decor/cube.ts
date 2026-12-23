// T64d — le cube arc-en-ciel de la nuit du festival (shared/cube.ts : place, cellules, horloge, lumière). Construit avec la nuit,
// au premier passage, par petits morceaux ; jamais dans la scène de jour.
// Deux appels de dessin, aucun programme nouveau, aucune texture : le corps (cellules de verre sombre à cadre en biseau, couleurs
// de sommets sur `vcSmooth`, en maillage instancié à un exemplaire comme les pièces du festival) et la lumière (matière additive
// de la lueur de la porte) : un liseré dans chaque joint entre cellules avec son halo sur le verre, les douze arêtes du cube en
// faisceaux, qui referment sa silhouette là où l'escalier l'entame (toute la face sud, en gradins), et la lueur au sol. Seules les couleurs de la lumière
// changent d'une image à l'autre : un tableau réécrit, rien d'alloué.
import * as THREE from 'three';
import { groundAt } from '@shared/world';
import { CUBE, CUBE_COTE, CUBE_DEMI, CUBE_H, cubePose, ESC_FOND, ESCALIER, lumiereCube, marcheAllumee, onde, poserCube, type Onde } from '@shared/cube';
import { vcSmooth } from './outils';

export interface CubeNuit { objets: THREE.Object3D[]; maj(t: number): void }

// L'horloge de la musique (celle du concert), donnée par le jeu à chaque image ; sans elle, l'horloge de la nuit
let musique = NaN;
export function horlogeCube(t: number): void { musique = t; }
// Qui se trouve là quand le cube apparaît est d'abord écarté (jeu/cube.ts)
let ecarter: (() => void) | null = null;
export function quandLeCubeArrive(f: () => void): void { ecarter = f; }
/** Pose ou retire les solides du cube avec la nuit. */
export function poserCubeNuit(n: boolean): void { if (n && !cubePose()) ecarter?.(); poserCube(n); }

type V3 = [number, number, number];
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const hasard = (a: number, b: number, c: number, d: number) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719 + d * 4.137) * 43758.5453; return s - Math.floor(s); };

// Réglages de l'aspect (couleurs linéaires)
const CADRE = 0.11, CREUX = 0.06;                       // m : largeur du biseau d'une cellule, retrait de sa vitre
const GRAPHITE: V3 = [0.05, 0.05, 0.06], VERRE_BAS: V3 = [0.012, 0.014, 0.026], VERRE_HAUT: V3 = [0.04, 0.058, 0.11], DESSUS: V3 = [0.03, 0.034, 0.05];
const LISERE = 0.045, HALO = 0.34;                      // m : demi-largeur du liseré de lumière dans un joint, portée de son halo sur la vitre
const G_LISERE = 0.85, BLANC_LISERE = 0.16, G_HALO = 0.36;
const FAISCEAU = 0.2, G_FAISCEAU = 0.45, BLANC_FAISCEAU = 0.08;
const LUEUR = 7, G_LUEUR = 0.24;                       // m : portée de la lueur au sol autour du cube

/** Construction par petits morceaux (un `yield` entre deux) ; rien n'est ajouté à la scène. */
export function* construireCube(): Generator<void, CubeNuit> {
  const n = CUBE.n, c = CUBE.c, D = CUBE_DEMI, g0 = groundAt(CUBE.x, CUBE.y);
  // repère du cube (u est, v nord, w haut) → scène
  const X = (p: V3) => CUBE.x + p[0], Y = (p: V3) => g0 + p[2], Z = (p: V3) => -(CUBE.y + p[1]);
  // --- corps ---
  const cp: number[] = [], cn: number[] = [], cc: number[] = [];
  const tri = (a: V3, b: V3, d: V3, vers: V3, ca: V3, cb: V3, cd: V3) => {
    let nn = croix(plus(b, a, -1), plus(d, a, -1));
    if (nn[0] * vers[0] + nn[1] * vers[1] + nn[2] * vers[2] < 0) { const t = b; b = d; d = t; const tc = cb; cb = cd; cd = tc; nn = [-nn[0], -nn[1], -nn[2]]; }
    const l = Math.hypot(nn[0], nn[1], nn[2]) || 1;
    for (const [p, col] of [[a, ca], [b, cb], [d, cd]] as [V3, V3][]) { cp.push(X(p), Y(p), Z(p)); cn.push(nn[0] / l, nn[2] / l, -nn[1] / l); cc.push(col[0], col[1], col[2]); }
  };
  // --- lumière ---
  const lp: number[] = [], ln: number[] = [], li: number[] = [], ech: number[] = [], src: number[] = [], gain: number[] = [], blanc: number[] = [], vitres: number[] = [], phases: number[] = [0], deMarche: number[] = [0];
  const cles = new Map<string, number>();
  const echantillon = (p: V3) => { const k = `${Math.round(p[0] * 20)},${Math.round(p[1] * 20)},${Math.round(p[2] * 20)}`; let s = cles.get(k); if (s === undefined) { s = ech.length / 3; ech.push(p[0], p[1], p[2]); cles.set(k, s); } return s; };
  // `vitre` : n° de la vitre dont ce sommet suit le scintillement (0 : aucun)
  const sommet = (p: V3, nn: V3, s: number, g: number, b: number, vitre = 0) => { lp.push(X(p), Y(p), Z(p)); ln.push(nn[0], nn[2], -nn[1]); src.push(s); gain.push(g); blanc.push(b); vitres.push(vitre); return lp.length / 3 - 1; };
  // quadrilatère (a, b, d, e) vu du côté de `vers` ; `deux` : visible des deux côtés (faisceaux en l'air)
  const quad = (a: number, b: number, d: number, e: number, pa: V3, pb: V3, pe: V3, vers: V3, deux = false) => {
    const nn = croix(plus(pb, pa, -1), plus(pe, pa, -1)), face = nn[0] * vers[0] + nn[1] * vers[1] + nn[2] * vers[2] >= 0;
    if (face || deux) li.push(a, b, d, a, d, e);
    if (!face || deux) li.push(a, d, b, a, e, d);
  };
  // Un panneau : coin o, axes a et b dans le plan (longueurs la et lb), normale vers l'extérieur ; f : sa face (graine du hasard).
  // `marche` : n° de la marche (1 en bas) dont ce panneau fait partie, dessus ou contremarche ; ils suivent la lumière qui monte
  // l'escalier, et les dessus sont plus clairs, tirant sur le blanc : l'escalier se lit de loin
  const face = (o: V3, a: V3, b: V3, nn: V3, la: number, lb: number, f: number, marche = 0) => {
    const coin = (k: number, r: number, h: number): V3 => {
      const sa = k === 0 || k === 3 ? r : la - r, sb = k < 2 ? r : lb - r;
      return plus(plus(plus(o, a, sa), b, sb), nn, h);
    };
    const ci = Math.round(o[0] * 5), cj = Math.round(o[1] * 5), ck = Math.round(o[2] * 5);
    const ton = 0.75 + 0.5 * hasard(ci, cj, ck, f), dessus = nn[2] > 0.5, giron = marche > 0 && dessus;
    const vitre = (p: V3): V3 => { if (dessus) return [DESSUS[0] * ton, DESSUS[1] * ton, DESSUS[2] * ton]; const k = p[2] / CUBE_H; return [(VERRE_BAS[0] + (VERRE_HAUT[0] - VERRE_BAS[0]) * k) * ton, (VERRE_BAS[1] + (VERRE_HAUT[1] - VERRE_BAS[1]) * k) * ton, (VERRE_BAS[2] + (VERRE_HAUT[2] - VERRE_BAS[2]) * k) * ton]; };
    const q0 = [0, 1, 2, 3].map(k => coin(k, 0, 0)), q1 = [0, 1, 2, 3].map(k => coin(k, CADRE, -CREUX));
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; tri(q0[k], q0[m], q1[m], nn, GRAPHITE, GRAPHITE, vitre(q1[m])); tri(q0[k], q1[m], q1[k], nn, GRAPHITE, vitre(q1[m]), vitre(q1[k])); }
    tri(q1[0], q1[1], q1[2], nn, vitre(q1[0]), vitre(q1[1]), vitre(q1[2])); tri(q1[0], q1[2], q1[3], nn, vitre(q1[0]), vitre(q1[2]), vitre(q1[3]));
    // lumière : liseré au bord (le joint), halo qui s'éteint vers le milieu de la vitre, et un fond très faible, propre au panneau
    // le fond de chaque vitre a son niveau (quelques-unes vives, la plupart sombres) et respire à son rythme : une mosaïque, pas un fil de fer
    const fond = giron ? 0.5 : marche ? 0.3 : 0.05 + 0.5 * hasard(cj, ck, ci, f + 7) ** 2, s = q0.map(echantillon), noVitre = phases.push(6.283 * hasard(ck, ci, f, cj + 3)) - 1;
    deMarche.push(marche);
    const l0 = [0, 1, 2, 3].map(k => sommet(coin(k, 0, 0.015), nn, s[k], G_LISERE, BLANC_LISERE));
    const l1 = [0, 1, 2, 3].map(k => sommet(coin(k, LISERE, 0.015), nn, s[k], giron ? 0.6 : G_HALO, giron ? 0.2 : 0.02, giron ? noVitre : 0));
    const l2 = [0, 1, 2, 3].map(k => sommet(coin(k, HALO, 0.015), nn, s[k], fond, giron ? 0.16 : 0, noVitre));
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; quad(l0[k], l0[m], l1[m], l1[k], coin(k, 0, 0), coin(m, 0, 0), coin(k, LISERE, 0), nn); quad(l1[k], l1[m], l2[m], l2[k], coin(k, 0, 0), coin(m, 0, 0), coin(k, LISERE, 0), nn); }
    quad(l2[0], l2[1], l2[2], l2[3], coin(0, 0, 0), coin(1, 0, 0), coin(3, 0, 0), nn);
  };
  const M = ESCALIER.marches, GIR = ESCALIER.giron, V0 = -D + ESC_FOND, fonds = Math.round((CUBE_COTE - ESC_FOND) / c);
  // le sommet : le plat derrière l'escalier
  for (let i = 0; i < n; i++) for (let j = 0; j < fonds; j++) face([i * c - D, V0 + j * c, CUBE_H], [1, 0, 0], [0, 1, 0], [0, 0, 1], c, c, 0);
  yield;
  // l'escalier, sur toute la largeur de la face sud : contremarches d'une cellule, marches d'une demi-cellule de giron
  for (let k = 1; k <= M + 1; k++) {
    for (let i = 0; i < n; i++) {
      face([i * c - D, -D + (k - 1) * GIR, (k - 1) * c], [1, 0, 0], [0, 0, 1], [0, -1, 0], c, c, 4, k <= M ? k : 0);
      if (k <= M) face([i * c - D, -D + (k - 1) * GIR, k * c], [1, 0, 0], [0, 1, 0], [0, 0, 1], c, GIR, 0, k);
    }
    yield;
  }
  // le dos, puis les deux flancs : des cellules entières derrière l'escalier, des demi-cellules sous son profil
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) face([i * c - D, D, k * c], [1, 0, 0], [0, 0, 1], [0, 1, 0], c, c, 3);
  yield;
  for (const sx of [-1, 1]) {
    const nn: V3 = [sx, 0, 0], f = sx > 0 ? 1 : 2;
    for (let k = 0; k < n; k++) for (let j = 0; j < fonds; j++) face([sx * D, V0 + j * c, k * c], [0, 1, 0], [0, 0, 1], nn, c, c, f);
    for (let m = 1; m <= M; m++) for (let k = 0; k < m; k++) face([sx * D, -D + (m - 1) * GIR, k * c], [0, 1, 0], [0, 0, 1], nn, GIR, c, f);
    yield;
  }
  // Les douze arêtes du cube entier, en faisceaux : deux rubans croisés par tronçon, visibles des deux côtés
  const ruban = (p: V3, q: V3, large: V3) => {
    const r = [plus(p, large, -1), p, plus(p, large), plus(q, large, -1), q, plus(q, large)], sp = echantillon(p), sq = echantillon(q), nn: V3 = [0, 0, 1];
    const k = r.map((x, m) => sommet(x, nn, m < 3 ? sp : sq, m % 3 === 1 ? G_FAISCEAU : 0, m % 3 === 1 ? BLANC_FAISCEAU : 0));
    quad(k[0], k[1], k[4], k[3], r[0], r[1], r[3], nn, true); quad(k[1], k[2], k[5], k[4], r[1], r[2], r[4], nn, true);
  };
  const arete = (p: V3, axe: V3, l1: V3, l2: V3) => { for (let m = 0; m < n; m++) { const a = plus(p, axe, m * c), b = plus(p, axe, (m + 1) * c); ruban(a, b, l1); ruban(a, b, l2); } };
  const F = FAISCEAU, R = F * Math.SQRT1_2;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) arete([sx * D, sy * D, 0], [0, 0, 1], [sx * R, sy * R, 0], [-sx * R, sy * R, 0]);
  for (const w of [0.03, CUBE_H]) for (const s of [-1, 1]) {
    arete([-D, s * D, w], [1, 0, 0], [0, s * R, R], [0, s * R, -R]);
    arete([s * D, -D, w], [0, 1, 0], [s * R, 0, R], [s * R, 0, -R]);
  }
  yield;
  // Lueur au sol : un anneau autour de l'emprise, qui prend la couleur du pied de la face voisine et s'éteint vers le dehors
  { const tour: V3[] = [], haut: V3 = [0, 0, 1];
    for (let m = 0; m < n; m++) tour.push([-D + m * c, -D, 0]); for (let m = 0; m < n; m++) tour.push([D, -D + m * c, 0]);
    for (let m = 0; m < n; m++) tour.push([D - m * c, D, 0]); for (let m = 0; m < n; m++) tour.push([-D, D - m * c, 0]);
    const dedans = tour.map(p => sommet([p[0], p[1], 0.06], haut, echantillon([p[0], p[1], 0.4]), G_LUEUR, 0));
    // deux couronnes : la lueur tombe vite près du cube, puis s'éteint doucement (aucun bord visible)
    const couronne = (part: number, g: number) => tour.map(p => { const k = 1 + part * LUEUR / D * (Math.abs(Math.abs(p[0]) - Math.abs(p[1])) < 1e-6 ? 0.8 : 1); return sommet([p[0] * k, p[1] * k, 0.06], haut, echantillon([p[0], p[1], 0.4]), g, 0); });
    const milieu = couronne(0.3, G_LUEUR * 0.3), dehors = couronne(1, 0);
    for (let m = 0; m < tour.length; m++) { const q = (m + 1) % tour.length, loin: V3 = [tour[m][0] * 2, tour[m][1] * 2, 0];
      quad(dedans[m], dedans[q], milieu[q], milieu[m], tour[m], tour[q], loin, haut); quad(milieu[m], milieu[q], dehors[q], dehors[m], tour[m], tour[q], loin, haut); } }
  yield;
  const corpsGeo = new THREE.BufferGeometry();
  corpsGeo.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); corpsGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cn, 3)); corpsGeo.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
  const corps = new THREE.InstancedMesh(corpsGeo, vcSmooth, 1); corps.setMatrixAt(0, new THREE.Matrix4()); corps.name = 'cube-corps';
  corpsGeo.computeBoundingSphere(); corps.boundingSphere = corpsGeo.boundingSphere!.clone();
  yield;
  const lumGeo = new THREE.BufferGeometry(), nv = lp.length / 3, coul = new Float32Array(nv * 4).fill(1), attr = new THREE.BufferAttribute(coul, 4);
  attr.setUsage(THREE.DynamicDrawUsage);
  lumGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lumGeo.setAttribute('normal', new THREE.Float32BufferAttribute(ln, 3)); lumGeo.setAttribute('color', attr);
  lumGeo.setIndex(li); lumGeo.computeBoundingSphere();
  const lumiere = new THREE.Mesh(lumGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  lumiere.name = 'cube-lumiere'; lumiere.renderOrder = 2;
  yield;
  const E = new Float32Array(ech), S = new Uint16Array(src), G = new Float32Array(gain), B = new Float32Array(blanc), teintes = new Float32Array(E.length), on = {} as Onde;
  const V = new Uint16Array(vitres), PH = new Float32Array(phases), MA = new Uint8Array(deMarche), souffle = new Float32Array(PH.length).fill(1), monte = new Float32Array(ESCALIER.marches + 1);
  const maj = (t: number) => {
    onde(Number.isNaN(musique) ? t : musique, on);
    for (let s = 0; s < E.length; s += 3) lumiereCube(E[s], E[s + 1], E[s + 2], on, 1, teintes, s);
    // l'invitation : une lumière monte l'escalier, une marche par temps
    for (let k = 1; k < monte.length; k++) monte[k] = 0.45 + 0.9 * marcheAllumee(on.t, k);
    for (let k = 1; k < PH.length; k++) souffle[k] = MA[k] ? monte[MA[k]] : 0.62 + 0.38 * Math.sin(0.9 * on.t + PH[k]);
    for (let v = 0; v < nv; v++) {
      const s = S[v] * 3, g = G[v] * souffle[V[v]], b = B[v] * on.eclat, o = v * 4;
      coul[o] = teintes[s] * g + b; coul[o + 1] = teintes[s + 1] * g + b; coul[o + 2] = teintes[s + 2] * g + b;
    }
    attr.needsUpdate = true;
  };
  maj(0);
  return { objets: [corps, lumiere], maj };
}
