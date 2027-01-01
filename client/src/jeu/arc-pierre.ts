// T1383 : le grimpeur de l'Arc épouse la pierre. La règle (shared/arc.ts) mène le corps en ligne droite d'une prise à l'autre ; ici, pour le dessin
// seul, chaque prise reçoit une fois pour toutes une place dessinée : là où la pierre, à moins de 0,4 m, laisse de la place au corps sans éloigner
// les mains, avec l'avancée de la pierre devant le bassin et devant le buste. D'une prise à l'autre, chaque point passe par-dessus le relief
// par la corde la plus courte, tendue une fois au départ du geste. Ni l'allure, ni le souffle, ni le réseau n'en dépendent.
import { ARC, FACES, GRIMPE, nouvelOu, surface, surfaceMax, VOIES, type Grimpeur, type OuGrimpe, type Prise, type Voie } from '@shared/arc';
import { hypot } from '@shared/maths';
import type { VueArc } from '../personnages/grimpeur';

const doux = (k: number): number => { const u = k < 0 ? 0 : k > 1 ? 1 : k; return u * u * (3 - 2 * u); };
/** Le corps, sous la prise : bassin et cuisses, puis buste et tête (m), et sa demi-largeur. */
const BASSIN = [-1.3, -0.72], BUSTE = [-0.72, 0], LARGE = 0.2, PAS = 0.1;
/** Du nu du mur à la racine du corps : la pierre du bassin, plus ceci (comme `corps` dans la règle). */
const RETRAIT = 0.3;
/** Avancée de la pierre devant une partie du corps, prise en main à `z`. */
function devant(v: Voie, s: number, z: number, partie: number[]): number {
  let m = -9; for (let b = partie[0], haut = partie[1]; b < haut + 0.01; b += 0.12) for (let a = -2; a <= 2; a++) { const d = surface(v, s + a * LARGE / 2, Math.max(0.1, z + b)); if (d > m) m = d; }
  return m;
}

/** La même, aux bords adoucis : au-delà de sa largeur et de sa hauteur, la pierre compte de moins en moins (3 m par mètre). Lue sur un quadrillage
 *  fixe du mur, elle varie sans saut quand le corps passe devant une arête. */
function devantDoux(v: Voie, s: number, z: number, partie: number[]): number {
  const z0 = z + partie[0], z1 = z + partie[1], b1 = Math.ceil((z1 + 0.5) / PAS), a1 = Math.ceil((s + 0.6) / PAS); let m = surface(v, s, Math.max(0.1, (z0 + z1) / 2));
  for (let b = Math.max(1, Math.floor((z0 - 0.5) / PAS)); b <= b1; b++) {
    // une rangée qui, au mieux, n'avancerait pas plus que ce qu'on tient déjà ne se lit pas (la pointe au changement de prise, T1430)
    const y = b * PAS, ez = Math.max(0, z0 - y, y - z1), top = Math.min(3, surfaceMax(v, y)); if (top - 3 * ez <= m) continue;
    for (let a = Math.floor((s - 0.6) / PAS); a <= a1; a++) {
      const x = a * PAS, e = 3 * (Math.max(0, Math.abs(x - s) - LARGE) + ez); if (top - e <= m) continue;
      const d = surface(v, x, y) - e; if (d > m) m = d;
    }
  }
  return m;
}

/** Ce qui entre d'un membre dans la pierre, de (`s0`, `d0`, `z0`) à (`s1`, `d1`, `z1`), chair comprise (m). */
function perce(v: Voie, s0: number, d0: number, z0: number, s1: number, d1: number, z1: number): number {
  let m = 0; for (let k = 0.2; k < 0.9; k += 0.15) m = Math.max(m, surface(v, s0 + (s1 - s0) * k, Math.max(0.1, z0 + (z1 - z0) * k)) + 0.06 - d0 - (d1 - d0) * k); return m;
}

