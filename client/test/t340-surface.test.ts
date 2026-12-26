// T340 (B641) : les attitudes gardées jusqu'à la caméra (bras croisés, main au menton, mains dans le dos, main à la bretelle, mains sur
// les hanches) et les gestes de celui qui parle, contre la SURFACE du corps : sur les cinq corps du paquet, le maillage affiché est
// déplacé avec ses quatre os par sommet (peau-calin.ts) et l'on mesure à quelle profondeur la peau des avant-bras et des mains entre
// dans le tronc, la tête et les jambes (nombre d'enroulement, maillage sans les bras). Témoin tiré de la même scène : les bras pendants
// de l'appui. T340_MESURE=1 affiche les chiffres sans juger. Aucun navigateur.
import { beforeAll, describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { peau, profondeur, type Corps } from './peau-calin';
import { ATTITUDES } from '../src/personnages/attitudes';
import { maintienDe } from '../src/personnages/foule';
import type { Pose } from '../src/personnages/couche';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const MESURE = !!process.env.T340_MESURE, dire = (...a: unknown[]) => { if (MESURE) process.stderr.write('T340 ' + a.join(' ') + '\n'); };
const BRAS = new Set([7, 8, 9, 11, 12, 13]), AVANT = [8, 12], MAINS = [9, 13];
let b: Banc;
type Soi = Corps & { ma: number[][] };
/** Corps affiché de la personne i : triangles sans les bras (haut du bras, avant-bras, main), sommets des avant-bras et des mains. */
function lire(i: number): Soi {
  const { pos, bi, bw } = b.P.maillage(i), nv = pos.length / 3, dom = new Uint8Array(nv), av: number[][] = [[], []], ma: number[][] = [[], []], tri: number[] = [];
  for (let s = 0; s < nv; s++) { let m = 0; for (let j = 0; j < 4; j++) if (bw[s * 4 + j] > m) { m = bw[s * 4 + j]; dom[s] = bi[s * 4 + j]; } }
  b.S.traverse(o => { const me = o as THREE.Mesh; if (tri.length || !me.isMesh || me.geometry.getAttribute('position')?.array !== pos) return;
    const x = me.geometry.index!.array, R = me.geometry.drawRange, fin = Math.min(x.length, R.start + R.count); for (let k = R.start; k < fin; k += 3) if (![x[k], x[k + 1], x[k + 2]].some(v => BRAS.has(dom[v]))) tri.push(x[k], x[k + 1], x[k + 2]); });
  const vus = new Set<string>();
  for (let s = 0; s < nv; s++) for (const e of [0, 1]) for (const [L, O] of [[av, AVANT], [ma, MAINS]] as const) if (dom[s] === O[e]) { const k = [0, 1, 2].map(a => Math.round(pos[s * 3 + a] * 100)).join(); if (!vus.has(k)) { vus.add(k); L[e].push(s); } }
  return { pos, bi, bw, dom, R: b.P.gabarit(i)!.R, tri: Uint32Array.from(tri), av, ma, i, m: new Float32Array(pos.length) };
}
/** Pose la personne i une seconde, puis rend la plus grande profondeur (m) de ses avant-bras et de ses mains dans son propre corps. */
function fond(C: Soi, o: Partial<Pose>): [number, number] {
  let t = 50 + C.i; for (let k = 0; k < 60; k++) { t += 1 / 60; b.P.probe(C.i); b.P.pose(C.i, { x: 0, y: 0, h: 0, phase: 0, speed: 0, loin: true, attitudeE: 1, ...o }, t); }
  peau(C, b.J, 0, 0, 0); const r: [number, number] = [0, 0];
  [C.av, C.ma].forEach((L, q) => { for (const e of [0, 1]) for (const v of L[e]) r[q] = Math.max(r[q], profondeur(C.m[v * 3], C.m[v * 3 + 1], C.m[v * 3 + 2], C)[0]); });
  return r;
}
const cm = (x: number) => (100 * x).toFixed(1);
beforeAll(async () => { b = await banc(8); await chargerPaquet(b); });

describe('attitudes et gestes de parole contre la surface du corps (T340, B641)', () => {
  it('sur les cinq corps du paquet, des deux côtés : avant-bras et mains ne s\'enfoncent pas dans le tronc', () => {
    const corps = [0, 1, 2, 3, 4].map(lire), modeles = new Set(corps.map(C => b.P.gabarit(C.i)!.pf)); expect(modeles.size).toBe(5);
    for (const C of corps) { expect(C.tri.length).toBeGreaterThan(3000); expect(C.av[0].length).toBeGreaterThan(20); expect(C.ma[1].length).toBeGreaterThan(20); }
    const temoin = corps.map(C => Math.max(...[0, 1].flatMap(c => fond(C, { maintien: maintienDe(6 + c), maintienT: 0.3 }))));
    dire('témoin, bras pendants de l\'appui, par corps :', temoin.map(cm).join(' '), 'cm');
    const pires = ATTITUDES.map(() => [0, 0]);
    ATTITUDES.forEach((at, a) => { if (at.loin) return; const lignes = corps.map((C, k) => { const r = [0, 1].map(c => fond(C, { maintien: maintienDe(6 + c), maintienT: 0.3, attitude: a * 2 + c, attitudeW: 1 }));
      const f = [Math.max(r[0][0], r[1][0]), Math.max(r[0][1], r[1][1])]; pires[a] = [Math.max(pires[a][0], f[0]), Math.max(pires[a][1], f[1])];
      // T350 : mesuré 5,0 cm au plus à l'avant-bras (bras croisés, posés sur la poitrine) et 3,2 à la main (hanches) ; avant, 5,0 et 8,9
      if (!MESURE) { expect(f[0], `${at.nom}, corps ${k}, avant-bras`).toBeLessThan(0.055); expect(f[1], `${at.nom}, corps ${k}, main`).toBeLessThan(0.04); }
      return cm(f[0]) + '/' + cm(f[1]); });
      dire(at.nom, ': avant-bras/main par corps', lignes.join(' '), 'cm'); });
    let parole = [0, 0]; const parCle = [0, 1, 2].flatMap(a => [1, 1.5, 2].map(x => { const r = corps.flatMap(C => [0, 1].map(c => fond(C, { maintien: maintienDe(6 + c), maintienT: 0.3, paroleAxe: a, parole: x }))), f = [Math.max(...r.map(x => x[0])), Math.max(...r.map(x => x[1]))]; parole = [Math.max(parole[0], f[0]), Math.max(parole[1], f[1])]; return cm(f[0]) + '/' + cm(f[1]); }));
    dire('parole, par clé :', parCle.join(' '), 'cm');
    if (MESURE) return;
    // les gestes de parole se font loin du corps : rien n'y entre ; et le témoin n'est pas nul (sinon la borne ne voudrait rien dire)
    expect(parole[0]).toBeLessThan(0.01); expect(parole[1]).toBeLessThan(0.03); for (const x of temoin) expect(x).toBeLessThan(0.025);
    // T350 : l'appui sans les bras décollés de la foule (attitudeE à 0) : la main y entre dans la cuisse ou la veste bien plus
    corps.forEach((C, k) => expect(Math.max(...[0, 1].flatMap(c => fond(C, { maintien: maintienDe(6 + c), maintienT: 0.3, attitudeE: 0 }))), `corps ${k}, bras non décollés`).toBeGreaterThan(temoin[k] + 0.02));
    expect(Math.max(...pires.map(p => p[0]))).toBeGreaterThan(0.01);
  });
});
