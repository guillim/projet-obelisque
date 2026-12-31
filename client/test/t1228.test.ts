// T1228 : les réactions des foules, sur la vraie foule (spectateurs, ambiance, assis, passants des lieux, enfants des vitrines), sans
// navigateur : chacune part d'un vrai déclencheur, avec le pas de la foule (stepCrowd, stepHumeur) derrière.
import { describe, expect, it } from 'vitest';
import { makeCrowd, specX, specY, stepCrowd } from '@shared/concert';
import { addAmbient, type AmbCrowd } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { humeur, stepHumeur } from '@shared/foule-humeur';
import { reserver } from '@shared/comportements/vie-zones';
import { GENS, estEnfant } from '@shared/comportements/enfants';
import * as G from '@shared/comportements/reaction-genres';
import * as R from '@shared/comportements/reactions';
import * as F from '@shared/comportements/reactions-foule';
import { objets } from './jauge-alloc';
import { banc } from './banc-pose';
import { B } from '../src/personnages/squelette';

const DT = 1 / 60, P = 24, props = makeProps();
const libre = () => true;
function monde() {
  const c = reserver(addAmbient(makeCrowd(), props)) as AmbCrowd, amb = c.amb!;
  const libres = (ok: (i: number) => boolean) => { for (let i = 0; i < c.n; i++) if (!c.out[i] && ok(i)) return i; throw new Error('personne'); };
  const debout = libres(i => i >= c.n0! && i < c.vitr! && amb.kind[i] !== 1), marcheur = libres(i => i >= c.n0! && i < c.vitr! && amb.kind[i] === 1);
  // le premier spectateur pris par le concert, le premier distrait
  const distrait = (i: number) => (Math.imul(i + 1, 0x9E3779B1) >>> 16) % F.DISTRAIT === 0;
  const pris = libres(i => i < c.n0! && !distrait(i)), curieux = libres(i => i < c.n0! && distrait(i));
  return { c, amb, debout, marcheur, pris, curieux };
}
type Monde = ReturnType<typeof monde>;
/** Une personne examinée (place 0) et moi : `moi` donne ma position et ma vitesse à l'instant s ; rend les genres vus. */
function joue(m: Monde, i: number, sec: number, moi: (s: number, x: number, y: number) => [number, number, number, number], f = F.makeReacsFoule(P), l = libre) {
  const { c } = m, pres = new Int32Array(P).fill(-1); pres[0] = i < c.vitr! ? i : -1;
  const k = i < c.vitr! ? 0 : P + i - c.vitr!;
  const a: R.Acteur = { id: -1, x: 0, y: 0, vx: 0, vy: 0, rancune: false, occupe: false }, x = specX(c, i), y = specY(c, i), vus = new Set<number>();
  for (let s = 0; s < sec; s += DT) {
    [a.x, a.y, a.vx, a.vy] = moi(s, x, y);
    F.pasReactionsFoule(f, c, pres, [a], 1, f.reacs, l, DT);
    stepCrowd(c, [], DT); stepHumeur(c, [], [], DT);
    if (f.reacs[k].genre) vus.add(f.reacs[k].genre);
  }
  return { f, k, vus, r: f.reacs[k], dx: specX(c, i) - x, dy: specY(c, i) - y };
}
// je lui rentre dedans puis je reste planté à 0,8 m
const collant = (s: number, x: number, y: number): [number, number, number, number] => s < 0.5 ? [x + 0.5, y, -3, 0] : [x + 0.8, y, 0, 0];

