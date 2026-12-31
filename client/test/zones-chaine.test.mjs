// T381 : des zones en chaîne (docs/domaines/zones.md), jouées avec le vrai moteur, le vrai cycle, le vrai bornage et le vrai
// recensement de ce qui bouge, sur un catalogue d'essai (sans les vrais lieux en chaîne) : place → royale → essai-a → essai-b → essai-c.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../../shared/lieux', async original => { const { avecEssais } = await import('./chaine-essai.mjs'); return { LIEUX: avecEssais((await original()).LIEUX) }; });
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
import { BOULEVARD, ESSAI_A, ESSAI_B, ESSAI_C, paquetEssai, TRAJET } from './chaine-essai.mjs';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defautsChaine } from './lieu/chaine.mjs';
import { grille, marcher } from './lieu/monde.mjs';
import { controler } from './lieu/regles.mjs';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { makeCar } from '@shared/car';
import { CAR_SLOTS } from '@shared/proto';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { fixesPres, fermerZone, ouvrirZone, staticGap, STATICS, stepClosures } from '@shared/world';
import { admettre, AIRES_V, borner, dansAire, enVue, NIVEAU, nomPaquet, PARENT, porteVers, rangEn, versAire, VUE_M, zoneEn, ZONES } from '@shared/zones';
import { brancherZones, etatZones, imageZones, pasZones, viesOuvertes } from '../src/zones/zones';
import { zoneOccupee } from '../src/jeu/zones-mobiles';
import { preparerLieu, reprendreLieu } from '../src/jeu/souvenir';

const DT = 1 / 60, NOMS = ['royale', 'tuileries', 'essai-a', 'essai-b', 'essai-c'], TOUTES = [0, 1, 2, 3, 4], [R, T, A, B, C] = TOUTES;
const camera = new THREE.PerspectiveCamera(), veilles = [];
let scene, t = 0, ici = -1, retard = 0, niveau = Infinity, permis = true, force = false, casse = '', max = { chargees: 0, vues: 0 }, retraits = [], avant = [];
const demandes = [];
const PAS_MS = 0.1; let heure = 0;
beforeAll(() => {
  scene = new THREE.Scene();
  const mat = new THREE.MeshBasicMaterial(); mat.name = 'vcFlatP';
  scene.add(new THREE.Mesh(new THREE.BufferGeometry(), mat));
  const piece = (nom, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4), new THREE.MeshBasicMaterial()); m.name = nom; m.position.set(x, 0, -y); scene.add(m); return m; };
  piece('banc-de-la-place', 0, 40); piece('royale-murs', 0, 250); piece('lointain-ville', 0, 0).frustumCulled = false; piece('mobile', -20, 40); piece('ciel', 0, 0);
  // un deux-roues emmené (decor/deux-roues.ts) : sa boîte est restée sur la place, il est avec son pilote
  piece('emmene', 0, 42).userData.mobile = true;
  scene.updateMatrixWorld(true);
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
  const packs = Object.fromEntries([[R, [ESSAI_A]], [T, []], [A, [ESSAI_B]], [B, [ESSAI_C]], [C, []]].map(([k, e]) => [nomPaquet(ZONES[k]), paquetEssai(ZONES[k], e)]));
  vi.stubGlobal('fetch', async u => { const nom = u.split('/').pop(); demandes.push(nom); const pret = t + retard; while (t < pret) await new Promise(r => setImmediate(r)); return new Response(casse && nom.startsWith(casse) ? 'abîmé' : packs[nom]); });
  // décodeur de la page plutôt que celui du navigateur, qui répond quand il veut : l'horloge simulée n'attend pas la vraie
  vi.stubGlobal('DecompressionStream', undefined);
  // le moteur monte une zone par tranches de 4 ms de vraie horloge : sur une machine lente, une tranche avance moins et la barrière retient
  // la moto (PR #203). Ici l'heure suit l'horloge simulée, et chaque lecture coûte PAS_MS : le même travail par image partout.
  vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + PAS_MS, t * 1000)));
  M.monde.scene = scene; M.monde.camera = camera;
  brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera, veille: on => veilles.push(on) });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const E = nom => etatZones().find(z => z.nom === nom), etat = k => E(NOMS[k]).etat, vue = k => E(NOMS[k]).vue, plein = z => z.etat !== 'repos' && z.etat !== 'echec', chargee = k => plein(E(NOMS[k]));
