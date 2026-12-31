// B886 (T580) : grilles et garde-corps de la rue de Rivoli. Les barreaux (2,2 cm) étaient moyennés par les réductions de la texture puis coupés à 0,5 :
// des tirets dès 6 m, plus rien au loin. Ils se fondent maintenant dans une matière mélangée. Le jeu entier est chargé sans navigateur (faux-page.ts).
import './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import { variante } from '../src/zones/zones';
import { charger } from './lieu/index.mjs';

const PAS = 32, CORPS = [58, 90];   // texels d'un barreau à l'autre ; lignes des barreaux droits, sans la lisse du bas
let place;
beforeAll(async () => {
  await import('../src/jeu/crochets'); const M = await import('../src/jeu/monde'); await import('../src/jeu/rendu'); place = M.scene.getObjectByName('grille-ouest');
});
/** Réductions de l'opacité, comme la carte graphique : moyennes de quatre texels. */
const reductions = t => {
  const N = [{ l: t.l, h: t.h, a: Float32Array.from({ length: t.l * t.h }, (_, i) => t.data[i * 4 + 3] / 255) }];
  while (N.at(-1).h > 1) { const p = N.at(-1), l = p.l >> 1, h = p.h >> 1, a = new Float32Array(l * h); for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) { const i = y * 2 * p.l + x * 2; a[y * l + x] = (p.a[i] + p.a[i + 1] + p.a[i + p.l] + p.a[i + p.l + 1]) / 4; } N.push({ l, h, a }); }
  return N;
};
/** Opacités des barreaux droits au niveau n, sur un tour. */
const barreaux = (N, n) => { const { l, a } = N[n], y = Math.floor((CORPS[0] + CORPS[1]) / 2 / 2 ** n); return [...a.slice(y * l, (y + 1) * l)]; };

describe.each(['rivoli', 'rohan'])('grilles de %s', nom => {
  let P, tex, mat, N;
  beforeAll(async () => { P = (await charger(nom)).paquet; tex = P.tex.find(t => t.nom === 'fer'); const d = P.mats.find(m => m.nom === 'z-fer'); mat = variante(place.material, d, new Map([['fer', {}]])); N = reductions(tex); });
  it('la matière est celle de la grille du jardin de la place : mêmes attributs, même programme, mélangée, presque sans seuil', () => {
    expect(P.mats.find(m => m.nom === 'z-fer').base).toBe('grille-fer'); expect(place.material.name).toBe('grille-fer');
    expect(mat.customProgramCacheKey()).toBe(place.material.customProgramCacheKey()); expect([mat.transparent, mat.side, mat.vertexColors]).toEqual([true, place.material.side, false]);
    expect(mat.alphaTest).toBe(0.02); expect(place.material.alphaTest).toBe(0.4);
    const F = P.mailles.filter(m => m.mat === 'z-fer'); expect(F.map(m => m.nom).sort()).toEqual([`${nom}-grille`, nom === 'rivoli' ? 'loin-rohan-fer' : 'loin-rivoli-fer'].sort());
    for (const m of F) expect(Object.keys(m.att).sort()).toEqual(Object.keys(place.geometry.attributes).sort());
  });
  it('un barreau reste à chaque réduction, puis tous donnent un ton uni ; coupés à 0,5, ils disparaissaient', () => {
    for (let n = 0; n < N.length; n++) {
      const b = barreaux(N, n), pas = Math.max(1, PAS >> n); let vus = 0, coupes = 0, k = 0;
      for (let i = 0; i + pas <= b.length; i += pas, k++) { const m = Math.max(...b.slice(i, i + pas)); if (m >= mat.alphaTest) vus++; if (m >= 0.5) coupes++; }
      expect(vus, `niveau ${n}`).toBe(k); if (n >= 4) expect(coupes, `niveau ${n}, à 0,5`).toBe(0);
      const ton = b.reduce((s, v) => s + v, 0) / b.length;
      // les bandes voisines s'y mêlent à partir du niveau 5 : le ton monte (0,19 à 0,31 au dernier niveau, 0,41 au plus sur une ligne), sans trou
      if (n <= 4) expect(ton, `ton du niveau ${n}`).toBeCloseTo(barreaux(N, 0).reduce((s, v) => s + v, 0) / 1024, 2); else { expect(ton, `ton du niveau ${n}`).toBeGreaterThan(0.19); expect(ton, `ton du niveau ${n}`).toBeLessThan(0.42); }
      if (n >= 5) expect(Math.max(...b) - Math.min(...b), `ton uni au niveau ${n}`).toBeLessThan(0.1);
    }
  });
  it('les bords de la feuille sont vides : une réduction ne tire pas de voile au-dessus des lances', () => {
    const a = N[0].a; for (const y of [0, 1, 2, 3, 156, 157, 158, 159]) expect(Math.max(...a.slice(y * 1024, (y + 1) * 1024)), `ligne ${y}`).toBe(0);
  });
  it('la clôture va du muret au bout des lances, d\'un seul tenant, et le feuillage découpé ne porte plus de fer', () => {
    const m = P.mailles.find(q => q.nom === `${nom}-grille`), p = m.att.position.a, uv = m.att.uv.a, H = new Set(); let l = 0;
    for (let i = 0; i < p.length / 3; i += 4) { const z = [0, 1, 2, 3].map(k => p[(i + k) * 3 + 1]), v = [0, 1, 2, 3].map(k => uv[(i + k) * 2 + 1] * 160); if (Math.max(...v) > 92.5 || Math.max(...z) > 3.1) continue;
      H.add(Math.min(...z).toFixed(2)).add(Math.max(...z).toFixed(2)); if (Math.min(...v) < 5) l += Math.hypot(p[i * 3] - p[i * 3 + 3], p[i * 3 + 2] - p[i * 3 + 5]) / 2; }
    expect([...H].sort()).toEqual(['0.72', '2.45', '3.00']); expect(l).toBeGreaterThan(nom === 'rivoli' ? 490 : 224);
    for (const q of P.mailles.filter(q => q.mat === 'z-ajoure')) for (let i = 1; i < q.att.uv.a.length; i += 2) expect(q.att.uv.a[i] * 352).toBeLessThanOrEqual(352);
  });
});

