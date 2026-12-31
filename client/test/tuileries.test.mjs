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
import { peupler } from '@shared/comportements/vie-zones';
import { deBase64, decompresser, lirePaquet, MODELES_PLACE } from '../src/zones/paquet';
import { derriere, MARGE_MODELE, monterCopies, niveauModele } from '../src/zones/inst';
import { MARGE_VOILE, partPortee, voilee } from '../src/zones/recul';
import { buildLointain, CARTES_MASSIFS, decalagePanorama, JARDIN_ZONE, MASSIFS_JARDIN, MASSIFS_TERRASSES } from '../src/lointain';
import { CARTE_N } from '../src/decor/arbres-loin';
import { SH } from '../src/soleil';
import { foot } from '../src/tuning';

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
/** T287 : les façades des deux pavillons sont dans le maillage du feuillage, sur la bande `pavillon` de l'atlas (v de 0,6676 à 0,917 ; les
 *  feuilles s'arrêtent à 0,6663) : les tests qui mesurent des feuilles écartent ces sommets. */
const pavillon = (m, i) => m.att.uv.a[i * 2 + 1] > 0.667;
const dansAire = (x, y) => paquet.sim.aire.some(b => Math.abs(x - b.x) <= b.hw && Math.abs(y - b.y) <= b.hh);
const dansSolide = (x, y) => paquet.sim.solides.some(s => staticGap(s, x, y) === 0);
/** Le paquet sans les solides à moins de `r` m de (x, y) : le témoin d'un arrêt. */
const sans = (x, y, r) => ({ ...paquet.sim, solides: paquet.sim.solides.filter(s => Math.hypot(s.x - x, s.y - y) > r + Math.hypot(s.hw, s.hh)) });
const modeles = new Map(paquet.mailles.filter(m => m.modele).map(m => [m.nom, m])), poses = nom => paquet.inst.filter(i => i.modele === nom).flatMap(i => { const r = []; for (let k = 0; k < i.poses.length; k += 5) r.push([...i.poses.slice(k, k + 5)]); return r; });

/** Les deux moitiés d'un maillage coupé à l'est du bassin (T271), en un seul pour les vérifications. */
const fondre = nom => { const l = paquet.mailles.filter(m => m.nom === nom || m.nom === nom + '-est'), att = {}; if (l.length < 2) return l[0]; const idx = []; let k = 0;
  for (const n in l[0].att) att[n] = { t: l[0].att[n].t, a: l.flatMap(m => [...m.att[n].a]) };
  for (const m of l) { for (const i of m.idx) idx.push(i + k); k += m.att.position.a.length / 3; } return { ...l[0], att, idx, tri: idx.length / 3 }; };
/** Triangles des copies d'un modèle à niveaux (T271), mon joueur en (x, y) arrivant de loin ; sans niveaux, toutes au même. */
/** T283 : un dernier niveau sans modèle est la portée des copies ; `etages` : les niveaux qui ont un modèle. */
const portee = i => { const d = i.niveaux[i.niveaux.length - 1]; return d && d[0] === '' ? d[1] : Infinity; }, etages = i => i.niveaux.filter(v => v[0] !== '');
const trianglesInst = (i, x, y) => { if (!modeles.has(i.modele)) return 0; const T = [i.modele, ...etages(i).map(v => v[0])].map(n => modeles.get(n).tri), S = etages(i).map(v => v[1]), R = portee(i); let t = 0;
  for (let k = 0; k < i.poses.length; k += 5) { const d = Math.hypot(i.poses[k] - x, -i.poses[k + 2] - y); if (d < R) t += T[niveauModele(d, S.length, S)]; } return t; };
const DANS = [[205, 0], [325, 0], [350, 50], [455, -40], [515, 30], [300, 100], [560, 0], [548, 38], [287, 90]];

