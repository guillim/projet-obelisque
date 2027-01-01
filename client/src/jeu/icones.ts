// Icônes des boutons (T93) : un seul style, traits blancs fins sur une grille de 24 (épaisseur et bouts ronds donnés par la
// feuille de style de index.html), dessinées ici et nulle part ailleurs ; aucun émoji. Un bouton de la page nomme la sienne par
// data-i="nom" ; une action créée par le registre donne un nom de ce jeu ou son propre tracé (cree.icone, jeu/actions.ts).
export const ICONES: Record<string, string> = {
  poing: 'M6 7.5a1.625 1.625 0 0 1 3.25 0 1.625 1.625 0 0 1 3.25 0 1.625 1.625 0 0 1 3.25 0 1.625 1.625 0 0 1 3.25 0V13a5.5 5.5 0 0 1-5.5 5.5h-2A5.5 5.5 0 0 1 6 13zM9.25 7.5v1.9M12.5 7.5v1.9M15.75 7.5v1.9M6 11.2h6a1.7 1.7 0 0 1 0 3.4H9.8',
  pied: 'M9 8.5v8a1.5 1.5 0 0 0 1.5 1.5H20a1.8 1.8 0 0 0 1.8-1.8c0-1.9-1.5-2.9-3.6-3.4l-2.4-.6-2.3-3.7h-1.2c0 1.2-.7 2-1.7 2S9 9.7 9 8.5zM9 15.5h12.6M2.5 9.5h4M4 13h2.5M2.5 16.5h4',
  plaquer: 'M4.5 4.5h6a6.5 6.5 0 0 1 6.5 6.5v5.5M13.3 13 17 16.7 20.7 13M3.5 20.5h17',
  calin: 'M12 20C6 15.5 3.5 12.5 3.5 9a4.25 4.25 0 0 1 8.5-1.2A4.25 4.25 0 0 1 20.5 9c0 3.5-2.5 6.5-8.5 11z',
  trott: 'M9 17.5h6.2M16.9 15.2 14.6 4.5h-3M3.8 17.5a2.4 2.4 0 1 0 4.8 0 2.4 2.4 0 1 0-4.8 0M15.4 17.5a2.4 2.4 0 1 0 4.8 0 2.4 2.4 0 1 0-4.8 0',
  patte: 'M12 12.2c-2.6 0-5 2.6-5 4.9 0 1.6 1.2 2.4 2.5 2.4 1 0 1.6-.5 2.5-.5s1.5.5 2.5.5c1.3 0 2.5-.8 2.5-2.4 0-2.3-2.4-4.9-5-4.9M5.5 10.2a1.7 2.1 0 1 0 0 .01M9.9 6.4a1.7 2.2 0 1 0 0 .01M17.4 6.4a1.7 2.2 0 1 0 0 .01M21.8 10.2a1.7 2.1 0 1 0 0 .01',
  monter: 'M4.2 16.5H2.5v-3.1A1.5 1.5 0 0 1 3.6 12l1.9-.5 2.2-3.5a2 2 0 0 1 1.7-1h4.5a2 2 0 0 1 1.6.9l2.3 3.3 2.4.7a1.5 1.5 0 0 1 1.3 1.5v3.1h-1.7M8.8 16.5h6.4M4.2 16.5a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0M15.2 16.5a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0',
  sortir: 'M13 4.5H7A1.5 1.5 0 0 0 5.5 6v12A1.5 1.5 0 0 0 7 19.5h6M10.5 12h10M17 8.5l3.5 3.5-3.5 3.5',
  ballon: 'M12 3a6 6.8 0 0 1 6 6.8c0 3.7-2.7 6.7-6 6.7s-6-3-6-6.7A6 6.8 0 0 1 12 3zM12 16.5c-1.5 1.8 1.5 2.7 0 4.5',
  klaxon: 'M2.5 13a2.75 2.75 0 1 0 5.5 0 2.75 2.75 0 1 0-5.5 0M8 13h3M11 11.5c3 0 5.5-1.8 7.5-4.5v12c-2-2.7-4.5-4.5-7.5-4.5zM18.5 7a1.7 6 0 0 1 0 12M21.8 11v4',
  frein: 'M6 12a6 6 0 1 0 12 0 6 6 0 1 0-12 0M10.5 15.5v-7h2a2 2 0 0 1 0 4h-2M4.3 6.5a9.5 9.5 0 0 0 0 11M19.7 6.5a9.5 9.5 0 0 1 0 11',
  drs: 'M3.5 17V6.5M20.5 17V6.5M3.5 15h17M3.5 8.5h17M12 15v5M8.5 20h7',
  batte: 'M5.7 20.4l6-6.6M4.6 19.4l2.2 2M11 13l5.6-7.4a2.2 2.2 0 1 1 3.3 2.9L12.5 14.5z',
  patins: 'M6 3.5v10.5h11.5c0-2.2-1.2-3.2-3.5-3.7l-2.5-.6V3.5zM11.5 6.5H9M11.5 9H9M8 14v3M15 14v3M4 17h14.5a2 2 0 0 0 2-2',
  skis: 'M4 20.5 18.5 6a2 2 0 0 0 .3-2.5M8.5 20.5 20 9M5 4l7.5 16M3.8 7.2l3-1.4',
  grimpe: 'M20 3v18M16 6h4M15 12h5M16 18h4M9.5 6.2a1.7 1.7 0 1 0 0-.1M9 9l6-3M9 9v5l5-2M9 14l-4 6M9.5 14.5l4.5 3.5',
  parachute: 'M3 11a9 8 0 0 1 18 0ZM3 11l9 8M21 11l-9 8M9 11l3 8 3-8M12 19v2.5',
  sac: 'M7 8a5 5 0 0 1 10 0v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2ZM10 8h4M9 14h6v4H9ZM5 11v6M19 11v6',
  marches: 'M3 5h5v5h5v5h5v5h3M15 3v6M12 6.5l3 3 3-3',
  bond: 'M12 20V5M6 11l6-6 6 6',
  flocon: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5',
  fiente: 'M12 2.5c3 4.3 5 6.8 5 9.7a5 5 0 0 1-10 0c0-2.9 2-5.4 5-9.7zM9.6 12.6a2.4 2.4 0 0 0 2 2.2M4 20.5h3.5M10 21.5h4M16.5 20.5H20',
  cible: 'M4.5 12a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0M12 2v5M12 17v5M2 12h5M17 12h5M12 12v.1',
  drapeau: 'M6 21V3.5h11.5l-2.6 4 2.6 4H6',
  traineau: 'M3 7.5c0 4 1.5 6.5 5 6.5h7.5c2.5 0 3-2 3-4.5M3 7.5h3.5l1.5 3.5h7M6.5 14v4M15 14v4M2.5 18H18a3 3 0 0 0 3-3',
  croix: 'M6 6l12 12M18 6 6 18',
  oeil: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM9.2 12a2.8 2.8 0 1 0 5.6 0 2.8 2.8 0 1 0-5.6 0',
  yeux: 'M1.8 12c1.4-3.3 3-4.6 4.7-4.6s3.3 1.3 4.7 4.6c-1.4 3.3-3 4.6-4.7 4.6S3.2 15.3 1.8 12zM12.8 12c1.4-3.3 3-4.6 4.7-4.6s3.3 1.3 4.7 4.6c-1.4 3.3-3 4.6-4.7 4.6s-3.3-1.3-4.7-4.6zM5.3 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0M16.3 12a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0',
  dezoom: 'M4 10.5a6.5 6.5 0 1 0 13 0 6.5 6.5 0 1 0-13 0M15.3 15.3 20.5 20.5M7.7 10.5h5.6',
  siege: 'M7 3.5v10h10M7 13.5V20M17 13.5V20M7 8h2',
  porte: 'M6.5 20.5v-16a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M4 20.5h16M14.5 12.2v.1',
  emote: 'M3.5 12a8.5 8.5 0 1 0 17 0 8.5 8.5 0 1 0-17 0M8 14.2a4.6 4.6 0 0 0 8 0M9 9.6v.1M15 9.6v.1',
  plan: 'M3 6.2 9 4l6 2.2L21 4v13.8L15 20l-6-2.2L3 20zM9 4v13.8M15 6.2V20',
  defaut: 'M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0M12 12v.1',
};
// Un nom du jeu donne son tracé ; un tracé SVG (commandes et nombres seulement) passe tel quel ; rien, un nom inconnu ou un
// texte qui n'est pas un tracé donnent l'anneau par défaut : une action nouvelle a toujours une icône du même style.
export function trace(i?: string): string {
  if (i && Object.prototype.hasOwnProperty.call(ICONES, i)) return ICONES[i];
  return i && /^[Mm][\dMmLlHhVvCcSsQqTtAaZz\s.,-]+$/.test(i) ? i : ICONES.defaut;
}
export function icone(i?: string): string { return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${trace(i)}"/></svg>`; }
