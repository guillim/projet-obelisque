// T1303 (docs/lieux/devantures-hd.md) : le Grand Prix change la lumière sans fermer ses lieux. De son entrée à sa sortie, aucune devanture en haute
// définition n'est montrée, chargée ni assemblée, dans aucun lieu ; elles reviennent ensuite, leur salle éclairée par la place. Vraies entrée et
// sortie de la course (`jeu/gp.ts`), vraies lampes de son décor, vrai moteur des lieux, vrais paquets ; la page et les voitures sont remplacées.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

const M = vi.hoisted(() => {
  const rien = () => {}, page = new Proxy(function () {}, { get: (_, c) => (c === Symbol.toPrimitive ? () => '' : page), set: () => true, apply: () => page }), v = () => ({ s: { x: 0, y: 0, h: 0 }, x: 0, y: 0, h: 0 });
  return { rien, page, monde: { scene: null, ai: Array.from({ length: 7 }, () => ({ st: v().s, v: 0, gone: 0 })), cars: Array.from({ length: 12 }, v), body: page, DT: 1 / 60, el: () => page, fleet: { volet: rien }, fleetColors: [], fleetModels: [], meBody: {}, walker: v() } };
});
vi.mock('../src/jeu/monde', () => M.monde);
vi.mock('../src/jeu/voiture', () => ({ ajouterUsageMonter: M.rien, auVolant: M.rien, driving: -1, leaveCarTo: M.rien, mode: 'foot' }));
vi.mock('../src/jeu/gp-carte', () => ({ carteGp: () => M.page }));
vi.mock('../src/jeu/gp-pilotes', () => ({ pilotesGp: () => M.page }));
vi.mock('../src/jeu/gp-salon', () => ({ aPlusieurs: () => false, brancherSalon: M.rien, entrerSalon: M.rien, nomPilote: () => '', pasSalon: M.rien, session: { sortir: M.rien } }));
vi.mock('../src/jeu/gp-record', () => ({ arretRecordGp: M.rien, brancherRecordGp: M.rien, departRecordGp: M.rien, pasRecordGp: M.rien }));
vi.mock('../src/jeu/explosions', () => ({ neuve: M.rien }));
vi.mock('../src/audio', () => ({ ding: M.rien }));
vi.mock('../src/input', () => ({ readCarInput: () => ({}) }));

