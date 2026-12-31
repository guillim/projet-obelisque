// T1227 : le cerveau des réactions visibles (shared/comportements/reactions.ts), déclencheur par déclencheur et nuance par nuance.
import { describe, expect, it } from 'vitest';
import * as R from '@shared/comportements/reactions';
import * as G from '@shared/comportements/reaction-genres';
import { C_BAGARREUR, C_GARDE, C_ORDINAIRE, C_PEUREUX } from '@shared/comportements/memoire';

const DT = 1 / 60;
function sujet(nuance: number, o: Partial<R.Sujet> = {}): R.Sujet { return Object.assign(R.makeSujet(), { x: 0, y: 0, h: 0, v: 0, caractere: C_ORDINAIRE, nuance, garde: false }, o); }
/** Joue la cause `ou(t)` pendant s secondes et rend les genres qui ont commencé, les consignes et l'état. */
function jouer(s: R.Sujet, ou: (t: number) => [number, number] | null, secondes: number, k = R.makeReac(1), tous: R.Reac[] = [k], depart = 0) {
  const vus: { g: number; t: number }[] = [], ordres = new Set<number>(); let pousses = 0, g = 0, age = 0;
  const a = R.makeActeur(); a.id = -2;
  for (let n = 0; n < secondes * 60; n++) {
    const t = depart + n * DT, p = ou(t), q = ou(t + DT);
    if (p) { a.x = p[0]; a.y = p[1]; a.vx = q ? (q[0] - p[0]) / DT : 0; a.vy = q ? (q[1] - p[1]) / DT : 0; }
    R.pasReaction(k, tous, s, p ? a : null, DT);
    if (k.genre !== 0 && (k.genre !== g || k.t < age)) vus.push({ g: k.genre, t });
    g = k.genre; age = k.t; if (k.ordre) ordres.add(k.ordre); if (k.pousse) pousses++;
  }
  return { vus, genres: vus.map(v => v.g), ordres, pousses, k };
}
const marche = (y: number, v = 1.4) => (t: number): [number, number] => [6 - v * t, y];
// elle fait elle-même le dernier pas (0,25 m à 0,8 m/s) puis reste à d : on ne s'en prend qu'à qui est venu
const plante = (d: number) => (t: number): [number, number] => [d + Math.max(0, 0.25 - 0.8 * t), 0];

describe('nuances', () => {
  it('fonction pure du rang et de la graine, aux parts prévues', () => {
    const n = [0, 0, 0, 0, 0];
    for (let i = 0; i < 20000; i++) { expect(R.nuanceDe(i)).toBe(R.nuanceDe(i)); n[R.nuanceDe(i)]++; }
    n.forEach((c, i) => expect(Math.abs(c / 200 - R.PARTS[i])).toBeLessThan(1.5));
    expect([...Array(50).keys()].some(i => R.nuanceDe(i, 1) !== R.nuanceDe(i, 2))).toBe(true);
  });
});

