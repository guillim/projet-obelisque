// T559 (docs/lieux/opera.md) : le boulevard Haussmann, un lieu coupé en deux entre Le Primetemps et les Galeries Lafayotte. Lu dans les paquets publiés, sans navigateur.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { ZONES } from '@shared/zones';
import { EXCEPTIONS } from './lieu/exceptions.mjs';
import { boulevard } from './blocs-zone.mjs';
import { sol } from './lieu/raccord.mjs';
import { charger, lignee, preparer } from './lieu/index.mjs';

const { paquet, ouest, est } = await boulevard(), P = est.cat;
/** Point du jeu à `s` m après la porte (vers l'est) et `t` m à droite de l'axe ; et l'inverse. */
const jeu = (t, s) => [P.x + P.nx * s + P.ny * t, P.y + P.ny * s - P.nx * t];
const local = (x, y) => { const a = x - P.x, b = y - P.y; return [a * P.ny - b * P.nx, a * P.nx + b * P.ny]; };
const lot = (p, f) => p.mailles.filter(m => !m.modele && f(m.nom));
/** Les triangles de maillages : positions, couleurs, matériau ; `d` décale en x. */
function triangles(ms, d = 0) {
  const r = [];
  for (const m of ms) { const A = m.att.position.a, C = m.att.color?.a, s = i => [A[i * 3] + d, A[i * 3 + 1], A[i * 3 + 2], ...(C ? [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]] : [])]; for (let i = 0; i < m.idx.length; i += 3) r.push({ mat: m.mat, v: [m.idx[i], m.idx[i + 1], m.idx[i + 2]].map(s) }); }
  return r;
}
const milieu = t => [0, 1, 2].map(k => (t.v[0][k] + t.v[1][k] + t.v[2][k]) / 3), abscisse = t => { const [x, , z] = milieu(t); return local(x, -z); };
/** Triangles de `a` sans jumeau dans `b`, à 1 cm près ; `teinte` : l'écart de couleur admis. */
function manquants(a, b, teinte = Infinity) {
  const G = new Map(), cle = c => c.join(); for (const t of b) { const k = cle(milieu(t).map(c => Math.floor(c * 5))); G.has(k) ? G.get(k).push(t) : G.set(k, [t]); }
  const jumeau = (t, u) => [0, 1, 2].some(d => t.v.every((s, i) => s.every((c, k) => u.v[(i + d) % 3][k] === undefined || Math.abs(c - u.v[(i + d) % 3][k]) < (k < 3 ? 0.012 : teinte))));
  return a.filter(t => { const m = milieu(t); for (let q = 0; q < 8; q++) if (G.get(cle(m.map((c, k) => Math.floor(c * 5 + (q >> k & 1 ? 0.06 : -0.06)))))?.some(u => jumeau(t, u))) return false; return true; });
}
const MURS = /-(mur|murs|mur-dos|murs-dos|magasin|magasins|magasin-soleil)$/;