const objet = nom => scene.getObjectByName(nom);
/** Un pas du jeu pour mon joueur `s`, puis une image. Relève ce qui est retiré de l'image à moins de VUE_M et en vue. */
function pas(s) {
  t += DT; ici = rangEn(s.x, s.y, ici);
  pasZones(t, s.x, s.y, s.vx, s.vy, permis, force, zoneOccupee(s, t, force), niveau);
  camera.position.set(s.x, 2.9, -s.y); scene.updateMatrixWorld(); imageZones(false); stepClosures([], DT);
  const e = etatZones(); let c = 0, v = 0;
  for (let k = 0; k < 5; k++) { if (plein(e[k])) c++; if (e[k].vue) v++;
    if (avant[k] && !e[k].vue) { const p = ZONES[porteVers(k, ici)], d = Math.hypot(p.x - s.x, p.y - s.y); if (d < VUE_M && enVue(s.x, s.y, p.x, p.y)) retraits.push([NOMS[k], Math.round(d)]); }
    avant[k] = e[k].vue; }
  max.chargees = Math.max(max.chargees, c); max.vues = Math.max(max.vues, v);
}
const souffler = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
/** Avance vers (x, y) ; renvoie le plus grand déplacement d'un pas et le nombre de pas où il a été retenu. */
async function aller(s, x, y, v, avancer) {
  let saut = 0, retenu = 0;
  for (let n = 0; Math.hypot(x - s.x, y - s.y) > Math.max(0.5, v * DT); n++) {
    if (n > 60 * (20 + 700 / v)) throw new Error(`bloqué en (${s.x.toFixed(1)}, ${s.y.toFixed(1)}) vers (${x}, ${y}) : ${NOMS.map((_, k) => etat(k))}`);
    const d = Math.hypot(x - s.x, y - s.y), x0 = s.x, y0 = s.y; avancer(s, (x - s.x) / d, (y - s.y) / d, v);
    const m = Math.hypot(s.x - x0, s.y - y0); saut = Math.max(saut, m); if (m < 0.4 * v * DT) retenu++;
    pas(s); if (n % 4 === 0) await souffler();
  }
  return { saut, retenu };
}
const marche = (s, dx, dy, v) => stepWalker(s, dx, dy, { ...DEFAULT_WALKER, speed: v }, [], DT);
/** Une moto à fond : un rond qui file droit, arrêté par ce qui arrête une voiture (l'aire et les lisses). */
const file = (s, dx, dy, v) => { s.vx = dx * v; s.vy = dy * v; s.x += s.vx * DT; s.y += s.vy * DT;
  const lisse = STATICS.some(b => b.tag === 'ouv-lisse' && staticGap(b, s.x, s.y) < 1), P = { x: 0, y: 0 };
  if (lisse) { s.x -= s.vx * DT; s.y -= s.vy * DT; s.vx = s.vy = 0; } else if (versAire(s.x, s.y, 1, P, AIRES_V)) { s.x = P.x; s.y = P.y; s.vx = s.vy = 0; } };
async function rester(s, secondes) { s.vx = s.vy = 0; for (let i = 0; i < secondes / DT; i++) { pas(s); if (i % 20 === 0) await souffler(); } }
async function parcours(s, points, v, avancer) { let saut = 0, retenu = 0; for (const [x, y] of points) { const r = await aller(s, x, y, v, avancer); saut = Math.max(saut, r.saut); retenu += r.retenu; } return { saut, retenu }; }
/** Repart de la place, tout fermé. */
beforeEach(async () => {
  M.cars.length = 0; for (const [x, y, h] of CAR_SLOTS) M.cars.push({ s: makeCar(x, y, h), remote: false });
  M.remotes.length = 0; M.rentrees.length = 0; M.net.online = false; retard = 0.3; niveau = Infinity; permis = true; casse = '';
  force = true; await rester(makeWalker(-60, -100, 0), 0.1); force = false;
  max = { chargees: 0, vues: 0 }; retraits = []; demandes.length = 0;
  expect(TOUTES.map(etat)).toEqual(['repos', 'repos', 'repos', 'repos', 'repos']);
});