// ------------------------------------------------------------------ place dessinée des prises
// par prise : corps, main gauche, main droite, pied gauche, pied droit, chacun (s, avancée, z) comme la règle (corps : avancée de la pierre au
// bassin), puis avancée au buste, puis (s, avancée, z) du milieu de la prise
const RELIEF = 1.6;
const BU = 15, MI = 16, NP = 19;
function placer(v: Voie, p: Prise, o: Float32Array, r: number): void {
  const m = GRIMPE.mains, met = (i: number, s: number, d: number, z: number): void => { o[r + i] = s; o[r + i + 1] = d; o[r + i + 2] = z; };
  if (p.genre === 'rebord') {
    met(0, p.s, p.d - RETRAIT, p.z); met(3, p.s - 0.27, p.d, p.z + 0.85); met(6, p.s + 0.27, p.d, p.z + 0.85); met(9, p.s - 0.11, p.d, p.z); met(12, p.s + 0.11, p.d, p.z); o[r + BU] = p.d - RETRAIT; met(MI, p.s, p.d, p.z); return;
  }
  let S = p.s, Z = p.z, C = p.s;
  if (v.groupe >= 0 && p.z > ARC.socleH + 0.5 && p.z < 18.5) {
    // pierre autour de la prise, par colonnes : 9 places de prise, 5 du corps, 5 de large ; 6 hauteurs
    const L = 17, haut = new Float32Array(6 * L), bas = new Float32Array(6 * L); let mieux = 1e9, saillie = -9;
    for (let j = 0; j < 6; j++) for (let i = 0; i < L; i++) {
      const s = p.s + (i - 8) * PAS, z = p.z + (j - 2) * PAS; let a = -9, b = -9;
      for (let k = BASSIN[0]; k < BUSTE[1] + 0.01; k += PAS) { const d = surface(v, s, z + k); if (k < BASSIN[1]) b = Math.max(b, d); else a = Math.max(a, d); }
      haut[j * L + i] = a; bas[j * L + i] = b; if (Math.abs(i - 8) < 8) saillie = Math.max(saillie, a, b);
    }
    for (let j = 0; j < 6; j++) for (let i = -4; i <= 4; i++) {
      const s = p.s + i * PAS, z = p.z + (j - 2) * PAS, g = surface(v, s - m, z), d = surface(v, s + m, z), l = Math.min(g, d);
      for (let c = -2; c <= 2; c++) {
        let a = -9, b = -9; for (let q = -2; q <= 2; q++) { const n = j * L + 8 + i + c + q; a = Math.max(a, haut[n]); b = Math.max(b, bas[n]); }
        // d'abord les bras à leur portée, ensuite au plus près de la prise de la règle
        let e = 4 * Math.max(0, a - l - 0.1) + RELIEF * (saillie - l) + Math.max(0, b - l - 0.25) + 0.5 * Math.abs(g - d) + 0.3 * hypot(i, j - 2) * PAS + 0.5 * Math.abs(c) * PAS; if (e >= mieux) continue;
        const k = s + c * PAS; e += 2 * (perce(v, k - 0.18, a + 0.16, z - 0.35, s - m, g + 0.05, z - 0.1) + perce(v, k + 0.18, a + 0.16, z - 0.35, s + m, d + 0.05, z - 0.1));
        if (e < mieux) { mieux = e; S = s; Z = z; C = k; }
      }
    }
  }
  const bassin = devant(v, C, Z, BASSIN); met(0, C, bassin, Z - GRIMPE.corps); o[r + BU] = devant(v, C, Z, BUSTE); met(MI, S, surface(v, S, Z), Z);
  met(3, S - m, surface(v, S - m, Z), Z); met(6, S + m, surface(v, S + m, Z), Z);
  for (let c = 0; c < 2; c++) {
    const s0 = C + (c ? m : -m), z0 = Math.max(0.05, Z - (c ? 1.55 : 1.3));
    if (p.levre) { met(9 + c * 3, C + (c ? 0.12 : -0.12), bassin + RETRAIT, Z - (c ? 1.75 : 1.7)); continue; }
    let mieux = 1e9; for (let i = -3; i <= 3; i++) for (let j = -2; j <= 4; j++) {
      const s = s0 + i * 0.07, z = Math.max(0.05, z0 + j * PAS), d = surface(v, s, z), e = Math.max(0, bassin - 0.1 - d) + 0.4 * hypot(i * 0.07, j * PAS) + 3 * perce(v, C + (c ? 0.1 : -0.1), bassin + 0.16, Z - 0.85, s, d + 0.15, z); if (e < mieux) { mieux = e; met(9 + c * 3, s, d, z); }
    }
  }
}
const PLACES = VOIES.map(v => { const o = new Float32Array(v.prises.length * NP); v.prises.forEach((p, i) => placer(v, p, o, i * NP)); return o; });

