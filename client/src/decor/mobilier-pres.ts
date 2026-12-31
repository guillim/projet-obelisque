// T321 — Mobilier vu à 2 m : colonne d'affichage, bouche de métro, plaque des poteaux de bus.
// Trois destinations, un seul appel de dessin de plus :
//  - la fonte (socle, marquise, dôme et épi de la colonne ; garde-corps, mât et globe du métro) rejoint le maillage des ornements
//    (`d.metal`, matériau partagé `vcMetal` : normales lisses, reflet doux du ciel), sans appel de dessin ;
//  - ce qui porte une image (tambour d'affiches, enseigne et plan du métro, plaque de bus) forme UN maillage, `t321-affiches`,
//    sur une texture de 512 × 512 peinte ici au chargement ;
//  - la pierre des bouches (margelle moulurée, trémie, marches) est dans ce même maillage, sur un coin blanc de la texture : elle y
//    a sa propre lumière de nuit (classe `bouche` de `PIERRE_NUIT`), que le matériau commun du mobilier ne pouvait pas lui donner.
// La trémie est une vraie géométrie sous le sol : `ouverturesMetro` donne à `decor/sol.ts` les rectangles à percer (dalle
// surélevée, plan du sol et sol lointain), comme la tranchée du tunnel sud. Les solides de `shared/world.ts` ne bougent pas.
// Affiches inventées (aucun lieu, marque, œuvre ni personne réels) ; l'enseigne est le mot commun, sans logo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUS_POLE_LIST, groundAt, METRO, MORRIS_COLS } from '@shared/world';
import { aoSol } from '../contact';
import { ECRAN, ECRAN_JOUR, MAT, mparts, type MP } from '../ornements';
import type { Decor } from './contexte';
import { pierreAuSoleil } from '../soleil';
import { box, canvasTex, colored, lathe, roundRect, speckle, T, type G, type Part } from './outils';
import { terrasse } from './terrasse';
import { fondu, teinter } from './volumes';

type P3 = [number, number, number];
type Zone = readonly [number, number, number, number];
const ATLAS = 512;
/** Zones de la texture, en pixels [x, y, largeur, hauteur] : bande d'affiches (le tour de la colonne), enseigne, plan, plaque de bus, blanc uni (pierre). */
export const ZONES = { bande: [0, 0, 512, 288], metro: [6, 298, 300, 100], plan: [318, 298, 120, 168], bus: [448, 298, 56, 84], blanc: [460, 420, 24, 24] } as const;
/** Colonne d'affichage (m) : tambour de rayon `r` entre `y0` et `y1`, `seg` côtés (flèche de 4 mm : aucune facette à 2 m),
 *  rayon du socle `pied` (celui d'avant T321 : le solide de `MORRIS_COLS` n'a pas bougé), ombre de la marquise cuite sur le haut du tambour, fonte verte et sa classe de matière dans `vcMetal`, cap de chaque colonne. */
export const COLONNE = { r: 0.64, pied: 0.72, y0: 0.43, y1: 2.58, seg: 28, ombre: { h: 0.16, k: 0.5 }, fonte: 0x21402f, dome: 0x2a4c39, classe: 0.3, caps: [2.2, 5.1] } as const;
/** Bouche de métro (m) : épaisseur et hauteur de la margelle, giron, hauteur et nombre des marches, retrait de la première ;
 *  couvercle invisible : hauteur à l'entrée, hauteur au-delà de la rampe, longueur de la rampe. */
export const BOUCHE = { t: 0.2, haut: 0.31, giron: 0.3, contre: 0.165, n: 16, entree: 0.02, pierre: 0xbdb7aa, carreau: 0xb0ada2, marche: 0x9a968c, nez: 0xcdc9bc, fer: 0x1d2b25, barreau: 0.16, couvercle: 0.07, plafond: 0.26, rampe: 1.2 } as const;
/** Part de leur propre couleur qu'émettent les images la nuit, rangée dans l'alpha des sommets (1 + part ; rien de jour). Affiches et
 *  plaques de bus, enseigne et plan du métro (l'entrée se repère de loin), margelle. La trémie a un alpha de 1 et le couvercle de 0 :
 *  à 1 ou moins, un pixel ne se trame jamais (`DEVANT_SAUF`). La margelle émet donc à peine, pour continuer à se tramer. */
export const LUEUR = { image: 0.3, enseigne: 1.1, margelle: 0.02 } as const;
/** Condition que lit la règle du décor tramé (`decor/devant.ts`, `userData.devantSauf`) : ces pixels-là restent pleins. */
export const DEVANT_SAUF = 'vColor.a < 1.01';
/** Lumière des plafonniers de la bouche, la nuit du festival : × (1 − facteur d'ambiance de la classe `bouche`). */
export const PLAFONNIER = 0.8;

// ---------- Texture ----------

