// T1323 : la règle du jeu du pigeon (shared/pigeon.ts) et la difficulté, jouée par deux joueurs simulés.
import { describe, expect, it } from 'vitest';
import { ABRI, ACCROUPI, appuyer, ARRET, avancer, BUTEE, chute, COMBO_MAX, COUPS, COURT, DELAI, DUREE, ENTREE, EPAULES, immobile, LACHER_Z, lireRecordPigeon, MARCHE, nouvellePartie, noterRecord,
  PARAPLUIE, PASSANTS, POINTS, REACTION, RECHARGE, recommencer, SOL, SUR_EPAULE, SUR_TETE, SUR_TOILE, TETE, type Genre, type Partie } from '@shared/pigeon';

const DT = 1 / 60;
/** Une rue vide où plus personne n'entre, avec un seul passant. */
function seul(genre: Genre, v: number, d: number, sens: 1 | -1 = -1, s = 2): Partie {
  const p = nouvellePartie(1); for (const q of p.passants) q.la = false; p.prochain = 1e9;
  Object.assign(p.passants[0], { la: true, genre, v, va: v, d, d0: d, s, s0: s, ligne: s, sens, reste: -1, halte: 99 * sens, touche: -1, tache: 0 }); return p;
}
/** Appuie quand le passant est à `avance` m de l'aplomb ; joue jusqu'au point d'impact. */
function tir(p: Partie, avance: number, dt = DT): Partie {
  const q = p.passants[0]; let tire = false;
  for (let k = 0; k < 12 / dt && !p.nCoups; k++) { if (!tire && -q.d * q.sens <= avance) tire = appuyer(p); avancer(p, dt, 0); }
  return p;
}

describe('la fiente', () => {
  it('part après l\'accroupi et tombe en un peu moins d\'une seconde', () => {
    const p = nouvellePartie(1); for (const q of p.passants) q.la = false; p.prochain = 1e9;
    appuyer(p); let depart = 0, sol = 0, place = 0;
    for (let k = 1; k < 200 && !sol; k++) { avancer(p, DT, 1); if (!depart && p.fientes[0].la) { depart = k * DT; place = p.fientes[0].s; } if (p.nCoups) sol = k * DT; }
    expect(place).toBe(2);   // accroupi, le pigeon ne bouge pas, même joystick poussé
    expect(depart).toBeCloseTo(ACCROUPI, 1); expect(sol - depart).toBeCloseTo(Math.sqrt(2 * LACHER_Z / 9.81), 1);
    expect(chute(1.63)).toBeGreaterThan(0.85); expect(DELAI).toBeGreaterThan(1.35); expect(DELAI).toBeLessThan(1.55);
    expect(p.coups[0].quoi).toBe(SOL);
  });
  for (const [nom, genre, v, points] of [['marcheur', MARCHE, 1.25, POINTS.marche], ['coureur', COURT, 2.8, POINTS.court]] as const) for (const sens of [-1, 1] as const)
    it(`touche un ${nom} (sens ${sens}) avec la bonne avance, et le manque sans`, () => {
      const loin = sens < 0 ? 9 : -5.5, bon = tir(seul(genre, v, loin, sens), v * DELAI), sans = tir(seul(genre, v, loin, sens), 0);
      expect(bon.coups[0].quoi).toBe(SUR_TETE); expect(bon.score).toBe(points); expect(bon.passants[0].touche).toBeGreaterThanOrEqual(0);
      expect(sans.coups[0].quoi).toBe(SOL); expect(sans.score).toBe(0);
    });
  it('une tête à l\'arrêt vaut moins, une épaule encore moins', () => {
    const p = seul(ARRET, 1.2, 0); p.passants[0].va = 0; p.passants[0].reste = 50; appuyer(p); for (let k = 0; k < 100; k++) avancer(p, DT, 0);
    expect(p.score).toBe(POINTS.arret);
    const e = seul(ARRET, 1.2, (TETE.r + EPAULES.r) / 2); e.passants[0].va = 0; e.passants[0].reste = 50; appuyer(e); for (let k = 0; k < 100; k++) avancer(e, DT, 0);
    expect(e.coups[0].quoi).toBe(SUR_EPAULE); expect(e.score).toBe(POINTS.epaule); expect(e.passants[0].touche).toBe(-1);
  });
  it('un parapluie ouvert protège, et casse la série', () => {
    const p = seul(ABRI, 1.25, 9); p.combo = 3; tir(p, 1.25 * DELAI);
    expect(p.coups[0].quoi).toBe(SUR_TOILE); expect(p.coups[0].z).toBe(PARAPLUIE.z); expect(p.score).toBe(0); expect(p.combo).toBe(0);
  });
  it('ne traverse jamais une tête, quel que soit le pas', () => {
    for (const dt of [1 / 240, 1 / 120, 1 / 60, 1 / 30, 1 / 15, 1 / 8]) for (const d of [0, 0.1, 0.2]) {
      const p = seul(ARRET, 1.2, d); p.passants[0].va = 0; p.passants[0].reste = 50; p.fientes[0].la = true; p.fientes[0].s = 2; p.fientes[0].d = 0; p.fientes[0].z = p.fientes[0].z0 = LACHER_Z; p.fientes[0].vz = 0;
      for (let k = 0; k < 2 / dt && !p.nCoups; k++) avancer(p, dt, 0);
      expect(p.coups[0].quoi, `pas ${dt}, écart ${d}`).toBe(SUR_TETE);
    }
    // un coureur qui traverse l'aplomb d'un bout à l'autre d'un seul pas
    const c = seul(COURT, 3, 0.4); Object.assign(c.fientes[0], { la: true, s: 2, d: 0, z: 2.6, z0: 2.6, vz: 6 }); avancer(c, 1 / 4, 0);
    expect(c.coups[0].quoi).toBe(SUR_TETE);
  });
});

