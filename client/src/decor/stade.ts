// Stade de biathlon des Tuileries enneigées (Paul, 25 déc.), dessiné par-dessus le jardin lointain du monde de Noël : buttes et bosses de neige,
// étang gelé, trois pistes damées et l'anneau, stand de huit tapis, arche, filets, sapins et mâts. Règles et places : shared/stade.ts.
// Construit par morceaux avec le reste de Noël ; mêmes matières (aucun programme de plus). La neige du sol est dans les couleurs, pas dans la matière.
import * as THREE from 'three';
import { AIRE_STADE, ANNEAU, DEMI, hauteur, SOL, sur, TIR, TRACES, type Trace } from '@shared/stade';
import { basinMat, box, colored, cyl, rng, vcFlat, type Part } from './outils';
import { nu } from '../neige';
import { boulette, cone, pose, stand, type Caches, type Objets } from './noel-objets';

const ROUGE = 0xc02030, BLEU = 0x2456b0, BLANC = 0xe6ecf4, ETANG = { x: 246, y: 6, a: 10, b: 8 };
export interface Stade { objets: THREE.Mesh[]; caches: Caches; cibles: THREE.Mesh; solides: { x: number; y: number; r: number }[] }
const presPiste = (x: number, y: number, m: number): boolean => { for (const t of [...TRACES, ANNEAU]) for (let i = 0; i < t.pts.length; i += 2) { const p = t.pts[i]; if ((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < m * m) return true; } return false; };
/** Mâts d'éclairage : places voulues, chacune poussée au plus près hors des pistes si elle tombe dessus (deux étaient au milieu de la neige damée). */
export const MATS: [number, number][] = ([[172, -34], [211, -12], [211, 14], [171, 14], [148, 20], [218, 62], [180, 100], [160, 62], [246, -58], [222, -100], [176, -118], [146, -88], [150, -44], [262, 11.5], [286, -11.8], [312, 11.5]] as [number, number][]).map(([x, y]) => {
  for (let r = 0; r < 14; r += 0.5) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, X = x + r * Math.cos(a), Y = y + r * Math.sin(a); if (!presPiste(X, Y, DEMI + 1.8)) return [X, Y]; }
  return [x, y];
});
const surStand = (x: number, y: number, m = 0) => x > 176 - m && x < 206 + m && y > -48 - m && y < 24 + m;

