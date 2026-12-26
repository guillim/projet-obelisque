// T392 — des arbres qui ne se ressemblent pas : l'écart entre voisins, et le même arbre à tous les niveaux.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { allure, ASPECT, DOME, GLSL_DOME, GLSL_EVASE, GLSL_PORT, lireAllure, PIVOT, poserAllure } from '../src/decor/allure';
import { ALLURES, TREES } from '../src/decor/arbres';
import { RELIEF } from '../src/decor/arbres-loin';
import { ENVELOPPES } from '../src/decor/arbres-loin-data';
import { BAS, HAUT, VOUTE } from '../src/decor/feuillage';

const moy = (a: number[]) => a.reduce((p, q) => p + q, 0) / a.length, ecart = (a: number[]) => { const m = moy(a); return Math.sqrt(moy(a.map(v => (v - m) ** 2))); };
const lum = (t: readonly number[]) => 0.2126 * t[0] * 0.34 + 0.7152 * t[1] * 0.5 + 0.0722 * t[2] * 0.1;
/** Cime d'un arbre adulte (m) pour une hauteur de houppier. */
const cime = (i: number, dome: number) => BAS + (HAUT - BAS) * TREES[i].sc * dome;
const adultes = TREES.map((_, i) => i).filter(i => TREES[i].sc >= 0.8);
const paires = TREES.flatMap((t, i) => TREES.slice(i + 1).map((u, k) => [i, i + 1 + k, Math.hypot(t.x - u.x, t.y - u.y)] as const)).filter(p => p[2] < 9);
/** Avant T392 : hauteur tirée arbre par arbre, sans groupe (0,84 à 1,24). */
const avant = TREES.map(t => { const v = Math.sin(t.x * 0.731 - t.y * 1.137) * 437.585; return 0.84 + 0.4 * (v - Math.floor(v)); });
const lire = (f: string) => readFileSync(new URL(`../src/decor/${f}`, import.meta.url), 'utf8');

