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
  it('écorce (étapes 3 à 5) : plaques gris-brun entre de longues fissures d\'un seul tenant, ondulées et inégales, sans décrochement horizontal', () => {
    const m = paquet.mailles.find(q => q.nom === 'tronc'), P = m.att.position.a, C = m.att.color.a, lum = k => 0.2126 * C[k * 3] + 0.7152 * C[k * 3 + 1] + 0.0722 * C[k * 3 + 2];
    // faces du fût (sous 3,8 m), posées plaque puis fissure : [bas gauche, bas droit, haut droit, haut gauche]
    const faces = []; for (let i = 0; i + 5 < m.idx.length; i += 6) { const q = [m.idx[i], m.idx[i + 1], m.idx[i + 2], m.idx[i + 5]]; if (q.every(k => P[k * 3 + 1] <= 3.81) && q[1] === q[0] + 1) faces.push(q); }
    const large = q => Math.hypot(P[q[1] * 3] - P[q[0] * 3], P[q[1] * 3 + 2] - P[q[0] * 3 + 2]), ton = q => q.reduce((a, k) => a + lum(k), 0) / 4, moy = l => l.reduce((a, v) => a + v, 0) / l.length;
    const plaq = faces.filter((_q, i) => i % 2 === 0), fiss = faces.filter((_q, i) => i % 2 === 1), mi = l => l.filter(q => P[q[0] * 3 + 1] > 0.9 && P[q[0] * 3 + 1] < 2.4);
    expect(fiss.length).toBe(plaq.length); expect(mi(fiss).length).toBeGreaterThanOrEqual(16); expect(moy(mi(fiss).map(large))).toBeLessThan(0.5 * moy(mi(plaq).map(large)));
    // contraste adouci : la fissure entre 0,55 et 0,8 de la plaque (0,48 mesuré sur les paquets v12 et v13, où elle se lisait comme une fente)
    const k = moy(mi(fiss).map(ton)) / moy(mi(plaq).map(ton)); expect(k).toBeGreaterThan(0.55); expect(k).toBeLessThan(0.8);
    // bord net : aucun sommet commun à une plaque et à une fissure ; d'un seul tenant : chaque face repart des deux sommets du haut de celle
    // du dessous (aucun décrochement d'un anneau à l'autre : sur le paquet v13, aucun sommet n'était partagé et les plaques étaient décalées)
    const sp = new Set(plaq.flat()), sf = new Set(fiss.flat()); for (const v of sf) expect(sp.has(v)).toBe(false);
    const hauts = new Set(faces.map(q => q[3] + ':' + q[2])); let suites = 0; for (const q of faces) if (P[q[0] * 3 + 1] > 0.01) { expect(hauts.has(q[0] + ':' + q[1])).toBe(true); suites++; }
    expect(suites).toBeGreaterThan(faces.length / 2);
    // ondulées et inégales : à 1,6 m, les plaques n'ont pas la même largeur (écart type de plus de 15 % de la moyenne) ; de 1 m à 2,3 m, les
    // fissures ne tournent pas toutes du même angle (étendue de plus de 0,05 rad)
    const a16 = plaq.filter(q => Math.abs(P[q[0] * 3 + 1] - 1.6) < 0.01).map(large), mo = moy(a16); expect(a16.length).toBeGreaterThanOrEqual(6); expect(Math.sqrt(moy(a16.map(v => (v - mo) ** 2))) / mo).toBeGreaterThan(0.15);
    const centre = z => { const l = []; for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i + 1] - z) < 0.01) l.push(i); return [moy(l.map(i => P[i])), moy(l.map(i => P[i + 2]))]; }, angle = (v, c) => Math.atan2(P[v * 3 + 2] - c[1], P[v * 3] - c[0]);
    const c1 = centre(1.0), c2 = centre(2.3), bas = fiss.filter(q => Math.abs(P[q[0] * 3 + 1] - 1.0) < 0.01), tourne = bas.map(q => { let v = q; for (let n = 0; n < 2; n++) v = fiss.find(x => x[0] === v[3] && x[1] === v[2]); const d = angle(v[0], c2) - angle(q[0], c1); return Math.atan2(Math.sin(d), Math.cos(d)); });
    expect(Math.max(...tourne) - Math.min(...tourne)).toBeGreaterThan(0.05);
    // gris-brun : rouge sur bleu de 1,44 (1,79 avant, la teinte d'argile de la revue) ; le niveau moyen a la clarté du proche à 15 % près
    const teinte = n => { const c = paquet.mailles.find(q => q.nom === n).att.color.a; let r = 0, b = 0; for (let k = 0; k < c.length; k += 3) { r += c[k]; b += c[k + 2]; } return r / b; };
    for (const n of ['tronc', 'tronc-moyen', 'tronc-loin']) { expect(teinte(n), n).toBeLessThan(1.55); expect(teinte(n), n).toBeGreaterThan(1.3); }
    const clarte = n => { const q = paquet.mailles.find(x => x.nom === n), p = q.att.position.a, c = q.att.color.a; let s = 0, k = 0; for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 0.6 && p[i + 1] < 2.8) { s += 0.2126 * c[i] + 0.7152 * c[i + 1] + 0.0722 * c[i + 2]; k++; } return s / k; };
    expect(Math.abs(clarte('tronc-moyen') / clarte('tronc') - 1)).toBeLessThan(0.15); expect(m.tri).toBeLessThanOrEqual(256);
  });
  it('étape 4, bout est : l\'axe ouvert entre deux lignes d\'ifs taillés, massifs fleuris des deux côtés sur deux rangs', () => {
    const F = paquet.mailles.filter(m => m.mat === 'z-ajoure').flatMap(m => { const P = m.att.position.a, r = []; for (let i = 0; i < P.length; i += 3) if (P[i] > 588) r.push([P[i], -P[i + 2], P[i + 1]]); return r; });
    // plus de caisse en travers de l'axe ; rien de plus haut qu'un genou entre les deux lignes d'ifs
    expect(solides('zone-caisse').filter(c => c.x > 560)).toEqual([]); expect(F.filter(p => Math.abs(p[1]) < 4.5 && p[2] > 0.5)).toEqual([]);
    // six ifs (leur cime à 2,5 m), hors de l'aire et au-delà de la caméra d'un joueur dos à la clôture, à plus de 6 m de l'axe
    const cimes = F.filter(p => Math.abs(p[2] - 2.5) < 0.01), ifs = new Set(cimes.map(p => Math.round(p[0] / 2) + ':' + Math.sign(p[1]))); expect(ifs.size).toBe(6);
    for (const p of cimes) { expect(Math.abs(p[1])).toBeGreaterThan(6); expect(p[0]).toBeGreaterThan(590 + 6); }
    // massifs : un liseré (0,6 m) et un rang plus haut (1,05 m) au nord comme au sud ; sur le paquet v12 le sud n'avait rien
    for (const sg of [-1, 1]) for (const h of [0.6, 1.05]) expect(F.filter(p => p[1] * sg > 11 && p[0] < 612.1 && Math.abs(p[2] - h) < 0.01).length, `côté ${sg}, ${h} m`).toBeGreaterThanOrEqual(8);
  });
});
