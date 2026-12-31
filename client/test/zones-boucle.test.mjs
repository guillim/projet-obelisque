// T500 : des zones en boucle (docs/lieux/moteur.md, « Chained zones »), jouées avec le vrai moteur, le vrai cycle et le vrai bornage sur un
// catalogue d'essai (boucle-essai.mjs). Chaque essai a son témoin : le changement du moteur qui le fait échouer est dans PROGRESS.md, T500.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../../shared/lieux', async () => ({ LIEUX: (await import('./boucle-essai.mjs')).BOUCLE }));
const M = vi.hoisted(() => ({ cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false }, rentrees: [] }));
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, pedSt: M.pedSt, PED_N: 1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', async () => { const { CAR_SLOTS } = await import('@shared/proto');
  return { placeLibre: () => true, aSaPlace: i => { [M.cars[i].s.x, M.cars[i].s.y] = CAR_SLOTS[i]; M.rentrees.push(i); } }; });
import { BOUCLE, JARDIN, PAQUETS, RUE, TOUR } from './boucle-essai.mjs';
import { defautsChaine } from './lieu/chaine.mjs';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { controler } from './lieu/regles.mjs';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { makeCar } from '@shared/car';
import { CAR_SLOTS } from '@shared/proto';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { staticGap, STATICS, stepClosures } from '@shared/world';
import { AIRES_V, LIEE, NIVEAU, PARENT, porteEnVue, PORTES, porteVers, rangEn, versAire, VUE_M, ZONES } from '@shared/zones';
import { brancherZones, etatZones, imageZones, pasZones, viesOuvertes } from '../src/zones/zones';
import { approche } from '../src/zones/cycle';
import { arbreCache } from '../src/zones/masque';
import { zoneOccupee } from '../src/jeu/zones-mobiles';

const DT = 1 / 60, [P, R, J, C, L] = [0, 1, 2, 3, 4], NOMS = BOUCLE.map(z => z.nom), ENVERS = [...TOUR].reverse();
const camera = new THREE.PerspectiveCamera(), PAS_MS = 0.1, V = 12, MOTO = 62;
let scene, t = 0, ici = -1, retard = 0.3, permis = true, force = false, casse = '', max, retraits = [], avant = [], heure = 0, voir = null;
const demandes = [];
beforeAll(() => {
  scene = new THREE.Scene(); const mat = new THREE.MeshBasicMaterial(); mat.name = 'vcFlatP'; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), mat));
  for (const [nom, x, y] of [['banc-de-la-place', 0, 40], ['commun', 90, 90], ['bas', 80, 90]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4), new THREE.MeshBasicMaterial()); m.name = nom; m.position.set(x, 0, -y); scene.add(m); }
  scene.updateMatrixWorld(true);
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
  const packs = PAQUETS();
  vi.stubGlobal('fetch', async u => { const nom = u.split('/').pop(); demandes.push(nom.split('-')[0]); const pret = t + retard; while (t < pret) await new Promise(r => setImmediate(r)); return new Response(casse && nom.startsWith(casse) ? 'abîmé' : packs[nom]); });
  vi.stubGlobal('DecompressionStream', undefined);
  // l'heure suit l'horloge simulée : le même travail par image sur toute machine (zones-chaine.test.mjs)
  vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + PAS_MS, t * 1000)));
  brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera, veille: () => {} });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const E = k => etatZones()[k], plein = z => z.etat !== 'repos' && z.etat !== 'echec', chargee = k => plein(E(k)), vues = () => NOMS.filter((_, k) => E(k).vue);
