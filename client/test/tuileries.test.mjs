// T192 : le jardin des Tuileries, deuxième zone (docs/domaines/zones.md). Le vrai paquet est lu sur le disque et décodé par le
// code de la page ; la zone est ouverte par les fonctions que le jeu appelle. Chaque arrêt contre un solide a son témoin, le
// même paquet sans ce solide. En .mjs : besoin de node:fs.
import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { nomPaquet, PLACE, ZONES } from '@shared/zones';
import { fermerZone, GRILLE, ouvrirZone, staticGap, stepClosures } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { deBase64, decompresser, lirePaquet, MODELES_PLACE } from '../src/zones/paquet';
import { buildLointain, CARTES_MASSIFS, decalagePanorama, JARDIN_ZONE, MASSIFS_JARDIN } from '../src/lointain';
import { CARTE_N } from '../src/decor/arbres-loin';
import { SH } from '../src/soleil';

const DT = 1 / 60, CAT = ZONES.find(z => z.nom === 'tuileries'), FICHIER = path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT));
const texte = fs.readFileSync(FICHIER, 'utf8'), paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const pas = s => { for (let i = 0; i < s / DT; i++) stepClosures([], DT); };
const ouvrir = (sim = paquet.sim) => { ouvrirZone(sim, -1); pas(1.5); };
const fermer = () => { fermerZone(CAT.nom, -1); GRILLE.min = 0; pas(2); };
afterEach(fermer);
/** Marche tout droit `s` secondes ; renvoie le marcheur, le plus grand pas et la plus petite distance au point `vers`. */
function marche(x, y, dx, dy, s, vers = [x, y]) {
  const w = makeWalker(x, y, Math.atan2(dy, dx)); let saut = 0, pres = Infinity;
  for (let i = 0; i < s * 60; i++) { const x0 = w.x, y0 = w.y; stepWalker(w, dx, dy, DEFAULT_WALKER, [], DT); saut = Math.max(saut, Math.hypot(w.x - x0, w.y - y0)); pres = Math.min(pres, Math.hypot(w.x - vers[0], w.y - vers[1])); }
  return { w, saut, pres };
}
const dansAire = (x, y) => paquet.sim.aire.some(b => Math.abs(x - b.x) <= b.hw && Math.abs(y - b.y) <= b.hh);
const dansSolide = (x, y) => paquet.sim.solides.some(s => staticGap(s, x, y) === 0);
/** Le paquet sans les solides à moins de `r` m de (x, y) : le témoin d'un arrêt. */
const sans = (x, y, r) => ({ ...paquet.sim, solides: paquet.sim.solides.filter(s => Math.hypot(s.x - x, s.y - y) > r + Math.hypot(s.hw, s.hh)) });
const modeles = new Map(paquet.mailles.filter(m => m.modele).map(m => [m.nom, m])), poses = nom => paquet.inst.filter(i => i.modele === nom).flatMap(i => { const r = []; for (let k = 0; k < i.poses.length; k += 5) r.push([...i.poses.slice(k, k + 5)]); return r; });

