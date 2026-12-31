// T582 : passages multiples et carrefour, joués avec le vrai moteur, le vrai cycle, le vrai bornage (catalogue d'essai : t582-essai.mjs).
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../../shared/lieux', async original => { const { avecEssais } = await import('./t582-essai.mjs'); return { LIEUX: avecEssais((await original()).LIEUX) }; });
const M = vi.hoisted(() => {
  // jeu/zones.ts lit l'adresse de la page à son chargement : sans elle les zones sont coupées. Pas de `?zones=1` : comme en vrai.
  globalThis.location = { search: '?zonebase=http://essai/', protocol: 'http:' };
  return { cars: [], pedSt: [{ x: 0, y: 0 }], remotes: [], net: { online: false }, rentrees: [], walker: {}, wPrev: {}, note: { textContent: '' }, monde: {} };
});
vi.mock('../src/jeu/monde', () => ({ cars: M.cars, allCarStates: [], pedSt: M.pedSt, PED_N: 1, TEST: false, sx0: 27.8, sy0: -58, sh0: 1.8, walker: M.walker, wPrev: M.wPrev,
  el: () => ({ querySelector: () => M.note }), get scene() { return M.monde.scene; }, get camera() { return M.monde.camera; }, renderer: { initTexture() {}, compileAsync: async () => {} } }));
vi.mock('../src/jeu/voiture', () => ({ mode: 'foot', driving: -1 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: M.remotes }));
vi.mock('../src/net', () => ({ net: M.net }));
vi.mock('../src/jeu/explosions', async () => { const { CAR_SLOTS } = await import('@shared/proto');
  return { placeLibre: () => true, aSaPlace: i => { [M.cars[i].s.x, M.cars[i].s.y] = CAR_SLOTS[i]; M.rentrees.push(i); } }; });
import { ESSAI_H, ESSAI_M, ESSAI_T, ESSAI_V, ESSAI_X, ESSAIS } from './t582-essai.mjs';
import { paquetEssai } from './chaine-essai.mjs';
import { CARREFOUR, defautsCarrefour, defautsChaine } from './lieu/chaine.mjs';
import { makeCar } from '@shared/car';
import { CAR_SLOTS, ZONES_PROTO } from '@shared/proto';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { STATICS, staticGap, stepClosures } from '@shared/world';
import { AIRES_V, CARREFOURS, CHARGES_MAX, enVue, nomPaquet, PORTES, porteProche, porteVers, rangEn, versAire, VUE_M, ZONES } from '@shared/zones';
import { brancherZones, etatZones, imageZones, pasZones, viesOuvertes, zoneIci } from '../src/zones/zones';
import { zoneOccupee } from '../src/jeu/zones-mobiles';

const DT = 1 / 60, NOMS = ZONES.map(z => z.nom), TOUTES = NOMS.map((_, k) => k), [R, T, V, M_, H, X] = TOUTES;
const camera = new THREE.PerspectiveCamera(), demandes = [];
let scene, t = 0, ici = -1, retard = 0, niveau = Infinity, force = false, casse = '', max = { chargees: 0, vues: 0 }, retraits = [], avant = [], levees = 0;
const PAS_MS = 0.1; let heure = 0;
beforeAll(() => {
  scene = new THREE.Scene();
  const mat = new THREE.MeshBasicMaterial(); mat.name = 'vcFlatP';
  scene.add(new THREE.Mesh(new THREE.BufferGeometry(), mat));
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
  const enfants = z => ESSAIS.filter(e => e.parent === z.nom);
  const packs = Object.fromEntries(ZONES.map(z => [nomPaquet(z), paquetEssai(z, z.nom === 'royale' ? [ESSAI_T] : enfants(z))]));
  vi.stubGlobal('fetch', async u => { const nom = u.split('/').pop(); demandes.push(nom); const pret = t + retard; while (t < pret) await new Promise(r => setImmediate(r)); return new Response(casse && nom.startsWith(casse) ? 'abîmé' : packs[nom]); });
  vi.stubGlobal('DecompressionStream', undefined);
  vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + PAS_MS, t * 1000)));
  M.monde.scene = scene; M.monde.camera = camera;
  brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera, veille: () => {} });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const E = k => etatZones()[k], etat = k => E(k).etat, vue = k => E(k).vue, plein = z => z.etat !== 'repos' && z.etat !== 'echec', chargee = k => plein(E(k));
