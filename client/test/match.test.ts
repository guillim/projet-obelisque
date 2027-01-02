// T1396 : le match, pièce par pièce : répétition au bit près, effectif, ballon, lecture des traits, joueur dirigé, tacle, gardien, remises.
// Les 200 matchs entiers sont dans match-lot1 à match-lot4, la mémoire dans alloc-match-pas.test.ts.
import { describe, expect, it } from 'vitest';
import { EFFECTIF, creerMatch, empreinte, jouerTrait, pasMatch, passerEntree } from '@shared/match';
import { avancer, creerEtat, lancer, poserBalle, prevoir, volLibre } from '@shared/match-balle';
import type { Etat } from '@shared/match-balle';
import { LU, TRAIT, armerTir, tacler } from '@shared/match-trait';
import { BALLE_R, EV, EV_N, GESTE, N_J, ORDRE, PAS, PHASE, PSG, TERRAIN, campDe } from '@shared/match-types';
import type { Match, Trait } from '@shared/match-types';
import doc from '../../docs/personnes-autorisees.md?raw';
import { jouerMatch, trait, tracer } from './match-banc';

const L = TERRAIN.demiL, H = TERRAIN.demil, REPOS = { x: 0, y: 0 }, T = trait();
/** En plein jeu, `porteur` au ballon ; les joueurs cités à leur place, les autres rangés au fond à gauche, les gardiens dans leurs buts. */
function plateau(porteur: number, places: Partial<Record<number, [number, number]>>, graine = 1): Etat {
  const m = creerMatch(graine, 0.5) as Etat; passerEntree(m); m.phase = PHASE.jeu; m.phaseT = 0;
  for (let i = 0; i < N_J; i++) {
    const [x, y] = places[i] ?? (i === 0 ? [-49, 0] : i === 11 ? [49, 0] : [-50 + (i % 11), i < 11 ? -30 : -32]);
    m.x[i] = m.px[i] = x; m.y[i] = m.py[i] = y; m.vx[i] = m.vy[i] = 0; m.h[i] = m.ph[i] = 0;
  }
  const b = m.balle; poserBalle(m, m.x[porteur] + 0.42, m.y[porteur]); b.porteur = porteur; m.possede = campDe(porteur); m.dernier = porteur; m.garde = 1; m.actif = porteur < 11 ? porteur : 6;
  return m;
}
const evs = (m: Match, code: number) => { for (let k = 0; k < m.nEv; k++) if (m.ev[k * EV_N] === code) return m.ev[k * EV_N + 1]; return null; };
/** Trait du ballon vers un point du terrain, tourné de `deg` et multiplié par `l`. */
const vers = (m: Match, x: number, y: number, deg = 0, l = 1, courbe = 0): Trait => {
  const a = deg * Math.PI / 180, dx = x - m.balle.x, dy = y - m.balle.y; return tracer(T, (dx * Math.cos(a) - dy * Math.sin(a)) * l, (dx * Math.sin(a) + dy * Math.cos(a)) * l, 0.5, courbe);
};

describe('le même match, toujours', () => {
  it('même graine, mêmes ordres : même empreinte à chaque seconde ; une autre graine, un autre match', () => {
    const suivre = (g: number) => { const l: number[] = []; let k = 0; jouerMatch(g, 0.5, m => { if (k++ % 60 === 0) l.push(empreinte(m)); }); return l; };
    const a = suivre(7), b = suivre(7), c = suivre(8);
    expect(a.length).toBeGreaterThan(240); expect(b).toEqual(a);
    let pareils = 0; for (let k = 600 / 60; k < Math.min(a.length, c.length); k++) if (a[k] === c[k]) pareils++;
    expect(pareils).toBe(0);
  });
  it('le niveau change Arsenal, pas le PSG qu’on dirige', () => {
    const arsenal = (n: number) => { let b = 0; for (let g = 1; g <= 8; g++) b += jouerMatch(g, n).m.score[1]; return b; };
    const facile = arsenal(0), dur = arsenal(1); console.log(`buts d'Arsenal en 8 matchs : ${facile} au niveau 0, ${dur} au niveau 1`);
    expect(dur).toBeGreaterThan(1.5 * facile);
  });
});

