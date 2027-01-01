// Décor de l'Assaut (T1433) : les matières. Teinte sRGB, couche du tableau de textures, taille d'une tuile (m), brillance, force du relief.
// Genre : 0 mat, 1 sol (pavés et gravier mêlés par le masque), 2 lampe (éclaire elle-même), 3 métal (reflet à sa teinte), 4 verre.
export const COUCHES = ['taille', 'brute', 'pave', 'gravier', 'bois', 'ardoise', 'toile', 'ornement', 'decalque'];
const m = (c, couche, tuile, brille = 0.08, relief = 1, genre = 0) => ({ c, couche: COUCHES.indexOf(couche), tuile, brille, relief, genre });
export const MATIERES = {
  // architecture
  taille: m([226, 206, 168], 'taille', 1.925), fond: m([214, 194, 160], 'taille', 1.925), pale: m([232, 215, 182], 'brute', 1.6, 0.1, 0.5), pierre: m([222, 203, 168], 'brute', 1.6, 0.08),
  voute: m([228, 214, 188], 'taille', 1.5, 0.05, 0.5), ornement: m([230, 212, 178], 'ornement', 1, 0.1, 1.2), socle: m([204, 186, 152], 'brute', 1.6, 0.08, 1.2),
  ardoise: m([92, 102, 122], 'ardoise', 1.7, 0.45), plomb: m([126, 134, 146], 'brute', 2.2, 0.5, 0.5, 3), or: m([255, 196, 84], 'brute', 2.2, 0.9, 0.35, 3), dorure: m([255, 200, 92], 'ornement', 1, 0.9, 1.3, 3),
  vitre: m([74, 90, 110], 'ornement', 1, 0.95, 0.6, 4), porte: m([92, 62, 40], 'ornement', 1, 0.3, 1.2), brique: m([170, 104, 74], 'taille', 0.9, 0.05),
  // sols
  sol: m([214, 196, 164], 'pave', 3.2, 0.14, 1, 1), dalle: m([216, 200, 170], 'pave', 3.2, 0.2, 0.9), plancher: m([176, 136, 92], 'bois', 1.6, 0.12),
  // chantier
  bloc: m([236, 222, 192], 'brute', 1.6, 0.1, 1), bois: m([202, 156, 100], 'bois', 1.6, 0.12), boisclair: m([222, 180, 122], 'bois', 1.6, 0.12), vieux: m([150, 122, 92], 'bois', 1.6, 0.1, 1.2), sombre: m([72, 54, 40], 'bois', 1.6, 0.1),
  caisse: m([196, 146, 88], 'bois', 1.3, 0.12), latte: m([216, 170, 110], 'bois', 1.3, 0.14), caissev: m([126, 134, 96], 'bois', 1.3, 0.12), lattev: m([146, 152, 110], 'bois', 1.3, 0.14),
  bache: m([88, 136, 158], 'toile', 1.8, 0.3, 1.2), bachev: m([138, 148, 104], 'toile', 1.8, 0.22, 1.2), drap: m([232, 224, 206], 'toile', 1.8, 0.06, 1), sac: m([190, 164, 116], 'toile', 0.9, 0.05, 1), filet: m([122, 176, 144], 'toile', 1.1, 0.06, 1),
  corde: m([188, 160, 112], 'toile', 0.3, 0.05), fer: m([92, 92, 98], 'brute', 1.2, 0.55, 0.6, 3), tube: m([178, 176, 172], 'brute', 1.2, 0.6, 0.35, 3), rouille: m([146, 84, 52], 'brute', 1.0, 0.2, 0.9), tole: m([128, 130, 130], 'toile', 2.6, 0.35, 0.6, 3),
  bronze: m([176, 158, 102], 'brute', 1.3, 0.62, 0.45, 3), marbre: m([244, 238, 226], 'brute', 2.2, 0.3, 0.3), lampe: m([255, 206, 130], 'brute', 1, 0, 0, 2), noir: m([44, 42, 44], 'brute', 1, 0.3, 0.5), jaune: m([226, 168, 48], 'brute', 1, 0.3, 0.4), bleu: m([62, 92, 128], 'brute', 1, 0.3, 0.4), rouge: m([168, 62, 44], 'brute', 1, 0.3, 0.4),
  // peinture au pochoir : posée en transparence, la case donne sa forme
  encre: m([40, 34, 30], 'decalque', 1, 0.05, 0), peintureR: m([186, 52, 36], 'decalque', 1, 0.05, 0), peintureB: m([244, 238, 222], 'decalque', 1, 0.05, 0), craie: m([250, 246, 236], 'decalque', 1, 0.05, 0), suie: m([58, 48, 40], 'decalque', 1, 0.05, 0),
};
export const NOMS = Object.keys(MATIERES);
const k = (x, y, l, h) => [x / 512, y / 512, (x + l) / 512, (y + h) / 512];
/** Cases de la couche « ornement » (pixels d'une feuille de 512, origine en bas à gauche). */
export const ORNE = { fenetre: k(3, 3, 122, 250), trophee: k(131, 3, 122, 250), lucarne: k(259, 3, 250, 250), balustres: k(0, 259, 256, 90), denticules: k(0, 355, 256, 58), rinceaux: k(0, 419, 256, 90), porte: k(259, 259, 122, 250), horloge: k(387, 259, 122, 122), armes: k(387, 387, 122, 122) };
/** Cases de la couche « decalque ». */
export const DECA = { A: k(2, 258, 124, 124), B: k(130, 258, 124, 124), fleche: k(258, 322, 124, 60), fragile: k(2, 194, 188, 60), haut: k(194, 194, 60, 60), lot: k(258, 258, 124, 60), atelier: k(258, 194, 188, 60), pierres: k(2, 130, 252, 60), depot: k(258, 130, 124, 60), interdit: k(2, 66, 252, 60), coulure: k(386, 258, 60, 124), tache: k(258, 2, 124, 124), chiffres: k(2, 2, 252, 60), verre: k(450, 194, 60, 60), fissure: k(386, 2, 124, 124), pas: k(450, 258, 60, 124), trait: k(2, 386, 508, 20), rayures: k(2, 420, 252, 60) };
