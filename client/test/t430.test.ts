// T430 : ciels de nuit et de Noël (decor/ciel-nuit.ts), feux de croisement au sol, reflets sur la glace (decor/sol-nuit.ts), bannières
// lisibles des deux côtés (decor/festival.ts). Sans navigateur : les octets envoyés à la carte graphique sont relus.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { CIEL_NOEL, CIEL_NUIT, LUNE, peindreCiel, TOILE, type Ciel } from '../src/decor/ciel-nuit';
import { debutPhares, DEUX, eclairsPhares, PHARES, pharesDeNuit, phareVoiture, poserPhares, UN } from '../src/decor/phares';
import { ECLAIRS_U } from '../src/decor/eclairs';
import { WORLD } from '@shared/world';
import { BANDE, CALME_GLSL, CROISEMENT, lampesDeGlace, lampesDuSol, peindreSol, SOL_NUIT_GLSL, SOL_NUIT_U, solDeNuit } from '../src/decor/sol-nuit';
import nuitSource from '../src/decor/nuit.ts?raw';
import noelSource from '../src/decor/noel.ts?raw';
import festivalSource from '../src/decor/festival.ts?raw';
import voituresSource from '../src/cars.ts?raw';
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) });

const L = TOILE.l, H = TOILE.h;
const peint = (c: Ciel) => { const it = peindreCiel(c); let r = it.next(), n = 0; while (!r.done) { n++; r = it.next(); } return { px: r.value.tex.image.data as unknown as Uint8Array, tex: r.value.tex, morceaux: n }; };
const lum = (px: Uint8Array, x: number, y: number) => { const o = (y * L + (x + L) % L) * 4; return 0.3 * px[o] + 0.59 * px[o + 1] + 0.11 * px[o + 2]; };
/** Étoiles entre deux hauteurs (°) : maxima locaux nettement au-dessus de leur voisinage à 3 points, hors de la lune. */
const etoiles = (px: Uint8Array, e0: number, e1: number) => { const out: { v: number; large: number; x: number; y: number }[] = [];
  for (let y = Math.max(4, Math.ceil(e0 / 90 * H)); y < Math.min(H - 4, e1 / 90 * H); y++) for (let x = 0; x < L; x++) {
    if (Math.abs(x / L - LUNE.u) < 0.02 && Math.abs(y / H * 90 - LUNE.e) < 3) continue;
    const v = lum(px, x, y); if (v <= lum(px, x - 1, y) || v < lum(px, x + 1, y) || v < lum(px, x, y - 1) || v < lum(px, x, y + 1)) continue;
    const f = (lum(px, x - 3, y) + lum(px, x + 3, y) + lum(px, x, y - 3) + lum(px, x, y + 3)) / 4; if (v - f < 12) continue;
    let large = 0; for (let k = -3; k <= 3; k++) if (lum(px, x + k, y) - f > (v - f) / 2) large++;
    out.push({ v: v - f, large, x, y }); }
  return out; };

