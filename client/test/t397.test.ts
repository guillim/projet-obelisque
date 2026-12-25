// T397 — des jardins et des statues qui tiennent à la caméra rapprochée : tout tronc entre dans sa couronne ; voûte à l'ombre ; marbre.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { OSM_HORSES } from '../../shared/map-data';
import { ALLURES, TREES } from '../src/decor/arbres';
import { COQUE, ECRAN } from '../src/decor/arbres-loin';
import { CADRE, ECRANS } from '../src/decor/arbres-loin-data';
import { BAS, BOIS, VOUTE } from '../src/decor/feuillage';
import { PIVOT } from '../src/decor/allure';
import { aile, FACE, groupe, marly, miroir, morceau, paire, PIEDESTAL, SOCLE } from '../src/decor/chevaux';
import { carteMarbre, COTE_MARBRE, cuireMarbre, GLSL_MARBRE, heureMarbre, INSCRIPTIONS, inscriptionDe, marbre, SOLEIL_MARBRE, soleilFigure } from '../src/decor/marbre';
import { treeWood } from '../src/saison';
import { Sculpt } from '../src/sculpture';

/** Écrans d'avant T397 (16 sommets de T392) : leur bas descendait sur la fourche peinte et coupait le tronc. */
const AVANT = [
  [3.15,7.70,2.61,8.78,2.21,9.91,1.08,10.31,0.00,10.28,-1.03,10.19,-2.10,9.80,-2.96,8.92,-4.37,7.70,-3.93,6.07,-2.92,4.78,-1.17,4.88,-0.00,3.70,1.39,4.35,3.04,4.66,4.09,6.01],
  [2.99,8.30,1.66,8.81,2.49,11.42,0.95,12.46,-0.89,12.19,-1.79,10.38,-2.58,9.42,-1.99,8.10,-1.59,7.38,-3.62,5.28,-1.88,4.89,-0.62,4.56,0.66,4.39,1.56,5.37,2.49,6.03,3.70,6.96],
  [3.16,8.66,3.42,10.51,2.04,11.51,0.32,10.98,-1.05,11.17,-1.59,9.63,-2.56,9.07,-2.02,7.90,-1.91,7.12,-3.42,4.89,-1.52,4.86,-0.36,4.04,0.93,4.64,2.49,4.67,3.70,5.72,3.18,7.39],
  [3.10,7.70,2.33,8.67,1.71,9.41,1.05,10.24,0.00,11.55,-1.64,11.65,-3.13,10.83,-3.70,9.23,-3.85,7.70,-3.35,6.31,-3.24,4.46,-1.39,4.35,-0.00,4.00,1.34,4.47,2.85,4.85,4.41,5.87],
];
interface Tronc { y: number; r: number; ton: number }
/** Profil du bois lointain : par étage de sommets, hauteur, rayon et clarté. */
const profil = (g: THREE.BufferGeometry): Tronc[] => { const p = g.attributes.position, c = g.attributes.color, e = new Map<string, number[]>();
  for (let i = 0; i < p.count; i++) { const k = p.getY(i).toFixed(1); e.set(k, [...(e.get(k) ?? []), i]); }
  return [...e.values()].map(l => { const m = (f: (i: number) => number) => l.reduce((s, i) => s + f(i), 0) / l.length, cx = m(i => p.getX(i)), cz = m(i => p.getZ(i));
    return { y: m(i => p.getY(i)), r: m(i => Math.hypot(p.getX(i) - cx, p.getZ(i) - cz)), ton: m(i => c.getX(i)) }; }).sort((a, b) => a.y - b.y); };
