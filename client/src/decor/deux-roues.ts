// T325 (B603) — scooters et motos garés (`shared/deux-roues.ts`) : deux maillages fusionnés pour toute la place, un proche et un
// lointain, sur le matériau commun du mobilier (`vcSmooth`) : aucun programme, texture ni matériau de plus, 1 à 2 appels de dessin.
// Chaque deux-roues occupe une plage de sommets dans les deux maillages, écrite en coordonnées du monde ; l'index de chaque
// maillage ne liste que les deux-roues de son niveau (proche en deçà de DR_PRES du joueur, lointain au-delà de DR_SORT, le
// même entre les deux), donc rien de plié ni de dessiné pour rien. Rien n'est écrit tant que rien ne change : un changement de
// niveau réécrit l'index, une chute réécrit la plage du deux-roues touché pendant DR_CHUTE_MS. Modèles originaux, sans marque.
import * as THREE from 'three';
import { DEUX_ROUES, DR_COFFRE, DR_MOTO, DR_SCOOTER } from '@shared/deux-roues';
import { groundAt, PK, type Prop } from '@shared/world';
import { box, colored, vcSmooth, type Part } from './outils';
import type { Decor } from './contexte';

/** Niveau proche : entre à DR_PRES m du joueur, ressort à DR_SORT (hystérésis de 3 m). */
export const DR_PRES = 16, DR_SORT = 19;
export const drProche = (deja: boolean, dist: number): boolean => dist < (deja ? DR_SORT : DR_PRES);
/** Chute : durée (ms), angle couché (rad, sur le guidon et le flanc), montée de l'axe au plus (m) et glissement (m). */
export const DR_CHUTE_MS = 420, DR_COUCHE = 1.42, DR_MONTE = 0.21, DR_GLISSE = 0.35;
/** Inclinaison au repos (rad, vers la gauche du modèle) : béquille latérale de la moto et d'un scooter sur trois, sinon centrale. */
export const drPenche = (i: number): number => DEUX_ROUES[i].modele === DR_MOTO ? -0.17 : i % 3 === 1 ? -0.11 : 0;