describe.each([['nuit', CIEL_NUIT], ['noel', CIEL_NOEL]] as const)('T430 : le ciel, %s', (_nom, reglages) => {
  let c: ReturnType<typeof peint>; beforeAll(() => { c = peint(reglages); });
  it('des étoiles d\'un point, presque toutes faibles, une poignée de vives', () => {
    const l = etoiles(c.px, 20, 45); expect(l.length).toBeGreaterThan(300);
    // une étoile de deux points et plus de large, c'était la neige d'avant
    expect(l.filter(s => s.large <= 2).length / l.length).toBeGreaterThan(0.95);
    const v = l.map(s => s.v).sort((a, b) => a - b), q = (k: number) => v[Math.floor(k * (v.length - 1))];
    expect(q(0.5)).toBeLessThan(60); expect(q(0.995)).toBeGreaterThan(2.5 * q(0.5)); expect(v.filter(x => x > 130).length / v.length).toBeLessThan(0.1);
  });
  it('noyées vers l\'horizon par la lueur de la ville', () => {
    // plus de trois points de large : un bord de nuage, pas une étoile
    const bas = etoiles(c.px, 0, reglages.etoiles.nait).filter(s => s.large <= 2).length, dens = (a: number, b: number) => etoiles(c.px, a, b).filter(s => s.large <= 2).length / (Math.sin(b * Math.PI / 180) - Math.sin(a * Math.PI / 180));
    expect(bas).toBeLessThan(3); expect(dens(3, 9)).toBeLessThan(dens(25, 40) / 2);
  });
  it('quelques-unes colorées', () => {
    const chaudes = etoiles(c.px, 25, 60).filter(s => s.v > 50).map(s => { const o = (s.y * L + s.x) * 4; return c.px[o] / Math.max(1, c.px[o + 2]); });
    expect(chaudes.filter(r => r > 1.15).length).toBeGreaterThan(3); expect(chaudes.filter(r => r < 0.95).length).toBeGreaterThan(3);
  });
  it('aucune marche dans le noir : le grain mêle deux niveaux voisins là où le dégradé tiendrait un aplat', () => {
    let aplats = 0, n = 0;
    for (let y = 240; y < 480; y += 6) for (let x = 0; x < L - 32; x += 40) { const s = new Set<number>(); for (let k = 0; k < 32; k++) s.add(c.px[(y * L + x + k) * 4 + 2]); n++; if (s.size === 1) aplats++; }
    expect(aplats / n).toBeLessThan(0.01);
  });
  it('sans couture au nord-est, rangée de l\'horizon en bas, construit par petits morceaux', () => {
    let saut = 0, courant = 0; for (let y = 5; y < 80; y++) { saut += Math.abs(lum(c.px, 0, y) - lum(c.px, L - 1, y)); courant += Math.abs(lum(c.px, 900, y) - lum(c.px, 901, y)); }
    expect(saut).toBeLessThan(2 * courant + 40); expect(lum(c.px, 700, 1)).toBeGreaterThan(lum(c.px, 700, 400)); expect(c.morceaux).toBeGreaterThan(60);
    expect([c.tex.repeat.y, c.tex.offset.y, c.tex.generateMipmaps, c.tex.image.width, c.tex.image.height]).toEqual([2, -1, true, 2048, 512]);
  });
  it('des nuages éclairés par-dessous : à 8° de hauteur le ciel varie d\'un bord à l\'autre', () => {
    const y = Math.round(8 / 90 * H), v = Array.from({ length: 200 }, (_, k) => (lum(c.px, k * 10, y) + lum(c.px, k * 10 + 1, y) + lum(c.px, k * 10 + 2, y)) / 3), m = v.reduce((a, b) => a + b, 0) / v.length;
    expect(Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length)).toBeGreaterThan(5);
  });
});
it('T430 : les deux mondes prennent ces ciels', () => { expect(nuitSource).toContain('peindreCiel(CIEL_NUIT)'); expect(noelSource).toContain('peindreCiel(CIEL_NOEL)'); });
it('T430 : l\'aurore ne se lit qu\'à Noël, verte, sans colonne dure', () => {
  const c = peint(CIEL_NOEL), n = peint({ ...CIEL_NOEL, aurores: [] }), y = Math.round(18 / 90 * H); let vert = 0, dur = 0;
  for (let x = Math.round(0.45 * L); x < 0.75 * L; x++) { const o = (y * L + x) * 4; vert = Math.max(vert, c.px[o + 1] - n.px[o + 1]); const d = (k: number) => c.px[o + k * 4 + 1] - n.px[o + k * 4 + 1]; dur = Math.max(dur, Math.abs(d(1) - d(0))); }
  expect(vert).toBeGreaterThan(50); expect(dur).toBeLessThan(vert / 4);
});

const cam = new THREE.PerspectiveCamera(50, 667 / 297, 0.1, 1000), scene = new THREE.Scene(), N = Math.PI / 2;
const viser = (x: number, y: number) => { cam.position.set(x, 2.95, -y); cam.lookAt(x, 1.2, -(y + 10)); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); poserPhares(cam.position); peindreSol(cam); };
const lu = (av: number, cote: number): number[] => { const d = (SOL_NUIT_U.uSolBande.value as THREE.DataTexture).image.data as Uint8Array, k = SOL_NUIT_U.uSolVue.value.z;
  const i = Math.floor((0.5 + k * cote / av) * BANDE.n), j = Math.floor(BANDE.s0 / (av + BANDE.s0) * BANDE.m), o = (j * BANDE.n + i) * 4; return [0, 1, 2, 3].map(c => (d[o + c] / 255) ** 2); };
const rouler = (l: readonly (readonly [number, number, number, number, number])[]) => { for (let k = 0; k < 60; k++) { debutPhares(); for (const [i, x, y, h, g] of l) phareVoiture(i, x, y, h, g, 2.2, 0.7, -2.2, 0.7, true, 5, false, 0, 1, 1 / 60); } };
beforeEach(() => { pharesDeNuit(false); pharesDeNuit(true, scene); lampesDuSol([]); lampesDeGlace([]); solDeNuit('nuit'); debutPhares(); poserPhares(cam.position); });

