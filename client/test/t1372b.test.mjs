// T1372b : la vie par fenêtre. Graines stables et posées au bon endroit, aucun autre lieu touché, aucun programme de plus.
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { FENETRES } from '../src/decor/fenetres-nuit';
import { vitrageShader } from '../src/decor/vitrages';
import { ATLAS, GRAINE_MIN, VIE_GLSL, VIE_LIEUX, grainesDeVie } from '../src/decor/vie-fenetres';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { ZONES, nomPaquet } from '../../shared/zones';
import { croisees, jumeau } from './jumeau-vie.mjs';

const textes = import.meta.glob('../public/zones/*', { query: '?raw', import: 'default' });
const lire = async cat => { const f = textes[`../public/zones/${nomPaquet(cat)}`]; return f ? lirePaquet(await decompresser(deBase64(await f())), cat) : null; };
const semer = p => { let n; const g = grainesDeVie(p.mailles, p.mats); while (!(n = g.next()).done); return n.value; };
const empreinte = (...a) => a.reduce((h, t) => h.update(new Uint8Array(t.buffer, t.byteOffset, t.byteLength)), createHash('sha1')).digest('hex').slice(0, 12);
/** Les trois dessins de l'atlas (`A.DESSINS`) : départ, nombre et largeur des travées. */
const DESSINS = [[0, 3, 9.2 / 3], [9.2, 2, 3.45], [16.1, 2, 3.45]];
const z = (m, t) => [0, 1, 2].map(k => m.att.aFen.a[4 * m.idx[t + k] + 2]);

it('Haussmann : une graine par quad, toujours la même, et rien d\'autre de changé dans le lieu', async () => {
  const cat = ZONES.find(c => c.nom === 'haussmann'), p = await lire(cat), temoin = await lire(cat), q = semer(p), murs = p.mailles.filter(m => VIE_LIEUX.test(m.nom));
  expect(murs.map(m => m.nom).sort()).toEqual(['haussmann-murs', 'haussmann-murs-dos']);
  // le semis change si l'on touche à la graine, à l'atlas ou au paquet : à relire avant de le recopier
  expect([q, ...murs.map(m => empreinte(m.att.aFen.a))]).toMatchInlineSnapshot(`
    [
      335,
      "c4c39baaa5ff",
      "167e24c3b5f8",
    ]
  `);
  let peuples = 0;
  for (const m of murs) for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = z(m, t); expect(a === b && b === c, `${m.nom} ${t / 3}`).toBe(true); if (a) { peuples++; expect(a).toBeGreaterThanOrEqual(GRAINE_MIN); } }
  expect(peuples).toBeGreaterThan(1700);
  p.mailles.forEach((m, i) => { const o = temoin.mailles[i]; expect(m.idx.length).toBe(o.idx.length);
    for (const k in m.att) { const a = m.att[k].a.slice(); if (k === 'aFen' && murs.includes(m)) for (let j = 2; j < a.length; j += 4) a[j] = o.att.aFen.a[j]; expect(empreinte(a), `${m.nom} ${k}`).toBe(empreinte(o.att[k].a)); } });
});

it('Haussmann : deux fenêtres n\'ont jamais le même numéro, et le garde-corps montre le décor de la croisée qu\'il cache', async () => {
  const p = await lire(ZONES.find(c => c.nom === 'haussmann')); semer(p);
  const { l, conflits } = croisees(p, VIE_LIEUX, DESSINS), murs = l.filter(w => !w.garde), gardes = l.filter(w => w.garde), no = new Set(murs.map(w => w.d?.no));
  expect(conflits).toEqual([]); expect(murs.filter(w => !w.d)).toEqual([]); expect(no.size).toBe(murs.length);
  // un numéro trop grand perdrait ses unités dans un flottant de 32 bits interpolé
  expect(Math.max(...no)).toBeLessThan(2 ** 19);
  const parts = {}; for (const { d } of murs) for (const k of [d.genre, d.lampe && 'lampe', d.genre === 'voilage' && d.pans < 0 && 'fermé']) if (k) parts[k] = (parts[k] ?? 0) + 1;
  expect(parts).toMatchInlineSnapshot(`
    {
      "avant": 422,
      "fermé": 243,
      "lames": 332,
      "lampe": 271,
      "rideaux": 343,
      "store": 465,
      "voilage": 676,
    }
  `);
  // la croisée derrière : même aplomb, à un étage près ; 48 bas de garde-corps d'un autre dessin gardent l'ancienne vitre
  let muets = 0;
  for (const g of gardes) { if (!g.d) { muets++; continue; }
    const m = murs.filter(w => w.p[1] > g.p[1] - 0.3 && w.p[1] < g.p[1] + 1.8).map(w => [Math.hypot(w.p[0] - g.p[0], w.p[2] - g.p[2]), w]).sort((a, b) => a[0] - b[0])[0];
    expect(m[0]).toBeLessThan(1.3); expect(g.d.no, `garde-corps ${g.p}`).toBe(m[1].d.no); }
  expect([gardes.length, muets]).toEqual([268, 48]);
});

