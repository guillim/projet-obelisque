// T361 : défauts vrais et connus des lieux. `max` : la valeur mesurée le 25 déc ; la règle échoue si elle la dépasse, et l'essai
// échoue aussi sur une ligne devenue inutile (défaut corrigé : la retirer).
export const EXCEPTIONS = [
  { zone: 'royale', regle: 'marche-mur-invisible', max: 481, raison: 'B713 : bord nord de la place de la Madeleine (y = 662, |x| ≈ 33), on s\'arrête sans rien de dessiné' },
  { zone: 'royale', regle: 'raccord', max: 32, raison: 'B713 : de y = 500 à 620, le lointain remplacé (toits à 17,5 m) et le paquet n\'ont ni le même plan ni le même faîte' },
  { zone: 'tuileries', regle: 'marche-poches', max: 1166.9, raison: 'enclos fermés par des solides, hors des pelouses déclarées (le plus grand en (220, -61), 830 m²) ; non vérifiés un à un' },
  { zone: 'tuileries', regle: 'camera-derriere', max: 1, raison: 'B712 : une pose au portail (107,6 ; 3,1), la caméra contre le pilier' },
];