const lire = (T: Tronc[], y: number): Tronc => { const k = Math.max(1, T.findIndex(q => q.y >= y)), a = T[k - 1], b = T[k], t = Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y))); return { y, r: a.r + (b.r - a.r) * t, ton: a.ton + (b.ton - a.ton) * t }; };
/** Avancée de la coque devant l'axe du tronc (m, × l'échelle) au point (x, y) de l'image ; −9 hors du polygone. */
const coque = (E: readonly number[], x: number, y: number): number => { const n = E.length / 2, dx = x, dy = y - CADRE.cy; let rho = 9;
  for (let k = 0; k < n; k++) { const ax = E[2 * k], ay = E[2 * k + 1] - CADRE.cy, j = (k + 1) % n, bx = E[2 * j], by = E[2 * j + 1] - CADRE.cy, d = ax * by - bx * ay, u = (dx * by - bx * dy) / d, v = (ax * dy - dx * ay) / d; if (u >= -1e-9 && v >= -1e-9) rho = u + v; }
  return rho > 1 ? -9 : COQUE.bombe * (1 - rho) - ECRAN.recul; };
/** Où le tronc de l'arbre `i` disparaît derrière sa couronne, vu de `D` m, œil à `H` m : hauteur du modèle, ou null s'il finit à découvert. */
function entree(i: number, D: number, H: number, ecrans: readonly (readonly number[])[], T: Tronc[]): { bout: number; r: number; ton: number } | null {
  const t = TREES[i], a = ALLURES[i], cime = T[T.length - 1].y, bu = t.sc < 0.8 ? BAS * 1.25 * t.sc : BAS, pied = bu - BAS * t.sc;
  for (let m = 3.2; m < cime; m += 0.1) { const q = lire(T, m), Y = (m + (bu / t.sc + BOIS.entre - BOIS.cime) * Math.min(1, Math.max(0, (m - BOIS.fourche) / (BOIS.cime - BOIS.fourche)))) * t.sc;
    // le long du regard, du tronc vers l'œil : la coque passe-t-elle devant ?
    for (let z = q.r; z < COQUE.bombe; z += 0.12) { const y = Y + (H - Y) * z * t.sc / D, yi = BAS + ((y - pied) / t.sc - BAS) / a.dome, x = (0.08 / a.large - a.penche * (yi - PIVOT)) * (a.miroir ? -1 : 1);
      if (coque(ecrans[a.image], x, yi) >= z) return { bout: cime - m, r: q.r, ton: q.ton / lire(T, 2).ton }; } }
  return null; }
/** Le bois lointain d'avant : un pieu à quatre pans, 25 cm de rayon à la fourche, clair jusqu'en haut. */
const PIEU: Tronc[] = [{ y: 0, r: 0.36, ton: 0.62 }, { y: 3, r: 0.253, ton: 0.85 }, { y: 7.1, r: 0.07, ton: 0.5 }];
// de l'endroit où le bois lointain prend le relais à l'autre bout de la place ; œil de la caméra de jeu, à pied, au ras du sol, en voiture
const VUES = [21, 40, 90].flatMap(D => [0.6, 2.9, 3.6].map(H => [D, H] as const));