it('les graines se posent par petites tranches, sans attendre la fin d\'un mur ni des balcons', async () => {
  const p = await lire(ZONES.find(c => c.nom === 'haussmann')), tris = p.mailles.filter(m => VIE_LIEUX.test(m.nom)).reduce((s, m) => s + m.idx.length / 3, 0);
  let tranches = 0, avant = 0, pire = 0; const poses = () => p.mailles.filter(m => VIE_LIEUX.test(m.nom)).reduce((s, m) => { let c = 0; for (let i = 2; i < m.att.aFen.a.length; i += 4) if (m.att.aFen.a[i]) c++; return s + c; }, 0);
  const g = grainesDeVie(p.mailles, p.mats); let fin = false; while (!fin) { fin = g.next().done; tranches++; const n = poses(); pire = Math.max(pire, n - avant); avant = n; }
  expect(tranches).toBeGreaterThan(tris / 30); expect(pire).toBeLessThanOrEqual(72);
});

it('le tirage du nuanceur : chaque décor a sa part, deux voisines n\'ont pas le même', () => {
  const tirer = jumeau(VIE_GLSL), n = 20000, parts = {}; let pareils = 0;
  for (let i = 0; i < n; i++) { const g = GRAINE_MIN + 128 * (i % 2048), u = (1.53 + 9.2 / 3 * (i % 3)) / ATLAS.l, v = (ATLAS.rdc + 1.4 + ATLAS.etage * (Math.floor(i / 3) % 6)) / ATLAS.h, d = tirer(u, v, g), e = tirer(u, v + ATLAS.etage / ATLAS.h, g);
    expect(Math.abs(d.x)).toBeLessThan(0.02); expect(d.y).toBeGreaterThan(0.4); expect(d.y).toBeLessThan(0.6);
    parts[d.genre] = (parts[d.genre] ?? 0) + 100 / n; if (d.lampe) parts.lampe = (parts.lampe ?? 0) + 100 / n; if (d.genre === e.genre) pareils++; }
  for (const [k, x] of Object.entries({ avant: 18, voilage: 32, rideaux: 16, store: 20, lames: 14, lampe: 13 })) expect(Math.abs(parts[k] - x), `${k} ${parts[k]}`).toBeLessThan(1.5);
  // deux étages voisins tirés au hasard ont le même genre 22 fois sur 100
  expect(pareils / n).toBeGreaterThan(0.18); expect(pareils / n).toBeLessThan(0.26);
  // demi-largeur de chaque dessin : le bord de la croisée tombe à 1
  for (const [x, , b, w] of [[...DESSINS[0], 0.62], [...DESSINS[1], 0.58], [...DESSINS[2], 0.84]]) expect(tirer((x + b / 2 + w) / ATLAS.l, 0.15, GRAINE_MIN).x).toBeCloseTo(1, 3);
});

it('deux quads qui se partagent une fenêtre ont la même graine, un autre immeuble en a une autre', () => {
  const [l, h] = [ATLAS.l, ATLAS.h], quad = (x0, x1, u0, dy = 0) => { const P = [], U = []; for (const [x, v] of [[x0, 8], [x1, 8], [x1, 20], [x0, 20]]) { P.push(x, v + dy, 0); U.push((x - x0 + u0) / l, v / h); } return [P, U]; };
  // coupe à 1,5 m, au milieu d'une croisée ; puis le même dessin, un immeuble plus loin
  const qs = [quad(0, 1.5, 0), quad(1.5, 9.2, 1.5), quad(40, 49.2, 0)], m = { nom: 'haussmann-murs', mat: 'm', idx: new Uint16Array(qs.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map(k => 4 * i + k))),
    att: { position: { a: new Float32Array(qs.flatMap(q => q[0])), t: 3 }, uv: { a: new Float32Array(qs.flatMap(q => q[1])), t: 2 }, aFen: { a: new Float32Array(4 * 12), t: 4 } } };
  expect(semer({ mailles: [m], mats: [{ nom: 'm', tex: { map: 'facade' } }] })).toBe(2);
  expect(z(m, 0)[0]).toBeGreaterThanOrEqual(GRAINE_MIN); expect(z(m, 6)).toEqual(z(m, 0)); expect(z(m, 12)[0]).not.toBe(z(m, 0)[0]);
});

