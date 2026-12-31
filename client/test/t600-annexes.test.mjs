// T600 : les paquets annexes des passages, joués avec le vrai moteur et le vrai cycle sur le carrefour d'essai de t582-essai.mjs.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../../shared/lieux', async original => {
  const { avecEssais } = await import('./t582-essai.mjs');
  const annexes = { 'essai-t': [{ voisin: 'essai-h', version: 1, portee: 40 }], 'essai-m': [{ voisin: 'essai-x', version: 1, portee: 40 }] };
  return { LIEUX: avecEssais((await original()).LIEUX).map(z => (annexes[z.nom] ? { ...z, annexes: annexes[z.nom] } : z)) };
});
import { ESSAIS } from './t582-essai.mjs';
import { paquetEssai } from './chaine-essai.mjs';
import { stepClosures } from '@shared/world';
import { nomPaquet, rangEn, ZONES } from '@shared/zones';
import { REGLES } from '../src/zones/cycle';
import { brancherZones, etatZones, imageZones, pasZones } from '../src/zones/zones';
import { decouper, GARDE, garder, joindreAnnexe } from '../src/zones/annexes';
import { solPlat } from '../src/zones/paquet';

const DT = 1 / 60, NOMS = ZONES.map(z => z.nom), [T, H, M, X] = ['essai-t', 'essai-h', 'essai-m', 'essai-x'].map(n => NOMS.indexOf(n));
const AT = 'essai-t-essai-h-v1.txt', AM = 'essai-m-essai-x-v1.txt';
/** Le bout fermé de chaque lieu : les douze derniers triangles de son maillage `mur`. */
const BOUT = 12;
/** T607 : dans `essai-t`, les six triangles d'avant servent de vue lointaine : ils ne partent qu'avec le voisin montré. */
const GARDES = 6;
const camera = new THREE.PerspectiveCamera(), demandes = [], jetees = new Set();
let scene, t = 0, ici = -1, force = false, retards = {}, casses = new Set();
beforeAll(() => {
  scene = new THREE.Scene();
  const mat = new THREE.MeshBasicMaterial(); mat.name = 'vcFlatP'; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), mat));
  vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
  const enfants = z => ESSAIS.filter(e => e.parent === z.nom);
  const packs = Object.fromEntries(ZONES.map(z => {
    // les lieux à annexe n'ont pas, chez eux, la barrière ni la vue lointaine de ce voisin, et leur mur a un bout coupé
    const a = z.annexes?.[0];
    return [nomPaquet(z), paquetEssai(z, (z.nom === 'royale' ? ESSAIS.filter(e => e.nom === 'essai-t') : enfants(z)).filter(e => e.nom !== a?.voisin), 'vcFlatP', 0, a ? { coupes: { mur: z.nom === 'essai-t' ? [[a.voisin + GARDE, GARDES], [a.voisin, BOUT]] : [[a.voisin, BOUT]] } } : {})];
  }));
  for (const [nom, v, x, y] of [[AT, 'essai-h', 0, 960], [AM, 'essai-x', -229, 943]])
    packs[nom] = paquetEssai({ nom: nom.replace('-v1.txt', ''), version: 1, aire: [] }, [], 'vcFlatP', 0, { pieces: [[`porte-${v}`, x, y], [`loin-${v}`, x, y + 4]] });
  vi.stubGlobal('fetch', async u => {
    const nom = u.split('/').pop(); demandes.push(nom); const t0 = t; while (t < t0 + (retards[nom] ?? 0.2)) await new Promise(r => setImmediate(r));
    return casses.has(nom) ? new Response('', { status: 404 }) : new Response(packs[nom]);
  });
  vi.stubGlobal('DecompressionStream', undefined);
  const dispose = THREE.BufferGeometry.prototype.dispose;
  vi.spyOn(THREE.BufferGeometry.prototype, 'dispose').mockImplementation(function () { jetees.add(this); dispose.call(this); });
  let heure = 0; vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.1, t * 1000)));
  brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera, veille: () => {} });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const souffler = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
