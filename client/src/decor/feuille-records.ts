// Feuille des records (T775) : un papier scotché au dos des cabines du Grand Prix et de Noël, les trois meilleurs temps et leurs pseudos
// écrits au marqueur. Un maillage et une toile par feuille, créés avec le décor ; `ecrire` ne repeint que si le contenu change. Ce qui
// s'y lit et quand on la dessine : jeu/feuilles.ts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CABINE_DEMI } from '@shared/passage';
import { PRETES, rng, type G } from './outils';

/** Une épreuve : son nom, et de la première à la troisième place [pseudo, temps] ; une place sans temps reste une ligne à remplir. */
export interface Bloc { titre: string; lignes: readonly (readonly [string, string])[] }
export interface Contenu { titre: string; blocs: readonly Bloc[] }

/** La feuille (m), format A1 couché, et la hauteur de son milieu : sous la grille d'aération, à hauteur des yeux. */
export const FEUILLE_L = 0.841, FEUILLE_H = 0.594, FEUILLE_Y = 1.5;
/** La toile (pixels) : la feuille, puis en bas une bande de la couleur du ruban adhésif. */
export const TOILE_L = 896, PAPIER_H = 634, TOILE_H = 672;
export const MARGE_PAPIER = 36;
const PLACES = 3, MARGE = MARGE_PAPIER, ENCRE = '#14287e', NOIR = '#15171b', ROUGE = '#b3161c';
// polices déjà sur le téléphone ; une écriture qu'elles n'ont pas (arabe, chinois, hindi…) prend celle du système
const MAIN = '"Marker Felt","Chalkboard SE","Comic Sans MS",cursive', IMPRIME = '"Helvetica Neue",Arial,sans-serif';

/** Un texte dans `max` pixels de large : la lettre rapetisse, jamais coupée. Les traits d'union facultatifs ne s'impriment pas. */
function tenir(g: G, texte: string, x: number, y: number, max: number, taille: number, police: string, gras = ''): void {
  const s = texte.replace(/\u00ad/g, ''); g.font = `${gras}${taille}px ${police}`;
  const l = g.measureText(s).width; if (l > max) g.font = `${gras}${Math.floor(taille * max / l)}px ${police}`;
  g.fillText(s, x, y, max);
  // trait de marqueur : plein, lisible au soleil comme à l'ombre
  if (police === MAIN) { g.lineWidth = taille * 0.035; g.strokeStyle = g.fillStyle; g.strokeText(s, x, y, max); }
}

export function peindreFeuille(g: G, c: Contenu): void {
  const L = TOILE_L, H = PAPIER_H, r = rng(775);
  g.fillStyle = '#f1ede2'; g.fillRect(0, 0, L, H);
  // papier passé dehors : bords jaunis, plis de la feuille ouverte, poussière du bas
  for (const [x0, y0, x1, y1] of [[0, 0, 70, 0], [L, 0, L - 70, 0], [0, 0, 0, 60], [0, H, 0, H - 110]]) {
    const d = g.createLinearGradient(x0, y0, x1, y1); d.addColorStop(0, 'rgba(120,96,58,0.24)'); d.addColorStop(1, 'rgba(120,96,58,0)'); g.fillStyle = d; g.fillRect(0, 0, L, H);
  }
  for (const [x, y, w, h] of [[L / 2 - 1, 0, 3, H], [0, H / 2 - 1, L, 3]]) { g.fillStyle = 'rgba(90,78,58,0.13)'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + (w < 9 ? 3 : 0), y + (h < 9 ? 3 : 0), w, h); }
  g.fillStyle = 'rgba(80,66,46,0.10)'; for (let i = 0; i < 90; i++) g.fillRect(r() * L, r() * H, 1 + r() * 3, 1 + r() * 3);
  // en-tête imprimé d'un avis de chantier : bande de rayures, titre
  g.save(); g.beginPath(); g.rect(MARGE, 24, L - 2 * MARGE, 16); g.clip();
  g.fillStyle = '#e0a21c'; g.fillRect(MARGE, 24, L - 2 * MARGE, 16); g.fillStyle = NOIR;
  for (let x = 0; x < L; x += 44) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 16, 24); g.lineTo(x + 38, 24); g.lineTo(x + 22, 40); g.fill(); }
  g.restore();
  g.textBaseline = 'alphabetic'; g.fillStyle = NOIR; g.textAlign = 'left'; tenir(g, c.titre, MARGE, 98, 600, 54, IMPRIME, 'bold ');
  g.fillStyle = ROUGE; g.textAlign = 'right'; tenir(g, 'TOP 3', L - MARGE, 98, 200, 54, MAIN);
  const haut = 114, pas = (H - 20 - haut) / c.blocs.length, seul = c.blocs.length === 1;
  c.blocs.forEach((b, k) => {
    const y0 = haut + k * pas; g.fillStyle = 'rgba(36,38,43,0.75)'; g.fillRect(MARGE, y0, L - 2 * MARGE, 3);
    // une seule épreuve : son nom au-dessus des places ; plusieurs : dans une colonne à gauche
    const x = seul ? MARGE : 236, y1 = y0 + (seul ? 74 : 6), h = (y0 + pas - 4 - y1) / PLACES, taille = Math.min(66, h * 0.8);
    g.fillStyle = NOIR; g.textAlign = 'left';
    if (seul) tenir(g, b.titre, MARGE, y0 + 56, L - 2 * MARGE, 44, IMPRIME, 'bold '); else tenir(g, b.titre, MARGE, y0 + pas / 2 + 11, 236 - MARGE - 18, 34, IMPRIME, 'bold ');
    for (let i = 0; i < PLACES; i++) {
      const y = y1 + h * (i + 1) - h * 0.24, l = b.lignes[i], temps = taille * 3.3, rang = taille * 0.95;
      // la ligne imprimée, à remplir : elle reste seule quand personne n'a de temps
      g.fillStyle = 'rgba(36,38,43,0.7)'; for (let u = x + rang; u < L - MARGE; u += 9) g.fillRect(u, y + 7, 4, 2);
      g.fillStyle = NOIR; g.textAlign = 'left'; tenir(g, `${i + 1}.`, x, y, rang, taille * 0.72, IMPRIME, 'bold ');
      if (!l) continue;
      g.save(); g.translate(x + rang, y); g.rotate((r() - 0.5) * 0.012); g.fillStyle = ENCRE;
      tenir(g, l[0], 0, 0, L - MARGE - temps - 14 - x - rang, taille, MAIN);
      g.textAlign = 'right'; tenir(g, l[1], L - MARGE - x - rang, 0, temps, taille, MAIN); g.restore();
    }
  });
  g.fillStyle = '#8f959b'; g.fillRect(0, H, L, TOILE_H - H); g.fillStyle = 'rgba(255,255,255,0.18)'; for (let y = H + 6; y < TOILE_H; y += 7) g.fillRect(0, y, L, 2);
}

