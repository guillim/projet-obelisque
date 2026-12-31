// T394 — mur de soutènement des terrasses des Tuileries, à l'est de la place. Il se lisait comme un long mur de décor : clair d'un
// bout à l'autre, petit appareil régulier, touffes rondes à pas égal, bande nue au sommet. Tout reste dans un maillage et un
// programme (`d5-mur`) :
// - une seule section tirée le long de chaque moitié (soubassement à talus, face, corniche à cavet, balustrade) ; contreforts
//   coiffés d'un vase, pilastres minces entre eux ;
// - ce qui varie en grand est écrit dans une petite carte calculée au chargement (`carteMur`, 1024 × 128) : part de soleil
//   (ombre des feuillages, des réverbères, des contreforts), lierre, ton de la pierre (travées reprises, coulures, pièces), mousse ;
// - le détail est calculé par pixel et ramené à sa moyenne quand il passe sous le pixel : feuilles du lierre, balustres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EDGE, EDGE_LAMPS, WORLD } from '@shared/world';
import { ombreMur, PIERRE_SOLEIL_JOUR, SH } from '../soleil';
import { ombrer } from '../facades';
import { rng } from './outils';
import { sansFeuilles } from './feuillage';
import { ombreVerdure, TOUFFES } from './verdure';

/** Mur des Tuileries : hauteur sous la corniche ; corniche (épaisseur, saillie) ; contreforts et pilastres (pas, largeur, saillie :
 *  un contrefort toutes les deux positions, un pilastre entre deux) ; socle ; force des joints ; taille des blocs (`echelle` 0,66 :
 *  de 1,25 à 2,1 m sur 65 à 90 cm) ; balustrade (dessus de l'appui, plan des balustres, travée entre deux dés). */
export const MUR_TUILERIES = { haut: 4.325, chaperon: { ep: 0.45, saillie: 0.38 }, pilastre: { pas: 13, l: 1.9, saillie: 0.3, mince: 0.9, creux: 0.16 }, socle: { h: 0.72, saillie: 0.24 },
  joints: '0.30', echelle: 0.66, aplati: { prof: 1.2, haut: [1.5, 4] }, balustrade: { bas: 4.95, haut: 5.47, dessus: 5.65, plan: 0.14, travee: 3.03, pas: 0.2525 } };
/** T256 — abscisse de la face du mur côté place (l'origine de son maillage). */
export const MUR_FACE = WORLD.halfW + 0.3;
/** Longueur d'une moitié, du portail au coin de la carte. */
export const MUR_L = WORLD.halfH - EDGE.gateHalf;
/** T501 : longueur bâtie d'une moitié : le mur s'arrête où s'ouvrent les sorties est (|y| = 158). La carte garde `MUR_L`, rien n'y glisse. */
export const MUR_BATI = 158 - EDGE.gateHalf;
/** Cosinus entre la normale du mur (il regarde l'ouest) et le soleil. */
export const NL_MUR = SH.dx / Math.hypot(SH.dx, SH.dy) * Math.cos(Math.atan(1 / SH.k));
/** Hauteur de l'ombre que le chaperon porte sur le mur : sa saillie d devant un mur tourné vers l'ouest tombe de d / (k · dx). */
export function ombreChaperon(): number { return MUR_TUILERIES.chaperon.saillie / (SH.k * SH.dx); }
const PIERRE = 0xbab7ac, VASE = 0xe3e2da;

/** Positions des contreforts et des pilastres, en mètres depuis le portail : `fort` un sur deux. */
export function piliers(): { s: number; fort: boolean }[] {
  const n = Math.round(MUR_L / MUR_TUILERIES.pilastre.pas), pas = MUR_L / n;
  return Array.from({ length: n - 1 }, (_, k) => ({ s: (k + 1) * pas, fort: k % 2 === 1 }));
}

