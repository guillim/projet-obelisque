// Nuit du passage secret (T64c) : spectacle de drones. De temps en temps, ~2 400 drones lumineux se rassemblent haut au-dessus de
// la place en un dragon (corps ondulant, ailes qui battent, cornes, yeux rouges), qui fait un bout de tour dans le ciel puis se
// disperse. Dragon original. Ici, la partie pure : calendrier, forme, position et couleur de chaque drone (repère du monde :
// x, y au sol, z altitude en mètres). Le client les dessine en points lumineux, avec les lanternes de la nuit.

import * as det from './maths';

export const DRONES = 2400;
/** Calendrier (s) : un spectacle toutes les `periode` s, à partir de `debut` du cycle : rassemblement, vol, dispersion.
 *  Le dragon tourne autour de (`cx`, `cy`) à `R` m, à `alt` m d'altitude, à `v` m/s ; long de `L` m. */
export const SPECTACLE = { periode: 90, debut: 30, assemble: 8, vol: 22, disperse: 8, cx: 15, cy: 0, R: 85, alt: 95, v: 10, L: 140 };
/** Échelle de la tête, des cornes, des yeux et de l'épaisseur du corps. */
const E = 1.7;
const TOTAL = SPECTACLE.assemble + SPECTACLE.vol + SPECTACLE.disperse;

/** Où en est le spectacle à l'instant t : `k` part de la formation (0 : drones épars ou posés, 1 : dragon formé), `tv` temps
 *  depuis le début du spectacle, `n` numéro du spectacle ; `actif` faux entre deux spectacles. */
export interface Spectacle { actif: boolean; k: number; tv: number; n: number }
/** `dans` : objet à remplir (B234 : `drones`, appelé à chaque image, n'en crée pas) ; sans lui, un objet neuf. */
export function spectacle(t: number, dans: Spectacle = { actif: false, k: 0, tv: 0, n: 0 }): Spectacle {
  const n = Math.floor((t - SPECTACLE.debut) / SPECTACLE.periode), q = t - SPECTACLE.debut - n * SPECTACLE.periode;
  dans.n = n; dans.tv = q; dans.actif = q >= 0 && q < TOTAL;
  // linéaire ici : chaque drone adoucit son propre trajet (deux courbes en S empilées feraient filer les drones trop vite)
  dans.k = !dans.actif ? 0 : q < SPECTACLE.assemble ? q / SPECTACLE.assemble : q < SPECTACLE.assemble + SPECTACLE.vol ? 1 : 1 - (q - SPECTACLE.assemble - SPECTACLE.vol) / SPECTACLE.disperse;
  return dans;
}
const SP: Spectacle = { actif: false, k: 0, tv: 0, n: 0 };

// --- Rôles : chaque drone a une place fixe dans le dragon (tirage déterministe) ---
const enum R { Corps, Crete, Museau, Machoire, Corne, Oeil, Nervure, Membrane }
const hasard = (() => { let s = 0x2f6e2b1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e6) / 1e6; }; })();
/** Par drone : rôle, deux paramètres de place, côté (±1 pour les ailes et les yeux), délai de rassemblement, place de repos. */
const ROLE = new Uint8Array(DRONES), PA = new Float32Array(DRONES), PB = new Float32Array(DRONES), COTE = new Int8Array(DRONES), DELAI = new Float32Array(DRONES), REPOS = new Float32Array(DRONES * 3);
{
  let i = 0; const mettre = (r: R, a: number, b: number, c = 0) => { ROLE[i] = r; PA[i] = a; PB[i] = b; COTE[i] = c; i++; };
  for (let a = 0; a < 70; a++) for (let q = 0; q < 20; q++) mettre(R.Corps, 0.03 + 0.97 * a / 69, q / 20);   // 1 400 : anneaux du corps
  for (let a = 0; a < 100; a++) mettre(R.Crete, 0.04 + 0.9 * a / 99, 0);                                       // 100 : crête dorsale
  for (let a = 0; a < 10; a++) for (let q = 0; q < 12; q++) mettre(R.Museau, a / 9, q / 12);                 // 120 : museau
  for (let a = 0; a < 30; a++) mettre(R.Machoire, a / 29, 0);                                                   // 30 : mâchoire ouverte
  for (const c of [-1, 1]) for (let a = 0; a < 25; a++) mettre(R.Corne, a / 24, 0, c);                         // 50 : cornes
  for (const c of [-1, 1]) for (let a = 0; a < 10; a++) mettre(R.Oeil, hasard(), hasard(), c);                // 20 : yeux
  for (const c of [-1, 1]) {                                                                                     // 2 × 340 : ailes
    for (let r = 0; r < 5; r++) for (let a = 0; a < 30; a++) mettre(R.Nervure, (a + 1) / 30, r / 4, c);
    for (let a = 0; a < 190; a++) { const s = hasard(), b = hasard(); mettre(R.Membrane, s, b * (1 - 0.15 * det.sin(b * Math.PI * 4) * s), c); }
  }
  for (let j = 0; j < DRONES; j++) {   // repos : nuée éparse très haut au-dessus de la place (130 à 160 m)
    const a = hasard() * Math.PI * 2, r = 40 + 160 * Math.sqrt(hasard());
    REPOS.set([SPECTACLE.cx + det.cos(a) * r, SPECTACLE.cy + det.sin(a) * r, 130 + 30 * hasard()], j * 3);
    DELAI[j] = hasard();
  }
}

