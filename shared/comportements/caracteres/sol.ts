// Ce que le joueur a sous les pieds ou les roues, pour l'agent au sifflet (T869) et qui d'autre le demande.
import { PARIS_CROSSINGS } from '../../marks-data';
import { inPoly, surfaceAt } from '../../world';
import { SOL_AUTRE, SOL_BANDES, SOL_CHAUSSEE, SOL_TROTTOIR } from './etat';

export function solDe(x: number, y: number): number {
  const s = surfaceAt(x, y);
  if (s === 'walk') return SOL_TROTTOIR;
  if (s !== 'road') return SOL_AUTRE;
  for (let i = 0; i < PARIS_CROSSINGS.length; i++) if (inPoly(PARIS_CROSSINGS[i], x, y)) return SOL_BANDES;
  return SOL_CHAUSSEE;
}
