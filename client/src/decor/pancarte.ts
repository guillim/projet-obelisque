// La pancarte du piédestal de l'obélisque, côté Tuileries (T1130, propriétaire, 30 déc.). Son texte n'est écrit qu'ici. Provisoire :
// ce qu'il faut enlever le jour venu est dans docs/domaines/decor/sculpture.md, « Pancarte du piédestal ». Le bouton : jeu/actions/pancarte.ts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLE_ARCADES, hdMurShader } from '../hd';
import { pierreSansSoleil } from '../soleil';
import { portesAllumees } from './portes';
import { box, canvasTex, cyl, lam, rng, type G } from './outils';

/** Le message, ligne par ligne comme sur la pancarte ; il reste en français dans toutes les langues. */
export const MESSAGE = {
  tete: 'Cher Baptiste Blanc,',
  corps: ['nous t\'offrons un bon', 'pour une place', 'à Roland-Garros', 'cette année.'],
  signature: ['Cordialement,', 'Lucile et Guillaume.'],
};

/** Le panneau (m) : largeur, hauteur, milieu au-dessus du sol, épaisseur, écart au granit tenu par les pattes. Du pied de la grille, la
 *  caméra du jeu voit le piédestal de 1,4 m (pointes de la grille) à 4,1 m (haut de l'image) : il y tient en entier. */
export const PANNEAU = { l: 3.3, h: 2.3, y: 2.79, ep: 0.07, jeu: 0.05 };
const FACE = 2.05, CADRE = 0.12;
/** La toile : le panneau peint, puis en bas une bande de bois et une de laiton pour le cadre, la tranche et les fixations. */
const L = 1024, H = 714, TOILE = 746;
const IVOIRE = '#f3ead2', ENCRE = '#1c2742', SERIF = 'Georgia,"Times New Roman",serif';

