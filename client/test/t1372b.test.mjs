// T1372b : la vie par fenêtre. Graines stables et posées au bon endroit, aucun autre lieu touché, aucun programme de plus.
import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { FENETRES } from '../src/decor/fenetres-nuit';
import { vitrageShader } from '../src/decor/vitrages';
import { ATLAS, GRAINE_MIN, VIE_GLSL, VIE_LIEUX, grainesDeVie } from '../src/decor/vie-fenetres';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { ZONES, nomPaquet } from '../../shared/zones';

const textes = import.meta.glob('../public/zones/*', { query: '?raw', import: 'default' });
const lire = async cat => { const f = textes[`../public/zones/${nomPaquet(cat)}`]; return f ? lirePaquet(await decompresser(deBase64(await f())), cat) : null; };
const semer = p => { let n; const g = grainesDeVie(p.mailles, p.mats); while (!(n = g.next()).done); return n.value; };
const empreinte = (...a) => a.reduce((h, t) => h.update(new Uint8Array(t.buffer, t.byteOffset, t.byteLength)), createHash('sha1')).digest('hex').slice(0, 12);
const z = (m, t) => [0, 1, 2].map(k => m.att.aFen.a[4 * m.idx[t + k] + 2]);

it('Haussmann : une graine par quad, toujours la même, et rien d\'autre de changé dans le lieu', async () => {
  const cat = ZONES.find(c => c.nom === 'haussmann'), p = await lire(cat), temoin = await lire(cat), q = semer(p), murs = p.mailles.filter(m => VIE_LIEUX.test(m.nom));
  expect(murs.map(m => m.nom).sort()).toEqual(['haussmann-murs', 'haussmann-murs-dos']);
  // le semis change si l'on touche à la graine, à l'atlas ou au paquet : à relire avant de le recopier
  expect([q, ...murs.map(m => empreinte(m.att.aFen.a))]).toMatchInlineSnapshot(`
    [
      419,
      "0660805c69f2",
      "5606e15009ae",
    ]
  `);
  let peuples = 0;
  for (const m of murs) for (let t = 0; t < m.idx.length; t += 3) { const [a, b, c] = z(m, t); expect(a === b && b === c, `${m.nom} ${t / 3}`).toBe(true); if (a) { peuples++; expect(a).toBeGreaterThanOrEqual(GRAINE_MIN); } }
  expect(peuples).toBeGreaterThan(1700);
  p.mailles.forEach((m, i) => { const o = temoin.mailles[i]; expect(m.idx.length).toBe(o.idx.length);
    for (const k in m.att) { const a = m.att[k].a.slice(); if (k === 'aFen' && murs.includes(m)) for (let j = 2; j < a.length; j += 4) a[j] = o.att.aFen.a[j]; expect(empreinte(a), `${m.nom} ${k}`).toBe(empreinte(o.att[k].a)); } });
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
    const avant = p.mailles.map(m => m.att.aFen && empreinte(m.att.aFen.a));
    for (const m of p.mailles) if (m.att.aFen) { let haut = 0; for (let i = 2; i < m.att.aFen.a.length; i += 4) haut = Math.max(haut, m.att.aFen.a[i]); expect(haut, `${cat.nom} ${m.nom}`).toBeLessThan(1.01); }
    semer(p); p.mailles.forEach((m, i) => { if (m.att.aFen && empreinte(m.att.aFen.a) !== avant[i]) touches.push(`${cat.nom}/${m.nom}`); });
  }
  expect(touches.sort()).toEqual(['haussmann/haussmann-murs', 'haussmann/haussmann-murs-dos', 'tronchet/loin-haussmann-mur', 'tronchet/loin-haussmann-mur-dos', 'tronchet/loin-haussmann-mur-ombre']);
  for (const p of Object.values(FENETRES)) for (const e of [...Object.values(p.loggia), ...p.pavillons.flatMap(x => Object.values(x))]) expect(e[2]).toBeLessThan(GRAINE_MIN - 1);
}, 60000);

it('le décor vit dans le programme vitré, sans réglage, sans texture et sans carte de plus', () => {
  const s = { uniforms: {}, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; vitrageShader(s, null, [0.22, 1.9]);
  expect(s.fragmentShader.split(VIE_GLSL).length).toBe(2); expect(Object.keys(s.uniforms).sort()).toEqual(['uVi', 'uVj', 'uVk']);
  expect(VIE_GLSL).not.toMatch(/texture|uniform|varying|discard|#/);
  // les dérivées d'écran ne servent qu'au lissage, hors de toute branche ; la graine n'en dépend pas
  expect(VIE_GLSL.match(/fwidth|dFd[xy]/g)).toEqual(['fwidth']); expect(VIE_GLSL.indexOf('fwidth')).toBeLessThan(VIE_GLSL.indexOf('if ('));
  expect(VIE_GLSL).toContain(`if ( vFenB.x > ${(GRAINE_MIN - 0.5).toFixed(4)} && vMapUv.y > ${(ATLAS.rdc / ATLAS.h).toFixed(4)} &&`);
  // un nom redéclaré ne se voit qu'à l'écran (murs absents) : aucun doublon
  const noms = [...VIE_GLSL.matchAll(/\b(?:float|vec[234]) ([^;]+);/g)].flatMap(m => [...m[1].replace(/\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, '').matchAll(/(?:^|,)\s*(vie\w+)/g)].map(x => x[1]));
  expect(noms.length).toBeGreaterThan(20); expect(new Set(noms).size).toBe(noms.length);
});