describe('croiser, arriver, frôler, toucher', () => {
  it('croiser : un coup d\'œil ; jovial : puis un salut ; pressé : rien ; de dos ou sans approche : rien', () => {
    expect(jouer(sujet(R.N_CURIEUX), marche(1.5), 6).genres).toEqual([G.REAC_COUP_OEIL]);
    expect(jouer(sujet(R.N_JOVIAL), marche(1.5), 6).genres).toEqual([G.REAC_COUP_OEIL, G.REAC_SALUT_TETE]);
    expect(jouer(sujet(R.N_PRESSE), marche(1.5), 6).genres).toEqual([]);
    expect(jouer(sujet(R.N_CURIEUX, { h: Math.PI }), marche(1.5), 6).genres).toEqual([]);
    expect(jouer(sujet(R.N_CURIEUX), marche(4.5), 6).genres).toEqual([]);
  });
  it('arriver droit et vite : sursaut et pas de côté ; timide : recul ; grincheux : proteste une fois passé', () => {
    const vite = marche(0.3, 5);
    const c = jouer(sujet(R.N_CURIEUX), vite, 1.5);
    expect(c.genres).toContain(G.REAC_SURSAUT); expect(c.ordres.has(R.O_PAS)).toBe(true); expect(c.genres).not.toContain(G.REAC_PROTESTE);
    expect(jouer(sujet(R.N_TIMIDE), vite, 1.5).genres).toContain(G.REAC_RECUL);
    const gr = jouer(sujet(R.N_GRINCHEUX), vite, 2.5);
    const sursaut = gr.vus.find(v => v.g === G.REAC_SURSAUT)!, proteste = gr.vus.find(v => v.g === G.REAC_PROTESTE)!;
    expect(proteste.t).toBeGreaterThan(sursaut.t + 0.3); expect(proteste.t).toBeGreaterThan(6 / 5);
    // à côté (4 m), rien de tel
    expect(jouer(sujet(R.N_CURIEUX), marche(4, 5), 1.5).genres).not.toContain(G.REAC_SURSAUT);
  });
  it('passer tout près en marchant : l\'épaule s\'efface (pas à 1,2 m, pas pour un pressé)', () => {
    const s = sujet(R.N_CURIEUX, { v: 1.3 });
    expect(jouer(s, marche(0.72), 6).genres).toContain(G.REAC_EPAULE);
    expect(jouer(s, marche(1.2), 6).genres).not.toContain(G.REAC_EPAULE);
    expect(jouer(sujet(R.N_PRESSE, { v: 1.3 }), marche(0.72), 6).genres).not.toContain(G.REAC_EPAULE);
  });
  it('toucher : recul puis coup d\'œil ; jovial : paumes ; grincheux : proteste', () => {
    for (const [n, g] of [[R.N_CURIEUX, G.REAC_RECUL], [R.N_JOVIAL, G.REAC_PAUMES], [R.N_GRINCHEUX, G.REAC_PROTESTE]]) {
      const vus = jouer(sujet(n, { v: 0.6 }), marche(0.3, 0.8), 9).genres;
      const i = vus.indexOf(g); expect(i).toBeGreaterThanOrEqual(0); expect(vus.slice(i + 1)).toContain(G.REAC_COUP_OEIL);
    }
  });
});