/** Un pas du jeu pour mon joueur `s`, puis une image. Relève ce qui sort de l'image à moins de VUE_M et en vue. */
function pas(s) {
  t += DT; ici = rangEn(s.x, s.y, ici);
  pasZones(t, s.x, s.y, s.vx, s.vy, true, force, zoneOccupee(s, t, force), niveau);
  camera.position.set(s.x, 2.9, -s.y); scene.updateMatrixWorld(); imageZones(false); stepClosures([], DT);
  const e = etatZones(); let c = 0, v = 0;
  for (let k = 0; k < ZONES.length; k++) { if (plein(e[k])) c++; if (e[k].vue) v++;
    if (avant[k] && !e[k].vue && k !== ici) { const p = PORTES[porteProche(porteVers(k, ici), s.x, s.y)], d = Math.hypot(p.x - s.x, p.y - s.y); if (d < VUE_M && enVue(s.x, s.y, p.x, p.y)) retraits.push([NOMS[k], Math.round(d), Math.round(s.x), Math.round(s.y)]); }
    avant[k] = e[k].vue; }
  max.chargees = Math.max(max.chargees, c); max.vues = Math.max(max.vues, v);
}
const souffler = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
/** Avance vers (x, y) ; `retenu` : les pas où il n'a presque pas bougé (barrière). */
async function aller(s, x, y, v, avancer) {
  let saut = 0, retenu = 0;
  for (let n = 0; Math.hypot(x - s.x, y - s.y) > Math.max(0.5, v * DT); n++) {
    if (n > 60 * (20 + 900 / v)) throw new Error(`bloqué en (${s.x.toFixed(1)}, ${s.y.toFixed(1)}) vers (${x}, ${y}) : ${NOMS.map((n, k) => `${n} ${etat(k)}`)}`);
    const d = Math.hypot(x - s.x, y - s.y), x0 = s.x, y0 = s.y; avancer(s, (x - s.x) / d, (y - s.y) / d, v);
    const m = Math.hypot(s.x - x0, s.y - y0); saut = Math.max(saut, m); // le départ d'un segment (le temps de prendre sa vitesse) n'est pas une attente
    if (n > 20 && m < 0.4 * v * DT) retenu++;
    pas(s); if (n % 4 === 0) await souffler();
  }
  return { saut, retenu };
}
const marche = (s, dx, dy, v) => stepWalker(s, dx, dy, { ...DEFAULT_WALKER, speed: v }, [], DT);
/** Une voiture : un rond qui file droit, arrêté par l'aire des voitures et les lisses. */
const file = (s, dx, dy, v) => { s.vx = dx * v; s.vy = dy * v; s.x += s.vx * DT; s.y += s.vy * DT;
  const lisse = STATICS.some(b => b.tag === 'ouv-lisse' && staticGap(b, s.x, s.y) < 1), P = { x: 0, y: 0 };
  if (lisse) { s.x -= s.vx * DT; s.y -= s.vy * DT; s.vx = s.vy = 0; } else if (versAire(s.x, s.y, 1, P, AIRES_V)) { s.x = P.x; s.y = P.y; s.vx = s.vy = 0; } };
async function rester(s, secondes) { s.vx = s.vy = 0; for (let i = 0; i < secondes / DT; i++) { pas(s); if (i % 20 === 0) await souffler(); } }
async function parcours(s, points, v, avancer) { let saut = 0, retenu = 0; for (const [x, y] of points) { const r = await aller(s, x, y, v, avancer); saut = Math.max(saut, r.saut); retenu += r.retenu; } return { saut, retenu }; }
beforeEach(async () => {
  M.cars.length = 0; for (const [x, y, h] of CAR_SLOTS) M.cars.push({ s: makeCar(x, y, h), remote: false });
  M.remotes.length = 0; M.rentrees.length = 0; M.net.online = false; retard = 0.3; niveau = Infinity; casse = '';
  force = true; await rester(makeWalker(-60, -100, 0), 0.1); force = false;
  max = { chargees: 0, vues: 0 }; retraits = []; demandes.length = 0;
  expect(TOUTES.map(etat)).toEqual(TOUTES.map(() => 'repos'));
});

/** De la place au milieu de la rue, puis chacun des quatre passages : l'entrée, le fond, et le zone attendue. */
const BAS = [[5, 120], [5, 620], [0, 645], [0, 850]];
const PASSAGES = [['vignon', V, [[0, 904], [60, 904]]], ['mathurins (est)', V, [[0, 951], [60, 951]]], ['mathurins (ouest)', M_, [[0, 943], [-60, 943]]], ['haussmann', H, [[0, 950], [0, 1000]]]];
const retour = pts => [...pts].reverse().concat([[0, 850]]);

