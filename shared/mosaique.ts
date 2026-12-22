// Mosaïque de pixels, premier indice du passage secret (T64e). Un grand mur de petits carreaux carrés, debout sur deux pieds
// posés sur des socles de pierre, dans l'ancien fossé au pied du pavillon de Lyon, à quelques mètres des toilettes de chantier
// (shared/passage.ts), tourné comme leurs portes. Sa silhouette est une créature de pixels qui nous est propre (cornes aux deux
// coins du haut, corps carré, deux pieds en escalier) ; l'image est un coucher de soleil sur le désert : soleil jaune et rayons
// noirs et orange, ciel du rouge au violet, collines violettes, un temple à étages au centre, une effigie de bois crème bras levés
// debout dessus, une grande roue à gauche, un dromadaire et un dôme géodésique à droite, deux yeux carrés ouverts sur le ciel.
// Ici : la disposition et l'image (pures, les mêmes sur tous les téléphones), la portée du bouton et la séquence lumineuse.

/** Côté d'un carreau (m) et nombre de carreaux par « gros pixel » de la silhouette. */
export const CARREAU = 0.14, PAS = 3;
/** Silhouette de la créature, en gros pixels (X : plein, o : œil ouvert sur le ciel, . : vide). Symétrique. */
const SILHOUETTE = [
  'X...........X',
  'XX.........XX',
  '.XXXXXXXXXXX.',
  'XXXooXXXooXXX',
  'XXXooXXXooXXX',
  'XXXXXXXXXXXXX',
  'XXXXXXXXXXXXX',
  'XXXXXXXXXXXXX',
  '.XXXXXXXXXXX.',
  '.XXX.....XXX.',
  'XXX.......XXX',
];
export const COLS = SILHOUETTE[0].length * PAS, LIGNES = SILHOUETTE.length * PAS;   // 39 × 33 carreaux
/** Hauteur du bas des carreaux au-dessus du sol (les deux pieds), épaisseur du mur. */
export const PIED_H = 0.9, EPAIS = 0.12;
export const LARGEUR = COLS * CARREAU, HAUTEUR = PIED_H + LIGNES * CARREAU;   // 5,46 m × 5,52 m

/** Gros pixel plein (true), œil (null) ou vide (false). */
export function gros(gc: number, gr: number): boolean | null {
  const ch = SILHOUETTE[gr]?.[gc]; return ch === 'X' ? true : ch === 'o' ? null : false;
}
/** Le carreau (c, r) existe (r = 0 en haut). */
export const plein = (c: number, r: number) => gros(Math.floor(c / PAS), Math.floor(r / PAS)) === true;

// Palette : noir, rouge, orange, jaune, violet (deux tons), et le crème de l'effigie
export const TEINTES = { noir: 0x17141a, rouge: 0xc4262c, orange: 0xee7a1c, jaune: 0xf4c41a, violet: 0x6a2c8c, nuit: 0x3a1c5a, creme: 0xeadcbc } as const;
export type Teinte = keyof typeof TEINTES;

const HORIZON = 20;                    // dernière ligne de ciel
const ROUE = { c: 4.5, r: 13.5, R: 3.9 };   // grande roue : centre et rayon (carreaux)
const SOL = { c: 19, r: 17.5 };        // centre du soleil, à demi couché derrière le temple
const hash = (c: number, r: number) => { const s = Math.sin(c * 127.1 + r * 311.7) * 43758.5453; return s - Math.floor(s); };
// Dromadaire, tourné vers la gauche (8 × 6 carreaux, bas sur l'horizon), colonnes 24 à 31
const DROMADAIRE = ['XX......', '.X..XX..', '.XXXXXXX', '..XXXXX.', '..X.X.X.', '..X.X.X.'];
// Effigie bras levés : [colonne, ligne] des carreaux crème, debout sur la flèche du temple
const EFFIGIE = new Set(['19,7', '19,8', '19,9', '19,10', '19,11', '18,12', '20,12', '18,13', '20,13',
  '18,9', '17,8', '16,7', '15,6', '20,9', '21,8', '22,7', '23,6']);