describe('la partie', () => {
  it('est la même pour la même graine, et change avec elle', () => {
    const jouer = (g: number) => { const p = nouvellePartie(g); let h = 0; for (let k = 0; k < 3000; k++) { if (k % 130 === 7) appuyer(p); avancer(p, DT, Math.sign((k >> 6) % 3 - 1)); for (const q of p.passants) if (q.la) h = (h * 31 + Math.round(q.d * 1e6) + Math.round(q.s * 1e6)) | 0; } return `${h}/${p.score}/${p.entres}`; };
    expect(jouer(42)).toBe(jouer(42)); expect(jouer(42)).not.toBe(jouer(43));
    const p = nouvellePartie(9), vierge = JSON.stringify(p); for (let k = 0; k < 900; k++) avancer(p, DT, 1);
    recommencer(p, 9); const q = JSON.parse(JSON.stringify(p)); for (const o of q.passants) if (!o.la) Object.assign(o, JSON.parse(vierge).passants[11]);
    expect(q.passants.slice(0, 3)).toEqual(JSON.parse(vierge).passants.slice(0, 3)); expect(p.h).toBe(JSON.parse(vierge).h);
  });
  it('le ventre : trois coups, puis il faut attendre', () => {
    const p = nouvellePartie(5); let n = 0; for (let k = 0; k < 60 * 2.1; k++) { if (appuyer(p)) n++; avancer(p, DT, 0); }
    expect(n).toBe(COUPS + 1);   // le quatrième : une recharge a eu lieu pendant les trois premiers
    const q = nouvellePartie(5); q.ventre = 0; expect(appuyer(q)).toBe(false); for (let k = 0; k < RECHARGE / DT - 3; k++) avancer(q, DT, 0); expect(appuyer(q)).toBe(false);
    for (let k = 0; k < 6; k++) avancer(q, DT, 0); expect(appuyer(q)).toBe(true); expect(appuyer(q)).toBe(false);
  });
  it('dure 60 s, puis plus rien ne bouge ; une fiente partie finit sa chute', () => {
    const p = nouvellePartie(3); let k = 0; for (; !p.fini && k < 5000; k++) { if (p.t > DUREE - 0.2) appuyer(p); avancer(p, DT, 0); }
    expect(p.nCoups).toBe(1); expect(k * DT).toBeGreaterThan(DUREE + 1); expect(k * DT).toBeLessThan(DUREE + 2);
    const h = JSON.stringify(p); avancer(p, DT, 1); expect(appuyer(p)).toBe(false); expect(JSON.stringify(p)).toBe(h);
  });
  it('les têtes d\'affilée montent le multiplicateur, le sol le remet à zéro', () => {
    let p = seul(MARCHE, 1.25, 9); let total = 0;
    for (let n = 1; n <= COMBO_MAX + 1; n++) { Object.assign(p.passants[0], { d: 9, d0: 9, touche: -1, va: 1.25 }); p.nCoups = 0; p.ventre = COUPS; p = tir(p, 1.25 * DELAI); total += POINTS.marche * Math.min(n, COMBO_MAX); expect(p.score).toBe(total); for (let k = 0; k < 20; k++) avancer(p, DT, 0); }
    p.passants[0].la = false; p.nCoups = 0; p.ventre = 3; appuyer(p); for (let k = 0; k < 110; k++) avancer(p, DT, 0);
    expect(p.combo).toBe(0); expect(p.meilleur).toBe(COMBO_MAX);
  });
  it('les passants restent sur le trottoir, ne se traversent pas, sont douze au plus et de toutes sortes', () => {
    const vus = new Set<number>(); let plus = 0, serres = 0, pas = 0, debut = 0, fin = 0;
    for (let g = 1; g <= 12; g++) {
      const p = nouvellePartie(g * 977);
      for (let k = 0; k < 3600; k++) {
        avancer(p, DT, 0); const la = p.passants.filter(q => q.la); plus = Math.max(plus, la.length); if (k < 600) debut += la.length; if (k >= 3000) fin += la.length;
        for (const q of la) { vus.add(q.genre); expect(q.s).toBeGreaterThan(0.6); expect(q.s).toBeLessThan(3.4); expect(Math.abs(q.s - q.s0)).toBeLessThan(0.02); }
        for (let i = 0; i < la.length; i++) for (let j = 0; j < i; j++) { pas++; const e = Math.hypot(la[i].s - la[j].s, la[i].d - la[j].d); if (e < 0.32) serres++; }
      }
    }
    expect([...vus].sort()).toEqual([0, 1, 2, 3]); expect(plus).toBeLessThanOrEqual(PASSANTS); expect(plus).toBeGreaterThan(8);
    expect(fin).toBeGreaterThan(1.8 * debut); expect(serres / pas).toBeLessThan(0.001);
  });
  it('le pigeon reste sur sa branche', () => {
    const p = nouvellePartie(1); for (let k = 0; k < 200; k++) avancer(p, DT, 1); expect(p.s).toBe(BUTEE[1]); for (let k = 0; k < 300; k++) avancer(p, DT, -1); expect(p.s).toBe(BUTEE[0]);
  });
  it('un touché s\'arrête, proteste, puis repart', () => {
    const p = tir(seul(MARCHE, 1.25, 9), 1.25 * DELAI), q = p.passants[0], d = q.d;
    for (let k = 0; k < 60; k++) avancer(p, DT, 0); expect(immobile(q)).toBe(true); expect(Math.abs(q.d - d)).toBeLessThan(0.4);
    for (let k = 0; k < (REACTION.poing + 1) * 60; k++) avancer(p, DT, 0); expect(q.touche).toBe(-1); expect(q.va).toBeCloseTo(1.25, 2); expect(q.tache).toBe(1);
  });
});