function pas(x, y) {
  t += DT; ici = rangEn(x, y, ici);
  pasZones(t, x, y, 0, 0, true, force, [], Infinity);
  camera.position.set(x, 2.9, -y); camera.lookAt(x, 2, -y - 10); camera.updateMatrixWorld(); scene.updateMatrixWorld(); imageZones(false); stepClosures([], DT);
}
/** Reste en (x, y) pendant `s` secondes de jeu. */
async function rester(x, y, s) { for (let i = 0; i < s / DT; i++) { pas(x, y); if (i % 4 === 0) await souffler(); } }
const E = k => etatZones()[k], annexe = k => E(k).annexes[0];
const objet = n => scene.getObjectByName(n), dessine = n => !!objet(n)?.visible;
/** Triangles dessinés du mur d'un lieu, sur ceux qu'il porte. */
const mur = k => { const g = objet(`zone-${NOMS[k]}-mur`).geometry; return [Math.min(g.drawRange.count, g.index.count) / 3, g.index.count / 3]; };
const entier = k => mur(k)[0] === mur(k)[1], coupe = k => mur(k)[0] === mur(k)[1] - BOUT, parti = k => mur(k)[0] === mur(k)[1] - BOUT - GARDES;
let ou = [-60, -100];
/** Marche de là où l'on est à (x, y), à 14 m/s : tout se charge en route comme en jeu. */
async function aller(x, y, v = 14) {
  for (let n = 0; Math.hypot(x - ou[0], y - ou[1]) > v * DT; n++) {
    const d = Math.hypot(x - ou[0], y - ou[1]); ou = [ou[0] + (x - ou[0]) / d * v * DT, ou[1] + (y - ou[1]) / d * v * DT];
    pas(...ou); if (n % 4 === 0) await souffler();
  }
  ou = [x, y];
}
/** De la place au milieu de `essai-t`. */
async function monter(y = 760) { await aller(5, 120); await aller(5, 620); await aller(0, 645); await aller(0, y); await rester(0, y, 3); }
/** Revient sur la place, tout rendu. */
async function sortir() { force = true; ou = [-60, -100]; await rester(-60, -100, 0.2); force = false; ici = -1; }

beforeEach(async () => {
  retards = {}; casses = new Set(); await sortir(); demandes.length = 0; jetees.clear();
  expect(etatZones().every(z => z.etat === 'repos' || z.etat === 'echec')).toBe(true);
});