describe('T430 : mes phares, vus de derrière la voiture', () => {
  it('une nappe forte devant le capot, un bord franc, une fin nette, plus loin à droite', () => {
    rouler([[0, 0, -50, N, DEUX]]); viser(0, -57.5);
    const f = (d: number, c = 0) => lu(d + 9.7, c)[3];
    expect(f(6)).toBeGreaterThan(0.75); expect(f(16)).toBeGreaterThan(0.45); expect(f(6, 9)).toBeLessThan(f(6) / 15);
    // coupure : de plus de la moitié à moins du cinquième en 10 m
    expect(f(24)).toBeGreaterThan(0.2); expect(f(CROISEMENT.coupe + CROISEMENT.fin + 8)).toBeLessThan(f(24) / 5);
    expect(f(30, 7)).toBeGreaterThan(1.5 * f(30, -7));
  });
  it('la même lumière à chaque image quand la voiture et la caméra avancent ensemble', () => {
    let avant = -1, pire = 0; for (let k = 0; k < 40; k++) { const y = -50 + k * 0.1; rouler([[0, 0, y, N, DEUX]]); viser(0, y - 7.5); const v = lu(16, 0)[3]; if (avant >= 0) pire = Math.max(pire, Math.abs(v - avant)); avant = v; } expect(pire).toBeLessThan(0.01);
  });
  it('une voiture qui passe derrière l\'œil s\'atténue, sans saut', () => {
    const v: number[] = []; for (let y = -54; y > -75; y -= 0.2) { rouler([[0, -62, y, N, DEUX]]); viser(-66, -60); let s = 0; for (let f = 14; f < 22; f += 2) s += lu(f, 4)[3]; v.push(s / 4); }
    let pire = 0; for (let k = 1; k < v.length; k++) pire = Math.max(pire, Math.abs(v[k] - v[k - 1])); expect(pire).toBeLessThan(0.08); expect(v[v.length - 1]).toBeGreaterThan(0.02); expect(v[v.length - 1]).toBeLessThan(Math.max(...v) * 0.35);
  });
  it('une voiture devant coupe la lumière derrière elle ; sans elle, ou à côté, non', () => {
    rouler([[0, 0, -50, N, DEUX]]); viser(0, -57.5); const libre = lu(27, 0)[3];
    rouler([[0, 0, -50, N, DEUX], [1, 0, -40, N, DEUX]]); eclairsPhares(); viser(0, -57.5); const l = eclairsPhares().l[0]; expect(l.nc).toBe(1);
    // la seconde éteinte : on ne lit que la première
    PHARES.loin = 100; const e = eclairsPhares(); e.n = 1; peindreSol(cam); expect(lu(27, 0)[3]).toBeLessThan(libre / 3); expect(lu(14, 0)[3]).toBeGreaterThan(0.6);
    rouler([[0, 0, -50, N, DEUX], [1, 9, -40, N, DEUX]]); viser(0, -57.5); expect(eclairsPhares().l[0].nc).toBe(0);
    rouler([[0, 0, -50, N, DEUX], [1, 0, -400, N, UN]]);
  });
  it('dans la nappe, la pente des dalles ne déplace plus la lumière (ni damier ni barres) ; loin d\'elle, les reflets restent cassés', () => {
    // le texte du nuanceur, exécuté : `calme` au point (x, y) de la place
    const js = CALME_GLSL.replace('float calme = 1.0; vec2 solP = ( vMapUv - 0.5 ) * vec2( ', 'let calme = 1; const E = [ ').replace(' );\n', ' ], S = [ ( u - 0.5 ) * E[0], ( v - 0.5 ) * E[1] ];\n').replace('int i', 'let i').replace('i >= uSolPhN', 'i >= n')
      .replace('vec2 pd = solP - uSolPh[ i ].xz, pa = uSolPhD[ i ].xy; float px = dot( pd, pa ), pl', 'const pd = { x: S[0] - P[ i ].x, y: S[1] - P[ i ].z }, pa = D[ i ], px = pd.x * pa.x + pd.y * pa.y, pl').replace('uSolPh[ i ].w', 'P[ i ].w');
    const f = new Function('u', 'v', 'P', 'D', 'n', 'abs', 'max', 'clamp', js + '\nreturn calme;') as (...a: unknown[]) => number;
    const calme = (x: number, y: number) => f(0.5 + x / (2 * WORLD.halfW), 0.5 + y / (2 * WORLD.halfH), ECLAIRS_U.uPhares.value, ECLAIRS_U.uPharesD.value, ECLAIRS_U.uPharesN.value, Math.abs, Math.max, (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)));
    rouler([[0, -62, -50, N, DEUX]]); viser(-62, -57.5);
    // partout où la bande porte une lumière de phare sensible, le point lu ne bouge pas, ou d'autant moins qu'elle est forte
    let vus = 0; for (let av = 6; av < 45; av += 1) for (let c = -14; c <= 14; c += 0.5) { const v = lu(av, c)[3]; if (v < 0.03) continue; vus++; expect(v * calme(-62 + c, -57.5 + av), `${av} ${c}`).toBeLessThan(0.03); if (v > 0.15) expect(calme(-62 + c, -57.5 + av), `${av} ${c}`).toBeLessThan(0.02); }
    expect(vus).toBeGreaterThan(200);
    expect(calme(-62, -56)).toBe(1); expect(calme(-42, -40)).toBe(1); expect(calme(-62, 20)).toBe(1);
    // aucun saut du calme au tour de la nappe
    for (let x = -30; x < 30; x += 0.2) expect(Math.abs(calme(-62 + x, -38) - calme(-62 + x + 0.2, -38))).toBeLessThan(0.08);
    pharesDeNuit(false); expect(calme(-62, -40)).toBe(1);
    // le reflet garde sa cassure, la nappe n'a plus de gain par dalle, et les pierres claires en rendent moins
    const nuit = SOL_NUIT_GLSL.slice(SOL_NUIT_GLSL.indexOf('#else')); expect(nuit).toContain('uSolVue.xy ) * net * calme;'); expect(nuit).toContain('normal.x * 0.5 * net * calme'); expect(nuit).not.toContain('1.0 + penche'); expect(nuit.match(/texture2D/g)!.length).toBe(2);
    expect(CROISEMENT.clair).toBeGreaterThan(0.5);
  });
  it('la monoplace a ses phares ; de jour, rien', () => {
    expect(voituresSource).toContain('genre = models[i] === 3 ? UN : DEUX'); expect(voituresSource).toContain('hx: 2.3, hy: 0.36, hz: 0.6');
    pharesDeNuit(false); solDeNuit(null); expect(PHARES.nuit).toBe(false); expect(SOL_NUIT_U.uSolNuit.value.toArray()).toEqual([0, 0, 0, 0]);
  });
});