describe('l\'arbre des zones', () => {
  it('niveaux, parents, et la porte par où l\'on entre d\'où l\'on est', () => {
    expect([PARENT, NIVEAU]).toEqual([[-1, -1, R, A, B], [1, 1, 2, 3, 4]]);
    expect([porteVers(R, -1), porteVers(R, R), porteVers(R, A), porteVers(R, C), porteVers(A, C), porteVers(B, A)]).toEqual([R, R, A, A, B, B]);
  });
  it('où est le joueur : un mètre de marge à la porte, boîtes tournées comprises', () => {
    expect([rangEn(0, 0, B), rangEn(0, 400, -1), rangEn(0, 720, R), rangEn(...BOULEVARD, A), rangEn(-290, 1070, B)]).toEqual([-1, R, A, B, C]);
    expect([rangEn(0, 661.3, R), rangEn(0, 661.3, A), rangEn(0, 660.5, A)]).toEqual([R, A, R]);
    // porte oblique : de part et d'autre, à 0,5 m
    const [x, y] = [ESSAI_C.x, ESSAI_C.y], u = 0.5; expect([rangEn(x - u * ESSAI_C.nx, y - u * ESSAI_C.ny, B), rangEn(x + u * ESSAI_C.nx, y + u * ESSAI_C.ny, B)]).toEqual([B, C]);
    // témoin : dans la boîte droite de mêmes demi-côtés, hors de la boîte tournée
    expect([zoneEn(205, 1075)?.nom, zoneEn(400, 1075)]).toEqual(['essai-b', null]);
  });
  it('le relais admet une position au fond de la chaîne, et ramène ce qui est derrière un mur oblique', () => {
    const o = { x: 0, y: 0 }; admettre(...BOULEVARD, o); expect([o.x, o.y]).toEqual(BOULEVARD);
    admettre(-290, 1070, o); expect(o).toEqual({ x: -290, y: 1070 });
    admettre(400, 1075, o); expect(o).toEqual({ x: 106.5, y: 172 });
  });
  it('ce qu\'un lieu déclare est contrôlé', () => {
    expect(defautsChaine(ZONES)).toEqual([]);
    const casser = (nom, c) => defautsChaine(ZONES.map(z => (z.nom === nom ? { ...z, ...c } : z)));
    expect(casser('essai-a', { parent: 'nulle-part' }).length).toBeGreaterThan(0);
    expect(casser('essai-a', { proto: 1, parent: 'tuileries' }).length).toBeGreaterThan(0);
    expect(casser('essai-b', { proto: 2 }).join()).toContain('proto');
    expect(casser('essai-b', { x: 40 }).join()).toContain('porte');
    expect(casser('essai-a', { y: 660.5 }).join()).toContain('dépasse');
    expect(casser('essai-b', { fermeture: 'grille', porte: -1 }).join()).toContain('barriere');
    expect(casser('essai-b', { y: 790 }).join()).toContain('210 m');
  });
});