/** Direction vers la pierre (repère du monde, unitaire) à (`s`, `z`), adoucie sur 12 cm et jamais à plus de 50° du mur. */
function versPierre(v: Voie, s: number, z: number, o: Float64Array, r: number): void {
  const f = FACES[v.face], e = 0.06; let a = (surface(v, s + e, z) - surface(v, s - e, z)) / (2 * e), b = (surface(v, s, z + e) - surface(v, s, z - e)) / (2 * e);
  const p = hypot(a, b); if (p > 1.2) { a *= 1.2 / p; b *= 1.2 / p; }
  const n = 1 / Math.sqrt(1 + a * a + b * b); o[r] = (-f.nx + f.tx * a) * n; o[r + 1] = (-f.ny + f.ty * a) * n; o[r + 2] = b * n;
}
/** Milieu dessiné d'une prise, monde (x, y, hauteur) ; `o[r + 3..5]` : vers la pierre. */
export function priseDessinee(voie: number, i: number, o: Float64Array): void {
  const v = VOIES[voie], f = FACES[v.face], t = PLACES[voie], r = i * NP + MI, d = f.fond + t[r + 1];
  o[0] = ARC.x + f.nx * d + f.tx * t[r]; o[1] = ARC.y + f.ny * d + f.ty * t[r]; o[2] = t[r + 2]; versPierre(v, t[r], t[r + 2], o, 3);
}