it('l’effectif : 22 joueurs, tous dans la liste du propriétaire, avec leur numéro', () => {
  expect(EFFECTIF.length).toBe(22);
  for (const [i, e] of EFFECTIF.entries()) {
    const ligne = doc.split('\n').find(l => l.startsWith('|') && l.includes('Match PSG') && l.includes(i < 11 ? 'footballeurs du PSG' : 'footballeurs d\'Arsenal')) ?? '';
    const qui = ligne.split('|')[1].split(/[,:.] /).find(q => q.includes(`(${e.numero})`)) ?? '';
    expect(qui.includes(e.nom), `${e.nom} ${e.numero} : « ${qui} »`).toBe(true);
    expect(Math.abs(e.x)).toBeLessThan(L); expect(Math.abs(e.y)).toBeLessThan(H);
  }
  expect(EFFECTIF.filter(e => e.poste === 'G').length).toBe(2);
});

describe('le ballon', () => {
  const nu = () => { const m = creerEtat(1, 0.5); m.phase = PHASE.jeu; return m; };
  it('roule en ralentissant et s’arrête', () => {
    const b = nu().balle; b.vx = 15; let v = 15, n = 0;
    while (b.vx > 0 && n < 2000) { avancer(b, PAS); n++; expect(b.vx <= v).toBe(true); v = b.vx; }
    expect(n * PAS).toBeGreaterThan(2); expect(n * PAS).toBeLessThan(10); expect(b.z).toBe(BALLE_R); expect(b.x).toBeGreaterThan(20); expect(b.x).toBeLessThan(60);
  });
  it('rebondit, chaque fois moins haut', () => {
    const b = nu().balle; b.z = 3; b.vz = -0.01; const hauts: number[] = []; let max = 0, monte = false;
    for (let n = 0; n < 600; n++) { const z = b.z; avancer(b, PAS); if (b.z > z) { monte = true; max = b.z; } else if (monte) { hauts.push(max); monte = false; } }
    expect(hauts.length).toBeGreaterThan(1); expect(hauts[0]).toBeGreaterThan(0.7); expect(hauts[0]).toBeLessThan(1.6);
    for (let k = 1; k < hauts.length; k++) expect(hauts[k]).toBeLessThan(hauts[k - 1]);
  });
  it('tourne du côté de son effet, et droit sans effet', () => {
    const y = (effet: number) => { const b = nu().balle; b.z = 1; b.vx = 24; b.vz = 4; b.effet = effet; for (let n = 0; n < 45; n++) avancer(b, PAS); return b.y; };
    expect(y(0)).toBe(0); expect(y(70)).toBeGreaterThan(1); expect(y(-70)).toBeCloseTo(-y(70), 6);
  });
  it('lancé avec effet, il passe quand même au point visé, en s’écartant de la ligne droite', () => {
    for (const effet of [0, 70, -70]) {
      const b = nu().balle; lancer(b, 25, 6, 1.5, 24, effet, false); let ecart = 0, pres = 99;
      const d = Math.sqrt(25 * 25 + 6 * 6);
      for (let n = 0; n < 90; n++) {
        avancer(b, PAS); const k = (b.x * 25 + b.y * 6) / d; if (k < d && Math.abs(b.y * 25 - b.x * 6) / d > ecart) ecart = Math.abs(b.y * 25 - b.x * 6) / d;
        pres = Math.min(pres, Math.sqrt((b.x - 25) ** 2 + (b.y - 6) ** 2 + (b.z - 1.5) ** 2));
      }
      expect(pres, `effet ${effet}`).toBeLessThan(0.45);
      if (effet) expect(ecart).toBeGreaterThan(0.5); else expect(ecart).toBeLessThan(0.05);
    }
  });
  const tirer = (y: number, z: number, v = 28, x0 = L - 8) => {
    const m = nu(), b = m.balle; poserBalle(m, x0, y); b.z = z; b.vx = v; b.vz = 0.5; let poteau = false, filet = false, max = 0;
    for (let n = 0; n < 180; n++) { b.px = b.x; m.nEv = 0; volLibre(m); poteau ||= evs(m, EV.poteau) !== null; filet ||= evs(m, EV.filet) !== null; max = Math.max(max, b.x); }
    return { m, b, poteau, filet, max };
  };
  it('touche le poteau et la barre ; au milieu, il entre et le filet le retient', () => {
    for (const s of [-1, 1]) { const p = tirer(s * (TERRAIN.butDemi + 0.06), 0.8); expect(p.poteau).toBe(true); expect(p.max).toBeLessThan(L); }
    const barre = tirer(0, 2.75); expect(barre.poteau).toBe(true);
    const dedans = tirer(1, 1); expect(dedans.poteau).toBe(false); expect(dedans.filet).toBe(true); expect(dedans.m.dansBut).toBe(1);
    expect(dedans.max).toBeLessThan(L + TERRAIN.butProf); expect(dedans.b.x).toBeGreaterThan(L);
  });
  it('ne saute jamais un poteau, même à 35 m/s, et n’entre pas par le petit filet', () => {
    for (let k = 0; k < 60; k++) expect(tirer(TERRAIN.butDemi + 0.06, 0.6, 35, L - 6 - k * 0.01).poteau, `départ ${k}`).toBe(true);
    const m = nu(), b = m.balle; poserBalle(m, L + 1, 8); b.vy = -20; let min = 9;
    for (let n = 0; n < 60; n++) { b.py = b.y; volLibre(m); min = Math.min(min, b.y); }
    expect(min).toBeGreaterThan(TERRAIN.butDemi); expect(m.dansBut).toBe(0);
  });
});