describe('T1228 : les foules réagissent', () => {
  it('debout : bousculé, il sursaute ou proteste, puis se tourne vers moi ; loin, rien du tout', () => {
    const m = monde(), a = joue(m, m.debout, 6, collant);
    expect(a.vus.size).toBeGreaterThan(0);
    const e = humeur(m.c), h = m.c.h[m.debout];
    expect(Math.cos(h)).toBeGreaterThan(0.7); expect(e.hp[m.debout]).toBeCloseTo(a.r.ofh, 1);
    const n = monde(), b = joue(n, n.debout, 6, (_s, x, y) => [x + 9, y, 0, 0]);
    expect([b.vus.size, b.dx, b.dy]).toEqual([0, 0, 0]);
  });

  it('marcheur : un contact se voit, sa marche n\'est pas touchée', () => {
    const m = monde(), a = joue(m, m.marcheur, 1.5, collant);
    expect(a.vus.size).toBeGreaterThan(0);
    expect(m.c.act[m.marcheur]).toBe(0); expect([m.c.ox[m.marcheur], m.c.oy[m.marcheur]]).toEqual([0, 0]);
  });

  it('spectateur : pris par le concert, à 2 m il ne voit rien ; touché, il réagit sans bouger de place ; le distrait, lui, peut regarder', () => {
    const a = monde(), loin = joue(a, a.pris, 6, (_s, x, y) => [x + 2, y, 0, 0]);
    expect(loin.vus.size).toBe(0);
    const b = monde(), touche = joue(b, b.pris, 3, collant);
    expect(touche.vus.size).toBeGreaterThan(0);
    for (const g of touche.vus) expect(F.M_SPECTACLE & (1 << g)).toBeTruthy();
    expect([b.c.ox[b.pris], b.c.oy[b.pris]]).toEqual([0, 0]);
    const d = monde(), x = joue(d, d.curieux, 1, collant);
    expect(x.vus.size).toBeGreaterThan(0);
  });

  it('assis : tête, buste et bras seulement, et il reste assis à sa place', () => {
    const m = monde(), i = m.debout; (m.c.assis ??= [])[i] = {} as never; const h = m.c.h[i];
    const a = joue(m, i, 4, collant);
    expect(a.vus.size).toBeGreaterThan(0);
    for (const g of a.vus) expect(F.M_ASSIS & (1 << g)).toBeTruthy();
    expect([m.c.ox[i], m.c.oy[i], m.c.h[i]]).toEqual([0, 0, h]);
  });

  it('enfant d\'une vitrine : ni prise ni provocation, il recule d\'un pas vers un adulte ; le parent regarde', () => {
    const m = monde(), v = m.c.vitr!, j = v + GENS.findIndex(estEnfant), p = v + GENS.findIndex((q, k) => !estEnfant(q) && q.v === GENS[j - v].v && k >= 0);
    m.c.out[j] = m.c.out[p] = 0;
    const ax = specX(m.c, p) - specX(m.c, j), ay = specY(m.c, p) - specY(m.c, j), d0 = Math.hypot(ax, ay);
    let approche = 0;
    const a = joue(m, j, 0.55, (s, x, y) => { approche = s; return [x + 0.5, y + 0.1, -3, 0]; });
    expect(approche).toBeGreaterThan(0.5); expect(a.vus.size).toBeGreaterThan(0);
    for (const g of a.vus) expect(F.M_VITRINE & (1 << g)).toBeTruthy();
    if (d0 > 0.45) expect(Math.hypot(specX(m.c, p) - specX(m.c, j), specY(m.c, p) - specY(m.c, j))).toBeLessThan(d0 - 0.02);
    else expect(Math.hypot(a.dx, a.dy)).toBeGreaterThan(0.02);
    const n = monde(); n.c.out[p] = 0;
    expect(joue(n, p, 6, collant).vus.size).toBeGreaterThan(0);
  });

  it('un bruit : la foule proche sursaute, le spectateur pris par le concert seulement de tout près', () => {
    const essai = (qui: (m: Monde) => number, d: number) => {
      const m = monde(), i = qui(m), f = F.makeReacsFoule(P), pres = new Int32Array(P).fill(-1); pres[0] = i;
      F.bruitFoule(f, m.c, pres, f.reacs, specX(m.c, i) + d, specY(m.c, i));
      return f.reacs[0].genre !== 0 || f.reacs[0].suivant !== 0;
    };
    expect(essai(m => m.debout, 5)).toBe(true); expect(essai(m => m.debout, 12)).toBe(false);
    expect(essai(m => m.pris, 5)).toBe(false); expect(essai(m => m.pris, 1.5)).toBe(true);
  });

  it('plafond : jamais plus de trois réactions sociales autour de moi, promeneurs compris', () => {
    const m = monde(), f = F.makeReacsFoule(P), pres = new Int32Array(P).fill(-1); let n = 0;
    for (let i = m.c.n0!; i < m.c.vitr! && n < P; i++) if (!m.c.out[i]) pres[n++] = i;
    // trois promeneurs réagissent déjà à moi : la foule n'ajoute aucune réaction sociale
    const peds = [R.makeReac(1), R.makeReac(2), R.makeReac(3)];
    const course = (deja: readonly R.Reac[]) => {
      const a: R.Acteur = { id: -1, x: 0, y: 0, vx: 1.2, vy: 0, rancune: false, occupe: false }, tous = [...deja, ...f.reacs]; let max = 0; F.oublierFoule(f);
      for (let s = 0; s < 8; s += DT) {
        const k = Math.floor(s) % n; a.x = specX(m.c, pres[k]) + 2; a.y = specY(m.c, pres[k]);
        F.pasReactionsFoule(f, m.c, pres, [a], 1, tous, libre, DT);
        max = Math.max(max, f.reacs.filter(r => r.genre && r.acteur === -1 && R.social(r.genre)).length);
      }
      return max;
    };
    const seule = course([]);
    expect(seule).toBeGreaterThan(0); expect(seule).toBeLessThanOrEqual(R.PLAFOND);
    for (const r of peds) { r.genre = G.REAC_COUP_OEIL; r.acteur = -1; r.d = 1e9; }
    expect(course(peds)).toBe(0);
  });

  it('une personne qui change de place repart de zéro ; deux mêmes parties donnent les mêmes réactions ; aucune place n\'est recréée', () => {
    const trace = () => {
      const m = monde(), f = F.makeReacsFoule(P), places = [...f.reacs], t: number[] = [];
      for (const i of [m.debout, m.curieux, m.marcheur]) { const a = joue(m, i, 2, collant, f); t.push(f.qui[0], a.r.genre, a.r.d, specX(m.c, i)); }
      expect(f.reacs.every((r, k) => r === places[k])).toBe(true);
      const pres = new Int32Array(P).fill(-1); F.pasReactionsFoule(f, m.c, pres, [], 0, f.reacs, libre, DT);
      expect([f.qui[0], f.reacs[0].genre]).toEqual([-1, 0]);
      return t;
    };
    expect(trace()).toEqual(trace());
  });

  it('aucun objet créé par pas, foule calme ou bousculée', () => {
    const m = monde(), f = F.makeReacsFoule(P), pres = new Int32Array(P).fill(-1); let n = 0;
    for (let i = m.c.n0!; i < m.c.vitr! && n < P; i++) if (!m.c.out[i]) pres[n++] = i;
    const a: R.Acteur = { id: -1, x: 0, y: 0, vx: 1.2, vy: 0, rancune: false, occupe: false }, causes = [a]; let k = 0;
    const o = objets(() => { const j = Math.floor(++k / 90) % n; a.x = specX(m.c, pres[j]) + 0.6; a.y = specY(m.c, pres[j]); F.pasReactionsFoule(f, m.c, pres, causes, 1, f.reacs, libre, DT); }, 300, 1500);
    expect(o.parAppel, o.ou).toBeLessThan(0.5);
  });
});

