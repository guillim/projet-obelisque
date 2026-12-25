// T325 (B603) — scooters et motos garés sur leur béquille, le long des trottoirs de la place.
// Liste figée et indexée : le rang d'un deux-roues dans DEUX_ROUES est son identité (il pourra servir plus tard à le rendre
// utilisable ; ce n'est pas fait ici). Chacun est un objet renversable de `makeProps` (`shared/world.ts`, famille PK.DEUX_ROUES,
// ajoutée en dernier : aucun index existant ne change) : solide pour les piétons et pour une voiture lente, couché par une
// voiture au-delà de KNOCK_SPEED, avec les règles de dégâts et de relais du mobilier renversable. Aucun import : données pures.
// Places relevées à la main sur les bords libres (script de recherche de la tâche), puis vérifiées par deux-roues.test.ts :
// hors chaussée, à plus de 2,6 m des files, hors des zones de promenade des piétons, loin des passages piétons, des bateaux,
// des points d'apparition, des pièces, du mobilier et de tout obstacle fixe.

/** Modèles : 0 scooter de ville, 1 scooter à bulle et coffre, 2 moto routière. Originaux, sans marque ni plaque lisible. */
export const DR_SCOOTER = 0, DR_COFFRE = 1, DR_MOTO = 2;
export interface DeuxRoues { x: number; y: number; /** cap (rad), avant vers +x du modèle */ h: number; modele: 0 | 1 | 2; /** teinte de la carrosserie (sRVB) */ teinte: number }
/** Demi-longueur du segment solide le long du cap et rayon dont il est épaissi (m) : 1,86 m de long, 0,56 m de large. */
export const DR_LONG = 0.65, DR_R = 0.28;
/** Volumes d'ombre cuite au sol, dans le repère du deux-roues [arrière, avant, demi-largeur, hauteur] (m) : le corps, puis le guidon. */
export const DR_OMBRE: readonly (readonly [number, number, number, number])[] = [[-0.9, 0.85, 0.15, 0.75], [0.2, 0.5, 0.3, 1.1]];
/** Ralentissement de la voiture qui en couche un (comme une barrière lourde). */
export const DR_FREIN = 0.9;

const E = 0, O = Math.PI, NO = -Math.PI / 4;
export const DEUX_ROUES: readonly DeuxRoues[] = ([
  // bord ouest de la demi-place piétonne, entre deux potelets (chaussée à l'ouest : l'arrière vers la bordure)
  [-23.1, 5.8, E + 0.06, 0, 0x2f6f73], [-23.1, 14.8, E - 0.05, 2, 0x9c1f1a],
  // même bord, au sud-ouest : une rangée de quatre
  [-22.3, -63.2, E + 0.04, 1, 0x3a3d41], [-22.3, -62.35, E - 0.07, 0, 0xd8cfb4], [-22.3, -61.5, E + 0.02, 0, 0x6e1f25], [-22.3, -60.65, E + 0.09, 2, 0x1c1d1f],
  // bord nord-ouest de la demi-place, en épi le long de la bordure oblique
  [-7.6, 91.8, NO + 0.05, 0, 0x6f8372], [-7.0, 92.4, NO - 0.04, 1, 0x2a2d31], [-6.4, 93.0, NO + 0.08, 2, 0x1d3f7a], [-5.8, 93.6, NO, 0, 0xdedcd4], [-5.2, 94.2, NO - 0.06, 0, 0xa3221c],
  // trottoir sud-ouest, le long de l'accès au pont (chaussée à l'est)
  [-20.45, -158.4, O + 0.05, 0, 0x1f2f4a], [-20.45, -157.55, O - 0.03, 2, 0x1c1d1f], [-20.45, -156.7, O + 0.07, 1, 0xdedcd4], [-20.45, -155.85, O - 0.06, 0, 0x8a8f94], [-20.45, -155.0, O + 0.02, 0, 0x55593f],
  [-20.45, -152.2, O - 0.1, 2, 0xc65a1c],
  // trottoir sud-est, en face (chaussée à l'ouest)
  [20.45, -157.2, E - 0.04, 1, 0x7a2f3a], [20.45, -156.35, E + 0.06, 0, 0xa3221c], [20.45, -155.5, E - 0.02, 2, 0x1f4d36], [20.45, -154.65, E + 0.05, 0, 0x3a3d41],
  [20.45, -162.6, E + 0.08, 0, 0xd8cfb4], [20.45, -161.75, E - 0.05, 2, 0x3a3d41],
] as const).map(([x, y, h, modele, teinte]) => ({ x, y, h, modele, teinte }));
