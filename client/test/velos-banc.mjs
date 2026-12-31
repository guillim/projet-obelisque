// T563 (propriétaire, 26 déc. : « tous les vélos doivent se conduire, où qu'ils soient ») : chaque vélo de chaque lieu et de la
// place se prend depuis un endroit où l'on va à pied, contre les vrais solides, puis roule ; aucun vélo ne reste cuit dans un paquet.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { expect, vi } from 'vitest';
import { G_SCOOTER, G_VELO } from '@shared/montures';
import { descendre, M_RIEN, makeMonture, makeScooters, makeTrotts, makeVelos, monter, PORTEE_TROTT, pasTrott, rendre, trottProche, veillerZone } from '@shared/trottinette';
import { makeWalker } from '@shared/walker';
import { fermerZone, GRILLE, makeProps, ouvrirZone, PORTE_MIN, poserRonds, RACKS, SCOOTERS, STATICS, VELOS_PLACE } from '@shared/world';
import { ZONES } from '@shared/zones';
import { buildTrottinettes, FONDU_M, PORTEE } from '../src/jeu/trottinettes';
import { charger, grille, HORS_JEU, marcher, monter as monterZone, PAS } from './lieu/monde.mjs';
import { tranches } from './tranches';

// T1203 : 3 fichiers (`velos-1` à `velos-3.test.mjs`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 3, COUPES = [8, 22];
const T = tranches(PARTS, COUPES), { describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = part => T.jouer(part);

const DT = 1 / 60, AVEC = [...ZONES, ...HORS_JEU].filter(z => z.velos?.length || z.scooters?.length);
const source = f => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

/** Un endroit atteint (case 2) d'où le bouton MONTER désigne l'engin `k`. */
function doù(G, g, l, k) {
  let r = null;
  G.autour(l[k].x, l[k].y, PORTEE_TROTT, c => { if (!r && g[c] === 2 && trottProche(l, G.x(c), G.y(c)) === k) r = [G.x(c), G.y(c)]; });
  return r;
}
/** Monte, roule 2 s dans le meilleur des huit caps, descend : rend la distance parcourue ; le vélo est remis à sa place. */
function rouler(l, k, [x, y], props) {
  let mieux = 0;
  for (let i = 0; i < 8; i++) {
    const m = makeMonture(), s = makeWalker(x, y, l[k].h), a = { cars: [], props, gens: [], n: 0 }, dx = Math.cos(i * Math.PI / 4), dy = Math.sin(i * Math.PI / 4);
    monter(m, l, k, x, y);
    for (let n = 0; n < 40; n++) pasTrott(m, l, s, 0, 0, a, DT);
    const x0 = s.x, y0 = s.y;
    let jete = false;
    for (let n = 0; n < 120 && !jete; n++) jete = pasTrott(m, l, s, dx, dy, a, DT) > 0;
    const d = jete ? 0 : Math.hypot(s.x - x0, s.y - y0);
    descendre(m);
    for (let n = 0; n < 600 && m.e !== M_RIEN; n++) pasTrott(m, l, s, 0, 0, a, DT);
    expect(m.e, 'descendu').toBe(M_RIEN);
    rendre(l[k], { x: l[k].x0, y: l[k].y0, h: l[k].h0 });
    mieux = Math.max(mieux, d);
  }
  return mieux;
}

describe('vélos des lieux (T563)', () => {
  it('le catalogue donne les places des paquets, et les rues en ont', async () => {
    for (const z of [...ZONES, ...HORS_JEU]) { const { vie } = (await charger(z.nom)).paquet; expect([z.velos ?? [], z.scooters ?? []], z.nom).toEqual([vie.velos ?? [], vie.scooters ?? []]); }
    expect(ZONES.find(z => z.nom === 'madeleine').scooters).toHaveLength(3);
    // T1022 (B676) : quatre et trois rue Royale, un groupe par trottoir
    expect(ZONES.find(z => z.nom === 'royale').scooters.map(([x]) => Math.sign(x))).toEqual([-1, -1, -1, -1, 1, 1, 1]);
    expect(AVEC.map(z => z.nom)).toEqual(expect.arrayContaining(['madeleine', 'tronchet', 'haussmann', 'havre', 'augustin']));
  });
  it('plus un vélo ni un scooter cuit dans un paquet ni dans un outil qui dessine', async () => {
    expect(source('tools/lieux/commun/mobilier_rue.py')).not.toMatch(/def (velo|scooter)\b/);
    for (const f of ['tools/lieux/commun/brouillon.py', 'tools/map/zones_royale.py']) expect(source(f), f).not.toMatch(/\b(velo|scooter)\(/);
    // l'ancien vélo cuit portait une boîte de 0,4 × 1,7 m, à hauteur 1 ; les trois de la rue Royale tenaient dans une de 2 × 6 m, les scooters de la Madeleine dans une de 1,8 × 2,6 m
    for (const z of [...ZONES, ...HORS_JEU]) for (const q of (await charger(z.nom)).paquet.sim.solides) {
      const [a, b] = [q.hw, q.hh].sort((u, v) => u - v);
      expect(q.tag === 'zone-borne' && ((a === 0.2 && b === 0.85) || (a === 1 && b === 3) || (a === 0.9 && b === 1.3 && Math.abs(q.y - 634.25) < 1)), `${z.nom} (${q.x} ; ${q.y})`).toBe(false);
    }
  });
  for (const z of AVEC) it(`${z.nom} : chaque vélo et chaque scooter se prend depuis la rue et roule`, async () => {
    const { cat, paquet } = await charger(z.nom), sim = paquet.sim;
    // tout ce qui arrête un marcheur, zone ouverte et lisses levées (voitures garées comprises)
    const fixes = monterZone(cat, paquet).statics;
    const places = [...cat.velos ?? [], ...cat.scooters ?? []];
    const velos = [...makeVelos(), ...makeScooters()], siens = velos.map((t, k) => k).filter(k => places.some(([x, y]) => velos[k].x0 === x && velos[k].y0 === y));
    // une zone du catalogue absente du jeu : ses vélos ne sont pas dans la liste, on les y met
    expect(siens.length, 'dans la liste du jeu').toBe(HORS_JEU.includes(z) ? 0 : places.length);
    expect(siens.filter(k => velos[k].genre === G_SCOOTER)).toHaveLength(HORS_JEU.includes(z) ? 0 : cat.scooters?.length ?? 0);
    ouvrirZone(sim, cat.porte);
    try {
      for (const t of velos) veillerZone(t);
      const G = grille(cat, sim), g = marcher(G, cat, sim, [...fixes, ...velos.filter(t => !t.absente).map(t => ({ ...t.rond }))]);
      for (const k of siens) {
        const ou = doù(G, g, velos, k), nom = `engin (${velos[k].x0} ; ${velos[k].y0})`;
        expect(ou, `${nom} : MONTER depuis un endroit atteint`).not.toBeNull();
        expect(rouler(velos, k, ou, []), `${nom} : il part`).toBeGreaterThan(3);
      }
    } finally {
      if (cat.porte >= 0) PORTE_MIN[cat.porte] = 0; else GRILLE.min = 0;
      fermerZone(cat.nom, cat.porte);
      for (const t of velos) veillerZone(t);
    }
    // zone refermée : ni solide ni à prendre ; rouverte : revenus ; puis les ronds des vélos de la place s'en vont avec la liste
    for (const k of siens) expect([velos[k].absente, STATICS.includes(velos[k].rond)]).toEqual([true, false]);
    ouvrirZone(sim, cat.porte);
    try { for (const k of siens) { veillerZone(velos[k]); expect([velos[k].absente, STATICS.includes(velos[k].rond)]).toEqual([false, true]); } }
    finally { fermerZone(cat.nom, cat.porte); for (const t of velos) veillerZone(t); poserRonds(velos.map(t => t.rond), false); }
  });
});

describe('vélos de la place (T563)', () => {
  const props = makeProps(), velos = makeVelos(), trotts = makeTrotts();
  /** Cases de 0,25 m atteintes à pied depuis 8 m au sud de la rangée. */
  function autour(r) {
    const X0 = r.x - 12, Y0 = r.y - 10, L = 96, H = 80, g = new Uint8Array(L * H);
    const G = { x: c => X0 + (c % L + 0.5) * PAS, y: c => Y0 + (Math.floor(c / L) + 0.5) * PAS,
      autour: (x, y, rayon, f) => { for (let c = 0; c < L * H; c++) if (Math.hypot(G.x(c) - x, G.y(c) - y) <= rayon) f(c); } };
    const file = [];
    for (let c = 0; c < L * H; c++) {
      const w = makeWalker(G.x(c), G.y(c), 0), s = { x: w.x, y: w.y };
      const libre = !STATICS.some(q => Math.hypot(q.x - s.x, q.y - s.y) < 6 && (q.kind === 'circle' ? Math.hypot(q.x - s.x, q.y - s.y) < q.r + 0.3 : Math.abs(s.x - q.x) < q.hw + 0.3 && Math.abs(s.y - q.y) < q.hh + 0.3))
        && !props.some(p => Math.hypot(p.x - s.x, p.y - s.y) < p.r + 0.3);
      g[c] = libre ? 1 : 0;
    }
    const d = (Math.floor(2 / PAS)) * L + Math.floor(12 / PAS);
    expect(g[d], 'départ libre').toBe(1);
    g[d] = 2; file.push(d);
    for (let k = 0; k < file.length; k++) for (const v of [file[k] - 1, file[k] + 1, file[k] - L, file[k] + L]) if (v >= 0 && v < L * H && g[v] === 1) { g[v] = 2; file.push(v); }
    return [G, g];
  }
  it('trois par rangée d’arceaux, pris depuis le trottoir, roulent ; les trottinettes se prennent toujours', () => {
    expect(VELOS_PLACE.length).toBe(3 * RACKS.length);
    for (const t of velos) veillerZone(t);
    for (const r of RACKS) {
      const [G, g] = autour(r);
      VELOS_PLACE.forEach(([x, y], k) => {
        if (Math.abs(x - r.x) > 3 || Math.abs(y - r.y) > 3) return;
        expect([velos[k].genre, velos[k].absente]).toEqual([G_VELO, false]);
        const ou = doù(G, g, velos, k);
        expect(ou, `vélo (${x} ; ${y})`).not.toBeNull();
        expect(rouler(velos, k, ou, props)).toBeGreaterThan(3);
      });
      const tous = [...trotts, ...velos];
      SCOOTERS.forEach(([x, y], k) => { if (Math.hypot(x - r.x, y - r.y) < 5) expect(doù(G, g, tous, k), `trottinette (${x} ; ${y})`).not.toBeNull(); });
    }
  });
});

describe('dessin des vélos (T563)', () => {
  // un canevas factice : la tache de contact se peint sans navigateur
  const toile = { getContext: () => new Proxy({}, { get: (_o, k) => (k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true }) };
  const vues = () => {
    vi.stubGlobal('document', { createElement: () => toile });
    const scene = new THREE.Scene(), v = buildTrottinettes(scene), cam = new THREE.PerspectiveCamera(60, 2, 0.1, 500);
    cam.position.set(0, 1, 0); cam.lookAt(10, 1, 0); cam.updateMatrixWorld();
    return { v, cam, im: scene.getObjectByName(`monture-${G_VELO}`) };
  };
  it('quarante vélos en vue sont tous dessinés', () => {
    const { v, cam, im } = vues();
    v.debut(cam); for (let k = 0; k < 40; k++) v.poser(G_VELO, k, 10 + k, 0, 0, 0, 0); v.fin();
    expect(im.count).toBe(40);
  });
  it('au bout de la portée, le vélo rapetisse au lieu de paraître d’un coup', () => {
    const { v, cam, im } = vues(), M = new THREE.Matrix4(), S = new THREE.Vector3();
    const taille = d => { v.debut(cam); v.poser(G_VELO, 0, d, 0, 0, 0, 0); v.fin(); if (!im.count) return 0; im.getMatrixAt(0, M); return S.setFromMatrixScale(M).x; };
    expect(taille(PORTEE - FONDU_M - 1)).toBeCloseTo(1, 5);
    for (let d = PORTEE - FONDU_M - 1; d < PORTEE + 1; d += 0.2) expect(Math.abs(taille(d + 0.2) - taille(d)), `à ${d} m`).toBeLessThan(0.05);
  });
});