describe('paquet du jardin des Tuileries', () => {
  it('l\'aire commence au portail et s\'arrête avant le lointain', () => {
    // l'aire commence au portail de la place et s'arrête avant le lointain qui reprend le jardin
    const debut = Math.min(...CAT.aire.map(b => b[0] - b[2])); expect(debut).toBeLessThan(CAT.x); expect(debut).toBeGreaterThan(CAT.x - 4); expect(Math.max(...CAT.aire.map(b => b[0] + b[2]))).toBe(JARDIN_ZONE - 10);
  });
  it('appels de dessin (au plus 40) et triangles (au plus 60 000, T499 : l’image du Carrousel en est), copies instanciées comprises ; index dans les bornes', () => {
    let tri = 0;
    for (const m of paquet.mailles) {
      const n = m.att.position.a.length / 3;
      for (const k in m.att) expect(m.att[k].a.length, `${m.nom}.${k}`).toBe(n * m.att[k].t);
      let max = 0; for (const i of m.idx) if (i > max) max = i;
      expect(max).toBeLessThan(n); expect(m.idx.length).toBe(m.tri * 3); if (!m.modele) tri += m.tri;
    }
    tri += Math.max(...DANS.map(([x, y]) => paquet.inst.reduce((t, i) => t + trianglesInst(i, x, y), 0)));
    expect(tri).toBeGreaterThan(20000); expect(tri).toBeLessThanOrEqual(60000);
    // un appel par maillage simple et par lot d'instances ; les arbres de la place partagent cinq maillages (bois et houppiers
    // des deux niveaux proches, tronc léger), chaque lot ajoutant ses images lointaines
    const appels = paquet.mailles.filter(m => !m.modele).length + paquet.inst.reduce((n, i) => n + 1 + etages(i).length, 0) + 5;
    expect(appels).toBeGreaterThan(20); expect(appels).toBeLessThanOrEqual(40);
    // un modèle n'est pas dessiné seul : chacun a ses copies, et chaque lot nomme un modèle connu
    for (const nom of modeles.keys()) expect(paquet.inst.filter(i => i.modele === nom || i.niveaux.some(v => v[0] === nom)).length, nom).toBe(1);
    for (const i of paquet.inst) { expect(MODELES_PLACE.includes(i.modele) || modeles.has(i.modele), i.nom).toBe(true); expect(i.poses.length % 5).toBe(0); expect(i.poses.length).toBeGreaterThan(0); expect(i.poses.every(Number.isFinite)).toBe(true); }
  });
  it('matériaux : ceux de la place ou dérivés d\'eux, avec exactement les attributs de la géométrie de la place (sinon un programme de plus)', () => {
    const ATT = { sol: 'normal:3 position:3 uv:2', 'eau-bassin': 'normal:3 position:3 uv:2', vcFlat: 'color:3 normal:3 position:3', vcFlatP: 'color:3 normal:3 position:3', 'bois-arbre': 'color:3 normal:3 position:3', 'vcFlat-efface': 'color:3 normal:3 position:3', 'nappe-eau': 'position:3 uv:2', ajoure: 'color:3 normal:3 position:3 uv:2', 'grille-fer': 'normal:3 position:3 uv:2' };
    const base = new Map(Object.keys(ATT).map(k => [k, k])), tex = new Set(paquet.tex.map(t => t.nom));
    for (const d of paquet.mats) { expect(ATT[d.base], d.base).toBeDefined(); base.set(d.nom, d.base); for (const k in d.tex) expect(tex.has(d.tex[k]), d.tex[k]).toBe(true); }
    for (const m of paquet.mailles) { expect(base.has(m.mat), m.mat).toBe(true); expect(Object.keys(m.att).sort().map(k => `${k}:${m.att[k].t}`).join(' '), m.nom).toBe(ATT[base.get(m.mat)]); }
    // seul le sol reçoit l'ombre dynamique ; l'eau est celle des bassins de la place
    for (const m of paquet.mailles) expect(m.ombre, m.nom).toBe(base.get(m.mat) === 'sol');
    expect(paquet.mailles.filter(m => base.get(m.mat) === 'eau-bassin' && !m.modele).length).toBe(1);
    expect(fs.readFileSync(path.resolve(import.meta.dirname, '../src/decor/monuments.ts'), 'utf8')).toContain('\'eau-bassin\'');
  });
  it('textures : multiples de 256, au plus 24 Mo en mémoire graphique', () => {
    expect(paquet.tex.map(t => t.nom)).toEqual(['sol', 'sol-c', 'sol-m', 'atlas', 'fer', 'grain', 'ecorce-bronze']);
    for (const t of paquet.tex) { expect(t.l % 256).toBe(0); expect(t.h % (t.nom === 'fer' ? 64 : 256)).toBe(0); if (t.c) expect(t.data.length).toBe(t.l * t.h * t.c); else expect(t.type).toBe('image/webp'); }
    expect(paquet.gpu).toBeCloseTo(paquet.tex.reduce((n, t) => n + t.l * t.h * (t.c || 4) * 4 / 3, 0), 0);
  });
  it('rien ne se traverse : chaque arbre dessiné avec son tronc, chaque statue, banc, lampe et caisse a son solide ; mobilier listé dans l\'aire', () => {
    const troncs = [...poses('arbre'), ...poses('tronc').filter(p => p[1] < 1 && dansAire(p[0], -p[2]) && p[0] < JARDIN_ZONE - 11)], durs = [...poses('lampe'), ...paquet.vie.mobilier.filter(m => m[0] === 'statue').map(m => [m[1], 0, -m[2]])];
    expect(troncs.length).toBeGreaterThan(1000); expect(durs.length).toBeGreaterThan(100); expect(paquet.sim.solides.filter(q => q.tag === 'zone-banc').length).toBeGreaterThan(100);
    for (const [x, , z] of [...troncs, ...durs]) expect(dansSolide(x, -z), `${x} ${-z}`).toBe(true);
    // témoin : un point de l'allée centrale n'est dans aucun solide
    expect(dansSolide(300, 0)).toBe(false);
    // T320 (B638) : chaque piédestal du paquet (ligne « statue » : x, y, cap, figure) a son solide. Les figures debout sont des modèles
    // lisses (sommets partagés), dessinés de près seulement, posés sur leur piédestal ; deux voisines ne sont jamais la même.
    const statues = paquet.vie.mobilier.filter(m => m[0] === 'statue'), lots = paquet.inst.filter(i => i.modele.startsWith('st-'));
    expect(statues.length).toBe(paquet.sim.solides.filter(q => q.tag === 'zone-statue').length); expect(statues.length).toBeGreaterThan(35);
    expect(lots.length).toBe(6); expect(lots.reduce((n, i) => n + i.poses.length / 5, 0)).toBe(statues.filter(m => !['couchee', 'vase', 'urne'].includes(m[4])).length);
    const boite = nom => { const P = modeles.get(nom).att.position.a, C = modeles.get(nom).att.color.a, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; let lum = 0;
      for (let i = 0; i < P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], P[i]); mx[i % 3] = Math.max(mx[i % 3], P[i]); lum += C[i]; } return { mn, mx, lum: lum / P.length, sommets: P.length / 3 }; };
    for (const i of lots) { const m = modeles.get(i.modele), b = boite(i.modele);
      expect(m.mat).toBe('z-statue'); expect(i.niveaux).toEqual([['', 34]]);
      // lisse : bien moins de sommets que de triangles (à pans, il en faudrait deux par triangle) ; assez de triangles pour un corps, pas trop
      expect(b.sommets, i.modele).toBeLessThan(m.tri * 0.6); expect(m.tri).toBeGreaterThan(700); expect(m.tri).toBeLessThan(1200);
      // sous 3 m dans son repère : au-dessus, le bois de la place étire ses sommets vers la couronne des arbres
      expect(b.mx[1], i.modele).toBeLessThan(2.9); expect(b.mn[1]).toBeGreaterThan(-0.06);
      for (let k = 0; k < i.poses.length; k += 5) { const st = statues.find(m => Math.hypot(m[1] - i.poses[k], m[2] + i.poses[k + 2]) < 0.02); expect(st, `${i.modele} ${i.poses[k]}`).toBeTruthy(); expect('st-' + st[4]).toBe(i.modele);
        expect(i.poses[k + 1]).toBeGreaterThan(1.1); expect(i.poses[k + 4]).toBeGreaterThan(0.94); expect(i.poses[k + 4]).toBeLessThan(1.07); } }
    // silhouettes : l'assise est basse, le bras à la coupe monte, la coureuse s'étend ; le plomb et le bronze sont sombres et retournés
    const D = boite('st-drapee'), haut = b => b.mx[1], long = b => b.mx[0] - b.mn[0];
    expect(haut(boite('st-assise'))).toBeLessThan(haut(D) - 0.3); expect(haut(boite('st-coupe'))).toBeGreaterThan(haut(D) + 0.15); expect(long(boite('st-coureuse'))).toBeGreaterThan(long(D) + 0.5);
    expect(boite('st-drapee-plomb').lum).toBeLessThan(D.lum * 0.6); expect(boite('st-coureuse-bronze').lum).toBeLessThan(boite('st-coureuse').lum * 0.4);
    expect(boite('st-drapee-plomb').mn[2]).toBeCloseTo(-D.mx[2], 2); expect(Math.abs(D.mx[2] + D.mn[2])).toBeGreaterThan(0.05);
    for (const a of statues) for (const b of statues) if (a !== b && a[4] !== 'couchee' && Math.hypot(a[1] - b[1], a[2] - b[2]) < 40) expect(a[4], `${a[1]} ${a[2]} / ${b[1]} ${b[2]}`).not.toBe(b[4]);
    // les arbres entiers sont dans l'aire ou à moins de 12 m d'elle (leur houppier se voit de près) ; l'image seule suffit au-delà
    for (const [x, , z] of poses('arbre')) expect(paquet.sim.aire.some(b => Math.abs(x - b.x) <= b.hw + 12 && Math.abs(-z - b.y) <= b.hh + 12), `${x} ${-z}`).toBe(true);
    expect(paquet.vie.gens).toEqual([]); expect(paquet.vie.garees).toEqual([]); expect(paquet.vie.mobilier.length).toBeGreaterThan(100);
    for (const [genre, x, y] of paquet.vie.mobilier) { expect(['reverbere', 'banc', 'fauteuil', 'statue']).toContain(genre); expect(dansAire(x, y), `${genre} ${x} ${y}`).toBe(true); expect(dansSolide(x, y), `${genre} ${x} ${y}`).toBe(true); }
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
  it('la grande allée jusqu\'à la porte du Carrousel : rien n\'arrête avant le bord de l\'aire ; de chaque côté la bordure arrête, témoin sans elle', () => {
    ouvrir(); const a = marche(285, 0, 1, 0, 110), bout = JARDIN_ZONE - 10; expect(a.saut).toBeLessThan(0.25);
    // T499 : la gorge (|y| < 13,5) n'a plus de bordure ; l'aire du jardin seul s'arrête à x = 590
    expect(a.w.x).toBeGreaterThan(bout - 0.6); expect(a.w.x).toBeLessThanOrEqual(bout); expect(dansAire(a.w.x, a.w.y)).toBe(true);
    const c = marche(570, 18, 1, 0, 12); expect(c.w.x).toBeLessThan(bout - WALKER_R + 0.02); expect(c.w.x).toBeLessThan(a.w.x - 0.5);
    fermer(); ouvrir(sans(bout, 18, 40)); expect(marche(570, 18, 1, 0, 12).w.x).toBeGreaterThan(c.w.x + 0.5);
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
  it('T320 : les pelouses lointaines du bout est ont des bandes de tonte, une lisière et des plates-bandes ; rien de cela à l\'ouest de la limite', () => {
    // mesuré sur le maillage de la fin du jardin (T495) : sommets dans le rectangle d'une pelouse (x de 600 à 656, y de 12 à 61), par hauteur
    const g = scene.getObjectByName('louvre-loin').geometry, P = g.attributes.position.array, C = g.attributes.color.array, herbe = new Set(), fleurs = new Set(), ys = new Set(); let ouest = 0;
    for (let i = 0; i < P.length; i += 3) { const x = P[i], h = P[i + 1], y = -P[i + 2], c = [C[i], C[i + 1], C[i + 2]].map(v => v.toFixed(3)).join();
      if (x >= JARDIN_ZONE && x <= 656 && y >= 12 && y <= 61) { if (Math.abs(h - 0.09) < 1e-3 && Math.abs(x - JARDIN_ZONE) < 1e-3) { herbe.add(c); ys.add(y.toFixed(2)); } if (Math.abs(h - 0.3) < 1e-3) fleurs.add(c); }
      if (x < JARDIN_ZONE - 1 && Math.abs(h - 0.3) < 1e-3 && Math.abs(y) < 120) ouest++; }
    // deux tons d'herbe qui alternent sur plus de dix bandes (un seul ton et deux bords avant T320), cinq teintes de fleurs au moins (l'éclairage cuit par pan en fait vingt)
    expect(herbe.size).toBe(2); expect(ys.size).toBeGreaterThan(10); expect(fleurs.size).toBeGreaterThanOrEqual(5); expect(ouest).toBe(0);
  });
  it('le lointain du jardin est partagé à x = 600 : ce que la zone redessine est dans son maillage, le reste dans la ville', () => {
    const j = boite('tuileries-loin');
    expect(j.min.x).toBeGreaterThan(PLACE.halfW); expect(j.max.x).toBeLessThanOrEqual(JARDIN_ZONE); expect(j.max.x).toBeGreaterThan(JARDIN_ZONE - 30);
    // le paquet dessine jusqu'à cette limite : rien ne manque entre la zone et la ville lointaine
    expect(Math.max(...paquet.mailles.find(m => m.nom === 'tuileries-sol').att.position.a.filter((_v, i) => i % 3 === 0))).toBeCloseTo(JARDIN_ZONE - 10, 1);
    // T499 : au-delà de la porte, un maillage à part, que le Carrousel remplace en s'ouvrant
    const X = paquet.mailles.find(m => m.nom === 'loin-carrousel-sol').att.position.a.filter((_v, i) => i % 3 === 0); expect(Math.min(...X)).toBeCloseTo(JARDIN_ZONE - 10, 1); expect(Math.max(...X)).toBeCloseTo(JARDIN_ZONE, 1);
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
    const pano = scene.children.find(o => o.onBeforeRender && o.geometry && o.geometry.drawRange.count < Infinity && o.name !== 'lointain-ville' && o.name !== 'tuileries-loin' && o.name !== 'louvre-loin' && o.material.depthWrite === false);
    const cam = new THREE.PerspectiveCamera(); cam.position.set(590, 7, 0); pano.onBeforeRender(null, null, cam);
    expect(pano.matrixWorld.elements[12]).toBeCloseTo(590 - PLACE.halfW, 5); expect(pano.matrixWorld.elements[14]).toBe(0);
    cam.position.set(20, 7, 30); pano.onBeforeRender(null, null, cam); expect(pano.matrixWorld.elements[12]).toBe(0);
  });
});

// T261 : passe de détail. Chaque essai tombe sur le paquet de T192 (prisme à facettes sur `vcFlat`, masque d'enrobé partout, eau à
// fleur de margelle sur le matériau de la place).
describe('jardin des Tuileries, détail (T261)', () => {
  const maille = nom => fondre(nom), tex = nom => paquet.tex.find(t => t.nom === nom);
  /** Masque du sol (demi-résolution, feuille tournée d'un quart : u le long de y, v le long de x) au point (x, y) du jeu. */
  const masque = (x, y) => { const t = tex('sol-m'), u = Math.floor((y + 165) / 330 * t.l), v = Math.floor((x - 100) / 533 * t.h), k = (v * t.l + u) * 4; return [...t.data.slice(k, k + 4)]; };
  it('troncs du cœur des bosquets : sur le bois de la place (effacé devant la caméra, T256), ronds, fourchus, moins chers au loin', () => {
    const t = modeles.get('tronc'), P = t.att.position.a, N = t.att.normal.a;
    expect(t.mat).toBe('bois-arbre'); expect(paquet.mailles.filter(m => m.mat === 'bois-arbre' && !m.modele)).toEqual([]);
    expect(fs.readFileSync(path.resolve(import.meta.dirname, '../src/decor/arbres.ts'), 'utf8')).toContain("boisMat.name = 'bois-arbre'");
    expect(t.tri).toBeLessThanOrEqual(256); expect(modeles.get('tronc-moyen').tri).toBeLessThanOrEqual(42); expect(modeles.get('tronc-loin').tri).toBe(6); expect(poses('tronc').length).toBeGreaterThan(1680);
    // normales lisses : aucun triangle n'a ses trois normales égales (le prisme de T192 les avait toutes égales)
    let plats = 0;
    for (let k = 0; k < t.idx.length; k += 3) { const [a, b, c] = [t.idx[k], t.idx[k + 1], t.idx[k + 2]].map(i => [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]); if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-4 && Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]) < 1e-4) plats++; }
    expect(plats).toBe(0);
    // cotes du bois de la place : pied plus large que la fourche, fût dans son solide jusqu'à 1,8 m, charpentières jusqu'à 5,9 m et écartées
    const pts = []; for (let k = 0; k < P.length; k += 3) pts.push([P[k], P[k + 1], P[k + 2]]);
    const ray = (y0, y1) => Math.max(...pts.filter(p => p[1] >= y0 && p[1] <= y1).map(p => Math.hypot(p[0], p[2])));
    expect(ray(0, 0.01)).toBeGreaterThan(0.3); expect(ray(0, 0.01)).toBeLessThan(0.52); const cime = Math.max(...pts.map(p => p[1])); expect(cime).toBeGreaterThan(5.6); expect(cime).toBeLessThan(5.95);
    const hauts = pts.filter(p => p[1] > 5.5); expect(Math.max(...hauts.map(p => p[0])) - Math.min(...hauts.map(p => p[0]))).toBeGreaterThan(1);
  });
  it('sol : pavés au seuil, gravier adouci dans les allées et sous les bosquets, grain fin sur les pelouses', () => {
    expect(masque(112, 5)).toEqual([255, 0, 0, 0]); expect(masque(115, 5)).toEqual([0, 255, 0, 0]);
    for (const [x, y] of [[200, 0], [400, 0], [330, 70], [280, 100]]) expect(masque(x, y), `${x},${y}`).toEqual([0, 0, 176, 0]);
    expect(masque(320, 37)).toEqual([0, 0, 255, 0]);
    // la luminance vit : sur 40 m de Grande Allée elle prend au moins 6 valeurs (elle était presque unie), par paliers de 3
    const t = tex('sol'), Y = (x, y) => t.data[(Math.floor((x - 100) / 533 * t.h) * t.l + Math.floor((y + 165) / 330 * t.l)) * 2];
    const vals = new Set(); for (let x = 420; x < 460; x += 0.35) for (let y = -6; y < 6; y += 0.33) vals.add(Y(x, y));
    expect(vals.size).toBeGreaterThanOrEqual(6); for (const v of vals) expect(v % 3).toBe(1);
  });
  it('bassins : eau dérivée de celle de la place, plus transparente (son reflet est dessous), sous une margelle qui la domine de 15 à 25 cm', () => {
    const d = paquet.mats.find(m => m.nom === 'z-eau'), eau = maille('tuileries-eau'), pierre = maille('tuileries-pierre');
    expect(d.base).toBe('eau-bassin'); expect(eau.mat).toBe('z-eau'); expect(d.coul[1]).toBeGreaterThan(d.coul[0]); expect(d.opac).toBeLessThan(0.5);
    // autour du grand bassin (centre 245, 0) : niveau de l'eau, dessus de la margelle
    const E = eau.att.position.a, S = pierre.att.position.a; let niveau = 0, dessus = 0;
    for (let k = 0; k < E.length; k += 3) if (Math.hypot(E[k] - 245, E[k + 2]) < 40) niveau = Math.max(niveau, E[k + 1]);
    for (let k = 0; k < S.length; k += 3) if (Math.hypot(S[k] - 245, S[k + 2]) < 36 && S[k + 1] < 1) dessus = Math.max(dessus, S[k + 1]);
    expect(niveau).toBeGreaterThan(0.1); expect(dessus - niveau).toBeGreaterThan(0.15); expect(dessus - niveau).toBeLessThan(0.25);
  });
  it('étape 2 : jet du grand bassin sur les nappes de la place, lampes qui s\'effacent, appels de dessin en baisse, aucun arbre retiré', () => {
    const jet = maille('tuileries-jet'), eau = maille('tuileries-eau'), J = jet.att.position.a;
    expect(jet.mat).toBe('nappe-eau'); expect(fs.readFileSync(path.resolve(import.meta.dirname, '../src/decor/monuments.ts'), 'utf8')).toContain("nappeMat.name = 'nappe-eau'");
    let haut = 0, loin = 0, niveau = 0; for (let k = 0; k < J.length; k += 3) { haut = Math.max(haut, J[k + 1]); loin = Math.max(loin, Math.hypot(J[k] - 245, J[k + 2])); }
    for (let k = 1; k < eau.att.position.a.length; k += 3) niveau = Math.max(niveau, eau.att.position.a[k]);
    expect(haut - niveau).toBeGreaterThan(6); expect(loin).toBeLessThan(4);
    // le matériau des lampes est la variante de `vcFlat` qui s'efface entre la caméra et le joueur (T251), celle des feux de la place
    expect(modeles.get('lampe').mat).toBe('vcFlat-efface'); expect(fs.readFileSync(path.resolve(import.meta.dirname, '../src/decor/mobilier.ts'), 'utf8')).toContain('effacable(vcFlat, EFFACE_FEU[0], EFFACE_FEU[1])');
    // statues couchées, vases, bancs de pierre et caisses sont cuits dans la pierre et le mobilier, sans appel de dessin à eux
    for (const n of ['fig-debout', 'fig-loin', 'fig-couchee', 'vase', 'urne', 'banc-pierre', 'caisse']) expect(modeles.has(n), n).toBe(false);
    // le relevé donne 1 706 arbres dans l'aire : chaises, corbeilles et tables n'en retirent aucun
    expect(paquet.sim.solides.filter(q => q.tag === 'zone-arbre').length).toBe(1706);
  });
  it('étape 2 : chaises en désordre (écarts au bord et caps inégaux), chacune avec son solide et son ombre cuite', () => {
    const ch = poses('chaise').filter(p => Math.hypot(p[0] - 245, p[2]) < 40); expect(ch.length).toBeGreaterThan(40);
    const ecart = v => { const m = v.reduce((a, b) => a + b, 0) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length); };
    // T192 et l'étape 1 : un rang à 3,0–3,5 m du bord, cap à ±0,25 rad de l'eau (écart mesuré sur ce paquet-là : 0,196)
    const bord = ch.map(p => Math.max(Math.abs(p[0] - 245), Math.abs(p[2]), (Math.abs(p[0] - 245) + Math.abs(p[2])) / Math.SQRT2 * 1.0));
    expect(ecart(bord)).toBeGreaterThan(0.4);
    const versEau = ch.map(p => { const a = Math.atan2(p[2], 245 - p[0]) - p[3]; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); });
    expect(ecart(versEau)).toBeGreaterThan(0.25);
    const t = tex('sol'), ombre = (x, y) => t.data[(Math.floor((x - 100) / 533 * t.h) * t.l + Math.floor((y + 165) / 330 * t.l)) * 2 + 1] / 255;
    for (const p of ch) { expect(dansSolide(p[0], -p[2]), `${p[0]} ${-p[2]}`).toBe(true); expect(ombre(p[0] + 0.2, -p[2] + 0.1), `${p[0]} ${-p[2]}`).toBeGreaterThan(0.2); }
    // témoin : le gravier nu devant le bassin est au soleil
    expect(ombre(205, 6)).toBeLessThan(0.05);
  });
  it('revue de T192 : les promeneurs restent hors des pelouses et des massifs (témoin sans leurs polygones : ils les traversent)', () => {
    const dedans = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < p[i][0] + (y - p[i][1]) * (p[j][0] - p[i][0]) / (p[j][1] - p[i][1])) c = !c; return c; };
    // un point compte s'il est sur l'herbe à plus de 0,75 m du bord (la grille des promeneurs a des cases)
    const surHerbe = (x, y) => paquet.vie.pelouses.some(p => [[0, 0], [0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75]].every(([dx, dy]) => dedans(p, x + dx, y + dy)));
    const fautifs = v => v.liste.filter(q => q.len > 0).filter(q => { for (let s = 0; s <= q.len; s += 0.25) if (surHerbe(q.x + q.ux * s, q.y + q.uy * s)) return true; return false; }).length;
    const porte = { x: CAT.x, y: CAT.y, nx: CAT.nx, ny: CAT.ny };
    expect(paquet.vie.pelouses.length).toBeGreaterThan(10);
    const avec = peupler(paquet.sim, paquet.vie, porte), sans = peupler(paquet.sim, { ...paquet.vie, pelouses: [] }, porte);
    expect(avec.liste.filter(q => q.len > 0).length).toBeGreaterThan(10); expect(fautifs(avec)).toBe(0); expect(fautifs(sans)).toBeGreaterThan(0);
  });
  it('revue de T192 : rien de haut entre la caméra et un joueur dos au bout de l\'allée ou à la haie des Feuillants', () => {
    // bout de l'allée (ifs taillés depuis T285, sept caisses en travers avant) : au-delà de la caméra (derrière le joueur, qui ne passe pas x = 590)
    const F = paquet.mailles.find(q => q.nom === 'loin-carrousel-feuillage').att.position.a, bout = []; for (let k = 0; k < F.length; k += 3) if (F[k] > 590 && Math.abs(F[k + 2]) < 9 && F[k + 1] > 1.5) bout.push(F[k]);
    expect(bout.length).toBeGreaterThan(0); expect(Math.min(...bout)).toBeGreaterThan(590 + foot.camDist); expect(paquet.sim.solides.filter(q => q.tag === 'zone-caisse' && q.x > 560)).toEqual([]);
    // bordure du bout de l'allée : la part du joueur qu'elle couvre, lui contre son solide et la caméra du jeu derrière, reste sous 0,15 m
    const B = maille('tuileries-mobilier').att.position.a, cl = paquet.sim.solides.find(q => q.tag === 'zone-cloture'); let cime = 0;
    for (let k = 0; k < B.length; k += 3) if (Math.abs(B[k] - cl.x) < 0.1) cime = Math.max(cime, B[k + 1]);
    const joueur = cl.x - cl.hw - WALKER_R; expect(cime).toBeGreaterThan(0.2); expect(foot.camHeight - foot.camDist * (foot.camHeight - cime) / (joueur + foot.camDist - (cl.x - cl.hw))).toBeLessThan(0.15);
    // haie des Feuillants (y > 158) : plus haute que la caméra, aucune face vers le haut ni vers le nord
    const m = maille('tuileries-feuillage'), P = m.att.position.a, N = m.att.normal.a; let haut = 0, faces = 0;
    for (let k = 0; k < P.length; k += 3) if (P[k] >= 270 && -P[k + 2] > 158.3 && -P[k + 2] < 158.5) { haut = Math.max(haut, P[k + 1]); if (N[k + 1] > 0.5 || -N[k + 2] > 0.5) faces++; }
    expect(haut).toBeGreaterThan(3.2); expect(faces).toBe(0);
    // muret au pied : sous la ligne qui va de la caméra aux pieds d'un joueur au bord de l'aire
    const S = maille('tuileries-pierre').att.position.a; let muret = 0, bord = 0;
    for (let k = 0; k < S.length; k += 3) if (S[k] > 270 && -S[k + 2] > 157.7 && -S[k + 2] < 158.3) { muret = Math.max(muret, S[k + 1]); bord = Math.max(bord, -S[k + 2]); }
    const pieds = 157.5 - WALKER_R; expect(muret).toBeGreaterThan(0.3); expect(muret).toBeLessThan(foot.camHeight * (bord - pieds) / foot.camDist);
  });
});