/** La feuille et ses rubans dans le repère de la cabine (porte vers +x) : au dos, de travers, un coin du bas décollé. */
function geometrie(penche: number, coin: number): THREE.BufferGeometry {
  const bande = 1 - PAPIER_H / TOILE_H, feuille = new THREE.PlaneGeometry(FEUILLE_L, FEUILLE_H, 8, 6), p = feuille.attributes.position, uv = feuille.attributes.uv;
  const bombe = (x: number, y: number) => 0.0035 * (1 + Math.sin(x * 9 + coin) * Math.cos(y * 7)) + 0.035 * Math.max(0, (coin * x - 0.2) / (FEUILLE_L / 2 - 0.2)) ** 2 * Math.max(0, (-y - 0.05) / (FEUILLE_H / 2 - 0.05)) ** 2;
  for (let i = 0; i < p.count; i++) { p.setZ(i, bombe(p.getX(i), p.getY(i))); uv.setY(i, bande + uv.getY(i) * (1 - bande)); }
  feuille.computeVertexNormals();
  const l = [feuille];
  for (const [sx, sy] of [[-1, 1], [1, 1], [-coin, -1]]) {
    const r = new THREE.PlaneGeometry(0.15, 0.048), q = r.attributes.uv; for (let i = 0; i < q.count; i++) q.setY(i, bande * (0.15 + 0.7 * q.getY(i)));
    l.push(r.rotateZ(-sx * sy * (Math.PI / 4 + 0.12 * coin * sy)).translate(sx * (FEUILLE_L / 2 - 0.018), sy * (FEUILLE_H / 2 - 0.018), 0.0105));
  }
  return mergeGeometries(l)!.rotateZ(penche).rotateY(-Math.PI / 2).translate(-CABINE_DEMI - 0.003, FEUILLE_Y, 0);
}

export interface Feuille { maille: THREE.Mesh; /** Vrai si la feuille a été repeinte. */ ecrire(c: Contenu): boolean }
/** Par cabine (rang dans TOUTES_CABINES). */
export const FEUILLES = new Map<number, Feuille>();

/** La feuille de la cabine `i`, à attacher à son groupe ; invisible tant que jeu/feuilles.ts ne la montre pas. `eclat` :
 *  gain du papier sous la lumière de la scène ; à l'ombre, sans lui, il rend gris sombre et l'encre s'y perd. */
export function creerFeuille(i: number, penche: number, coin: 1 | -1, eclat: number): THREE.Mesh {
  const cv = document.createElement('canvas'); cv.width = TOILE_L; cv.height = TOILE_H;
  const g = cv.getContext('2d')!, tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const maille = new THREE.Mesh(geometrie(penche, coin), new THREE.MeshLambertMaterial({ map: tex })); maille.name = `feuille-records-${i}`;
  (maille.material as THREE.MeshLambertMaterial).color.setScalar(eclat); PRETES.carte = maille.material as THREE.MeshLambertMaterial;
  maille.matrixAutoUpdate = false; maille.visible = false; maille.userData.mobile = true;
  let ecrit = '';
  FEUILLES.set(i, { maille, ecrire(c) { const k = JSON.stringify(c); if (k === ecrit) return false; ecrit = k; peindreFeuille(g, c); tex.needsUpdate = true; return true; } });
  return maille;
}