describe('des arbres tous différents (T392)', () => {
  it('la ligne des cimes bouge : par arbre, et surtout par groupe d\'une vingtaine de mètres, où les rangs montent ensemble', () => {
    // la cime que l'on voit est la plus haute de plusieurs rangs : on compare donc la plus haute de chaque case de 12 m
    const ligne = (h: readonly number[]) => { const c = new Map<string, number>(); for (const i of adultes) { const k = `${Math.floor(TREES[i].x / 12)},${Math.floor(TREES[i].y / 12)}`; c.set(k, Math.max(c.get(k) ?? 0, cime(i, h[i]))); } return ecart([...c.values()]); };
    const H = ALLURES.map(a => a.dome);
    expect(ecart(adultes.map(i => cime(i, H[i])))).toBeGreaterThan(1.2 * ecart(adultes.map(i => cime(i, avant[i]))));
    expect(ligne(H)).toBeGreaterThan(1.2 * ligne(avant));
    // sans agrandir la forêt : même hauteur moyenne (surface tramée)
    expect(Math.abs(moy(H) / moy(avant) - 1)).toBeLessThan(0.03);
    for (const i of adultes) { expect(H[i]).toBeGreaterThanOrEqual(DOME.min); expect(cime(i, H[i])).toBeLessThan(17); }
  });
  it('deux voisins n\'ont ni la même image dans le même sens, ni le même ton ; les quatre images servent', () => {
    expect(paires.length).toBeGreaterThan(500);
    const memes = paires.filter(([i, j]) => ALLURES[i].image === ALLURES[j].image && ALLURES[i].miroir === ALLURES[j].miroir).length;
    // huit choix pour une dizaine de voisins : un tirage au hasard en laisse un sur huit
    expect(memes / paires.length).toBeLessThan(0.06);
    for (let q = 0; q < 4; q++) expect(ALLURES.filter(a => a.image === q).length).toBeGreaterThan(TREES.length / 8);
    const dl = paires.map(([i, j]) => Math.abs(lum(ALLURES[i].ton) - lum(ALLURES[j].ton)) / lum([1, 1, 1])).sort((a, b) => a - b); expect(dl[dl.length >> 1]).toBeGreaterThan(0.1);
    // des essences différentes : le rouge sur le bleu varie du simple au double, sans que la clarté moyenne du feuillage bouge
    const rb = ALLURES.map(a => a.ton[0] / a.ton[2]).sort((a, b) => a - b); expect(rb[Math.floor(rb.length * 0.9)] / rb[Math.floor(rb.length * 0.1)]).toBeGreaterThan(1.7);
    expect(Math.abs(moy(ALLURES.map(a => lum(a.ton))) / lum([1, 1, 1]) - 1)).toBeLessThan(0.05);
  });
  it('par plages d\'essence : un voisin a plus souvent le même ton qu\'un arbre pris au loin', () => {
    const e = ALLURES.map(a => a.ton[0] / a.ton[2]), proche = moy(paires.map(([i, j]) => Math.abs(e[i] - e[j]))), loin = moy(TREES.map((_, i) => Math.abs(e[i] - e[(i * 7 + 190) % TREES.length])));
    expect(proche).toBeLessThan(0.85 * loin);
  });
  it('les feuilles ne s\'étirent pas : une couronne n\'est jamais bien plus large que haute', () => { for (const a of ALLURES) expect(a.large).toBeLessThanOrEqual(ASPECT * a.dome + 1e-9); });
  it('le même arbre à tous les niveaux : l\'allure voyage dans la matrice, que tous les nuanceurs du feuillage lisent par le même texte', () => {
    ALLURES.forEach((a, i) => { const t = TREES[i], m = new THREE.Matrix4().makeScale(t.sx, t.sc, t.sz).setPosition(t.x, 0, -t.y), nu = m.clone(), l = lireAllure(poserAllure(m, a));
      const e = new Float32Array(m.elements); expect(l.dome).toBe(a.dome); expect([e[11] % 4, Math.floor(e[11] / 4) % 2 > 0]).toEqual([a.image, a.miroir]); expect(l.image).toBe(a.image); expect(l.miroir).toBe(a.miroir);
      expect(Math.abs(l.evase - a.evase)).toBeLessThan(0.008); expect(Math.abs(l.penche - a.penche)).toBeLessThan(0.002);
      // les cases prises sont dans la dernière ligne : place et échelle intactes
      m.elements[7] = m.elements[11] = 0; expect(m.elements).toEqual(nu.elements); });
    // l'image, sa coque, le cœur, les cartes et la voûte : une seule définition de la hauteur
    for (const f of ['arbres-loin.ts', 'feuillage.ts']) { expect(lire(f).split('${GLSL_DOME}').length, f).toBe(2); expect(lire(f)).not.toContain('437.585'); }
    expect(GLSL_DOME).toContain('hh = instanceMatrix[1].w'); expect(GLSL_PORT).toContain('instanceMatrix[2].w');
    // une couleur et une matrice par arbre, données telles quelles à tous les maillages
    expect(lire('arbres.ts')).toContain('poserAllure('); expect(allure(12, 34)).toEqual(allure(12, 34));
  });
  it('le port ne bouge rien à la hauteur du bord de la voûte, qui reste dans les quatre images quel que soit le port', () => {
    expect(GLSL_EVASE).toContain(`hp.y - ${PIVOT.toFixed(4)}`); expect(PIVOT).toBeGreaterThan(VOUTE.bord[0]); expect(PIVOT).toBeLessThan(VOUTE.bord[1]);
    const large = (c: readonly number[], y: number) => { const x: number[] = []; for (let k = 0; k < c.length; k += 2) { const x1 = c[(k + 2) % c.length], y1 = c[(k + 3) % c.length]; if ((c[k + 1] > y) !== (y1 > y)) x.push(c[k] + (x1 - c[k]) * (y - c[k + 1]) / (y1 - c[k + 1])); } return [Math.min(...x), Math.max(...x)]; };
    // comme t250 (enveloppe de chaque image), mais avec l'évasement et la pente que chaque arbre a vraiment
    ENVELOPPES.forEach((c, v) => { for (const a of ALLURES.filter(q => q.image === v)) for (const y of VOUTE.bord) { const [g, d] = large(c, y), k = 1.17 * (1 + a.evase * (y - PIVOT) / 6), dx = 1.17 * a.penche * (y - PIVOT), r = VOUTE.rayon[0];
      expect(g * k + dx, `image ${v}`).toBeLessThan(-r * 0.9); expect(d * k + dx).toBeGreaterThan(r * 0.9); } });
  });
  it('dessous sombre et cime claire le jour seulement, moins près du joueur, jamais à Noël', () => {
    expect(RELIEF.haut / RELIEF.bas).toBeGreaterThan(1.6); expect(RELIEF.pres).toBeLessThan(0.6);
    const s = lire('arbres-loin.ts'), i = s.indexOf('f(RELIEF.bas)'), avantLigne = s.slice(0, i); expect(avantLigne.lastIndexOf('#ifndef NEIGE')).toBeGreaterThan(avantLigne.lastIndexOf('#endif'));
    expect(s.slice(i, i + 260)).toContain('uGainLoin');
  });
});