describe('T559 : le boulevard et l’Opéra', () => {
  it('chaîne : tronchet, haussmann, opera ; protocole du serveur en place, porte loin de toutes les autres', () => {
    expect([P.parent, P.proto, P.porte]).toEqual(['haussmann', ouest.cat.proto, -2]);
    for (const z of ZONES) if (z !== P && ['haussmann', 'havre', 'augustin', 'tronchet'].includes(z.nom)) expect(Math.hypot(z.x - P.x, z.y - P.y), z.nom).toBeGreaterThan(210);
  });
  it('rien de perdu du lieu d’avant (v12) : solides, arbres, mobilier, voitures garées, vélos, compte par compte', () => {
    // T570 : deux terrasses inventées de moins (2 meubles, 2 solides)
    // T625 : le bras de la rue Scribe (écarts mesurés sur le paquet : solides +3, dont bornes +2, potelets +0, feux +0, réverbères +0, corbeilles +0) : ses barrières de bord en plus, celles de la bouche et les solides passés chez `garnier` en moins ; T651 : la borne plantée au milieu de la chaussée, au bout fermé d'avant, s'en va, la rue La Fayette s'y ouvre (1 solide)
    // T729 : le potelet du coin ouest de la rue Scribe (1 solide) ; T710 : cinq bornes au pied des pans coupés d'`opera` (5 solides, 5 meubles)
    // T991 : le kiosque du carrefour La Fayette, bâti jusque-là comme un immeuble (1 solide, 1 meuble) ; `haussmann` rebâti pour la feuille du sol commune : deux potelets de moins, (-80 ; 1010) et (37 ; 1040)
    expect([paquet.sim.solides.length, paquet.inst[0].poses.length / 5, paquet.vie.mobilier.length, paquet.vie.garees.length, paquet.vie.velos.length]).toEqual([278, 78, 143, 44, 6]);
    const compte = tag => paquet.sim.solides.filter(s => s.tag === tag).length;
    expect(['arbre', 'borne', 'potelet', 'feu', 'reverbere', 'terrasse', 'corbeille', 'kiosque'].map(k => compte(`zone-${k}`))).toEqual([74, 85, 51, 14, 37, 0, 15, 2]);
  });
  it('un magasin n’est jamais coupé : ceux de l’ouest finissent avant la porte, ceux de l’est commencent après', () => {
    const s = p => triangles(lot(p, n => /-magasins$/.test(n) && !/^(loin|repli)-/.test(n))).map(t => abscisse(t)[1]);
    expect(Math.max(...s(ouest.paquet))).toBeLessThan(14); expect(Math.min(...s(est.paquet))).toBeGreaterThan(-3.5);
    // la porte tombe dans un vide des grands magasins d'au moins 10 m, du côté nord
    const nord = triangles(lot(paquet, n => /-magasins$/.test(n))).map(abscisse).filter(([t]) => t < -10).map(q => q[1]); expect(nord.filter(q => q > -20 && q < 10)).toEqual([]);
  });
  it('au sol, même hauteur, même matière et même feuille des deux côtés, porte ouverte ou fermée ; aucun sol sous l’autre (témoin : le trottoir n’est pas à la hauteur de la chaussée)', () => {
    const O = ouest.paquet, E = est.paquet, lire = (p, noms, t, s) => sol(p, noms, ...jeu(t, s)); let n = 0;
    for (let t = -13; t <= 13; t += 0.5) for (const [p, noms, s, q, vrais] of [[E, ['opera-sol'], 0.1, O, ['haussmann-sol']], [O, ['loin-opera-sol'], 0.1, O, ['haussmann-sol']], [E, ['repli-sol'], -0.1, E, ['opera-sol']]]) {
      const a = lire(p, noms, t, s), b = lire(q, vrais, t, -s); if (Math.abs(Math.abs(t) - 7.5) < 1.6) continue;
      expect(a, `${noms} ${t}`).toBeTruthy(); expect(b, `${vrais} ${t}`).toBeTruthy(); expect(a.h, `${noms} ${t}`).toBeCloseTo(b.h, 2); n++;
    }
    expect(n).toBeGreaterThan(100); expect(Math.abs(lire(O, ['haussmann-sol'], 12, -0.1).h - lire(O, ['haussmann-sol'], 0, -0.1).h)).toBeGreaterThan(0.08);
    for (let t = -12; t <= 12; t++) { expect(lire(O, ['haussmann-sol'], t, 0.3), `${t}`).toBeNull(); expect(lire(E, ['opera-sol'], t, -0.3), `${t}`).toBeNull(); }
    // T710 : `haussmann` n'est pas rebâti : 15 octets du sol (sur 1,2 million) changent au pied de poteaux déplacés, à plus de 80 m de la porte
    for (const k of ['sol', 'sol-c', 'sol-m', 'facade', 'facade-m', 'feuilles']) { const [a, b] = [O, E].map(p => p.tex.find(q => q.nom === k)); if (k.startsWith('facade')) continue; expect(a.data.length, k).toBe(b.data.length); expect(a.data.reduce((d, v, j) => d + (v !== b.data[j]), 0), k).toBeLessThanOrEqual(k === 'sol' ? 15 : 0); }
  });
  it('chaque vue lointaine est faite des vrais triangles de l’autre lieu, à la même place (témoin : décalés de 5 cm, non)', () => {
    for (const [ici, prefixe, la, min] of [[ouest.paquet, 'loin-opera-', est.paquet, 1500], [est.paquet, 'repli-', ouest.paquet, 2500]]) {
      const vrais = triangles(lot(la, n => !/^(loin-opera|repli-|porte)/.test(n) || /^loin-(havre|augustin)|^repli-(murs|murs-dos)$/.test(n))), f = n => n.startsWith(prefixe) && MURS.test(n), v = triangles(lot(ici, f));
      expect(v.length, prefixe).toBeGreaterThan(min); expect(manquants(v, vrais).length / v.length, prefixe).toBeLessThan(0.01);
      expect(manquants(triangles(lot(ici, f), 0.05), vrais).length / v.length, prefixe).toBeGreaterThan(0.8);
    }
  });
  // T1270 : l'immeuble du nord est dessiné par les deux lieux ; sali d'un seul côté (v24 et v19), il avait deux teintes l'une dans l'autre
  it('l’immeuble de la porte, dessiné deux fois, a les mêmes couleurs, lit les mêmes points de l’atlas, et l’atlas y est le même', () => {
    const O = ouest.paquet, E = est.paquet, VIDE = [[1168, 1200], [1272, 1396], [1496, 1576]], cle = v => v.map(c => Math.round(c * 100)).join();
    // les rangs ôtés de l'atlas d'`opera` (`partage.VIDE`), remis
    const plein = v => { let r = v * E.tex.find(q => q.nom === 'facade').h; for (const [b, h] of VIDE) if (r > b) r += h - b; return r; };
    const coins = (p, est_) => { const M = new Map(); for (const m of p.mailles) { if (m.modele || !/^(z-mur(?!-opera)|vcFlat)/.test(m.mat) || /^(loin|repli|porte)/.test(m.nom)) continue;
      const P = m.att.position.a, C = m.att.color?.a, U = /^z-mur/.test(m.mat) ? m.att.uv.a : null, s = i => [cle([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), i];
      for (let i = 0; i < m.idx.length; i += 3) { const c = [m.idx[i], m.idx[i + 1], m.idx[i + 2]].map(s).sort((x, y) => (x[0] < y[0] ? -1 : 1)), k = `${U ? 'mur' : 'volume'} ${c.map(q => q[0]).join(' ')}`;
        const v = c.map(([, j]) => ({ c: C ? [C[j * 3], C[j * 3 + 1], C[j * 3 + 2]] : [], u: U ? [U[j * 2] * 1024, est_ ? plein(U[j * 2 + 1]) : U[j * 2 + 1] * 2048] : [] })); M.has(k) ? M.get(k).push(v) : M.set(k, [v]); } }
    return M; };
    const A = coins(O, false), B = coins(E, true), pres = (a, b, d) => a.every((c, i) => Math.abs(c - b[i]) <= d); let n = 0, teinte = 0, points = 0; const lus = [];
    for (const [k, l] of B) for (const v of A.has(k) ? l : []) { n++; if (k.startsWith('mur')) lus.push(...v.map(q => q.u[1]));
      if (!A.get(k).some(w => w.every((q, i) => pres(q.c, v[i].c, 0.01)))) teinte++; if (!A.get(k).some(w => w.every((q, i) => pres(q.u, v[i].u, 0.6)))) points++; }
    expect(n).toBeGreaterThan(450); expect([teinte, points]).toEqual([0, 0]);
    // des pieds de mur éclaboussés en font partie ; hors des rangs ôtés, le masque est le même octet pour octet, et les deux atlas sont salis (les pixels : `lieu-raccord-avant.test.mjs`)
    expect(lus.some(r => r > 1206 && r < 1265)).toBe(true);
    const mo = O.tex.find(q => q.nom === 'facade-m'), me = E.tex.find(q => q.nom === 'facade-m'), pas = mo.l * mo.c; let j = 0, faux = 0;
    for (let r = 0; r < mo.h; r++) { if (VIDE.some(([b, h]) => r >= b / 4 && r < h / 4)) continue; for (let i = 0; i < pas; i++) if (mo.data[r * pas + i] !== me.data[j * pas + i]) faux++; j++; }
    expect([j, faux]).toEqual([me.h, 0]);
  });
  // T1270 : l'atlas des grands magasins est repeint pour `opera` ; resté propre dans la v20 relue, le magasin changeait de teinte à la porte
  it('les grands magasins dessinés dans les deux lieux ont la même matière, et leur atlas n’est pas resté propre d’un seul côté (les pixels : `lieu-raccord-avant.test.mjs`)', () => {
    const O = ouest.paquet, E = est.paquet, mat = p => p.mats.find(q => q.nom === 'z-magasin'), sha = p => createHash('sha1').update(p.tex.find(q => q.nom === 'magasins').data).digest('hex').slice(0, 10);
    const m = (p, f) => triangles(p.mailles.filter(q => !q.modele && /^z-magasin/.test(q.mat) && f(q.nom)));
    const replis = m(E, n => n.startsWith('repli-')), loin = m(O, n => n.startsWith('loin-opera-'));
    expect(replis.length).toBeGreaterThan(1000); expect(loin.length).toBeGreaterThan(50);
    expect(manquants(replis, m(O, n => !n.startsWith('loin-'))).length / replis.length).toBeLessThan(0.01); expect(manquants(loin, m(E, n => !n.startsWith('repli-'))).length / loin.length).toBeLessThan(0.01);
    expect(mat(E)).toEqual(mat(O));
    // les deux images salies, relues à l'œil (T1291, B1682) : une image propre, laquelle que ce soit, est refusée
    expect([sha(O), sha(E)]).toEqual(['7b90bb479e', 'f287998b34']);
  });
  it('les feuilles vues au loin sont celles de l’autre lieu, mêmes triangles et même matière : rien ne saute à l’ouverture', () => {
    const f = p => triangles(lot(p, n => /-platanes$/.test(n))), O = f(ouest.paquet), E = f(est.paquet), m = p => p.mats.find(q => q.nom === 'z-feuilles');
    const loin = O.filter(t => abscisse(t)[1] > 12), repli = E.filter(t => abscisse(t)[1] < -12 && abscisse(t)[1] > -200);
    expect(loin.length).toBeGreaterThan(50); expect(repli.length).toBeGreaterThan(50); expect(manquants(loin, E, 0.02).length).toBe(0); expect(manquants(repli, O, 0.02).length).toBe(0); expect(m(ouest.paquet)).toEqual(m(est.paquet));
  });
  it('on marche d’un lieu à l’autre et jusqu’au bout est (témoin : derrière un front, non)', () => {
    const o = preparer(ouest.cat, ouest.paquet), e = preparer(est.cat, est.paquet), en = (k, x, y) => k.g[k.G.c(x, y)];
    for (const t of [-11, -3, 0, 5, 11]) { expect(en(o, ...jeu(t, -1)), `ouest ${t}`).toBe(2); expect(en(e, ...jeu(t, 1)), `est ${t}`).toBe(2); }
    for (const [x, y] of [[285, 1092], [405, 1124]]) expect(en(e, x, y), `${x} ; ${y}`).toBe(2);
    expect(en(e, 425, 1130)).not.toBe(2); expect(en(e, ...jeu(25, 60))).not.toBe(2);
  });
  it('de la place dans chacun pour la suite : les chiffres de la coupe', () => {
    // [triangles, appels, Mio de texture, octets] à garder libres : à l'est, un peu de marge (T569 y a mis le siège de banque, la Maison et ses commerces) ; à l'ouest, ce que ses commerces ont laissé (T570 : 5 288 triangles, 1 appel, 0,1 Mio, 155 ko)
    // T960 : 220 ko libres à l'est au lieu de 300, la vue lointaine de la rue La Fayette en a pris 76
    for (const [z, b] of [[est, [6000, 4, 0.5, 220e3]], [ouest, [3000, 1, 0.05, 100e3]]]) {
      const p = z.paquet, tri = p.mailles.reduce((t, m) => t + (m.modele ? 0 : m.tri), 0), appels = p.mailles.filter(m => !m.modele).length;
      expect(tri + b[0], z.cat.nom).toBeLessThan(60000); expect(appels + b[1], z.cat.nom).toBeLessThanOrEqual(40); expect(p.gpu / 1048576 + b[2], z.cat.nom).toBeLessThanOrEqual(24); expect(p.octets + b[3], z.cat.nom).toBeLessThan(2097152);
    }
    expect(EXCEPTIONS.some(e => /^budget/.test(e.regle) && ['haussmann', 'opera'].includes(e.zone))).toBe(false);
  });
});
