// À plat ventre, relâché (T171, B326), sans navigateur : le rendu entier sur test/banc-pose.ts, la chute jouée par la simulation
// (choc dans le dos), les dix profils et les cinq corps du paquet. Le maillage de repos du corps affiché est déplacé ici avec ses
// quatre os par sommet (la couche, elle, ne lit que quelques sommets avec leur os dominant) : hauteurs de la poitrine, de la tête,
// des mains et des coudes au repos, rien sous le sol ; miroir une personne sur deux ; passages image par image à 120 et 60 Hz,
// horloge décalée de ±2 ms. `T171_MESURE=1` écrit les mesures sans les juger ; avec MOU à 0 dans chute.ts (l'ancienne pose, essayé) 4 des 5 mesures de hauteur tombent.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { makeBody, stepKnocked, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { floorPed } from '@shared/punch';
import { RISE_RATE } from '@shared/takedown';
import { etaleVentre, miroirVentre } from '../src/personnages/ventre';
import { MODELES, TOUR } from '../src/personnages/sosies';
import { PROFILE_COUNT } from '../src/people';

const MESURE = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T171_MESURE;
const NB = 22, HAND = [9, 13], COUDE = [8, 12], EPAULE = [7, 11], HEAD = 5, CHEST = [2, 3], DT = 1 / 60;
const pire: Record<string, number> = {};
const note = (nom: string, v: number, sens = 1) => { if (pire[nom] === undefined || v * sens > pire[nom] * sens) pire[nom] = Math.round(v * 1000) / 1000; };
let b: Banc;

type Repos = { poitrine: number; tete: number; mainBas: number[]; mainHaut: number[]; coude: number[]; sous: number; face: number; main: number[][]; epaule: number[][] };
type Mes = { repos: Repos; chute: number; relache: number; ramasse: number; reste: number; tenues: number };

/** Hauteurs du maillage posé (m) : chaque sommet suit ses quatre os. */
function peau(i: number): Repos {
  const { P, J } = b, { pos, bi, bw } = P.maillage(i), R = P.gabarit(i)!.R, nv = pos.length / 3;
  const q = Array.from({ length: NB }, (_, k) => new THREE.Quaternion().fromArray(J, NB * 3 + 1 + k * 4)), v = new THREE.Vector3(), w = new THREE.Vector3();
  const r: Repos = { poitrine: 9, tete: 9, mainBas: [9, 9], mainHaut: [-9, -9], coude: COUDE.map(k => J[k * 3 + 1]), sous: 9, face: v.set(1, 0, 0).applyQuaternion(q[HEAD]).z,
    main: HAND.map(k => [J[k * 3], J[k * 3 + 1], J[k * 3 + 2]]), epaule: EPAULE.map(k => [J[k * 3], J[k * 3 + 1], J[k * 3 + 2]]) };
  for (let s = 0; s < nv; s++) {
    let y = 0, dom = 0, m = 0;
    for (let j = 0; j < 4; j++) { const p = bw[s * 4 + j], o = bi[s * 4 + j]; if (p <= 0) continue; if (p > m) { m = p; dom = o; }
      w.set(pos[s * 3] - R[o * 3], pos[s * 3 + 1] - R[o * 3 + 1], pos[s * 3 + 2] - R[o * 3 + 2]).applyQuaternion(q[o]); y += p * (w.y + J[o * 3 + 1]); }
    r.sous = Math.min(r.sous, y);
    if (CHEST.includes(dom)) r.poitrine = Math.min(r.poitrine, y); else if (dom === HEAD) r.tete = Math.min(r.tete, y);
    else for (const c of [0, 1]) if (dom === HAND[c]) { r.mainBas[c] = Math.min(r.mainBas[c], y); r.mainHaut[c] = Math.max(r.mainHaut[c], y); }
  }
  return r;
}