// ------------------------------------------------------------------ difficulté
/** Joue une partie : `avance` s d'anticipation (0 : il tire quand la tête est à l'aplomb), le temps de réaction et l'écart de la main d'un humain compris. */
function joueur(graine: number, avance: number, tremble = 0.07): Partie {
  const p = nouvellePartie(graine); let h = graine; const al = () => { h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((h >>> 8) & 0xffff) / 65536 - 0.5; };
  let cible = -1, qui = -1, erreur = 0;
  while (!p.fini) {
    let cote = 0;
    if (p.geste < 0) {
      const dans = (q: Partie['passants'][0]) => q.la && q.touche < 0 && q.genre !== ABRI ? (-q.d * q.sens) / Math.max(q.va, 0.01) - avance : -1;
      if (cible >= 0 && (p.passants[cible].n !== qui || dans(p.passants[cible]) + erreur < -0.1)) cible = -1;
      if (cible < 0) { let m = 1e9; p.passants.forEach((q, i) => { const e = dans(q), val = (q.va < 0.25 ? 3 : 0) + e; if (e > 0.35 && Math.abs(q.d) < (q.sens < 0 ? 7.5 : 3) && Math.abs(q.s - p.s) < 1.6 * (e + 0.2) && val < m) { m = val; cible = i; qui = q.n; erreur = al() * 2 * tremble; } }); }
      if (cible >= 0) {
        const q = p.passants[cible]; cote = Math.max(-1, Math.min(1, (q.s - p.s) * 6));
        if (q.va < 0.25 ? Math.abs(q.d) < 0.2 && Math.abs(q.s - p.s) < 0.15 : dans(q) + erreur <= 0 && Math.abs(q.s - p.s) < 0.3) { appuyer(p); cible = -1; }
      }
    }
    avancer(p, DT, cote);
  }
  return p;
}
it('qui tire à l\'aplomb marque peu, qui anticipe marque bien', () => {
  const graines = Array.from({ length: 24 }, (_, i) => 1000 + i * 37), moy = (f: (p: Partie) => number, a: number, tr: number) => graines.reduce((s, g) => s + f(joueur(g, a, tr)), 0) / graines.length;
  const naif = moy(p => p.score, 0, 0.07), bon = moy(p => p.score, DELAI, 0.07), moyen = moy(p => p.score, DELAI, 0.28);
  expect(naif).toBeLessThan(0.1 * bon); expect(bon).toBeGreaterThan(2500); expect(moyen).toBeGreaterThan(3 * naif); expect(moyen).toBeLessThan(0.8 * bon);
});

