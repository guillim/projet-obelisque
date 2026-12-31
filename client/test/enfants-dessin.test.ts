// T482 : le dessin des enfants et de leurs parents devant les vitrines, avec le vrai rendu des personnes (paquet compris), sans page : budget, corps,
// gestes image par image à 60 et 120 Hz, passage à la pose d'un corps touché. La simulation : t482.test.ts.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeCrowd } from '@shared/concert';
import { addAmbient } from '@shared/ambiance';
import { ACCROUPI, BONDS, estEnfant, GENS, geste, gesteDe, HAUT, MAIN_DANS_MAIN, PENCHE, poserVitrines, SAUTE, VITRINES } from '@shared/comportements/enfants';
import { TILT_CHUTE } from '@shared/chute';
import { RISE_RATE } from '@shared/takedown';
import { reserver } from '@shared/comportements/vie-zones';
import { groundAt, makeProps, ouvrirZone } from '@shared/world';
import type { ZoneSim } from '@shared/zones';
import { buildConcertView, type ConcertView } from '../src/concert';
import { niveauEnfant } from '../src/personnages/enfants';
import { Lot } from '../src/personnages/lots';
import { B } from '../src/personnages/squelette';
import { META } from '../src/humans-data';
import { banc, type Banc } from './banc-pose';
// @ts-expect-error : module d'essai sans types
import { boulevard } from './blocs-zone.mjs';

const NEAR = 4, SLOT = 1 + NEAR, c = reserver(addAmbient(makeCrowd(), makeProps())), cam = new THREE.PerspectiveCamera(60, 844 / 390, 0.1, 1500);
let b: Banc, vue: ConcertView;
beforeAll(async () => {
  ouvrirZone((await boulevard()).paquet.sim as ZoneSim, -1); for (const z of ['haussmann', 'opera']) poserVitrines(c, z, true);
  b = await banc(SLOT + 2); vue = buildConcertView(b.P, c, b.P.crowd(c.n), 0, 1, NEAR);
});
const image = (t: number) => { b.P.commit(cam.position.x, cam.position.z, cam); vue.update(t, cam, c.n0, 100 + t); };
/** La caméra à d m de la vitrine v, à a m sur le côté, vers son milieu (`h` : hauteur). */
const devant = (v: number, d: number, a = 0, h = 2.4) => { const w = VITRINES[v], k = Math.cos(w.h), s = Math.sin(w.h); cam.position.set(w.x - k * d + s * a, h, -(w.y - s * d - k * a)); cam.lookAt(w.x - k * 1.3, 0.8, -(w.y - s * 1.3)); };
const lots = () => b.S.children.filter((o): o is Lot => o instanceof Lot && o.name.startsWith('lot-enfants-'));
const P = (n: number) => vue.enfants.os(n)!;

describe('budget', () => {
  it('deux lots, le programme de la foule ; loin des vitrines, rien', () => {
    expect(lots()).toHaveLength(2); const cles = new Set(lots().map(l => (l.material as THREE.Material).customProgramCacheKey())); expect([...cles]).toEqual(['foule-lot']);
    devant(3, 5); image(1); expect(vue.enfants.etat().appels).toBe(2); expect(lots().every(l => l.visible)).toBe(true);
    cam.position.set(0, 3, 0); image(1.1); expect(vue.enfants.etat()).toMatchObject({ appels: 0, gens: 0, tris: 0 }); expect(lots().some(l => l.visible)).toBe(false);
  });
  it('au plus 6 000 triangles, d\'où qu\'on regarde le long du boulevard', () => {
    let pire = 0, ou = '', t = 2;
    for (let v = 0; v < VITRINES.length; v++) for (const d of [2.5, 4, 5.5, 7, 9, 12, 16]) for (const a of [-12, -8, -4, 0, 4, 8, 12]) for (let k = 0; k < 2; k++) { devant(v, d, a); image(t += 1 / 60); const e = vue.enfants.etat(); if (e.tris > pire) { pire = e.tris; ou = `vitrine ${v}, ${d} m, ${a} m : ${e.niveaux.join('')}`; } }
    console.log('pire vue', pire, ou); expect(pire, ou).toBeLessThanOrEqual(6000); expect(pire).toBeGreaterThan(3000);
  });
  it('± 0,2 m et ± 1 rang autour de chaque seuil : un changement de niveau au plus', () => {
    for (let d0 = 1; d0 < 30; d0 += 0.1) for (let r = 0; r < 14; r++) for (let a = 0; a < 4; a++) { let n = niveauEnfant(d0, r, a), sauts = 0; for (let k = 0; k < 10; k++) { const m = niveauEnfant(d0 + (k % 2 ? 0.2 : -0.2), Math.max(0, r + (k % 2 ? 1 : -1)), n); if (m !== n) sauts++; n = m; } expect(sauts, `${d0.toFixed(1)} m, rang ${r}`).toBeLessThanOrEqual(1); }
  });
});