describe('les outils des lieux', () => {
  const lire = async (z, enfants) => { const x = paquetEssai(z, enfants); return lirePaquet(await decompresser(deBase64(x)), z, x.length); };
  it('le contrôle marche dans une aire oblique d\'un bout à l\'autre, et lit les barrières du paquet', async () => {
    const paquet = await lire(ESSAI_B, [ESSAI_C]), G = grille(ESSAI_B, paquet.sim), g = marcher(G, ESSAI_B, paquet.sim, []);
    for (const [x, y] of [[0, 970], BOULEVARD, [-41, 1060]]) expect(g[G.c(x, y)], `${x}, ${y}`).toBe(2);
    // témoin : dans la boîte droite, hors de la boîte tournée
    expect(g[G.c(400, 1075)]).toBe(0);
    const juge = p => controler({ cat: ESSAI_B, paquet: { ...p, source: 'OpenStreetMap' } }, ['catalogue']).catalogue;
    expect(juge(paquet)).toMatchObject({ ok: true }); expect(juge(await lire(ESSAI_B, [])).mesure).toContain('porte-essai-c');
  });
  it('la fiche refuse un parent inconnu, mal rangé ou une boîte à trois nombres', () => {
    const racine = mkdtempSync(path.join(tmpdir(), 'chaine-')), depot = path.resolve(import.meta.dirname, '../..');
    try {
      for (const d of ['tools/lieux', 'shared/lieux']) cpSync(path.join(depot, d), path.join(racine, d), { recursive: true });
      const fiche = path.join(racine, 'tools/lieux/tuileries/fiche.json'), base = JSON.parse(readFileSync(fiche, 'utf8'));
      const essai = c => { const { rang, ...cat } = c; writeFileSync(fiche, JSON.stringify({ ...base, rang: rang ?? base.rang, catalogue: { ...base.catalogue, ...cat } }));
        const r = spawnSync('python3', ['-c', 'import sys; sys.path.insert(0, sys.argv[1]); import fiches; fiches.generer()', path.join(depot, 'tools/lieux/commun')], { env: { ...process.env, LIEUX_RACINE: racine, PYTHONDONTWRITEBYTECODE: '1' }, encoding: 'utf8' }); return r.status ? r.stderr : ''; };
      const bon = { parent: 'royale', fermeture: 'barriere', porte: -2, aire: [[10, 700, 5, 40], [20, 780, 50, 5, 45]] };
      expect(essai(bon)).toBe(''); expect(readFileSync(path.join(racine, 'shared/lieux/tuileries.ts'), 'utf8')).toMatch(/parent: "royale"/);
      expect(essai({ ...bon, parent: 'ailleurs' })).toContain('parent inconnu'); expect(essai({ ...bon, rang: 0 })).toContain('rang'); expect(essai({ ...bon, porte: 0 })).toContain('barriere'); expect(essai({ ...bon, aire: [[1, 2, 3]] })).toContain('aire');
    } finally { rmSync(racine, { recursive: true }); }
  });
});