describe('la lecture des traits', () => {
  const milieu = () => plateau(6, { 6: [-0.42, 0], 5: [5, -12], 7: [5, 12], 9: [20, 2], 8: [15, -22], 10: [15, 22], 2: [-15, -5] });
  const devant = (p: Record<number, [number, number]> = {}) => plateau(9, { 9: [31.58, 5], 8: [40, -10], 10: [36, 15], ...p });
  const P = ORDRE.passe, S = ORDRE.tir, D = ORDRE.degagement, R = ORDRE.rien;
  type Cas = [string, () => Etat, (m: Etat) => Trait, number, number];
  const cas: Cas[] = [
    ['droit sur l’avant-centre', milieu, m => vers(m, 20, 2), P, 9],
    ['quinze degrés à côté', milieu, m => vers(m, 20, 2, 15), P, 9],
    ['trois fois trop court', milieu, m => vers(m, 20, 2, 0, 0.33), P, 9],
    ['moitié trop long', milieu, m => vers(m, 20, 2, 0, 1.5), P, 9],
    ['tordu par le pouce', milieu, m => vers(m, 20, 2, 5, 1, 0.15), P, 9],
    ['à l’ailier gauche', milieu, m => vers(m, 15, 22), P, 10],
    ['à l’ailier gauche, vingt degrés à côté', milieu, m => vers(m, 15, 22, -20), P, 10],
    ['au milieu gauche', milieu, m => vers(m, 5, 12), P, 7],
    ['au milieu droit, trait court', milieu, m => tracer(T, 6, -11.5), P, 5],
    ['même sens, trait long : l’ailier droit', milieu, m => tracer(T, 13, -24), P, 8],
    ['en retrait', milieu, m => vers(m, -15, -5), P, 2],
    ['vers personne : dégagé là', milieu, () => tracer(T, -8, 14), D, -1],
    ['un simple toucher', milieu, () => tracer(T, 0.8, 0.3), R, -1],
    ['un seul point', milieu, () => { const t = tracer(T, 9, 0); t.n = 1; return t; }, R, -1],
    ['au milieu de la cage', devant, m => vers(m, L, 0), S, -1],
    ['un mètre à côté du poteau : ramené au cadre', devant, m => vers(m, L, 4.5), S, -1],
    ['trait court vers la cage', devant, m => vers(m, L, 0, 0, 0.3), S, -1],
    ['vers l’ailier, devant le but', devant, m => vers(m, 40, -10), P, 8],
    ['un coéquipier sur la route de la cage, trait arrêté à lui : passe', () => devant({ 8: [41, 2.8] }), m => vers(m, L, 0, 0, 0.45), P, 8],
    ['le même, trait jusqu’à la cage : tir', () => devant({ 8: [41, 2.8] }), m => vers(m, L, 0), S, -1],
    ['un coéquipier au ras du but : tir', () => devant({ 8: [49, 0.9] }), m => vers(m, L, 0), S, -1],
    ['vers la cage, de quarante mètres : passe', milieu, m => tracer(T, L - m.balle.x, 0), P, 9],
    ['dos au but, vers sa propre cage', devant, () => tracer(T, -12, 0), D, -1],
  ];
  it.each(cas)('%s', (_nom, scene, geste, ordre, qui) => {
    const m = scene(); expect(jouerTrait(m, geste(m))).toBe(ordre); expect(LU.vers).toBe(qui);
    expect(m.coup > 0).toBe(ordre !== R);
  });
  it('trait long : en profondeur devant le coéquipier ; juste : dans ses pieds', () => {
    const a = milieu(); jouerTrait(a, vers(a, 20, 2)); expect(LU.x).toBe(20);
    const b = milieu(); jouerTrait(b, vers(b, 20, 2, 0, 1.6)); expect(LU.x).toBeGreaterThan(23);
  });
  it('près du but, un trait vers la cage est aimanté vers un coin, du côté visé', () => {
    const y = (v: number) => { const m = devant(); expect(jouerTrait(m, vers(m, L, v))).toBe(S); return LU.y; };
    expect(y(2)).toBeCloseTo(TRAIT.coin, 4); expect(y(-2)).toBeCloseTo(-TRAIT.coin, 4); expect(y(6.4)).toBeCloseTo(TRAIT.coin, 4); expect(TRAIT.coin).toBeLessThan(TERRAIN.butDemi);
  });
  it('un trait bombé donne l’effet de sa courbe, un trait droit aucun', () => {
    const e = (c: number) => { const m = devant(); expect(jouerTrait(m, vers(m, L, 0, 0, 1, c))).toBe(S); return LU.effet; };
    expect(e(0)).toBe(0); expect(e(0.02)).toBe(0); expect(e(0.2)).toBeLessThan(-20); expect(e(-0.2)).toBeCloseTo(-e(0.2), 4); expect(Math.abs(e(0.9))).toBeCloseTo(TRAIT.effet, 4);
  });
  it('en défense, le trait fait le tacle ; ballon libre perdu compris', () => {
    const m = plateau(20, { 20: [0, 0], 6: [-3, 0] }); expect(jouerTrait(m, tracer(T, 5, 0))).toBe(ORDRE.tacle);
    for (let n = 0; n < 60 && m.geste[6] !== GESTE.tacle; n++) pasMatch(m, REPOS);
    expect(m.geste[6]).toBe(GESTE.tacle);
    expect(jouerTrait(m, tracer(T, 5, 0)), 'un seul tacle à la fois').toBe(ORDRE.rien);
  });
  /** Passe de 6 à 9, puis un trait vers 10 à tel instant avant la réception. Rend l'instant où 9 rejoue, compté depuis la réception. */
  const enchainer = (avant: number): { recu: number; rejoue: number } => {
    let recu = -1, rejoue = -1;
    for (let tour = 0; tour < 2; tour++) {
      const m = milieu(); jouerTrait(m, vers(m, 20, 2)); const voulu = recu; recu = -1;
      for (let n = 1; n < 300; n++) {
        if (tour && n === voulu - Math.round(avant / PAS)) expect(jouerTrait(m, tracer(T, 15 - m.x[9], 22 - m.y[9]))).toBe(P);
        pasMatch(m, REPOS);
        if (recu < 0 && evs(m, EV.controle) === 9) recu = n;
        if (recu > 0 && evs(m, EV.passe) === 9) { rejoue = (n - recu) * PAS; break; }
        if (recu > 0 && n > recu + 90) break;
      }
      expect(recu).toBeGreaterThan(40);
    }
    return { recu, rejoue };
  };
  it('un trait tracé jusqu’à une demi-seconde trop tôt est joué dès la réception, plus tôt il est oublié', () => {
    for (const a of [0.1, 0.3, 0.45]) { const r = enchainer(a); expect(r.rejoue, `${a} s`).toBeGreaterThanOrEqual(0); expect(r.rejoue).toBeLessThan(0.3); }
    expect(enchainer(0.6).rejoue).toBe(-1);
  });
});

