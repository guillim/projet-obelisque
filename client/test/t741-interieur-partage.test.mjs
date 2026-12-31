// T741 (docs/lieux/devantures-hd.md) : le dedans d'une boutique partagé par métier. La règle de mémoire seule, la pose des pièces, le vrai moteur
// sur le carrefour d'essai de t582-essai.mjs, puis les paquets publiés.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../../shared/lieux/metiers', async original => { const m = await original(); return { ...m, METIERS: { ...m.METIERS, essai: 1, autre: 1 } }; });
vi.mock('../src/zones/pres', async original => (await import('./reprises-essai.mjs')).suivre(await original()));
vi.mock('../../shared/lieux', async original => {
  const { avecEssais } = await import('./t582-essai.mjs'), un = { x: -13, nx: 1, ny: 0, demi: 4, version: 1 };
  // `a` et `b` voisines, même métier ; `seule` sans métier ; `c`, même métier, et `d`, un autre, au bout de la rue
  const pres = [{ cle: 'a', y: 740, metier: 'essai' }, { cle: 'b', y: 752, metier: 'essai' }, { cle: 'seule', y: 764 }, { cle: 'c', y: 860, metier: 'essai' }, { cle: 'd', y: 900, metier: 'autre' }].map(p => ({ ...un, ...p }));
  return { LIEUX: avecEssais((await original()).LIEUX).map(z => (z.nom === 'essai-t' ? { ...z, pres } : z)) };
});
import { ESSAIS } from './t582-essai.mjs';
import { adresseEssai, metierEssai, paquetEssai } from './chaine-essai.mjs';
import { oublierEchecs } from './reprises-essai.mjs';
import { stepClosures } from '@shared/world';
import { METIERS } from '../../shared/lieux/metiers';
import { nomPaquet, paquetMetier, paquetPres, PRES, rangEn, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { assembler, pese, peseMetier, placePres, refusMetier, refusPres, reglerPres } from '../src/zones/pres';
import { brancherZones, cadrerZones, etatZones, imageZones, pasZones, presZones } from '../src/zones/zones';

const Mio = 1048576, DT = 1 / 60;
const jusqua = it => { let n = 0; for (;;) { const r = it.next(); if (r.done) return [r.value, n]; n++; } };

describe('T741 : la mémoire, sans rendu', () => {
  const un = (d, o = {}) => ({ d, etat: 'prete', montree: false, ordre: '', voulue: false, octets: 5 * Mio, metier: null, echecs: 0, attente: 0, absente: false, ...o });
  const metier = (o = {}) => ({ octets: 2 * Mio, gens: { size: 0 }, vu: 0, ordre: '', echecs: 0, attente: 0, absente: false, ...o });
  it('la borne : trois montrées et une qui arrive y tiennent', () => {
    // au pire, 18 000 sommets de 32 octets et leurs indices, dans le jeu et dans la carte
    const pire = PRES.TEXTURES + 2 * (PRES.TRIANGLES * 3 * (32 + 2));
    expect(PRES.MONTREES * pire + PRES.ARRIVEE).toBeLessThanOrEqual(PRES.MEMOIRE);
  });
  it('au-delà de RESERVE métiers sans devanture, le plus ancien part, un par image', () => {
    const l = [4, 1, 3, 2, 5].map(vu => metier({ vu, octets: 1 })), use = metier({ vu: 0, octets: 1, gens: { size: 1 } }), partis = [];
    for (let i = 0; i < 8; i++) { reglerPres([], 0, true, false, [use, ...l]); const x = l.filter(m => m.ordre); expect(x.length).toBeLessThanOrEqual(1); for (const m of x) { partis.push(m.vu); m.octets = 0; } }
    expect(partis).toEqual([1, 2]); expect(l.filter(m => m.octets).length).toBe(PRES.RESERVE); expect(use.ordre).toBe('');
  });
  it('le métier de la devanture qui va se charger n\'est pas rendu, même le plus ancien', () => {
    const l = [1, 2, 3, 4].map(vu => metier({ vu, octets: 1 })), p = un(20, { etat: 'repos', octets: 0, metier: l[0] });
    reglerPres([p], 0, true, false, l); expect(l.map(m => m.ordre)).toEqual(['', 'rendre', '', '']); expect(p.ordre).toBe('charger');
  });
  it('mémoire pleine : d\'abord un métier inutile, puis la cachée la plus lointaine, jamais une montrée', () => {
    const p = un(20, { etat: 'repos', octets: 0 }), m = metier(), l = [un(5, { montree: true }), un(8, { montree: true }), un(24), un(40), p];
    expect(placePres(p, l, [m])).toBe(m); m.octets = 0; expect(placePres(p, l, [m])).toBe(l[3]); l[3].octets = 0; l[3].etat = 'repos';
    expect(placePres(p, l, [m])).toBe(null);
    // rien à rendre : elle attend, et aucune ne part
    const plein = [5, 8, 11, 12].map(d => un(d, { montree: true, octets: 6 * Mio })); expect(placePres(p, [...plein, p], [])).toBe(p);
    reglerPres([...plein, p], 0, true, false, []); expect([...plein, p].map(q => q.ordre).join('')).toBe('');
  });
  it('un métier déjà là ne se compte pas deux fois', () => {
    const m = metier({ octets: 3 * Mio, gens: { size: 1 } }), p = un(20, { etat: 'repos', octets: 0, metier: m }), l = [un(5, { montree: true, octets: PRES.MEMOIRE - PRES.ARRIVEE, metier: m }), p];
    expect(placePres(p, l, [m])).toBe(null); expect(placePres({ ...p, metier: null }, l, [m])).not.toBe(null);
  });
  /** Une rue de `n` devantures tous les 6 m, un métier sur trois ; les ordres sont suivis comme le moteur. */
  const rue = n => {
    const M = Array.from({ length: 5 }, () => metier({ octets: 0, gens: new Set() })), l = Array.from({ length: n }, (_, i) => un(0, { etat: 'repos', octets: 0, y: 6 * i, metier: i % 3 ? null : M[(i / 3) % 5] }));
    let t = 0, max = 0, charges = 0;
    const pas = y => {
      t++; for (const p of l) p.d = Math.hypot(4, Math.max(0, Math.abs(y - p.y) - 2)); reglerPres(l, 0, true, false, M);
      for (const m of M) if (m.ordre) { expect(m.gens.size).toBe(0); m.octets = 0; }
      for (const p of l) { p.montree = p.voulue; if (p.ordre === 'charger') { p.etat = 'prete'; p.octets = (p.metier ? 2.2 : 5.1) * Mio; charges++; if (p.metier) { p.metier.octets = 2.3 * Mio; p.metier.gens.add(p); } }
        else if (p.ordre) { p.etat = 'repos'; p.octets = 0; if (p.metier?.gens.delete(p)) p.metier.vu = t; } }
      max = Math.max(max, [...l, ...M].reduce((s, x) => s + x.octets, 0));
    };
    return { l, pas, lire: () => ({ max, charges }) };
  };
  it('une rue de 30 devantures à 6 m : la borne tient, et les trois plus proches sont montrées', () => {
    const r = rue(30); for (let y = -20; y < 200; y += 0.05) r.pas(y);
    expect(r.lire().max).toBeLessThanOrEqual(PRES.MEMOIRE); expect(r.lire().max).toBeGreaterThan(PRES.MEMOIRE / 2);
    for (let i = 0; i < 60; i++) r.pas(90); const proches = [...r.l].sort((a, b) => a.d - b.d).slice(0, 3); expect(proches.every(p => p.montree)).toBe(true);
  });
  it('un pas en avant, un pas en arrière : rien ne se recharge, où qu\'on s\'arrête', () => {
    for (let y = 60; y < 78; y += 1.3) { const r = rue(30); for (let i = 0; i < 80; i++) r.pas(y); const n = r.lire().charges; for (let i = 0; i < 200; i++) r.pas(y + (i % 2 ? 0.2 : -0.2)); expect(r.lire().charges - n, `à ${y}`).toBeLessThanOrEqual(1); }
  });
});

describe('T741 : la pose des pièces', () => {
  const maille = (nom, pos, nor, o = {}) => ({ nom, mat: 'four', modele: true, att: { position: { a: Float32Array.from(pos), t: 3 }, normal: { a: Float32Array.from(nor), t: 3 }, uv: { a: Float32Array.from(pos.filter((_, i) => i % 3 < 2)), t: 2 } }, idx: Uint16Array.from({ length: pos.length / 3 }, (_, i) => i), tri: pos.length / 9, ombre: false, ordre: 0, ...o });
  it('x vers la droite de la façade, y vers le haut, z vers la rue ; l\'angle tourne sur la verticale', () => {
    for (const [nx, ny] of [[1, 0], [0, 1], [-0.6, 0.8]]) {
      const c = { cle: 'x', version: 1, x: 100, y: 50, nx, ny, demi: 4 }, salle = maille('salle', [0, 0, 0, 1, 0, 0, 0, 1, 0], [0, 1, 0, 0, 1, 0, 0, 1, 0], { modele: false });
      const piece = maille('pain', [0.3, 0.1, 0.2, 0, 0, 0, 0, 0, 0], [0, 0, 1, 1, 0, 0, 0, 1, 0]);
      // vue de la rue, la droite est (-ny, nx) ; le rendu met y du plan en -z
      const monde = (s, d, z) => [c.x - ny * (s - 4) + nx * d, z, -(c.y + nx * (s - 4) + ny * d)], proche = (a, b) => b.forEach((v, i) => expect(a[i]).toBeCloseTo(v, 4));
      const [m, etapes] = jusqua(assembler(salle, new Map([['pain', piece]]), [['pain', 1, -2, 0.5, 0], ['pain', 6, -1, 1, 90]], c));
      expect(etapes).toBeGreaterThanOrEqual(4); expect(m.idx.length).toBe(9); expect(m.modele).toBe(false); expect([...m.att.uv.a.slice(6, 8)]).toEqual([...piece.att.uv.a.slice(0, 2)]);
      const p = m.att.position.a, n = m.att.normal.a;
      proche(p.slice(9, 12), monde(1.3, -1.8, 0.6)); proche(n.slice(9, 12), [nx, 0, -ny]); proche(n.slice(12, 15), [-ny, 0, -nx]);
      // à 90°, la gauche-droite de la pièce part dans la profondeur ; sa longueur reste la même
      const q = monde(6, -1, 1), v = [18, 19, 20].map((k, i) => p[k] - q[i]); expect(Math.hypot(...v)).toBeCloseTo(Math.hypot(0.3, 0.1, 0.2), 4); expect(Math.abs(v[0] * nx - v[2] * ny)).toBeCloseTo(0.3, 4);
      // les triangles vont de la rue vers le fond
      const fond = k => [0, 1, 2].reduce((s, i) => s + p[3 * m.idx[3 * k + i]] * nx - p[3 * m.idx[3 * k + i] + 2] * ny, 0); expect(fond(0)).toBeGreaterThanOrEqual(fond(1)); expect(fond(1)).toBeGreaterThanOrEqual(fond(2));
    }
  });
});

const T = ZONES.findIndex(z => z.nom === 'essai-t'), fichier = cle => `essai-t-pres-${cle}-v1.txt`, METIER = 'metier-essai-v1.txt', AUTRE = 'metier-autre-v1.txt';

describe('T741 : dans le moteur', () => {
  const camera = new THREE.PerspectiveCamera(140), demandes = [], abandons = [], jetees = new Set(), images = [], memoire = { ...PRES };
  let scene, t = 0, ici = -1, force = false, retards = {}, contenus = {}, packs, envois = 0, pire = 0;
  beforeAll(() => {
    scene = new THREE.Scene(); const mat = new THREE.MeshBasicMaterial(); mat.name = 'vcFlatP'; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), mat));
    vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', { baseURI: 'http://essai/' });
    const pres = ZONES[T].pres;
    packs = Object.fromEntries(ZONES.map(z => {
      const enfants = z.nom === 'royale' ? ESSAIS.filter(e => e.nom === 'essai-t') : ESSAIS.filter(e => e.parent === z.nom);
      return [nomPaquet(z), paquetEssai(z, enfants, 'vcFlatP', 0, z.nom === 'essai-t' ? { coupes: { mur: pres.map((p, i) => [`pres/${p.cle}`, 2 ** i]) } } : {})];
    }));
    for (const p of pres) packs[fichier(p.cle)] = adresseEssai(p);
    packs[METIER] = metierEssai('essai'); packs[AUTRE] = metierEssai('autre');
    vi.stubGlobal('createImageBitmap', async () => { const b = { width: 4, height: 4, ferme: false, close() { b.ferme = true; } }; images.push(b); return b; });
    vi.stubGlobal('fetch', async (u, o) => {
      const nom = u.split('/').pop(); demandes.push(nom); const t0 = t; o?.signal?.addEventListener('abort', () => abandons.push(nom));
      while (t < t0 + (retards[nom] ?? 0.2)) { if (o?.signal?.aborted) throw new Error('abandon'); await new Promise(r => setImmediate(r)); }
      const c = nom in contenus ? contenus[nom] : packs[nom]; return c === null ? new Response('', { status: 404 }) : new Response(c);
    });
    vi.stubGlobal('DecompressionStream', undefined);
    for (const C of [THREE.BufferGeometry, THREE.Material, THREE.Texture]) { const vrai = C.prototype.dispose; vi.spyOn(C.prototype, 'dispose').mockImplementation(function () { jetees.add(this); vrai.call(this); }); }
    let heure = 0; vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.01, t * 1000)));
    brancherZones({ scene, renderer: { initTexture(x) { envois++; expect(x.image).toBeTruthy(); if (x.image.close) expect(x.image.ferme).toBe(false); }, compileAsync: async () => {} }, camera, veille: () => {} });
  });
  afterAll(() => { Object.assign(PRES, memoire); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  beforeEach(async () => { Object.assign(PRES, memoire); oublierEchecs(); retards = {}; contenus = {}; presZones(true); await sortir(); PRES.RESERVE = 0; await rester(-60, -100, 0.1); Object.assign(PRES, memoire); demandes.length = abandons.length = images.length = 0; jetees.clear(); pire = 0; });

  const souffler = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
  const E = () => etatZones()[T], P = cle => E().pres.find(p => p.cle === cle), nb = nom => demandes.filter(n => n === nom).length;
  const mailles = cle => scene.children.filter(o => o.name.startsWith(`zone-essai-t-pres-${cle}-`)), salle = cle => mailles(cle).find(o => o.name.endsWith('-salle'));
  const dessinee = cle => mailles(cle).filter(o => o.visible && o.matrix.elements[0] === 1).length;
  const simple = cle => { const g = scene.getObjectByName('zone-essai-t-mur').geometry; return !((g.index.count - Math.min(g.drawRange.count, g.index.count)) / 3 & 2 ** ZONES[T].pres.findIndex(p => p.cle === cle)); };
  function pas(x, y) {
    t += DT; ici = rangEn(x, y, ici); pasZones(t, x, y, 0, 0, true, force, [], Infinity);
    camera.position.set(x + 9, 2.9, -y); camera.lookAt(x - 30, 2, -y); camera.updateMatrixWorld(); scene.updateMatrixWorld();
    const n = envois; imageZones(false); cadrerZones(); pire = Math.max(pire, envois - n); stepClosures([], DT); if (!E().vue) return;
    // jamais les deux devantures, ni aucune ; et jamais une salle sans ses pièces
    for (const p of ZONES[T].pres) { const n = dessinee(p.cle); expect(n, `${p.cle} à ${y}`).toBe(simple(p.cle) ? 0 : p.metier ? 3 : 2); if (n && p.metier) expect(salle(p.cle).geometry.index.count).toBe(4 * 60); }
  }
  async function rester(x, y, s) { for (let i = 0; i < s / DT; i++) { pas(x, y); await souffler(); } }
  let ou = [-60, -100];
  async function aller(x, y, v = 14) { for (let n = 0; Math.hypot(x - ou[0], y - ou[1]) > v * DT; n++) { const d = Math.hypot(x - ou[0], y - ou[1]); ou = [ou[0] + (x - ou[0]) / d * v * DT, ou[1] + (y - ou[1]) / d * v * DT]; pas(...ou); if (n % 4 === 0) await souffler(); } ou = [x, y]; }
  async function sortir() { force = true; ou = [-60, -100]; await rester(...ou, 0.2); force = false; ici = -1; }
  async function entrer() { await aller(5, 120); await aller(5, 620); await aller(0, 645); await aller(0, 690); await rester(0, 690, 2); expect(E().vue).toBe(true); }

  it('deux boulangeries côte à côte : un seul téléchargement, un seul atlas, rendu à la dernière', async () => {
    await entrer(); await aller(-5, 746); await rester(-5, 746, 3); expect(P('a').montree && P('b').montree).toBe(true); expect([nb(METIER), nb(fichier('a')), nb(fichier('b'))]).toEqual([1, 1, 1]);
    const [A, B] = [salle('a'), salle('b')]; expect(A.material).toBe(B.material); expect(A.material.map).toBeTruthy(); expect(A.geometry).not.toBe(B.geometry);
    expect(P('a')).toMatchObject({ appels: 3, textures: 2, metier: { nom: 'essai', pret: true, gens: 2 } }); expect(pire).toBe(1);
    // la sans-métier, même rue : la sienne seule
    expect(P('seule')).toMatchObject({ metier: null, appels: 2, textures: 2, etat: 'prete' });
    // toutes deux au loin : l'atlas reste en réserve, et sert sans nouvelle demande
    await aller(-5, 690); await rester(-5, 690, 0.2); expect(P('b').etat).toBe('repos'); expect(P('a').metier).toMatchObject({ pret: true, gens: 0 }); expect(jetees.has(A.material)).toBe(false);
    await aller(-5, 746); await rester(-5, 746, 3); expect(salle('a').material).toBe(A.material); expect(nb(METIER)).toBe(1);
  });
  it('seule à attendre le métier, elle s\'en va : transfert coupé, rien ne reste ; de retour, il repart du début', async () => {
    retards[METIER] = 12; await entrer(); await aller(0, 716); await rester(0, 716, 0.5); expect(P('a').etat).toBe('charge'); expect(nb(METIER)).toBe(1);
    await aller(0, 688); expect(P('a').etat).toBe('repos'); expect(abandons).toContain(METIER); expect(P('a').metier).toMatchObject({ pret: false, gens: 0, octets: 0 });
    retards = {}; await aller(0, 716); await rester(0, 716, 2); expect(P('a').etat).toBe('prete'); expect(nb(METIER)).toBe(2);
  });
  it('métier en retard : la devanture simple reste entière, puis l\'échange se fait d\'un coup', async () => {
    retards[METIER] = 10; await entrer(); await aller(-5, 740); await rester(-5, 740, 3); expect(P('a').etat).toBe('charge'); expect(simple('a')).toBe(true); expect(mailles('a')).toEqual([]);
    await rester(-5, 740, 8); expect(P('a').montree).toBe(true);
  });
  it('métier absent, d\'une autre version, sans la pièce demandée, ou illisible : la simple reste, la voisine sans métier se charge', async () => {
    for (const [nom, c] of [['absent', null], ['version', metierEssai('essai', d => { d.version = 2; })], ['pièce', metierEssai('essai', d => { d.mailles[1].nom = 'brioche'; })], ['illisible', 'AAAA'], ['dessiné seul', metierEssai('essai', d => { d.mailles[0].modele = false; })]]) {
      contenus[METIER] = c; await entrer(); await aller(-5, 752); await rester(-5, 752, 4);
      // l'échec est au métier : la seconde ne le redemande pas (T744) ; une pièce qui manque, à chaque adresse qui la pose
      for (const [cle, etat] of [['a', 'echec'], ['b', nom === 'pièce' ? 'echec' : 'repos']]) { expect(P(cle), nom).toMatchObject({ etat, montree: false, appels: 0, octets: 0 }); expect(simple(cle)).toBe(true); } expect(P('a').raison, nom).not.toBe('');
      expect(P('seule').montree, nom).toBe(true); await sortir(); oublierEchecs();
    }
  });
  it('une adresse faite pour une autre version du métier est refusée', async () => {
    contenus[fichier('a')] = adresseEssai(ZONES[T].pres[0], d => { d.metier.version = 2; }); await entrer(); await aller(-5, 746); await rester(-5, 746, 3);
    expect(P('a').etat).toBe('echec'); expect(P('a').raison).toContain('v2'); expect(simple('a')).toBe(true); expect(P('b').montree).toBe(true); expect(P('b').metier.gens).toBe(1);
  });
  it('images décodées rendues dès l\'envoi, géométrie et textures comptées, tout part avec le lieu', async () => {
    await entrer(); await aller(-5, 740); await rester(-5, 740, 3); expect(images.length).toBe(2); expect(images.every(b => b.ferme)).toBe(true); expect(salle('a').material.map.source.data).toBe(null);
    const g = mailles('a').reduce((n, o) => n + o.geometry.index.array.byteLength + Object.values(o.geometry.attributes).reduce((s, a) => s + a.array.byteLength, 0), 0), brut = P('a').octets;
    // les indices d'essai du paquet sont sur 32 bits, ceux de la salle montée sur 16 : l'écart ne peut venir que d'eux
    const tex = mailles('a').filter(o => o !== salle('a')).reduce((s, o) => s + o.material.map.image?.width || 0, 0); expect(tex).toBe(0); expect(brut).toBeGreaterThanOrEqual(2 * g); expect(brut).toBeLessThan(2 * g * 1.1 + 4096);
    const m = salle('a').material; await sortir(); expect(P('a').octets).toBe(0); expect(jetees.has(m)).toBe(false); expect(P('a').metier.pret).toBe(true);
    PRES.RESERVE = 0; await rester(-60, -100, 0.1); expect(jetees.has(m)).toBe(true); expect(jetees.has(m.map)).toBe(true); expect(P('a').metier).toMatchObject({ pret: false, octets: 0 });
  });
  it('mémoire comptée : la cachée la plus lointaine laisse sa place, l\'atlas reste à qui s\'en sert', async () => {
    await entrer(); await aller(-5, 740); await rester(-5, 740, 3); const tient = P('a').octets; expect(tient).toBeGreaterThan(0);
    // de quoi tenir deux devantures et leur métier, pas trois
    await sortir(); PRES.ARRIVEE = 1.05 * tient + P('a').metier.octets; PRES.MEMOIRE = 2.1 * tient + 1.05 * P('a').metier.octets + PRES.ARRIVEE; await entrer();
    let max = 0; for (const y of [740, 752, 764, 752, 740]) { await aller(-5, y); for (let i = 0; i < 150; i++) { pas(-5, y); await souffler(); max = Math.max(max, E().pres.reduce((s, p) => s + p.octets, 0) + P('a').metier.octets); } expect(P({ 740: 'a', 752: 'b', 764: 'seule' }[y]).montree, `à ${y}`).toBe(true); }
    expect(max).toBeLessThanOrEqual(PRES.MEMOIRE);
  });
});