const ETROIT = '"Avenir Next Condensed", "DIN Condensed", "Arial Narrow", sans-serif';
const SERIF = 'Didot, "Bodoni 72", Georgia, serif', SANS = 'Futura, "Gill Sans", "Helvetica Neue", Arial, sans-serif';
/** `police` : style puis famille (« bold … », « italic … ») ; la taille se glisse entre les deux, dans l'ordre qu'exige CSS. */
function txt(g: G, s: string, x: number, y: number, px: number, police: string, c: string, large: number): void {
  const i = police.indexOf(' '); g.font = `${police.slice(0, i)} ${px}px${police.slice(i)}`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y, large);
}
const disque = (g: G, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };
/** Petites lignes illisibles (mentions, horaires) : traits gris de longueurs inégales. */
function lignes(g: G, x: number, y: number, w: number, n: number, c: string, pas = 4): void {
  g.fillStyle = c; for (let k = 0; k < n; k++) g.fillRect(x + (k % 2) * w * 0.06, y + k * pas, w * (0.86 - 0.21 * ((k * 7) % 3)), 1.4);
}
/** Une affiche collée : léger biais, ombre du papier, plis de colle. `dessin` travaille dans (0..w, 0..h). */
function affiche(g: G, x: number, y: number, w: number, h: number, biais: number, fond: string, dessin: (w: number, h: number) => void): void {
  g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(biais); g.translate(-w / 2, -h / 2);
  g.fillStyle = 'rgba(38,32,24,0.4)'; g.fillRect(1, 1.5, w, h);
  g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = fond; g.fillRect(0, 0, w, h); dessin(w, h);
  for (let k = 1; k < 5; k++) { const px = w * (k / 5 + 0.07 * Math.sin(k * 9.1 + w)); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(px, 0, 1.5, h); }
  g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, w - 1, h - 1); g.restore();
}