describe('le joueur dirigé', () => {
  it('passe au receveur dès que le ballon part, sans à-coup', () => {
    const m = plateau(6, { 6: [0, 0], 9: [20, 2] }), pouce = { x: 0, y: 1 }; jouerTrait(m, vers(m, 20, 2)); expect(m.actif).toBe(6);
    let change = -1, saut = 0;
    for (let n = 0; n < 120 && m.balle.porteur !== 9; n++) {
      const vx = m.vx[9], vy = m.vy[9]; pasMatch(m, pouce); saut = Math.max(saut, Math.sqrt((m.vx[9] - vx) ** 2 + (m.vy[9] - vy) ** 2));
      if (change < 0 && m.vise === 9) change = n; if (change >= 0 && n > change) expect(m.actif).toBe(9);
    }
    expect(change).toBeGreaterThan(0); expect(m.balle.porteur, 'le pouce de travers ne fait pas manquer la réception').toBe(9);
    // 12 m/s² au plus : un cinquième de mètre par seconde et par pas
    expect(saut).toBeLessThan(0.21);
  });
  it('en défense, c’est le plus proche du ballon, et il ne change pas à chaque instant', () => {
    let pres = 0, tout = 0, courts = 0, changes = 0;
    for (let g = 1; g <= 4; g++) {
      let avant = -1, depuis = 99;
      jouerMatch(g, 0.5, m => {
        const p = m.balle.porteur; depuis += PAS;
        if (m.phase !== PHASE.jeu || p < 11) { avant = -1; return; }
        if (avant >= 0 && m.actif !== avant) { changes++; if (depuis < 0.59) courts++; depuis = 0; }
        if (avant < 0) depuis = 99;
        avant = m.actif; if (p === 11) return;
        const d = (i: number) => Math.sqrt((m.x[i] - m.balle.x) ** 2 + (m.y[i] - m.balle.y) ** 2); let min = 99; for (let i = 1; i < 11; i++) min = Math.min(min, d(i));
        tout++; if (d(m.actif) < min + 3) pres++;
      });
    }
    console.log(`défense : dirigé à moins de 3 m du plus proche ${(100 * pres / tout).toFixed(0)} % du temps, ${changes} changements`);
    expect(changes).toBeGreaterThan(20); expect(courts).toBe(0); expect(pres / tout).toBeGreaterThan(0.85);
  });
  it('le pouce fait courir le porteur où il veut, ballon au pied', () => {
    for (const [x, y] of [[1, 0], [0, 1], [-0.7, -0.7]]) {
      const m = plateau(6, { 6: [0, 0] }); for (let n = 0; n < 90; n++) pasMatch(m, { x, y });
      const d = m.x[6] * x + m.y[6] * y; expect(d, `${x}, ${y}`).toBeGreaterThan(5); expect(m.balle.porteur).toBe(6);
    }
  });
});

