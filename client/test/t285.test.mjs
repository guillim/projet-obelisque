// T285 (docs/domaines/zones.md) : finitions du jardin des Tuileries. Lu dans le paquet publié, sans navigateur.
import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ZONES, nomPaquet } from '../../shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { fermerZone, GRILLE, ouvrirZone, stepClosures } from '../../shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '../../shared/walker';

const CAT = ZONES.find(z => z.nom === 'tuileries'), texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const tex = nom => paquet.tex.find(t => t.nom === nom);
const solides = tag => paquet.sim.solides.filter(s => s.tag === tag);
/** Luminance (canal 0) ou couverture d'ombre (canal 1) de la feuille de sol au point (x, y) de la simulation. */
const sol = (x, y, k) => { const t = tex('sol'); return t.data[(Math.floor((x - 100) / 533 * t.h) * t.l + Math.floor((y + 165) / 330 * t.l)) * 2 + k]; };
/** Jeunes arbres de la Grande Allée : les copies de l'arbre de la place sur les deux rangs de l'axe, (x, y) de la simulation. */
const jeunes = () => { const p = paquet.inst.find(i => i.nom === 'arbres-pres').poses, r = []; for (let k = 0; k < p.length; k += 5) if (p[k] > 295 && Math.abs(p[k + 2]) < 11.5) r.push([p[k], -p[k + 2]]); return r; };
const pas = s => { for (let i = 0; i < s * 60; i++) stepClosures([], 1 / 60); };
afterEach(() => { fermerZone(CAT.nom, -1); GRILLE.min = 0; pas(2); });

