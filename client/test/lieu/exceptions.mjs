// T361 : défauts vrais et connus des lieux. `max` : la valeur mesurée le 25 déc ; la règle échoue si elle la dépasse, et l'essai
// échoue aussi sur une ligne devenue inutile (défaut corrigé : la retirer).
export const EXCEPTIONS = [
  { zone: 'tuileries', regle: 'marche-poches', max: 1166.9, raison: 'enclos fermés par des solides, hors des pelouses déclarées (le plus grand en (220, -61), 830 m²) ; non vérifiés un à un' },
  // T160, caméra à 4,7 m et 2,35 m (39,2 et 19,2 pour mille à 6 m et 2,9 m) : regardé dans le jeu aux poses signalées, rien ne coupe l'image
  { zone: 'royale', regle: 'camera-coupe', max: 46.3, raison: 'les faces proches sont les devantures dans le dos de la caméra' },
  { zone: 'royale', regle: 'camera-masse', max: 24.2, raison: 'dos à la grille de l\'église : la caméra est dans le soubassement, qui s\'ouvre (T290)' },
];