const objet = nom => scene.getObjectByName(nom), dessine = nom => { const o = objet(nom); return !!o && o.visible && o.layers.test(camera.layers); };
/** Un pas du jeu, puis une image, la caméra 3 m derrière. Relève toute zone retirée de l'image alors que sa porte se voit. */
function pas(s) {
  t += DT; ici = rangEn(s.x, s.y, ici);
  pasZones(t, s.x, s.y, s.vx, s.vy, permis, force, zoneOccupee(s, t, force));
  const v = Math.hypot(s.vx, s.vy) || 1; camera.position.set(s.x - 3 * s.vx / v, 2.9, -(s.y - 3 * s.vy / v)); scene.updateMatrixWorld(); imageZones(false); stepClosures([], DT);
  const e = etatZones(); let c = 0, n = 0;
  for (let k = 0; k < e.length; k++) { if (plein(e[k])) c++; if (e[k].vue) n++;
    if (avant[k] && !e[k].vue) { const p = PORTES[porteVers(k, ici)], d = Math.hypot(p.x - s.x, p.y - s.y); if (d < VUE_M && porteEnVue(s.x, s.y, p)) retraits.push([NOMS[k], Math.round(d)]); }
    avant[k] = e[k].vue; }
  max.chargees = Math.max(max.chargees, c); max.vues = Math.max(max.vues, n); voir?.(s);
}
const souffler = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
const marche = (s, dx, dy, v) => stepWalker(s, dx, dy, { ...DEFAULT_WALKER, speed: v }, [], DT);
/** Une moto à fond : un rond qui file droit, arrêté par l'aire des voitures et par les lisses. */
const file = (s, dx, dy, v) => { s.vx = dx * v; s.vy = dy * v; s.x += s.vx * DT; s.y += s.vy * DT; const o = { x: 0, y: 0 };
  if (STATICS.some(b => b.tag === 'ouv-lisse' && staticGap(b, s.x, s.y) < 1)) { s.x -= s.vx * DT; s.y -= s.vy * DT; s.vx = s.vy = 0; } else if (versAire(s.x, s.y, 1, o, AIRES_V)) { s.x = o.x; s.y = o.y; s.vx = s.vy = 0; } };
/** Suit les points ; renvoie le plus grand déplacement d'un pas et le nombre de pas où il a été retenu. */
async function parcours(s, points, v, avancer) {
  let saut = 0, retenu = 0;
  for (const [x, y] of points) for (let n = 0; Math.hypot(x - s.x, y - s.y) > Math.max(0.5, v * DT); n++) {
    if (n > 60 * (25 + 1300 / v)) throw new Error(`bloqué en (${s.x.toFixed(1)}, ${s.y.toFixed(1)}) vers (${x}, ${y}) : ${NOMS.map((_, k) => E(k).etat)}`);
    const d = Math.hypot(x - s.x, y - s.y), x0 = s.x, y0 = s.y; avancer(s, (x - s.x) / d, (y - s.y) / d, v);
    const m = Math.hypot(s.x - x0, s.y - y0); saut = Math.max(saut, m); if (m < 0.4 * v * DT) retenu++;
    pas(s); if (n % 4 === 0) await souffler();
  }
  return { saut, retenu };
}
async function rester(s, secondes) { s.vx = s.vy = 0; for (let i = 0; i < secondes / DT; i++) { pas(s); if (i % 20 === 0) await souffler(); } }
/** Pousse contre une porte fermée pendant `secondes`. */
async function pousser(s, dx, dy, secondes) { for (let i = 0; i < secondes / DT; i++) { marche(s, dx, dy, V); pas(s); if (i % 4 === 0) await souffler(); } }
beforeEach(async () => {
  M.cars.length = 0; for (const [x, y, h] of CAR_SLOTS) M.cars.push({ s: makeCar(x, y, h), remote: false });
  M.remotes.length = 0; M.rentrees.length = 0; M.net.online = false; retard = 0.3; permis = true; casse = ''; voir = null; max = { chargees: 0, vues: 0 };
  force = true; await rester(makeWalker(-60, -100, 0), 0.1); force = false;
  max = { chargees: 0, vues: 0 }; retraits = []; demandes.length = 0;
  expect(NOMS.filter((_, k) => chargee(k))).toEqual([]);
});

describe('le graphe des portes', () => {
  it('une table : portes de parent puis liens ; la porte du plus court chemin', () => {
    expect([PARENT, NIVEAU, LIEE]).toEqual([[-1, -1, -1, J, C], [1, 1, 1, 2, 3], [false, true, false, false, true]]);
    expect(PORTES.map(p => [p.a, p.b])).toEqual([[-1, P], [-1, R], [-1, J], [J, C], [C, L], [L, R]]);
    const LIEN = 5;
    expect([porteVers(R, L), porteVers(L, R), porteVers(R, -1), porteVers(L, C), porteVers(C, L)]).toEqual([LIEN, LIEN, R, L, L]);
    // par la rue, le palais est à deux portes de la place ; par le jardin, à trois
    expect([porteVers(L, -1), porteVers(R, C), porteVers(J, R), porteVers(C, -1)]).toEqual([LIEN, LIEN, J, C]);
  });
  it('dans le recouvrement d\'un lien, son plan décide, avec un mètre de marge', () => {
    expect([rangEn(1100, 262.5, L), rangEn(1100, 261.3, L), rangEn(1100, 261.3, R), rangEn(1100, 260.5, R)]).toEqual([R, L, R, L]);
  });
});