/** Teinte du carreau (c, r) de l'image (à n'appeler que pour un carreau plein). */
export function teinte(c: number, r: number): Teinte {
  if (EFFIGIE.has(`${c},${r}`)) return 'creme';
  // temple à étages, noir, au centre (devant le soleil)
  const tc = Math.abs(c - SOL.c);
  if ((r >= 19 && r <= HORIZON && tc <= 3) || (r >= 17 && r <= 18 && tc <= 2) || (r === 16 && tc <= 1) || (r >= 14 && r <= 15 && tc === 0)) return 'noir';
  // grande roue à gauche : jante, rayons, moyeu et pied en A
  { const dx = c - ROUE.c, dy = r - ROUE.r, d = Math.hypot(dx, dy);
    if (Math.abs(d - ROUE.R) < 0.5) return 'noir';
    if (d < ROUE.R - 0.4 && (Math.abs(dx) <= 0.5 || Math.abs(dy) <= 0.5)) return 'noir';
    if (r > ROUE.r + ROUE.R - 0.5 && r <= HORIZON && Math.abs(Math.abs(dx) - 1.5) < 0.6) return 'noir'; }
  // dromadaire
  if (c >= 24 && c < 32 && r >= 15 && r <= HORIZON && DROMADAIRE[r - 15][c - 24] === 'X') return 'noir';
  // dôme géodésique à droite : demi-sphère en treillis
  { const dx = c - 35.5, dy = r - (HORIZON + 0.5), d = Math.hypot(dx, dy);
    if (dy < 0 && d < 3.0 && (d > 2.4 || (c + r) % 3 === 0 || (c - r + 99) % 3 === 0)) return 'noir'; }
  if (r > HORIZON) {   // désert : bande violette au loin, puis sol noir semé de reflets orange
    if (r <= HORIZON + 2) return hash(c, r) < 0.25 ? 'violet' : 'nuit';
    const h = hash(c, r);
    if (Math.abs(c - SOL.c) <= 1 + (r - HORIZON) * 0.25 && h < 0.6) return h < 0.3 ? 'jaune' : 'orange';   // reflet du soleil sur le sable
    return h < 0.07 ? 'orange' : h < 0.1 ? 'rouge' : h < 0.45 ? 'nuit' : 'noir';
  }
  // soleil
  const dx = c - SOL.c, dy = r - SOL.r, d = Math.hypot(dx, dy);
  if (d < 4.8) return 'jaune';
  if (d < 5.7) return 'orange';
  // collines violettes au ras de l'horizon
  if (r >= HORIZON - 2 + Math.round(1.2 * Math.sin(c * 0.45) + 0.6 * Math.sin(c * 1.3))) return 'violet';
  // rayons en éventail, alternés noir et orange, dans le haut du ciel seulement (ni sur la roue ni sur le dromadaire)
  const a = Math.atan2(-dy, dx), k = Math.floor(a / (Math.PI / 16));
  if (k >= 3 && k <= 12 && k % 2 === 1 && d < 13 + 2 * hash(k, 0) && Math.hypot(c - ROUE.c, r - ROUE.r) > ROUE.R + 1.2 && Math.abs(c - SOL.c) > 2) return (k >> 1) % 2 === 0 ? 'noir' : 'orange';
  // ciel : violet en haut, rouge au milieu, orange près de l'horizon, carreaux tramés à la frontière
  const v = r / HORIZON + (hash(c, r) - 0.5) * 0.14;
  return v < 0.28 ? 'violet' : v < 0.62 ? 'rouge' : v < 0.88 ? 'orange' : 'jaune';
}