/** Longueur d'un vecteur à trois composantes : `sqrt` est exact partout (T85). */
const norme = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
// --- Échine : 65 points de la tête (u = 0) à la queue (u = 1), avec leur repère (tangente, haut, côté) ---
const S = 64, EP = new Float32Array((S + 1) * 3), TG = new Float32Array((S + 1) * 3), HT = new Float32Array((S + 1) * 3), CT = new Float32Array((S + 1) * 3);
function echine(tv: number, n: number): void {
  const { cx, cy, R: Rr, alt, v, L } = SPECTACLE, phi0 = n * 2.1 + v * tv / Rr;
  for (let j = 0; j <= S; j++) {
    const u = j / S, phi = phi0 - u * L / Rr, ond = 0.3 + 0.7 * u;
    const rad = Rr + 6 * u * det.sin(2 * Math.PI * 0.9 * u - 1.7 * tv);
    EP[j * 3] = cx + det.cos(phi) * rad; EP[j * 3 + 1] = cy + det.sin(phi) * rad; EP[j * 3 + 2] = alt + 7 * ond * det.sin(2 * Math.PI * 1.3 * u - 2.2 * tv) + 4 * det.sin(tv * 0.4);
  }
  for (let j = 0; j <= S; j++) {
    const a = Math.max(0, j - 1) * 3, b = Math.min(S, j + 1) * 3;
    let tx = EP[a] - EP[b], ty = EP[a + 1] - EP[b + 1], tz = EP[a + 2] - EP[b + 2]; const l = norme(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;   // vers la tête
    let hx = -tz * tx, hy = -tz * ty, hz = 1 - tz * tz; const lh = norme(hx, hy, hz) || 1; hx /= lh; hy /= lh; hz /= lh;                         // haut ⟂ tangente
    const o = j * 3; TG[o] = tx; TG[o + 1] = ty; TG[o + 2] = tz; HT[o] = hx; HT[o + 1] = hy; HT[o + 2] = hz;
    // côté gauche
    CT[o] = ty * hz - tz * hy; CT[o + 1] = tz * hx - tx * hz; CT[o + 2] = tx * hy - ty * hx;
  }
}
const P = [0, 0, 0], T = [0, 0, 0], H = [0, 0, 0], C = [0, 0, 0];
function surEchine(u: number): void {
  const f = Math.min(S - 1e-6, Math.max(0, u * S)), j = Math.floor(f), w = f - j, a = j * 3, b = a + 3;
  for (let k = 0; k < 3; k++) { P[k] = EP[a + k] + (EP[b + k] - EP[a + k]) * w; T[k] = TG[a + k] + (TG[b + k] - TG[a + k]) * w; H[k] = HT[a + k] + (HT[b + k] - HT[a + k]) * w; C[k] = CT[a + k] + (CT[b + k] - CT[a + k]) * w; }
}
/** x puissance 0,8 à 4 cm près sur le rayon, par racines carrées : exactes sur tout moteur (T85 ; l'exposant est 13/16). */
const puiss08 = (x: number) => { const r = Math.sqrt(x), q = Math.sqrt(r); return r * q * Math.sqrt(Math.sqrt(q)); };
/** Rayon du corps en `u` : tête ronde, cou, ventre, queue effilée. */
const rayonCorps = (u: number) => E * (0.35 + (u < 0.08 ? 2.6 + 6 * u : 3.5 * puiss08(1 - u)));

// Couleurs (r, g, b ; peuvent dépasser 1)
const TEINTES: Record<number, [number, number, number]> = {
  [R.Crete]: [1.2, 0.85, 0.25], [R.Museau]: [0.2, 1.1, 0.9], [R.Machoire]: [1.2, 1.1, 1], [R.Corne]: [1.3, 0.95, 0.35], [R.Oeil]: [1.6, 0.08, 0.05],
  [R.Nervure]: [1.2, 0.8, 0.3], [R.Membrane]: [0.85, 0.2, 1.0],
};

/** Écrit la place (x, y, z) et la couleur (r, g, b, déjà multipliée par l'éclat) des `DRONES` drones à l'instant t.
 *  Renvoie faux entre deux spectacles (rien n'est écrit : le client éteint les drones). */
export function drones(t: number, pos: Float32Array, col: Float32Array): boolean {
  const sp = spectacle(t, SP); if (!sp.actif) return false;
  echine(sp.tv, sp.n);
  const tv = sp.tv;
  for (let i = 0; i < DRONES; i++) {
    const role = ROLE[i], a = PA[i], b = PB[i], c = COTE[i];
    let x = 0, y = 0, z = 0, cr = 0, cg = 0, cb = 0;
    if (role === R.Corps || role === R.Crete) {
      surEchine(a); const r = rayonCorps(a), th = role === R.Crete ? 0 : b * Math.PI * 2, dh = role === R.Crete ? r + E * (0.9 + 0.8 * Math.abs(det.sin(a * 60))) : r * det.cos(th), dc = r * det.sin(th);
      x = P[0] + H[0] * dh + C[0] * dc; y = P[1] + H[1] * dh + C[1] * dc; z = P[2] + H[2] * dh + C[2] * dc;
      if (role === R.Corps) { const ventre = det.cos(th) < -0.3, bande = Math.floor(a * 70) % 4 === 0;
        if (ventre) { cr = 0.9; cg = 1.1; cb = 0.6; } else if (bande) { cr = 0.2; cg = 0.7; cb = 1.3; } else { cr = 0.15; cg = 1.15; cb = 0.55 + 0.6 * a; } }
      else { const c3 = TEINTES[role]; cr = c3[0]; cg = c3[1]; cb = c3[2]; }
    } else if (role === R.Museau || role === R.Machoire) {
      surEchine(0); const ava = E * (role === R.Museau ? a * 8 : a * 7), r = E * (role === R.Museau ? 2.6 * (1 - 0.75 * a) : 0), th = b * Math.PI * 2;
      const dh = role === R.Museau ? r * det.cos(th) * 0.8 : E * (-1.6 - a * 1.2), dc = r * det.sin(th);
      x = P[0] + T[0] * ava + H[0] * dh + C[0] * dc; y = P[1] + T[1] * ava + H[1] * dh + C[1] * dc; z = P[2] + T[2] * ava + H[2] * dh + C[2] * dc;
      { const c3 = TEINTES[role]; cr = c3[0]; cg = c3[1]; cb = c3[2]; }
    } else if (role === R.Corne) {
      surEchine(0.02); const ar = -E * a * 6, up = E * (2.4 + a * 5 - a * a * 1.5), cote = E * c * (1.4 + a * 1.2);
      x = P[0] + T[0] * ar + H[0] * up + C[0] * cote; y = P[1] + T[1] * ar + H[1] * up + C[1] * cote; z = P[2] + T[2] * ar + H[2] * up + C[2] * cote;
      { const c3 = TEINTES[role]; cr = c3[0]; cg = c3[1]; cb = c3[2]; }
    } else if (role === R.Oeil) {
      surEchine(0); const av = E * (3 + a * 0.6), up = E * (1.6 + b * 0.5), cote = E * c * (1.5 + b * 0.3);
      x = P[0] + T[0] * av + H[0] * up + C[0] * cote; y = P[1] + T[1] * av + H[1] * up + C[1] * cote; z = P[2] + T[2] * av + H[2] * up + C[2] * cote;
      { const c3 = TEINTES[role]; cr = c3[0]; cg = c3[1]; cb = c3[2]; }
    } else {   // ailes : envergure a (0 à l'épaule, 1 au bout), corde b (0 bord d'attaque, 1 bord de fuite) ; battement en vague
      const s = a, ur = 0.14 + 0.2 * b * (1 - 0.6 * s); surEchine(ur);
      const al = 0.25 + 0.75 * det.sin(1.7 * tv - s * 0.9), ca = det.cos(al), sa = det.sin(al), env = 62 * s, recul = 20 * s * s + 10 * b * s;
      const ox = (C[0] * c * ca + H[0] * sa) * env - T[0] * recul, oy = (C[1] * c * ca + H[1] * sa) * env - T[1] * recul, oz = (C[2] * c * ca + H[2] * sa) * env - T[2] * recul;
      x = P[0] + ox; y = P[1] + oy; z = P[2] + oz;
      { const c3 = TEINTES[role]; cr = c3[0]; cg = c3[1]; cb = c3[2]; }
      if (role === R.Membrane) { cr *= 0.6 + 0.6 * b; cb *= 1.1 - 0.4 * s; }
    }
    // rassemblement / dispersion : chaque drone part à son heure ; il ne brille qu'une fois en route
    const ki = Math.min(1, Math.max(0, sp.k * 1.25 - DELAI[i] * 0.25)), e = ki * ki * (3 - 2 * ki), o = i * 3;
    pos[o] = REPOS[o] + (x - REPOS[o]) * e; pos[o + 1] = REPOS[o + 1] + (y - REPOS[o + 1]) * e; pos[o + 2] = REPOS[o + 2] + (z - REPOS[o + 2]) * e;
    const eclat = (0.25 + 0.75 * e) * (0.85 + 0.15 * det.sin(t * 7 + i * 1.3));
    col[o] = cr * eclat; col[o + 1] = cg * eclat; col[o + 2] = cb * eclat;
  }
  return true;
}
