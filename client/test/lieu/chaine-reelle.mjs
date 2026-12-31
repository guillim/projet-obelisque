// T499, T504 : la vraie chaîne du Louvre jouée sans écran : le vrai moteur, le vrai catalogue, les vraies aires et solides des paquets ; leurs
// maillages gardent leur nom, réduits à un triangle. L'essai qui l'importe remplace d'abord `jeu/monde`, `jeu/reseau`, `net` et `jeu/explosions` (`vi.mock`).
import { afterAll, beforeAll, beforeEach, expect, vi } from 'vitest';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { stepClosures } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { porteEnVue, PORTES, porteVers, rangEn, VUE_M, ZONES } from '@shared/zones';
import { cars } from '../../src/jeu/monde';
import { brancherZones, etatZones, imageZones, pasZones } from '../../src/zones/zones';
import { zoneOccupee } from '../../src/jeu/zones-mobiles';

export const DT = 1 / 60, rang = n => ZONES.findIndex(z => z.nom === n), NOMS = ZONES.map(z => z.nom);
/** L'entête du vrai paquet d'un lieu. */
export function paquetDe(nom) {
  const b = inflateSync(Buffer.from(readFileSync(new URL(`../../public/zones/${nom}-v${ZONES[rang(nom)].version}.txt`, import.meta.url), 'utf8'), 'base64').subarray(4)); return JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4)));
}
/** Le vrai paquet, ses maillages réduits à un triangle du matériau de la place, plus un par bout de ses `coupes` (T854) ; `sans` : l'étiquette des solides oubliés (témoins). */
function leger(nom, sans) {
  const d = paquetDe(nom);
  const o = Buffer.alloc(9 * 4 * 3 + 12 * 9); for (let i = 0; i < 27; i++) o.writeUInt32LE(i % 3, 108 + 4 * i);
  const noms = [...d.mailles.filter(m => !m.modele).map(m => m.nom), ...(d.inst ?? []).filter(i => i.nom.startsWith('repli')).map(i => i.nom)];
  const bouts = new Map(d.mailles.filter(m => m.coupes).map(m => [m.nom, m.coupes.slice(0, 8).map(c => [c[0], 1])]));
  const doc = { ...d, sim: { ...d.sim, solides: d.sim.solides.filter(q => q.tag !== sans) }, tex: [], mats: [], inst: [], mailles: noms.map(m => { const c = bouts.get(m) ?? [], n = 1 + c.length; return { nom: m, mat: 'vcFlatP', att: { position: [0, 9, 3], normal: [36, 9, 3], color: [72, 9, 3] }, idx: [108, 3 * n], u32: true, tri: n, ombre: 0, ordre: 0, ...c.length && { coupes: c } }; }) };
  let j = Buffer.from(JSON.stringify(doc)); while (j.length % 4) j = Buffer.concat([j, Buffer.from(' ')]);
  const t = Buffer.alloc(8); t.write('ZON1'); t.writeUInt32LE(j.length, 4); const brut = Buffer.concat([t, j, o]), l = Buffer.alloc(4); l.writeUInt32LE(brut.length); return Buffer.concat([l, deflateSync(brut, { level: 1 })]).toString('base64');
}
const camera = new THREE.PerspectiveCamera(), PLACE = ['lointain-ville', 'rivoli-loin', 'quai-loin', 'tuileries-loin', 'tuileries-massifs', 'louvre-loin', 'louvre-massifs', 'banc-de-la-place'];
let scene, t = 0, heure = 0, avant = [];
/** Ce qu'un essai règle ou lit : sa sonde d'image, le lieu où est le joueur, un paquet refusé, des solides oubliés, les lieux partis en pleine vue. */
// `roule` (T626) : mon joueur conduit une voiture, comme `stepZones` le dit au moteur
export const B = { ici: -1, force: false, bloque: '', sans: '', voir: null, retard: 0.3, retraits: [], roule: false };
beforeAll(() => {
  scene = new THREE.Scene(); const mat = new THREE.MeshBasicMaterial(); mat.name = 'vcFlatP'; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), mat));
  for (const nom of PLACE) { const m = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4), new THREE.MeshBasicMaterial()); m.name = nom; m.position.set(0, 0, -40); scene.add(m); }
  scene.updateMatrixWorld(true); vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
  const packs = new Map();
  vi.stubGlobal('fetch', async u => { const nom = u.split('/').pop().split('-v')[0], pret = t + B.retard; while (t < pret) await new Promise(r => setImmediate(r)); if (nom === B.bloque) return new Response('', { status: 404 }); const cle = nom + B.sans; if (!packs.has(cle)) packs.set(cle, leger(nom, B.sans)); return new Response(packs.get(cle)); });
  vi.stubGlobal('DecompressionStream', undefined); vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.1, t * 1000)));
  brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera, veille: () => {} });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