// ------------------------------------------------------------------ mon corps
/** La place d'un pas, épousée : celle de la règle corrigée, distances de la racine à la pierre devant le bassin et le buste, sens des paumes. */
export interface Epouse extends OuGrimpe { ventre: number; buste: number; paumes: Float64Array }
export const nouvelEpouse = (): Epouse => ({ ...nouvelOu(), ventre: 9, buste: 9, paumes: new Float64Array(6) });
/** Avancée de chaque point tout au long du geste, tendue par-dessus la pierre : bassin, mains, pieds, buste ; `N + 1` valeurs chacun. */
const N = 24, tendu = new Float32Array(6 * (N + 1)); let cle = -1, ecarte = 0;
/** De `x` (prise de départ) à `y` (d'arrivée), au pas `w` du geste (borné à lui). */
const entre = (x: number, y: number, w: number): number => x + (y - x) * Math.max(0, Math.min(1, w / N));
function tendre(v: Voie, t: Float32Array, a: number, b: number): void {
  for (let i = 0; i < 6; i++) {
    const r = i === 5 ? 0 : i * 3, e = i === 5 ? BU : r + 1, o = i * (N + 1);
    // le point suit la ligne droite entre les deux prises : (s, z) au départ et à l'arrivée
    const sa = t[a + r], sb = t[b + r], za = t[a + r + 2], zb = t[b + r + 2];
    for (let q = 0; q <= N; q++) {
      const bord = a === b || q === 0 || q === N; let m = bord ? t[(q === N ? b : a) + e] : -9;
      if (r === 0) m = Math.max(m, devantDoux(v, entre(sa, sb, q), entre(za, zb, q) + GRIMPE.corps, i ? BUSTE : BASSIN));
      // un pas et demi avant et après : la main ou le pied est déjà passé quand l'arête arrive
      else if (!bord) for (let w = -1.5; w <= 1.5; w += 0.75) m = Math.max(m, surface(v, entre(sa, sb, q + w), entre(za, zb, q + w)) + 0.02);
      tendu[o + q] = m;
    }
    // la corde la plus courte au-dessus de la pierre, puis ses angles adoucis
    for (let q = 0; q < N;) { let k = q + 1, p = -1e9; for (let j = q + 1; j <= N; j++) { const w = (tendu[o + j] - tendu[o + q]) / (j - q); if (w >= p) { p = w; k = j; } } for (let j = q + 1; j < k; j++) tendu[o + j] = tendu[o + q] + p * (j - q); q = k; }
    for (let n = 0; n < 2; n++) for (let q = 1, av = tendu[o]; q < N; q++) { const c = tendu[o + q]; tendu[o + q] = (av + 2 * c + tendu[o + q + 1]) / 4; av = c; }
  }
}
const corde = (i: number, u: number): number => { const x = u * N, q = Math.min(N - 1, Math.floor(x)), o = i * (N + 1) + q; return tendu[o] + (tendu[o + 1] - tendu[o]) * (x - q); };
/** Part faite de `a` à `b` dans la table `t`, lue sur la place (`s`, `z`) que donne la règle entre les prises `A` et `B`. */
function fait(sa: number, za: number, sb: number, zb: number, s: number, z: number): number {
  const x = sb - sa, y = zb - za, l = x * x + y * y, u = l > 1e-6 ? ((s - sa) * x + (z - za) * y) / l : 0; return u < 0 ? 0 : u > 1 ? 1 : u;
}
/** Place d'un point selon la règle (`regle`, comme `pose` de shared/arc.ts) : ce que la correction remplace. Écrit s, avancée, z. */
const ra = new Float64Array(3), rb = new Float64Array(3);
function regle(p: Prise, i: number, o: Float64Array): void {
  const m = GRIMPE.mains, d = i % 2 ? -1 : 1;
  if (p.genre === 'rebord') { const e = i === 0 ? 0 : i < 3 ? 0.27 : 0.11; o[0] = p.s + d * e; o[1] = p.d; o[2] = p.z + (i === 1 || i === 2 ? 0.85 : 0); return; }
  if (i === 0) { o[0] = p.s; o[1] = p.corps; o[2] = p.z - GRIMPE.corps; return; }
  if (i < 3) { o[0] = p.s + d * m; o[1] = i === 1 ? p.mg : p.md; o[2] = p.z; return; }
  if (p.levre) { o[0] = p.s + d * 0.12; o[1] = p.corps; o[2] = p.z - (i === 3 ? 1.7 : 1.75); return; }
  o[0] = p.s + d * m; o[1] = i === 3 ? p.pg : p.pd; o[2] = Math.max(0.05, p.z - (i === 3 ? 1.3 : 1.55));
}
/** Chute : ce qu'il faut ajouter à l'écart de la règle (0,45 m) pour tomber devant tout ce que la pierre avance d'ici au replat. */
function large(v: Voie, g: Grimpeur): number {
  const p = g.vers >= 0 ? v.prises[g.vers] : null, z1 = p ? p.z : 0, s1 = p ? p.s : g.os; let m = 0;
  for (let q = 0; q <= 16; q++) m = Math.max(m, surface(v, g.os + (s1 - g.os) * q / 16, z1 + 0.1 + (g.oz + GRIMPE.corps - z1) * q / 16)); return Math.max(0, m + RETRAIT - Math.max(g.od, p ? p.d : 0) - 0.45);
}
/** Corrige la place `o` écrite par la règle pour le grimpeur `g`. N'alloue rien. */
export function epouser(g: Grimpeur, o: Epouse): void {
  const v = VOIES[g.voie], f = FACES[v.face], P = v.prises, t = PLACES[g.voie], ge = g.geste, approche = ge === 'approche', tombe = ge === 'tombe', mur = ge === 'main' || ge === 'saut' || ge === 'glisse' || ge === 'tient';
  const ia = approche ? g.vers : g.de, ib = g.vers < 0 || tombe ? ia : g.vers, a = ia * NP, b = ib * NP, A = P[ia], B = P[ib], c = ((g.voie * 256 + ia) * 256 + ib) * 2 + (mur ? 1 : 0);
  if (c !== cle) { cle = c; if (mur) tendre(v, t, a, b); else if (tombe) ecarte = large(v, g); }
  // part de la correction : pleine au mur, elle vient avec les mains à l'approche et s'en va avec elles en chute
  const part = approche ? doux((g.k - 0.75) / 0.25) : tombe ? 1 - doux(g.k / 0.3) : 1;
  o.ventre = o.buste = 9; let main = -9;
  for (let i = 4; i >= 0; i--) {
    const q = i === 0 ? null : i === 1 ? o.mg : i === 2 ? o.md : i === 3 ? o.pg : o.pd, x = (q ? q[0] : o.x) - ARC.x, y = (q ? q[1] : o.y) - ARC.y, r = i * 3;
    let s = x * f.tx + y * f.ty, d = x * f.nx + y * f.ny - f.fond, z = q ? q[2] : o.z;
    regle(A, i, ra); regle(B, i, rb); const u = fait(ra[0], ra[2], rb[0], rb[2], s, z), e = i ? 0 : RETRAIT;
    // ce que la règle ajoute à la ligne droite (écart du mur, élan) reste
    s += (t[a + r] + (t[b + r] - t[a + r]) * u - ra[0] - (rb[0] - ra[0]) * u) * part; z += (t[a + r + 2] + (t[b + r + 2] - t[a + r + 2]) * u - ra[2] - (rb[2] - ra[2]) * u) * part;
    d += ((mur ? corde(i, u) : t[a + r + 1] + (t[b + r + 1] - t[a + r + 1]) * u) + e - ra[1] - (rb[1] - ra[1]) * u) * part;
    if (tombe) d += ecarte * doux(g.k / 0.35) * (1 - doux((g.k - 0.75) / 0.25));
    if (i === 0) {
      let bassin = mur ? corde(0, u) : t[a + 1] + (t[b + 1] - t[a + 1]) * u, buste = mur ? corde(5, u) : t[a + BU] + (t[b + BU] - t[a + BU]) * u;
      if (mur) {
        // une main qui passe une avancée entraîne le corps
        buste = Math.max(buste, main - 0.25); bassin = Math.max(bassin, main - 0.45);
        bassin = Math.max(bassin, devantDoux(v, s, z + GRIMPE.corps, BASSIN)); buste = Math.max(buste, devantDoux(v, s, z + GRIMPE.corps, BUSTE)); d = Math.max(d, bassin + RETRAIT); }
      if (ge === 'retablit' || tombe) buste = devantDoux(v, s, z + GRIMPE.corps, BUSTE);
      if (tombe) bassin = devantDoux(v, s, z + GRIMPE.corps, BASSIN);
      if (!approche) { o.ventre = d - bassin; o.buste = d - buste; }
      // en chute, tout droit devant la pierre
      if (tombe) { const m = Math.min(o.ventre, o.buste); o.ventre += (m - o.ventre) * (1 - part); o.buste += (m - o.buste) * (1 - part); }
      o.z = z; o.x = ARC.x + f.nx * (f.fond + d) + f.tx * s; o.y = ARC.y + f.ny * (f.fond + d) + f.ty * s;
    } else {
      // une prise du saut sur place, une glissade : le point reste hors de la pierre où qu'il passe
      if (mur) d = Math.max(d, surface(v, s, z));
      if (i < 3) main = Math.max(main, d);
      q![0] = ARC.x + f.nx * (f.fond + d) + f.tx * s; q![1] = ARC.y + f.ny * (f.fond + d) + f.ty * s; q![2] = z;
      if (i < 3) versPierre(v, s, z, o.paumes, r - 3);
    }
  }
}