function peindreBande(g: G, W: number, H: number): void {
  // dessous : vieux papier grisé par la colle et le soleil
  g.fillStyle = '#b5ae9e'; g.fillRect(0, 0, W, H);
  // concert
  affiche(g, 5, 22, 148, 244, -0.006, '#1f3353', (w, h) => {
    disque(g, w * 0.67, h * 0.25, 33, '#e6d69c'); disque(g, w * 0.67 + 13, h * 0.25 - 9, 29, '#1f3353');
    g.strokeStyle = '#6c8cb2'; g.lineWidth = 2;
    for (let k = 0; k < 5; k++) { g.beginPath(); for (let x = -2; x <= w + 2; x += 4) g.lineTo(x, h * 0.45 + k * 8 + Math.sin(x * 0.07 + k * 0.9) * (5 - k * 0.6)); g.stroke(); }
    txt(g, 'LES NUITS', w / 2, h * 0.655, 31, `bold ${ETROIT}`, '#f1ead6', w - 18); txt(g, 'BLEUES', w / 2, h * 0.775, 41, `bold ${ETROIT}`, '#e6d69c', w - 18);
    txt(g, 'concert en plein air', w / 2, h * 0.86, 12, `italic ${SERIF}`, '#c9d3e2', w - 20);
    g.fillStyle = '#b9523a'; g.fillRect(20, h * 0.9, w - 40, 17); txt(g, '21 JUIN · 21 H', w / 2, h * 0.9 + 9, 11, `bold ${SANS}`, '#fff3dc', w - 50); });
  // cirque, puis exposition en dessous
  affiche(g, 160, 16, 100, 121, 0.014, '#eee3c6', w => {
    for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? '#eee3c6' : '#b5412f'; g.beginPath(); g.moveTo(w / 2, 8); g.lineTo(6 + k * (w - 12) / 9, 66); g.lineTo(6 + (k + 1) * (w - 12) / 9, 66); g.fill(); }
    g.fillStyle = '#2d3f5e'; g.fillRect(6, 66, w - 12, 5);
    txt(g, 'CIRQUE', w / 2, 86, 25, `bold ${ETROIT}`, '#99301f', w - 10); txt(g, 'DES SEPT VENTS', w / 2, 103, 11, `bold ${SANS}`, '#2d3f5e', w - 12); });
  affiche(g, 159, 142, 100, 122, -0.01, '#c6a468', w => {
    for (const [x, ry, c] of [[24, 24, '#27494c'], [50, 31, '#7c3b2c'], [76, 20, '#e9dfc4']] as const) { g.fillStyle = c; g.beginPath(); g.ellipse(x, 52 - ry * 0.5, 10, ry, 0, 0, 6.2832); g.fill(); g.fillRect(x - 4, 52 - ry * 1.75, 8, ry * 0.6); }
    g.fillStyle = 'rgba(60,44,22,0.35)'; g.fillRect(8, 68, w - 16, 1.5);
    txt(g, 'EXPOSITION', w / 2, 79, 9, `bold ${SANS}`, '#3b2e1c', w - 14); txt(g, 'TERRES', w / 2, 93, 17, `bold ${SERIF}`, '#1f2f33', w - 12); txt(g, '& LUMIÈRES', w / 2, 108, 13, `bold ${SERIF}`, '#1f2f33', w - 12); });
  // film
  affiche(g, 266, 20, 150, 246, 0.008, '#c9705a', (w, h) => {
    const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#e3b07c'); d.addColorStop(0.45, '#c56f5b'); d.addColorStop(1, '#3a2f49'); g.fillStyle = d; g.fillRect(0, 0, w, h);
    disque(g, w * 0.3, h * 0.47, 22, 'rgba(255,236,190,0.55)');
    g.fillStyle = '#2a2238'; g.beginPath(); g.moveTo(0, h * 0.56); g.lineTo(w * 0.22, h * 0.49); g.lineTo(w * 0.45, h * 0.55); g.lineTo(w * 0.7, h * 0.47); g.lineTo(w, h * 0.54); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    const c = g.createLinearGradient(w * 0.2, h * 0.08, w * 0.78, h * 0.3); c.addColorStop(0, 'rgba(255,250,235,0)'); c.addColorStop(1, 'rgba(255,250,235,0.95)');
    g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.2, h * 0.08); g.lineTo(w * 0.78, h * 0.3); g.stroke(); disque(g, w * 0.78, h * 0.3, 4, '#fffaeb');
    txt(g, 'L’ÉTÉ', w / 2, h * 0.68, 40, `bold ${SERIF}`, '#fbf3e2', w - 20); txt(g, 'DES COMÈTES', w / 2, h * 0.795, 21, `bold ${SERIF}`, '#fbf3e2', w - 16);
    txt(g, 'AU CINÉMA LE 9 JUILLET', w / 2, h * 0.875, 9.5, `bold ${SANS}`, '#e3b07c', w - 24); lignes(g, 26, h * 0.92, w - 52, 3, 'rgba(251,243,226,0.45)'); });
  // pièce de théâtre, puis bal en dessous
  affiche(g, 423, 18, 85, 120, -0.012, '#d7dacd', w => {
    g.fillStyle = '#3f5a50'; roundRect(g, 22, 12, w - 44, 50, 9); g.fill(); g.fillStyle = '#cdd6c6'; g.fillRect(27, 20, 13, 15); g.fillRect(w - 40, 20, 13, 15);
    disque(g, w / 2, 51, 4, '#e6d07a'); g.strokeStyle = '#26332e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(w / 2 - 9, 12); g.lineTo(w / 2, 3); g.lineTo(w / 2 + 9, 12); g.moveTo(8, 67); g.lineTo(w - 8, 67); g.stroke();
    txt(g, 'LE DERNIER', w / 2, 79, 12, `bold ${SANS}`, '#26332e', w - 10); txt(g, 'TRAMWAY', w / 2, 95, 21, `bold ${ETROIT}`, '#8c2f24', w - 8); txt(g, 'comédie en trois actes', w / 2, 110, 7.5, `italic ${SERIF}`, '#26332e', w - 8); });
  affiche(g, 422, 143, 86, 121, 0.01, '#2b2939', w => {
    g.strokeStyle = '#8d8a9c'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= w; x += 3) g.lineTo(x, 16 + 16 * Math.sin(x / w * Math.PI)); g.stroke();
    for (let k = 0; k < 7; k++) { const x = 7 + k * (w - 14) / 6; disque(g, x, 22 + 16 * Math.sin(x / w * Math.PI), 6, ['#d9a441', '#c4553b', '#6f9fb5', '#e6d69c'][k % 4]); }
    txt(g, 'BAL DES', w / 2, 68, 13, `bold ${SANS}`, '#f1ead6', w - 12); txt(g, 'LAMPIONS', w / 2, 86, 21, `bold ${ETROIT}`, '#e6d69c', w - 8); txt(g, 'samedi soir · place du marché', w / 2, 103, 6.5, `italic ${SERIF}`, '#c9c4d6', w - 8); });
  // usure : bandeau recollé de travers, coin arraché, salissures du bas, grain
  g.save(); g.translate(466, 62); g.rotate(-0.36); g.fillStyle = '#dcc24c'; g.fillRect(-46, -6.5, 92, 13); txt(g, 'PROLONGATION', 0, 0.5, 9, `bold ${SANS}`, '#2a2416', 84); g.restore();
  g.fillStyle = '#aaa393'; g.beginPath(); g.moveTo(416, 266); g.lineTo(390, 267); g.lineTo(397, 255); g.lineTo(409, 251); g.lineTo(417, 238); g.fill();
  g.strokeStyle = 'rgba(244,240,228,0.8)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(390, 267); g.lineTo(397, 255); g.lineTo(409, 251); g.lineTo(417, 238); g.stroke();
  const sale = g.createLinearGradient(0, H - 46, 0, H); sale.addColorStop(0, 'rgba(70,62,50,0)'); sale.addColorStop(1, 'rgba(70,62,50,0.3)'); g.fillStyle = sale; g.fillRect(0, H - 46, W, 46);
  g.fillStyle = 'rgba(236,230,214,0.07)'; g.fillRect(0, 0, W, H); speckle(g, W, H, 900, 0.035, 321);
}

