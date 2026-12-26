// Patinage de vitesse sur la grande patinoire de Noël (Paul, 26 déc. : « tu vas pouvoir ajouter du patinage de vitesse ! ») : un couloir le long du bord
// de la glace, quatre tours à cinq. Une épreuve comme celles du stade (shared/stade.ts : tours, adversaires, aspiration, classement), sans tir ni relief.
import * as det from './maths';
import { sur, tracer, type Epreuve, type Profil } from './stade';
import { PATINOIRE } from './noel';

/** Milieu du couloir (ellipse, m) et sa demi-largeur : entre les réverbères et le bourrelet de neige. */
export const COULOIR = { rx: 19.2, ry: 29, demi: 1.6 };
/** Le tour se court dans le sens de la ronde, l'obélisque à gauche ; la ligne est sur le long côté est, face au marché. */
export const ANNEAU_GLACE = tracer('LA PATINOIRE', Array.from({ length: 28 }, (_, k): [number, number] => { const a = (k - 1.5) * Math.PI / 14; return [COULOIR.rx * det.cos(a), COULOIR.ry * det.sin(a)]; }));
export const PATINEURS: Profil[] = [
  { nom: 'Yuna', force: 4.88, couche: 0, debout: 0, balle: 0, cote: -1.1 }, { nom: 'Oskar', force: 4.78, couche: 0, debout: 0, balle: 0, cote: 0.7 },
  { nom: 'Lise', force: 4.68, couche: 0, debout: 0, balle: 0, cote: -0.4 }, { nom: 'Pavel', force: 4.56, couche: 0, debout: 0, balle: 0, cote: 1.1 }];
export const VITESSE: Epreuve = { id: 'vitesse', nom: 'PATINAGE DE VITESSE', trace: -1, tours: 4, tirs: [], faute: 0, coureurs: 5, regle: '4 tours à 5. Pousse en rythme, abrite-toi, serre la corde.', piste: ANNEAU_GLACE, demi: COULOIR.demi, profils: PATINEURS };
/** Grille : trois devant, deux derrière ; moi au milieu du premier rang. */
export const grilleGlace = (k: number) => ({ recul: 0.8 + Math.floor(k / 3) * 2.2, d: (k < 3 ? [0, 1.05, -1.05] : [0.55, -0.55])[k < 3 ? k : k - 3] });
/** Adhérence des lames (m/s²) : au-delà, la courbe pousse vers l'extérieur ; ce qu'elle déporte (m/s par m/s² de trop). */
export const LAMES = { tient: 11.5, chasse: 0.45 };
/** Vitesse de côté (m/s, vers l'extérieur) à la vitesse v dans une courbe (1/m) ; penché à la corde (tenir : 0 à 1), on en tient davantage. */
export const chasse = (v: number, courbe: number, tenir: number) => Math.max(0, v * v * courbe - LAMES.tient * (1 + 0.25 * tenir)) * LAMES.chasse;
/** Réverbère ou poteau de la place planté dans le couloir ou à son bord : il s'en va le temps du monde de Noël (Paul, 26 déc. : « vite, le lampadaire de la piste de vitesse »). */
export function surPiste(x: number, y: number, m = 1): boolean { const k = det.hypot(x / COULOIR.rx, y / COULOIR.ry); if (k < 0.65 || k > 1.45) return false; for (let s = 0; s < ANNEAU_GLACE.L; s += 0.5) { sur(ANNEAU_GLACE, s, P); if (det.hypot(P.x - x, P.y - y) < COULOIR.demi + m) return true; } return false; }
const P = { x: 0, y: 0, h: 0 };
/** Pendant la course, les autres patineurs restent à l'intérieur : ramène (x, y) dans l'ellipse libre. */
export function rentrer(q: { x: number; y: number }): void { const a = COULOIR.rx - 2.9, b = COULOIR.ry - 2.9, k = det.hypot(q.x / a, q.y / b); if (k > 1 && det.hypot(q.x / (PATINOIRE.rx + 1), q.y / (PATINOIRE.ry + 1)) < 1) { q.x /= k; q.y /= k; } }