describe('T600 : annexe d\'un passage', () => {
  it('lente : le lieu attend son annexe avant de se montrer, puis dessine la sienne à portée seulement', async () => {
    retards[AT] = 1e9;
    await aller(5, 120); await aller(5, 600);
    // le paquet du lieu est là depuis longtemps, l'annexe non : rien ne se montre encore
    while (!demandes.includes(AT)) await aller(ou[0], ou[1] + 5);
    await rester(...ou, 3);
    expect(E(T).vue).toBe(false); expect(annexe(T).etat).toBe('attente');
    retards[AT] = 0; await rester(...ou, 2);
    expect(E(T).vue).toBe(true); expect(annexe(T)).toMatchObject({ etat: 'recu', vue: false, coupee: false });
    // loin de la porte : le bout fermé du lieu, rien de l'annexe
    expect(entier(T)).toBe(true); expect(dessine('zone-essai-t-loin-essai-h')).toBe(false); expect(dessine('zone-essai-t-porte-essai-h')).toBe(false);
  });
  it('portée : le bout fermé et la vue lointaine se relaient avec une marge', async () => {
    // le voisin ne charge pas : seule la portée joue (porte en (0, 960), portée 40 m)
    casses.add('essai-h-v1.txt'); await monter(); await aller(0, 921); await rester(0, 921, 1);
    expect(annexe(T)).toMatchObject({ vue: true, coupee: true }); expect(coupe(T)).toBe(true); expect(dessine('zone-essai-t-loin-essai-h')).toBe(true);
    for (const y of [920.2, 919.8, 920.2, 919.8, 918]) { pas(0, y); expect(annexe(T).vue, `${y}`).toBe(true); }
    ou = [0, 918]; await aller(0, 915);
    expect(annexe(T).vue).toBe(false); expect(entier(T)).toBe(true); expect(dessine('zone-essai-t-loin-essai-h')).toBe(false);
    // sortie à 917 (43 m), rentrée à 920 (40 m) : entre les deux, rien ne change
    for (const y of [916.8, 917.2, 919.8, 917.2, 919.8]) { pas(0, y); expect(annexe(T).vue, `${y}`).toBe(false); }
  });
  it('voisin montré : ni bout fermé ni vue lointaine, et on passe', async () => {
    await monter(); await aller(0, 940); await rester(0, 940, 4);
    expect(E(H).vue).toBe(true); expect(annexe(T)).toMatchObject({ vue: false, coupee: true });
    // T607 : la part gardée comme vue lointaine était encore là à portée (cas « portée »), elle part avec le voisin montré
    expect(mur(T)[1]).toBeGreaterThanOrEqual(BOUT + GARDES + 1); expect(parti(T)).toBe(true); expect(dessine('zone-essai-t-loin-essai-h')).toBe(false);
    await aller(0, 985, 4);
    expect(rangEn(0, 985, ici)).toBe(H); expect(E(H).vue).toBe(true);
  });
  it('en échec : le lieu s\'ouvre quand même, son bout fermé reste, le passage reste clos', async () => {
    casses.add(AM);
    await monter(940); await aller(-8, 943); await rester(-8, 943, 4); await aller(-200, 943); await rester(-200, 943, 3);
    expect(E(M).vue).toBe(true); expect(annexe(M)).toMatchObject({ etat: 'echec', vue: false, coupee: false }); expect(entier(M)).toBe(true);
    expect(demandes.filter(n => n === AM).length).toBe(2);
    expect(demandes).not.toContain('essai-x-v1.txt'); expect(E(X).etat).toBe('repos');
  });
  it('en échec, cas témoin : la même marche avec l\'annexe charge le voisin', async () => {
    await monter(940); await aller(-8, 943); await rester(-8, 943, 4); await aller(-200, 943); await rester(-200, 943, 3);
    expect(annexe(M).etat).toBe('recu'); expect(demandes).toContain('essai-x-v1.txt'); expect(E(X).vue).toBe(true);
  });
  it('trop tard : le lieu s\'ouvre sans elle après REGLES.ANNEXE s, et la réponse tardive ne change rien', async () => {
    retards[AT] = 1e9;
    await aller(5, 120); await aller(5, 600);
    while (!demandes.includes(AT)) await aller(ou[0], ou[1] + 5);
    await rester(...ou, REGLES.ANNEXE - 1);
    expect(E(T).vue).toBe(false);
    await rester(...ou, 2);
    expect(E(T).vue).toBe(true); expect(annexe(T).etat).toBe('echec');
    const n = E(T).mailles; retards[AT] = 0; await rester(...ou, 2);
    expect(E(T).mailles).toBe(n); expect(objet('zone-essai-t-loin-essai-h')).toBeUndefined(); expect(annexe(T).etat).toBe('echec');
  });
  it('rendue avec le lieu : ses maillages quittent la scène, sa mémoire est libérée, et elle est redemandée', async () => {
    await monter();
    const g = objet('zone-essai-t-loin-essai-h').geometry;
    await sortir();
    expect(objet('zone-essai-t-loin-essai-h')).toBeUndefined(); expect(jetees.has(g)).toBe(true); expect(annexe(T).etat).toBe('attente');
    demandes.length = 0; await monter();
    expect(demandes).toContain(AT); expect(annexe(T).etat).toBe('recu');
  });
});

describe('T600 : indices coupés et noms d\'une annexe', () => {
  it('garder : la tête, puis les seuls bouts non couverts ; un sol garde ses bouts après le retrait des écrans dressés', () => {
    // deux triangles à plat (tête et bout `b`) et un dressé entre eux, dans la tête
    const pos = [0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 5, 0], idx = new Uint16Array([0, 1, 2, 0, 1, 3, 2, 1, 0]), m = { idx, coupes: [['b', 1]] };
    const d = decouper(m, i => solPlat(pos, i)), dest = d.idx.slice();
    expect([...dest]).toEqual([0, 1, 2, 2, 1, 0]);
    expect(garder(d, dest, new Set(['b']))).toBe(3); expect(garder(d, dest, new Set(['autre']))).toBe(6); expect([...dest.slice(3, 6)]).toEqual([2, 1, 0]);
  });
  it('joindre : un nom pris des deux côtés est préfixé, un nom du lieu seul reste partagé', () => {
    const p = { tex: [{ nom: 'facade' }, { nom: 'pierre' }], mats: [{ nom: 'z-mur', tex: { map: 'facade' } }], mailles: [], gpu: 10 };
    const q = { tex: [{ nom: 'facade' }], mats: [{ nom: 'z-mur', tex: { map: 'facade', roughnessMap: 'pierre' } }], mailles: [{ nom: 'loin', mat: 'z-mur' }], inst: [], gpu: 5 };
    const noms = joindreAnnexe(p, 'h', q);
    expect(noms.get('facade')).toBe('h/facade');
    expect(p.mats[1]).toEqual({ nom: 'h/z-mur', tex: { map: 'h/facade', roughnessMap: 'pierre' } });
    expect(p.mailles[0]).toEqual({ nom: 'loin', mat: 'h/z-mur', annexe: 'h' }); expect(p.gpu).toBe(15);
  });
});