describe('T1228 : la couche du corps sur un assis', () => {
  it('assis, la tête et le buste réagissent, le bassin et les jambes ne bougent pas ; pendant qu\'on s\'assoit, rien', async () => {
    const b = await banc(1); b.P.look(0, 2, 0x808080);
    const t = 100;
    const joue = (assise: number, genre: number) => {
      b.P.hide(0); b.P.look(0, 2, 0x808080);
      for (let k = -60; k <= 30; k++) b.P.pose(0, { x: 0, y: 0, h: 0, phase: 0, speed: 0, maintien: 0, cle: 5, heure: 50 + k / 60, near: true, assise, ...(k >= 0 ? { reac: genre, reacT: k / 60, reacD: 1.2, reacVers: 0.6, reacW: 1 } : {}) }, t + k / 60);
      return Array.from(b.J);
    };
    const bouge = (a: number[], c: number[], os: string) => Math.hypot(...[0, 1, 2].map(n => a[B[os] * 3 + n] - c[B[os] * 3 + n]));
    const calme = joue(1, 0), saisi = joue(1, G.REAC_PROTEGE);
    for (const os of ['pelvis', 'thigh_r', 'calf_r', 'foot_r', 'thigh_l', 'calf_l', 'foot_l']) expect(bouge(calme, saisi, os), os).toBeLessThan(0.002);
    expect(bouge(calme, saisi, 'head')).toBeGreaterThan(0.03);
    const mi = joue(0.5, 0), miSaisi = joue(0.5, G.REAC_PROTEGE);
    expect(bouge(mi, miSaisi, 'head')).toBeLessThan(0.002);
  });
});