// B1039 : la grille basse des fossés de l'aile de Flore (lieu `galerie`), de 0,6 à 1,7 m, était restée dans le feuillage découpé.
describe('grille des fossés de Flore', () => {
  it('se fond comme celle de Rivoli, au même dessin, d\'un seul tenant', async () => {
    const P = (await charger('galerie')).paquet, R = (await charger('rivoli')).paquet, F = P.mailles.filter(m => m.mat === 'z-fer'); expect(F.map(m => m.nom)).toEqual(['galerie-grille']);
    const mat = variante(place.material, P.mats.find(m => m.nom === 'z-fer'), new Map([['fer', {}]])); expect([mat.transparent, mat.alphaTest]).toEqual([true, 0.02]);
    expect(Buffer.from(P.tex.find(t => t.nom === 'fer').data).equals(Buffer.from(R.tex.find(t => t.nom === 'fer').data))).toBe(true);
    const p = F[0].att.position.a, H = new Set(), X = []; for (let i = 0; i < p.length; i += 3) H.add(p[i + 1].toFixed(2)); expect([...H].sort()).toEqual(['0.60', '1.15', '1.70']);
    for (let i = 0; i < p.length / 3; i += 4) { const x = [0, 1, 2, 3].map(k => p[(i + k) * 3]); X.push([Math.min(...x), Math.max(...x)]); }
    X.sort((a, b) => a[0] - b[0]); let bout = X[0][1]; for (const [a, b] of X) { expect(a, `trou à x ${bout.toFixed(1)}`).toBeLessThan(bout + 0.05); bout = Math.max(bout, b); } expect(bout - X[0][0]).toBeGreaterThan(60);
  });
  it('ni `quai` ni `galerie` ne gardent de fer dans le feuillage découpé', async () => {
    // `galerie` : la feuille n'a plus que ses bandes de verdure ; `quai` : la sienne en a encore, mais rien n'est posé plus bas que la haie de la terrasse
    const G = (await charger('galerie')).paquet, Q = (await charger('quai')).paquet;
    expect(G.tex.find(t => t.nom === 'atlas').h).toBe(352);
    for (const m of Q.mailles.filter(m => m.mat === 'z-ajoure')) { let bas = 9; for (let i = 1; i < m.att.position.a.length; i += 3) bas = Math.min(bas, m.att.position.a[i]); expect(bas, m.nom).toBeGreaterThan(3); }
  });
});