export const E = k => etatZones()[k], vues = () => NOMS.filter((_, k) => E(k).vue), dessine = n => { const o = scene.getObjectByName(n); return !!o && o.visible && o.layers.test(camera.layers); };
export const pieces = (nom, debut) => { const r = []; scene.traverse(o => { if (o.name.startsWith(`zone-${nom}-${debut}`)) r.push(o); }); return r; }, toutes = (nom, debut) => { const p = pieces(nom, debut); expect(p.length, `${nom}-${debut}`).toBeGreaterThan(0); return p.every(o => o.visible) ? 1 : p.some(o => o.visible) ? 0.5 : 0; };
export function pas(s) {
  t += DT; B.ici = rangEn(s.x, s.y, B.ici); pasZones(t, s.x, s.y, s.vx, s.vy, true, B.force, zoneOccupee(s, t, B.force), Infinity, B.roule);
  const v = Math.hypot(s.vx, s.vy) || 1; camera.position.set(s.x - 3 * s.vx / v, 2.9, -(s.y - 3 * s.vy / v)); scene.updateMatrixWorld(); imageZones(false); stepClosures([], DT);
  const e = etatZones(); for (let k = 0; k < e.length; k++) { if (avant[k] && !e[k].vue) { const p = PORTES[porteVers(k, B.ici)], d = Math.hypot(p.x - s.x, p.y - s.y); if (d < VUE_M && porteEnVue(s.x, s.y, p)) B.retraits.push([NOMS[k], Math.round(d)]); } avant[k] = e[k].vue; }
  B.voir?.(s);
}
export const souffler = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
/** Marche vers chaque point, comme le stick poussé vers lui ; renvoie le plus grand pas, et les pas où le joueur n'avance presque pas. */
export async function aller(s, points, v) {
  let saut = 0, retenu = 0, ou = '';
  for (const [x, y] of points) for (let n = 0; Math.hypot(x - s.x, y - s.y) > 0.5; n++) {
    if (n > 60 * 240) throw new Error(`arrêté en (${s.x.toFixed(1)}, ${s.y.toFixed(1)}) vers (${x}, ${y})`);
    const d = Math.hypot(x - s.x, y - s.y), x0 = s.x, y0 = s.y; stepWalker(s, (x - s.x) / d, (y - s.y) / d, { ...DEFAULT_WALKER, speed: v }, [], DT); const m = Math.hypot(s.x - x0, s.y - y0); saut = Math.max(saut, m); if (n > 60 && m < 0.3 * v * DT) { retenu++; ou = `(${s.x.toFixed(1)}, ${s.y.toFixed(1)})`; }
    pas(s); if (n % 4 === 0) await souffler();
  }
  return { saut, retenu, ou };
}
export async function rester(s, sec) { s.vx = s.vy = 0; for (let i = 0; i < sec / DT; i++) { pas(s); if (i % 20 === 0) await souffler(); } }
beforeEach(async () => { cars.length = 0; B.voir = null; B.bloque = B.sans = ''; B.retard = 0.3; B.force = true; B.ici = -1; await rester(makeWalker(-60, -100, 0), 0.1); B.force = false; B.retraits = []; expect(vues()).toEqual([]); });
/** Mise en place : le jardin ouvert depuis la place, puis le joueur posé dans sa Grande Allée. Ensuite il ne fait que marcher. */
export async function jardin() { const s = makeWalker(100, 0, 0); await rester(s, 3); s.x = 480; await aller(s, [[560, 0]], 12); await rester(s, 0.5); return s; }