describe('le catalogue d\'essai et ses règles', () => {
  it('passe tel quel ; sans carrefour, sans nom ou à cinq, il est refusé', () => {
    expect(defautsChaine(ZONES)).toEqual([]);
    expect(CARREFOURS[T]).toEqual([V, M_, H]);
    const casser = (nom, c) => defautsChaine(ZONES.map(z => (z.nom === nom ? { ...z, ...c } : z))).join(' | ');
    expect(casser('essai-t', { carrefour: undefined })).toContain('210 m');
    expect(casser('essai-v', { liens: [{ ...ESSAI_V.liens[0], nom: undefined }] })).toContain('plus d\'une porte');
    expect(casser('essai-v', { liens: [ESSAI_V.liens[0], { ...ESSAI_V.liens[0], x: 14, y: 930 }] })).toContain('plus d\'une porte');
    expect(casser('essai-t', { carrefour: ['essai-v', 'essai-m', 'essai-h', 'royale', 'essai-y'] })).toContain('4 au plus');
    expect(casser('essai-t', { carrefour: ['essai-v', 'essai-m', 'essai-h', 'essai-x'] })).toContain('n\'a pas de porte');
    expect(ZONES_PROTO).toBeGreaterThanOrEqual(13);
  });
  it('chaque porte d\'une paire sépare au même endroit', () => {
    expect([rangEn(13.5, 951, T), rangEn(15, 951, T), rangEn(12.5, 951, V), rangEn(13.5, 904, T), rangEn(15, 904, T), rangEn(12.5, 904, V)]).toEqual([T, V, T, T, V, T]);
    expect(PORTES.filter(p => p.a === T && p.b === V).map(p => p.nom ?? '')).toEqual(['', 'mathurins']);
  });
  it('le budget d\'un carrefour est une somme', () => {
    const z = { nom: 'a', carrefour: ['b', 'c'] }, m = q => ({ appels: q, triangles: 50_000, textures: 20 * 1048576 });
    expect(defautsCarrefour(z, { a: m(40), b: m(40), c: m(40) })).toEqual([]);
    expect(defautsCarrefour(z, { a: m(40), b: m(40), c: m(CARREFOUR.appels - 79) }).join()).toContain('appels');
  });
});

