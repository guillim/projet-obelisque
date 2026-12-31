// T744 (docs/lieux/devantures-hd.md) : devantures en haute définition sur un mauvais réseau, sur un téléphone qui peine, et pour un joueur qui court.
// La règle seule, puis le vrai moteur sur le carrefour d'essai, avec un document qui passe en arrière-plan et des images décodées comptées.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../src/zones/pres', async original => (await import('./reprises-essai.mjs')).suivre(await original()));
vi.mock('../../shared/lieux/metiers', async original => { const m = await original(); return { ...m, METIERS: { ...m.METIERS, essai: 1 } }; });
vi.mock('../../shared/lieux', async original => {
  const { avecEssais } = await import('./t582-essai.mjs'), un = { x: -13, nx: 1, ny: 0, demi: 4, version: 1 };
  const pres = [{ cle: 'a', y: 740, metier: 'essai' }, { cle: 'b', y: 752, metier: 'essai' }, { cle: 'seule', y: 764 }].map(p => ({ ...un, ...p }));
  return { LIEUX: avecEssais((await original()).LIEUX).map(z => (z.nom === 'essai-t' ? { ...z, pres } : z)) };
});
import { ESSAIS } from './t582-essai.mjs';
import { adresseEssai, metierEssai, paquetEssai } from './chaine-essai.mjs';
import { oublierEchecs } from './reprises-essai.mjs';
import { stepClosures } from '@shared/world';
import { nomPaquet, PRES, rangEn, ZONES } from '@shared/zones';
import { garde, seconde } from '../src/finesse';
import { REGLES } from '../src/zones/cycle';
import { menageNeuf, menager, noterEchec, noterPage, reglerPres } from '../src/zones/pres';
import { brancherZones, cadrerZones, etatZones, imageZones, pasZones, presZones } from '../src/zones/zones';

const DT = 1 / 60, neuf = () => ({ echecs: 0, attente: 0, absente: false });