describe('à pied', () => {
  it('de la place au bout de la chaîne et retour : deux zones chargées au plus, rien ne saute, rien ne part en vue', async () => {
    const s = makeWalker(5, 120, 0), V = 12;
    const va = await parcours(s, TRAJET, V, marche);
    expect([chargee(R), chargee(A), vue(B), vue(C), ici]).toEqual([false, false, false, true, C]);
    const vient = await parcours(s, [...TRAJET].reverse().slice(1), V, marche);
    expect([chargee(B), chargee(C), ici]).toEqual([false, false, -1]);
    for (const r of [va, vient]) expect(r.saut).toBeLessThan(V * DT + 0.02);
    expect(max).toEqual({ chargees: 2, vues: 2 }); expect(retraits).toEqual([]);
    expect(demandes.length).toBe(7);   // royale, a, b, c, puis au retour a, royale : une demande chacune, et b restée ouverte
  });
  it('la porte reste fermée tant que la suivante n\'est pas prête : la barrière fait signe, puis s\'enfonce, et alors seulement l\'aire s\'ouvre', async () => {
    const s = makeWalker(5, 150, 0); await aller(s, 5, 300, 12, marche); retard = 11; await aller(s, 0, 610, 12, marche);
    const mur = 662 - WALKER_R, porte = () => objet('zone-royale-porte-essai-a'), hauteur = () => porte().matrix.elements[13], h = [];
    for (let i = 0; i < 60 * 5; i++) { marche(s, 0, 1, 12); pas(s); h.push(hauteur()); if (i % 4 === 0) await souffler(); }
    expect(s.y).toBeLessThanOrEqual(mur + 1e-6); expect(s.y).toBeGreaterThan(mur - 0.1);
    expect(porte().visible).toBe(true); expect(Math.min(...h)).toBeLessThan(-0.05); expect(Math.min(...h)).toBeGreaterThan(-0.2);
    // elle s'enfonce sans palier ; l'aire ne s'ouvre qu'une fois la barrière partie
    let y = hauteur(), plus = 0, passe = 0;
    for (let i = 0; i < 60 * 4 && !passe; i++) { marche(s, 0, 1, 12); const vis = porte().visible; if (s.y > mur + 0.01) passe = 1, expect(vis).toBe(false); pas(s); if (porte().visible) { plus = Math.max(plus, Math.abs(hauteur() - y)); y = hauteur(); } if (i % 4 === 0) await souffler(); }
    expect(passe).toBe(1); expect(plus).toBeLessThan(0.2); expect(objet('zone-essai-a-porte').visible).toBe(false);
  });
  it('au fond, la place n\'est plus dessinée (sansPlace), sauf ce qui bouge ; la vue lointaine remplace la rue fermée ; tout revient', async () => {
    const vues = () => ['banc-de-la-place', 'royale-murs', 'lointain-ville'].map(n => { const o = objet(n); return o.visible && o.layers.test(camera.layers); });
    const s = makeWalker(5, 120, 0); await parcours(s, TRAJET.slice(0, 3), 12, marche);
    expect(vues()).toEqual([true, false, true]);
    await aller(s, 0, 699, 12, marche); expect(vues()[2]).toBe(true); expect(objet('zone-essai-a-loin').visible).toBe(false);
    await aller(s, 0, 704, 12, marche); expect(vues()).toEqual([false, false, false]);
    expect(objet('ciel').layers.test(camera.layers)).toBe(true);
    expect(objet('emmene').layers.test(camera.layers)).toBe(true);
    // la marge : ±0,2 m autour du seuil ne changent rien
    for (const y of [701.2, 700.8]) { await aller(s, 0, y, 2, marche); expect(vues()).toEqual([false, false, false]); }
    objet('mobile').position.x += 3; pas(s); expect(objet('mobile').layers.test(camera.layers)).toBe(true);
    await parcours(s, TRAJET.slice(3), 12, marche); expect(vues()).toEqual([false, false, false]);
    camera.quaternion.setFromEuler(new THREE.Euler(0, Math.PI, 0)); expect(chargee(R)).toBe(false);
    await parcours(s, [...TRAJET].reverse().slice(1), 12, marche); expect(vues()).toEqual([true, chargee(R) ? false : true, true]);
    camera.quaternion.identity();
  });
  it('demi-tour à la porte, vingt fois : rien ne recharge, rien ne bat', async () => {
    const s = makeWalker(5, 120, 0); await parcours(s, TRAJET.slice(0, 3), 12, marche); await aller(s, 0, 670, 12, marche); const n = demandes.length;
    for (let i = 0; i < 20; i++) { await aller(s, 0, 655, 12, marche); await aller(s, 0, 667, 12, marche); }
    expect(demandes.length).toBe(n); expect([vue(R), vue(A)]).toEqual([true, true]); expect(retraits).toEqual([]);
    // T441 : les deux rues montrées sont peuplées, pas seulement celle d'où l'on vient
    expect(viesOuvertes().length).toBe(2);
  });
});

describe('le chemin du retour ne se ferme jamais', () => {
  const auFond = async () => { const s = makeWalker(5, 120, 0); await parcours(s, TRAJET, 12, marche); return s; };
  it('serveur qui ne connaît pas les zones, téléphone à la finesse minimale : on revient quand même, rien d\'autre ne s\'ouvre', async () => {
    const s = await auFond(); permis = false; force = true; niveau = 0;
    await parcours(s, [...TRAJET].reverse().slice(1), 12, marche);
    expect(ici).toBe(-1); await rester(s, 25); expect(TOUTES.map(etat)).toEqual(['repos', 'repos', 'repos', 'repos', 'repos']);
  });
  it('un paquet abîmé plus de trois fois : nouvel essai toutes les 30 s, sans fin, et l\'on passe dès qu\'il est lisible', async () => {
    const s = await auFond(); await parcours(s, [...TRAJET].reverse().slice(1, 6), 12, marche); expect([ici, chargee(R)]).toEqual([A, false]); casse = 'royale'; await aller(s, 0, 690, 12, marche);
    await rester(s, 130); expect(E('royale').echecs).toBeGreaterThan(3); expect(ici).toBe(A);
    casse = ''; await rester(s, 32); await parcours(s, [[0, 645], [5, 620]], 12, marche); expect(ici).toBe(R);
  });
  it('serveur d\'un niveau d\'avant : essai-a s\'ouvre, essai-b non, sans signe ni demande', async () => {
    niveau = 3; const s = makeWalker(5, 120, 0); await parcours(s, TRAJET.slice(0, 4), 12, marche);
    for (let i = 0; i < 180; i++) { marche(s, 0, 1, 12); pas(s); if (i % 4 === 0) await souffler(); }
    expect([ici, etat(B), demandes.some(n => n.startsWith('essai-b'))]).toEqual([A, 'repos', false]);
  });
});