describe('paquet du jardin des Tuileries', () => {
  it('tient dans le budget de poids et dit la même aire que le catalogue ; crédit OpenStreetMap', () => {
    expect(texte.length).toBeLessThanOrEqual(CAT.octetsMax); expect(paquet.source).toContain('OpenStreetMap');
    expect(paquet.sim.aire.map(b => [b.x, b.y, b.hw, b.hh])).toEqual(CAT.aire);
    // l'aire commence au portail de la place et s'arrête avant le lointain qui reprend le jardin
    const debut = Math.min(...CAT.aire.map(b => b[0] - b[2])); expect(debut).toBeLessThan(CAT.x); expect(debut).toBeGreaterThan(CAT.x - 4); expect(Math.max(...CAT.aire.map(b => b[0] + b[2]))).toBe(JARDIN_ZONE - 10);
  });
  it('appels de dessin (au plus 40) et triangles (au plus 60 000), copies instanciées comprises ; index dans les bornes', () => {
    let tri = 0;
    for (const m of paquet.mailles) {
      const n = m.att.position.a.length / 3;
      for (const k in m.att) expect(m.att[k].a.length, `${m.nom}.${k}`).toBe(n * m.att[k].t);
      let max = 0; for (const i of m.idx) if (i > max) max = i;
      expect(max).toBeLessThan(n); expect(m.idx.length).toBe(m.tri * 3); if (!m.modele) tri += m.tri;
    }
    for (const i of paquet.inst) if (modeles.has(i.modele)) tri += modeles.get(i.modele).tri * i.poses.length / 5;
    expect(tri).toBeGreaterThan(20000); expect(tri).toBeLessThanOrEqual(60000);
    // un appel par maillage simple et par lot d'instances ; les arbres de la place partagent cinq maillages (bois et houppiers
    // des deux niveaux proches, tronc léger), chaque lot ajoutant ses images lointaines
    const appels = paquet.mailles.filter(m => !m.modele).length + paquet.inst.length + 5;
    expect(appels).toBeGreaterThan(20); expect(appels).toBeLessThanOrEqual(40);
    // un modèle n'est pas dessiné seul : chacun a ses copies, et chaque lot nomme un modèle connu
    for (const nom of modeles.keys()) expect(paquet.inst.filter(i => i.modele === nom).length, nom).toBe(1);
    for (const i of paquet.inst) { expect(MODELES_PLACE.includes(i.modele) || modeles.has(i.modele), i.nom).toBe(true); expect(i.poses.length % 5).toBe(0); expect(i.poses.length).toBeGreaterThan(0); expect(i.poses.every(Number.isFinite)).toBe(true); }
  });
  it('matériaux : ceux de la place ou dérivés d\'eux, avec exactement les attributs de la géométrie de la place (sinon un programme de plus)', () => {
    const ATT = { sol: 'normal:3 position:3 uv:2', 'eau-bassin': 'normal:3 position:3 uv:2', vcFlat: 'color:3 normal:3 position:3', vcFlatP: 'color:3 normal:3 position:3' };
    const base = new Map(Object.keys(ATT).map(k => [k, k])), tex = new Set(paquet.tex.map(t => t.nom));
    for (const d of paquet.mats) { expect(ATT[d.base], d.base).toBeDefined(); base.set(d.nom, d.base); for (const k in d.tex) expect(tex.has(d.tex[k]), d.tex[k]).toBe(true); }
    for (const m of paquet.mailles) { expect(base.has(m.mat), m.mat).toBe(true); expect(Object.keys(m.att).sort().map(k => `${k}:${m.att[k].t}`).join(' '), m.nom).toBe(ATT[base.get(m.mat)]); }
    // seul le sol reçoit l'ombre dynamique ; l'eau est celle des bassins de la place
    for (const m of paquet.mailles) expect(m.ombre, m.nom).toBe(base.get(m.mat) === 'sol');
    expect(paquet.mailles.filter(m => m.mat === 'eau-bassin' && !m.modele).length).toBe(1);
    expect(fs.readFileSync(path.resolve(import.meta.dirname, '../src/decor/monuments.ts'), 'utf8')).toContain('\'eau-bassin\'');
  });
  it('textures : multiples de 256, au plus 24 Mo en mémoire graphique', () => {
    expect(paquet.tex.length).toBe(3);
    for (const t of paquet.tex) { expect(t.l % 256).toBe(0); expect(t.h % 256).toBe(0); if (t.c) expect(t.data.length).toBe(t.l * t.h * t.c); else expect(t.type).toBe('image/webp'); }
    expect(paquet.gpu).toBeCloseTo(paquet.tex.reduce((n, t) => n + t.l * t.h * (t.c || 4) * 4 / 3, 0), 0);
    expect(paquet.gpu).toBeLessThanOrEqual(24 * 1024 * 1024);
  });
  it('rien ne se traverse : chaque arbre dessiné avec son tronc, chaque statue, banc, lampe et caisse a son solide ; mobilier listé dans l\'aire', () => {
    const troncs = [...poses('arbre'), ...poses('tronc')], durs = ['fig-debout', 'fig-couchee', 'vase', 'banc-pierre', 'lampe', 'banc', 'caisse'].flatMap(poses);
    expect(troncs.length).toBeGreaterThan(1000); expect(durs.length).toBeGreaterThan(200);
    for (const [x, , z] of [...troncs, ...durs]) expect(dansSolide(x, -z), `${x} ${-z}`).toBe(true);
    // témoin : un point de l'allée centrale n'est dans aucun solide
    expect(dansSolide(300, 0)).toBe(false);
    // les arbres entiers sont dans l'aire ou à moins de 12 m d'elle (leur houppier se voit de près) ; l'image seule suffit au-delà
    for (const [x, , z] of poses('arbre')) expect(paquet.sim.aire.some(b => Math.abs(x - b.x) <= b.hw + 12 && Math.abs(-z - b.y) <= b.hh + 12), `${x} ${-z}`).toBe(true);
    expect(paquet.vie.gens).toEqual([]); expect(paquet.vie.garees).toEqual([]); expect(paquet.vie.mobilier.length).toBeGreaterThan(100);
    for (const [genre, x, y] of paquet.vie.mobilier) { expect(['reverbere', 'banc']).toContain(genre); expect(dansAire(x, y), `${genre} ${x} ${y}`).toBe(true); expect(dansSolide(x, y), `${genre} ${x} ${y}`).toBe(true); }
  });
});

