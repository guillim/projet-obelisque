// T302, troisième et dernière parties (docs/domaines/zones.md) : dos des baraques à fleurs, fleurs en cartes découpées, nord de
// l'église d'après le relevé (traversées, piste cyclable, voie du parc souterrain, peinture au pli de la feuille de sol), second
// ton de pierre. Lu dans le paquet publié, sans navigateur.
import { describe, expect, it } from 'vitest';
import { rueEtPlace } from './blocs-zone.mjs';
import * as THREE from 'three';
import { peintureMaterial } from '../src/decor/peinture';

const { CAT, paquet } = await rueEtPlace();
const maille = nom => paquet.mailles.find(m => m.nom === nom), mat = nom => paquet.mats.find(m => m.nom === nom);
const MOBILIER = ['royale-mobilier', 'royale-mobilier-no', 'royale-mobilier-ne'], BARAQUES = [[540, 546], [557, 571], [574, 581], [584, 599], [601, 616]];
/** Sommets du mobilier (x, y de la simulation, hauteur) dans une boîte. */
const dans = (x0, x1, y0, y1, z0, z1) => { const r = [];
  for (const nom of MOBILIER) { const P = maille(nom).att.position.a; for (let i = 0; i < P.length; i += 3) if (P[i] > x0 && P[i] < x1 && -P[i + 2] > y0 && -P[i + 2] < y1 && P[i + 1] > z0 && P[i + 1] < z1) r.push([P[i], -P[i + 2], P[i + 1]]); }
  return r; };
const meuble = (genre, x, y) => paquet.vie.mobilier.some(m => m[0] === genre && Math.abs(m[1] - x) < 0.02 && Math.abs(m[2] - y) < 0.02);