describe('à 62 m/s', () => {
  it('jusqu\'au bout du boulevard et retour sans être retenu ni sauter, paquet reçu en 0,6 s', async () => {
    const s = { x: 5, y: -60, h: 0, vx: 0, vy: 0 }; retard = 0.6;
    const va = await parcours(s, [...TRAJET.slice(1, 5), BOULEVARD], 62, file); expect(ici).toBe(B);
    const vient = await parcours(s, [...TRAJET.slice(0, 5)].reverse(), 62, file); expect(ici).toBe(-1);
    for (const r of [va, vient]) { expect(r.saut).toBeLessThan(62 * DT + 1e-6); expect(r.retenu).toBe(0); }
    expect(max).toEqual({ chargees: 2, vues: 2 }); expect(retraits).toEqual([]);
  });
  it('vers la porte oblique, à 112 m de la précédente : la barrière retient le temps du chargement, 5 s au plus, dans les deux sens', async () => {
    const s = { x: 5, y: -60, h: 0, vx: 0, vy: 0 }; retard = 0.8;
    const va = await parcours(s, TRAJET.slice(1), 62, file); expect(ici).toBe(C);
    const vient = await parcours(s, [...TRAJET].reverse().slice(1), 62, file); expect(ici).toBe(-1);
    for (const r of [va, vient]) { expect(r.saut).toBeLessThan(62 * DT + 1e-6); expect(r.retenu).toBeLessThan(5 * 60); }
    expect(max).toEqual({ chargees: 2, vues: 2 }); expect(retraits).toEqual([]);
  });
});

describe('ce qui bouge', () => {
  it('voiture laissée dans essai-a : la zone reste, sans coûter une troisième zone à l\'image ; la voiture ne bouge pas tant qu\'on la voit, puis rentre et la zone part', async () => {
    const s = makeWalker(5, 120, 0); await parcours(s, TRAJET.slice(0, 4), 12, marche);
    const k = M.cars[0].s; k.x = 10; k.y = 815;
    await parcours(s, TRAJET.slice(4, 5), 12, marche); expect([ici, vue(A), vue(B)]).toEqual([B, true, true]);
    await parcours(s, [[0, 950], [0, 645], [5, 620]], 12, marche); expect([k.x, k.y]).toEqual([10, 815]);
    await aller(s, 5, 180, 12, marche); expect(vue(A)).toBe(false); expect(chargee(A)).toBe(true); expect([k.x, k.y]).toEqual([10, 815]);
    // mon joueur loin de la voiture et de sa place de départ
    await aller(s, 5, 420, 12, marche); await rester(s, 62); expect(M.rentrees).toEqual([0]);
    await rester(s, 21); expect(chargee(A)).toBe(false); expect(max.vues).toBe(2); expect(retraits).toEqual([]);
  });
  it('voiture laissée rue Royale : j\'entre quand même dans essai-c, trois zones simulées, deux dessinées ; de retour, la rue est là', async () => {
    M.net.online = true; const s = makeWalker(5, 120, 0), k = M.cars[0].s; await parcours(s, TRAJET.slice(0, 2), 12, marche); k.x = 3; k.y = 400;
    await parcours(s, TRAJET.slice(2), 12, marche);
    expect([ici, chargee(R), vue(R), vue(A), vue(B), vue(C)]).toEqual([C, true, false, false, false, true]); expect([k.x, k.y]).toEqual([3, 400]); expect(dansAire(k.x, k.y, 1)).toBe(true);
    await parcours(s, [...TRAJET].reverse().slice(1, 8), 12, marche); expect([ici, vue(R)]).toEqual([R, true]);
    expect(max).toEqual({ chargees: 3, vues: 2 }); expect(retraits).toEqual([]); expect(demandes.filter(n => n.startsWith('royale')).length).toBe(1);
  });
  it('un autre joueur dans essai-a la tient ouverte quand je reviens sur la place, et elle m\'attend', async () => {
    const s = makeWalker(5, 120, 0); await parcours(s, TRAJET.slice(0, 4), 12, marche); M.remotes.push({ x: 5, y: 830 });
    await parcours(s, [[0, 645], [5, 620], [5, 120], [-60, -100]], 12, marche); await rester(s, 25);
    expect([etat(R), chargee(A), vue(A)]).toEqual(['repos', true, false]);
    await parcours(s, TRAJET.slice(0, 4), 12, marche); expect([ici, vue(R), vue(A)]).toEqual([A, false, true]);
    expect(demandes.filter(n => n.startsWith('essai-a')).length).toBe(1); expect(retraits).toEqual([]);
  });
});