describe('un corps d\'enfant, pas un adulte réduit', () => {
  it('taille voulue, tête plus grande, jambes et bras plus courts que chez un parent de la même image', () => {
    const mes = (n: number) => { const v = GENS[n].v; devant(v, 5); image(3 + n); const o = P(n), sol = groundAt(GENS[n].x, GENS[n].y), l = (a: number, q: number) => o[a].distanceTo(o[q]); return { cou: o[B.head].y - sol, jambe: l(B.thigh_l, B.calf_l) + l(B.calf_l, B.foot_l), bras: l(B.upperarm_l, B.lowerarm_l) + l(B.lowerarm_l, B.hand_l), epaules: l(B.upperarm_l, B.upperarm_r) }; };
    for (const p of GENS.filter(q => estEnfant(q))) {
      const e = mes(p.n), parent = mes(GENS.find(q => !estEnfant(q) && q.genre % 2 === p.genre % 2 && q.role !== ACCROUPI)!.n);
      // la tête : ce qui reste au-dessus de son articulation, en part de la taille (un adulte : 0,105)
      expect((p.taille - e.cou) / p.taille, `tête de ${p.n}`).toBeGreaterThan(0.118); expect(e.jambe / p.taille).toBeLessThan(0.47);
      for (const k of ['jambe', 'bras', 'epaules'] as const) { expect(e[k] / parent[k], `${k} de ${p.n}`).toBeGreaterThan(0.5); expect(e[k] / parent[k], `${k} de ${p.n}`).toBeLessThan(0.85); }
    }
  });
});

// distance (m) du poignet au bas de la cuisse
const cuisse = (o: THREE.Vector3[], main: number, hanche: number, genou: number) => new THREE.Line3(o[genou], o[genou].clone().lerp(o[hanche], 0.55)).closestPointToPoint(o[main], true, new THREE.Vector3()).distanceTo(o[main]);
describe('gestes, image par image', () => {
  for (const hz of [60, 120]) it(`${hz} Hz, 40 s : pas de saut des mains, des pieds ni de la tête ; pieds au sol hors des bonds ; mains aux genoux`, () => {
    const SUIVIS = [B.hand_l, B.hand_r, B.foot_l, B.foot_r, B.head], max = SUIVIS.map(() => 0); let loin = 9, ecartees = 9, genoux = 0, bond = 0, ecart = 0;
    for (const v of [0, 1, 3]) { devant(v, 6); const gens = GENS.filter(p => p.v === v); let avant: THREE.Vector3[][] | null = null;
      for (let k = 0; k < 40 * hz; k++) { const t = 500 + k / hz; image(t); const ici = gens.map(p => P(p.n));
        gens.forEach((p, j) => { const o = ici[j], sol = groundAt(p.x, p.y);
          if (avant) SUIVIS.forEach((q, m) => { max[m] = Math.max(max[m], o[q].distanceTo(avant![j][q]) * hz); });
          const bas = Math.min(o[B.foot_l].y, o[B.foot_r].y) - sol; if (p.role === SAUTE) bond = Math.max(bond, bas); else expect(bas, `pieds de ${p.n} à ${t}`).toBeLessThan(0.16); expect(bas).toBeGreaterThan(0.02);
          if (p.role === PENCHE) { const e = Math.max(cuisse(o, B.hand_l, B.thigh_l, B.calf_l), cuisse(o, B.hand_r, B.thigh_r, B.calf_r)); loin = Math.min(loin, e); ecartees = Math.min(ecartees, o[B.hand_l].distanceTo(o[B.hand_r])); if (e < 0.16 && o[B.hand_l].distanceTo(o[B.hand_r]) > 0.18) genoux++; }
          if (p.role === MAIN_DANS_MAIN && p.avec > p.n) { const a = ici[gens.findIndex(q => q.n === p.avec)]; ecart = Math.max(ecart, Math.min(...[B.hand_l, B.hand_r].flatMap(m => [B.hand_l, B.hand_r].map(n => o[m].distanceTo(a[n]))))); } });
        avant = ici; } }
    console.log(hz, 'Hz, m/s au plus : mains', max[0].toFixed(2), max[1].toFixed(2), 'pieds', max[2].toFixed(2), max[3].toFixed(2), 'tête', max[4].toFixed(2), 'mains aux genoux', genoux, loin.toFixed(2), ecartees.toFixed(2), 'bond', bond.toFixed(2), 'main dans la main', ecart.toFixed(2));
    expect(Math.max(max[0], max[1])).toBeLessThan(5); expect(Math.max(max[2], max[3], max[4])).toBeLessThan(3); expect(genoux).toBeGreaterThan(8 * hz); expect(bond).toBeGreaterThan(HAUT * 0.9); expect(ecart).toBeLessThan(0.2); expect(BONDS).toBeGreaterThan(1);
  });
});