describe('jardin des Tuileries, finitions (T285)', () => {
  it('étape 1, place faite dans le paquet : teinte du sol par paliers de 3 autour du neutre, feuillage à 1/64 m et tons à 1/64', () => {
    const c = tex('sol-c'), restes = new Set(); for (const v of c.data) restes.add((v - 128 + 3 * 100) % 3);
    expect([...restes]).toEqual([0]);
    // la teinte vit encore : au moins 8 valeurs par canal (sable blond, sable usé, herbe, terre, ombre chaude)
    for (const k of [0, 1]) { const vals = new Set(); for (let i = k; i < c.data.length; i += 2) vals.add(c.data[i]); expect(vals.size, `canal ${k}`).toBeGreaterThanOrEqual(8); }
    const feuilles = paquet.mailles.filter(m => m.mat === 'z-ajoure'); expect(feuilles.length).toBeGreaterThanOrEqual(2);
    const rond = (a, pas) => a.every(v => Math.abs(v * pas - Math.round(v * pas)) < 1e-4);
    for (const m of feuilles) { expect(rond(m.att.position.a, 64), m.nom).toBe(true); expect(rond(m.att.color.a, 64), m.nom).toBe(true); expect(rond(m.att.uv.a, 2048), m.nom).toBe(true); }
    // témoin : la pierre, qui reste à 1/512 m, n'est pas ronde à 1/64
    expect(rond(paquet.mailles.find(m => m.nom === 'tuileries-pierre').att.position.a, 64)).toBe(false);
  });
  it('étape 2, Grande Allée et creux du fer à cheval meublés : sièges par grappes des deux côtés, orangers en ligne, lisses des jeunes arbres', () => {
    // mesuré sur le paquet v10 puis v11 : 29 puis une centaine de sièges dans l'allée, 59 m puis moins de 40 m sans siège de chaque côté ; 0 puis 17 dans le creux
    const ch = solides('zone-chaise'), al = ch.filter(c => c.x > 302 && c.x < 585 && Math.abs(c.y) < 13.6), creux = ch.filter(c => c.x > 146 && c.x < 195 && Math.abs(c.y) < 28);
    for (const sg of [-1, 1]) { const xs = [302, ...al.filter(c => c.y * sg > 0).map(c => c.x).sort((a, b) => a - b), 585]; expect(Math.max(...xs.slice(1).map((x, i) => x - xs[i])), `côté ${sg}`).toBeLessThan(40); }
    expect(creux.length).toBeGreaterThanOrEqual(10);
    // l'axe reste libre : aucun siège à moins de 4 m de lui dans l'allée
    expect(al.filter(c => Math.abs(c.y) < 4).length).toBe(0);
    // orangers : de chaque côté de l'axe, une ligne de la grille au bassin, 10 m au plus entre deux caisses, chacune sous sa tête de feuilles
    const F = paquet.mailles.filter(m => m.mat === 'z-ajoure').flatMap(m => { const P = m.att.position.a, r = []; for (let i = 0; i < P.length; i += 3) if (P[i] < 215 && P[i + 1] > 2) r.push([P[i], -P[i + 2]]); return r; });
    for (const sg of [-1, 1]) { const l = solides('zone-caisse').filter(c => Math.abs(c.y - sg * 11.5) < 0.1 && c.x > 140 && c.x < 210).sort((a, b) => a.x - b.x); expect(l.length).toBeGreaterThanOrEqual(6);
      for (let i = 1; i < l.length; i++) expect(l[i].x - l[i - 1].x).toBeLessThan(10.01);
      for (const c of l) expect(F.some(p => Math.hypot(p[0] - c.x, p[1] - c.y) < 1), `tête en ${c.x}`).toBe(true); }
    // lisses : chaque jeune arbre a la sienne (cadre de planches cuit dans le mobilier, haut de 0,45 m, à 1 m de l'axe du tronc) et son solide ; aucun siège dedans
    const J = jeunes(), L = solides('zone-arceaux').filter(c => c.hw === 1.02 && c.hh === 1.02); expect(J.length).toBeGreaterThan(80); expect(L.length).toBe(J.length);
    const M = paquet.mailles.filter(m => m.nom.startsWith('tuileries-mobilier')).flatMap(m => { const P = m.att.position.a, r = []; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 1] - 0.45) < 0.005 && Math.abs(P[i + 2]) < 12) r.push([P[i], -P[i + 2]]); return r; });
    for (const [x, y] of J) { expect(L.some(c => Math.hypot(c.x - x, c.y - y) < 0.02), `solide en ${x}`).toBe(true);
      expect(M.filter(p => Math.max(Math.abs(p[0] - x), Math.abs(p[1] - y)) < 1.03 && Math.max(Math.abs(p[0] - x), Math.abs(p[1] - y)) > 0.95).length, `bois en ${x}`).toBeGreaterThanOrEqual(16);
      expect(ch.some(c => Math.abs(c.x - x) < 1.3 && Math.abs(c.y - y) < 1.3)).toBe(false); }
  });
  it('étape 2, on ne traverse pas une lisse : arrêt à 1 m du tronc, témoin sans le solide', () => {
    const [x, y] = jeunes().find(j => j[1] > 0 && j[0] > 400), marche = () => { const w = makeWalker(x, y - 5, Math.PI / 2); for (let i = 0; i < 6 * 60; i++) stepWalker(w, 0, 1, DEFAULT_WALKER, [], 1 / 60); return w; };
    ouvrirZone(paquet.sim, -1); pas(1.5); const a = marche(); expect(a.y).toBeLessThan(y - 1.02 - WALKER_R + 0.05); expect(a.y).toBeGreaterThan(y - 1.02 - WALKER_R - 0.3);
    fermerZone(CAT.nom, -1); pas(2);
    ouvrirZone({ ...paquet.sim, solides: paquet.sim.solides.filter(s => s.tag !== 'zone-arceaux') }, -1); pas(1.5); const b = marche(); expect(b.y).toBeGreaterThan(y - 0.16 - WALKER_R - 0.3);
  });
  it('étape 2, sable marché dans le sens de l\'allée : la luminance change deux fois plus en travers que le long (1,31 sur v10, 2,11 mesuré)', () => {
    let le = 0, tr = 0; for (let x = 330; x < 560; x += 0.7) for (let y = -2.5; y < 2.5; y += 0.66) { le += Math.abs(sol(x + 1.4, y, 0) - sol(x, y, 0)); tr += Math.abs(sol(x, y + 1.4, 0) - sol(x, y, 0)); }
    expect(tr / le).toBeGreaterThan(1.7);
  });
});