describe('planté là et suivi', () => {
  it('recul et un pas à 2 s ; à 5 s selon le caractère ; puis on insiste', () => {
    const a = jouer(sujet(R.N_PRESSE), plante(1.1), 1.9);
    expect(a.genres).toEqual([]); expect([...a.ordres]).toEqual([R.O_FACE]);
    const b = jouer(sujet(R.N_PRESSE), plante(1.1), 2.6);
    expect(b.genres).toEqual([G.REAC_RECUL]); expect(b.ordres.has(R.O_PAS)).toBe(true); expect(b.k.averti).toBe(1);
    expect(jouer(sujet(R.N_GRINCHEUX), plante(1.1), 6).genres).toContain(G.REAC_CHASSE);
    expect(jouer(sujet(R.N_CURIEUX), plante(1.1), 12).genres).toEqual([G.REAC_RECUL, G.REAC_COUP_OEIL]);
    expect(jouer(sujet(R.N_JOVIAL), plante(1.1), 6).genres).toContain(G.REAC_PAUMES);
    const t = jouer(sujet(R.N_TIMIDE), plante(1.1), 5.5);
    expect(t.genres).toContain(G.REAC_COUP_OEIL); expect(t.k.ordre).toBe(R.O_PAS); expect(t.k.ox).toBeLessThan(-0.9);
    const bag = jouer(sujet(R.N_PRESSE, { caractere: C_BAGARREUR }), plante(0.85), 11);
    expect(bag.genres).toEqual([G.REAC_RECUL, G.REAC_BRAS_CROISES, G.REAC_EMPOIGNE]); expect(bag.pousses).toBe(1);
    // les autres ne poussent jamais, l'enfant bagarreur non plus
    for (const s of [sujet(R.N_PRESSE), sujet(R.N_PRESSE, { caractere: C_BAGARREUR, enfant: true })]) { const r = jouer(s, plante(1.1), 12); expect(r.pousses).toBe(0); expect(r.genres).not.toContain(G.REAC_EMPOIGNE); }
  });
  it('à 1,4 m on se tourne sans compter ; l\'hystérésis garde la prise à 1,3 m', () => {
    expect(jouer(sujet(R.N_GRINCHEUX), plante(1.4), 8).genres).toEqual([]);
    const k = R.makeReac(1); jouer(sujet(R.N_GRINCHEUX), plante(1.1), 1, k);
    expect(jouer(sujet(R.N_GRINCHEUX), plante(1.3), 2, k).genres).toContain(G.REAC_RECUL);
  });
  it('suivi 4 s dans le dos : coup d\'œil, presse le pas, se retourne', () => {
    const s = sujet(R.N_PRESSE, { v: 1.3 });
    const a = R.makeActeur(); a.id = -2; a.vx = 1.3; a.x = -2.5;
    const k = R.makeReac(3), vus: number[] = [], ordres: number[] = [];
    for (let n = 0; n < 9 * 60; n++) { R.pasReaction(k, [k], s, a, DT); if (k.genre && vus[vus.length - 1] !== k.genre) vus.push(k.genre); if (ordres[ordres.length - 1] !== k.ordre) ordres.push(k.ordre); }
    expect(vus[0]).toBe(G.REAC_COUP_OEIL); expect(ordres).toEqual([0, R.O_PRESSE, R.O_FACE, 0]); expect(vus).toContain(G.REAC_BRAS_CROISES);
  });
});

describe('bruit, voiture, mémoire, acculé', () => {
  const chaine = (s: R.Sujet, f: (k: R.Reac) => void) => { const k = R.makeReac(5); f(k); const vus = [k.genre]; for (let n = 0; n < 360; n++) { R.pasReaction(k, [k], s, null, DT); if (k.genre && k.genre !== vus[vus.length - 1]) vus.push(k.genre); } return vus; };
  const bruit = (s: R.Sujet, d: number) => chaine(s, k => R.bruit(k, [k], s, 0, d));
  it('coup à moins de 10 m : sursaut, figé, puis recul, paumes ou montre ; craintif : protège', () => {
    expect(bruit(sujet(0), 2)).toEqual([G.REAC_SURSAUT, G.REAC_FIGE, G.REAC_RECUL]);
    expect(bruit(sujet(0), 5.5)).toEqual([G.REAC_SURSAUT, G.REAC_FIGE, G.REAC_PAUMES]);
    expect(bruit(sujet(0), 9)).toEqual([G.REAC_SURSAUT, G.REAC_FIGE, G.REAC_MONTRE]);
    expect(bruit(sujet(0, { caractere: C_PEUREUX }), 5)).toEqual([G.REAC_SURSAUT, G.REAC_PROTEGE]);
    expect(bruit(sujet(0, { caractere: C_GARDE, garde: true }), 2)).toEqual([G.REAC_SURSAUT]);
    expect(bruit(sujet(0), 10.5)).toEqual([0]);
  });
  it('voiture qui rase : sursaut, protège, proteste (enfant : sans protester), bond de côté', () => {
    const s = sujet(0);
    expect(chaine(s, k => R.rase(k, [k], s, 0, 0, 1))).toEqual([G.REAC_SURSAUT, G.REAC_PROTEGE, G.REAC_PROTESTE]);
    const e = sujet(0, { enfant: true });
    expect(chaine(e, k => R.rase(k, [k], e, 0, 0, 1))).toEqual([G.REAC_SURSAUT, G.REAC_PROTEGE]);
    const k = R.makeReac(1); R.rase(k, [k], s, 0, 0, 1); expect([k.ordre, k.oy]).toEqual([R.O_PAS, 1]);
  });
  it('reconnu, frappé, en fuite', () => {
    const o = sujet(0), p = sujet(0, { caractere: C_PEUREUX });
    expect(chaine(o, k => R.reconnu(k, [k], o, 0, true))).toEqual([G.REAC_SALUT_TETE]);
    expect(chaine(o, k => R.reconnu(k, [k], o, 0, false))).toEqual([G.REAC_BRAS_CROISES]);
    expect(chaine(p, k => R.reconnu(k, [k], p, 0, false))).toEqual([G.REAC_RECUL]);
    expect(chaine(o, k => R.frappe(k, 0))).toEqual([0, G.REAC_PROTESTE]);
    expect(chaine(p, k => R.fuite(k, [k], p, 0))).toEqual([G.REAC_PROTEGE, G.REAC_COUP_OEIL]);
  });
  it('craintif acculé devant qui l\'a frappé : figé puis protège (pas sans rancune)', () => {
    const s = sujet(0, { caractere: C_PEUREUX }), k = R.makeReac(2), a = Object.assign(R.makeActeur(), { id: -2, x: 2.5, rancune: true }), vus: number[] = [];
    for (let n = 0; n < 200; n++) { R.pasReaction(k, [k], s, a, DT); if (k.genre && vus[vus.length - 1] !== k.genre) vus.push(k.genre); }
    expect(vus).toEqual([G.REAC_FIGE, G.REAC_PROTEGE]);
    a.rancune = false; const q = R.makeReac(2); for (let n = 0; n < 100; n++) { R.pasReaction(q, [q], s, a, DT); expect(q.genre).not.toBe(G.REAC_FIGE); }
  });
});

