// T1229 : la règle des réactions entre PNJ (shared/comportements/reactions-entre.ts), ligne par ligne, repos, plafond, aucun objet créé.
import { describe, expect, it } from 'vitest';
import * as E from '@shared/comportements/reactions-entre';
import * as R from '@shared/comportements/reactions';
import * as G from '@shared/comportements/reaction-genres';
import { C_GARDE, C_ORDINAIRE } from '@shared/comportements/memoire';
import { objets } from './jauge-alloc';

const DT = 1 / 60;
function membre(x: number, y: number, h: number, v: number, nuance = R.N_PRESSE, o: Partial<E.Membre> = {}): E.Membre {
  return Object.assign(R.makeSujet(), { x, y, h, v, nuance, caractere: C_ORDINAIRE, garde: false, grp: -1, la: true, libre: true, regarde: false, px: 0, py: 0 }, o);
}
/** Fait marcher les gens s secondes et rend, par personne, les genres commencés. */
function jouer(gens: E.Membre[], secondes: number, etat = E.makeEntre(gens.length), tous = gens.map((_, i) => R.makeReac(i))) {
  const vus = gens.map(() => [] as number[]), avant = gens.map(() => ({ g: 0, t: 0 }));
  let pire = 0;
  for (let n = 0; n < secondes * 60; n++) {
    let soc = 0;
    gens.forEach((p, i) => {
      const k = tous[i]; p.x += Math.cos(p.h) * p.v * DT; p.y += Math.sin(p.h) * p.v * DT;
      if (k.genre && (k.t += DT) >= k.d) k.genre = 0;
    });
    E.pasEntre(etat, tous, gens, DT);
    gens.forEach((_, i) => { const k = tous[i]; if (k.genre && (k.genre !== avant[i].g || k.t < avant[i].t)) vus[i].push(k.genre); avant[i].g = k.genre; avant[i].t = k.t; if (k.genre && R.social(k.genre)) soc++; });
    pire = Math.max(pire, soc);
  }
  return { vus, pire, etat, tous };
}
/** Deux passants qui se croisent à `ecart` m de côté. */
const croisement = (ecart: number, a = R.N_PRESSE, b = R.N_PRESSE) => [membre(-2, 0, 0, 1.3, a), membre(2, ecart, Math.PI, 1.3, b)];

describe('trajets qui se frôlent', () => {
  it('épaules effacées tous les deux, tournées l\'un vers l\'autre ; à 1,5 m de côté, rien', () => {
    const r = jouer(croisement(0.8), 3);
    expect(r.vus).toEqual([[G.REAC_EPAULE], [G.REAC_EPAULE]]);
    expect(Math.abs(Math.cos(r.tous[0].vers))).toBeGreaterThan(0.8);
    expect(jouer(croisement(1.5), 3).vus).toEqual([[], []]);
  });
  it('qui est à l\'arrêt ne s\'efface pas ; deux d\'un même groupe ou hors de vue : rien', () => {
    expect(jouer([membre(-2, 0, 0, 1.3), membre(0, 0.8, 0, 0)], 3).vus).toEqual([[G.REAC_EPAULE], []]);
    const g = croisement(0.8); g[0].grp = g[1].grp = 4;
    expect(jouer(g, 3).vus).toEqual([[], []]);
    const loin = croisement(0.8); loin[0].la = loin[1].la = false;
    expect(jouer(loin, 3).vus).toEqual([[], []]);
  });
  it('la même paire ne recommence pas avant son repos (témoin : après, elle recommence)', () => {
    const etat = E.makeEntre(2), tous = [R.makeReac(0), R.makeReac(1)];
    expect(jouer(croisement(0.8), 3, etat, tous).vus).toEqual([[G.REAC_EPAULE], [G.REAC_EPAULE]]);
    etat.repos.fill(0);
    expect(jouer(croisement(0.8), 3, etat, tous).vus).toEqual([[], []]);
    etat.t += E.PAIRE_S; etat.repos.fill(0);
    expect(jouer(croisement(0.8), 3, etat, tous).vus).toEqual([[G.REAC_EPAULE], [G.REAC_EPAULE]]);
  });
  it('bousculés : parfois des paumes d\'excuse ou une protestation, jamais les deux ; un frôlement large : jamais', () => {
    const compte = (ecart: number, n: number) => {
      const etat = E.makeEntre(2); let dit = 0, deux = 0, genres = new Set<number>();
      for (let e = 0; e < 200; e++) {
        etat.t += 100; const r = jouer(croisement(ecart, n, n), 3, etat);
        const s = r.vus.flat().filter(g => g !== G.REAC_EPAULE); if (s.length) dit++; if (s.length > 1) deux++; s.forEach(g => genres.add(g));
      }
      return { dit, deux, genres: [...genres] };
    };
    const gr = compte(0.4, R.N_GRINCHEUX);
    expect(gr.genres).toEqual([G.REAC_PROTESTE]); expect(gr.dit).toBeGreaterThan(100); expect(gr.dit).toBeLessThan(195); expect(gr.deux).toBe(0);
    expect(compte(0.4, R.N_JOVIAL).genres).toEqual([G.REAC_PAUMES]);
    expect(compte(0.4, R.N_CURIEUX).dit).toBe(0);
    expect(compte(0.85, R.N_GRINCHEUX).dit).toBe(0);
  });
});

