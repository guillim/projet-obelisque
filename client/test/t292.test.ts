// T292 — la place habitée : la foule d'ambiance se tient en groupes là où l'on s'arrête, les marcheurs vont à deux ou trois sur des
// lignes ; mêmes 200 personnes. Tout est lu sur la vraie foule (shared/ambiance.ts), sans navigateur.
import { describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY, stepCrowd } from '@shared/concert';
import { addAmbient, stepAmbient, A_TALK, AMB_N } from '@shared/ambiance';
import { stepHumeur } from '@shared/foule-humeur';
import { makeProps, START_LINE, surfaceAt } from '@shared/world';
import { ZONES } from '@shared/zones';
import { spawnPoint } from '@shared/proto';
import { CUBE } from '@shared/cube';
import { foot } from '../src/tuning';

const DT = 1 / 60, LIEN = 1.2;
const neuve = () => addAmbient(makeCrowd(), makeProps());
const c = neuve(), a = c.amb;
const debout: number[] = [], marche: number[] = [];
for (let i = c.n0; i < a.fin; i++) (a.kind[i] ? marche : debout).push(i);
// groupes : gens debout reliés de proche en proche à moins de LIEN m (deux groupes distincts sont à plus de 1,3 m, les voisins d'un groupe à 1,1 m au plus)
const groupes: number[][] = [];
{ const vu = new Set<number>(); for (const i of debout) { if (vu.has(i)) continue; const g: number[] = [], pile = [i]; vu.add(i); while (pile.length) { const p = pile.pop()!; g.push(p); for (const j of debout) if (!vu.has(j) && Math.hypot(c.hx[j] - c.hx[p], c.hy[j] - c.hy[p]) < LIEN) { vu.add(j); pile.push(j); } } groupes.push(g); } }
const plusieurs = groupes.filter(g => g.length > 1);
const equipes = new Map<string, number[]>();
for (const i of marche) { const k = `${a.ax[i]},${a.ay[i]},${a.ux[i]}`; equipes.set(k, [...(equipes.get(k) ?? []), i]); }
const tour = (e: number) => Math.abs(e - 2 * Math.PI * Math.round(e / (2 * Math.PI)));