function peindre(g: G): void {
  g.fillStyle = '#7d7f79'; g.fillRect(0, 0, ATLAS, ATLAS);
  g.save(); g.beginPath(); g.rect(0, 0, ZONES.bande[2], ZONES.bande[3]); g.clip(); peindreBande(g, ZONES.bande[2], ZONES.bande[3]); g.restore();
  // enseigne : plaque émaillée, le mot commun et un escalier qui descend (aucun logo)
  { const [x, y, w, h] = ZONES.metro; g.fillStyle = '#1b4640'; g.fillRect(x - 3, y - 3, w + 6, h + 6);
    g.strokeStyle = '#ebe4ca'; g.lineWidth = 2.5; roundRect(g, x + 6, y + 6, w - 12, h - 12, 9); g.stroke();
    txt(g, 'MÉTRO', x + w * 0.4, y + h / 2 + 2, 58, `bold ${SERIF}`, '#efe8cf', w * 0.62);
    g.lineWidth = 5; g.beginPath(); g.moveTo(x + w - 84, y + 30); for (let k = 0; k < 3; k++) { g.lineTo(x + w - 68 + k * 16, y + 30 + k * 14); g.lineTo(x + w - 68 + k * 16, y + 44 + k * 14); } g.lineTo(x + w - 18, y + 72); g.stroke(); }
  // plan du quartier, inventé
  { const [x, y, w, h] = ZONES.plan; g.save(); g.beginPath(); g.rect(x - 2, y - 2, w + 4, h + 4); g.clip(); g.fillStyle = '#e8e3d1'; g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.save(); g.translate(x + w / 2, y + h / 2 + 10); g.rotate(0.3); g.strokeStyle = '#b6b09f'; g.lineWidth = 2;
    for (let k = -6; k <= 6; k++) { g.beginPath(); g.moveTo(k * 21 + (k % 2) * 5, -120); g.lineTo(k * 21, 120); g.moveTo(-120, k * 25); g.lineTo(120, k * 25 + (k % 3) * 4); g.stroke(); }
    g.fillStyle = '#9db58a'; g.fillRect(-52, -58, 36, 21); g.fillRect(24, 5, 34, 40); g.strokeStyle = '#8fb0bd'; g.lineWidth = 12; g.beginPath(); g.moveTo(-120, 62); g.quadraticCurveTo(0, 40, 120, 74); g.stroke(); g.restore();
    disque(g, x + w * 0.44, y + h * 0.5, 4, '#b5412f');
    g.fillStyle = '#1b4640'; g.fillRect(x - 2, y - 2, w + 4, 22); txt(g, 'PLAN DU QUARTIER', x + w / 2, y + 10, 9, `bold ${SANS}`, '#efe8cf', w - 12);
    txt(g, 'vous êtes ici', x + w * 0.44, y + h * 0.5 + 12, 7, `bold ${SANS}`, '#7a2c20', 60); g.restore(); }
  { const [x, y, w, h] = ZONES.blanc; g.fillStyle = '#fff'; g.fillRect(x, y, w, h); }
  // plaque du poteau de bus : lignes inventées
  { const [x, y, w, h] = ZONES.bus; g.fillStyle = '#e6e4da'; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = '#34424e'; g.fillRect(x - 2, y - 2, w + 4, 23); txt(g, 'BUS', x + w / 2, y + 10, 14, `bold ${SANS}`, '#f2f0e6', w - 10);
    for (const [k, c, s] of [[0, '#b0602f', 'A'], [1, '#3d7868', 'C']] as const) { g.fillStyle = c; roundRect(g, x + 6 + k * 24, y + 27, 20, 15, 3); g.fill(); txt(g, s, x + 16 + k * 24, y + 35, 11, `bold ${SANS}`, '#fff', 16); }
    lignes(g, x + 6, y + 49, w - 12, 8, 'rgba(52,66,78,0.55)'); }
}

let tex: THREE.CanvasTexture | null = null;
/** La texture des images du mobilier (512 × 512, mipmaps et anisotropie de `canvasTex`), peinte une fois au chargement. */
export function affichesTex(): THREE.CanvasTexture { return tex ??= canvasTex(ATLAS, ATLAS, peindre); }

// ---------- Maillage des images ----------