describe('jardin des Tuileries : ce qui se marche', () => {
  it('de la place au grand bassin par le portail, sans un pas de plus de 0,25 m ; refermé, la grille arrête', () => {
    expect(marche(98, 0, 1, 0, 8).w.x).toBeLessThan(106.3);
    ouvrir(); const a = marche(98, 0, 1, 0, 60); expect(a.saut).toBeLessThan(0.25);
    // arrêt contre la margelle de l'octogone (centre x = 245,2, rayon 34,1 m)
    expect(a.w.x).toBeGreaterThan(208); expect(a.w.x).toBeLessThan(245.2 - 34.1 + 1);
    // témoin : sans les solides du bassin, on le traverse
    fermer(); ouvrir(sans(245.2, 0, 40)); expect(marche(200, 0, 1, 0, 40).w.x).toBeGreaterThan(290);
  });
  it('la grande allée jusqu\'au bout : arrêt à la clôture de l\'est, dans l\'aire ; témoin sans la clôture, l\'aire arrête un peu plus loin', () => {
    ouvrir(); const a = marche(285, 0, 1, 0, 110); expect(a.saut).toBeLessThan(0.25);
    const bout = JARDIN_ZONE - 10; expect(a.w.x).toBeGreaterThan(bout - 6); expect(a.w.x).toBeLessThan(bout - WALKER_R + 0.02); expect(dansAire(a.w.x, a.w.y)).toBe(true);
    fermer(); ouvrir(sans(bout, 0, 12)); const b = marche(570, 0, 1, 0, 12); expect(b.w.x).toBeGreaterThan(a.w.x + 0.5); expect(b.w.x).toBeLessThanOrEqual(bout);
  });
  it('un tronc arrête : on le contourne sans le traverser (témoin sans solide : on passe par son centre)', () => {
    const [x, , z] = poses('arbre').find(([x, , z]) => x > 300 && x < 500 && Math.abs(z) > 20 && Math.abs(z) < 100), y = -z;
    ouvrir(); expect(marche(x - 3, y, 1, 0, 3, [x, y]).pres).toBeGreaterThan(WALKER_R);
    fermer(); ouvrir(sans(x, y, 0.5)); expect(marche(x - 3, y, 1, 0, 3, [x, y]).pres).toBeLessThan(0.15);
  });
  it('terrasses, rampes des fers à cheval, pavillons et bassins : hors de l\'aire ou dans un solide (on n\'y monte pas, le sol du jeu est plat)', () => {
    const pleins = [[178, 128], [184, -123], [120, 80], [120, -80], [245.2, 0], [300, -140], [300, 159]];
    for (const [x, y] of pleins) expect(!dansAire(x, y) || dansSolide(x, y), `${x} ${y}`).toBe(true);
    // témoins : l'allée, le couloir d'entrée et un bosquet se marchent
    for (const [x, y] of [[300, 0], [124, 0], [205, 6], [500, 3]]) expect(dansAire(x, y) && !dansSolide(x, y), `${x} ${y}`).toBe(true);
    // de l'allée vers le nord puis le sud, on reste dans l'aire et hors des terrasses (y de leurs murs : 113 au nord, −130,6 au sud)
    ouvrir(); const n = marche(360, 0, 0, 1, 60), s = marche(360, 0, 0, -1, 60);
    expect(n.w.y).toBeGreaterThan(100); expect(n.w.y).toBeLessThan(158); expect(s.w.y).toBeLessThan(-100); expect(s.w.y).toBeGreaterThan(-130.6);
    expect(n.saut).toBeLessThan(0.25); expect(s.saut).toBeLessThan(0.25);
  });
});