it('aucun autre lieu, ni les fenêtres de nuit des palais, n\'entre dans ce calcul', async () => {
  const touches = [];
  for (const cat of ZONES) {
    const p = await lire(cat); if (!p) continue;
    // sur un atlas raccourci (`tronchet`, 1 760 lignes), le décor calculé tomberait à côté des vitres
    if (p.mailles.some(m => VIE_LIEUX.test(m.nom))) { const { l, h } = p.tex.find(t => t.nom === 'facade'); expect([cat.nom, l, h]).toEqual([cat.nom, 1024, 2048]); }
    const avant = p.mailles.map(m => m.att.aFen && empreinte(m.att.aFen.a));
    for (const m of p.mailles) if (m.att.aFen) { let haut = 0; for (let i = 2; i < m.att.aFen.a.length; i += 4) haut = Math.max(haut, m.att.aFen.a[i]); expect(haut, `${cat.nom} ${m.nom}`).toBeLessThan(1.01); }
    semer(p); p.mailles.forEach((m, i) => { if (m.att.aFen && empreinte(m.att.aFen.a) !== avant[i]) touches.push(`${cat.nom}/${m.nom}`); });
  }
  expect(touches.sort()).toEqual(['haussmann/haussmann-murs', 'haussmann/haussmann-murs-dos']);
  for (const p of Object.values(FENETRES)) for (const e of [...Object.values(p.loggia), ...p.pavillons.flatMap(x => Object.values(x))]) expect(e[2]).toBeLessThan(GRAINE_MIN - 1);
}, 60000);

it('le décor vit dans le programme vitré, sans réglage, sans texture et sans carte de plus', () => {
  const s = { uniforms: {}, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; vitrageShader(s, null, [0.22, 1.9]);
  expect(s.fragmentShader.split(VIE_GLSL).length).toBe(2); expect(Object.keys(s.uniforms).sort()).toEqual(['uVi', 'uVj', 'uVk']);
  // le reflet et le jour de chaque fenêtre : écrits par le bloc, lus par l'éclairage, des deux côtés (vitre et tissu)
  const apres = s.fragmentShader.split(VIE_GLSL)[1]; expect(VIE_GLSL).toMatch(/vieJ = mix\( vieJ, /); expect(VIE_GLSL).toMatch(/metalnessFactor = mix\( metalnessFactor, [\d.]+, vieW \* vieK \)/);
  expect(apres).toMatch(/reflectedLight\.indirectSpecular \*= [^;]*\* vieJ\.w;/); expect(apres).toMatch(/reflectedLight\.indirectDiffuse \*= vieJ\.rgb;/);
  expect(VIE_GLSL).not.toMatch(/texture|uniform|varying|discard|#/);
  // les dérivées d'écran ne servent qu'au lissage, hors de toute branche ; la graine n'en dépend pas
  expect(VIE_GLSL.match(/fwidth|dFd[xy]/g)).toEqual(['fwidth']); expect(VIE_GLSL.indexOf('fwidth')).toBeLessThan(VIE_GLSL.indexOf('if ('));
  expect(VIE_GLSL).toContain(`if ( vFenB.x > ${(GRAINE_MIN - 0.5).toFixed(4)} && vMapUv.y > ${(ATLAS.rdc / ATLAS.h).toFixed(4)} &&`);
  // un nom redéclaré ne se voit qu'à l'écran (murs absents) : aucun doublon
  const noms = [...VIE_GLSL.matchAll(/\b(?:float|uint|vec[234]) ([^;]+);/g)].flatMap(m => [...m[1].replace(/\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, '').matchAll(/(?:^|,)\s*(vie\w+)/g)].map(x => x[1]));
  expect(noms.length).toBeGreaterThan(20); expect(new Set(noms).size).toBe(noms.length);
});