// T271 : bosquets taillés (rideaux et plafonds sur l'atlas ajouré), niveaux de détail des modèles du paquet, bande sombre des Feuillants.
describe('jardin des Tuileries, troisième passe (T271)', () => {
  const maille = nom => paquet.mailles.find(m => m.nom === nom);
  it('eau : sous chaque bassin, ni sol de zone ni sol lointain, mais le miroir des couronnes et un ciel', () => {
    const E = maille('tuileries-eau').att.position.a, S = maille('tuileries-sol'), P = S.att.position.a; let n = 0;
    // le trou du sol lointain, lu dans sa source : il contient toute l'eau
    const src = fs.readFileSync(path.resolve(import.meta.dirname, '../src/decor/sol.ts'), 'utf8'), trou = JSON.parse(src.match(/new THREE\.Path\((\[\[118.*?\]\])\.map/)[1]);
    const dans = (x, y, q) => q.reduce((c, a, i) => { const b = q[(i + 1) % q.length]; return (a[1] > y) !== (b[1] > y) && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) ? !c : c; }, false);
    // milieu de chaque triangle d'eau (le bassin est convexe) : aucun triangle de sol au-dessus ou au-dessous
    for (let k = 0; k < E.length; k += 9) {
      const x = (E[k] + E[k + 3] + E[k + 6]) / 3, z = (E[k + 2] + E[k + 5] + E[k + 8]) / 3; if (x > JARDIN_ZONE) continue; n++;
      expect(dans(x, -z, trou), `sol lointain sous (${x.toFixed(0)}, ${(-z).toFixed(0)})`).toBe(true);
      for (let i = 0; i < S.idx.length; i += 3) { const t = [0, 1, 2].map(q => [P[S.idx[i + q] * 3], P[S.idx[i + q] * 3 + 2]]); expect(dans(x, z, t), `sol sous (${x.toFixed(0)}, ${(-z).toFixed(0)})`).toBe(false); }
    }
    expect(n).toBeGreaterThan(20);
    // le miroir : des couronnes de 3,7 à 10,6 m se retrouvent autant sous l'eau (0,2 m environ)
    let bas = 0; for (const nom of ['tuileries-feuillage', 'tuileries-feuillage-est']) { const a = maille(nom).att.position.a; for (let k = 1; k < a.length; k += 3) if (a[k] < -9.9 && a[k] > -10.6) bas++; }
    expect(bas).toBeGreaterThan(40);
  });
  it('étape 3 : dessus des bosquets coupé droit, panorama ouvert dans l\'axe', () => {
    // sommets du haut des rideaux de bosquets (10,6 m au-dessus du sol) : tous à 10 cm près ; à l'étape 2 ils jouaient de 90 cm
    let n = 0; for (const nom of ['tuileries-feuillage', 'tuileries-feuillage-est']) { const m = maille(nom), a = m.att.position.a; for (let k = 1; k < a.length; k += 3) if (a[k] > 9.9 && !pavillon(m, (k - 1) / 3)) { n++; expect(Math.abs(a[k] - 10.6)).toBeLessThan(0.1); } }
    expect(n).toBeGreaterThan(500);
    // l'arc se détache sur le ciel : les anneaux du panorama sont ouverts dans l'axe
    const src = fs.readFileSync(path.resolve(import.meta.dirname, '../src/lointain.ts'), 'utf8'); expect(src).toMatch(/k === 18 \|\| k === 0/);
  });
  it('murs : balustres découpés, pierre à l\'ombre plus chaude qu\'au soleil ; lavande en rangs dans les deux parterres', () => {
    const b = maille('tuileries-pierre'), N = b.att.normal.a, C = b.att.color.a, chaud = [0, 0], n = [0, 0];
    for (let k = 0; k < N.length; k += 3) { if (Math.abs(N[k + 1]) > 0.3) continue; const nl = -N[k] * SH.dx + N[k + 2] * SH.dy, q = nl > 0.3 ? 0 : nl < -0.1 ? 1 : -1; if (q >= 0) { chaud[q] += C[k] / C[k + 2]; n[q]++; } }
    expect(chaud[1] / n[1]).toBeGreaterThan(1.8 * chaud[0] / n[0]);
    const f = maille('tuileries-feuillage').att, rang = [0, 0];
    for (let k = 0; k < f.position.a.length; k += 3) if (f.color.a[k + 2] > 1.5 * f.color.a[k] && f.position.a[k + 1] >= 0 && f.position.a[k + 1] < 0.6) rang[f.position.a[k + 2] < 0 ? 0 : 1]++;
    expect(Math.min(...rang)).toBeGreaterThan(60);
  });
  const G = fondre('tuileries-feuillage'), P = G.att.position.a, N = G.att.normal.a, C = G.att.color.a;
  /** Plafonds : les triangles tournés vers le bas ; hauteur du feuillage au-dessus de (x, y), ou null. */
  const plafond = (x, y) => { for (let k = 0; k < G.idx.length; k += 3) { const [a, b, c] = [G.idx[k], G.idx[k + 1], G.idx[k + 2]]; if (N[a * 3 + 1] > -0.9) continue;
    const X = i => P[i * 3], Y = i => -P[i * 3 + 2], d = (Y(b) - Y(c)) * (X(a) - X(c)) + (X(c) - X(b)) * (Y(a) - Y(c)), u = ((Y(b) - Y(c)) * (x - X(c)) + (X(c) - X(b)) * (y - Y(c))) / d, v = ((Y(c) - Y(a)) * (x - X(c)) + (X(a) - X(c)) * (y - Y(c))) / d;
    if (u >= 0 && v >= 0 && u + v <= 1) return u * P[a * 3 + 1] + v * P[b * 3 + 1] + (1 - u - v) * P[c * 3 + 1]; } return null; };
  it('chaque tronc de bosquet a son feuillage au-dessus, plus haut que la caméra ; ni les allées ni les pelouses', () => {
    expect(G.mat).toBe('z-ajoure'); expect(fs.readFileSync(path.resolve(import.meta.dirname, '../src/temporaire.ts'), 'utf8')).toContain("tempMat.name = 'ajoure'");
    const t = poses('tronc').filter(p => p[1] < 1 && p[0] < 590 && -p[2] < 113); let sans = 0;
    for (let i = 0; i < t.length; i += 9) { const h = plafond(t[i][0], -t[i][2]); if (h === null) sans++; else { expect(h).toBeGreaterThan(3.9); expect(h).toBeLessThan(5.7); } }
    expect(sans).toBeLessThanOrEqual(Math.ceil(t.length / 9 * 0.02));
    for (const [x, y] of [[325, 0], [450, 3], [205, 0], [400, 150], [320, 37], [455, 40], [413, 60]]) expect(plafond(x, y), `${x} ${y}`).toBe(null);
  });
  it('flancs taillés : droits (sommets d\'un rideau à moins de 0,6 m de l\'alignement), plus clairs au soleil qu\'à l\'ombre', () => {
    // flanc d'un bosquet nord sur la Grande Allée, tourné vers le sud (au soleil), et son vis-à-vis tourné vers le nord (à l'ombre)
    const flanc = (y0, y1, sens) => { const r = []; for (let i = 0; i < P.length / 3; i++) if (P[i * 3] > 420 && P[i * 3] < 470 && -P[i * 3 + 2] > y0 && -P[i * 3 + 2] < y1 && -N[i * 3 + 2] * sens > 0.95 && P[i * 3 + 1] > 9) r.push([-P[i * 3 + 2], C[i * 3 + 1]]); return r; };
    const s = flanc(11, 17, -1), n = flanc(-17, -8, 1); expect(s.length).toBeGreaterThan(6); expect(n.length).toBeGreaterThan(6);
    for (const f of [s, n]) { const ys = f.map(v => v[0]); expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1.2); }
    const moy = f => f.reduce((t, v) => t + v[1], 0) / f.length; expect(moy(s)).toBeGreaterThan(moy(n) * 1.4);
  });
  it('niveaux d\'un modèle : marge de part et d\'autre, aucun changement à ±0,2 m d\'un seuil ; chaque copie dessinée une fois', () => {
    // T283 : les seuils sont ceux du paquet (le test les écrivait en dur, 18 et 42 m, quand le paquet disait 14 et 32)
    const S = etages(paquet.inst.find(i => i.modele === 'tronc')).map(v => v[1]); expect(S.length).toBe(2); expect(S[1]).toBeGreaterThan(S[0] + 2 * MARGE_MODELE);
    for (const i of paquet.inst) for (let k = 0; k < i.niveaux.length; k++) { expect(i.niveaux[k][1], i.nom).toBeGreaterThan((k ? i.niveaux[k - 1][1] : 0) + 2 * MARGE_MODELE); expect(i.niveaux[k][0] !== '' || k === i.niveaux.length - 1, i.nom).toBe(true); }
    for (let k = 0; k < S.length; k++) for (const avant of [k, k + 1]) for (const e of [-0.2, 0, 0.2]) expect(niveauModele(S[k] + e, avant, S)).toBe(avant);
    expect(niveauModele(S[0] + MARGE_MODELE + 0.1, 0, S)).toBe(1); expect(niveauModele(S[0] - MARGE_MODELE - 0.1, 1, S)).toBe(0); expect(niveauModele(500, 0, S)).toBe(2); expect(niveauModele(0, 2, S)).toBe(0);
    const scene = new THREE.Scene(), mat = new THREE.MeshLambertMaterial(); mat.name = 'bois-arbre'; const g = new THREE.InstancedMesh(new THREE.BoxGeometry(), mat, 1); g.setColorAt(0, new THREE.Color()); scene.add(g);
    const inst = paquet.inst.filter(i => i.modele === 'tronc'), M = new Map(['tronc', 'tronc-moyen', 'tronc-loin'].map(n => [n, { geo: new THREE.BoxGeometry(), mat: 'bois-arbre', ordre: 0, ombre: false }]));
    for (const i of inst.slice(1)) inst[0] = { ...inst[0], poses: Float32Array.from([...inst[0].poses, ...i.poses]) }; inst.length = 1;
    const c = monterCopies(scene, 'tuileries', inst, M, () => mat, n => n), nb = () => c.mailles.map(w => w.count), total = inst[0].poses.length / 5;
    // T283 : seules les copies à portée sont dessinées (un maillage par niveau qui a un modèle, aucun pour le niveau vide)
    const R = portee(inst[0]), P = inst[0].poses, aPortee = (x, y) => { let n = 0; for (let k = 0; k < P.length; k += 5) if (Math.hypot(P[k] - x, -P[k + 2] - y) < R) n++; return n; };
    expect(R).toBeGreaterThan(100); expect(R).toBeLessThan(200);
    expect(c.mailles.length).toBe(3); c.maj(350, 50); const a = nb(); expect(a.reduce((x, y) => x + y)).toBe(aPortee(350, 50)); expect(aPortee(350, 50)).toBeLessThan(total * 0.6); expect(a[0]).toBeGreaterThan(3); expect(a[0]).toBeLessThan(90); expect(a[2]).toBeGreaterThan(a[1]);
    c.maj(352, 50); expect(nb()).toEqual(a); c.maj(205, 0); const b = nb(); expect(b[0]).toBe(0); expect(b.reduce((x, y) => x + y)).toBe(aPortee(205, 0)); expect(aPortee(55, -40)).toBe(0);
    // T320 : un lot qui n'a qu'une portée (les statues) se range aussi quand le joueur marche : sa copie près d'elle, vide de loin
    { const st = paquet.inst.filter(i => i.modele === 'st-drapee'), cs = monterCopies(scene, 'tuileries', st, new Map([['st-drapee', { geo: new THREE.BoxGeometry(), mat: 'z-statue', ordre: 0, ombre: false }]]), () => mat, () => 'bois-arbre'), [x, , z] = st[0].poses;
      expect(cs.mailles.length).toBe(1); cs.maj(x + 5, -z); expect(cs.mailles[0].count).toBeGreaterThan(0); expect(cs.mailles[0].count).toBeLessThan(st[0].poses.length / 5); cs.maj(x + 5, -z + 300); expect(cs.mailles[0].count).toBe(0); }
    // pas de bascule : la copie rétrécit sur le dernier cinquième de sa portée, de moins de 1 % de sa taille par pas de 0,2 m, et à
    // ± 0,2 m de la portée elle fait moins de 1 % ; dessinée, sa matrice porte cette part
    expect(partPortee(R * 0.8 - 0.2, R)).toBe(1); expect(partPortee(R, R)).toBe(0); expect(partPortee(R - 0.2, R)).toBeLessThan(0.01); expect(partPortee(R + 0.2, R)).toBe(0);
    for (let d = R * 0.7; d < R + 2; d += 0.2) { const e = partPortee(d, R) - partPortee(d + 0.2, R); expect(e).toBeGreaterThanOrEqual(0); expect(e).toBeLessThan(0.01); }
    c.maj(350, 50); const loin = c.mailles[2], m4 = new THREE.Matrix4(); let vus = 0;
    for (let q = 0; q < loin.count; q++) { loin.getMatrixAt(q, m4); const e = m4.elements, d = Math.hypot(e[12] - 350, -e[14] - 50), k = [...Array(P.length / 5).keys()].find(j => P[j * 5] === e[12] && P[j * 5 + 2] === e[14]);
      if (d > R * 0.82) { vus++; expect(Math.hypot(e[4], e[5], e[6]) / P[k * 5 + 4]).toBeCloseTo(partPortee(d, R), 4); } }
    expect(vus).toBeGreaterThan(20);
  });
  it('ce qui est tout entier dans le dos de la caméra n\'est pas dessiné (B571) ; rien de ce qu\'elle voit, ni de ce qui la touche', () => {
    const cam = new THREE.PerspectiveCamera(60, 844 / 390, 0.1, 2000), voir = (x, y, cap) => { cam.position.set(x, 2.9, -y); cam.lookAt(x + Math.cos(cap), 2.7, -y - Math.sin(cap)); cam.updateMatrixWorld(); };
    const boite = nom => { const b = new THREE.Box3(), a = paquet.mailles.find(m => m.nom === nom).att.position.a; for (let k = 0; k < a.length; k += 3) b.expandByPoint(new THREE.Vector3(a[k], a[k + 1], a[k + 2])); return b; };
    const est = boite('tuileries-feuillage-est'), ouest = boite('tuileries-feuillage');
    voir(206, 0, Math.PI); expect([derriere(cam, ouest), derriere(cam, est)]).toEqual([false, true]);
    voir(206, 0, 0); expect([derriere(cam, ouest), derriere(cam, est)]).toEqual([false, false]);
    voir(450, 0, 0); expect([derriere(cam, ouest), derriere(cam, est)]).toEqual([true, false]);
    // de côté, le bord du champ passe à l'intérieur : jamais retiré
    for (let q = 0; q < 24; q++) { voir(450, 0, q * Math.PI / 12); expect(derriere(cam, est)).toBe(false); expect(derriere(cam, null)).toBe(false); }
  });
  it('la chaussée de la rue de Rivoli ne couvre pas le jardin ouvert (bande sombre au pied de la haie des Feuillants)', () => {
    // mesuré sur la ville lointaine (T495) : aucun de ses sols de rue ou de mail au sud de y = 157,5, là où le jardin est ouvert
    const g = new THREE.Scene(), avant = globalThis.location; globalThis.location = { search: '' }; buildLointain(g, SH, 0xc4d4e4, -260, -400); globalThis.location = avant;
    const ys = [];
    for (const P of ['lointain-ville', 'rivoli-loin'].map(n => g.getObjectByName(n).geometry.attributes.position.array)) for (let i = 0; i < P.length; i += 3) if (P[i] >= 107 && P[i] <= JARDIN_ZONE && P[i + 1] > 0.05 && P[i + 1] < 0.2 && -P[i + 2] > -130) ys.push(-P[i + 2]);
    expect(ys.length).toBeGreaterThan(8); expect(Math.min(...ys)).toBeGreaterThanOrEqual(157.5);
  });
});