describe('le vêtement suit le corps', () => {
  it('dans toutes les poses, à tous les niveaux : aucune arête ne s\'allonge de plus de 17 cm, aucun triangle ne va d\'une jambe à l\'autre sous l\'entrejambe', () => {
    const jambe = (o: number) => { const n = META.bones[o]; return /^(thigh|calf|foot|ball)_/.test(n) ? (n.endsWith('l') ? 1 : -1) : 0; }; let pire = 0, ou = '', vues = 0; const ponts = new Set<string>(), pieces = new Set<string>();
    for (let v = 0; v < VITRINES.length; v++) for (const d of [2, 5, 9, 20]) { devant(v, d);
      for (let k = 0; k < 30; k++) { image(600 + k * 0.41); for (const p of GENS) if (p.v === v) for (const { rang, geo, os } of vue.enfants.pieces(p.n)) {
        const A = geo.getAttribute('position').array, O = geo.getAttribute('aOs').array, W = geo.getAttribute('aPoids').array, ix = geo.index!.array, S = new Float32Array(A.length), nom = `${p.genre % 2} pièce ${rang}`; vues++;
        for (let q = 0; q < A.length / 3; q++) for (let a = 0; a < 3; a++) for (let m = 0; m < 2; m++) { const u = O[q * 2 + m] * 12 + a * 4, w = m ? 1 - W[q] / 255 : W[q] / 255; S[q * 3 + a] += w * (os[u] * A[q * 3] + os[u + 1] * A[q * 3 + 1] + os[u + 2] * A[q * 3 + 2] + os[u + 3]); }
        for (let e = 0; e < ix.length; e++) { const x = ix[e], y = ix[e % 3 === 2 ? e - 2 : e + 1], l = (T: ArrayLike<number>) => Math.hypot(T[x * 3] - T[y * 3], T[x * 3 + 1] - T[y * 3 + 1], T[x * 3 + 2] - T[y * 3 + 2]), g = l(S) - l(A); if (g > pire) { pire = g; ou = `${nom}, personne ${p.n} : ${l(A).toFixed(2)} m → ${l(S).toFixed(2)} m`; } }
        if (!pieces.has(nom)) { pieces.add(nom); if (!estEnfant(p)) for (let t = 0; t < ix.length; t += 3) { const c = [0, 1, 2].map(m => jambe(W[ix[t + m]] >= 128 ? O[ix[t + m] * 2] : O[ix[t + m] * 2 + 1])); const y = [0, 1, 2].map(m => A[ix[t + m] * 3 + 1]), basse = c.filter((_, m) => y[m] < 0.72), deux = c.includes(1) && c.includes(-1); if (basse.includes(1) && basse.includes(-1) || deux && c[0] + c[1] + c[2] && Math.min(...y) < 0.72) ponts.add(nom); } }
      } } }
    console.log('étirement', pire.toFixed(3), ou, vues); expect(vues).toBeGreaterThan(3000); expect([...ponts]).toEqual([]); expect(pire, ou).toBeLessThan(0.17);
  });
  it('T551 : le dos de la jupe pend sous les hanches dans toutes les poses, penchée comprise : l\'ourlet ne file pas en pointe sous les cuisses', () => {
    let pire = 0, ou = '', penchees = 0;
    for (let v = 0; v < VITRINES.length; v++) for (const d of [2, 9]) { devant(v, d);
      for (let k = 0; k < 30; k++) { image(600 + k * 0.41); for (const p of GENS) if (p.v === v) for (const { rang, geo, os } of vue.enfants.pieces(p.n)) { if (rang !== 13 && rang !== 14) continue;
        const A = geo.getAttribute('position').array, O = geo.getAttribute('aOs').array, W = geo.getAttribute('aPoids').array, N = A.length / 9 - 1; if (p.role === PENCHE) penchees++;
        const S = (q: number) => { const s = [0, 0, 0]; for (let a = 0; a < 3; a++) for (let m = 0; m < 2; m++) { const u = O[q * 2 + m] * 12 + a * 4, w = m ? 1 - W[q] / 255 : W[q] / 255; s[a] += w * (os[u] * A[q * 3] + os[u + 1] * A[q * 3 + 1] + os[u + 2] * A[q * 3 + 2] + os[u + 3]); } return s; };
        for (let i = 0; i < N; i++) { if (Math.cos(i / N * 2 * Math.PI) > -0.7) continue; const h = S(i * 3 + 1), b = S(i * 3 + 2), e = Math.hypot(b[0] - h[0], b[2] - h[2]); if (e > pire) { pire = e; ou = `personne ${p.n}, rôle ${p.role}`; } } } } }
    expect(penchees).toBeGreaterThan(20); expect(pire, `écart de l'ourlet aux hanches, ${ou}`).toBeLessThan(0.06);
  });
});