describe('se croiser sans se frôler', () => {
  it('la plupart du temps rien ; un jovial hoche parfois et on lui répond parfois', () => {
    const compte = (a: number, b: number) => {
      const etat = E.makeEntre(2); let n0 = 0, n1 = 0;
      for (let e = 0; e < 300; e++) { etat.t += 100; const r = jouer(croisement(1.3, a, b), 3, etat); if (r.vus[0].length) n0++; if (r.vus[1].length) n1++; }
      return [n0 / 300, n1 / 300];
    };
    expect(compte(R.N_PRESSE, R.N_TIMIDE)).toEqual([0, 0]);
    const j = compte(R.N_JOVIAL, R.N_TIMIDE);
    expect(j[0]).toBeGreaterThan(0.35); expect(j[0]).toBeLessThan(0.65); expect(j[1]).toBeGreaterThan(0.1); expect(j[1]).toBeLessThan(0.4);
    const c = compte(R.N_CURIEUX, R.N_TIMIDE);
    expect(c[0]).toBeGreaterThan(0.18); expect(c[0]).toBeLessThan(0.42); expect(c[1]).toBe(0);
  });
  it('un gardé ne s\'efface pas ; les repos envers les joueurs ne sont pas touchés', () => {
    const g = croisement(0.8); g[0].garde = true; g[0].caractere = C_GARDE;
    const r = jouer(g, 3);
    expect(r.vus).toEqual([[], [G.REAC_EPAULE]]);
    expect(r.tous[1].reposR).toBe(0); expect(r.tous[1].reposS).toBe(0);
  });
});

describe('regard suivi', () => {
  // deux badauds regardent (20, 0) ; trente passants arrêtés à côté
  const scene = (lookers: number) => [
    ...Array.from({ length: 2 }, (_, i) => membre(0, i, 0, 0, R.N_PRESSE, { regarde: i < lookers, libre: false, px: 20, py: 0 })),
    ...Array.from({ length: 30 }, (_, i) => membre(1 + (i % 5), -2 - (i % 4) * 0.5, 1, 0, R.N_CURIEUX)),
  ];
  const vus = (r: ReturnType<typeof jouer>) => r.vus.slice(2).filter(v => v.includes(G.REAC_COUP_OEIL)).length;
  it('à deux qui regardent le même point, un passant sur trois environ y regarde, pas plus de deux à la fois', () => {
    let total = 0, pire = 0;
    for (let g = 0; g < 10; g++) { const r = jouer(scene(2), 12, E.makeEntre(32, g * 7919 + 1)); total += vus(r); pire = Math.max(pire, r.pire); }
    expect(total / 300).toBeGreaterThan(0.2); expect(total / 300).toBeLessThan(0.45);
    expect(pire).toBeLessThanOrEqual(E.PLAFOND_ENTRE);
  });
  it('un seul qui regarde, ou deux points différents : personne ne suit ; le cap du coup d\'œil vise le point', () => {
    expect(vus(jouer(scene(1), 12))).toBe(0);
    const d = scene(2); d[1].px = -20;
    expect(vus(jouer(d, 12))).toBe(0);
    const r = jouer(scene(2), 3), i = r.vus.findIndex((v, n) => n >= 2 && v.length > 0), p = scene(2)[i];
    expect(Math.cos(r.tous[i].vers - Math.atan2(-p.y, 20 - p.x))).toBeGreaterThan(0.999);
  });
});

describe('groupe touché', () => {
  const vise = (s: E.Membre, pris = false) => { const k = R.makeReac(1), etat = E.makeEntre(1); const oui = E.groupeTouche(etat, k, s, 0, 3, 0, 0, 2, pris); return { k, oui }; };
  it('les autres se tournent vers la cause ; un jovial vient se mettre entre les deux, paumes ; un seul ; pas un enfant', () => {
    const c = vise(membre(0, 0, 2, 0, R.N_CURIEUX));
    expect(c.oui).toBe(false); expect(c.k.ordre).toBe(R.O_FACE); expect(Math.cos(c.k.ofh)).toBeCloseTo(1); expect(c.k.suivant).toBe(0);
    const j = vise(membre(0, 0, 2, 0, R.N_JOVIAL));
    expect(j.oui).toBe(true); expect(j.k.suivant).toBe(G.REAC_PAUMES); expect(j.k.ordre).toBe(R.O_PAS); expect(j.k.impose).toBe(true);
    expect(j.k.ox).toBeGreaterThan(0.6); expect(j.k.oy).toBeGreaterThan(0.6);
    expect(vise(membre(0, 0, 2, 0, R.N_JOVIAL), true).k.suivant).toBe(0);
    expect(vise(membre(0, 0, 2, 0, R.N_JOVIAL, { enfant: true })).k.suivant).toBe(0);
    expect(vise(membre(0, 30, 2, 0, R.N_JOVIAL)).k.ordre).toBe(0);
  });
});

describe('coût et déterminisme', () => {
  const foule = () => Array.from({ length: 42 }, (_, i) => membre((i % 7) * 1.1, Math.floor(i / 7) * 1.1, i * 1.7, i % 3 ? 1.2 : 0, i % 5, { regarde: i < 3, px: 20, py: 0 }));
  it('mêmes graine et gens : mêmes réactions', () => {
    const a = jouer(foule(), 8), b = jouer(foule(), 8);
    expect(a.vus).toEqual(b.vus); expect(a.vus.flat().length).toBeGreaterThan(5); expect(a.pire).toBeLessThanOrEqual(E.PLAFOND_ENTRE);
  });
  it('aucun objet créé par pas', () => {
    const gens = foule(), etat = E.makeEntre(42), tous = gens.map((_, i) => R.makeReac(i));
    const m = objets(() => { for (let i = 0; i < 42; i++) if ((tous[i].t += DT) >= tous[i].d) tous[i].genre = 0; E.pasEntre(etat, tous, gens, DT); }, 600, 6000);
    expect(m.par.get('pasEntre') ?? 0).toBeLessThan(0.5); expect(m.par.get('rencontre') ?? 0).toBeLessThan(0.5); expect(m.par.get('suivreRegard') ?? 0).toBeLessThan(0.5);
  });
});
