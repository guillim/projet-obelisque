// Ombre propre cuite des corps de foule (T258) : de 14 à 50 m les gens étaient des figures plates, éclairées par sommet sans
// aucune ombre entre les jambes, sous les bras, sous le menton ni au ras du sol. Calculée une fois par maillage au chargement, dans
// la pose de repos : chaque sommet reçoit l'ombre des autres sommets qui lui font face (disques de Bunnell, une passe), un
// assombrissement sous l'ourlet du haut et vers les semelles. Elle voyage dans la LONGUEUR de la normale (le programme de la foule
// n'a plus d'attribut libre, motifs.ts) : rien de plus par pixel, une longueur par sommet. Les parties dégagées gagnent 7,5 % au plus
// (`regain`), le reste de l'ombre assombrit le corps : sa clarté moyenne baisse (chiffres dans comportements.md), surtout sur les jambes.
/** force de l'occlusion ; plancher ; ourlet : bande (m) sous le bas du haut et clarté à son bord ; sol : hauteur (m) et clarté aux semelles ; regain : plancher du diviseur commun ; moyenne : plancher de la clarté moyenne d'un maillage (T303). */
export const OMBRE_FOULE = { force: 2.6, mini: 0.3, ourlet: 0.12, ourletK: 0.7, sol: 0.3, solK: 0.62, regain: 0.93, moyenne: 0.8 } as const;
const HAUT = 1, BAS = 2;
/** Clarté par sommet (1 / regain au plus). pos : repos (x devant, y haut, z côtés, m) ; nrm : normales unitaires ; ix : triangles ;
 *  classe : 1 haut, 2 bas (crowd-data.ts). */
export function ombreCuite(pos: ArrayLike<number>, nrm: ArrayLike<number>, ix: ArrayLike<number>, classe: ArrayLike<number>): Float32Array {
  const nv = pos.length / 3, aire = new Float32Array(nv), o = new Float32Array(nv);
  for (let j = 0; j < ix.length; j += 3) {
    const a = ix[j] * 3, b = ix[j + 1] * 3, c = ix[j + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 6; aire[ix[j]] += s; aire[ix[j + 1]] += s; aire[ix[j + 2]] += s;
  }
  let ourlet = Infinity;
  for (let i = 0; i < nv; i++) if (classe[i] === HAUT && Math.abs(pos[i * 3 + 2]) < 0.17 && pos[i * 3 + 1] > 0.6) ourlet = Math.min(ourlet, pos[i * 3 + 1]);
  let sa = 0, so = 0;
  for (let i = 0; i < nv; i++) {
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2], nx = nrm[i * 3], ny = nrm[i * 3 + 1], nz = nrm[i * 3 + 2]; let occ = 0;
    for (let j = 0; j < nv; j++) {
      const dx = pos[j * 3] - px, dy = pos[j * 3 + 1] - py, dz = pos[j * 3 + 2] - pz, d2 = dx * dx + dy * dy + dz * dz; if (d2 < 1e-6) continue;
      const ci = nx * dx + ny * dy + nz * dz; if (ci <= 0) continue;
      const cj = -(nrm[j * 3] * dx + nrm[j * 3 + 1] * dy + nrm[j * 3 + 2] * dz); if (cj <= 0) continue;
      const r = Math.sqrt(d2); occ += (1 - 1 / Math.sqrt(aire[j] / (Math.PI * d2) + 1)) * (ci / r) * Math.min(1, 4 * cj / r);
    }
    let k = Math.max(OMBRE_FOULE.mini, 1 - OMBRE_FOULE.force * occ);
    if (classe[i] === BAS && py > ourlet - OMBRE_FOULE.ourlet) k *= OMBRE_FOULE.ourletK + (1 - OMBRE_FOULE.ourletK) * Math.min(1, Math.max(0, (ourlet - py) / OMBRE_FOULE.ourlet));
    if (py < OMBRE_FOULE.sol) k *= OMBRE_FOULE.solK + (1 - OMBRE_FOULE.solK) * Math.max(0, py) / OMBRE_FOULE.sol;
    o[i] = k; sa += aire[i]; so += aire[i] * k;
  }
  // les parties dégagées ne s'éclaircissent que de 1 / regain au plus : le haut du corps garde sa clarté d'avant (accord des bandes avec le
  // personnage complet à 14 m, T120) ; le reste de l'ombre assombrit la moyenne du corps
  const m = Math.max(OMBRE_FOULE.regain, so / Math.max(sa, 1e-9) || 1);
  for (let i = 0; i < nv; i++) o[i] /= m;
  // T303 : plancher de la clarté moyenne. Sur un maillage très simplifié aux grands creux (le niveau lointain de f3 : masse de
  // cheveux sur les épaules, jupe sur les cuisses) les disques, larges, s'ombrent trop : moyenne 0,68 pour 0,82 au niveau d'avant,
  // un saut de clarté à la bascule de 16 m. L'ombre y est ramenée vers 1 jusqu'à ce plancher ; les douze maillages d'avant (0,84 à
  // 0,93) ne changent pas.
  const moy = so / Math.max(sa, 1e-9) / m;
  if (moy < OMBRE_FOULE.moyenne) { const f = (1 - OMBRE_FOULE.moyenne) / (1 - moy); for (let i = 0; i < nv; i++) o[i] = 1 + (o[i] - 1) * f; }
  return o;
}