it('le record : abîmé, absent, battu', () => {
  expect(lireRecordPigeon(null)).toEqual({ score: 0, tetes: 0, combo: 0, vu: false });
  // une partie finie à 0 point n'est pas une première partie
  expect(lireRecordPigeon(JSON.stringify(noterRecord(lireRecordPigeon(null), { score: 0, tetes: 0, meilleur: 0 }).r)).joue).toBe(true);
  for (const t of ['{', '[]', '3', '{"score":-1}', '{"score":"9"}', '{"score":1e9}', '{"score":1.5}']) expect(lireRecordPigeon(t).score, t).toBe(0);
  const a = noterRecord(lireRecordPigeon(null), { score: 700, tetes: 5, meilleur: 2 }); expect(a.neuf).toBe(true); expect(lireRecordPigeon(JSON.stringify(a.r))).toEqual({ score: 700, tetes: 5, combo: 2, vu: true, joue: true });
  const b = noterRecord(a.r, { score: 600, tetes: 6, meilleur: 1 }); expect(b.neuf).toBe(false); expect(b.r).toEqual({ score: 700, tetes: 6, combo: 2, vu: true, joue: true });
});
it('on entre et on sort hors de l\'image', () => { expect(ENTREE.devant).toBeGreaterThan(10); expect(ENTREE.derriere).toBeLessThan(-5); });