describe('jardin vu de la place : ce que la zone remplace, et l\'horizon', () => {
  const ctx2d = () => new Proxy({}, { get: (_t, k) => k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}, set: () => true });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };
  const avant = globalThis.location; globalThis.location = { search: '' };
  const scene = new THREE.Scene(); buildLointain(scene, SH, 0xc4d4e4, -260, -400); globalThis.location = avant;
  const boite = nom => { const g = scene.getObjectByName(nom).geometry; g.computeBoundingBox(); return g.boundingBox; };
  it('le lointain du jardin est partagé à x = 600 : ce que la zone redessine est dans son maillage, le reste dans la ville', () => {
    const j = boite('tuileries-loin');
    expect(j.min.x).toBeGreaterThan(PLACE.halfW); expect(j.max.x).toBeLessThanOrEqual(JARDIN_ZONE); expect(j.max.x).toBeGreaterThan(JARDIN_ZONE - 30);
    // le paquet dessine jusqu'à cette limite : rien ne manque entre la zone et la ville lointaine
    expect(Math.max(...paquet.mailles.find(m => m.nom === 'tuileries-sol').att.position.a.filter((_v, i) => i % 3 === 0))).toBeCloseTo(JARDIN_ZONE, 1);
    const nJ = MASSIFS_JARDIN.length / CARTE_N; expect(nJ).toBeGreaterThan(20);
    for (let k = 0; k < MASSIFS_JARDIN.length; k += CARTE_N) { expect(MASSIFS_JARDIN[k]).toBeGreaterThan(PLACE.halfW); expect(MASSIFS_JARDIN[k]).toBeLessThan(JARDIN_ZONE + 8); }
    // aucune image de la ville ne reste dans le rectangle que la zone redessine
    for (let k = 0; k < CARTES_MASSIFS.length; k += CARTE_N) expect(CARTES_MASSIFS[k] > PLACE.halfW && CARTES_MASSIFS[k] < JARDIN_ZONE - 8 && Math.abs(CARTES_MASSIFS[k + 1]) < 160, `${CARTES_MASSIFS[k]} ${CARTES_MASSIFS[k + 1]}`).toBe(false);
  });
  it('l\'horizon peint suit la caméra hors de la place : immobile sur la place, continu au bord, décalé de ce dont on en sort', () => {
    for (const [x, z] of [[0, 0], [PLACE.halfW, PLACE.halfH], [-PLACE.halfW, -PLACE.halfH], [50, -120]]) expect(decalagePanorama(x, z, PLACE.halfW, PLACE.halfH).map(Math.abs)).toEqual([0, 0]);
    expect(decalagePanorama(PLACE.halfW + 0.01, 0, PLACE.halfW, PLACE.halfH)[0]).toBeCloseTo(0.01, 6);
    expect(decalagePanorama(590, -20, PLACE.halfW, PLACE.halfH).map(v => v + 0)).toEqual([590 - PLACE.halfW, 0]);
    expect(decalagePanorama(-3, -470, PLACE.halfW, PLACE.halfH).map(v => v + 0)).toEqual([0, -(470 - PLACE.halfH)]);
    // le maillage du panorama est déplacé au rendu, et revient à sa place quand la caméra y revient
    const pano = scene.children.find(o => o.onBeforeRender && o.geometry && o.geometry.drawRange.count < Infinity && o.name !== 'lointain-ville' && o.name !== 'tuileries-loin' && o.material.depthWrite === false);
    const cam = new THREE.PerspectiveCamera(); cam.position.set(590, 7, 0); pano.onBeforeRender(null, null, cam);
    expect(pano.matrixWorld.elements[12]).toBeCloseTo(590 - PLACE.halfW, 5); expect(pano.matrixWorld.elements[14]).toBe(0);
    cam.position.set(20, 7, 30); pano.onBeforeRender(null, null, cam); expect(pano.matrixWorld.elements[12]).toBe(0);
  });
});