describe('T744 : la règle, sans rendu', () => {
  const un = (d, o = {}) => ({ d, etat: 'repos', montree: false, ordre: '', voulue: false, octets: 0, metier: null, ...neuf(), ...o });
  const metier = (o = {}) => ({ octets: 0, gens: { size: 0 }, vu: 0, ordre: '', ...neuf(), ...o });
  it('les délais des lieux : 30 s, puis 150 s au troisième échec de suite ; un fichier absent, jamais', () => {
    const r = neuf(), l = []; for (let i = 0; i < 4; i++) { noterEchec(r, false); l.push(r.attente); }
    expect(l).toEqual([30, 30, 150, 150]); noterEchec(r, true); expect(r.attente).toBe(Infinity);
  });
  it('la page en arrière-plan : l\'échec ne compte pas ; au retour, ce qui attendait repart, sauf un fichier absent', () => {
    const r = neuf(); noterPage(r, true); noterEchec(r, false); expect(r).toMatchObject({ echecs: 0, attente: 0 });
    r.absente = false; noterEchec(r, false); noterPage(r, true); expect(r.attente).toBe(30); noterPage(r, false); expect(r).toMatchObject({ echecs: 1, attente: 0 });
    noterEchec(r, true); noterPage(r, false); expect(r.attente).toBe(Infinity);
  });
  it('une devanture en échec repart quand son délai et celui de son métier sont passés ; la voisine n\'attend pas', () => {
    const m = metier({ attente: 1 }), l = [un(10, { etat: 'echec', attente: 1 }), un(12, { etat: 'echec', metier: m }), un(20)], ordres = () => { reglerPres(l, 0, true, false, [m]); return l.map(p => p.ordre); };
    expect(ordres()).toEqual(['', '', 'charger']); m.attente = 0; expect(ordres()).toEqual(['', 'charger', '']); l[0].attente = 0; expect(ordres()).toEqual(['charger', '', '']);
  });
  it('un téléphone qui peine : tout est caché dans l\'image, puis une chose rendue par image, les métiers en dernier', () => {
    const m = metier({ octets: 5 }), l = [un(5, { etat: 'prete', montree: true }), un(8, { etat: 'prete', montree: true }), un(20, { etat: 'charge' }), un(25)], suite = [];
    for (let i = 0; i < 6; i++) {
      reglerPres(l, 0, true, false, [m], true); expect(l.some(p => p.voulue)).toBe(false);
      const o = [...l, m].map((x, k) => (x.ordre ? `${k}${x.ordre}` : '')).join(''); suite.push(o); for (const p of l) if (p.ordre) p.etat = 'repos'; if (m.ordre) m.octets = 0;
    }
    expect(suite).toEqual(['0rendre', '1rendre', '2rendre', '4rendre', '', '']);
  });
  it('le ménage : `PEINE` s de peine, pas une de moins ; retour après 60 s, et 10 s de calme de suite ; deux fois plus tard ensuite', () => {
    const m = menageNeuf(), passer = (s, peine, tenu = true) => { for (let i = 0; i < Math.round(s / DT); i++) { const avant = m.cede; menager(m, DT, peine, tenu); if (m.cede !== avant) return (i + 1) * DT; } return -1; };
    const S = PRES.PEINE; expect(passer(S - 1, true)).toBe(-1); expect(passer(S - 1, false)).toBe(-1); expect(m.peine).toBeCloseTo(0, 6);
    // rien en mémoire : rien à retirer, si longtemps qu'il peine
    expect(passer(60, true, false)).toBe(-1); expect(passer(S + 1, true)).toBeCloseTo(S, 1);
    expect(passer(55, true)).toBe(-1); expect(passer(9, false)).toBe(-1); expect(passer(0.1, true)).toBe(-1); expect(passer(20, false)).toBeCloseTo(10, 1);
    expect(passer(S + 1, true)).toBeCloseTo(S, 1); expect(passer(200, false)).toBeCloseTo(120, 1);
  });
  it('le garde-fou de la finesse passe jusqu\'à 11 s au minimum avant de remonter : `PEINE` est moitié plus loin au moins', () => {
    const min = Number(/PR_MIN = ([\d.]+)/.exec(readFileSync(new URL('../src/jeu/monde.ts', import.meta.url), 'utf8'))[1]), creux = [];
    // cadence constante, ou à ± 5 % d\'une seconde à l\'autre (tirage fixe), de 26 à 49 images/s : autour de 24, une bride du système brouille le compte ; ni photos, ni ombre, ni foule ne la relèvent
    let g = 7; const hasard = () => (g = (g * 16807) % 2147483647) / 2147483647;
    for (const max of [1, 1.5, 2]) for (const depart of [min, min + 0.125, min + 0.25]) for (const hd of [true, false]) for (const bruit of [0, 0.05]) for (let ips = 26; ips < 50; ips++) {
      const m = garde(max), e = { r: depart, min, hd, ombre: true, foule: true }; let dure = 0;
      for (let s = 0; s < 180; s++) {
        if (e.r <= min) dure++; else { if (dure) creux.push(dure); dure = 0; }
        const a = seconde(m, ips * (1 + bruit * (2 * hasard() - 1)), { ...e }); if (a?.type === 'finesse') e.r = a.r; else if (a) e[a.type] = false;
      }
    }
    expect(creux.length).toBeGreaterThan(500); expect(Math.max(...creux)).toBe(11); expect(PRES.PEINE).toBeGreaterThanOrEqual(1.5 * Math.max(...creux));
  });
});

const T = ZONES.findIndex(z => z.nom === 'essai-t'), fichier = cle => `essai-t-pres-${cle}-v1.txt`, METIER = 'metier-essai-v1.txt', A = fichier('a'), SEULE = fichier('seule');