function peindre(g: G): void {
  const r = rng(1130), ligne = (s: string, y: number, taille: number, style: string) => {
    g.font = `${style} ${taille}px ${SERIF}`; const w = g.measureText(s).width; if (w > L - 170) g.font = `${style} ${Math.floor(taille * (L - 170) / w)}px ${SERIF}`;
    g.fillText(s, L / 2, y);
  };
  g.fillStyle = IVOIRE; g.fillRect(0, 0, L, H);
  // peinture passée dehors : bords ternis, coulures du haut, piqûres
  for (const [x1, y1, x2, y2] of [[0, 0, 90, 0], [L, 0, L - 90, 0], [0, 0, 0, 90], [0, H, 0, H - 120]]) {
    const d = g.createLinearGradient(x1, y1, x2, y2); d.addColorStop(0, 'rgba(110,84,48,0.30)'); d.addColorStop(1, 'rgba(110,84,48,0)'); g.fillStyle = d; g.fillRect(0, 0, L, H);
  }
  g.fillStyle = 'rgba(96,74,44,0.05)'; for (let i = 0; i < 26; i++) g.fillRect(r() * L, 0, 2 + r() * 6, 120 + r() * 420);
  g.fillStyle = 'rgba(80,60,36,0.13)'; for (let i = 0; i < 160; i++) g.fillRect(r() * L, r() * H, 1 + r() * 2, 1 + r() * 2);
  g.strokeStyle = ENCRE; g.lineWidth = 7; g.strokeRect(56, 56, L - 112, H - 112); g.lineWidth = 2; g.strokeRect(70, 70, L - 140, H - 140);
  g.fillStyle = ENCRE; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  ligne(MESSAGE.tete, 150, 80, 'italic bold');
  MESSAGE.corps.forEach((s, i) => ligne(s, 240 + i * 80, 76, 'bold'));
  MESSAGE.signature.forEach((s, i) => ligne(s, 570 + i * 60, 58, 'italic bold'));
  const bois = g.createLinearGradient(0, H, 0, H + 20); bois.addColorStop(0, '#6d4526'); bois.addColorStop(1, '#4b2d17'); g.fillStyle = bois; g.fillRect(0, H, L, 20);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(30,15,6,${0.08 + r() * 0.16})`; g.fillRect(r() * L, H + r() * 20, 80 + r() * 300, 1); }
  g.fillStyle = '#b08a3e'; g.fillRect(0, H + 20, L, TOILE - H - 20);
}

/** Range les coordonnées de texture de `g` entre les lignes `a` et `b` de la toile. */
function bande(g: THREE.BufferGeometry, a: number, b: number): THREE.BufferGeometry {
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (b + (a - b) * uv.getY(i)) / TOILE);
  return g;
}

/** Panneau face à +z, milieu à l'origine, granit en z = 0. */
function geometrie(): THREE.BufferGeometry {
  const { l, h, ep, jeu } = PANNEAU, dos = jeu + ep, bois = (g: THREE.BufferGeometry) => bande(g, H + 3, H + 17), laiton = (g: THREE.BufferGeometry) => bande(g, H + 25, TOILE - 4);
  const x = l / 2 - CADRE / 2, y = h / 2 - CADRE / 2, m = dos - ep / 2 + 0.025;
  const parts = [bande(new THREE.PlaneGeometry(l, h).translate(0, 0, dos), 0, H),
    ...[-1, 1].flatMap(s => [bois(box(l, CADRE, ep + 0.05, 0, s * y, m)), bois(box(CADRE, h - 2 * CADRE, ep + 0.05, s * x, 0, m))])];
  // quatre pattes de laiton : scellées dans le granit au-dessus et au-dessous, repliées sur le cadre, une tête de vis dessus
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const px = sx * (l / 2 - 0.42), bord = sy * h / 2;
    parts.push(laiton(box(0.13, 0.12, 0.02, px, bord + sy * 0.05, 0.01)), laiton(box(0.13, 0.02, dos + 0.045, px, bord + sy * 0.01, (dos + 0.045) / 2)),
      laiton(box(0.13, CADRE, 0.012, px, bord - sy * (CADRE / 2 - 0.01), dos + 0.031)), laiton(cyl(0.026, 0.03, 0.02, 8).rotateX(Math.PI / 2).translate(px, bord - sy * CADRE / 2, dos + 0.045)));
  }
  return mergeGeometries(parts)!;
}

/** Accroche la pancarte à la face +x du piédestal : elle le suit partout, et son ombre est peinte dans le granit (atlas, premier quart). */
export function pancarte(piedestal: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>): THREE.Mesh {
  // un pas de l'atlas : 4,1 m sur 256 points en largeur, 4,2 m en hauteur, du sommet (y = 5,2) au pied
  const g = (piedestal.material.map!.image as HTMLCanvasElement).getContext('2d')!, kx = 256 / 4.1, ky = 256 / 4.2, { l, h, y } = PANNEAU;
  g.save(); g.beginPath(); g.rect(0, 0, 256, 256); g.clip(); g.fillStyle = 'rgba(14,13,18,0.085)';
  for (let i = 0; i < 9; i++) { const e = 0.2 - i * 0.025; g.fillRect(128 - (l / 2 + e) * kx, (5.2 - y - h / 2 - e * 0.5) * ky, (l + 2 * e) * kx, (h + e * 0.5 + e * 1.7) * ky); }
  g.restore();
  // face à l'est, à l'ombre l'après-midi : un gain chaud, sans lui l'ivoire rend gris bleu
  // même programme que le fût et les arcades : rien de plus à compiler ; de nuit, la même lumière que le granit derrière
  const mat = lam(0xffffff, { map: canvasTex(L, TOILE, peindre) }); mat.color.setRGB(1.6, 1.5, 1.3);
  mat.onBeforeCompile = sh => { hdMurShader(sh, false); portesAllumees(sh, false); pierreSansSoleil(sh, 'relief'); }; mat.customProgramCacheKey = () => CLE_ARCADES;
  const m = new THREE.Mesh(geometrie(), mat); m.name = 'pancarte'; m.receiveShadow = true;
  m.position.set(FACE, y - piedestal.position.y, 0); m.rotation.y = Math.PI / 2; m.updateMatrix(); m.matrixAutoUpdate = false;
  piedestal.add(m); return m;
}