describe('le tour complet', () => {
  for (const [nom, v, avancer] of [['à pied', V, marche], ['à 62 m/s', MOTO, file]]) it(`${nom}, dans les deux sens : deux zones chargées et dessinées au plus, rien ne saute, rien ne part en vue`, async () => {
    const s = avancer === marche ? makeWalker(5, 120, 0) : { x: 5, y: 20, h: 0, vx: 0, vy: 0 }; if (avancer === file) retard = 0.6;
    const rangs = new Set(); voir = () => rangs.add(ici); let gens = 0;
    for (const points of [TOUR, ENVERS]) {
      demandes.length = 0; rangs.clear(); gens = 0;
      voir = () => { rangs.add(ici); if (ici === L && vues().includes('rue')) gens = Math.max(gens, viesOuvertes().length); };
      const r = await parcours(s, points, v, avancer);
      expect(r.saut).toBeLessThan(v * DT + 0.02); if (avancer === file) expect(r.retenu).toBe(0);
      expect([...rangs].sort()).toEqual([-1, R, J, C, L]); expect(gens).toBe(2);
      // chaque zone demandée au plus une fois par tour
      expect(new Set(demandes).size).toBe(demandes.length);
    }
    expect(max).toEqual({ chargees: 2, vues: 2 }); expect(retraits).toEqual([]);
  });
  it('demi-tour à chaque porte, cinq fois : rien ne recharge, les deux zones restent dessinées', async () => {
    const s = makeWalker(5, 120, 0);
    for (const [avantPorte, a, b, deux] of [[TOUR.slice(1, 3), [1100, 266], [1100, 256], ['rue', 'palais']], [TOUR.slice(3, 4), [955, 0], [945, 0], ['cour', 'palais']], [[], [595, 0], [585, 0], ['jardin', 'cour']]]) {
      await parcours(s, [...avantPorte, a], V, marche); await rester(s, 3); await parcours(s, [b, a], V, marche); const n = demandes.length;
      for (let i = 0; i < 5; i++) await parcours(s, [b, a], V, marche);
      expect(demandes.length).toBe(n); expect(vues()).toEqual(deux);
    }
    expect(retraits).toEqual([]);
  });
});