/** Section du mur : [x (0 = la face, négatif vers la place), hauteur], de bas en haut, et la couleur de la bande qui la suit. */
function section(): [number, number, number][] {
  const { haut: H, chaperon: c, socle: so, balustrade: b } = MUR_TUILERIES, D = H + c.ep, SOMBRE = ombrer(PIERRE, ombreMur(NL_MUR, PIERRE_SOLEIL_JOUR));
  return [[-so.saillie, 0, 0xb2afa4], [-so.saillie, so.h - 0.22, 0xc2bfb4], [-0.08, so.h - 0.02, 0xb8b5aa], [0, so.h, PIERRE], [0, H - ombreChaperon(), SOMBRE], [0, H, ombrer(PIERRE, [0.5, 0.5, 0.52])],
    [-c.saillie + 0.1, H + 0.17, 0xb8b7b0], [-c.saillie + 0.1, H + 0.24, 0x8d8c88], [-c.saillie, H + 0.24, 0xcbcac3], [-c.saillie, D, 0xb8b7b0],
    [0.02, D, 0xc6c5be], [0.02, b.bas, 0xb8b7b0], [b.plan, b.bas, PIERRE], [b.plan, b.haut, 0x8d8c88], [-0.04, b.haut, 0xd0cfc8], [-0.04, b.dessus, 0xd6d5ce], [0.5, b.dessus, 0]];
}
type Morceau = { g: THREE.BufferGeometry; c: number; sel?: number };
/** Bande de la section entre deux points, tirée de z0 à z1, face vers l'ouest, le dessus ou le dessous selon le sens du profil. */
function bande(x0: number, y0: number, x1: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), P = [[x0, y0, z0], [x0, y0, z1], [x1, y1, z1], [x1, y1, z0]], n = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / n, ny = (x1 - x0) / n;
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(k => P[k]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [nx, ny, 0]).flat(), 3)); return g;
}
/** Pilier saillant de `sa` sur `l` de large, de y0 à y1 : la face et ses deux flancs. */
function pilier(z: number, l: number, sa: number, y0: number, y1: number, fond = 0): THREE.BufferGeometry[] {
  const flanc = (q: number) => { const g = new THREE.PlaneGeometry(sa + fond, y1 - y0).toNonIndexed(); if (q < 0) g.rotateY(Math.PI); g.deleteAttribute('uv'); return g.translate((fond - sa) / 2, (y0 + y1) / 2, z + q * l / 2); };
  return [bande(-sa, y0, -sa, y1, z - l / 2, z + l / 2), flanc(1), flanc(-1)];
}
/** Vase de pierre : tour à sept pans, sans les pans tournés vers le jardin (T256). */
const PROFIL_VASE = [[0.25, 0], [0.1, 0.18], [0.12, 0.34], [0.35, 0.62], [0.37, 0.86], [0.27, 1.0], [0.43, 1.14], [0.34, 1.2]];
function vase(x: number, y: number, z: number): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], N = 7;
  for (let k = 0; k < N; k++) { const a0 = (k - 0.5) / N * Math.PI * 2, a1 = (k + 0.5) / N * Math.PI * 2, am = (a0 + a1) / 2; if (Math.cos(am) > 0.5) continue;
    for (let j = 0; j + 1 < PROFIL_VASE.length; j++) { const [r0, h0] = PROFIL_VASE[j], [r1, h1] = PROFIL_VASE[j + 1], q = Math.hypot(r1 - r0, h1 - h0), c = (h1 - h0) / q, ny = (r0 - r1) / q;
      const P = [[r0, h0, a0], [r1, h1, a0], [r1, h1, a1], [r0, h0, a1]].map(([r, h, a]) => [x + r * Math.cos(a), y + h, z - r * Math.sin(a)]);
      for (const i of [0, 3, 2, 0, 2, 1]) { p.push(...P[i]); n.push(Math.cos(am) * c, ny, -Math.sin(am) * c); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}

/** Le mur, les deux moitiés : position, normale, couleur et `aSoot` [salissure ; 2 pierre, 3 plan des balustres]. */
export function geometrieMur(): THREE.BufferGeometry {
  const M: Morceau[] = [], S = section(), { haut: H, chaperon: c, pilastre: pi, balustrade: b } = MUR_TUILERIES, D = H + c.ep;
  for (const sz of [-1, 1]) {
    const zb = sz * (EDGE.gateHalf + MUR_BATI), z0 = Math.min(sz * EDGE.gateHalf, zb), z1 = Math.max(sz * EDGE.gateHalf, zb);
    for (let k = 0; k + 1 < S.length; k++) M.push({ g: bande(S[k][0], S[k][1], S[k + 1][0], S[k + 1][1], z0, z1), c: S[k][2], sel: S[k][0] === b.plan && S[k + 1][0] === b.plan ? 3 : 2 });
    for (const { s, fort } of piliers()) { if (s > MUR_BATI - 3) continue; const z = sz * (EDGE.gateHalf + s);
      for (const g of pilier(z, fort ? pi.l : pi.mince, fort ? pi.saillie : pi.creux, 0, H)) M.push({ g, c: 0xc3c0b5 });
      if (!fort) continue;
      for (const g of pilier(z, 1.0, 0.14, D, b.dessus + 0.12, 0.2)) M.push({ g, c: 0xd0cfc8 });
      M.push({ g: bande(-0.14, b.dessus + 0.12, 0.66, b.dessus + 0.12, z - 0.5, z + 0.5), c: 0xd0cfc8 }, { g: vase(0.3, b.dessus + 0.12, z), c: VASE }); }
    // une pile à chaque bout : au portail du jardin et à la sortie est
    for (const s of [1.2, MUR_BATI - 1.2]) { const z = sz * (EDGE.gateHalf + s);
      for (const g of pilier(z, 2.4, 0.3, 0, 5.8, 2.1)) M.push({ g, c: 0xc3c0b6 });
      M.push({ g: bande(-0.3, 5.8, 2.1, 5.8, z - 1.2, z + 1.2), c: 0xc3c0b6 }); }
  }
  const col = new THREE.Color();
  return mergeGeometries(M.map(({ g, c: hex, sel = 2 }) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), so = new Float32Array(n * 2); col.setHex(hex);
    for (let i = 0; i < n; i++) { a.set([col.r, col.g, col.b], 3 * i); so.set([0.3, sel], 2 * i); }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aSoot', new THREE.BufferAttribute(so, 2)); return g; }))!;
}

// ---------- Carte du mur ----------
/** Taille de la carte : une moitié du mur par bande de `lignes` lignes (nord puis sud), 15 cm × 9 cm par texel. */
export const CARTE = { l: 1024, lignes: 64, haut: 5.65, garde: 1.5 } as const;
/** Lierre : [côté (1 nord, −1 sud) ; distance au portail (m) ; demi-largeur ; bas de la nappe (m du sol) ; irrégularité du bord]. Sous les
 *  grandes touffes, en nappes inégales ; loin des réverbères du mur (leur flaque de nuit est de la lumière sur la pierre) et des tags. */
export const LIERRE: readonly [number, number, number, number, number][] = [
  [1, 27, 6.2, 1.7, 1.3], [1, 63.5, 4.0, 2.6, 0.9], [1, 98, 8.0, 1.0, 1.6], [1, 134, 5.0, 2.0, 1.1], [1, 8, 2.4, 3.2, 0.6], [1, 117, 2.2, 3.0, 0.7],
  [-1, 44.8, 7.2, 1.1, 1.5], [-1, 63.5, 3.0, 2.8, 0.7], [-1, 81, 2.2, 3.1, 0.7], [-1, 96.5, 4.6, 2.2, 1.1], [-1, 117, 7.0, 1.5, 1.4], [-1, 134.4, 4.6, 2.5, 1.0], [-1, 6.5, 2.4, 3.3, 0.6]];
/** Bruit de valeur lisse sur une grille entière, déterministe. */
function bruit(seed: number): (x: number, y: number) => number {
  const r = rng(seed), T = Float32Array.from({ length: 4096 }, () => r()), at = (i: number, j: number) => T[((i & 63) + (j & 63) * 64)];
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
}
const pente = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Champ du lierre au point (s, h) du côté `c` : couvert au-dessus de 0,5 ; bord en festons, trouées près du bord seulement. */
export function champLierre(c: number, s: number, h: number, n: (x: number, y: number) => number): number {
  let f = 0;
  for (const [q, s0, dl, bas, ir] of LIERRE) { const u = (s - s0) / dl; if (q !== c || Math.abs(u) > 1.35) continue;
    const bord = bas + (MUR_TUILERIES.haut + 0.6 - bas) * Math.pow(Math.min(1, Math.abs(u)), 2.2) + (n(s * 0.9 + s0, 3) - 0.5) * 2 * ir + (n(s * 3.1, s0) - 0.5) * 0.9 * ir + (n(s * 7.3, s0 + 5) - 0.5) * 0.7 * ir;
    f = Math.max(f, 0.5 + (h - bord) * 0.55); }
  return f <= 0 ? 0 : Math.min(1, f + (n(s * 4.2, h * 0.8) - 0.5) * 0.22 * (1 - pente(0.75, 1, f)));
}
/** Octets RGBA de la carte : part de soleil, lierre, ton (128 = neutre), mousse. */
export function carteMur(): Uint8Array {
  const { l: W, lignes: R, haut: T, garde } = CARTE, d = new Uint8Array(W * R * 2 * 4), n = bruit(394), m = bruit(71), feuilles = !sansFeuilles(), P = piliers(), pi = MUR_TUILERIES.pilastre, trav = MUR_TUILERIES.balustrade.travee;
  const dn = SH.dy / SH.dx, tombe = 1 / (SH.k * SH.dx), r = rng(17), H = MUR_TUILERIES.haut;
  const lampes = EDGE_LAMPS.filter(([x, y]) => MUR_FACE - x < 4.5 && Math.abs(y) > EDGE.gateHalf + 1 && x > 0).map(([x, y]) => ({ y: y + (MUR_FACE - x) * dn, h: 5.1 - (MUR_FACE - x) * tombe }));
  for (const c of [1, -1]) {
    // travées : la plupart d'une même campagne, quelques-unes reprises (plus claires ou plus sales) ; pièces de pierre neuve
    const bornes = [0, ...P.map(p => p.s), MUR_L], ton = bornes.map(() => (r() - 0.5) * 0.16), pieces = Array.from({ length: 15 }, () => ({ s: r() * MUR_L, h: 0.9 + r() * 2.6, l: 0.6 + r() * 1.3, e: 0.33 + 0.33 * Math.floor(r() * 2), t: r() < 0.65 ? 0.1 + r() * 0.08 : -0.1 }));
    const coul = Array.from({ length: Math.ceil(MUR_L / trav) + 1 }, () => ({ L: 0.4 + 3.2 * Math.pow(r(), 2), f: 0.25 + 0.75 * r(), l: 0.12 + 0.22 * r() }));
    for (let i = 0; i < W; i++) { const s = (i + 0.5) / W * MUR_L, y = c * (EDGE.gateHalf + s), b = bornes.findIndex((q, k) => s >= q && s < (bornes[k + 1] ?? 1e9));
      const k0 = Math.round(s / trav), pied = 0.45 + 1.5 * Math.pow(n(s * 0.11, 9), 1.4) + 0.35 * n(s * 0.9, 5);
      for (let j = 0; j < R; j++) { const h = (j + 0.5 - garde) / (R - 2 * garde) * T;
        let soleil = 1, lierre = 0, t = ton[Math.min(b, ton.length - 1)] + (n(s * 0.35, h * 0.5 + 20) - 0.5) * 0.2 + (n(s * 2.7, h * 0.45 + 40) - 0.5) * 0.14 * pente(0.2, 3.4, h);
        for (const p of P) { const e = (s - p.s) * c - (p.fort ? pi.l : pi.mince) / 2, sa = p.fort ? pi.saillie : pi.creux; if (e > -0.05 && e < sa * dn + 0.1 && h < H) soleil *= 0.45;
          // angle rentrant : l'eau y descend
          const ar = Math.abs(Math.abs(s - p.s) - (p.fort ? pi.l : pi.mince) / 2 - 0.12); if (ar < 0.4) t -= 0.12 * (1 - ar / 0.4) * (0.4 + 0.6 * n(p.s, h * 0.8)); }
        const q = coul[Math.max(0, k0)], ds = Math.abs(s - k0 * trav - (q.f - 0.5) * 0.3); if (h < H) t -= 0.42 * q.f * pente(q.l * (1.6 + n(h * 2, s)), 0, ds) * pente(H - q.L - 0.6, H - q.L * 0.4, h);
        for (const p of pieces) if (Math.abs(s - p.s) < p.l && Math.abs(h - p.h) < p.e) t += p.t;
        const mousse = pente(pied + 0.5, pied * 0.35, h) * (0.55 + 0.45 * m(s * 1.4, h * 2)) + 0.5 * pente(0.55, 0.9, m(s * 0.8, h * 0.7 + 7)) * pente(H - 1.2, H, h);
        t -= 0.27 * pente(pied + 0.45, 0, h);
        for (const la of lampes) { const e = Math.abs(y - la.y); if (e < 0.6 && h < la.h) soleil *= 1 - 0.75 * (h > la.h - 0.75 ? pente(0.5, 0.2, e) : pente(0.19, 0.04, e)); }
        if (feuilles) {
          lierre = champLierre(c, s, h, n);
          // le lierre porte son ombre au nord et plus bas ; les branches qui passent le parapet, une ombre trouée de taches de soleil
          soleil *= 1 - 0.7 * pente(0.25, 0.62, champLierre(c, s - 0.18 * c, h + 0.24, n));
          soleil *= 1 - ombreVerdure(y, h) * (0.8 + 0.2 * n(s * 2, h * 2));
          let voile = 0; for (const o of TOUFFES) if (o.c === c) voile = Math.max(voile, pente(o.L * 1.15, o.L * 0.45, Math.abs(s - o.s - 0.9 * c)) * pente(5.2 - o.L * 0.42, 6 - o.L * 0.3, h + 1.2) * Math.min(1, o.L / 7));
          soleil *= 1 - 0.68 * voile * pente(0.44, 0.6, 0.65 * n(s * 1.5 + 0.4 * h, h * 1.7) + 0.35 * m(s * 3.4, h * 3.6));
        }
        const o = ((c > 0 ? 0 : R) + j) * W * 4 + i * 4;
        d[o] = Math.round(255 * Math.max(0, soleil)); d[o + 1] = Math.round(255 * lierre); d[o + 2] = Math.round(255 * Math.max(0, Math.min(1, 0.5 + t))); d[o + 3] = Math.round(255 * Math.max(0, Math.min(1, mousse))); } }
  }
  return d;
}
export function textureMur(): THREE.DataTexture {
  const t = new THREE.DataTexture(carteMur(), CARTE.l, CARTE.lignes * 2, THREE.RGBAFormat); t.name = 't394-mur';
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

// ---------- Shader ----------
/** Heure du mur : teinte du lierre (r, v, b) et part gardée des ombres que le soleil y a cuites (w). Le jour, 1 partout. */
export const HEURE_MUR = { value: new THREE.Vector4(1, 1, 1, 1) };
/** La nuit et à Noël, sous les réverbères et le ciel, il ne reste des ombres du soleil qu'un creux sous les feuillages ; la nuit, le
 *  lierre prend le bleu sombre des couronnes de la place. */
export function heureMur(h: 'jour' | 'nuit' | 'noel'): void { if (h === 'jour') HEURE_MUR.value.set(1, 1, 1, 1); else if (h === 'nuit') HEURE_MUR.value.set(0.35, 0.75, 2.6, 0.3); else HEURE_MUR.value.set(1, 1, 1, 0.4); }
const f = (x: number) => x.toFixed(4), v3 = (c: readonly number[]) => `vec3( ${c.map(f).join(', ')} )`;
/** Suite du bloc de salissure de `grimeMaterial` (qui a déjà lu `gm`) : une lecture de texture de plus, aucune boucle. */
export const GLSL_MUR = (): string => { const b = MUR_TUILERIES.balustrade, H = MUR_TUILERIES.haut, D = H + MUR_TUILERIES.chaperon.ep, { lignes: R, garde: ga, haut: T } = CARTE; return `
	  float ms = abs( vLoc.z ) - ${f(EDGE.gateHalf)};
	  vec4 mm = texture2D( murMap, vec2( ms * ${(1 / MUR_L).toFixed(7)}, ( ${f(ga)} + clamp( y * ${f(1 / T)}, 0.0, 1.0 ) * ${f(R - 2 * ga)} ) * ${(1 / (2 * R)).toFixed(7)} + ( vLoc.z > 0.0 ? 0.5 : 0.0 ) ) );
	  vec2 lq = vec2( hz + 0.35 * y, y ) * vec2( 8.0, 9.0 ), lw = fwidth( lq );
	  float bw = fwidth( ms ) * ${f(1 / b.pas)};
	  vec3 mc = diffuseColor.rgb * ( 0.4 + 1.2 * mm.b );
	  #ifndef NEIGE
	  mc = mix( mc, mc * vec3( 0.50, 0.58, 0.33 ), mm.a * clamp( 0.45 + gm.r * 0.9, 0.0, 1.0 ) );
	  #endif
	  if ( vSoot.y > 2.5 ) {                                                         // balustres : pleins et vides calculés, moyenne au loin
	    float bt = ( y - ${f(b.bas)} ) * ${f(1 / (b.haut - b.bas))}, bz = mod( ms, ${f(b.travee)} ) * ${f(1 / b.pas)}, bp = abs( fract( bz ) - 0.5 );
	    float be = 0.13 + 0.2 * smoothstep( 0.05, 0.24, bt ) * ( 1.0 - smoothstep( 0.32, 0.74, bt ) ) + 0.17 * step( 0.9, abs( bt - 0.5 ) * 2.0 );
	    float bc = bz < 1.6 ? 1.0 : mix( clamp( ( be - bp ) / max( bw, 0.02 ) + 0.5, 0.0, 1.0 ), 2.0 * be, smoothstep( 0.3, 0.7, bw ) );
	    mc = mix( vec3( 0.022, 0.032, 0.016 ), mc * ( 1.0 - 0.9 * ( bz < 1.6 ? 0.0 : bp ) ) * ( 1.0 - 0.6 * smoothstep( 0.7, 0.8, bt ) ), bc );
	  }
	  mc *= mix( ${v3(ombreMur(NL_MUR, PIERRE_SOLEIL_JOUR))}, vec3( 1.0 ), mix( 1.0, mm.r, uMur.w ) ) * ( 1.2 - 0.2 * uMur.w );
	  if ( mm.g > 0.15 && y < ${f(b.dessus + 0.02)} ) {                                                           // lierre : deux rangs de feuilles tirées par case
	    float lf = smoothstep( 0.3, 0.9, max( lw.x, lw.y ) );
	    lq += 0.42 * sin( lq.yx * vec2( 0.9, 1.15 ) + 1.3 * sin( lq * 0.37 ) );   // rangs de feuilles brisés
	    vec2 la = lq + vec2( 0.5 * mod( floor( lq.y ), 2.0 ), 0.0 ), lb = mat2( 0.62, 0.44, -0.44, 0.62 ) * lq, ia = floor( la ), ib = floor( lb );
	    vec2 lh = fract( vec2( ia.x * 0.6180 + ia.y * 0.7549, ib.x * 0.5698 + ib.y * 0.8191 ) ); lh = fract( lh * ( lh + 7.31 ) * 5.7 ); vec2 lg = fract( lh * 17.3 ) - 0.5;
	    vec2 qa = fract( la ) - 0.5 + vec2( lh.x - 0.5, lg.x ) * 0.45, qb = fract( lb ) - 0.5 + vec2( lg.y, lh.y - 0.5 ) * 0.45;
	    vec2 pa = abs( qa + qa.yx * vec2( -1.1, 1.1 ) * lg.y ) * ( 0.88 + 0.6 * lh.y ), pb = abs( qb + qb.yx * vec2( -1.1, 1.1 ) * lg.x ) * ( 0.88 + 0.6 * lh.x );
	    vec2 le = 1.0 - smoothstep( vec2( 0.26 ), vec2( 0.4 ), vec2( pa.x * 1.15 + pa.y * 0.8, pb.x * 0.8 + pb.y * 1.05 ) );
	    float lt = mix( max( le.x * ( 0.12 + 0.55 * lh.x ), le.y * ( 0.3 + 0.7 * lh.y ) * step( 0.3, lh.y ) ), 0.27, lf );
	    lt *= 0.55 + 0.9 * gm.r * ( 0.5 + mm.r );
	    float lc = smoothstep( 0.46 - 0.12 * lf, 0.54 + 0.12 * lf, mm.g + ( max( le.x, le.y ) * 0.3 - 0.17 ) * ( 1.0 - lf ) );
	    vec3 lv = mix( vec3( 0.010, 0.018, 0.006 ), vec3( 0.105, 0.150, 0.036 ), lt ) * uMur.xyz;
	    lv *= mix( vec3( 1.0 ), mix( vec3( 0.78, 0.94, 1.15 ), vec3( 1.28, 1.04, 0.7 ), lh.x ), 1.0 - lf );
	    #ifdef NEIGE                                                                 // feuilles ternes, quelques-unes brunies ; neige sur leur bord haut, en paquets, plus mince vers les pointes
	    lv = mix( vec3( 0.022, 0.030, 0.014 ), mix( vec3( 0.110, 0.125, 0.045 ), vec3( 0.140, 0.080, 0.035 ), step( 0.72, lh.y ) * ( 1.0 - lf ) ), mix( lt, 0.27, smoothstep( 0.24, 0.65, max( lw.x, lw.y ) ) ) );
	    float na = sin( hz * 2.9 + 1.6 * sin( y * 2.1 ) ) * sin( y * 4.1 + 1.7 * sin( hz * 2.3 ) + 0.9 * hz );
	    na = clamp( smoothstep( 0.5, 1.0, mm.g ) * ( 0.12 + 0.34 * smoothstep( 2.6, ${f(D)}, y ) ) + 0.05 + ( 0.32 * na + 0.16 * sin( hz * 7.7 + 2.0 * sin( y * 3.7 ) ) * sin( y * 9.1 + 1.9 * sin( hz * 5.3 ) ) ) * smoothstep( 0.5, 0.85, mm.g ), 0.0, 0.8 );
	    // la neige passe à sa moyenne, par paquets, plus tôt que les feuilles : blanc sur sombre, son grain scintillerait en marchant
	    float nw = max( lw.x, lw.y ), nd = step( le.x, le.y * step( 0.3, lh.y ) ), nb = mix( qa.y, qb.y * 0.8 + qb.x * 0.45, nd ), nh = mix( lh.x, lh.y, nd );
	    lv = mix( lv, vec3( 0.74, 0.80, 0.90 ), mix( smoothstep( -nw, 0.1 + nw, nb * 0.8 + 0.26 * nh - 0.62 + 1.35 * na ) * smoothstep( 0.0, 0.4, max( le.x, le.y ) + 1.4 * na - 0.5 ), na * 0.8, smoothstep( 0.24, 0.65, nw ) ) );
	    #endif
	    mc = mix( mc, lv, lc );
	  }
	  #ifdef NEIGE
	  mc = mix( mc, vec3( 0.80, 0.86, 0.95 ), max( smoothstep( ${f(D - 0.12)} + 0.06 * gm.r, ${f(D - 0.02)}, y ) * step( y, ${f(D + 0.01)} ), smoothstep( ${f(b.dessus - 0.1)} + 0.05 * gm.r, ${f(b.dessus - 0.02)}, y ) * step( y, ${f(b.dessus + 0.02)} ) ) );
	  #endif
	  diffuseColor.rgb = mc;`; };
