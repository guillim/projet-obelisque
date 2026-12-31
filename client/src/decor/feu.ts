// Couleur du feu du festival, partagée par la pieuvre et les éléphants.
const feuT: [number, number, number] = [0, 0, 0];
/** h : 0 au pied, 1 à la pointe ; f : force de la flamme ; c : 0 bord, 1 cœur ; dt : décalage de teinte propre au jet (−1..1).
 * Pied bleu de gaz (surtout en veilleuse), cœur blanc-jaune qui sature en salve, orange, rouge sombre à la pointe. */
export function teinteFeu(h: number, f: number, c: number, dt: number): [number, number, number] {
  const hh = Math.min(1, Math.max(0, h + 0.06 * dt));
  let r: number, g: number, b: number;
  if (hh < 0.25) { r = 1; g = 0.95 - hh * 1.2; b = 0.7 - hh * 2; } else if (hh < 0.6) { r = 1; g = 0.65 - (hh - 0.25) * 0.9; b = 0.2 - (hh - 0.25) * 0.4; } else { r = 1 - (hh - 0.6) * 0.6; g = 0.33 - (hh - 0.6) * 0.65; b = 0.06; }
  const bleu = Math.max(0, 1 - h / 0.32) ** 0.7 * Math.max(0, 0.95 - 0.75 * f);   // pied bleu, sur les trois premiers rangs (le rang 0 n'a pas de largeur)
  r += (0.3 - r) * bleu; g += (0.62 - g) * bleu; b += (1.4 - b) * bleu;
  // cœur chauffé à blanc, pas sur le bleu ; en salve, plus clair que le blanc (playa, 26 déc.) : la courbe de tons l'arrondit en
  // blanc-jaune au lieu de l'écrêter, et le halo de la flamme (festival.ts) fait la lueur qui déborde
  const k = 1.15 + c * (0.5 + 1.1 * f + 1.4 * f * f) * (1 - h) ** 2 * (1 - 0.8 * bleu);
  feuT[0] = r * k; feuT[1] = g * k; feuT[2] = b * k;
  return feuT;
}