describe('la porte d\'un lien', () => {
  it('fermée tant que l\'autre zone n\'est pas prête : sa barrière fait signe puis s\'enfonce, dans les deux sens, et l\'aire ne s\'ouvre qu\'ensuite', async () => {
    const s = makeWalker(5, 120, 0); await parcours(s, TOUR.slice(1, 3), V, marche);
    for (const [depuis, vers, mur] of [['rue', 'palais', 259 + WALKER_R], ['palais', 'rue', 262.9 - WALKER_R]]) {
      const sens = vers === 'rue' ? 1 : -1, k = NOMS.indexOf(vers), dela = () => (s.y - mur) * sens > 0.01, h = [];
      // l'autre zone est partie : loin d'elle, puis retour à la porte, son paquet en retard
      retard = 0.3; await parcours(s, vers === 'rue' ? [[1100, 0], [960, 0]] : [[800, 290]], V, marche); await rester(s, 21); expect(chargee(k)).toBe(false);
      retard = 14; await parcours(s, vers === 'rue' ? [[1100, 0], [1100, 250]] : [[1100, 290], [1100, 272]], V, marche);
      const porte = objet(`zone-${depuis}-porte-${vers}`); expect(porte.visible).toBe(true);
      const signe = []; voir = () => signe.push(porte.matrix.elements[13]); await pousser(s, 0, sens, 3); voir = null;
      expect(E(k).etat).toBe('charge'); expect(Math.min(...signe)).toBeLessThan(-0.05); expect(Math.min(...signe)).toBeGreaterThan(-0.2); expect(Math.abs(s.y - mur)).toBeLessThan(0.1); expect(dessine(`zone-${depuis}-loin-${vers}`)).toBe(true);
      let passe = false; for (let i = 0; i < 60 * 14 && !passe; i++) { marche(s, 0, sens, V); h.push(porte.matrix.elements[13]); const vu = porte.visible; passe = dela(); if (passe) expect(vu).toBe(false); pas(s); if (i % 4 === 0) await souffler(); }
      expect(passe).toBe(true); expect(Math.min(...h)).toBeLessThan(-1);
      // la vue lointaine de l'une a cédé à l'autre
      expect(dessine(`zone-${depuis}-loin-${vers}`)).toBe(false); await parcours(s, [[1100, vers === 'rue' ? 280 : 200]], V, marche);
    }
  });
  it('paquet abîmé : la porte tient, un essai toutes les 30 s, et l\'on passe dès qu\'il est lisible, par le lien comme vers la parente', async () => {
    const s = makeWalker(5, 120, 0); await parcours(s, [[5, 290], [900, 290]], V, marche);
    for (const [nom, k, pres, dx, dy, la] of [['palais', L, [[1100, 290], [1100, 266]], 0, -1, [1100, 0]], ['cour', C, [[960, 0]], -1, 0, [700, 0]]]) {
      casse = nom; await parcours(s, pres, V, marche); await pousser(s, dx, dy, 5); expect([E(k).echecs, E(k).vue]).toEqual([1, false]);
      expect((s.x - la[0]) * -dx + (s.y - la[1]) * -dy).toBeGreaterThan(200); casse = ''; await rester(s, 32); expect(E(k).vue).toBe(true); await parcours(s, [la], V, marche); expect([ici, E(k).vue]).toEqual([k, true]);
    }
  });
  it('téléphone à la finesse minimale : on repart d\'où l\'on vient, par le lien ou par la parente ; la porte par où l\'on n\'est pas venu reste fermée', async () => {
    const s = makeWalker(5, 120, 0), venir = async points => { permis = true; await parcours(s, points, V, marche); await rester(s, 21); permis = false; };
    // venu par la rue : elle se rouvre, et la parente aussi, jusqu'à la place
    await venir([...TOUR.slice(1, 4), [1000, 0]]); expect([ici, chargee(R)]).toEqual([L, false]);
    await parcours(s, [[1100, 0], [1100, 290], [800, 290]], V, marche); expect(ici).toBe(R);
    await rester(s, 21); await parcours(s, [[5, 290], [5, 120]], V, marche); expect(ici).toBe(-1);
    await venir([...TOUR.slice(1, 4), [1000, 0]]); await parcours(s, TOUR.slice(4), V, marche); expect(ici).toBe(-1);
    // venu par le jardin : la rue ne s'ouvre pas, le retour oui
    await venir(ENVERS.slice(1, 5)); await parcours(s, [[1100, 250]], V, marche); await pousser(s, 0, 1, 6); expect([E(R).etat, E(L).vue]).toEqual(['repos', true]); expect(s.y).toBeLessThan(262.9);
    await parcours(s, TOUR.slice(3), V, marche); expect(ici).toBe(-1);
  });
});

describe('une chaîne sans murs', () => {
  it('la place et le jardin sortent du dessin, et y reviennent, dans l\'image où la vue peinte de la cour prend leur place', async () => {
    const s = makeWalker(98, 0, 0), etats = new Set(), bascules = []; let d0 = null;
    voir = q => { if (ici !== C) return; const e = [dessine('banc-de-la-place'), vues().includes('jardin'), !arbreCache(0, 100), !objet('zone-cour-loin').userData.tue].map(Number).join(''); etats.add(e); if (d0 !== null && e !== d0) bascules.push(Math.round(q.x - 590)); d0 = e; };
    await parcours(s, [[112, 0], [700, 0], [780, 0]], V, marche); expect(bascules).toEqual([180]);
    // ±0,2 m autour du seuil : rien ne bat
    for (const x of [769.8, 770.2, 769.8]) await parcours(s, [[x, 0]], 2, marche); expect(bascules).toHaveLength(1);
    await parcours(s, [[700, 0]], V, marche); expect(bascules).toHaveLength(2); expect(bascules[1]).toBeLessThanOrEqual(150);
    // la cour s'en va à son tour : ce que le jardin voile encore ne revient pas avec elle
    await parcours(s, [[400, 0]], V, marche); expect([vues(), dessine('banc-de-la-place'), dessine('bas')]).toEqual([['jardin'], true, false]);
    // jamais une image avec les deux, ni avec aucun
    expect([...etats].sort()).toEqual(['0001', '1110']);
  });
});