describe('frappe armée, but sans buteur', () => {
  it.each([
    ['un joueur', 9, [20, 0] as [number, number]], ['le gardien, ballon en main', 0, undefined],
  ])('%s : un trait répété toutes les 0,15 s ne relance pas l’élan, la frappe part à son heure', (_nom, qui, place) => {
    const partir = (repete: boolean) => {
      const m = plateau(qui, place ? { [qui]: place } : {}); if (!place) { m.mains = 1; m.actif = qui; }
      let n = 0; expect(jouerTrait(m, vers(m, m.balle.x + 25, m.balle.y))).not.toBe(ORDRE.rien);
      while (m.balle.porteur === qui && n < 600) { pasMatch(m, REPOS); n++; if (repete && n % 9 === 0 && m.balle.porteur === qui) jouerTrait(m, vers(m, m.balle.x + 25, m.balle.y)); }
      return n;
    };
    const seul = partir(false); expect(seul).toBeLessThan(90); expect(partir(true)).toBe(seul);
  });
  it('un ballon que personne n’a touché : le but compte, sans auteur', () => {
    const m = plateau(9, {}), b = m.balle; poserBalle(m, L - 1, 0); b.vx = 20; m.dernier = m.tireur = -1; prevoir(m);
    for (let n = 0; n < 120 && m.phase === PHASE.jeu; n++) pasMatch(m, REPOS);
    expect([m.score[0], m.buts[0], m.butsCamp[0]]).toEqual([1, -1, PSG]);
  });
});