// ------------------------------------------------------------------ les marques et les autres joueurs
/** Avancée de la pierre à (`a` à droite, `b` en haut) du milieu d'une prise, par rapport à lui (m) : la marque s'y drape. Bornée : elle ne
 *  descend pas au fond d'un creux. */
export function avancePierre(voie: number, i: number, a: number, b: number): number {
  const v = VOIES[voie], t = PLACES[voie], r = i * NP + MI; if (v.prises[i].genre === 'rebord') return 0;
  return Math.max(-0.3, Math.min(0.3, surface(v, t[r] + a, t[r + 2] + b) - t[r + 1]));
}
/** Distance de la racine du corps à la pierre, à `l` mètres sur sa droite et à la hauteur `z`. */
const relief = (a: VueArc, l: number, z: number): number => a.roche.d - surface(VOIES[a.roche.voie], a.roche.s + l, Math.max(0.1, z));
/** La pierre devant le grimpeur `a`, racine en (`x`, `y`) sur la voie `voie`. */
export function roche(a: VueArc, voie: number, x: number, y: number): void {
  const f = FACES[VOIES[voie].face], r = a.roche; r.voie = voie; r.s = (x - ARC.x) * f.tx + (y - ARC.y) * f.ty; r.d = (x - ARC.x) * f.nx + (y - ARC.y) * f.ny - f.fond; a.relief = relief;
}
/** Un autre joueur au mur, en `p`, pieds à `haut` : la voie la plus proche dit la pierre devant lui ; aucune : rien. */
export function pierreDeLoin(a: VueArc, p: { x: number; y: number; h: number }, haut: number): void {
  const { x, y, h } = p; a.ventre = a.buste = 9; a.relief = null;
  for (let i = 0; i < VOIES.length; i++) {
    const v = VOIES[i], f = FACES[v.face]; if (Math.cos(h) * f.nx + Math.sin(h) * f.ny > -0.7 || Math.abs((x - ARC.x) * f.tx + (y - ARC.y) * f.ty - v.s0) > 4) continue;
    roche(a, i, x, y); const { s, d } = a.roche; if (d < -2 || d > 4) { a.relief = null; continue; }
    a.ventre = d - devantDoux(v, s, haut + GRIMPE.corps, BASSIN); a.buste = d - devantDoux(v, s, haut + GRIMPE.corps, BUSTE);
    // la ligne droite du réseau passe dans la pierre : son corps est dessiné devant
    const e = Math.max(0, RETRAIT - 0.04 - a.ventre, 0.12 - a.buste); if (e > 0) { a.ventre += e; a.buste += e; p.x += f.nx * e; p.y += f.ny * e; roche(a, i, p.x, p.y); } return;
  }
}