describe('jardin des Tuileries, revue 3 (T283)', () => {
  // Remplissage des cases de 0,25 m qu'un marcheur peut occuper, de proche en proche depuis le portail. Une case est libre dans l'aire et à plus
  // d'un rayon de marcheur de tout solide (au cordeau près : 5 cm de mieux que la poussée du jeu, pour que le test soit le plus sévère des deux).
  const PAS = 0.25, X0 = 103, Y0 = -131, L = Math.ceil((591 - X0) / PAS), H = Math.ceil((159 - Y0) / PAS), cx = i => X0 + (i + 0.5) * PAS, cy = j => Y0 + (j + 0.5) * PAS;
  const iX = x => Math.max(0, Math.min(L - 1, Math.floor((x - X0) / PAS))), iY = y => Math.max(0, Math.min(H - 1, Math.floor((y - Y0) / PAS)));
  function atteint(sim) {
    const g = new Uint8Array(L * H);
    for (const b of sim.aire) for (let j = iY(b.y - b.hh); j <= iY(b.y + b.hh); j++) for (let i = iX(b.x - b.hw); i <= iX(b.x + b.hw); i++) if (Math.abs(cx(i) - b.x) <= b.hw && Math.abs(cy(j) - b.y) <= b.hh) g[j * L + i] = 1;
    for (const s of sim.solides) { const r = Math.hypot(s.hw, s.hh) + WALKER_R;
      for (let j = iY(s.y - r); j <= iY(s.y + r); j++) for (let i = iX(s.x - r); i <= iX(s.x + r); i++) if (g[j * L + i] && staticGap(s, cx(i), cy(j)) < WALKER_R - 0.05) g[j * L + i] = 0; }
    const file = [iY(0) * L + iX(108)]; expect(g[file[0]]).toBe(1); g[file[0]] = 2;
    for (let k = 0; k < file.length; k++) { const c = file[k], i = c % L; for (const v of [i > 0 ? c - 1 : -1, i < L - 1 ? c + 1 : -1, c - L, c + L]) if (v >= 0 && v < g.length && g[v] === 1) { g[v] = 2; file.push(v); } }
    return (x, y) => x > X0 && x < X0 + L * PAS && y > Y0 && y < Y0 + H * PAS && g[iY(y) * L + iX(x)] === 2;
  }
  /** Points de l'eau dessinée (triangles du plan d'eau, tous les 0,25 m) ; bouts des rangs de lavande des deux parterres du fer à cheval (x de 170 à 232, |y| > 36). */
  const eau = (() => { const m = fondre('tuileries-eau'), P = m.att.position.a, r = [];
    for (let k = 0; k < m.idx.length; k += 3) { const [a, b, c] = [0, 1, 2].map(q => [P[m.idx[k + q] * 3], -P[m.idx[k + q] * 3 + 2]]), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      for (let y = Math.min(a[1], b[1], c[1]); y <= Math.max(a[1], b[1], c[1]); y += PAS) for (let x = Math.min(a[0], b[0], c[0]); x <= Math.max(a[0], b[0], c[0]); x += PAS) {
        const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d; if (u >= 0 && v >= 0 && u + v <= 1) r.push([x, y]); } }
    return r; })();
  const lavande = (() => { const f = fondre('tuileries-feuillage').att, r = [];
    for (let k = 0; k < f.position.a.length; k += 3) if (f.color.a[k + 2] > 1.5 * f.color.a[k] && f.position.a[k + 1] >= 0 && f.position.a[k + 1] < 0.6 && f.position.a[k] > 170 && f.position.a[k] < 232 && Math.abs(f.position.a[k + 2]) > 36) r.push([f.position.a[k], -f.position.a[k + 2]]);
    return r; })();
  const compte = (ok, pts) => pts.reduce((n, [x, y]) => n + (ok(x, y) ? 1 : 0), 0);
  it('du portail, de proche en proche, on n\'atteint ni l\'eau d\'un bassin ni un parterre ; témoins sans les solides des bassins, sans ceux des haies', () => {
    const ok = atteint(paquet.sim);
    expect(eau.length).toBeGreaterThan(50000); expect(lavande.length).toBeGreaterThan(120);
    // témoins du remplissage lui-même : la grande allée, le pied du grand bassin, le bout de l'est, un bosquet se rejoignent
    for (const [x, y] of [[300, 0], [245, 36], [585, 0], [430, 60], [540, -24], [206, 38]]) expect(ok(x, y), `${x} ${y}`).toBe(true);
    const dansEau = eau.filter(([x, y]) => ok(x, y)), dansLit = lavande.filter(([x, y]) => ok(x, y));
    expect(dansEau.length, `eau atteinte, par exemple ${dansEau.slice(0, 3)}`).toBe(0);
    expect(dansLit.length, `parterre atteint, par exemple ${dansLit.slice(0, 3)}`).toBe(0);
    expect(compte(atteint({ ...paquet.sim, solides: paquet.sim.solides.filter(s => s.tag !== 'zone-bassin') }), eau)).toBeGreaterThan(50000);
    expect(compte(atteint({ ...paquet.sim, solides: paquet.sim.solides.filter(s => s.tag !== 'zone-haie') }), lavande)).toBeGreaterThan(120);
  });
  it('les solides du grand bassin suivent sa margelle : on s\'y appuie tout autour, on ne mord nulle part de 0,3 m dessus ; les deux marches de la revue', () => {
    // pied de la margelle : les sommets de la pierre posés au sol entre 30 et 36 m du centre de l'eau, rangés par angle (huit pans)
    const O = eau.filter(p => p[0] < 300), c = [0, 1].map(k => O.reduce((t, p) => t + p[k], 0) / O.length), P = fondre('tuileries-pierre').att.position.a, vus = new Map();
    for (let k = 0; k < P.length; k += 3) { const x = P[k], y = -P[k + 2], d = Math.hypot(x - c[0], y - c[1]); if (P[k + 1] < 0.01 && d > 30 && d < 36) vus.set(Math.round(x * 4) + ' ' + Math.round(y * 4), [x, y]); }
    const pied = [...vus.values()].sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0])); expect(pied.length).toBe(8);
    const ok = atteint(paquet.sim); let n = 0;
    for (let k = 0; k < 8; k++) { const a = pied[k], b = pied[(k + 1) % 8], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L;
      for (let t = 0.04; t < 1; t += 0.04) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; n++;
        expect(ok(x + nx * (WALKER_R + 0.3), y + ny * (WALKER_R + 0.3)), `appui ${x.toFixed(1)} ${y.toFixed(1)}`).toBe(true);
        expect(ok(x + nx * (WALKER_R - 0.3), y + ny * (WALKER_R - 0.3)), `margelle ${x.toFixed(1)} ${y.toFixed(1)}`).toBe(false); } }
    expect(n).toBe(192);
    // revue 3 : au cap 135° droit sur le pan sud-est, on marchait sur l'eau par (269,5 ; −15,5) ; de (206 ; 40) vers le nord, dans le parterre.
    // Le marcheur reste à un rayon du pied de la margelle (apothème mesuré sur ses huit sommets), sans solides il passe près du centre.
    const apo = Math.min(...pied.map((a, k) => { const b = pied[(k + 1) % 8]; return Math.hypot((a[0] + b[0]) / 2 - c[0], (a[1] + b[1]) / 2 - c[1]); }));
    ouvrir(); const a = marche(c[0] + 27, c[1] - 27, -Math.SQRT1_2, Math.SQRT1_2, 12, c), h = marche(206, 40, 0, 1, 10); fermer();
    expect(a.pres).toBeGreaterThan(apo + WALKER_R - 0.05); expect(a.pres).toBeLessThan(apo + WALKER_R + 0.3); expect(a.saut).toBeLessThan(0.25); expect(h.w.y).toBeLessThan(49.6); expect(h.saut).toBeLessThan(0.25);
    ouvrir(sans(245, 0, 40)); const ta = marche(c[0] + 27, c[1] - 27, -Math.SQRT1_2, Math.SQRT1_2, 12, c); fermer(); expect(ta.pres).toBeLessThan(8);
    ouvrir({ ...paquet.sim, solides: paquet.sim.solides.filter(s => s.tag !== 'zone-haie') }); const th = marche(206, 40, 0, 1, 10); expect(th.w.y).toBeGreaterThan(52);
  });
  it('étape 2 : la ligne d\'arbres des terrasses ne change pas à l\'ouverture : la place garde ses images, le paquet n\'y met rien', () => {
    buildLointain(new THREE.Scene(), SH, 0xc4d4e4, -260, -400);
    const nT = MASSIFS_TERRASSES.n, nJ = MASSIFS_JARDIN.length / CARTE_N; expect(nT).toBeGreaterThan(60); expect(nT).toBeLessThan(nJ - 100);
    // les gardées sont en tête de liste, sur les terrasses (rangs le long de la place, terrasses de l'ouest, Bord de l'Eau) ; les autres dans le jardin
    const garde = (x, y) => (x >= 112 && x <= 135 && Math.abs(y) >= 18 && Math.abs(y) <= 140) || (x >= 166 && x <= 264 && Math.abs(y) >= 137 && Math.abs(y) <= 156) || (x >= 261 && y <= -134);
    for (let k = 0; k < nJ; k++) expect([k, garde(MASSIFS_JARDIN[k * CARTE_N], MASSIFS_JARDIN[k * CARTE_N + 1])]).toEqual([k, k < nT]);
    // le paquet : plus de feuillage taillé ni de tronc là où ces images restent, et ailleurs sur les terrasses la même image, arbre par arbre
    const T = paquet.inst.find(i => i.nom === 'arbres-terrasses'); expect(T.modele).toBe('arbre-loin'); expect(T.poses.length / 5).toBeGreaterThan(150);
    for (let k = 0; k < T.poses.length; k += 5) { expect(garde(T.poses[k], -T.poses[k + 2]), `${T.poses[k]} ${-T.poses[k + 2]}`).toBe(false); expect(dansAire(T.poses[k], -T.poses[k + 2]) && !dansSolide(T.poses[k], -T.poses[k + 2])).toBe(false); }
    for (const [x, y] of poses('tronc')) expect(garde(x, -y) || y > 3, `tronc ${x} ${y}`).toBe(false);
    const Fm = fondre('tuileries-feuillage'), F = Fm.att.position.a; let haut = 0;
    for (let k = 0; k < F.length; k += 3) if (!pavillon(Fm, k / 3) && garde(F[k], -F[k + 2]) && F[k + 1] > 6) haut++;
    expect(haut).toBe(0);
    // le moteur : `garde` du maillage, lu par montrer() ; la zone ne le cache pas, elle ramène son compte
    const src = fs.readFileSync(path.resolve(import.meta.dirname, '../src/zones/zones.ts'), 'utf8'); expect(src).toContain('w.count = cachees.has(o.name) ? garde : o.userData.plein as number');
    expect(fs.readFileSync(path.resolve(import.meta.dirname, '../src/scene.ts'), 'utf8')).toContain('massifsJardin(d.scene, MASSIFS_JARDIN, MASSIFS_TERRASSES.n)');
  });
  it('étape 2 : portée du mobilier cuit ; voile de la place au fond du jardin, avec sa marge et des noms que la place porte', () => {
    for (const nom of ['tuileries-mobilier', 'tuileries-mobilier-est']) { const m = paquet.mailles.find(q => q.nom === nom); expect(m.portee).toBeGreaterThan(150); expect(m.portee).toBeLessThanOrEqual(300); }
    for (const m of paquet.mailles) if (!/mobilier/.test(m.nom)) expect(m.portee, m.nom).toBeUndefined();
    // de la place (x ≤ 106,5) la moitié est (x ≥ 322) est hors de portée ; du grand bassin elle est entière
    const R = paquet.mailles.find(q => q.nom === 'tuileries-mobilier-est').portee, X = Math.min(...paquet.mailles.find(q => q.nom === 'tuileries-mobilier-est').att.position.a.filter((_v, i) => i % 3 === 0));
    expect(partPortee(X - PLACE.halfW, R)).toBe(0); expect(partPortee(X - 245, R)).toBe(1);
    const dossier = path.resolve(import.meta.dirname, '../src'), lire = f => fs.readFileSync(path.join(dossier, f), 'utf8');
    const source = [...fs.readdirSync(path.join(dossier, 'decor')).filter(f => f.endsWith('.ts')).map(f => lire('decor/' + f)), lire('temporaire.ts'), lire('effects.ts'), lire('cars.ts')].join('\n');
    expect(CAT.voile.length).toBe(2); expect(CAT.voile[1].recul).toBeGreaterThan(CAT.voile[0].recul + 4 * MARGE_VOILE);
    for (const v of CAT.voile) {
      expect(v.recul).toBeGreaterThanOrEqual(120);
      for (const n of v.noms) expect([n, source.includes(`'${n}'`)]).toEqual([n, true]);
      for (const avant of [false, true]) for (const e of [-0.2, 0, 0.2]) expect(voilee(v.recul + e, avant, v.recul)).toBe(avant);
      expect(voilee(v.recul + MARGE_VOILE + 0.1, false, v.recul)).toBe(true); expect(voilee(v.recul - MARGE_VOILE - 0.1, true, v.recul)).toBe(false);
    }
    // jamais ce qui suit mon joueur ou les gens de la zone (ombres des personnes et des voitures, foule), ni rien de haut
    for (const n of ['ombres-personnes', 'ombres-voitures', 'sol', 'lointain-ville', 'd6-nord', 'd6-sud', 't141-cartes']) expect(CAT.voile.some(v => v.noms.includes(n)), n).toBe(false);
    expect(source.includes("'t163-peinturee'")).toBe(false);
  });
  it('étape 2 : troncs de tailles et d\'écorces inégales, charpente dissymétrique, normales vers le sol ; haies jointes aux angles', () => {
    const tr = paquet.inst.find(i => i.modele === 'tronc'), E = []; for (let k = 0; k < tr.poses.length; k += 5) if (-tr.poses[k + 2] < 113) E.push(tr.poses[k + 4]);
    expect(Math.max(...E) - Math.min(...E)).toBeGreaterThan(0.4); expect(Math.min(...E)).toBeGreaterThanOrEqual(0.89); expect(tr.tons[1] - tr.tons[0]).toBeGreaterThan(0.4);
    for (const nom of ['tronc', 'tronc-moyen']) { const m = modeles.get(nom), P = m.att.position.a, N = m.att.normal.a, bouts = [];
      // trois charpentières : leurs bouts (au-dessus de 5,2 m) dans trois directions à plus de 80° l'une de l'autre, à des hauteurs inégales
      for (let k = 0; k < P.length; k += 3) if (P[k + 1] > 5.2) bouts.push([Math.atan2(-P[k + 2], P[k]), P[k + 1]]);
      const dirs = []; for (const [a, h] of bouts) if (!dirs.some(d => Math.abs(Math.atan2(Math.sin(a - d[0]), Math.cos(a - d[0]))) < 1.4)) dirs.push([a, h]);
      expect(dirs.length, nom).toBe(3); expect(Math.max(...dirs.map(d => d[1])) - Math.min(...dirs.map(d => d[1]))).toBeGreaterThan(0.4);
      // normales penchées vers le sol (la lumière renvoyée par le sable), jamais vers le ciel
      let bas = 0; for (let k = 0; k < N.length; k += 3) { expect(N[k + 1]).toBeLessThan(0.75); if (N[k + 1] < -0.2) bas++; } expect(bas / (N.length / 3)).toBeGreaterThan(0.6); }
    // haies : aux angles, les flancs de deux segments voisins se rejoignent (onglet) : plus de fente par où l'on voyait le gravier.
    // Pied du flanc extérieur du parterre nord, autour de la volute : chaque sommet a un voisin d'un autre segment à moins de 6 cm
    const f = fondre('tuileries-feuillage'), Q = f.att.position.a, pied = [];
    for (let k = 0; k < Q.length; k += 3) if (Q[k + 1] === 0 && Q[k] > 199 && Q[k] < 207.5 && -Q[k + 2] > 46.5 && -Q[k + 2] < 57.5) pied.push([Q[k], -Q[k + 2], k / 3 >> 2]);
    expect(pied.length).toBeGreaterThan(60); let seuls = 0;
    for (const p of pied) if (!pied.some(q => q[2] !== p[2] && Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.06)) seuls++;
    // mesuré : 0,324 avec les onglets (les bouts du côté intérieur se croisent sans se toucher), 0,572 sans eux
    expect(seuls / pied.length).toBeLessThan(0.4);
  });
  it('étape 3 : rideau des bosquets à ventre (plus un mur droit), fût qui s\'amincit jusqu\'à sa maîtresse branche (plus de col)', () => {
    // ventre : un rang de sommets entre 42 et 58 % de la hauteur du rideau des bosquets du cœur (3,7 à 10,6 m) ; avant, rien entre
    // le plafond de feuilles (5,4 m au plus) et la tête
    const Pm = fondre('tuileries-feuillage'), P = Pm.att.position.a; let ventre = 0, entre = 0;
    for (let k = 0; k < P.length; k += 3) if (!pavillon(Pm, k / 3) && -P[k + 2] < 110 && P[k + 1] > 5.6 && P[k + 1] < 9.9) { entre++; if (P[k + 1] > 6.55 && P[k + 1] < 7.75) ventre++; }
    expect(ventre).toBeGreaterThan(300); expect(entre).toBe(ventre);
    // fût : anneaux à 3,2 m puis 3,8 m (dix sommets jusqu'à T285, puis les coins des plaques d'écorce), de plus en plus fins, le dernier à peine plus gros que la branche qui en sort
    const t = modeles.get('tronc').att.position.a, anneau = z => { const l = []; for (let k = 0; k < t.length; k += 3) if (Math.abs(t[k + 1] - z) < 0.02) l.push([t[k], t[k + 2]]);
      const c = [0, 1].map(q => l.reduce((a, p) => a + p[q], 0) / l.length); return [l.length, Math.max(...l.map(p => Math.hypot(p[0] - c[0], p[1] - c[1])))]; };
    const [n2, r2] = anneau(3.2), [n3, r3] = anneau(3.8); expect(n2).toBeGreaterThanOrEqual(10); expect(n3).toBeGreaterThanOrEqual(10); expect(r2).toBeLessThan(0.22); expect(r3).toBeLessThan(r2 - 0.03); expect(r3).toBeGreaterThan(0.13);
  });
});