/** Couleur de sommet RGBA (celle de la géométrie, sinon blanc) ; alpha : 1 + `lueur`. */
function rvba(g: THREE.BufferGeometry, lueur: number): THREE.BufferGeometry {
  const n = g.attributes.position.count, c = g.attributes.color, a = new Float32Array(n * 4).fill(1);
  for (let i = 0; i < n; i++) { if (c) a.set([c.getX(i), c.getY(i), c.getZ(i)], i * 4); a[i * 4 + 3] = 1 + lueur; }
  return g.setAttribute('color', new THREE.BufferAttribute(a, 4));
}
/** Pierre à couleurs de sommets, prête pour le maillage des images : `uv` au milieu du blanc de la texture, index d'un sommet par coin. */
function pierreImage(g: THREE.BufferGeometry, lueur: number): THREE.BufferGeometry {
  const n = g.attributes.position.count, [x, y, w, h] = ZONES.blanc, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) uv.set([(x + w / 2) / ATLAS, 1 - (y + h / 2) / ATLAS], i * 2);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(Array.from({ length: n }, (_, i) => i)); return rvba(g, lueur);
}
/** Rectangle w × h tourné vers +z, qui montre la zone `z` de la texture (1,5 px de marge contre les mipmaps voisins). */
export function image(w: number, h: number, z: Zone, pans = 1, lueur: number = LUEUR.image): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, pans), uv = g.attributes.uv, m = 1.5, u0 = (z[0] + m) / ATLAS, u1 = (z[0] + z[2] - m) / ATLAS, v0 = 1 - (z[1] + z[3] - m) / ATLAS, v1 = 1 - (z[1] + m) / ATLAS;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return rvba(g, lueur);
}
/** Les deux faces d'un panneau mince perpendiculaire à x (lu en arrivant le long de l'axe), écartées de `ep`. */
const recto = (w: number, h: number, z: Zone, x: number, y: number, pz: number, ep: number) =>
  [-1, 1].map(s => image(w, h, z, 1, LUEUR.enseigne).translate(0, 0, ep / 2).rotateY(s * Math.PI / 2).translate(x, y, pz));
/** Tambour d'affiches : la bande fait le tour ; trois rangs de sommets, le haut assombri sous la marquise (ombre cuite). */
export function tambour(cap: number): THREE.BufferGeometry {
  const { r, y0, y1, seg, ombre } = COLONNE, h = y1 - y0, g = new THREE.CylinderGeometry(r, r, h, seg, 2, true), p = g.attributes.position, uv = g.attributes.uv;
  const vb = 1 - ZONES.bande[3] / ATLAS, col = new Float32Array(p.count * 4).fill(1);
  for (let i = 0; i < p.count; i++) { col[i * 4 + 3] = 1 + LUEUR.image; const y = p.getY(i), rang = y > h / 4 ? 2 : y < -h / 4 ? 0 : 1, yy = [0, h - ombre.h, h][rang];
    p.setY(i, y0 + yy); uv.setY(i, vb + (1 - vb) * yy / h); if (rang === 2) col.fill(ombre.k, i * 4, i * 4 + 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4)); return g.rotateY(cap);
}

// ---------- Colonne ----------

/** Fonte de la colonne dans son repère : socle mouluré, astragales, marquise en débord, dôme, épi, quatre baguettes du cadre. */
export function fonteColonne(cap: number): MP[] {
  const { r, y0, y1, seg, fonte: c, dome, classe: m } = COLONNE, R = r + 0.03, h = y1 - y0;
  const p: MP[] = [
    [lathe([[COLONNE.pied, 0], [COLONNE.pied, 0.2], [0.69, 0.25], [0.69, 0.35], [R, y0 - 0.025], [R, y0 + 0.015], [r - 0.01, y0 + 0.015]], seg), c, m],
    [lathe([[r - 0.01, y1 - 0.015], [R, y1 - 0.015], [R, y1 + 0.03], [0.7, y1 + 0.07], [0.7, y1 + 0.13], [0.85, y1 + 0.18], [0.86, y1 + 0.225], [0.76, y1 + 0.26]], seg), c, m],
    [lathe([[0.76, y1 + 0.26], [0.71, y1 + 0.41], [0.6, y1 + 0.57], [0.44, y1 + 0.71], [0.26, y1 + 0.81], [0.13, y1 + 0.86]], seg), dome, m],
    [lathe([[0.13, y1 + 0.86], [0.1, y1 + 0.91], [0.145, y1 + 0.96], [0.1, y1 + 1.01], [0.055, y1 + 1.07], [0.075, y1 + 1.12], [0, y1 + 1.2]], 8), c, m],
  ];
  // baguettes entre les affiches : aux joints de la bande (pixels 1, 157, 263, 419 sur 512)
  for (const px of [1, 157, 263, 419]) p.push([box(0.03, h, 0.024, 0, y0 + h / 2, r + 0.004).rotateY(px / ATLAS * 2 * Math.PI + cap), c, m]);
  return p;
}

// ---------- Bouche de métro ----------

const quad = (a: P3, b: P3, c: P3, d: P3) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); return g; };
/** `nb - 1` barreaux à trois pans répartis le long de x, normales radiales, dans un seul tampon (bâtis un par un, les 280 barreaux
 *  des trois bouches et leur fusion coûtaient l'essentiel du temps de construction). */