describe('T430 : la glace de Noël', () => {
  it('phares et bloc du sol allumés dans les deux mondes ; la glace reflète, la neige presque pas', () => {
    expect(nuitSource).toContain('pharesDeNuit(L !== null, scene);'); expect(nuitSource).toContain("solDeNuit(L === NUIT ? 'nuit' : L ? 'noel' : null);");
    solDeNuit('noel'); const v = SOL_NUIT_U.uSolNuit.value; expect(v.x).toBe(0); expect(v.w).toBe(1); expect(v.y).toBeGreaterThan(0); expect(v.z).toBeGreaterThan(0);
    const g = SOL_NUIT_GLSL.slice(SOL_NUIT_GLSL.indexOf('#ifdef NEIGE'), SOL_NUIT_GLSL.indexOf('#else')); expect(g).toContain('( 1.0 - 0.94 * gNe )'); expect(g.match(/texture2D/g)!.length).toBe(1);
  });
  it('un trait chaud sous chaque source de Noël, aucune lampe du festival', () => {
    lampesDuSol([{ x: 0, y: 8, z: -30, r: 11 }]); solDeNuit('noel'); viser(0, 0); expect(lu(9, 0)[0]).toBe(0);
    lampesDeGlace([{ x: 0, h: 8, z: -30, l: 0.25, k: 1.1 }]); viser(0, 0); const a = lu(9, 0); expect(a[0]).toBeGreaterThan(0.03); expect(a[0]).toBeGreaterThan(3 * a[2]); expect(lu(9, 5)[0]).toBeLessThan(a[0] / 8);
    solDeNuit('nuit'); lampesDuSol([]); viser(8, 20); expect(lu(9, 0)[0]).toBeLessThan(a[0]);
    expect(noelSource).toContain('lampesDeGlace([');
  });
});

it('T430 : la bannière du festival porte son texte sur ses deux faces', () => {
  expect(festivalSource).toMatch(/const dos = texte\(ANNONCE, 0\.045, 3\.55, -1\.3, 0\.026\); for \(const \[g\] of dos\) g\.rotateY\(Math\.PI\);\n\s+return \{ corps, lum: \[\.\.\.texte\(ANNONCE, 0\.045, 3\.55, 1\.3, 0\.026\), \.\.\.dos\] \};/);
});