describe('reprise au dernier lieu (T481)', () => {
  // place → royale → essai-a → essai-b : (0, 720) est dans essai-a, porte de royale vers elle à 59 m et en vue ; essai-b la prolonge
  const suivi = [];
  const image = async (l, debit) => { suivi.push([l, debit]); t += DT; camera.position.set(27.8, 2.9, 58); scene.updateMatrixWorld(); await souffler(); };
  async function reprendre(x, y) {
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ v: 1, x, y, h: 0.5 }), setItem() {} });
    M.note.textContent = ''; Object.assign(M.walker, { x: 27.8, y: -58, h: 1.8 });
    await preparerLieu(() => true, () => false, image);
    reprendreLieu();
  }
  const demandees = () => demandes.map(n => n.replace(/-v\d+\.txt$/, '')).sort();
  it('la zone du joueur s\'ouvre, puis sa parente ; chaque paquet demandé une fois, et le joueur est reposé', async () => {
    const t0 = t; await reprendre(0, 720);
    expect([etat(A), etat(R), etat(B)]).toEqual(['dedans', 'ouverte', 'repos']);
    expect(demandees()).toEqual(['essai-a', 'royale']);
    expect(demandes[0]).toContain('essai-a');
    // T531 : ce qui est dit de l'attente, à chaque image : la zone du joueur, puis sa parente
    expect(suivi[0][0].map(z => z.ouverte)).toEqual([false, false]); expect(suivi[0][0][1].arrive).toBe(false);
    expect(suivi.at(-1)[0].map(z => z.ouverte)).toEqual([true, true]); expect(suivi.some(([l]) => l[0].ouverte && !l[1].ouverte)).toBe(true); expect(suivi.some(([l]) => !l[0].ouverte && l[1].ouverte)).toBe(false); expect(suivi.at(-1)[0].map(z => z.arrive)).toEqual([true, true]); expect(suivi.at(-1)[0][0].recu).toBeGreaterThan(1000);
    // B839 : la barrière entre les deux zones s'ouvre d'un coup derrière l'écran (0,8 s mesurées, 2,2 s avec ses 1,2 s d'enfoncement)
    expect(t - t0).toBeLessThan(1.4);
    expect([M.walker.x, M.walker.y, M.note.textContent]).toEqual([0, 720, 'seul, là où tu étais']);
  });
  it('près de la porte suivante : la parente n\'est pas abandonnée pour elle, et elle n\'est pas chargée', async () => {
    await reprendre(-10, 1030);
    expect([etat(B), etat(A), etat(C)]).toEqual(['dedans', 'ouverte', 'repos']);
    expect(demandees()).toEqual(['essai-a', 'essai-b']);
    expect([M.walker.x, M.walker.y]).toEqual([-10, 1030]);
  });
  it('parente hors de vue : la zone du joueur seule', async () => {
    await reprendre(...BOULEVARD);
    expect(demandees()).toEqual([NOMS[rangEn(...BOULEVARD, -1)]]);
    expect([M.walker.x, M.walker.y]).toEqual(BOULEVARD);
  });
  it('zone illisible : départ habituel, sans attendre les 15 s', async () => {
    casse = 'essai-a'; const t0 = t; await reprendre(0, 720);
    expect([M.walker.x, M.walker.y, M.note.textContent]).toEqual([27.8, -58, '']);
    // B839 : la barrière entre les deux zones s'ouvre d'un coup derrière l'écran (0,8 s mesurées, 2,2 s avec ses 1,2 s d'enfoncement)
    expect(t - t0).toBeLessThan(1.4);
    // l'échec est oublié avant le test suivant
    casse = ''; await rester(makeWalker(-60, -100, 0), 31);
  });
  it('en marchant ensuite, rien n\'a changé : la porte suivante reprend ses règles', async () => {
    await reprendre(0, 720);
    const s = makeWalker(0, 720, 0);
    await parcours(s, [[0, 930]], 6, marche);
    expect([etat(A), chargee(B)]).toEqual(['dedans', true]);
  });
});