function barreaux(long: number, nb: number, y0: number, y1: number, r = 0.011): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [];
  for (let k = 1; k < nb; k++) for (let j = 0; j < 3; j++) { const x = -long / 2 + k * long / nb, ax = Math.sin(j * 2.0944), az = Math.cos(j * 2.0944), bx = Math.sin((j + 1) * 2.0944), bz = Math.cos((j + 1) * 2.0944);
    for (const [sx, sz, y] of [[ax, az, y0], [bx, bz, y0], [bx, bz, y1], [ax, az, y0], [bx, bz, y1], [ax, az, y1]]) { p.push(x + sx * r, y, sz * r); n.push(sx, 0, sz); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}
/** Profondeur (m) du palier au bas des marches. */
export const profondeurBouche = () => BOUCHE.n * BOUCHE.contre;
/** L'ouverture dans le repère de la bouche (x : sens de la descente, z : travers) : [x0, x1, demi-largeur]. */
export function ouvertureBouche(L: number, Wd: number): [number, number, number] { return [-L + BOUCHE.entree, L - BOUCHE.t, Wd - BOUCHE.t]; }
/** Rectangles (repère de la simulation, sens direct) à percer dans le sol sous chaque trémie. */
export function ouverturesMetro(): [number, number][][] {
  return METRO.map(f => { const [x0, x1, w] = ouvertureBouche(Math.max(f.hw, f.hh), Math.min(f.hw, f.hh)), c = Math.cos(f.h), s = Math.sin(f.h);
    return ([[x0, -w], [x1, -w], [x1, w], [x0, w]] as const).map(([a, b]): [number, number] => [f.x + a * c - b * s, f.y + a * s + b * c]); });
}
/** Une bouche dans son repère (pied à y = 0, descente vers +x) : fonte pour `vcMetal`, pierre et images pour `t321-affiches`. */
export function boucheMetro(L: number, Wd: number): { pierre: THREE.BufferGeometry; fonte: MP[]; images: THREE.BufferGeometry[] } {
  const B = BOUCHE, { t, giron: gi, contre: C, n } = B, [x0, x1, w] = ouvertureBouche(L, Wd), P = profondeurBouche(), xp = x0 + n * gi;
  // margelle : un profil mouluré (bandeau, quart-de-rond, dessus adouci) tiré le long des trois côtés
  const profil = new THREE.Shape(([[0, 0], [t, 0], [t, 0.21], [t + 0.022, 0.235], [t + 0.022, 0.275], [t - 0.012, B.haut], [0.012, B.haut], [-0.022, 0.275], [-0.022, 0.235], [0, 0.21]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  const tire = (long: number) => new THREE.ExtrudeGeometry(profil, { depth: long, bevelEnabled: false });
  const parts: Part[] = [[tire(2 * L - t).rotateY(Math.PI / 2).translate(-L, 0, Wd), B.pierre], [tire(2 * L - t).rotateY(-Math.PI / 2).translate(L - t, 0, -Wd), B.pierre], [tire(2 * Wd).rotateY(Math.PI).translate(L, 0, Wd), B.pierre]];
  // trémie : la lumière tombe avec la profondeur (teinte cuite par sommet : rien n'y porte d'ombre)
  const fond = (c: number) => (_x: number, y: number) => fondu(c, 0x090909, Math.min(0.92, 0.2 + 0.72 * Math.pow(Math.max(0, -y) / P, 0.8)));
  const creux: THREE.BufferGeometry[] = [];
  for (let k = 0; k < n; k++) { const xa = x0 + k * gi, yt = -k * C, yb = yt - C;
    // contremarche tournée vers le bas de l'escalier (+x), seul côté d'où on la voit : à l'envers, le ciel passait entre les marches
    creux.push(teinter(quad([xa, yb, w], [xa, yb, -w], [xa, yt, -w], [xa, yt, w]), fond(0x7b7870)));
    creux.push(teinter(quad([xa, yb, -w], [xa, yb, w], [xa + 0.05, yb, w], [xa + 0.05, yb, -w]), fond(B.nez)));
    creux.push(teinter(quad([xa + 0.05, yb, -w], [xa + 0.05, yb, w], [xa + gi, yb, w], [xa + gi, yb, -w]), fond(B.marche))); }
  creux.push(teinter(quad([xp, -P, -w], [xp, -P, w], [x1, -P, w], [x1, -P, -w]), fond(0xb8b4a8)));
  creux.push(teinter(quad([x0, -P, -w], [x1, -P, -w], [x1, 0, -w], [x0, 0, -w]), fond(B.carreau)), teinter(quad([x0, -P, w], [x0, 0, w], [x1, 0, w], [x1, -P, w]), fond(B.carreau)));
  creux.push(teinter(quad([x1, -P, -w], [x1, -P, w], [x1, 0, w], [x1, 0, -w]), fond(B.carreau)), teinter(quad([x1 - 0.01, -P, -0.8], [x1 - 0.01, -P, 0.8], [x1 - 0.01, -P + 2.05, 0.8], [x1 - 0.01, -P + 2.05, -0.8]), 0x050505));
  // mains courantes le long des murs, parallèles au nez des marches, à partir de la troisième (plus haut elles dépasseraient du sol)
  for (const s of [-1, 1]) creux.push(teinter(box(Math.hypot(gi, C) * (n - 2), 0.035, 0.035).rotateZ(-Math.atan2(C, gi)).translate(x0 + (n + 2) * gi / 2, -(n + 2) * C / 2 + 0.5, s * (w - 0.07)), fond(0x3a3f3c)));
  const pierre = mergeGeometries([pierreImage(colored(parts), LUEUR.margelle), pierreImage(mergeGeometries(creux)!, 0)])!;
  // garde-corps de fonte : dix poteaux à pointe, lisse haute, deux lisses fines, barreaux
  const fer = B.fer, m = MAT.paint, fonte: MP[] = [], axe = t / 2, za = Wd - axe, xa = -L + 0.06, xb = L - axe, bas = B.haut + 0.15, hautBar = 1.0, lisse = 1.12;
  const rang = (long: number, pose: (g: THREE.BufferGeometry) => THREE.BufferGeometry, poteaux: number[]) => {
    fonte.push([pose(box(long, 0.045, 0.055, 0, lisse, 0)), fer, m], [pose(box(long, 0.028, 0.028, 0, hautBar, 0)), fer, m], [pose(box(long, 0.028, 0.028, 0, bas, 0)), fer, m]);
    for (const u of poteaux) fonte.push([pose(box(0.05, lisse - B.haut + 0.03, 0.05, u, (lisse + B.haut + 0.03) / 2, 0)), fer, m], [pose(new THREE.CylinderGeometry(0, 0.042, 0.085, 4, 1, true).rotateY(Math.PI / 4).translate(u, lisse + 0.0725, 0)), fer, m]);
    fonte.push([pose(barreaux(long, Math.floor(long / B.barreau), bas, hautBar)), fer, m]);
  };
  const lg = xb - xa, cx = (xa + xb) / 2;
  for (const s of [-1, 1]) rang(lg, g => g.translate(cx, 0, s * za), [0, 1, 2, 3, 4].map(k => -lg / 2 + k * lg / 4));
  rang(2 * za, g => g.rotateY(Math.PI / 2).translate(xb, 0, 0), []);
  // mât : fût de fonte, caissons de l'enseigne et du plan (plus épais que le fût, qui les traverse sans percer leurs faces), globe opalin
  const mx = -L + 0.2, mz = Wd + 0.15, vert = COLONNE.fonte, cl = COLONNE.classe;
  fonte.push([lathe([[0.095, 0], [0.09, 0.12], [0.055, 0.21], [0.05, 2.36], [0.066, 2.4], [0.05, 2.44], [0.045, 3.0], [0.07, 3.04]], 6).translate(mx, 0, mz), vert, cl],
    [box(0.12, 0.37, 0.97, mx, 2.7, mz), vert, cl], [box(0.12, 0.76, 0.56, mx, 1.5, mz), vert, cl],
    [new THREE.SphereGeometry(0.13, 8, 5).translate(mx, 3.15, mz), 0xe2dabc, MAT.ecran]);   // T321 : classe de l'écran, sur l'uniforme de nuit partagé : opalin de jour, allumé la nuit
  // couvercle invisible (alpha 0) : dessiné avant les calques posés au sol (flaques de lumière de la nuit, taches d'ombre des
  // passants), il écrit la profondeur et ces calques ne flottent plus au-dessus du trou. Les flaques sont tirées vers la caméra
  // (`polygonOffset` −2) : à d mètres elles passent devant ce qui est à moins de 2 d × (angle d'un pixel) au-dessus d'elles, soit
  // 20 cm à 50 m pour la caméra du jeu (60°) sur 594 pixels de haut. Le couvercle monte donc à `plafond`, sous le dessus de la margelle qui cache ses bords, et redescend en rampe
  // vers l'entrée, seul côté sans margelle, où un bord haut se décalerait sur le trottoir.
  const lid = image(x1 - x0, 2 * w, ZONES.bus, 2).rotateX(-Math.PI / 2), lp = lid.attributes.position;
  for (let i = 0; i < lp.count; i++) { const k = Math.sign(Math.round(lp.getX(i) * 10)); lp.setXYZ(i, k < 0 ? x0 : k > 0 ? x1 : x0 + B.rampe, k < 0 ? B.couvercle : B.plafond, lp.getZ(i)); }
  (lid.attributes.color.array as Float32Array).fill(0);
  const images = [...recto(0.9, 0.3, ZONES.metro, mx, 2.7, mz, 0.126), ...recto(0.5, 0.7, ZONES.plan, mx, 1.5, mz, 0.126), lid];
  return { pierre, fonte, images };
}

// ---------- Pose sur la place ----------

const poseMetro = (f: { x: number; y: number; h: number }) => T(f.x, groundAt(f.x, f.y), -f.y, f.h);
let mod: { pierre: THREE.BufferGeometry; fonte: THREE.BufferGeometry; images: THREE.BufferGeometry[] } | null = null;
/** Les bouches ont toutes les mêmes cotes (vérifié par `t321.test.ts`) : le modèle est bâti une fois, puis copié à chaque place. */
function modele() {
  if (!mod) { const f = METRO[0], b = boucheMetro(Math.max(f.hw, f.hh), Math.min(f.hw, f.hh)); mod = { pierre: b.pierre, fonte: mparts(b.fonte), images: b.images }; }
  return mod;
}
/** Cap des poteaux de bus (celui de `mobilierFixe`) et place de leur plaque. */
export const BUS_PLAQUE = { cap: 0.4, y: 1.55, z: 0.06, ep: 0.05, l: 0.28, h: 0.42 } as const;

/** Toute la fonte de T321, posée sur la place, pour le maillage des ornements (`vcMetal`). */
export function fonteMobilier(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [];
  MORRIS_COLS.forEach((f, i) => g.push(mparts(fonteColonne(COLONNE.caps[i % 2])).applyMatrix4(T(f.x, groundAt(f.x, f.y), -f.y))));
  for (const f of METRO) g.push(modele().fonte.clone().applyMatrix4(poseMetro(f)));
  return mergeGeometries(g)!;
}
/** Pièce du décor, à placer avant `reverberes`, qui fusionne `d.metal` avec les ornements. */
export function mobilierMetal(d: Decor): void { d.metal.push(fonteMobilier(), ...terrasse()); }

/** Géométrie du maillage des images : tambours, pierre, enseignes et plans des bouches, plaques de bus (deux faces).
 *  Dans chaque bouche la pierre précède le couvercle : dessinée après lui, sa profondeur l'effacerait. */
export function imagesMobilier(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [];
  MORRIS_COLS.forEach((f, i) => g.push(tambour(COLONNE.caps[i % 2]).applyMatrix4(T(f.x, groundAt(f.x, f.y), -f.y))));
  for (const f of METRO) for (const q of [modele().pierre, ...modele().images]) g.push(q.clone().applyMatrix4(poseMetro(f)));
  const P = BUS_PLAQUE;
  for (const f of BUS_POLE_LIST) for (const s of [0, Math.PI]) g.push(image(P.l, P.h, ZONES.bus).translate(0, 0, P.ep / 2 + 0.003).rotateY(s).translate(0, P.y, P.z).applyMatrix4(T(f.x, groundAt(f.x, f.y), -f.y, P.cap)));
  return mergeGeometries(g)!;
}
/** Matériau des images : Lambert à texture et couleurs de sommets, pied assombri comme le reste du mobilier ; la nuit il émet un peu
 *  de sa couleur (uniforme partagé `ECRAN`, que `basculerNuit` monte déjà : rien à brancher ; part par sommet, `LUEUR`). La nuit du
 *  festival, la lumière chaude d'en bas rougissait les murs de la trémie : la classe `bouche` y retire l'ambiance et la même paire
 *  d'uniformes (nulle le jour et à Noël) met à la place la lueur pâle des plafonniers, que la teinte cuite éteint vers le bas. Cette
 *  classe se choisit par sommet et non par hauteur (les dalles des trois places n'ont pas la même) : pierre au pied de la classe,
 *  images au-dessus, où elle vaut exactement 1. Déclaré transparent pour le seul
 *  couvercle des trémies (tout le reste a un alpha de 1 et écrit la profondeur) : son maillage passe en tête des transparents
 *  (`renderOrder` −1, `mobilierFixe`) et demande à suivre la règle du décor tramé (`userData.devant`, T296). */
/** B668 : la neige de Noël se perd en descendant dans la trémie : entière sur les premières marches, disparue à 60 % de la profondeur.
 *  Entouré du bloc de neige commun (`neige.ts`), qui ignore la teinte cuite des marches et les laissait blanches jusqu'en bas. */
export const NEIGE_TREMIE = `
#ifdef NEIGE
	vec3 trSec = diffuseColor.rgb; float trY = ( vec4( - vViewPosition, 0.0 ) * viewMatrix ).y + cameraPosition.y;
#endif
#include <normal_fragment_maps>
#ifdef NEIGE
	diffuseColor.rgb = mix( trSec, diffuseColor.rgb, smoothstep( ${(-0.6 * BOUCHE.n * BOUCHE.contre).toFixed(2)}, -0.15, trY ) );
#endif`;
export function materiauImages(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ map: affichesTex(), vertexColors: true, transparent: true });
  m.userData.devant = true; m.userData.devantSauf = DEVANT_SAUF;
  m.onBeforeCompile = s => { s.uniforms.uEcran = ECRAN; pierreAuSoleil(s, false, 'bouche');
    s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n\tvPnY = vColor.a < 1.05 ? 0.0 : 9.0;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uEcran;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * max( uEcran - ${ECRAN_JOUR.toFixed(2)}, 0.0 ) * max( vColor.a - 1.0, 0.0 );
	{ float boF = clamp( 1.0 - vPnY * pierreNuitB.a, 0.0, 1.0 ); totalEmissiveRadiance -= diffuseColor.rgb * pierreNuitB.rgb * ( boF * boF * ${PLAFONNIER.toFixed(2)} ); }
	diffuseColor.a = min( diffuseColor.a, 1.0 );`)
      .replace('#include <normal_fragment_maps>', NEIGE_TREMIE); };
  m.customProgramCacheKey = () => 't321-images';
  return aoSol(m);
}