describe('tacle, gardien, bloc', () => {
  it('un tacle manqué : au sol, puis debout en moins de deux secondes ; personne d’autre ne tombe', () => {
    const m = plateau(20, { 20: [20, 0], 6: [0, 0] }); tacler(m, 6, 1, 0); const vus = new Set<number>(); let debout = -1;
    for (let n = 0; n < 150; n++) { pasMatch(m, REPOS); vus.add(m.geste[6]); if (debout < 0 && !m.geste[6]) debout = n; expect(m.geste[20]).not.toBe(GESTE.auSol); }
    expect(vus.has(GESTE.auSol)).toBe(true); expect(debout * PAS).toBeGreaterThan(1); expect(debout * PAS).toBeLessThan(2);
  });
  it('un tacle bien fait prend le ballon la plupart du temps, et l’adversaire reste debout', () => {
    let pris = 0, rate = 0;
    for (let g = 1; g <= 60; g++) for (const loin of [1.6, 9]) {
      const m = plateau(20, { 20: [0, 0], 6: [loin, 0] }, g); jouerTrait(m, tracer(T, -3, 0)); let eu = false;
      for (let n = 0; n < 40; n++) { pasMatch(m, REPOS); eu ||= evs(m, EV.tacle) === 6; expect(m.geste[20]).not.toBe(GESTE.auSol); }
      if (eu) { if (loin < 2) pris++; else rate++; }
    }
    console.log(`tacles à 1,6 m : ${pris} sur 60 ; à 9 m : ${rate}`); expect(pris).toBeGreaterThan(36); expect(rate).toBe(0);
  });
  it('le gardien arrête une part des tirs cadrés de dix-sept mètres ; sans lui, tous entrent', () => {
    const buts = (present: boolean) => {
      let n = 0; for (let g = 1; g <= 60; g++) {
        const m = plateau(9, { 9: [35, 2], ...(present ? {} : { 11: [0, 30] as [number, number] }) }, g); armerTir(m, 9, (g % 7) - 3, 0.3 + (g % 5) * 0.4, 25, 0, 0);
        for (let k = 0; k < 150; k++) { pasMatch(m, REPOS); if (m.score[PSG]) { n++; break; } if (m.phase !== PHASE.jeu || m.balle.porteur === 11) break; }
      } return n;
    };
    const avec = buts(true), sans = buts(false); console.log(`tirs cadrés de 17 m : ${avec} buts sur 60 avec le gardien, ${sans} sans`);
    expect(sans).toBe(60); expect(avec).toBeGreaterThan(3); expect(avec).toBeLessThan(45);
  });
  it('les équipes coulissent en bloc et ne courent pas tous au ballon', () => {
    const s = [[0, 0], [0, 0]], n = [0, 0]; let large = 0, k = 0, paquet = 0, tout = 0;
    for (let g = 1; g <= 4; g++) jouerMatch(g, 0.5, m => {
      if (m.phase !== PHASE.jeu) return; const b = m.balle, z = b.x < -20 ? 0 : b.x > 20 ? 1 : -1; tout++;
      let autour = 0; const camp = b.porteur >= 0 ? 1 - campDe(b.porteur) : 0;
      for (let i = camp * 11 + 1; i < camp * 11 + 11; i++) if (Math.sqrt((m.x[i] - b.x) ** 2 + (m.y[i] - b.y) ** 2) < 4) autour++;
      if (autour > 3) paquet++;
      for (let c = 0; c < 2; c++) { let x = 0, a = 99, o = -99; for (let i = c * 11 + 1; i < c * 11 + 11; i++) { x += m.x[i] / 10; a = Math.min(a, m.y[i]); o = Math.max(o, m.y[i]); } large += o - a; k++; if (z >= 0) s[c][z] += x; }
      if (z >= 0) n[z]++;
    });
    const glisse = [0, 1].map(c => s[c][1] / n[1] - s[c][0] / n[0]); console.log(`bloc : ${glisse.map(x => x.toFixed(0)).join(' et ')} m de glissement, ${(large / k).toFixed(0)} m de large, plus de trois défenseurs au ballon ${(100 * paquet / tout).toFixed(1)} % du temps`);
    for (const x of glisse) { expect(x).toBeGreaterThan(15); expect(x).toBeLessThan(60); }
    expect(large / k).toBeGreaterThan(28); expect(paquet / tout).toBeLessThan(0.05);
  });
});