describe('T292 : la place habitée', () => {
  it('mêmes 200 personnes, même tirage à chaque fois', () => {
    expect(a.fin - c.n0).toBe(AMB_N);
    const d = neuve();
    expect(Array.from(d.hx)).toEqual(Array.from(c.hx)); expect(Array.from(d.hy)).toEqual(Array.from(c.hy)); expect(Array.from(d.h)).toEqual(Array.from(c.h)); expect(Array.from(d.loop)).toEqual(Array.from(c.loop));
  });
  it('première image : depuis les places de départ 0 à 3, des gens entre 6 et 20 m dans le champ, et le passage droit devant reste libre', () => {
    // champ du jeu en paysage sur iPhone (667 × 297, 60° de haut) ; caméra à foot.camDist derrière la place de départ, même cap
    const demi = Math.tan(Math.PI / 6) * 667 / 297, voit = (id: number, x: number, y: number) => {
      const [px, py, cap] = spawnPoint(id), cx = Math.cos(cap), cy = Math.sin(cap), dx = x - px + cx * foot.camDist, dy = y - py + cy * foot.camDist, f = dx * cx + dy * cy, d = Math.hypot(dx, dy);
      return f > 0 && Math.abs(dy * cx - dx * cy) <= f * demi && d >= 6 && d <= 20;
    };
    // mesuré sur la foule d'origin/main (81938e2) par la même règle : debout et marcheurs dans le champ, places 0 à 3 : 0, 0, 8, 1
    const n = [0, 1, 2, 3].map(id => [...debout, ...marche].filter(i => voit(id, c.hx[i], c.hy[i])).length);
    const passent = [0, 1, 2, 3].map(id => [...equipes.values()].filter(e => e.length > 1 && Array.from({ length: Math.ceil(a.len[e[0]]) }, (_, m) => m).some(m => voit(id, a.ax[e[0]] + a.ux[e[0]] * m, a.ay[e[0]] + a.uy[e[0]] * m))).length);
    console.log('T292 première image, places 0 à 3 : personnes entre 6 et 20 m', n.join(' '), '; équipes dont le trajet y passe', passent.join(' '));
    // T1120 : la caméra est 2,1 m plus avant, une personne sort du champ de la place 0 (12 avant)
    expect(n[0]).toBeGreaterThanOrEqual(11); for (const k of n.slice(1)) expect(k).toBeGreaterThanOrEqual(9); for (const k of passent) expect(k).toBeGreaterThanOrEqual(2);
    for (let id = 0; id < 4; id++) { const [px, py, cap] = spawnPoint(id); for (const i of debout) { const dx = c.hx[i] - px, dy = c.hy[i] - py, f = dx * Math.cos(cap) + dy * Math.sin(cap); if (f >= 0 && f <= 14) expect(Math.abs(dy * Math.cos(cap) - dx * Math.sin(cap))).toBeGreaterThan(1.4); } }
    let seuls = 0; for (const i of debout) if (!debout.some(j => j !== i && Math.hypot(c.hx[j] - c.hx[i], c.hy[j] - c.hy[i]) < 2.5)) seuls++;
    console.log('T292 debout sans personne debout à moins de 2,5 m', seuls); expect(seuls).toBeGreaterThanOrEqual(22);
  });
  it('les gens debout sont en groupes de 2 à 5, voisins à 0,6–1,1 m, de tailles inégales, quelques-uns seuls', () => {
    const tailles = [0, 0, 0, 0, 0, 0]; for (const g of groupes) { expect(g.length).toBeLessThanOrEqual(5); tailles[g.length]++; }
    console.log('T292 groupes par taille (1 à 5) :', tailles.slice(1).join(' '), '; debout', debout.length, 'marcheurs', marche.length);
    // avant T292 les voisins d'un groupe étaient à 1,24–1,3 m : presque personne n'était relié à 1,2 m
    expect(debout.length - tailles[1]).toBeGreaterThan(0.75 * debout.length);
    for (const g of plusieurs) for (const i of g) { let v = 9; for (const j of g) if (j !== i) v = Math.min(v, Math.hypot(c.hx[j] - c.hx[i], c.hy[j] - c.hy[i])); expect(v).toBeGreaterThanOrEqual(0.6); expect(v).toBeLessThanOrEqual(1.1); }
    for (let k = 2; k <= 5; k++) { expect(tailles[k]).toBeGreaterThan(1); expect(tailles[k]).toBeLessThan(0.5 * plusieurs.length); }
    expect(tailles[1]).toBeGreaterThanOrEqual(5);
  });
  it('dans un groupe on se fait face ou l\'on regarde ensemble, et l\'un parle pendant que les autres écoutent', () => {
    let unSeulParle = 0;
    for (const g of plusieurs) {
      const face = g.every(i => { let x = 0, y = 0; for (const j of g) if (j !== i) { x += c.hx[j]; y += c.hy[j]; } return tour(Math.atan2(y / (g.length - 1) - c.hy[i], x / (g.length - 1) - c.hx[i]) - c.h[i]) < 1.3; });
      let sx = 0, sy = 0; for (const i of g) { sx += Math.cos(c.h[i]); sy += Math.sin(c.h[i]); }
      const ensemble = g.every(i => tour(Math.atan2(sy, sx) - c.h[i]) < 1.05);
      expect(face || ensemble).toBe(true);
      const parlent = g.filter(i => c.loop[i] === A_TALK).length; expect(parlent).toBeLessThanOrEqual(2); if (parlent === 1) unSeulParle++;
    }
    expect(unSeulParle).toBeGreaterThan(0.5 * plusieurs.length);
  });
  it('personne sur la chaussée, dans le passage de la ligne de départ, à une place de départ, dans la grille d\'une zone ni sur le cube', () => {
    const libre = (x: number, y: number) => {
      expect(surfaceAt(x, y)).not.toBe('road');
      expect(x > START_LINE.x0 - 0.5 && x < START_LINE.x1 + 0.5 && Math.abs(y - START_LINE.y) < 5).toBe(false);
      for (let id = 0; id < 18; id++) { const p = spawnPoint(id); expect(Math.hypot(p[0] - x, p[1] - y)).toBeGreaterThan(2); }
      for (const z of ZONES) expect(Math.hypot(z.x - x, z.y - y)).toBeGreaterThan(5);
      expect(Math.max(Math.abs(x - CUBE.x), Math.abs(y - CUBE.y))).toBeGreaterThan(CUBE.n * CUBE.c / 2 + 1);
    };
    for (const i of debout) libre(c.hx[i], c.hy[i]);
    for (const i of marche) for (let s = 0; s <= a.len[i]; s += 0.5) libre(a.ax[i] + a.ux[i] * s - a.uy[i] * a.lat[i], a.ay[i] + a.uy[i] * s + a.ux[i] * a.lat[i]);
  });
  it('on marche à deux ou trois aussi souvent que seul', () => {
    const t = [0, 0, 0, 0]; for (const e of equipes.values()) t[e.length]++;
    console.log('T292 équipes de marcheurs (1, 2, 3) :', t.slice(1).join(' '));
    expect(t[2] + t[3]).toBeGreaterThanOrEqual(t[1]); expect(t[2]).toBeGreaterThan(3); expect(t[3]).toBeGreaterThan(3); expect(t[1]).toBeGreaterThan(3);
  });
  it('deux minutes : les groupes tiennent, les équipes restent de front, aucun marcheur ne s\'arrête ni ne frôle quelqu\'un debout', () => {
    const d = neuve(), b = d.amb; let pres = 9, arrets = 0, ecart = 0;
    for (let k = 0; k < 120 * 60; k++) {
      stepAmbient(d, DT); stepCrowd(d, [], DT); stepHumeur(d, [], [], DT);
      for (const i of marche) if (b.st[i] === 2) arrets++;
      if (k % 6) continue;
      for (const i of marche) { const x = specX(d, i), y = specY(d, i); for (const j of debout) { const dx = specX(d, j) - x, dy = specY(d, j) - y; if (Math.abs(dx) < 2 && Math.abs(dy) < 2) pres = Math.min(pres, Math.hypot(dx, dy)); } }
      for (const e of equipes.values()) for (const i of e) ecart = Math.max(ecart, Math.abs(Math.hypot(specX(d, i) - specX(d, e[0]), specY(d, i) - specY(d, e[0])) - Math.abs(b.lat[i] - b.lat[e[0]])));
    }
    console.log('T292 deux minutes : marcheur au plus près de quelqu\'un debout', pres.toFixed(2), 'm ; arrêts', arrets, '; écart dans une équipe', ecart.toFixed(3), 'm');
    expect(arrets).toBe(0); expect(pres).toBeGreaterThan(0.9); expect(ecart).toBeLessThan(0.02);
    for (const i of debout) { expect(specX(d, i)).toBeCloseTo(c.hx[i], 5); expect(specY(d, i)).toBeCloseTo(c.hy[i], 5); expect(tour(d.h[i] - c.h[i])).toBeLessThan(1e-4); }
  });
  it('bousculé par un corps, un groupe s\'ouvre puis se referme à ses places, tourné comme avant', () => {
    const d = neuve(), g = plusieurs.find(q => q.length >= 4)!, x0 = g.reduce((s, i) => s + c.hx[i], 0) / g.length, y0 = g.reduce((s, i) => s + c.hy[i], 0) / g.length;
    let pousse = 0;
    for (let k = 0; k < 14 * 60; k++) {
      // un corps traverse le groupe en 4 s, puis s'en va
      const p = k < 240 ? [{ x: x0 - 3 + 6 * k / 240, y: y0, r: 0.3 }] : [];
      stepAmbient(d, DT, p); stepCrowd(d, p, DT); stepHumeur(d, p, [], DT);
      for (const i of g) pousse = Math.max(pousse, Math.hypot(d.ox[i], d.oy[i]));
    }
    expect(pousse).toBeGreaterThan(0.15);
    for (const i of g) { expect(Math.hypot(d.ox[i], d.oy[i])).toBeLessThan(0.02); expect(tour(d.h[i] - c.h[i])).toBeLessThan(0.05); expect(d.loop[i]).toBe(c.loop[i]); }
  });
});