describe('repos, plafond, personnages gardés, interruption', () => {
  it('pas de seconde réaction sociale avant le repos', () => {
    const k = R.makeReac(1), s = sujet(R.N_CURIEUX), va = (t: number): [number, number] => { const u = t % 8; return [u < 4 ? 6.5 - 1.6 * u : 20, 1.5]; };
    const r = jouer(s, va, 40, k).vus.map(v => v.t);
    expect(r.length).toBeGreaterThan(1);
    for (let i = 1; i < r.length; i++) expect(r[i] - r[i - 1]).toBeGreaterThanOrEqual(R.REPOS_SOCIAL);
  });
  it('au plus trois réactions sociales à la fois pour une même cause ; les réflexes passent', () => {
    const tous = Array.from({ length: 6 }, (_, i) => R.makeReac(i)), s = sujet(R.N_CURIEUX);
    let n = 0; for (const k of tous) { k.acteur = -2; if (R.lancer(k, tous, s, G.REAC_COUP_OEIL, 0)) n++; }
    expect(n).toBe(R.PLAFOND);
    expect(R.lancer(tous[5], tous, s, G.REAC_SURSAUT, 0)).toBe(true);
    tous[4].acteur = -100; expect(R.lancer(tous[4], tous, s, G.REAC_COUP_OEIL, 0)).toBe(true);
  });
  it('gardé : regard, sursaut et recul seulement, jamais de pas', () => {
    const s = sujet(R.N_GRINCHEUX, { garde: true, caractere: C_GARDE });
    for (const ou of [plante(1.1), marche(0.3, 0.8), marche(0.3, 5)]) {
      const r = jouer(s, ou, 12);
      expect(r.genres.every(g => g === G.REAC_COUP_OEIL || g === G.REAC_SURSAUT || g === G.REAC_RECUL)).toBe(true); expect(r.ordres.size).toBe(0);
    }
  });
  it('un coup ou une chute fait tout céder', () => {
    const k = R.makeReac(1), s = sujet(0); R.bruit(k, [k], s, 0, 2); R.interrompre(k);
    expect([k.genre, k.suivant, k.ordre]).toEqual([0, 0, 0]);
  });
});
