// T1396 : les deux équipes du match, pure donnée. Un nom se remplace en une ligne ; seuls les noms de docs/personnes-autorisees.md sont permis
// (un nom retiré devient un joueur inventé). (x, y) : place de base du bloc quand le ballon est au centre ; le PSG attaque vers +x, Arsenal vers -x.
export interface Joueur { nom: string; numero: number; poste: 'G' | 'DD' | 'DC' | 'DG' | 'M' | 'AD' | 'AC' | 'AG'; x: number; y: number; vitesse: number }
/** 22, dans l'ordre des indices du match. `vitesse` : pointe, en m/s. Droite du PSG = -y (côté caméra), droite d'Arsenal = +y. */
export const EFFECTIF: readonly Joueur[] = [
  // PSG, 4-3-3
  { nom: 'Safonov', numero: 39, poste: 'G', x: -49, y: 0, vitesse: 6.8 },
  { nom: 'Hakimi', numero: 2, poste: 'DD', x: -19, y: -23, vitesse: 8.7 },
  { nom: 'Marquinhos', numero: 5, poste: 'DC', x: -26, y: -7.5, vitesse: 7.8 },
  { nom: 'Pacho', numero: 51, poste: 'DC', x: -26, y: 7.5, vitesse: 8 },
  { nom: 'Nuno Mendes', numero: 25, poste: 'DG', x: -19, y: 23, vitesse: 8.7 },
  { nom: 'Zaïre-Emery', numero: 33, poste: 'M', x: -4, y: -12, vitesse: 8 },
  { nom: 'Vitinha', numero: 17, poste: 'M', x: -11, y: 0, vitesse: 7.8 },
  { nom: 'João Neves', numero: 87, poste: 'M', x: -4, y: 12, vitesse: 7.9 },
  { nom: 'Doué', numero: 14, poste: 'AD', x: 15, y: -22, vitesse: 8.3 },
  { nom: 'Dembélé', numero: 10, poste: 'AC', x: 19, y: 0, vitesse: 8.6 },
  { nom: 'Kvaratskhelia', numero: 7, poste: 'AG', x: 15, y: 22, vitesse: 8.3 },
  // Arsenal, 4-2-3-1
  { nom: 'Raya', numero: 1, poste: 'G', x: 49, y: 0, vitesse: 6.8 },
  { nom: 'White', numero: 4, poste: 'DD', x: 19, y: 22, vitesse: 7.9 },
  { nom: 'Konsa', numero: 15, poste: 'DC', x: 26, y: 7.5, vitesse: 7.9 },
  { nom: 'Gabriel', numero: 6, poste: 'DC', x: 26, y: -7.5, vitesse: 7.8 },
  { nom: 'Calafiori', numero: 33, poste: 'DG', x: 19, y: -22, vitesse: 7.9 },
  { nom: 'Rice', numero: 41, poste: 'M', x: 10, y: 7, vitesse: 8 },
  { nom: 'Guimarães', numero: 39, poste: 'M', x: 10, y: -7, vitesse: 7.7 },
  { nom: 'Ødegaard', numero: 8, poste: 'M', x: -4, y: 0, vitesse: 7.8 },
  { nom: 'Saka', numero: 7, poste: 'AD', x: -13, y: 21, vitesse: 8.4 },
  { nom: 'Havertz', numero: 29, poste: 'AC', x: -18, y: 0, vitesse: 8 },
  { nom: 'Tzolis', numero: 17, poste: 'AG', x: -13, y: -21, vitesse: 8.2 },
];
