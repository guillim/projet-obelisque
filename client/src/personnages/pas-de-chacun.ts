// T304 : chacun sa foulée et son pied de départ, parmi les marcheurs de la foule d'ambiance (leur allure : shared/ambiance.ts). Ceux
// qui vont à deux ou à trois vont à la même vitesse : sans cela ils posaient le même pied au même instant. La longueur de pas d'un corps
// de foule est celle de ses jambes (fouleeFoule : la carrure), la changer sans changer le corps ferait patiner : on tire donc la carrure
// des marcheurs, plus large que celle des autres, et dans une équipe jamais deux fois la même. Tirages stables, les mêmes sur tous les
// téléphones (la foule est placée de la même façon partout).

/** Carrures d'une équipe (m par cycle : environ 1,20, 1,28 et 1,36), et étendue de celle d'un marcheur seul. */
const EQUIPE = [0.935, 1.06, 0.997], SEUL: [number, number] = [0.93, 1.065];
const hache = (i: number, k: number) => { let h = Math.imul(i * 64 + k + 1, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/** Écrit la carrure des marcheurs de n0 à fin dans `t` (Tenues.t, pas `par`, rang `rang`) et rend leur décalage de foulée (cycles) :
 *  dans une équipe (personnes à la suite, même direction) 0, 0,5 puis 0,25 environ, donc jamais le même pied au départ. */
export function pasDeChacun(n: number, n0: number, fin: number, marcheur: (i: number) => boolean, ux: Float32Array, uy: Float32Array, t: Float32Array, par: number, rang: number): Float32Array {
  const dec = new Float32Array(n);
  for (let i = n0, m = 0, tete = n0; i < fin; i++) {
    if (!marcheur(i)) continue;
    const suit = i > n0 && marcheur(i - 1) && ux[i] === ux[i - 1] && uy[i] === uy[i - 1];
    m = suit ? m + 1 : 0; if (!suit) tete = i;
    const equipe = suit || i + 1 < fin && marcheur(i + 1) && ux[i + 1] === ux[i] && uy[i + 1] === uy[i];
    t[i * par + rang] = equipe ? EQUIPE[(m + Math.floor(hache(tete, 1) * 3)) % 3] + (hache(i, 2) - 0.5) * 0.01 : SEUL[0] + (SEUL[1] - SEUL[0]) * hache(i, 2);
    dec[i] = (hache(tete, 3) + [0, 0.5, 0.25][m % 3] + (hache(i, 4) - 0.5) * 0.1 + 1) % 1;
  }
  return dec;
}