describe('le regard', () => {
  it('chacun regarde toute la vitrine en deux minutes : en bas, en haut, des deux côtés, jamais le même point que son voisin', () => {
    const g = geste(); for (const p of GENS) { let x0 = 9, x1 = -9, z0 = 9, z1 = -9, saut = 0, ax = NaN; for (let k = 0; k < 120 * 60; k++) { gesteDe(p, 300 + k / 60, g); x0 = Math.min(x0, g.rx); x1 = Math.max(x1, g.rx); z0 = Math.min(z0, g.rz); z1 = Math.max(z1, g.rz); if (k) saut = Math.max(saut, Math.abs(g.rx - ax)); ax = g.rx; } expect(x0).toBeLessThan(-1.2); expect(x1).toBeGreaterThan(1.2); expect(z0).toBeLessThan(0.7); expect(z1).toBeGreaterThan(2.4); expect(saut, 'continu').toBeLessThan(0.25); }
    const h = geste(); let pareils = 0; for (let t = 0; t < 100; t++) { gesteDe(GENS[0], t, g); gesteDe(GENS[1], t, h); if (Math.hypot(g.rx - h.rx, g.rz - h.rz) < 0.2) pareils++; } expect(pareils).toBeLessThan(15);
  });
});

describe('sorti de la foule, il a la pose du corps complet sur ses os', () => {
  it('titube, tombe, se relève, revient : rien ne saute, jamais sous le sol, et le corps complet n\'est pas dessiné en plus', () => {
    const p = GENS.find(q => estEnfant(q) && q.role === PENCHE)!, i = c.vitr! + p.n, hz = 120, SUIVIS = [B.hand_l, B.hand_r, B.foot_l, B.foot_r, B.head]; devant(p.v, 6);
    let t = 900, avant: THREE.Vector3[] | null = null, max = 0, bas = 9, tete = 9, tilt = 0; const libre = b.P.drawn();
    for (let k = 0; k < 0.5 * hz; k++) { image(t += 1 / hz); avant = P(p.n); }
    vue.look(SLOT, i); b.P.entree(SLOT); c.out[i] = 1;
    for (let k = 0; k < 7 * hz; k++) { const u = k / hz; tilt = u >= 0.6 && u < 3.5 ? Math.min(Math.PI / 2, tilt + TILT_CHUTE / hz) : Math.max(0, tilt - RISE_RATE / hz);
      b.P.pose(SLOT, { x: p.x, y: p.y, h: p.h, phase: 0, speed: u > 0.3 && u < 0.6 ? 1 : 0, tilt }, 100 + (t += 1 / hz)); image(t); const o = P(p.n), sol = groundAt(p.x, p.y);
      SUIVIS.forEach(q => { const w = o[q].distanceTo(avant![q]) * hz; if (w > 14) console.log('saut', u.toFixed(3), w.toFixed(1)); max = Math.max(max, w); bas = Math.min(bas, o[q].y - sol); }); if (u > 2 && u < 3.3) tete = Math.min(tete, o[B.head].y - sol); avant = o; expect(b.P.drawn()).toBe(libre); }
    c.out[i] = 0; for (let k = 0; k < 0.6 * hz; k++) { image(t += 1 / hz); const o = P(p.n); SUIVIS.forEach(q => { max = Math.max(max, o[q].distanceTo(avant![q]) * hz); }); avant = o; }
    console.log('au plus', max.toFixed(1), 'm/s ; os le plus bas', bas.toFixed(3), 'm ; tête couchée', tete.toFixed(2), 'm'); expect(max).toBeLessThan(14); expect(bas).toBeGreaterThan(0); expect(tete, 'couché').toBeLessThan(0.4);
    // témoin : le même corps habillé pour quelqu'un d'autre est bien dessiné par le rendu des personnes
    vue.look(SLOT, c.n0 + 1); b.P.pose(SLOT, { x: p.x, y: p.y, h: p.h, phase: 0, speed: 0 }, 100 + t); b.P.commit(cam.position.x, cam.position.z, cam); expect(b.P.drawn()).toBe(libre + 1);
  });
});