describe('T741 : les paquets publiés', () => {
  const texte = f => fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'), lire = async f => { const t = texte(f); return lirePaquet(await decompresser(deBase64(t)), f, t.length); };
  let adresses;
  beforeAll(async () => { adresses = (await vi.importActual('../../shared/lieux')).LIEUX.flatMap(z => (z.pres ?? []).map(p => [z.nom, p])); });
  it('chaque adresse tient ses plafonds avec son métier, dans la version et l\'empreinte pour lesquelles elle a été faite', async () => {
    const brut = async f => { const b = await decompresser(deBase64(texte(f))), v = new DataView(b.buffer, b.byteOffset); return JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + v.getUint32(4, true)))); };
    // n'importe laquelle peut devenir un intérieur à part (T749) : aucune n'est nommée ici
    expect(adresses.length).toBeGreaterThan(2);
    for (const [lieu, p] of adresses) {
      const q = await lire(paquetPres(lieu, p)), m = p.metier ? await lire(paquetMetier(p.metier)) : undefined; expect(refusPres(q, m), p.cle).toBe(''); expect(q.metier?.nom, p.cle).toBe(p.metier);
      const decodees = [...q.tex, ...m?.tex ?? []].filter(x => !x.c).map(x => 4 * x.l * x.h);
      // le plus haut pendant l'arrivée : ce qui reste, et la plus grande image décodée
      expect(pese(q, m) + (m ? peseMetier(m) : 0) + Math.max(0, ...decodees), p.cle).toBeLessThanOrEqual(PRES.ARRIVEE);
      if (m) { expect(refusMetier(m)).toBe(''); const sha = createHash('sha256').update(texte(paquetMetier(p.metier))).digest('hex'), d = await brut(paquetPres(lieu, p)); expect(d.metier.version).toBe(METIERS[p.metier]); expect(sha.startsWith(d.metier.sha)).toBe(true); expect(q.tex.some(x => m.tex.some(y => y.nom === x.nom))).toBe(false); }
    }
  });
});