import { LIEUX } from '@shared/gp';
import { nomPaquet, paquetMetier, paquetPres, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { brancherZones, etatZones, garderZones, imageZones, pasZones, viserZones } from '../src/zones/zones';
import { CIEL_BAS } from '../src/zones/pres-lumiere';
import { fenetreShader } from '../src/decor/fenetres-nuit';
import { LUM, suivreLumiere } from '../src/personnages/materiaux';
import { brancherGp, entrerGp, sortirGp } from '../src/jeu/gp';
import { enGp } from '../src/jeu/gp-etat';

const texte = nom => readFileSync(new URL(`../public/zones/${nom}`, import.meta.url), 'utf8');
const ouvrir = async c => { const s = texte(nomPaquet(c)); return lirePaquet(await decompresser(deBase64(s)), c, s.length); };
const lieu = nom => ZONES.findIndex(z => z.nom === nom), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(140), demandes = [];
const sol = new THREE.DirectionalLight(0xfff0d8, 3), ciel = new THREE.HemisphereLight(0x9fb8e0, 0x807060, 1.2); let t = 0, heure = 0, lent = false;
/** Une image du jeu : le pas, les lieux, puis les lampes relues, dans cet ordre (jeu/rendu.ts). */
async function image1(p) { const x = p.x + 4 * p.nx, y = p.y + 4 * p.ny; t += 1 / 60; pasZones(t, x, y, 0, 0, true, false, [], Infinity); camera.position.set(x, 2, -y); scene.updateMatrixWorld(); imageZones(false); suivreLumiere(scene); await new Promise(r => setImmediate(r)); }
const etats = () => etatZones().flatMap(z => z.pres ?? []), hd = () => { const l = []; scene.traverse(o => { if (o.isMesh && /^zone-\w+-pres-/.test(o.name)) l.push(o); }); return l; };
const vivantes = () => etats().filter(p => p.montree || !['repos', 'echec'].includes(p.etat)).map(p => `${p.cle} ${p.etat}`);
const jusqua = async (p, ok, quoi) => { for (let i = 0; i < 9000 && !ok(); i++) await image1(p); expect(ok(), quoi).toBe(true); };
/** La lumière cuite d'une devanture, sommet par sommet : couleurs d'une salle de métier, gains d'une salle seule. */
const cuite = cle => hd().filter(o => o.name.includes(`-pres-${cle}-`)).map(o => [o.name, [...(o.material.isMeshBasicMaterial ? o.geometry.attributes.color : o.geometry.attributes.aFen ?? { array: [] }).array]]);
const somme = l => l.flatMap(([, a]) => a).reduce((s, v) => s + Math.abs(v), 0);

describe('le Grand Prix et les devantures en haute définition', () => {
  const CAS = [['elysees', 'une salle de métier, dans un lieu de la course', 'pabloruban'], ['havre', 'une salle sans métier, dans un autre lieu', null]];
  beforeAll(async () => {
    const noms = new Set(['lointain-plat']), cats = [...new Set([...LIEUX, 'havre'])].map(n => ZONES[lieu(n)]);
    for (const c of [...cats, ...cats.flatMap(z => (z.pres ?? []).map(p => paquetPres(z.nom, p))), ...[...new Set(cats.flatMap(z => (z.pres ?? []).flatMap(p => p.metier ?? [])))].map(paquetMetier)]) { const q = await ouvrir(c); for (const m of q.mats) noms.add(m.base); for (const m of [...q.mailles, ...q.inst ?? []]) if (m.mat) noms.add(m.mat); }
    for (const n of noms) { const m = n === 't38-vitres' ? new THREE.MeshStandardMaterial() : n === 'lointain-plat' ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial(); m.name = n; if (n === 't38-vitres') { m.onBeforeCompile = fenetreShader; m.customProgramCacheKey = () => 'vitres'; } scene.add(new THREE.Mesh(new THREE.BufferGeometry(), m), new THREE.InstancedMesh(new THREE.BufferGeometry(), m, 1)); }
    sol.position.set(-79.3, 50.7, 33.6); scene.add(sol, ciel); scene.fog = new THREE.Fog(0xc8d4e8, -1, 900); CIEL_BAS.px = Float32Array.from({ length: 3 * 64 * 32 }, () => 0.3); M.monde.scene = scene; suivreLumiere(scene);
    vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
    vi.stubGlobal('fetch', async u => { const n = u.split('/').pop(); demandes.push(n); if (lent && /-pres-|^metier-/.test(n)) return new Promise(() => {}); return new Response(texte(n)); }); vi.stubGlobal('DecompressionStream', undefined); vi.stubGlobal('createImageBitmap', async () => ({ width: 4, height: 4, close() {} }));
    vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.01, t * 1000)));
    brancherZones({ scene, renderer: { initTexture() {}, compileAsync: async () => {} }, camera, veille: () => {} }); brancherGp(M.rien);
  }, 120000);
  afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  /** Entre en course et y reste `n` images devant la boutique, puis en sort : rien ne doit vivre entre les deux. */
  async function course(p, n) {
    const jour = LUM.uSun.value.toArray(), auSoir = [], auJour = [], poser = sol.color.set, rendre = sol.color.copy; let premier = true;
    sol.color.set = function (c) { auSoir.push(...vivantes(), ...hd().map(o => o.name)); return poser.call(this, c); };
    entrerGp(); sol.color.set = poser; expect(enGp()).toBe(true); expect(auSoir, 'rendues avant que le soir ne tombe').toEqual([]);
    suivreLumiere(scene); expect(LUM.uSun.value.toArray(), 'la course a sa lumière').not.toEqual(jour);
    const avant = demandes.length;
    for (let i = 0; i < n; i++) { await image1(p); if (vivantes().length || hd().length) throw new Error(`image ${i} de la course : ${vivantes()}`); }
    expect(demandes.slice(avant).filter(d => /-pres-|^metier-/.test(d)), 'rien de demandé en course').toEqual([]);
    // au retour, rien n'est permis avant que la lumière ne soit rendue
    sol.color.copy = function (c) { if (premier) { premier = false; pasZones(t, p.x + 4 * p.nx, p.y + 4 * p.ny, 0, 0, true, false, [], Infinity); imageZones(false); auJour.push(...vivantes()); } return rendre.call(this, c); };
    sortirGp(); sol.color.copy = rendre; garderZones([]); expect(premier).toBe(false); expect(auJour, 'rendues après le retour du jour').toEqual([]);
    suivreLumiere(scene); expect(LUM.uSun.value.toArray()).toEqual(jour);
  }

  it.each(CAS)('%s : %s, montrée avant la course, absente pendant, revenue avec la même lumière', async (nom, _quoi, cle) => {
    const k = lieu(nom), p = ZONES[k].pres.find(q => (cle ? q.cle === cle : !q.metier && cuiteAttendue(q))), P = () => etatZones()[k].pres.find(q => q.cle === p.cle);
    viserZones(k, -1); await jusqua(p, () => P().montree, 'montrée avant'); const avant = cuite(p.cle); expect(somme(avant), 'une lumière cuite à comparer').toBeGreaterThan(100);
    await course(p, 1500); viserZones(k, -1);
    await jusqua(p, () => P().montree, 'revenue'); expect(cuite(p.cle)).toEqual(avant);
  }, 120000);

  it('une devanture en route ou en chantier à l\'entrée est abandonnée, et revient ensuite', async () => {
    const k = lieu('elysees'), p = ZONES[k].pres.find(q => q.cle === 'heraldine'), P = () => etatZones()[k].pres.find(q => q.cle === p.cle); viserZones(k, -1);
    await jusqua(p, () => P().etat === 'chantier', 'en chantier'); for (let i = 0; i < 2; i++) await image1(p); expect(P().etat).toBe('chantier');
    await course(p, 300); viserZones(k, -1);
    lent = true; await jusqua(p, () => etats().some(q => q.etat === 'charge'), 'en route'); await course(p, 300); lent = false; viserZones(k, -1);
    await jusqua(p, () => P().montree, 'revenue');
  }, 120000);
});
/** La façade sans métier tourne le dos au soleil de l'essai : sa salle est cuite. */
function cuiteAttendue(p) { return p.nx * -0.793 - p.ny * 0.336 < 0; }