/** Choc dans le dos à 0,2 s, à terre `sol` s, relevé ; la personne `i` porte la clé `cle` (tirage du miroir et de l'étalement). */
function joue(i: number, pf: number, hz: number, cle: number, sol = 1.9): Mes {
  const { P, J } = b, par = hz / 60; P.hide(i); P.look(i, pf, 0x808080);
  const p: Ped = makeBody(makeWalker(10 + i * 3, 5, 0.3));
  let t = 9000 + i * 3.7, prev: number[][] | null = null, tChute = -1, repos: Repos | null = null;
  const m = { chute: 0, relache: 0, ramasse: 0, reste: 0, tenues: 0 }, ms: number[][] = [];
  for (let f = 0; f < 5 * hz; f++) {
    const ts = Math.floor(f / par) / 60;
    if (f % par === 0) {
      if (Math.abs(ts - 0.2) < 1e-6) { floorPed(p, Math.cos(0.3), Math.sin(0.3)); p.down = sol; tChute = ts; }
      if (p.down > 0) stepKnocked(p, DT); else if (p.tilt > 0) p.tilt = Math.max(0, p.tilt - RISE_RATE * DT);
    }
    t += 1 / hz + (f % 3 - 1) * 0.002;
    P.probe(i); P.pose(i, { x: p.st.x, y: p.st.y, h: p.st.h, phase: 0, speed: 0, lift: p.z, tilt: p.tilt, avant: p.av === 1, cle }, t);
    const cur = HAND.map(k => [J[k * 3] - J[0], J[k * 3 + 1] - J[1], J[k * 3 + 2] - J[2]]);
    const rise = p.down > 0 ? -1 : 1 - p.tilt / (Math.PI / 2), dts = ts - tChute;
    if (prev && tChute >= 0) for (const c of [0, 1]) {
      const d = Math.hypot(cur[c][0] - prev[c][0], cur[c][1] - prev[c][1], cur[c][2] - prev[c][2]);
      if (p.down > 0 && dts < 0.72) m.chute = Math.max(m.chute, d); else if (p.down > 0) m.relache = Math.max(m.relache, d); else if (rise < 0.22) m.ramasse = Math.max(m.ramasse, d); else if (rise < 1) m.reste = Math.max(m.reste, d);
    }
    prev = cur;
    if (rise >= 0.21 && rise <= 0.26) ms.push(HAND.flatMap(k => [J[k * 3], J[k * 3 + 2]]));
    if (!repos && p.down > 0 && p.down < 0.1) repos = peau(i);
  }
  for (const w of ms) for (const c of [0, 2]) m.tenues = Math.max(m.tenues, Math.hypot(w[c] - ms[0][c], w[c + 1] - ms[0][c + 1]));
  P.hide(i);
  if (!repos) throw new Error('jamais allongé');
  return { repos, ...m };
}

function juge(nom: string, pfs: number[], avant?: (pf: number) => void) {
  for (const hz of [120, 60]) for (const pf of pfs) {
    avant?.(pf);
    const cle = pf * 7 + (hz === 60 ? 3 : 0), m = joue(pf % 5, pf, hz, cle), r = m.repos, mir = miroirVentre(cle), et = etaleVentre(cle);
    note(nom + ' poitrine haut', r.poitrine); note(nom + ' poitrine bas', r.poitrine, -1); note(nom + ' tête haut', r.tete); note(nom + ' tête bas', r.tete, -1);
    note(nom + ' main bas, haut', Math.max(...r.mainBas)); note(nom + ' main bas, bas', Math.min(...r.mainBas), -1); note(nom + ' main haut', Math.max(...r.mainHaut));
    note(nom + ' coude haut', Math.max(...r.coude)); note(nom + ' sous le sol', r.sous, -1);
    note(nom + ' chute (m)', m.chute); note(nom + ' ramasse (m)', m.ramasse); note(nom + ' reste (m)', m.reste);
    note(nom + ' relâche / chute', m.relache / m.chute); note(nom + ' ramasse / chute', m.ramasse / m.chute); note(nom + ' reste / chute', m.reste / m.chute); note(nom + ' mains tenues', m.tenues);
    if (MESURE) continue;
    // poitrine, tête et mains au sol, coudes à terre, rien dessous
    expect(r.poitrine, `poitrine ${nom} ${pf}`).toBeLessThan(0.035); expect(r.tete, `tête ${nom} ${pf}`).toBeLessThan(0.04);
    for (const c of [0, 1]) { expect(r.mainBas[c], `main ${nom} ${pf}`).toBeLessThan(0.045); expect(r.mainHaut[c], `main à plat ${nom} ${pf}`).toBeLessThan(0.16); expect(r.coude[c], `coude ${nom} ${pf}`).toBeLessThan(0.11); }
    expect(r.sous, `sous le sol ${nom} ${pf}`).toBeGreaterThan(-0.03);
    // miroir : le visage tourné de l'autre côté, le bras plié près de la tête de ce côté-là, l'autre le long du corps (ou plié aussi)
    expect(Math.sign(r.face), `visage ${nom} ${pf}`).toBe(mir ? 1 : -1);
    const cote = mir ? 1 : 0, autre = 1 - cote;
    expect(r.main[cote][0] - r.epaule[cote][0], `bras plié ${nom} ${pf}`).toBeGreaterThan(0.12);
    if (et) expect(r.main[autre][0] - r.epaule[autre][0], `second bras plié ${nom} ${pf}`).toBeGreaterThan(0.12); else expect(r.main[autre][0] - r.epaule[autre][0], `bras le long du corps ${nom} ${pf}`).toBeLessThan(-0.2);
    // sans saut : le relâchement bouge les mains moitié moins vite que la chute, leur retour moins vite que la suite du relevé ; elles tiennent ensuite sous la poussée
    expect(m.relache, `relâche ${nom} ${pf} ${hz}`).toBeLessThan(m.chute * 0.5); expect(m.ramasse, `ramasse ${nom} ${pf} ${hz}`).toBeLessThan(m.reste);
    expect(m.tenues, `mains tenues ${nom} ${pf} ${hz}`).toBeLessThan(0.05);
  }
}