describe('T397 : tout tronc entre dans sa couronne', () => {
  const T = profil(treeWood(false));
  it('chaque arbre de la place, de partout : le tronc disparaît derrière les feuilles avant son bout, mince et déjà à l\'ombre', () => {
    expect(TREES.length).toBeGreaterThan(300); let bout = 1e9, r = 0, ton = 0;
    TREES.forEach((_, i) => { for (const [D, H] of VUES) { const e = entree(i, D, H, ECRANS, T); expect(e, `arbre ${i} à ${D} m`).not.toBeNull(); bout = Math.min(bout, e!.bout); r = Math.max(r, e!.r); ton = Math.max(ton, e!.ton); } });
    expect(bout).toBeGreaterThan(0.3); expect(r).toBeLessThan(0.12); expect(ton).toBeLessThan(0.55);   // mesuré : 0,35 m, 0,113 m, 0,51
  });
  it('témoin : avec les écrans et le pieu d\'avant, tous les troncs étaient sciés en pleine lumière, larges et clairs', () => {
    const scies = TREES.filter((_, i) => { const e = entree(i, 30, 2.9, AVANT, PIEU); return !e || e.ton > 0.7; }).length;
    expect(scies).toBe(TREES.length); expect(TREES.filter((_, i) => entree(i, 30, 2.9, AVANT, PIEU)!.r > 0.12).length).toBeGreaterThan(0.6 * TREES.length);   // mesuré : tons de 0,73 à 0,86
    // les seuls écrans d'avant suffisent à le rougir avec le tronc d'aujourd'hui
    expect(Math.max(...TREES.map((_, i) => entree(i, 30, 2.9, AVANT, T)?.r ?? 1))).toBeGreaterThan(0.14);
  });
  it('au changement de bois (21 à 25 m), même largeur et même ton sous la couronne ; pied évasé, fût qui s\'amincit', () => {
    const P = profil(treeWood(true)).filter(q => q.y < 3.05);
    for (const y of [0.5, 1.2, 1.8, 2.4]) { const a = lire(P, y), b = lire(T, y); expect(Math.abs(a.r - b.r), `rayon à ${y} m`).toBeLessThan(0.07); expect(Math.abs(a.ton / b.ton - 1), `ton à ${y} m`).toBeLessThan(0.2); }
    expect(T[0].r).toBeGreaterThan(1.15 * lire(T, 1).r); expect(T[T.length - 1].r).toBeLessThan(0.06);
  });
});

describe('T397 : la voûte est du feuillage à l\'ombre', () => {
  it('plus sombre que la coque de l\'image, qui passe devant ; à Noël, un givre sous la moitié de celui du dessous des images', () => {
    expect(VOUTE.ombre).toBeLessThan(ECRAN.ombre); expect(VOUTE.jour).toBeLessThanOrEqual(0.1); expect(VOUTE.givre[0]).toBeLessThan(VOUTE.givre[1]); expect(VOUTE.givre[1]).toBeLessThanOrEqual(0.2);
    expect(VOUTE.nettete).toBeLessThan(-1);
  });
});

describe('T397 : à Noël, la voûte vue par la tranche', () => {
  // sinus de la hauteur du regard vers le bord de la voûte (le plus haut), caméra de jeu à 2,9 m, arbre à taille entière
  const ras = (D: number, y: number, [a, b]: readonly [number, number]) => { const s = (y - 2.9) / Math.hypot(D, y - 2.9), t = Math.min(1, Math.max(0, (s - a) / (b - a))); return 1 - t * t * (3 - 2 * t); };
  it('de la chaussée (12 m et plus) : effacée, ses dents dès 5 m ; sous l\'arbre : entière et à l\'ombre ; entre les deux, un fondu en trame, sans bascule', () => {
    for (let D = 5; D <= VOUTE.liste[1]; D++) { if (D > 12) expect(ras(D, VOUTE.fond + 0.35, VOUTE.rasant), `${D} m`).toBeGreaterThan(0.95); expect(ras(D, VOUTE.bord[1], VOUTE.rasantBord), `dents, ${D} m`).toBeGreaterThan(0.95); }
    for (const D of [0, 2]) expect(ras(D, VOUTE.fond, VOUTE.rasant), `${D} m`).toBeLessThan(0.2); expect(ras(1, VOUTE.bord[1], VOUTE.rasantBord)).toBeLessThan(0.2);
    for (let D = 0; D < 25; D += 0.05) for (const [y, r] of [[VOUTE.fond, VOUTE.rasant], [VOUTE.bord[1], VOUTE.rasantBord]] as const) expect(Math.abs(ras(D + 0.05, y, r) - ras(D, y, r))).toBeLessThan(0.05);
  });
  it('sous `NEIGE` seulement : le jour et la nuit, rien ne s\'efface', () => {
    const t = readFileSync(new URL('../src/decor/feuillage.ts', import.meta.url), 'utf8') as string, i = t.indexOf('if ( hEf >'), avant = t.slice(0, i); expect(i).toBeGreaterThan(0);
    expect(avant.lastIndexOf('#ifdef NEIGE')).toBeGreaterThan(Math.max(avant.lastIndexOf('#endif'), avant.lastIndexOf('#else'))); expect(t.slice(i, t.indexOf('#else', i))).toContain('discard');
  });
});