describe('T302 : place de la Madeleine, troisième partie', () => {
  it('le dos de chaque baraque à fleurs est garni (baies, tablette, cagettes) et son solide couvre les cagettes', () => {
    for (const [y0, y1] of BARAQUES) {
      // au-delà du mur du fond (x = 44,5) et sous la banne : rien n'y était avant (le toit déborde plus haut, à 2,45 m)
      const dos = dans(44.505, 45.2, y0, y1, 0, 2.0);
      expect(dos.length).toBeGreaterThan(60); expect(dos.some(p => p[2] < 0.35 && p[0] > 44.9)).toBe(true);
      const s = paquet.sim.solides.filter(q => q.tag === 'zone-kiosque' && Math.abs(q.y - (y0 + y1) / 2) < 0.02 && Math.abs(q.hh - (y1 - y0) / 2) < 0.02);
      expect(s.length).toBe(1); expect(s[0].x + s[0].hw).toBeGreaterThan(45.05); expect(s[0].x + s[0].hw).toBeLessThan(45.2);
      for (const p of dos) if (p[2] < 0.7) expect(p[0]).toBeLessThan(s[0].x + s[0].hw);
    }
  });

  // T302 (B652) : colonne des gerbes dans la feuille des platanes (les touffes s'arrêtent à 448 texels de 512)
  const U_GERBES = 448 / 512;
  /** Cartes de fleurs d'un maillage de houppiers : milieu du pied, pied, tête, largeur, variété (0 à 3), couleur du haut. */
  const gerbes = nom => { const m = maille(nom), P = m.att.position.a, U = m.att.uv.a, C = m.att.color.a, r = [];
    for (let i = 0; i < P.length / 3; i += 4) if (Math.min(U[i * 2], U[i * 2 + 2]) > U_GERBES) r.push({ x: (P[i * 3] + P[i * 3 + 3]) / 2, y: -(P[i * 3 + 2] + P[i * 3 + 5]) / 2, z0: P[i * 3 + 1], z1: P[i * 3 + 7],
      l: Math.hypot(P[i * 3 + 3] - P[i * 3], P[i * 3 + 5] - P[i * 3 + 2]), tuile: Math.floor(U[i * 2 + 5] * 4), c: [C[i * 3 + 6], C[i * 3 + 7], C[i * 3 + 8]].map(v => Math.round(v * 20)).join() });
    return r; };
  it('B652 : les fleurs sont des cartes découpées sur la feuille des platanes, plus larges que l\u2019écart des seaux, de quatre variétés', () => {
    const t = paquet.tex.find(q => q.nom === 'feuilles'); expect([t.l, t.h]).toEqual([512, 256]); expect(paquet.tex.length).toBe(12); expect(paquet.mailles.filter(m => !/^(loin|porte)-/.test(m.nom)).length).toBe(24);   // T566 : les trois maillages et textures des commerces
    // aucune carte de fleurs dans la rue ni à l'ouest hors des parterres : les touffes des arbres ne débordent pas sur la colonne des gerbes
    expect(gerbes('royale-platanes').length).toBe(0); expect(gerbes('royale-platanes-no').every(g => g.y < 506 && g.x > -18)).toBe(true);
    const est = gerbes('royale-platanes-ne');
    for (const [y0, y1] of BARAQUES) {
      // devant (vers l'église) : deux gradins de seaux tous les 50 cm, deux cartes croisées par botte ; au dos : tablette et cagettes
      const devant = est.filter(g => g.x > 38.5 && g.x < 40.2 && g.y > y0 && g.y < y1 && g.z0 < 0.9), dos = est.filter(g => g.x > 44.5 && g.x < 45.2 && g.y > y0 && g.y < y1);
      expect(devant.length).toBeGreaterThanOrEqual(Math.floor((y1 - y0 - 0.5) / 0.5) * 2); expect(dos.length).toBeGreaterThanOrEqual(4);
      expect(Math.min(...devant.map(g => g.l))).toBeGreaterThan(0.5); expect(new Set(devant.map(g => Math.round((g.z1 - g.z0) * 100))).size).toBeGreaterThanOrEqual(6);
    }
    const etals = est.filter(g => g.x > 38.5 && g.y > 539);
    expect(new Set(etals.map(g => g.tuile)).size).toBe(4); expect(new Set(etals.map(g => g.c)).size).toBeGreaterThanOrEqual(8);
    // les seaux ne portent plus de cône : au-dessus des seaux du premier gradin (0,22 à 0,5 m), le mobilier n'a plus de sommet devant l'étal
    expect(dans(38.6, 39.45, 558, 570, 0.56, 1.6).length).toBe(0);
    // parterres du palier de l'église : trois gerbes à deux cartes de deux faces par bac, huit bacs par côté
    for (const n of ['royale-platanes-no', 'royale-platanes-ne']) expect(gerbes(n).filter(g => Math.abs(g.x) < 18 && g.y > 503 && g.y < 506).length).toBe(8 * 3 * 2 * 2);
  });
  it('B651 : derrière l\u2019église la peinture lit la feuille de sol comme le sol qui la porte (pli), la piste et la voie de service sont peintes sur la dalle', () => {
    const sh = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>' }, t = new THREE.Texture();
    peintureMaterial(t, t, t).onBeforeCompile(sh, null);
    expect(sh.vertexShader).toContain('float pli = floor( aP.w * 0.5 )'); expect(sh.vertexShader).toContain('position.x + 0.5 * pli +'); expect(sh.vertexShader).toContain('aP.w - 2.0 * pli');
    const P = maille('royale-peinture').att.position.a, A = maille('royale-peinture').att.aP.a; let dedans = 0, piste = 0, voie = 0;
    for (let i = 0; i < P.length / 3; i++) {
      const x = P[i * 3], y = -P[i * 3 + 2], w = A[i * 4 + 3], pli = Math.floor(w / 2) * 0.5; expect([0, 1]).toContain(w - 2 * Math.floor(w / 2));
      // au nord des marches de derrière (y = 625,9) et à moins de 15,5 m de l'axe : décalage d'une demi-largeur vers le dehors
      if (y > 626.5 && Math.abs(x) < 14.9) { expect(Math.abs(pli), `(${x} ; ${y})`).toBe(15.5); if (Math.abs(x) > 2.5) expect(Math.sign(pli)).toBe(Math.sign(x)); dedans++; }
      else if (Math.abs(x) > 16.1 || y < 516) expect(pli, `(${x} ; ${y})`).toBe(0);
      if (P[i * 3 + 1] > 0.1 && x > 3 && x < 27.4 && y > 631 && y < 648.3) piste++;
      if (P[i * 3 + 1] > 0.1 && Math.abs(x + 43.7) < 1.8 && y > 633.9) voie++;
    }
    // traversée de l'axe et ses deux traits cyclables (12 sommets), piste : trois rubans coupés au pli (24 sommets, dont 12 en deçà du
    // pli, 6 d'entre eux à moins de 60 cm de lui et non comptés)
    expect(dedans).toBe(18); expect(piste).toBe(24); expect(voie).toBe(8);
  });
  it('B651 : la voie de service du parc souterrain est une trémie fermée par un solide, hors de tout banc, arceau, arbre ou colonne', () => {
    const s = paquet.sim.solides.filter(q => q.tag === 'zone-kiosque' && Math.abs(q.x + 43.7) < 0.02 && Math.abs(q.y - 625.5) < 0.02);
    expect(s.length).toBe(1); expect([s[0].hw, s[0].hh, s[0].z]).toEqual([1.7, 8.5, 2.6]);
    // parapets à 1 m sur les trois côtés, dalle de couverture ; témoin : rien à cette hauteur dans la voie ouverte au nord de la bouche
    expect(dans(-45.5, -41.9, 616.9, 634.1, 0.95, 1.1).length).toBeGreaterThan(40); expect(dans(-45.1, -42.3, 634.2, 648, 0.3, 3).length).toBe(0);
    // trémie et voie (x de -45,4 à -42 ; y de 617 à 648) : aucun autre solide ne les touche ; le banc de 6 m qui est au sud (y = 612)
    // garde 1,5 m devant son bout
    for (const q of paquet.sim.solides) if (q !== s[0]) expect(Math.abs(q.x + 43.7) < 1.7 + q.hw && Math.abs(q.y - 632.5) < 15.5 + q.hh, `${q.tag} (${q.x} ; ${q.y})`).toBe(false);
    for (const m of paquet.vie.mobilier) if (m[0] === 'banc') expect(Math.abs(m[1] + 43.7) < 4.7 && Math.abs(m[2] - 632.5) < 15.5 + 3 + 1.5, `banc (${m[1]} ; ${m[2]})`).toBe(false);
    expect(meuble('kiosque', -39.6, 641.5)).toBe(true);
  });

  it('B651 (T1022) : au bout de la voie de service la dalle descend à la chaussée par un bateau de granit', () => {
    const P = dans(-45.5, -41.4, 647.9, 648.8, 0, 0.3);
    // le haut du plan au bord de la dalle, son bas 70 cm plus au nord au ras de la chaussée, sur la largeur de la voie
    for (const [y, haut] of [[648, true], [648.7, false]]) {
      const l = P.filter(p => Math.abs(p[1] - y) < 0.01 && (haut ? p[2] > 0.1 : p[2] < 0.03));
      expect(Math.max(...l.map(p => p[0])) - Math.min(...l.map(p => p[0]))).toBeGreaterThan(2.9);
    }
  });

  it('au nord de l\u2019église, ce que le relevé donne : candélabres, feux et potelets des traversées, arceaux, bouche de métro', () => {
    expect(meuble('reverbere', -25.4, 647.1)).toBe(true); expect(meuble('reverbere', 34.4, 647.1)).toBe(true);
    const nord = g => paquet.vie.mobilier.filter(m => m[0] === g && m[2] > 645 && m[2] < 662);
    expect(nord('feu').length).toBe(4); expect(nord('potelet').length).toBe(11);
    // T383 : rien en travers de la rue Tronchet, de l'esplanade à sa porte (les arceaux qui la barraient sont partis)
    expect(dans(-6.9, 6.9, 648.6, 661.9, 0.3, 3).length).toBe(0); expect(paquet.sim.solides.some(s => Math.abs(s.x) < 6.9 + s.hw && s.y + s.hh > 648.6 && s.y - s.hh < 662)).toBe(false);
    for (const m of [...nord('feu'), ...nord('potelet')]) expect(paquet.sim.solides.some(s => Math.abs(s.x - m[1]) < 0.02 && Math.abs(s.y - m[2]) < 0.02)).toBe(true);
    // arceaux et deux-roues : sous 1,1 m, couverts par un solide ; la bouche de métro et son garde-corps
    for (const [x0, x1, y0, y1, n] of [[-41.5, -39.3, 626.3, 635.9, 100], [60.1, 62.3, 620.6, 625.1, 100], [59.3, 61.3, 629.4, 631.4, 7]]) {
      const P = dans(x0, x1, y0, y1, -0.01, 1.12); expect(P.length).toBeGreaterThan(n);
      for (const p of P) expect(paquet.sim.solides.some(s => Math.abs(p[0] - s.x) <= s.hw + 0.02 && Math.abs(p[1] - s.y) <= s.hh + 0.02)).toBe(true);
    }
  });

  it('un second ton de pierre pour des immeubles du nord et de la place : mêmes textures et même base, une autre couleur, pas d\u2019atlas de plus', () => {
    const rapports = [];
    for (const k of ['', '-dos', '-ombre']) {
      const a = mat('z-mur' + k), b = mat('z-mur' + k + '-b');
      expect(b.base).toBe(a.base); expect(b.tex).toEqual(a.tex);
      rapports.push(b.coul.map((v, i) => v / a.coul[i]));
    }
    for (const r of rapports) for (let i = 0; i < 3; i++) { expect(r[i]).toBeCloseTo(rapports[0][i], 3); expect(r[i]).toBeLessThan(0.9); expect(r[i]).toBeGreaterThan(0.6); }
    const tons = ['royale-murs-b', 'royale-murs-dos-b', 'royale-murs-ombre-b'].map(maille), unis = ['royale-murs', 'royale-murs-dos', 'royale-murs-ombre'].map(maille);
    tons.forEach((m, i) => { expect(m.mat).toBe(unis[i].mat + '-b'); expect(Object.keys(m.att).sort()).toEqual(Object.keys(unis[i].att).sort()); });
    // la rue au sud du carrefour garde son ordonnance d'un seul ton ; le second ton reste minoritaire
    for (const m of tons) { const P = m.att.position.a; for (let i = 2; i < P.length; i += 3) expect(-P[i]).toBeGreaterThan(360); }
    const part = tons.reduce((n, m) => n + m.tri, 0) / [...tons, ...unis].reduce((n, m) => n + m.tri, 0);
    expect(part).toBeGreaterThan(0.08); expect(part).toBeLessThan(0.45);
    expect(paquet.tex.filter(t => t.nom.startsWith('facade')).length).toBe(2); expect(paquet.mailles.length).toBeLessThanOrEqual(40);
  });
});