function maille(pos: number[], col: number[], idx: number[]): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
/** Le manteau de neige : une grille de 2 m, teintée par sa hauteur, son exposition et un grain. */
function manteau(b: [number, number, number, number], pas: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], r = rng(41), nx = Math.round(b[2] * 2 / pas), ny = Math.round(b[3] * 2 / pas);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = b[0] - b[2] + i * 2 * b[2] / nx, y = b[1] - b[3] + j * 2 * b[3] / ny, e = ((x - ETANG.x) / ETANG.a) ** 2 + ((y - ETANG.y) / ETANG.b) ** 2, bord = x < 107;
    const z = hauteur(x, y), g = 0.95 + 0.05 * r() + 0.03 * Math.sin(x * 0.21 + 1.7 * Math.sin(y * 0.13)); pos.push(x, bord ? 0 : (presPiste(x, y, DEMI + 0.6) ? Math.max(SOL - 0.035, z - 0.24) : z - 0.03), -y);   // sous une piste, la neige s'efface : sa grille est trop lâche pour les pentes
   
    if (e < 1) col.push(0.2 * g, 0.42 * g, 0.55 * g); else { const k = g * (0.93 + Math.min(0.07, z * 0.012)); col.push(1.72 * k, 1.62 * k, 1.42 * k); }
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); }
  return maille(pos, col, idx);
}
/** Une piste : damage en côtes, deux traces classiques, bourrelets de poudreuse. Travers : [écart, relief, clarté]. */
function ruban(t: Trace, demi: number, dz: number): THREE.BufferGeometry {
  const P: [number, number, number][] = [[-demi - 1.3, -0.3, 0.9], [-demi - 0.25, 0.2, 1.06], [-demi, 0.05, 0.86]], n = Math.round(t.L / 1.6), pos: number[] = [], col: number[] = [], idx: number[] = [], q = { x: 0, y: 0, h: 0 };
  for (let k = 0; k <= 10; k++) P.push([-demi + 0.3 + (2 * demi - 0.6) * k / 10, 0.05, k % 2 ? 0.8 : 1.02]);
  P.push([demi, 0.05, 0.86], [demi + 0.25, 0.2, 1.06], [demi + 1.3, -0.3, 0.9]);
  for (let i = 0; i <= n; i++) { const s = i / n * t.L; sur(t, s, q); const c = Math.cos(q.h), a = Math.sin(q.h);
    for (const [d, z, k] of P) { const w = Math.abs(d) > demi ? d + 0.12 * Math.sin(s * 0.7 + d) : d, x = q.x - a * w, y = q.y + c * w; pos.push(x, hauteur(x, y) + z + dz, -y); if (t !== ANNEAU && i % n === 0 && Math.abs(d) < demi) col.push(1.5, 0.12, 0.16); else col.push(1.72 * k * k, 1.64 * k * k, 1.5 * k); } }   // la ligne d'arrivée est rouge
  const m = P.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
  return maille(pos, col, idx);
}
function sapinet(l: Part[], x: number, y: number, H: number, r: () => number): void {
  const z = hauteur(x, y) - 0.1, a = r() * 6; l.push([cyl(0.09 * H / 4, 0.13 * H / 4, H * 0.25, 5, x, z + H * 0.1, -y), 0x3a281a]);
  for (let k = 0; k < 4; k++) { const u = k / 4, R = H * 0.27 * (1 - u * 0.78), h = H * 0.36, b = z + H * (0.16 + 0.2 * k); l.push([cone(R, h, 7).rotateY(a + k).translate(x, b + h / 2, -y), 0x1c4a33]); }
}
/** Le manteau et les pistes sont du sol, même en relief : la règle qui dégage le joueur (devant.ts) les trouait au premier plan et montrait le sable du jardin. */
const auSol = <M extends THREE.Material>(m: M): M => { m.userData.devant = false; m.userData.trame = false; return m; };
/** Le stade entier, par morceaux ; ajoute ses lampes et ses lueurs à celles de Noël. */
export function* construireStade(o: Objets): Generator<void, Stade> {
  const sol = auSol(nu(basinMat)), abords = auSol(nu(basinMat)), objets: THREE.Mesh[] = [], solides: Stade['solides'] = [], r = rng(77); abords.polygonOffset = true; abords.polygonOffsetFactor = abords.polygonOffsetUnits = -1; sol.polygonOffset = true; sol.polygonOffsetFactor = sol.polygonOffsetUnits = -2;
  const ajouter = (nom: string, g: THREE.BufferGeometry, m: THREE.Material) => { const q = new THREE.Mesh(g, m); q.name = 'noel-stade-' + nom; q.matrixAutoUpdate = false; objets.push(q); return q; };
  // la neige, en quatre pièces : hors champ, chacune ne coûte rien
  const [, G, A] = AIRE_STADE; for (const s of [-1, 1]) { ajouter('neige', manteau([G[0], G[1] + s * G[3] / 2, G[2], G[3] / 2], 2.2), sol); yield; }
  ajouter('allee', manteau([A[0] + 4.4, 0, A[2] - 4.4, 13.6], 1.6), sol); ajouter('abords', manteau([281, 0, 22, 125], 4), abords); ajouter('entree', manteau([AIRE_STADE[0][0] + 1, 0, 10, 10], 2.5), sol); yield;
  const rubans = [...TRACES.map((t, i) => ruban(t, DEMI, 0.012 * i)), ruban(ANNEAU, 1.7, 0.04)]; for (let i = 0; i < 4; i++) { ajouter('piste', rubans[i], sol); yield; }
  const f: Part[] = [], l: Part[] = [];
  // jalons des trois pistes (rouge, bleu, orange), un tous les 11 m de chaque côté, sauf sur une autre piste ; guirlande de petites lampes
  const q = { x: 0, y: 0, h: 0 }, autre = (x: number, y: number, moi: Trace) => TRACES.some(t => t !== moi && t.pts.some((p, i) => i % 2 === 0 && (p.x - x) ** 2 + (p.y - y) ** 2 < (DEMI + 0.3) ** 2));
  for (const [i, t] of TRACES.entries()) { const c = [ROUGE, BLEU, 0xe07a1c][i]; for (let s = 5; s < t.L; s += 11) { sur(t, s, q); for (const k of [-1, 1]) { const x = q.x - Math.sin(q.h) * k * (DEMI + 0.7), y = q.y + Math.cos(q.h) * k * (DEMI + 0.7); if (autre(x, y, t) || surStand(x, y, -2)) continue; const z = hauteur(x, y); f.push([cyl(0.03, 0.04, 1.2, 5, x, z + 0.6, -y), c], [cyl(0.05, 0.05, 0.16, 5, x, z + 1.12, -y), BLANC]); if (Math.round(s / 11) % 2 === (k > 0 ? 1 : 0)) o.lampes.push({ x, y: z + 1.3, z: -y, c: [0xff7a6a, 0x7ab0ff, 0xffb45a][i], k: -1 }); } } }
  yield;
  // filets orange dehors des virages en descente
  for (const t of TRACES) for (let s = 0; s < t.L; s += 2) { sur(t, s, q); const p0 = { ...q }; sur(t, s + 6, q); const d = Math.atan2(Math.sin(q.h - p0.h), Math.cos(q.h - p0.h)), bas = hauteur(q.x, q.y) - hauteur(p0.x, p0.y); if (Math.abs(d) < 0.28 || bas > -0.35) continue;
    const k = -Math.sign(d) * (DEMI + 1.6), x = p0.x - Math.sin(p0.h) * k, y = p0.y + Math.cos(p0.h) * k; if (autre(x, y, t)) continue; f.push([pose(box(2.05, 0.75, 0.03, 0, 0.55, 0), x, hauteur(x, y), -y, p0.h), 0xff7a1c], [cyl(0.03, 0.03, 1.1, 5, x, hauteur(x, y) + 0.55, -y), 0x20262e]); }
  yield;
  // arche d'arrivée, banderoles sans texte le long de la ligne droite
  { const x = 160, y = -25, z = SOL; for (const s of [-1, 1]) f.push([box(0.5, 4.2, 0.5, x, z + 2.1, -(y + s * 5)), BLEU]); f.push([box(0.6, 0.9, 10.6, x, z + 4.3, -y), ROUGE], [box(0.64, 0.12, 10.6, x, z + 3.85, -y), BLANC], [box(0.64, 0.12, 10.6, x, z + 4.75, -y), BLANC]);
    for (let k = 0; k < 9; k++) { o.lampes.push({ x: x + 0.4, y: z + 4.3, z: -(y - 4.6 + k * 1.15), c: 0xffe0a0, k }, { x: x - 0.4, y: z + 4.3, z: -(y - 4.6 + k * 1.15), c: 0xffe0a0, k }); } o.lueurs.push({ d: [x, y, 8, 0xffc070, 0.4] });
    for (const s of [-1, 1]) solides.push({ x, y: y + s * 5, r: 0.4 });
    for (let k = 0; k < 8; k++) { const X = 146 + k * 6 + (k > 5 ? 24 : 0), c = [ROUGE, BLEU, BLANC, 0xe0a83a][k % 4]; f.push([box(5.6, 0.75, 0.06, X, z + 0.45, 30.1), c], [box(5.6, 0.16, 0.07, X, z + 0.45, 30.1), k % 4 === 2 ? BLEU : BLANC]);  }
  }
  // sapins et bonnets de neige, à l'écart des pistes, du stand et de l'étang
  for (let k = 0, n = 0; k < 900 && n < 92; k++) { const b = AIRE_STADE[1], x = b[0] + (r() * 2 - 1) * (b[2] - 3), y = b[1] + (r() * 2 - 1) * (b[3] - 4); if (surStand(x, y, 5) || presPiste(x, y, DEMI + 3) || (x < 136 && Math.abs(y) < 16) || Math.hypot(x - ETANG.x, y - ETANG.y) < 13) continue; n++; const H = 2.6 + r() * 3.6; sapinet(l, x, y, H, r); solides.push({ x, y, r: 0.45 }); if (k % 60 === 59) yield; }
  for (let k = 0; k < 46; k++) { const x = 130 + r() * 125, y = -124 + r() * 244; if (surStand(x, y, 3) || presPiste(x, y, DEMI + 1.8)) continue; l.push([boulette(0.7 + r() * 0.9, x, hauteur(x, y) - 0.1, -y, 1.5, 0.45, 1.2), BLANC]); }
  yield;
  // mâts d'éclairage : au stand, au pied des buttes, dans l'allée
  for (const [x, y] of MATS) { const z = hauteur(x, y); f.push([cyl(0.08, 0.13, 6.4, 6, x, z + 3.2, -y), 0x2a3038], [box(0.9, 0.16, 0.3, x, z + 6.4, -y), 0x3a4250]); o.lampes.push({ x: x - 0.25, y: z + 6.2, z: -y, c: 0xfff0d0, k: -1 }, { x: x + 0.25, y: z + 6.2, z: -y, c: 0xfff0d0, k: -1 }); o.lueurs.push({ d: [x, y, 11, 0xffdca8, 0.34] }); solides.push({ x, y, r: 0.25 }); }
  yield;
  const s: Objets = { facettes: [], lisses: [], lampes: o.lampes, lueurs: o.lueurs }, caches = stand(s, { ...TIR, sol: SOL }); yield;
  ajouter('facettes', colored([...f, ...l]), vcFlat); ajouter('stand', s.facettes[0], vcFlat); yield;
  ajouter('butte', s.lisses[0], vcFlat); const cibles = ajouter('cibles', caches.geo, nu(basinMat)); for (let k = -6; k <= 6; k++) solides.push({ x: tapisMilieu + k * 1.9, y: TIR.y1 + 1, r: 1.1 });
  for (const m of objets) m.updateMatrix(); return { objets, caches, cibles, solides };
}
const tapisMilieu = TIR.x + ((TIR.n - 1) / 2 - TIR.moi) * 2.8;
