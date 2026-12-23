// T92 : la toile de fond du concert (client/src/concert-fond.ts). Une affiche en triangles à couleurs de sommets : on vérifie
// qu'elle couvre toute la toile, regarde le public, reste dans son cadre, garde sa classe de matière, qu'aucune couche ne se
// recouvre elle-même et qu'elle ne porte aucun aplat
// assez clair pour saturer sous un soleil plus fort.
import { describe, expect, it } from 'vitest';
import { ONDE, TOILE, toileDeFond } from '../src/concert-fond';
import { ECRAN, ECRAN_JOUR, ECRAN_NUIT, MAT } from '../src/ornements';
import { NUIT } from '../src/decor/nuit';

const X0 = 66.5, Y = -78.146, Z0 = 1.2;
const g = toileDeFond(X0, Y, Z0), P = g.attributes.position.array as Float32Array, C = g.attributes.color.array as Float32Array, NOR = g.attributes.normal.array as Float32Array;
// T127 : l'affiche d'abord (N triangles tournés vers le public), puis le dos en molleton (tourné vers le fond de scène)
const NT = P.length / 9, N = (() => { let n = 0; while (n < NT && NOR[n * 9 + 2] < 0) n++; return n; })();
// couche d'un triangle : écart de profondeur à la toile, en pas de TOILE.pas
const couche = (t: number) => Math.round((-P[t * 9 + 2] - Y) / TOILE.pas);
const aire = (t: number) => { const i = t * 9; return ((P[i + 3] - P[i]) * (P[i + 7] - P[i + 1]) - (P[i + 4] - P[i + 1]) * (P[i + 6] - P[i])) / 2; };

