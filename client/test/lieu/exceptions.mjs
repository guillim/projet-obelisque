// T361 : défauts vrais et connus des lieux. `max` : la valeur mesurée le 25 déc ; la règle échoue si elle la dépasse, et l'essai
// échoue aussi sur une ligne devenue inutile (défaut corrigé : la retirer).
export const EXCEPTIONS = [
  { zone: 'tuileries', regle: 'marche-poches', max: 1166.9, raison: 'enclos fermés par des solides, hors des pelouses déclarées (le plus grand en (220, -61), 830 m²) ; non vérifiés un à un' },
  { zone: 'tuileries', regle: 'camera-derriere', max: 1, raison: 'B712 : une pose au portail (107,6 ; 3,1), la caméra contre le pilier' },
  { zone: 'havre', regle: 'catalogue', max: 1, raison: 'T387 : hors du jeu ; sa porte (-43, 1063) est à 36 m de l\'aire du boulevard, à prolonger au raccord' },
];
