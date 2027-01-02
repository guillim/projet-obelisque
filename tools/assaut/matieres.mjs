// Décor de l'Assaut (T1433) : les matières. Teinte sRGB, couche du tableau de textures, taille d'une tuile (m), brillance, force du relief.
// Genre : 0 mat, 1 sol (pavés et gravier mêlés par le masque), 2 lampe (éclaire elle-même), 3 métal (reflet à sa teinte), 4 verre.
export const COUCHES = ['taille', 'brute', 'pave', 'gravier', 'bois', 'ardoise', 'toile', 'ornement', 'decalque', 'grain'];
/** Grain de près : couche et pas (fois la tuile). Le bois et la toile se reprennent eux-mêmes ; les feuilles d'ornement prennent le grain de pierre. */
const GRAIN = { bois: ['bois', 3.7], toile: ['toile', 4.3], ornement: ['grain', 6], decalque: ['grain', 6] };
const m = (c, couche, tuile, brille = 0.08, relief = 1, genre = 0) => { const [n, f] = GRAIN[couche] ?? ['grain', tuile / 0.42]; return { c, couche: COUCHES.indexOf(couche), tuile, brille, relief, genre, grain: [COUCHES.indexOf(n), +Math.max(1.5, Math.min(31, f)).toFixed(3)] }; };
export const MATIERES = {
  // architecture
  taille: m([188, 180, 163], 'taille', 1.925), fond: m([176, 168, 153], 'taille', 1.925), pale: m([200, 193, 178], 'brute', 1.6, 0.1, 0.5), pierre: m([182, 174, 157], 'brute', 1.6, 0.08),
  voute: m([186, 180, 168], 'taille', 1.5, 0.05, 0.5), ornement: m([194, 187, 171], 'ornement', 1, 0.1, 1.2), socle: m([156, 149, 135], 'brute', 1.6, 0.08, 1.2),
  ardoise: m([80, 86, 95], 'ardoise', 1.7, 0.45), plomb: m([118, 122, 126], 'brute', 2.2, 0.5, 0.5, 3), or: m([214, 168, 84], 'brute', 2.2, 0.9, 0.35, 3), dorure: m([216, 172, 92], 'ornement', 1, 0.9, 1.3, 3),
  vitre: m([48, 57, 66], 'ornement', 1, 0.95, 0.6, 4), porte: m([72, 60, 50], 'ornement', 1, 0.3, 1.2), brique: m([136, 96, 80], 'taille', 0.9, 0.05),
  // sols
  sol: m([166, 159, 146], 'pave', 3.2, 0.14, 1, 1), dalle: m([164, 158, 146], 'pave', 3.2, 0.2, 0.9), plancher: m([136, 120, 102], 'bois', 1.6, 0.12),
  // chantier
  bloc: m([204, 198, 184], 'brute', 1.6, 0.1, 1), bois: m([140, 122, 102], 'bois', 1.6, 0.12), boisclair: m([170, 152, 128], 'bois', 1.6, 0.12), vieux: m([114, 103, 90], 'bois', 1.6, 0.1, 1.2), sombre: m([86, 77, 68], 'bois', 1.6, 0.1),
  caisse: m([138, 118, 92], 'bois', 1.3, 0.12), latte: m([156, 136, 108], 'bois', 1.3, 0.14), caissev: m([92, 97, 76], 'bois', 1.3, 0.12), lattev: m([106, 110, 88], 'bois', 1.3, 0.14),
  bache: m([90, 103, 108], 'toile', 1.8, 0.3, 1.2), bachev: m([94, 97, 76], 'toile', 1.8, 0.22, 1.2), drap: m([188, 183, 170], 'toile', 1.8, 0.06, 1), sac: m([150, 137, 112], 'toile', 0.9, 0.05, 1), filet: m([94, 102, 80], 'toile', 1.1, 0.06, 1),
  corde: m([146, 130, 104], 'toile', 0.3, 0.05), fer: m([74, 75, 78], 'brute', 1.2, 0.55, 0.6, 3), tube: m([150, 150, 148], 'brute', 1.2, 0.6, 0.35, 3), rouille: m([116, 78, 58], 'brute', 1.0, 0.2, 0.9), tole: m([118, 121, 122], 'toile', 2.6, 0.35, 0.6, 3),
  bronze: m([116, 98, 74], 'brute', 1.3, 0.74, 0.35, 3), marbre: m([214, 209, 198], 'brute', 2.2, 0.3, 0.3), lampe: m([255, 178, 84], 'brute', 1, 0, 0, 2), noir: m([46, 45, 46], 'brute', 1, 0.3, 0.5), jaune: m([184, 146, 62], 'brute', 1, 0.3, 0.4), bleu: m([62, 82, 104], 'brute', 1, 0.3, 0.4), rouge: m([140, 56, 44], 'brute', 1, 0.3, 0.4),
  impact: m([182, 175, 160], 'decalque', 1, 0.05, 1.6),
  // peinture au pochoir : posée en transparence, la case donne sa forme
  encre: m([36, 33, 31], 'decalque', 1, 0.05, 0), peintureR: m([156, 48, 38], 'decalque', 1, 0.05, 0), peintureB: m([216, 211, 198], 'decalque', 1, 0.05, 0), craie: m([224, 221, 212], 'decalque', 1, 0.05, 0), suie: m([40, 37, 34], 'decalque', 1, 0.05, 0),
};
export const NOMS = Object.keys(MATIERES);
const k = (x, y, l, h) => [x / 512, y / 512, (x + l) / 512, (y + h) / 512];
/** Cases de la couche « ornement » (pixels d'une feuille de 512, origine en bas à gauche). */
export const ORNE = { fenetre: k(3, 3, 122, 250), trophee: k(131, 3, 122, 250), lucarne: k(259, 3, 250, 250), balustres: k(0, 259, 256, 90), denticules: k(0, 355, 256, 58), rinceaux: k(0, 419, 256, 90), porte: k(259, 259, 122, 250), horloge: k(387, 259, 122, 122), armes: k(387, 387, 122, 122) };
/** Cases de la couche « decalque ». */
export const DECA = { A: k(2, 258, 124, 124), B: k(130, 258, 124, 124), fleche: k(258, 322, 124, 60), fragile: k(2, 194, 188, 60), haut: k(194, 194, 60, 60), lot: k(258, 258, 124, 60), atelier: k(258, 194, 188, 60), pierres: k(2, 130, 252, 60), depot: k(258, 130, 124, 60), interdit: k(2, 66, 252, 60), coulure: k(386, 258, 60, 124), tache: k(258, 2, 124, 124), chiffres: k(2, 2, 252, 60), verre: k(450, 194, 60, 60), fissure: k(386, 2, 124, 124), impacts: k(258, 410, 124, 100), brulure: k(386, 410, 124, 100), pas: k(450, 258, 60, 124), trait: k(2, 386, 508, 20), rayures: k(2, 420, 252, 60) };