describe('toile de fond du concert (T92)', () => {
  it('reste dans son cadre, en couches écartées de TOILE.pas', () => {
    let xmin = Infinity, xmax = -Infinity, zmin = Infinity, zmax = -Infinity, dmin = Infinity, dmax = -Infinity;
    for (let i = 0; i < N * 9; i += 3) { xmin = Math.min(xmin, P[i]); xmax = Math.max(xmax, P[i]); zmin = Math.min(zmin, P[i + 1]); zmax = Math.max(zmax, P[i + 1]); dmin = Math.min(dmin, -P[i + 2] - Y); dmax = Math.max(dmax, -P[i + 2] - Y); }
    expect(xmin).toBeCloseTo(X0, 4); expect(xmax).toBeCloseTo(X0 + TOILE.l, 4);
    expect(zmin).toBeCloseTo(Z0, 4); expect(zmax).toBeCloseTo(Z0 + TOILE.h, 4);
    expect(dmin).toBeCloseTo(0, 5); expect(dmax).toBeCloseTo(8 * TOILE.pas, 5);
    // 24 bits de profondeur, plan proche à 0,5 m : l'écart tient jusqu'au point de la place le plus éloigné de la scène (305 m)
    expect(TOILE.pas).toBeGreaterThan(305 ** 2 / (0.5 * 2 ** 24));
  });
  it('chaque triangle regarde le public (normale -z du rendu) et porte la classe de matière de la toile', () => {
    expect(N).toBeGreaterThan(300);
    for (let t = 0; t < N; t++) expect(aire(t)).toBeLessThan(0);
    for (let i = 3; i < C.length; i += 4) expect(C[i]).toBe(MAT.toile);
    for (let i = 0; i < NOR.length; i += 3) expect([NOR[i], NOR[i + 1], NOR[i + 2]]).toEqual([0, 0, i < N * 9 ? -1 : 1]);
    // le dos : tout le rectangle, ONDE.dos derrière l'affiche, faces tournées vers le fond de scène
    let s = 0; for (let t = N; t < NT; t++) { expect(aire(t)).toBeGreaterThan(0); s += aire(t); expect(-P[t * 9 + 2] - Y).toBeCloseTo(-ONDE.dos, 5); }
    expect(s).toBeCloseTo(TOILE.l * TOILE.h, 3);
  });
  it('la lueur couvre toute la toile, coins compris', () => {
    let s = 0; for (let t = 0; t < N; t++) if (couche(t) === 0) s -= aire(t);
    expect(s).toBeCloseTo(TOILE.l * TOILE.h, 3);
  });
  it('dans chaque couche, aucun triangle n\'en recouvre un autre (deux faces dans le même plan scintillent)', () => {
    // grille de 1 cm décalée d'une fraction quelconque (aucun point sur une arête) : chaque point est dans un triangle au plus par couche
    const G = 0.01, nu = Math.ceil(TOILE.l / G), nv = Math.ceil(TOILE.h / G), du = 0.00317, dv = 0.00719;
    const compte = Array.from({ length: 9 }, () => new Uint8Array(nu * nv));
    for (let t = 0; t < N; t++) {
      const i = t * 9, c = compte[couche(t)], ax = P[i] - X0, ay = P[i + 1] - Z0, bx = P[i + 3] - X0, by = P[i + 4] - Z0, cx = P[i + 6] - X0, cy = P[i + 7] - Z0;
      const d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      for (let v = Math.max(0, Math.floor(Math.min(ay, by, cy) / G) - 1); v <= Math.min(nv - 1, Math.ceil(Math.max(ay, by, cy) / G)); v++)
        for (let u = Math.max(0, Math.floor(Math.min(ax, bx, cx) / G) - 1); u <= Math.min(nu - 1, Math.ceil(Math.max(ax, bx, cx) / G)); u++) {
          const px = u * G + du, py = v * G + dv, w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / d, w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / d;
          if (w0 > 1e-6 && w1 > 1e-6 && 1 - w0 - w1 > 1e-6) c[v * nu + u]++;
        }
    }
    for (let k = 0; k < 9; k++) { let max = 0, pleins = 0; for (const n of compte[k]) { if (n > max) max = n; if (n) pleins++; }
      expect([k, max]).toEqual([k, 1]);
      // la couche 0 remplit la grille (aux points tombés sur une arête près, moins de 1 %)
      if (k === 0) expect(pleins / (nu * nv)).toBeGreaterThan(0.99); }
  });
  it('les neuf couches sont là : lueur, halo, soleil, toits, obélisque, trois vagues, ourlet', () => {
    const n = new Array(9).fill(0); for (let t = 0; t < N; t++) n[couche(t)]++;
    for (const k of n) expect(k).toBeGreaterThan(0);
    // les vagues vont d'un bord à l'autre
    for (const k of [5, 6, 7]) { let a = Infinity, b = -Infinity; for (let t = 0; t < N; t++) if (couche(t) === k) for (let j = 0; j < 3; j++) { a = Math.min(a, P[t * 9 + j * 3]); b = Math.max(b, P[t * 9 + j * 3]); }
      expect(a).toBeCloseTo(X0, 4); expect(b).toBeCloseTo(X0 + TOILE.l, 4); }
  });
  it('aucun aplat ne sature : luminance linéaire de chaque sommet sous 0,75, et la toile éclairée par elle-même la nuit reste sous 1', () => {
    let max = 0; for (let i = 0; i < C.length; i += 4) max = Math.max(max, 0.2126 * C[i] + 0.7152 * C[i + 1] + 0.0722 * C[i + 2]);
    expect(max).toBeLessThan(0.75); expect(max).toBeGreaterThan(0.5);
    // T127 : sur une crête de l'onde la clarté monte de ONDE.teinte au plus ; la couleur la plus claire reste sous 0,87
    // (à l'écran, vue de face sur une rafale : aucun pixel à 250 ou plus, de jour comme de nuit ; comportements.md)
    max *= 1 + ONDE.teinte;
    expect(max).toBeLessThan(0.87);
    // nuit : émission × exposition de nuit (NUIT.expo, absolue depuis T91) ; jour : la part émise reste un appoint
    const nuit = max * ECRAN_NUIT * NUIT.expo;
    expect(nuit).toBeLessThan(0.6); expect(nuit).toBeGreaterThan(0.3);
    expect(ECRAN_NUIT).toBeGreaterThan(ECRAN_JOUR * 3); expect(ECRAN.value).toBe(ECRAN_JOUR);
  });
});