describe('loin de l\'obélisque', () => {
  it('la grille des marcheurs suit de tous les côtés : mêmes voisins qu\'à la main, jamais de parcours complet', () => {
    const boites = [[-300, 1150, 220, 9, -8], [0, 200, 20, 40], [-250, -300, 60, 200]].map(([x, y, hw, hh, a]) => { const c = Math.cos((a ?? 0) * Math.PI / 180), n = Math.sin((a ?? 0) * Math.PI / 180); return { kind: 'box', x, y, hw, hh, tag: 'zone-aire', ...a && { ca: c, sa: n } }; });
    const solides = []; for (let i = 0; i < 300; i++) { const b = boites[i % 3], u = (((i * 37) % 100) / 50 - 1) * b.hw, v = (((i * 61) % 100) / 50 - 1) * b.hh, c = b.ca ?? 1, n = b.sa ?? 0; solides.push({ kind: 'box', x: b.x + u * c - v * n, y: b.y + u * n + v * c, hw: 0.5, hh: 0.3, tag: 'bloc', z: 1 }); }
    ouvrirZone({ nom: 'grille', aire: boites, solides, trottoirs: [] }, -2);
    try {
      let n = 0;
      for (const s of solides) { const x = s.x + 0.9, y = s.y - 0.4, l = fixesPres(x, y); expect(l).not.toBeNull(); expect(l.length).toBeLessThan(60);
        STATICS.forEach((o, i) => { if (staticGap(o, x, y) < WALKER_R + 1.9) { n++; expect(l).toContain(i); } }); }
      expect(n).toBeGreaterThan(300);
    } finally { fermerZone('grille', -2); }
    expect(fixesPres(-300, 1150)).toBeNull();
  });
  it('une aire oblique borne un marcheur et une voiture le long de son mur', () => {
    ouvrirZone({ nom: 'oblique', aire: [{ kind: 'box', x: 196.5, y: 1105.6, hw: 152, hh: 10, tag: 'zone-aire', ca: 0.5, sa: Math.sqrt(0.75) }], solides: [], trottoirs: [] }, -2);
    try { const w = makeWalker(196.5, 1105.6, 0); for (let i = 0; i < 300; i++) stepWalker(w, 1, 0, DEFAULT_WALKER, [], DT);
      const v = (w.y - 1105.6) * 0.5 - (w.x - 196.5) * Math.sqrt(0.75); expect(v).toBeCloseTo(-10 + WALKER_R, 3); expect(dansAire(w.x, w.y, WALKER_R - 1e-3)).toBe(true);
      const c = { x: 230, y: 1105.6, vx: 5, vy: 0 }; borner(c, 1);
      // T499 : la part qui sort du mur est ôtée, celle qui le longe reste (5 m/s à 60° du mur : 2,5 m/s)
      expect(c.vx * -Math.sqrt(0.75) + c.vy * 0.5).toBeCloseTo(0, 6); expect(c.vx * 0.5 + c.vy * Math.sqrt(0.75)).toBeCloseTo(2.5, 6);
    } finally { fermerZone('oblique', -2); }
  });
});
