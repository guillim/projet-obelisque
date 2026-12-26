// T361 : défauts vrais et connus des lieux. `max` : la valeur mesurée le 25 déc ; la règle échoue si elle la dépasse, et l'essai
// échoue aussi sur une ligne devenue inutile (défaut corrigé : la retirer).
export const EXCEPTIONS = [
  { zone: 'tuileries', regle: 'marche-poches', max: 1166.9, raison: 'enclos fermés par des solides, hors des pelouses déclarées (le plus grand en (220, -61), 830 m²) ; non vérifiés un à un' },
  // toutes ces poses sont contre l'église (y > 472) ; 19,2 pour mille avec la caméra d'avant T160 (6 m, 2,9 m), mêmes endroits
  { zone: 'royale', regle: 'camera-masse', max: 24.2, raison: 'dos à l\'église, la caméra est dedans ; elle s\'ouvre jusqu\'au plan du joueur, mais au-delà ses murs vus de dos ne se dessinent pas : dessous de corniche et bandeaux flottent en haut à gauche (B778)' },
  // T454 : hors du jeu ; à retirer au raccord, quand l'aire du boulevard ira jusqu'à cette porte
  { zone: 'augustin', regle: 'catalogue', max: 1, raison: 'sa porte est 67 m à l\'ouest du carrefour de la rue Tronchet, où l\'aire de `haussmann` ne va pas encore' },
  // T498 : hors du jeu ; à retirer au raccord (T499), quand `louvre` dessinera le pavillon côté Napoléon
  { zone: 'carree', regle: 'raccord', max: 100, raison: 'un seul tronçon comparé : le flanc du pavillon de l\'Horloge du Louvre lointain (T495) n\'a pas de pendant dans ce paquet, qui ne le bâtit que côté cour' },
];
