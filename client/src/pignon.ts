// T438 : pignon aveugle des immeubles lointains. Un mur mitoyen de cinq étages, vu de la place à côté de l'hôtel, était un seul aplat beige.
// Il est peint dans la bande laissée blanche en haut de la texture de la ville (`villeTexture`), couché : sa hauteur suit u (256 pixels
// pour 26 m), sa largeur suit v. Ni texture, ni triangle, ni appel de dessin de plus.
/** Bande du pignon dans la texture de 1024 lignes. */
export const V_PIGNON = [0.881, 0.973] as const;
type G = CanvasRenderingContext2D;
/** Enduit repris par plaques, conduits de cheminée noircis, trace du toit et des étages de la maison démolie, baies murées, coulures. */
export function peindrePignon(g: G): void {
  const y0 = (1 - V_PIGNON[1]) * 1024 - 2, larg = (V_PIGNON[1] - V_PIGNON[0]) * 1024 + 4, W = 13, H = 26, X = 256 / H, Y = larg / W;
  let n = 7; const a = () => { const s = Math.sin(++n * 12.9898) * 43758.5453; return s - Math.floor(s); };
  // `R` : rectangle en mètres (s en largeur, h en hauteur depuis le sol)
  const R = (s: number, h: number, l: number, e: number, c: string) => { g.fillStyle = c; g.fillRect(h * X, y0 + s * Y, e * X, l * Y); };
  const ligne = (p: [number, number][], c: string, w: number) => { g.strokeStyle = c; g.lineWidth = w * Y; g.beginPath(); p.forEach(([s, h], i) => (i ? g.lineTo(h * X, y0 + s * Y) : g.moveTo(h * X, y0 + s * Y))); g.stroke(); };
  g.save(); g.beginPath(); g.rect(0, y0, 256, larg); g.clip(); R(0, 0, W, H, '#f0ebe2');
  for (let k = 0; k < 46; k++) R(a() * W - 1, a() * H - 1, 1 + a() * 3.5, 1 + a() * 4, a() < 0.55 ? `rgba(112,96,76,${0.05 + a() * 0.1})` : `rgba(255,252,244,${0.08 + a() * 0.16})`);
  // chaînes de pierre aux deux arêtes
  for (let h = 0, k = 0; h < H; h += 0.62, k++) for (const s of [0, 1]) { const l = k % 2 ? 0.5 : 0.85; R(s ? W - l : 0, h, l, 0.56, 'rgba(255,251,240,0.75)'); R(s ? W - l : 0, h + 0.54, l, 0.1, 'rgba(84,70,54,0.4)'); }
  // maison démolie : murs intérieurs d'enduits passés, planchers, puis la ligne de son toit
  const toit: [number, number][] = [[0.9, 12.7], [4.3, 15.9], [9.2, 13.1]];
  g.fillStyle = 'rgba(255,250,236,0.55)'; g.beginPath(); for (const [s, h] of [[0.9, 0], ...toit, [9.2, 0]]) g.lineTo(h * X, y0 + s * Y); g.closePath(); g.fill();
  for (const [s, h, l, e, c] of [[1.2, 3.4, 3.4, 2.7, 'rgba(150,172,166,0.55)'], [4.9, 3.4, 4, 2.7, 'rgba(206,164,130,0.5)'], [1.2, 6.5, 4.4, 2.7, 'rgba(208,186,128,0.5)'], [5.9, 6.5, 3, 2.7, 'rgba(160,150,170,0.42)'], [1.2, 9.6, 2.9, 2.8, 'rgba(134,158,156,0.42)'], [4.4, 9.6, 4.6, 2.8, 'rgba(204,162,132,0.42)']] as const) R(s, h, l, e, c);
  for (const h of [3.2, 6.3, 9.35, 12.4]) { R(0.9, h, 8.3, 0.24, 'rgba(92,74,56,0.62)'); for (let s = 1.3; s < 9; s += 0.8) R(s, h - 0.05, 0.26, 0.34, 'rgba(60,48,38,0.55)'); }
  ligne(toit, 'rgba(80,66,52,0.5)', 0.24); ligne(toit.map(([s, h]): [number, number] => [s, h + 0.3]), 'rgba(255,250,238,0.5)', 0.22);
  // conduits : ils montent en se rapprochant de la souche, noircis en tête
  for (const [k, [s, h0, s1]] of ([[3.6, 14.4, 5.3], [6.2, 14.2, 6], [8.1, 13, 6.7], [10, 0.5, 7.4]] as const).entries()) {
    const p: [number, number][] = [[s, h0], [s, 17 + k * 0.45], [s1, 20 + k * 0.25], [s1, H]];
    ligne(p.map(([q, h]): [number, number] => [q + 0.26, h]), 'rgba(50,40,32,0.17)', 0.14); ligne(p, 'rgba(112,94,76,0.27)', 0.42); ligne(p.map(([q, h]): [number, number] => [q - 0.2, h]), 'rgba(255,248,234,0.3)', 0.1); }
  for (let k = 0; k < 6; k++) R(4.7 + k * 0.12, 19.5 + k * 0.9, 3.4 - k * 0.24, 6.5, 'rgba(56,46,38,0.065)');
  // baies murées
  for (const [s, h] of [[10.4, 6.4], [10.4, 12.6], [1.9, 18.4]]) { R(s - 0.12, h - 0.12, 1.24, 1.94, 'rgba(255,250,238,0.6)'); R(s, h, 1, 1.7, 'rgba(120,104,86,0.55)'); R(s, h + 1.6, 1, 0.14, 'rgba(58,46,36,0.6)'); }
  // eau : coulures depuis le toit, pied verdi
  for (let k = 0; k < 13; k++) { const s = a() * W, l = 0.15 + a() * 0.5, e = 3 + a() * 9, d = g.createLinearGradient(H * X, 0, (H - e) * X, 0); d.addColorStop(0, 'rgba(66,56,46,0.36)'); d.addColorStop(1, 'rgba(66,56,46,0)'); g.fillStyle = d; g.fillRect((H - e) * X, y0 + s * Y, e * X, l * Y); }
  const p = g.createLinearGradient(0, 0, 3 * X, 0); p.addColorStop(0, 'rgba(58,56,42,0.5)'); p.addColorStop(1, 'rgba(58,56,42,0)'); g.fillStyle = p; g.fillRect(0, y0, 3 * X, larg);
  g.restore();
}
/** UV d'un point du pignon : `s` de 0 à 1 en largeur, `h` de 0 à 1 du sol au faîte. */
export const uvPignon = (s: number, h: number): [number, number] => [0.004 + 0.992 * h, V_PIGNON[1] - (V_PIGNON[1] - V_PIGNON[0]) * s];