describe('à plat ventre, relâché (B326)', () => {
  beforeAll(async () => { b = await banc(6); });
  it('une personne sur deux en miroir, deux étalements', () => {
    let n = 0, e = 0; for (let k = 0; k < 400; k++) { if (miroirVentre(k)) n++; if (etaleVentre(k)) e++; }
    expect(n).toBeGreaterThan(170); expect(n).toBeLessThan(230); expect(e).toBeGreaterThan(120); expect(e).toBeLessThan(200);
    expect(miroirVentre(12)).toBe(miroirVentre(12));
  });
  it('les corps sont mesurés au chargement : aucun maillage relu pendant la chute, profils et corps du paquet', async () => {
    const c = await banc(2), lire = vi.spyOn(THREE.BufferGeometry.prototype, 'getAttribute');
    const tombe = () => { lire.mockClear(); for (let i = 0; i < 2; i++) { const p = makeBody(makeWalker(i * 3, 5, 0)); let t = 10; floorPed(p, 1, 0);
      for (let n = 0; n < 90; n++) { if (p.down > 0) stepKnocked(p, DT); t += DT; c.P.pose(i, { x: p.st.x, y: p.st.y, h: p.st.h, phase: 0, speed: 0, lift: p.z, tilt: p.tilt, avant: true, cle: i }, t); } }
      return lire.mock.calls.filter(a => a[0] === 'aBi').length; };
    c.P.look(0, 0, 0x808080); c.P.look(1, 7, 0x808080); expect(tombe()).toBe(0);
    await chargerPaquet(c); c.P.hide(0); c.P.hide(1); expect(c.P.gabarit(1)!.pf).toBeGreaterThanOrEqual(10); expect(tombe()).toBe(0);
    // témoin : un maillage relu est bien compté
    lire.mockClear(); c.P.maillage(0); expect(lire.mock.calls.filter(a => a[0] === 'aBi').length).toBe(1); lire.mockRestore();
  });
  it('sur les dix profils', () => juge('profil', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]));
  it('sur les huit corps du paquet', async () => {
    await chargerPaquet(b);
    for (let i = 0; i < 5; i++) { b.P.look(i, i, 0x808080); expect(b.P.gabarit(i)!.pf).toBeGreaterThanOrEqual(10); }
    // T303 : la personne jouée (rang k mod 5) est mise à une place de garde-robe qui porte le modèle k, et on le relit sur le corps dessiné
    const vus = new Set<number>();
    juge('paquet', Array.from({ length: MODELES }, (_, k) => k), k => { const t = [0, 1, 2, 3, 4]; t[k % 5] = TOUR.indexOf(k); b.P.places(t); const pf = b.P.gabarit(k % 5)!.pf; expect(pf).toBe(PROFILE_COUNT + k); vus.add(pf); });
    expect(vus.size).toBe(MODELES);
    if (MESURE) console.log(JSON.stringify(pire, null, 1));
  });
});