describe('T397 : le marbre des chevaux', () => {
  const s = marly(), g = cuireMarbre(s, morceau(s, 'gros'), Math.PI / 2), A = g.attributes.marbre, P = g.attributes.position, N = g.attributes.normal;
  const moy = (f: (i: number) => boolean, k: number) => { let n = 0, t = 0; for (let i = 0; i < A.count; i++) if (f(i)) { n++; t += A.array[i * 4 + k]; } return t / n; };
  it('les creux : dessous et plis plus sales que les dos ; une figure isolée n\'en a pas', () => {
    expect(moy(i => N.getY(i) < -0.5, 0)).toBeGreaterThan(1.5 * moy(i => N.getY(i) > 0.7 && P.getY(i) > 1, 0));
    const b = new Sculpt(0xffffff); b.ell([0, 3, 0], [0.5, 0.5, 0.5]); const m = cuireMarbre(b, b.mesh(0.12), Math.PI / 2).attributes.marbre;
    let haut = 0; for (let i = 0; i < m.count; i++) haut = Math.max(haut, m.getX(i), m.getY(i), m.getZ(i)); expect(haut).toBeLessThan(0.12);
  });
  it('l\'ombre portée suit le soleil : une boule cache celle qui est derrière elle, pas l\'autre ; le pendant a la sienne', () => {
    for (const ry of [Math.PI / 2, -Math.PI / 2]) for (const pendant of [false, true]) { const L = soleilFigure(ry, pendant), b = new Sculpt(0xffffff);
      expect(Math.hypot(...L)).toBeCloseTo(1, 6); expect(L[1]).toBeCloseTo(SOLEIL_MARBRE[1], 6);
      b.ell([0, 3, 0], [0.3, 0.3, 0.3]).ell([L[0] * 1.2, 3 + L[1] * 1.2, L[2] * 1.2], [0.3, 0.3, 0.3]);
      const q = cuireMarbre(b, b.mesh(0.1), ry), a = q.attributes.marbre, p = q.attributes.position, n = q.attributes.normal, k = pendant ? 2 : 1; let dessous = 0, dessus = 0;
      for (let i = 0; i < p.count; i++) if (n.getX(i) * L[0] + n.getY(i) * L[1] + n.getZ(i) * L[2] > 0.9) { if (p.getX(i) * L[0] + (p.getY(i) - 3) * L[1] + p.getZ(i) * L[2] < 0.7) dessous = Math.max(dessous, a.array[i * 4 + k]); else dessus = Math.max(dessus, a.array[i * 4 + k]); }
      expect(dessous).toBeGreaterThan(0.9); expect(dessus).toBe(0); }
    expect(moy(() => true, 1)).toBeGreaterThan(0.03); expect(moy(() => true, 1)).toBeLessThan(0.5);
  });
  it('dans une paire : repère de face du piédestal, à l\'endroit chez le pendant aussi (l\'inscription ne se lit pas à l\'envers)', () => {
    const m = [new THREE.Matrix4(), new THREE.Matrix4().makeTranslation(20, 0, 0)], q = paire(groupe([g]), m, [false, true]), a = q.attributes.marbre, p = q.attributes.position, n = q.attributes.normal; let vus = 0;
    expect(a.itemSize).toBe(3); expect(miroir(groupe([g])).attributes.marbre.itemSize).toBe(4);
    for (let i = 0; i < a.count; i++) if (a.getZ(i) === FACE.place && n.getZ(i) > 0.99) { vus++; expect(a.getX(i)).toBeCloseTo(p.getX(i) - (p.getX(i) > 10 ? 20 : 0), 4); expect(p.getZ(i)).toBeGreaterThan(PIEDESTAL.p / 2 - 0.1); }
    expect(vus).toBeGreaterThan(8); for (let i = 0; i < a.count; i++) if (p.getY(i) > SOCLE + 0.6) expect(a.getZ(i)).toBe(0);
  });
  it('chaque socle porte son œuvre : Renommée et Mercure du côté du relevé, jamais le même texte sur les deux ailés', () => {
    const [entete, ...lignes] = (readFileSync(new URL('../../tools/map/data-details/osm_points_in.csv', import.meta.url), 'utf8') as string).split('\n'), cx = entete.split(',').indexOf('x'), cy = entete.split(',').indexOf('y');
    for (const [nom, genre] of [['La Renommée', 'LA RENOMMÉE'], ['Mercure', 'MERCURE']]) { const l = lignes.find(t => t.includes(`name=${nom} mont`))!.split(','), x = +l[cx], y = +l[cy], k = inscriptionDe(x, y), o = INSCRIPTIONS[k];
      // le socle du jeu le plus proche du point relevé, et le signe que lit le shader (z = −y)
      expect(Math.min(...OSM_HORSES.map(([hx, hy]) => Math.hypot(-hx + 1.2 - x, hy - y)))).toBeLessThan(1.5);
      expect(o.titre[0]).toBe(genre); expect([o.x, o.y]).toEqual([Math.sign(x), Math.sign(y)]); expect(l.join(',')).toContain(`year=${1702}`); expect(o.signe).toEqual(['A. COYSEVOX', 'MDCCII']); }
    expect(inscriptionDe(-109, 15)).toBe(0); expect(inscriptionDe(-109, -16)).toBe(0); expect(INSCRIPTIONS.flatMap(o => [...o.titre]).join(' ')).not.toContain('DU ROI');
    expect(GLSL_MARBRE).toContain('vMbP.x < 0.0 ? 0.0 : vMbP.z > 0.0 ? 1.0 : 2.0');
  });
  it('la texture : du contraste dans les quatre canaux, sans couture', () => {
    const d = carteMarbre(), W = COTE_MARBRE; expect(d.length).toBe(W * W * 4);
    for (let k = 0; k < 4; k++) { let t = 0, u = 0, bord = 0, dedans = 0; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const v = d[(j * W + i) * 4 + k]; t += v; u += v * v; if (!i) { bord += Math.abs(v - d[(j * W + W - 1) * 4 + k]); dedans += Math.abs(d[(j * W + 100) * 4 + k] - d[(j * W + 101) * 4 + k]); } }
      expect(Math.sqrt(u / W / W - (t / W / W) ** 2), `canal ${k}`).toBeGreaterThan(12); expect(bord, `couture ${k}`).toBeLessThan(2.5 * dedans + 300); }
  });
  it('un programme à lui, compté dans sa clé ; soleil doré le jour, neutre et presque sans ombre portée la nuit et à Noël ; neige au bord des tablettes', () => {
    expect(marbre.customProgramCacheKey()).toContain('|marbre');
    const sh = { uniforms: {} as Record<string, { value: THREE.Vector4 }>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    marbre.onBeforeCompile(sh as never, null as never); const j = () => sh.uniforms.marbreJour.value.toArray();
    expect(j()[0]).toBeGreaterThan(1.2 * j()[2]); heureMarbre('nuit'); expect(j().slice(0, 3)).toEqual([1, 1, 1]); expect(j()[3]).toBeLessThan(0.4); heureMarbre('jour');
    for (const l of [GLSL_MARBRE, 'directDiffuse *= marbreJour.xyz * mbSoleil', 'pierreNuitA']) expect(sh.fragmentShader).toContain(l);
    expect(GLSL_MARBRE.split('#ifdef NEIGE').length).toBe(2); expect(GLSL_MARBRE).not.toContain('`');
  });
  it('la cuisson tient dans le chargement : moins d\'une demi-seconde pour une figure entière', () => {
    const f = aile(), m = morceau(f, 'fin'), t = performance.now(); cuireMarbre(f, m, -Math.PI / 2); const ms = performance.now() - t; expect(ms).toBeLessThan(500);
  });
});