// --- Emplacement : bord sud-ouest du fossé (le même que les cabines), entre deux candélabres, tourné comme les portes ---
const A = { x: 84.2, y: -101.4 }, B = { x: 52.7, y: -84.8 };
const L = Math.hypot(B.x - A.x, B.y - A.y), D = { x: (B.x - A.x) / L, y: (B.y - A.y) / L }, N = { x: D.y, y: -D.x };
/** Centre du mur au sol et cap de sa face avant (0 = est, sens trigonométrique). */
export const MOSAIQUE = { x: +(A.x + D.x * 19.6 + N.x * 2.4).toFixed(2), y: +(A.y + D.y * 19.6 + N.y * 2.4).toFixed(2), h: +Math.atan2(-N.y, -N.x).toFixed(3) };
const F = { x: Math.cos(MOSAIQUE.h), y: Math.sin(MOSAIQUE.h) };   // devant
/** Droite de qui regarde la mosaïque (les colonnes croissent vers elle). */
export const DROITE = { x: -F.y, y: F.x };
/** Position au sol (x, y) du milieu de la colonne c (fractionnaire) dans le plan du mur. */
export function colonneXY(c: number): { x: number; y: number } {
  const u = (c + 0.5 - COLS / 2) * CARREAU; return { x: MOSAIQUE.x + DROITE.x * u, y: MOSAIQUE.y + DROITE.y * u };
}
/** Pieds : colonnes (en carreaux) du milieu de chaque pied, sous les deux pieds en escalier de la créature. */
export const PIEDS = [4.5, COLS - 5.5];
/** Solides : une rangée de cercles le long du mur (il est tourné, une boîte alignée sur les axes ne le suivrait pas). */
export const MUR_R = 0.32;
export const MUR_CERCLES = Array.from({ length: 10 }, (_, i) => colonneXY(1 + i * ((COLS - 3) / 9))).map(p => ({ x: +p.x.toFixed(2), y: +p.y.toFixed(2) }));

/** Portée du bouton : devant la mosaïque, à moins de 4,5 m de sa face et dans sa largeur. */
export function presMosaique(x: number, y: number): boolean {
  const dx = x - MOSAIQUE.x, dy = y - MOSAIQUE.y, f = dx * F.x + dy * F.y, u = dx * DROITE.x + dy * DROITE.y;
  return f > 0.35 && f < 4.5 && Math.abs(u) < LARGEUR / 2 + 0.4;
}

// --- Séquence lumineuse : cinq chevrons de carreaux s'allument l'un après l'autre et pointent vers les cabines ---
/** Sens des chevrons, en colonnes : +1 si les cabines sont à droite de qui regarde (vérifié par les tests). */
export const SENS = 1;
const CHEVRONS = [7, 13, 19, 25, 31];
/** Carreaux de chaque chevron (bande du désert, lignes 22 à 26), du plus loin des cabines au plus proche. */
export const ALLUMES: [number, number][][] = CHEVRONS.map(c0 => [-2, -1, 0, 1, 2].flatMap(dr => {
  const c = c0 + SENS * (2 - Math.abs(dr)); return [[c, 24 + dr], [c - SENS, 24 + dr]] as [number, number][];
}).filter(([c, r]) => plein(c, r)));
/** Durée d'un pas de la séquence (s), nombre de tours, durée totale. */
export const PAS_LUMIERE = 0.26, TOURS = 3, DUREE_LUMIERE = PAS_LUMIERE * (CHEVRONS.length + 1) * TOURS;
/** Intensité (0..1) du chevron i au temps t (s) depuis l'appui : une traînée qui court vers les cabines. */
export function eclat(i: number, t: number): number {
  if (t < 0 || t >= DUREE_LUMIERE) return 0;
  const p = (t / PAS_LUMIERE) % (CHEVRONS.length + 1), d = p - i;   // la tête passe sur le chevron i à p = i
  return d < 0 ? 0 : d < 1 ? 1 : Math.max(0, 1 - (d - 1) * 0.9);
}