describe('T744 : dans le moteur', () => {
  const camera = new THREE.PerspectiveCamera(140), demandes = [], images = [], faits = new Set(), jetes = new Map(), page = { baseURI: 'http://essai/', hidden: false }, ecoutes = {};
  let scene, t = 0, ici = -1, force = false, permis = true, contenus = {}, retards = {}, packs, echanges = 0, avant = '', pied = false;
  beforeAll(() => {
    scene = new THREE.Scene(); const mat = new THREE.MeshBasicMaterial(); mat.name = 'vcFlatP'; scene.add(new THREE.Mesh(new THREE.BufferGeometry(), mat));
    page.addEventListener = (n, f) => { ecoutes[n] = f; };
    vi.stubGlobal('location', { search: '?zonebase=http://essai/', protocol: 'http:' }); vi.stubGlobal('document', page);
    const pres = ZONES[T].pres;
    packs = Object.fromEntries(ZONES.map(z => {
      const enfants = z.nom === 'royale' ? ESSAIS.filter(e => e.nom === 'essai-t') : ESSAIS.filter(e => e.parent === z.nom);
      return [nomPaquet(z), paquetEssai(z, enfants, 'vcFlatP', 0, z.nom === 'essai-t' ? { coupes: { mur: pres.map((p, i) => [`pres/${p.cle}`, 2 ** i]) } } : {})];
    }));
    for (const p of pres) packs[fichier(p.cle)] = adresseEssai(p);
    packs[METIER] = metierEssai('essai');
    vi.stubGlobal('ImageBitmap', class { width = 4; height = 4; fermetures = 0; close() { this.fermetures++; } });
    vi.stubGlobal('createImageBitmap', async () => { const b = new ImageBitmap(); images.push(b); return b; });
    vi.stubGlobal('fetch', async (u, o) => {
      const nom = u.split('/').pop(); demandes.push(nom); const t0 = t;
      while (t < t0 + (retards[nom] ?? 0.2)) { if (o?.signal?.aborted) throw new Error('abandon'); await new Promise(r => setImmediate(r)); }
      const c = nom in contenus ? contenus[nom] : packs[nom]; if (c === 'coupé') throw new TypeError('Load failed'); return typeof c === 'number' ? new Response('', { status: c }) : new Response(c);
    });
    vi.stubGlobal('DecompressionStream', undefined);
    for (const C of [THREE.BufferGeometry, THREE.Material, THREE.Texture]) { const vrai = C.prototype.dispose; vi.spyOn(C.prototype, 'dispose').mockImplementation(function () { jetes.set(this, (jetes.get(this) ?? 0) + 1); vrai.call(this); }); }
    let heure = 0; vi.spyOn(performance, 'now').mockImplementation(() => (heure = Math.max(heure + 0.01, t * 1000)));
    brancherZones({ scene, renderer: { initTexture(x) { faits.add(x); if (x.image instanceof ImageBitmap) expect(x.image.fermetures).toBe(0); }, compileAsync: async () => {} }, camera, veille: () => {} });
  });
  afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  const souffler = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
  const E = () => etatZones()[T], P = cle => E().pres.find(p => p.cle === cle), nb = nom => demandes.filter(n => n === nom).length;
  const mailles = cle => scene.children.filter(o => o.name.startsWith(`zone-essai-t-pres-${cle}-`)), dessinee = cle => mailles(cle).filter(o => o.visible && o.matrix.elements[0] === 1).length;
  const simple = cle => { const g = scene.getObjectByName('zone-essai-t-mur').geometry; return !((g.index.count - Math.min(g.drawRange.count, g.index.count)) / 3 & 2 ** ZONES[T].pres.findIndex(p => p.cle === cle)); };
  function pas(x, y, v = 0) {
    t += DT; ici = rangEn(x, y, ici); pasZones(t, x, y, 0, v, permis, force, [], Infinity, false, pied);
    camera.position.set(x + 9, 2.9, -y); camera.lookAt(x - 30, 2, -y); camera.updateMatrixWorld(); scene.updateMatrixWorld();
    imageZones(false); cadrerZones(); stepClosures([], DT); if (!E().vue) return;
    for (const o of scene.children) if (o.name.startsWith('zone-essai-t-pres-')) faits.add(o.geometry).add(o.material);
    // à chaque image : la devanture simple entière, ou la proche entière
    for (const p of ZONES[T].pres) { const n = dessinee(p.cle); if (n !== (simple(p.cle) ? 0 : p.metier ? 3 : 2)) throw new Error(`${p.cle} : ${n} maillages, simple ${simple(p.cle)}`); }
    const m = ZONES[T].pres.map(p => +P(p.cle).montree).join(''); if (m !== avant) { avant = m; echanges++; }
  }
  async function rester(x, y, s, v = 0) { for (let i = 0; i < s / DT; i++) { pas(x, y, v); await souffler(); } }
  let ou = [-60, -100];
  async function aller(x, y, v = 14) { for (let n = 0; Math.hypot(x - ou[0], y - ou[1]) > v * DT; n++) { const d = Math.hypot(x - ou[0], y - ou[1]); ou = [ou[0] + (x - ou[0]) / d * v * DT, ou[1] + (y - ou[1]) / d * v * DT]; pas(...ou, v); if (n % 4 === 0) await souffler(); } ou = [x, y]; }
  async function sortir() { force = true; ou = [-60, -100]; await rester(...ou, 0.2); force = false; ici = -1; }
  async function entrer() { await aller(5, 120); await aller(5, 620); await aller(0, 645); await aller(0, 690); await rester(0, 690, 2); expect(E().vue).toBe(true); }
  const vider = async () => { const n = PRES.RESERVE; PRES.RESERVE = 0; await rester(-60, -100, 0.1); PRES.RESERVE = n; };
  const cacher = on => { page.hidden = on; ecoutes.visibilitychange(); };
  beforeEach(async () => { oublierEchecs(); contenus = {}; retards = {}; permis = true; pied = false; page.hidden = false; presZones(true); await sortir(); await vider(); demandes.length = images.length = 0; faits.clear(); jetes.clear(); avant = '000'; echanges = 0; });

  it('réseau coupé : redemandée sur place après 30 s, puis 150 s ; le réseau revenu, elle se montre', async () => {
    contenus[SEULE] = 'coupé'; await entrer(); await aller(-5, 768); await rester(-5, 768, 3); expect(P('seule').etat).toBe('echec');
    // deux demandes par essai, comme une annexe
    expect(nb(SEULE)).toBe(2); await rester(-5, 768, REGLES.REESSAI - 4); expect(nb(SEULE)).toBe(2); await rester(-5, 768, 3); expect(nb(SEULE)).toBe(4);
    await rester(-5, 768, REGLES.REESSAI + 1); expect(nb(SEULE)).toBe(6); await rester(-5, 768, REGLES.REESSAI + REGLES.REPRISE - 3); expect(nb(SEULE)).toBe(6);
    contenus = {}; await rester(-5, 768, 6); expect(nb(SEULE)).toBe(7); expect(P('seule').montree).toBe(true);
  });
  it('fichier absent : une seule demande, ni le temps, ni l\'éloignement, ni le retour au premier plan n\'y changent rien', async () => {
    contenus[A] = 404; await entrer(); await aller(-5, 740); await rester(-5, 740, REGLES.REESSAI + 5); expect(nb(A)).toBe(1); expect(P('b').etat).toBe('prete');
    await aller(-5, 680); await rester(-5, 680, 1); expect(P('a').etat).toBe('repos'); await aller(-5, 740); await rester(-5, 740, 2); cacher(true); cacher(false); await rester(-5, 740, 2); expect(nb(A)).toBe(1);
  });
  it('métier coupé : deux demandes pour toutes ses devantures, la sans-métier passe ; revenu, les deux se montrent', async () => {
    contenus[METIER] = 503; await entrer(); await aller(-5, 750); await rester(-5, 750, 20); expect(nb(METIER)).toBe(2); expect(P('seule').etat).toBe('prete'); expect(P('a').etat).toBe('repos');
    contenus = {}; await rester(-5, 750, 15); expect(nb(METIER)).toBe(3); expect(P('a').montree && P('b').montree).toBe(true);
  });
  it('métier absent du serveur : une demande, plus aucune ensuite', async () => {
    contenus[METIER] = 404; await entrer(); await aller(-5, 750); await rester(-5, 750, REGLES.REESSAI + 5); expect(nb(METIER)).toBe(1); expect(nb(A) + nb(fichier('b'))).toBe(1);
  });
  it('métier trop lent : l\'échec est à lui, pas à l\'adresse arrivée', async () => {
    retards[METIER] = 1e9; await entrer(); await aller(-5, 750); await rester(-5, 750, PRES.ATTENTE + 3); expect(nb(METIER)).toBe(1); expect(P('b').metier.attente).toBeGreaterThan(20); expect(P('b').attente).toBe(0); expect(P('seule').etat).toBe('prete');
  });
  it('au retour au premier plan, redemandée tout de suite ; un transfert coupé pendant l\'absence ne compte pas', async () => {
    contenus[SEULE] = 'coupé'; await entrer(); await aller(-5, 768); await rester(-5, 768, 3); expect(nb(SEULE)).toBe(2);
    cacher(true); cacher(false); contenus = {}; await rester(-5, 768, 1.5); expect(nb(SEULE)).toBe(3); expect(P('seule').montree).toBe(true);
    await aller(-5, 690); expect(P('seule').etat).toBe('repos'); contenus[SEULE] = 'coupé'; retards[SEULE] = 2; await aller(-5, 768); await rester(-5, 768, 0.5); expect(P('seule').etat).toBe('charge');
    cacher(true); cacher(false); await rester(-5, 768, 3.8); expect(nb(SEULE)).toBe(6); expect(P('seule').attente).toBe(0);
  });
  it('un succès efface les échecs d\'avant, une absence passée n\'excuse pas l\'échec d\'après : de nouveau 30 s, ni 150 ni zéro', async () => {
    const deux = () => [P('seule'), P('b').metier], r = PRES.RESERVE, couper = () => { contenus[SEULE] = contenus[METIER] = 'coupé'; };
    couper(); await entrer(); await aller(-5, 758); await rester(-5, 758, REGLES.REESSAI + 8); expect([nb(SEULE), nb(METIER)]).toEqual([4, 4]);
    contenus = {}; await rester(-5, 758, REGLES.REESSAI); expect(P('seule').montree && P('b').montree).toBe(true);
    PRES.RESERVE = 0; await aller(-5, 690); await rester(-5, 690, 0.2); PRES.RESERVE = r; expect([P('seule').etat, P('b').metier.pret]).toEqual(['repos', false]);
    couper(); await aller(-5, 758); await rester(-5, 758, 4); for (const x of deux()) { expect(x.attente).toBeGreaterThan(20); expect(x.attente).toBeLessThanOrEqual(30); }
    demandes.length = 0; cacher(true); cacher(false); await rester(-5, 758, 5); expect([nb(SEULE), nb(METIER)]).toEqual([2, 2]); for (const x of deux()) expect(x.attente).toBeGreaterThan(20);
  });
  it('le téléphone peine : une seconde avant `PEINE` rien n\'est retiré, à `PEINE` tout l\'est en une image et rendent l\'atlas ; de retour une fois, 60 s plus tard', async () => {
    await entrer(); await aller(-5, 752); await rester(-5, 752, 4); expect(ZONES[T].pres.map(p => P(p.cle).montree)).toEqual([true, true, true]); echanges = 0;
    permis = false; await rester(-5, 752, PRES.PEINE - 1); expect(echanges).toBe(0); permis = true; await rester(-5, 752, PRES.PEINE - 1); permis = false; await rester(-5, 752, PRES.PEINE + 0.3);
    expect(echanges).toBe(1); expect(ZONES[T].pres.map(p => [P(p.cle).etat, P(p.cle).octets])).toEqual([['repos', 0], ['repos', 0], ['repos', 0]]); expect(P('a').metier).toMatchObject({ pret: false, octets: 0 });
    expect([...faits].every(o => jetes.get(o) === 1)).toBe(true); demandes.length = 0;
    permis = true; await rester(-5, 752, 58); expect(demandes).toEqual([]); await rester(-5, 752, 6); expect(echanges).toBeGreaterThan(1); expect(P('b').montree).toBe(true);
  });
  it('dans un passage ou une autre fête (fermeture forcée), rien ne charge mais le téléphone ne peine pas : elles sont là au retour', async () => {
    await entrer(); await aller(-5, 752); await rester(-5, 752, 4); expect(P('b').montree).toBe(true);
    force = true; permis = false; ou = [-60, -100]; await rester(...ou, PRES.PEINE + 2); expect(P('b').metier.pret).toBe(true);
    force = false; permis = true; ici = -1; await entrer(); await aller(-5, 752); await rester(-5, 752, 4); expect(P('b').montree).toBe(true); expect(nb(METIER)).toBe(1);
  });
  it('le temps passé en fermeture forcée n\'est pas du calme', async () => {
    await entrer(); await aller(-5, 752); await rester(-5, 752, 4); permis = false; await rester(-5, 752, PRES.PEINE + 1); expect(P('b').octets).toBe(0);
    force = true; ou = [-60, -100]; await rester(...ou, PRES.TREVE + 5); force = false; permis = true; ici = -1; demandes.length = 0; await entrer(); await aller(-5, 752); await rester(-5, 752, 2); expect([nb(A), nb(SEULE)]).toEqual([0, 0]);
  });
  it.each([['abîmée', () => 'abîmée'], ['entière mais refusée', () => adresseEssai(ZONES[T].pres[2], d => { d.nom = 'autre'; })]])('une copie gardée %s est effacée et redemandée au réseau, sans délai', async (_, copie) => {
    const copies = new Map([[SEULE, copie()]]), nom = u => u.split('/').pop();
    vi.stubGlobal('caches', { keys: async () => [], delete: async n => { for (const k of copies.keys()) if (n.endsWith(k)) copies.delete(k); }, open: async () => ({ match: async u => (copies.has(nom(u)) ? new Response(copies.get(nom(u))) : undefined), put: async (u, r) => { copies.set(nom(u), await r.text()); } }) });
    try {
      await entrer(); await aller(-5, 768); await rester(-5, 768, 3); expect(nb(SEULE)).toBe(1); expect(P('seule').montree).toBe(true); expect(copies.get(SEULE)).toBe(packs[SEULE]);
    } finally { vi.stubGlobal('caches', undefined); }
  });
  // T749 (relecture) : le métier est passé en version 2 sans que l'adresse change de nom ; ici c'est l'adresse qui est faite pour une autre version
  it.each([['neuve sur le réseau : montrée', false], ['toujours vieille sur le réseau : une demande, plus aucune', true]])('une adresse gardée pour une autre version de son métier est effacée et redemandée une fois ; %s', async (_, vieux) => {
    const vieille = adresseEssai(ZONES[T].pres[0], d => { d.metier.version = 2; }), copies = new Map([[A, vieille]]), nom = u => u.split('/').pop(); if (vieux) contenus[A] = vieille;
    vi.stubGlobal('caches', { keys: async () => [], delete: async n => { for (const k of copies.keys()) if (n.endsWith(k)) copies.delete(k); }, open: async () => ({ match: async u => (copies.has(nom(u)) ? new Response(copies.get(nom(u))) : undefined), put: async (u, r) => { copies.set(nom(u), await r.text()); } }) });
    try {
      await entrer(); await aller(-5, 740); await rester(-5, 740, REGLES.REESSAI + 5); expect(nb(A)).toBe(1); expect(P('a').montree).toBe(!vieux); expect(P('b').montree).toBe(true); expect(copies.get(A)).toBe(vieux ? undefined : packs[A]);
    } finally { vi.stubGlobal('caches', undefined); }
  });
  it('à pied, chargée à 10 m/s et montrée sans s\'arrêter ; dans un véhicule à cette allure, jamais demandée', async () => {
    await entrer(); await aller(-5, 780, 10); expect(demandes.filter(n => n.includes('-pres-') || n === METIER)).toEqual([]);
    await aller(-5, 690); pied = true; await aller(-5, 752, 10); expect(nb(A)).toBe(1); expect(P('a').montree).toBe(true);
  });
  it('dix allers et retours : tout ce qui est fait est rendu une fois, chaque image fermée une fois, l\'atlas revient à zéro', async () => {
    await entrer(); for (let i = 0; i < 10; i++) { await aller(-5, 752); await rester(-5, 752, 1.5); expect(P('b').montree).toBe(true); await aller(-5, 690); await rester(-5, 690, 0.1); expect(P('b').etat).toBe('repos'); }
    // l'atlas a servi dix fois sans repartir ; les devantures, elles, sont parties à chaque fois
    expect(nb(METIER)).toBe(1); expect(images.length).toBe(2); expect(P('a').metier).toMatchObject({ pret: true, gens: 0 });
    await sortir(); await vider(); expect(P('a').metier).toMatchObject({ pret: false, gens: 0, octets: 0 });
    expect(faits.size).toBeGreaterThan(100); expect([...faits].map(o => jetes.get(o)).filter(n => n !== 1)).toEqual([]); expect(images.map(b => b.fermetures)).toEqual([1, 1]);
  });
  it('partie pendant le chantier, ou refusée après décodage : chaque image est fermée une fois aussi', async () => {
    await entrer(); await aller(0, 716); for (let i = 0; i < 900 && P('a').etat !== 'chantier'; i++) { pas(0, 716); await souffler(); } pas(0, 716); expect(P('a').etat).toBe('chantier'); expect(images.length).toBe(2);
    await sortir(); expect(images.map(b => b.fermetures)).toEqual([1, 1]);
    // l'adresse pose une pièce que son métier n'a pas : cela se voit au montage, son métier, reçu et décodé, part avec elle
    images.length = 0; contenus[A] = adresseEssai(ZONES[T].pres[0], d => { d.pieces = [['brioche', ...d.pieces[0].slice(1)]]; }); await entrer(); await aller(0, 716); for (let i = 0; i < 300 && P('a').etat !== 'echec'; i++) { pas(0, 716); await souffler(); }
    expect(P('a').etat).toBe('echec'); expect(images.map(b => b.fermetures)).toEqual([1, 1]);
  });
});