describe('au carrefour, à pied', () => {
  for (const [nom, k, pts] of PASSAGES) it(`${nom} : sans attendre, aller et retour, quatre zones au plus, rien ne part en vue`, async () => {
    retard = 1.5;
    const s = makeWalker(5, 20, 1.57); await rester(s, 0.2);
    const a = await parcours(s, [...BAS, ...pts], 6, marche);
    expect([a.retenu, rangEn(s.x, s.y, ici)]).toEqual([0, k]);
    expect([chargee(V), chargee(M_), chargee(H), chargee(T)]).toEqual([true, true, true, true]);
    expect(zoneIci(s.x, s.y)?.cat.nom).toBe(ZONES[k].nom);
    const b = await parcours(s, retour(pts), 6, marche);
    expect([b.retenu, rangEn(s.x, s.y, ici), Math.max(a.saut, b.saut) < 0.2]).toEqual([0, T, true]);
    expect(max.chargees).toBeLessThanOrEqual(CHARGES_MAX); expect(max.vues).toBeLessThanOrEqual(CHARGES_MAX);
    expect(retraits).toEqual([]);
    // aucun paquet du carrefour demandé deux fois : rien ne se charge et se libère tour à tour
    for (const n of ['essai-v', 'essai-m', 'essai-h']) expect(demandes.filter(d => d.startsWith(n)).length, n).toBe(1);
  }, 60_000);
  it('aux seuils (90 m, puis 180 m d\'une porte), un pas de 0,2 m en avant et en arrière ne charge ni ne libère rien', async () => {
    const s = makeWalker(5, 20, 1.57); await rester(s, 0.2);
    const seuil = d => ESSAI_V.y - Math.sqrt(d * d - ESSAI_V.x * ESSAI_V.x);
    // les vingt premiers allers-retours ouvrent le carrefour ; ensuite plus rien ne bouge
    const osciller = async y => {
      const vus = new Set();
      for (let i = 0; i < 40; i++) { s.x = 0; s.y = y + (i % 2 ? 0.2 : -0.2); await rester(s, 0.5); if (i > 19) vus.add(TOUTES.map(k => `${etat(k)} ${vue(k)}`).join()); }
      return vus.size;
    };
    await parcours(s, [...BAS.slice(0, 3), [0, seuil(90)]], 6, marche);
    expect(await osciller(seuil(90))).toBe(1);
    await parcours(s, [[0, 850]], 6, marche); await rester(s, 3);
    await parcours(s, [[0, seuil(180)]], 6, marche);
    expect(await osciller(seuil(180))).toBe(1);
    expect(demandes.filter(d => d.startsWith('essai-v')).length).toBe(1);
  }, 90_000);
  it('témoin : sans le carrefour, on attend devant une barrière', async () => {
    retard = 1.5;
    const sauve = CARREFOURS[T].splice(0);
    try {
      const s = makeWalker(5, 20, 1.57); await rester(s, 0.2);
      await expect(parcours(s, [...BAS, [0, 950], [0, 943], [-60, 943]], 6, marche)).rejects.toThrow(/bloqué en \(-1[0-9.]+, 943/);
    } finally { CARREFOURS[T].push(...sauve); }
  }, 60_000);
  it('les trois rues montrées sont peuplées ensemble, et chaque barrière est son propre maillage', async () => {
    const s = makeWalker(5, 20, 1.57); await rester(s, 0.2);
    await parcours(s, [...BAS, [0, 930]], 6, marche); await rester(s, 3);
    expect(viesOuvertes().length).toBe(4);
    for (const n of ['essai-t-porte-essai-v', 'essai-t-porte-essai-v-mathurins', 'essai-t-porte-essai-m']) expect(scene.getObjectByName(`zone-${n}`).visible, n).toBe(false);
  }, 60_000);
  it('on traverse l\'autre lieu d\'un passage à l\'autre', async () => {
    retard = 1.5;
    const s = makeWalker(5, 20, 1.57); await rester(s, 0.2);
    const a = await parcours(s, [...BAS, [0, 904], [82, 904], [82, 951], [0, 951], [0, 1000], [0, 850]], 6, marche);
    expect([a.retenu, rangEn(s.x, s.y, ici), retraits]).toEqual([0, T, []]);
  }, 60_000);
  it('vers le fond d\'une voisine, le carrefour rend sa place au lieu suivant, et se reforme au retour', async () => {
    retard = 1.5;
    const s = makeWalker(5, 20, 1.57); await rester(s, 0.2);
    const a = await parcours(s, [...BAS, [0, 943], [-250, 943]], 6, marche);
    expect([rangEn(s.x, s.y, ici), chargee(V), chargee(H), a.retenu < 120]).toEqual([X, false, false, true]);
    const b = await parcours(s, [[0, 943], [0, 1000]], 6, marche);
    expect([rangEn(s.x, s.y, ici), b.retenu < 120, retraits]).toEqual([H, true, []]);
    expect(max.chargees).toBeLessThanOrEqual(CHARGES_MAX);
  }, 90_000);
});

describe('au carrefour, en voiture, réseau lent ou en panne', () => {
  for (const [nom, k, pts] of PASSAGES) it(`${nom} à 14 m/s : sans attendre, aller et retour`, async () => {
    retard = 1.5;
    const s = makeWalker(5, 20, 1.57); await rester(s, 0.2);
    const a = await parcours(s, [...BAS, ...pts], 14, file);
    expect([a.retenu, rangEn(s.x, s.y, ici)]).toEqual([0, k]);
    const b = await parcours(s, retour(pts), 14, file);
    expect([b.retenu, rangEn(s.x, s.y, ici)]).toEqual([0, T]);
    expect(max.chargees).toBeLessThanOrEqual(CHARGES_MAX + 1); expect(retraits).toEqual([]);
  }, 60_000);
  it('téléchargement de 8 s : la barrière retient, l\'aire ne s\'ouvre jamais avant elle, et l\'on finit par passer', async () => {
    retard = 8;
    const s = makeWalker(5, 20, 1.57); await rester(s, 0.2);
    const a = await parcours(s, [...BAS, [0, 904], [60, 904], [0, 904], [0, 943], [-60, 943]], 14, file);
    expect([a.retenu > 0, rangEn(s.x, s.y, ici), a.saut < 0.3, retraits]).toEqual([true, M_, true, []]);
  }, 90_000);
  it('un paquet abîmé : sa porte reste close, les autres ouvrent ; réparé, elle ouvre', async () => {
    casse = 'essai-m';
    const s = makeWalker(5, 20, 1.57); await rester(s, 0.2);
    await parcours(s, [...BAS, [0, 904], [60, 904], [0, 943]], 6, marche);
    expect([etat(M_) === 'echec' || E(M_).echecs > 0, etat(H), etat(V)]).toEqual([true, 'ouverte', 'ouverte']);
    s.x = -13; s.y = 943; await rester(s, 0.1); await aller(s, -13.4, 943, 1, marche);
    expect(rangEn(-30, 943, T) === M_ && AIRES_V.some(b => b.x === ESSAI_M.aire[0][0])).toBe(false);
    casse = ''; await rester(s, 35);
    await parcours(s, [[-60, 943]], 6, marche);
    expect(rangEn(s.x, s.y, ici)).toBe(M_);
  }, 90_000);
  it('en ligne : un serveur au niveau 8 laisse les quatre fermées, au niveau 9 elles ouvrent', async () => {
    M.net.online = true; niveau = 8;
    const s = makeWalker(5, 20, 1.57); await rester(s, 0.2);
    await parcours(s, [[5, 120], [5, 620], [0, 640]], 20, marche); await rester(s, 4);
    expect(demandes.filter(n => n.startsWith('essai'))).toEqual([]);
    niveau = 9; await rester(s, 4);
    expect(etat(T)).toBe('ouverte');
  }, 60_000);
});