describe('la règle', () => {
  const sortir = (x: number, y: number, vx: number, vy: number, dernier: number) => {
    const m = plateau(6, {}), b = m.balle; poserBalle(m, x, y); b.vx = vx; b.vy = vy; m.dernier = dernier; m.garde = 0; prevoir(m);
    for (let n = 0; n < 200 && m.phase !== PHASE.touche && m.phase !== PHASE.corner && m.phase !== PHASE.renvoi; n++) pasMatch(m, REPOS);
    return m;
  };
  it.each([
    ['touche', 0, 33, 0, 12, 8, PHASE.touche, 1], ['touche d’en face', 10, -33, 0, -12, 18, PHASE.touche, 0], ['corner du PSG', 51, 15, 12, 0, 13, PHASE.corner, 0],
    ['renvoi d’Arsenal', 51, -15, 12, 0, 9, PHASE.renvoi, 1], ['corner d’Arsenal', -51, 15, -12, 0, 3, PHASE.corner, 1], ['renvoi du PSG', -51, 15, -12, 0, 20, PHASE.renvoi, 0],
  ])('%s, puis le jeu reprend', (_nom, x, y, vx, vy, dernier, phase, camp) => {
    const m = sortir(x, y, vx, vy, dernier); expect(m.phase).toBe(phase); expect(m.remise.camp).toBe(camp);
    let n = 0; while (m.phase !== PHASE.jeu && n < 1200) { pasMatch(m, REPOS); n++; } expect(n * PAS).toBeLessThan(16); expect(campDe(m.dernier)).toBe(camp);
  });
  it('un preneur qui n’arrive jamais au ballon ne bloque pas le match', () => {
    const m = sortir(0, 33, 0, 12, 8); let n = 0;
    while (m.phase !== PHASE.jeu && n < 1500) { const i = m.prenante; if (i >= 0 && m.balle.porteur < 0) { m.x[i] = 0; m.y[i] = -30; } pasMatch(m, REPOS); n++; }
    expect(n * PAS).toBeLessThan(16);
  });
  it('un but compte, l’autre équipe engage ; la mi-temps garde le sens du jeu ; la fin ne bouge plus', () => {
    const m = plateau(9, { 9: [45, 0], 11: [0, 30] }); armerTir(m, 9, 0, 0.5, 22, 0, 0); let n = 0;
    while (m.phase === PHASE.jeu && n++ < 200) pasMatch(m, REPOS);
    expect(m.phase).toBe(PHASE.but); expect(m.score).toEqual([1, 0]); expect([m.buts[0], m.butsCamp[0], m.nButs]).toEqual([9, PSG, 1]);
    while (m.phase === PHASE.but && n++ < 800) pasMatch(m, REPOS);
    expect(m.phase).toBe(PHASE.engagement); expect(m.remise.camp).toBe(1); expect(m.prenante).toBe(20);
    while (m.phase !== PHASE.jeu && n++ < 1200) pasMatch(m, REPOS);
    m.t = 119.9; while (m.phase !== PHASE.miTemps && n++ < 2000) pasMatch(m, REPOS);
    expect(m.minute).toBe(45); passerEntree(m); expect(m.periode).toBe(2); expect(m.phase).toBe(PHASE.engagement);
    expect(m.x[0]).toBeLessThan(-40); expect(m.x[11]).toBeGreaterThan(40);
    while (m.phase !== PHASE.jeu && n++ < 3000) pasMatch(m, REPOS);
    m.t = 119.9; while (m.phase !== PHASE.fin && n++ < 4000) pasMatch(m, REPOS);
    expect(m.minute).toBe(90); const score = [...m.score]; for (let k = 0; k < 600; k++) pasMatch(m, { x: 1, y: 0 }); expect(m.phase).toBe(PHASE.fin); expect([...m.score]).toEqual(score);
  });
  it('un toucher passe l’entrée ; sans lui, elle finit seule en huit secondes', () => {
    const a = creerMatch(1); passerEntree(a); expect(a.phase).toBe(PHASE.engagement);
    const b = creerMatch(1); let n = 0; while (b.phase === PHASE.entree && n < 900) { pasMatch(b, REPOS); n++; } expect(n * PAS).toBeCloseTo(8, 0);
  });
});