// B909 : les arceaux des pelouses du jardin (31 cm d'entraxe, tube de 3 cm), crénelés puis en tirets sur la feuille coupée des feuillages.
describe('arceaux des pelouses des Tuileries', () => {
  let P, F;
  beforeAll(async () => { P = (await charger('tuileries')).paquet; F = P.mailles.filter(m => m.mat === 'z-fer'); });
  it('se fondent : à chaque réduction chaque arceau reste au-dessus du seuil, bords haut et bas vides', () => {
    expect(F.map(m => m.nom)).toEqual(['tuileries-arceaux']); expect(Object.keys(F[0].att).sort()).toEqual(Object.keys(place.geometry.attributes).sort());
    const mat = variante(place.material, P.mats.find(m => m.nom === 'z-fer'), new Map([['fer', {}]])); expect([mat.transparent, mat.alphaTest]).toEqual([true, 0.02]);
    const N = reductions(P.tex.find(t => t.nom === 'fer')); expect([N[0].l, N[0].h]).toEqual([256, 64]);
    for (const y of [0, 1, 62, 63]) expect(Math.max(...N[0].a.slice(y * 256, (y + 1) * 256)), `ligne ${y}`).toBe(0);
    // à mi-hauteur : quatre arceaux par tour, puis un ton uni
    for (let n = 0; n < N.length; n++) {
      const { l, h, a } = N[n], y = h >> 1, b = [...a.slice(y * l, (y + 1) * l)], pas = Math.max(1, 64 >> n);
      for (let i = 0; i < l; i += pas) expect(Math.max(...b.slice(i, i + pas)), `niveau ${n}, texel ${i}`).toBeGreaterThan(5 * mat.alphaTest);
    }
  });
  it('bordent les pelouses sur les deux faces, de 0 à 32 cm, et le feuillage découpé n\'en porte plus', () => {
    const p = F[0].att.position.a, n = F[0].att.normal.a, uv = F[0].att.uv.a, faces = new Map();
    for (let i = 0; i < p.length / 3; i += 4) {
      const K = [0, 1, 2, 3].map(k => i + k), X = K.map(k => p[k * 3]), Y = K.map(k => p[k * 3 + 1]), Z = K.map(k => p[k * 3 + 2]), U = K.map(k => uv[k * 2]); expect(Math.min(...Y)).toBe(0); expect(Math.max(...Y)).toBeCloseTo(0.32, 2);
      const L = Math.hypot(Math.max(...X) - Math.min(...X), Math.max(...Z) - Math.min(...Z)); expect((Math.max(...U) - Math.min(...U)) * 1.25, `pas des arceaux du pan ${i / 4}`).toBeCloseTo(L, 1);
      const c = `${Math.min(...X).toFixed(1)} ${Math.min(...Z).toFixed(1)} ${L.toFixed(1)}`; faces.set(c, [...(faces.get(c) ?? []), [n[i * 3], n[i * 3 + 2]]]);
    }
    expect(faces.size).toBe(98);
    for (const [c, f] of faces) { expect(f.length, c).toBe(2); expect(f[0][0] * f[1][0] + f[0][1] * f[1][1], c).toBeCloseTo(-1, 2); }
    // bande des arceaux de la feuille des feuillages : lignes 992 à 1024 sur 1536
    for (const m of P.mailles.filter(m => m.mat === 'z-ajoure')) { let k = 0; for (let i = 1; i < m.att.uv.a.length; i += 2) { const y = m.att.uv.a[i] * 1536; if (y > 994 && y < 1022) k++; } expect(k, m.nom).toBe(0); }
  });
});

// B1055 : le ciel que reflètent les bassins est un cylindre enterré autour d'eux ; son bord haut, à zéro tout rond, perçait le sol en pointillé blanc.
it.each(['tuileries', 'carrousel', 'louvre'])('%s : aucun reflet enterré ne monte au ras du sol', async nom => {
  const { mailles } = (await charger(nom)).paquet, fautes = []; let enterres = 0;
  for (const m of mailles.filter(q => q.att.color && q.att.uv)) for (let i = 0, p = m.att.position.a; m.idx && i < m.idx.length; i += 3) {
    const y = [0, 1, 2].map(k => p[m.idx[i + k] * 3 + 1]), haut = Math.max(...y); if (Math.min(...y) > -5 || haut > 0.05) continue;
    enterres++; if (haut > -0.05) fautes.push(m.nom);
  }
  expect(enterres).toBeGreaterThan(20); expect(fautes).toEqual([]);
});
// B1054 : les arceaux ont quitté le feuillage du jardin (B909) ; la copie que porte `carrousel` doit les garder, sur la bande `arceaux` de sa feuille.
it('carrousel : le jardin vu porte fermée garde ses arceaux', async () => {
  const P = (await charger('carrousel')).paquet, m = P.mailles.find(q => q.nom === 'repli-feuillage'), p = m.att.position.a, uv = m.att.uv.a; let n = 0;
  for (let i = 0; i < m.idx.length; i += 3) { const t = [0, 1, 2].map(k => m.idx[i + k]), Y = t.map(j => p[j * 3 + 1]); if (t.every(j => { const v = uv[j * 2 + 1] * 1216; return v >= 927 && v <= 961; }) && Math.max(...Y) < 0.5) n++; }
  expect(n).toBeGreaterThan(40);
});