// La carrosserie est bâtie dans cette couleur repère, remplacée par la teinte de chaque deux-roues à l'écriture.
const TEINTE = 0xff00ff;
const NOIR = 0x17181a, PNEU = 0x1b1b1d, ALU = 0x8f9396, FONTE = 0x3b3d40, SELLE = 0x1e1d1c, PHARE = 0xe9e6d8, FEU = 0x8a1512, PLAQUE = 0xd6d4cb, POT = 0x6a6d70, BULLE = 0x4d5a66;
// Cylindre d'axe x (rayon `ra` à l'avant, `rb` à l'arrière), cylindre d'axe z, boîte basculée de `a` autour de l'axe transversal
// (a > 0 : le haut part vers l'arrière).
const tubeX = (ra: number, rb: number, l: number, seg: number, x: number, y: number, z = 0) => new THREE.CylinderGeometry(ra, rb, l, seg).rotateZ(-Math.PI / 2).translate(x, y, z);
const tubeZ = (r: number, l: number, seg: number, x: number, y: number) => new THREE.CylinderGeometry(r, r, l, seg).rotateX(Math.PI / 2).translate(x, y, 0);
const incl = (w: number, h: number, d: number, a: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(a).translate(x, y, z);
const roue = (x: number, r: number, l: number, seg: number, jante: number): Part[] => seg > 6
  ? [[tubeZ(r, l, seg, x, r), PNEU], [tubeZ(r * 0.62, l + 0.014, seg - 4, x, r), jante]] : [[tubeZ(r, l, seg, x, r), PNEU]];
// Tablier du scooter : demi-cylindre aplati, bombé vers l'avant, penché en arrière comme la colonne de direction.
const tablier = () => new THREE.CylinderGeometry(0.19, 0.2, 0.62, 8, 1, false, 0, Math.PI).scale(0.72, 1, 1).rotateZ(0.26).translate(0.41, 0.64, 0);
const paire = (f: (z: number) => THREE.BufferGeometry, z: number, c: number): Part[] => [[f(z), c], [f(-z), c]];

function scooter(coffre: boolean, loin: boolean): Part[] {
  if (loin) return [...roue(0.66, 0.24, 0.11, 6, ALU), ...roue(-0.62, 0.24, 0.12, 6, ALU),
    [box(0.56, 0.06, 0.3, 0.04, 0.3, 0), FONTE], [incl(0.06, 0.66, 0.38, 0.26, 0.44, 0.62), TEINTE], [box(0.8, 0.32, 0.3, -0.5, 0.55, 0), TEINTE],
    [box(0.7, 0.08, 0.28, -0.44, 0.76, 0), SELLE], [incl(0.12, 0.2, 0.5, 0.26, 0.34, 1.02), NOIR],
    ...(coffre ? [[box(0.32, 0.28, 0.38, -0.9, 0.98, 0), NOIR] as Part, [incl(0.02, 0.36, 0.34, 0.3, 0.34, 1.24), BULLE] as Part] : [])];
  return [...roue(0.66, 0.24, 0.11, 12, ALU), ...roue(-0.62, 0.24, 0.12, 12, ALU),
    // plancher, tablier, garde-boue et fourche avant
    [box(0.56, 0.06, 0.3, 0.04, 0.3, 0), FONTE], [tablier(), TEINTE], [incl(0.03, 0.6, 0.36, 0.26, 0.4, 0.64), NOIR], [box(0.36, 0.06, 0.13, 0.66, 0.5, 0), TEINTE],
    [incl(0.03, 0.11, 0.15, 0.26, 0.535, 0.78), PHARE],
    ...paire(z => incl(0.035, 0.3, 0.03, 0.26, 0.625, 0.37, z), 0.075, ALU),
    // tête de fourche, phare, guidon, rétroviseurs
    [incl(0.12, 0.16, 0.28, 0.26, 0.335, 1.0), TEINTE], [box(0.05, 0.06, 0.12, 0.4, 1.02, 0), NOIR], [box(0.03, 0.03, 0.62, 0.3, 1.06, 0), NOIR],
    ...paire(z => box(0.012, 0.13, 0.012, 0.3, 1.13, z), 0.25, NOIR), ...paire(z => box(0.015, 0.05, 0.085, 0.3, 1.21, z), 0.265, NOIR),
    // coque arrière arrondie, sa face avant jusqu'au plancher, selle en deux étages
    [tubeX(0.17, 0.11, 0.78, 8, -0.5, 0.55), TEINTE], [box(0.08, 0.36, 0.3, -0.14, 0.5, 0), TEINTE],
    [box(0.7, 0.07, 0.28, -0.42, 0.75, 0), SELLE], [box(0.3, 0.05, 0.26, -0.62, 0.8, 0), SELLE],
    // feu, plaque vierge, garde-boue arrière, moteur, échappement, béquille
    [box(0.03, 0.06, 0.16, -0.895, 0.56, 0), FEU], [incl(0.015, 0.1, 0.15, -0.3, -0.9, 0.42), PLAQUE], [box(0.2, 0.03, 0.13, -0.78, 0.47, 0), NOIR],
    [box(0.4, 0.17, 0.1, -0.42, 0.3, -0.1), FONTE], [tubeX(0.04, 0.05, 0.42, 6, -0.6, 0.3, 0.15), POT], [box(0.03, 0.2, 0.2, -0.25, 0.1, 0), FONTE],
    ...(coffre ? [[box(0.32, 0.28, 0.38, -0.9, 0.98, 0), NOIR] as Part, [box(0.3, 0.03, 0.2, -0.84, 0.83, 0), FONTE] as Part, [incl(0.02, 0.36, 0.34, 0.3, 0.34, 1.24), BULLE] as Part] : [])];
}

function moto(loin: boolean): Part[] {
  if (loin) return [...roue(0.72, 0.3, 0.11, 6, FONTE), ...roue(-0.7, 0.31, 0.16, 6, FONTE),
    [incl(0.045, 0.66, 0.22, 0.42, 0.585, 0.6), ALU], [box(0.46, 0.24, 0.3, 0.12, 0.84, 0), TEINTE], [box(0.8, 0.09, 0.24, -0.5, 0.82, 0), SELLE],
    [box(0.44, 0.4, 0.3, 0.04, 0.47, 0), FONTE], [box(0.1, 0.1, 0.72, 0.42, 1.02, 0), NOIR]];
  return [...roue(0.72, 0.3, 0.11, 12, FONTE), ...roue(-0.7, 0.31, 0.16, 12, FONTE),
    // fourche, garde-boue avant, phare rond, compteur, guidon, rétroviseurs
    ...paire(z => incl(0.045, 0.66, 0.04, 0.42, 0.585, 0.6, z), 0.095, ALU), [box(0.34, 0.035, 0.13, 0.72, 0.64, 0), TEINTE],
    [tubeX(0.06, 0.085, 0.13, 8, 0.5, 0.92), NOIR], [tubeX(0.075, 0.075, 0.012, 8, 0.571, 0.92), PHARE], [box(0.1, 0.07, 0.16, 0.44, 1.0, 0), NOIR],
    [box(0.035, 0.035, 0.72, 0.4, 1.04, 0), NOIR], ...paire(z => box(0.012, 0.12, 0.012, 0.4, 1.1, z), 0.3, NOIR), ...paire(z => box(0.015, 0.05, 0.085, 0.4, 1.17, z), 0.315, NOIR),
    // réservoir, selle, coque arrière relevée, feu
    [tubeX(0.19, 0.13, 0.48, 8, 0.12, 0.84), TEINTE], [box(0.5, 0.08, 0.26, -0.36, 0.8, 0), SELLE], [incl(0.3, 0.09, 0.2, -0.2, -0.72, 0.86), TEINTE], [box(0.03, 0.05, 0.14, -0.88, 0.9, 0), FEU],
    // moteur et culasse, bras oscillant, échappement, garde-boue et plaque vierge, béquille latérale
    [box(0.44, 0.36, 0.3, 0.04, 0.45, 0), FONTE], [box(0.3, 0.1, 0.34, 0.06, 0.66, 0), ALU], ...paire(z => box(0.62, 0.06, 0.05, -0.4, 0.32, z), 0.12, FONTE),
    [tubeX(0.04, 0.055, 0.8, 6, -0.42, 0.38, 0.2), POT], [box(0.24, 0.03, 0.14, -0.86, 0.66, 0), NOIR], [incl(0.015, 0.1, 0.15, -0.3, -0.98, 0.5), PLAQUE],
    [new THREE.BoxGeometry(0.03, 0.32, 0.03).rotateX(0.55).translate(-0.05, 0.185, -0.2), FONTE]];
}

interface Gabarit { pos: Float32Array; nor: Float32Array; col: Float32Array; n: number }
function gabarit(parts: Part[]): Gabarit {
  const g = colored(parts), pos = g.attributes.position.array as Float32Array, nor = g.attributes.normal.array as Float32Array, col = g.attributes.color.array as Float32Array;
  g.dispose(); return { pos, nor, col, n: pos.length / 3 };
}
/** Gabarits [proche, lointain] des trois modèles (repère du modèle : avant +x, haut +y, droite +z). */
export function gabarits(): [Gabarit, Gabarit][] {
  return [DR_SCOOTER, DR_COFFRE, DR_MOTO].map((m): [Gabarit, Gabarit] => m === DR_MOTO ? [gabarit(moto(false)), gabarit(moto(true))]
    : [gabarit(scooter(m === DR_COFFRE, false)), gabarit(scooter(m === DR_COFFRE, true))]);
}

export interface RenduDeuxRoues {
  pres: THREE.Mesh; loin: THREE.Mesh;
  /** À chaque image : t (s), position du joueur. Rend vrai si un tampon a été réécrit. */
  maj(t: number, px: number, py: number): boolean;
  /** Niveau de chacun (vrai : proche), pour les essais. */
  proches: readonly boolean[];
}

/** Bâtit les deux maillages. `props` : la liste de `makeProps` (les deux-roues en sont les derniers) ; `sol` : hauteur du sol. */
export function batirDeuxRoues(props: readonly Prop[], sol: (x: number, y: number) => number = groundAt): RenduDeuxRoues {
  const N = DEUX_ROUES.length, base = props.length - N, G = gabarits(), teinte = new THREE.Color();
  if (base < 0 || props[base].kind !== PK.DEUX_ROUES) throw new Error('deux-roues : absents de la liste du mobilier');
  const gy = DEUX_ROUES.map(d => sol(d.x, d.y));
  // Montée de l'axe d'un modèle couché sur sa droite ou sa gauche : ce qu'il faut pour que rien ne passe sous le sol (guidon, flanc,
  // échappement), bornée à DR_MONTE (la béquille latérale de la moto couchée dessus s'enfonce alors de 7 cm, sous la moto).
  const monte = G.map(([g]) => [1, -1].map(c => { const a = -c * DR_COUCHE; let m = 0; for (let j = 0; j < g.n * 3; j += 3) m = Math.max(m, g.pos[j + 2] * Math.sin(a) - g.pos[j + 1] * Math.cos(a)); return Math.min(DR_MONTE, m); }));
  const niveau = (k: 0 | 1) => {
    const v0: number[] = []; let n = 0; for (const d of DEUX_ROUES) { v0.push(n); n += G[d.modele][k].n; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
    DEUX_ROUES.forEach((d, i) => { const g = G[d.modele][k]; teinte.setHex(d.teinte);
      for (let j = 0; j < g.n * 3; j += 3) { const o = v0[i] * 3 + j, repere = g.col[j] === 1 && g.col[j + 1] === 0 && g.col[j + 2] === 1;
        col[o] = repere ? teinte.r : g.col[j]; col[o + 1] = repere ? teinte.g : g.col[j + 1]; col[o + 2] = repere ? teinte.b : g.col[j + 2]; } });
    const geo = new THREE.BufferGeometry(), index = new THREE.BufferAttribute(new Uint16Array(n), 1);
    const aPos = new THREE.BufferAttribute(pos, 3), aNor = new THREE.BufferAttribute(nor, 3);
    geo.setAttribute('position', aPos); geo.setAttribute('normal', aNor); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(index);
    geo.boundingSphere = new THREE.Sphere();
    const mesh = new THREE.Mesh(geo, vcSmooth); mesh.name = k ? 't325-loin' : 't325-pres'; mesh.matrixAutoUpdate = false; mesh.castShadow = false;
    return { v0, pos, nor, aPos, aNor, index, geo, mesh };
  };
  const L = [niveau(0), niveau(1)], proches = DEUX_ROUES.map(() => false), pose = DEUX_ROUES.map(() => -1), M = new THREE.Matrix4(), R = new THREE.Matrix4();
  // Écrit le deux-roues i, avancé de `a` (0 debout, 1 couché) dans sa chute, dans les deux niveaux.
  const ecrire = (i: number, a: number) => {
    const d = DEUX_ROUES[i], q = props[base + i], e = 1 - (1 - a) * (1 - a), cote = q.dx * -Math.sin(d.h) + q.dy * Math.cos(d.h) >= 0 ? 1 : -1;
    // penché sur sa béquille, il est remonté du peu dont le bord du pneu passerait sous le sol
    const p0 = drPenche(i), roulis = p0 + (-cote * DR_COUCHE - p0) * e;
    M.makeRotationY(d.h).multiply(R.makeRotationX(roulis)).setPosition(d.x + q.dx * DR_GLISSE * e, gy[i] + monte[d.modele][cote > 0 ? 0 : 1] * e + 0.07 * Math.abs(Math.sin(p0)) * (1 - e), -(d.y + q.dy * DR_GLISSE * e));
    const m = M.elements;
    for (let k = 0; k < 2; k++) { const l = L[k], g = G[d.modele][k], o0 = l.v0[i] * 3;
      for (let j = 0; j < g.n * 3; j += 3) { const x = g.pos[j], y = g.pos[j + 1], z = g.pos[j + 2], nx = g.nor[j], ny = g.nor[j + 1], nz = g.nor[j + 2], o = o0 + j;
        l.pos[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; l.pos[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; l.pos[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
        l.nor[o] = m[0] * nx + m[4] * ny + m[8] * nz; l.nor[o + 1] = m[1] * nx + m[5] * ny + m[9] * nz; l.nor[o + 2] = m[2] * nx + m[6] * ny + m[10] * nz; }
      l.aPos.addUpdateRange(o0, g.n * 3); l.aNor.addUpdateRange(o0, g.n * 3); l.aPos.needsUpdate = l.aNor.needsUpdate = true; }
    pose[i] = a;
  };
  // Refait les deux index et leurs sphères englobantes d'après `proches`.
  const indexer = () => {
    for (let k = 0; k < 2; k++) { const l = L[k], idx = l.index.array as Uint16Array, s = l.geo.boundingSphere!; let n = 0, cx = 0, cz = 0, nb = 0, r = 0;
      DEUX_ROUES.forEach((d, i) => { if (proches[i] !== (k === 0)) return; const c = G[d.modele][k].n, v = l.v0[i]; for (let j = 0; j < c; j++) idx[n++] = v + j; cx += d.x; cz -= d.y; nb++; });
      if (nb) { cx /= nb; cz /= nb; DEUX_ROUES.forEach((d, i) => { if (proches[i] === (k === 0)) r = Math.max(r, Math.hypot(d.x - cx, -d.y - cz)); }); }
      s.center.set(cx, 0.6, cz); s.radius = r + 2; l.geo.setDrawRange(0, n); l.index.needsUpdate = true; l.mesh.visible = n > 0; }
  };
  for (let i = 0; i < N; i++) ecrire(i, 0);
  indexer();
  const maj = (t: number, px: number, py: number): boolean => {
    let change = false, ecrit = false;
    for (let i = 0; i < N; i++) { const d = DEUX_ROUES[i], q = props[base + i];
      const pr = drProche(proches[i], Math.hypot(d.x - px, d.y - py)); if (pr !== proches[i]) { proches[i] = pr; change = true; }
      const a = q.down ? Math.min(1, Math.max(0, (t * 1000 - q.t0) / DR_CHUTE_MS)) : 0; if (a !== pose[i]) { ecrire(i, a); ecrit = true; } }
    if (change) indexer();
    return change || ecrit;
  };
  return { pres: L[0].mesh, loin: L[1].mesh, maj, proches };
}

/** Pièce du décor : après `renversables`, qui laisse `d.props`. */
export function deuxRoues(d: Decor): void {
  const r = batirDeuxRoues(d.props);
  d.scene.add(r.loin, r.pres); d.maj.push((t, px, py) => { r.maj(t, px, py); });
}