describe('ce qui bouge', () => {
  it('une voiture laissée dans chaque zone : le tour se fait dans les deux sens, deux zones dessinées, les voitures ne bougent pas ; seul, elles rentrent et tout se ferme', async () => {
    M.net.online = true; const s = makeWalker(5, 120, 0), poses = [[R, 500, 295], [L, 1105, 100], [C, 760, 8], [J, 300, 8]];
    voir = () => { for (const [k, x, y] of poses) if (ici === k) { const c = M.cars[k].s; c.x = x; c.y = y; } };
    await parcours(s, TOUR, V, marche); voir = null; await parcours(s, ENVERS, V, marche); await parcours(s, [[5, 120]], V, marche);
    expect(poses.map(([k]) => [k, M.cars[k].s.x, M.cars[k].s.y])).toEqual(poses); expect(max).toEqual({ chargees: 4, vues: 2 }); expect(retraits).toEqual([]);
    // seul, de la rue : les autres rentrent, jardin compris, qui tient pourtant à la place comme elle ; puis celle de la rue
    M.net.online = false; s.x = 550; s.y = 290; await rester(s, 62); expect(M.rentrees.sort()).toEqual([J, C, L]);
    s.x = -100; s.y = 165; await rester(s, 65); s.y = -165; await rester(s, 22); expect(M.rentrees.sort()).toEqual([R, J, C, L]); expect(NOMS.filter((_, k) => chargee(k))).toEqual([]);
  });
  it('trois sorties ouvertes derrière la place : la plus lointaine n\'est plus dessinée une fois hors de vue, et revient quand on y va', async () => {
    M.net.online = true; const s = makeWalker(5, 120, 0); M.remotes.push({ x: 0, y: 240 }, { x: 0, y: -240 }, { x: 300, y: 0 });
    await parcours(s, [[5, 180], [5, 120]], V, marche); const o = { x: 5, y: -120, vx: 0, vy: 0 }; await rester(o, 3); o.x = 98; o.y = 0; await rester(o, 3);
    const pres = [P, R, J].map(chargee); o.x = 5; o.y = 120; await rester(o, 0.1); const nord = vues(); o.y = -120; await rester(o, 0.1);
    expect([pres, nord, vues()]).toEqual([[true, true, true], ['rue', 'jardin'], ['pont', 'jardin']]);
  });
  it('deux sorties de la place voulues dans le même pas : une seule charge, celle vers où je vais, et elle n\'est pas abandonnée ensuite (T501, B844)', async () => {
    for (const [x, y, cap, vise] of [[20, 60, 28, 'jardin'], [5, -60, 90, 'rue']]) {
      const s = { x, y, h: 0, vx: MOTO * Math.cos(cap * Math.PI / 180), vy: MOTO * Math.sin(cap * Math.PI / 180) };
      for (const z of [RUE, JARDIN]) expect(approche(z, { x, y, vx: s.vx, vy: s.vy })).toBe(true);
      permis = false; pas(s); expect(NOMS.filter((_, k) => chargee(k))).toEqual([]);
      permis = true; for (let i = 0; i < 20; i++) { pas(s); expect(NOMS.filter((_, k) => chargee(k))).toEqual([vise]); s.x += s.vx * DT; s.y += s.vy * DT; }
      expect(demandes).toEqual([vise]); force = true; pas(s); force = false; demandes.length = 0;
    }
  });
  it('une pièce de la place que deux zones remplacent ne revient pas quand l\'une des deux s\'en va', async () => {
    M.net.online = true; const s = { x: 98, y: 0, vx: 0, vy: 0 }; M.remotes.push({ x: 200, y: 0 }); await rester(s, 3); s.x = 5; s.y = 120; await rester(s, 3);
    expect([vues(), objet('commun').visible]).toEqual([['rue', 'jardin'], false]);
    M.remotes.length = 0; s.x = -60; s.y = 100; await rester(s, 45); expect(vues().length).toBe(1); expect(objet('commun').visible).toBe(false);
    s.y = -100; await rester(s, 45); expect([vues(), objet('commun').visible]).toEqual([[], true]);
  });
});

describe('ce qu\'un lien déclare est contrôlé', () => {
  const casser = (nom, c) => defautsChaine(ZONES.map(z => (z.nom === nom ? { ...z, ...c } : z))).join(' ; '), lien = c => casser('rue', { liens: [{ ...RUE.liens[0], ...c }] });
  it('la boucle d\'essai passe ; zone inconnue, doublon, porte mal placée, place en vue ou recouvrement sans porte sont refusés', () => {
    expect(defautsChaine(ZONES)).toEqual([]);
    expect(lien({ avec: 'nulle-part' })).toContain('nulle-part'); expect(lien({ avec: 'rue' })).toContain('elle-même'); expect(lien({ ny: 2 })).toContain('normée');
    expect(casser('rue', { liens: [RUE.liens[0], RUE.liens[0]] })).toContain('plus d\'une porte'); expect(casser('palais', { liens: [{ avec: 'cour', x: 950, y: 0, nx: 1, ny: 0 }] })).toContain('plus d\'une porte');
    expect(lien({ y: 266 })).toContain('hors de l\'aire'); expect(lien({ y: 258 })).toContain('dépasse');
    expect(casser('rue', { sansPlace: undefined })).toContain('sansPlace'); expect(casser('rue', { sansPlace: 120 })).toContain('sansPlace');
    expect(casser('cour', { repli: [] })).toContain('repli'); expect(casser('jardin', { aire: [...JARDIN.aire, [500, 150, 10, 130]] })).toContain('sans porte');
    expect(defautsChaine(ZONES.map(z => (z.nom === 'palais' ? { ...z, x: 1080 } : z.nom === 'cour' ? { ...z, aire: [...z.aire, [1000, 0, 80.9, 14]] } : z.nom === 'rue' ? { ...z, liens: [{ ...RUE.liens[0], y: 60 }] } : z))).join()).toContain('porte à 63 m');
  });
  it('un lien ouvert aux voitures est une autre porte carrossable derrière un lieu à pied', () => {
    const refus = f => defautsChaine(ZONES.map(f)).filter(d => d.includes('ouverte aux voitures')), apied = noms => z => (noms.includes(z.nom) ? { ...z, pietons: true } : z);
    expect(refus(apied(['jardin', 'cour']))).toEqual([]);
    expect(refus(apied(['jardin', 'cour', 'rue']))).toHaveLength(1);
  });
  it('le paquet de chaque côté porte sa barrière au nom de l\'autre', async () => {
    const packs = PAQUETS(), juge = async (z, ote) => { const x = packs[`${z.nom}-v1.txt`], paquet = await lirePaquet(await decompresser(deBase64(x)), z, x.length);
      return controler({ cat: z, paquet: { ...paquet, source: 'OpenStreetMap', mailles: paquet.mailles.filter(m => m.nom !== ote) } }, ['catalogue']).catalogue.mesure; };
    for (const [z, n] of [[BOUCLE[R], 'porte-palais'], [BOUCLE[L], 'porte-rue']]) { expect(await juge(z)).not.toContain('barrière'); expect(await juge(z, n)).toContain(`barrière ${n} absente`); }
  });
  it('la fiche refuse un lien inconnu, en double, sans tous ses champs ou vers un lieu hors du jeu', () => {
    const racine = mkdtempSync(path.join(tmpdir(), 'boucle-')), depot = path.resolve(import.meta.dirname, '../..');
    try {
      for (const d of ['tools/lieux', 'shared/lieux']) cpSync(path.join(depot, d), path.join(racine, d), { recursive: true });
      const de = n => path.join(racine, 'tools/lieux', n, 'fiche.json'), base = JSON.parse(readFileSync(de('havre'), 'utf8'));
      const essai = liens => { writeFileSync(de('havre'), JSON.stringify({ ...base, catalogue: { ...base.catalogue, liens } }));
        const r = spawnSync('python3', ['-c', 'import sys; sys.path.insert(0, sys.argv[1]); import fiches; fiches.generer()', path.join(depot, 'tools/lieux/commun')], { env: { ...process.env, LIEUX_RACINE: racine, PYTHONDONTWRITEBYTECODE: '1' }, encoding: 'utf8' }); return r.status ? r.stderr : ''; };
      const bon = { avec: 'tuileries', x: 0, y: 0, nx: 1, ny: 0 };
      expect(essai([bon])).toBe(''); expect(readFileSync(path.join(racine, 'shared/lieux/havre.ts'), 'utf8')).toMatch(/liens: \[\{"avec": "tuileries"/);
      expect(essai([{ ...bon, avec: 'ailleurs' }])).toContain('inconnu'); expect(essai([bon, bon])).toContain('plus d\'une porte'); expect(essai([{ ...bon, avec: base.catalogue.parent }])).toContain('plus d\'une porte'); expect(essai([{ avec: 'tuileries', x: 0, y: 0 }])).toContain('champs'); expect(essai([{ ...bon, nx: 2 }])).toContain('normée');
      const t = JSON.parse(readFileSync(de('tuileries'), 'utf8')); writeFileSync(de('tuileries'), JSON.stringify({ ...t, horsJeu: 'essai' })); expect(essai([bon])).toContain('hors du jeu');
    } finally { rmSync(racine, { recursive: true }); }
  });
});
