// T764 : des courses entières à plusieurs téléphones, sans navigateur : la session de chacun (shared/gp-enligne.ts) et le code du
// serveur (server/gp.ts), reliés par un réseau simulé (retard, à-coups, coupures). Le temps est simulé : rien ne dépend de la machine.
// Le même code passe par de vraies connexions dans gp-salon.test.mjs.
import { expect, vi } from 'vitest';
import { EPREUVE_GP } from '@shared/records';
import { verifier } from '@shared/trace/verif';
import { F1_CAR, makeCar, stepCar } from '@shared/car';
import { nouveauDrs, ouvrirDrs, OUVERT, reglageDrs, stepDrs } from '@shared/drs';
import { BARRIERES, classement, COULOIR, grille, LONGUEUR, pose, TOURS } from '@shared/gp';
import { piloter } from '@shared/gp-pilote';
import { SessionGp } from '@shared/gp-enligne';
import { AVANCE_MS, SIEGES } from '@shared/gp-salon';
import { STATICS } from '@shared/world';
import { desinscrire, inscrire } from '@shared/zones';
import { ouvrirGp } from '../../server/gp.ts';
import { tranches } from './tranches';

// T1203 : 4 fichiers (`gp-enligne-1` à `gp-enligne-4.test.mjs`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 4, COUPES = [3, 4, 9];
const T = tranches(PARTS, COUPES), { afterAll, beforeAll, describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = part => T.jouer(part);

// ce que la page proposerait au leaderboard (B1144)
const vu = vi.hoisted(() => []);
vi.mock('../src/jeu/monde', () => ({ el: () => ({ textContent: '', replaceChildren() {}, append() {} }) }));
vi.mock('../src/jeu/records', () => ({ noter: (_id, t, tr) => { vu.push({ t, tr }); return 'inconnu'; }, avant: () => 'inconnu', bat: () => false, envois: { relancer: () => {}, meilleurs: () => [], connu: () => false } }));

// le circuit comme en jeu : ses murets, et le droit d'y rouler
beforeAll(() => { STATICS.push(...BARRIERES); inscrire(COULOIR); });
afterAll(() => { for (const b of BARRIERES) STATICS.splice(STATICS.indexOf(b), 1); desinscrire(COULOIR.nom); });
const DT = 1 / 60;
/** Le monde : un serveur, des téléphones aux horloges décalées, et des messages qui arrivent dans l'ordre, après `rtt`/2 ms et un à-coup. */
function monde({ rtt = 80, gigue = 30, graine = 11 } = {}) {
  const w = { t: 0, tel: [], files: [], g: graine };
  const alea = () => (w.g = w.g * 16807 % 2147483647) / 2147483647;
  const poste = (lien, sens, f) => {
    if (lien.coupe) return;
    const a = Math.max(lien[sens] ?? 0, w.t + rtt / 2 + alea() * gigue, lien.bouche ?? 0); lien[sens] = a; w.files.push({ a, f, lien });
  };
  w.gp = ouvrirGp({
    texte: (p, o) => { const m = JSON.parse(JSON.stringify(o)); p.q.recus += JSON.stringify(o).length + 4; poste(p.lien, 'bas', () => p.q.s.recevoir(m)); },
    trame: (p, t) => { p.q.recus += t.length + 2; p.q.trames++; poste(p.lien, 'bas', () => p.q.s.trame(t, p.q.c, p.q.autos)); },
  });
  let id = 0;
  w.relie = q => { q.lien = {}; const p = q.p = { id: ++id, name: q.nom, ready: true, vu: w.t, actif: 0, cd: {}, q, lien: q.lien }; if (q.s.coupe) q.s.reliee(); return p; };
  w.coupe = q => { q.lien.coupe = true; const p = q.p; w.gp.quitte(p, w.t); q.s.coupee(); };
  w.ajoute = (nom, o = {}) => {
    const q = { nom, dec: (w.tel.length + 1) * 12345, c: null, autos: Array.from({ length: SIEGES }, () => makeCar(0, 0, 0)), entrees: Array.from({ length: 7 }, () => ({ steer: 0, throttle: 0, brake: 0, handbrake: false })), moi: { steer: 0, throttle: 0, brake: 0, handbrake: false }, pretA: 0, recus: 0, envoyes: 0, trames: 0, gele: false, drs: nouveauDrs(), gaz: new Float32Array(SIEGES), frein: new Float32Array(SIEGES), aspiMax: 0, ouverts: 0, ...o };
    q.s = new SessionGp(m => { const p = q.p, t = JSON.stringify(m); q.envoyes += t.length + 8; poste(q.lien, 'haut', () => { p.vu = w.t; w.gp.message(p, JSON.parse(t), w.t); }); }, () => w.t + q.dec);
    w.tel.push(q); w.relie(q); return q;
  };
  const pasTel = q => {
    const s = q.s; if (q.gele) return; s.sonder();
    if (s.ou !== 'course') { q.c = null; return; }
    if (!q.c) { q.drs = nouveauDrs(); q.c = s.course(); q.c.grille.forEach((r, k) => { const g = grille(r); Object.assign(q.autos[k], makeCar(g.x, g.y, g.h)); }); }
    const c = q.c, reglage = k => reglageDrs(q.drs, k), ouvert = k => q.drs.etat[k] === OUVERT;
    if (c.ph === 'feux') { const g = grille(c.grille[0]); Object.assign(q.autos[0], makeCar(g.x, g.y, g.h)); }
    else if (q.conduit) q.conduit(q); else { const f = reglage(0); stepCar(q.autos[0], piloter(c, q.autos, 0, f, DT, q.moi), f, DT); }
    s.pas(c, q.autos, q.entrees, reglage, ouvert, w.t >= q.pretA, DT);
    // aspiration et DRS comme en jeu (jeu/gp.ts, `pasDrs`) ; mon volet s'ouvre dès qu'il est prêt
    for (let k = 0; k < SIEGES; k++) { const e = k ? q.entrees[k - 1] : q.moi, ici = !k || s.mienne(k); q.gaz[k] = ici ? e.throttle : 0; q.frein[k] = e.brake; }
    stepDrs(q.drs, c, q.autos, q.gaz, q.frein, DT); ouvrirDrs(q.drs, 0, q.gaz[0], q.frein[0]);
    q.aspiMax = Math.max(q.aspiMax, q.drs.aspi[0]); if (q.drs.etat[0] === OUVERT) q.ouverts++;
  };
  /** Avance de `ms` ; `chaque` est appelé après chaque pas. */
  w.avance = (ms, chaque) => {
    for (const fin = w.t + ms; w.t < fin;) {
      const avant = w.t; w.t += 1000 / 60;
      const dus = w.files.filter(m => m.a <= w.t); if (dus.length) { w.files = w.files.filter(m => m.a > w.t); for (const m of dus.sort((a, b) => a.a - b.a)) if (!m.lien.coupe) m.f(); }
      if (Math.floor(avant * 15 / 1000) !== Math.floor(w.t * 15 / 1000)) w.gp.tour(w.t);
      for (const q of w.tel) pasTel(q);
      if (chaque?.() === false) return;
    }
  };
  return w;
}
/** n téléphones, en course, `t` secondes après le vert. */
function enCourse(n, t, o) {
  const w = monde(o); for (let k = 0; k < n; k++) w.ajoute('ABCDEFGH'[k]).s.entrer(), w.avance(300);
  if (n < SIEGES) w.tel[0].s.lancer(); w.avance(AVANCE_MS + 400); const q = w.tel[0]; w.avance(20_000, () => q.c.t < t); return w;
}
/** Où la place `s` est montrée chez q. */
const vue = (q, s) => q.autos[q.s.rangLocal(s)];
const ecart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pourcentile = (l, p) => l.sort((a, b) => a - b)[Math.floor(l.length * p)];

describe('T764 : une course à plusieurs', () => {
  it('même grille, mêmes feux et même vert pour tous, horloges différentes et réseau irrégulier', () => {
    const w = monde({ rtt: 160, gigue: 80 }), l = [0, 1, 2].map(k => w.ajoute('ABC'[k])); for (const q of l) { q.s.entrer(); w.avance(300); }
    l[0].s.lancer(); const vert = []; w.avance(12_000, () => { l.forEach((q, k) => { if (q.c?.ph === 'course') vert[k] ??= w.t; }); });
    expect(vert.length).toBe(3); expect(Math.max(...vert) - Math.min(...vert)).toBeLessThan(60);
    for (let s = 0; s < SIEGES; s++) expect(new Set(l.map(q => q.c.grille[q.s.rangLocal(s)])).size).toBe(1);
    for (const q of l) expect(q.c.grille[0]).toBeGreaterThanOrEqual(SIEGES - 3);
  });
  it('un téléphone dont les lieux tardent ne bloque pas les autres ; il part quand ils sont là, et les voit partis', () => {
    const w = monde(), a = w.ajoute('A'), b = w.ajoute('B', { pretA: 45_000 }); a.s.entrer(); w.avance(300); b.s.entrer(); w.avance(300); a.s.lancer();
    w.avance(40_000); expect(a.c.ph).toBe('course'); expect(a.c.t).toBeGreaterThan(3); expect(b.c.ph).toBe('feux'); expect(ecart(vue(b, 0), a.autos[0])).toBeLessThan(4);
    // les concurrents sont conduits par quelqu'un qui roule, même si B était désigné
    w.avance(6500); expect(b.c.ph).toBe('course'); expect(Math.abs(a.c.t - b.c.t)).toBeLessThan(0.06);
  });
  // Une seule course ne mesure rien : un choc de plus ou de moins (quelques centimètres de trajectoire, l'à-coup d'un message) change la
  // suite. Sur 100 graines, sur main comme avec l'anneau de T702, 10 à 24 % des courses dépassaient l'une des limites d'une course isolée.
  // Les limites portent donc sur la course médiane de neuf ; la pire a son propre plafond, plus large.
  const GRAINES = Array.from({ length: 9 }, (_, k) => 11 + 7919 * k);
  /** Une course de 40 s à trois : écart médian, 99e centile et pas le plus irrégulier (m), et la plus forte aspiration reçue. */
  function montre(o) {
    const w = enCourse(3, 5, o), [a, b] = w.tel, e = [], sauts = [];
    let avant = null, va = null;
    w.avance(40_000, () => {
      for (const q of w.tel) for (const r of w.tel) if (q !== r) e.push(ecart(vue(q, r.s.etat.s), r.autos[0]));
      const v = vue(b, 0), reel = a.autos[0];
      if (avant) sauts.push(Math.abs(ecart(v, avant) - ecart(reel, va)));
      avant = { x: v.x, y: v.y }; va = { x: reel.x, y: reel.y };
    });
    return [pourcentile(e, 0.5), pourcentile(e, 0.99), Math.max(...sauts), Math.max(...w.tel.map(q => q.aspiMax))];
  }
  for (const [nom, o, typique, pire] of [['réseau courant', { rtt: 80, gigue: 30 }, [0.8, 2, 0.4], [1, 3, 1]], ['réseau lent et irrégulier', { rtt: 250, gigue: 120 }, [2, 6, 1.2], [3, 10, 4]]])
    it(`${nom} : chaque voiture est montrée où elle est vraiment, et avance sans à-coup`, () => {
      const courses = GRAINES.map(graine => montre({ ...o, graine })), rangs = k => courses.map(c => c[k]).sort((a, b) => a - b);
      const med = [0, 1, 2].map(k => rangs(k)[4]), max = [0, 1, 2].map(k => rangs(k)[8]), txt = l => l.map(x => x.toFixed(2)).join(' / ');
      console.log(`${nom} : écart médian / 99e centile / pas le plus irrégulier (m), course médiane ${txt(med)}, pire ${txt(max)}`);
      for (let k = 0; k < 3; k++) { expect(med[k]).toBeLessThan(typique[k]); expect(max[k]).toBeLessThan(pire[k]); }
      expect(rangs(3)[0]).toBeGreaterThan(0.5);
    }, 120_000);
  it('celui qui conduit les concurrents s\'en va : un autre les prend sans saut ni arrêt, chez tous', () => {
    const w = enCourse(3, 8), [a, b, c] = w.tel; expect(b.s.etat.ia).toBe(0); w.coupe(a);
    const av = new Map(); let saut = 0, lent = Infinity;
    w.avance(6000, () => { for (const q of [b, c]) for (let s = 3; s < SIEGES; s++) {
      const v = vue(q, s), cle = q.nom + s, p = av.get(cle); if (p) saut = Math.max(saut, Math.abs(ecart(v, p) - p.v / 60)); av.set(cle, { x: v.x, y: v.y, v: Math.hypot(v.vx, v.vy) }); lent = Math.min(lent, Math.hypot(v.vx, v.vy)); } });
    expect(b.s.etat.ia).not.toBe(0); console.log(`relève : pas le plus irrégulier ${saut.toFixed(2)} m, vitesse la plus basse ${lent.toFixed(1)} m/s`);
    expect(saut).toBeLessThan(0.5); expect(lent).toBeGreaterThan(10);
    for (let s = 3; s < SIEGES; s++) expect(ecart(vue(b, s), vue(c, s))).toBeLessThan(3);
    // la voiture de l'absent a quitté la piste ; le reste continue
    expect(vue(b, 0).x).toBeGreaterThan(5000); expect(b.c.ph).toBe('course');
  });
  it('coupé dix secondes, puis revenu : sa place, sa voiture et ses mètres courus', () => {
    const w = enCourse(2, 10), [a, b] = w.tel; w.coupe(b); w.avance(10_000); expect(vue(a, 1).x).toBeGreaterThan(5000); expect(b.c.ph).toBe('course');
    w.relie(b); w.avance(1500); expect(b.s.etat.s).toBe(1); expect(ecart(vue(a, 1), b.autos[0])).toBeLessThan(3); expect(Math.abs(a.c.pilotes[a.s.rangLocal(1)].couru - b.c.pilotes[0].couru)).toBeLessThan(5);
  });
  it('le serveur a redémarré : la course se finit seul, tous les concurrents conduits ici', () => {
    const w = enCourse(2, 10), [a] = w.tel, tard = { ...a.s.etat, t: 'gp', e: 'course', cl: [1, 0] };
    a.s.recevoir({ t: 'gp', e: 'perdue', n: a.s.etat.n }); a.s.recevoir(tard); expect(a.s.etat.cl).toBeFalsy(); a.envoyes = 0; w.avance(3000); expect(a.envoyes).toBeLessThan(200);
    for (let k = 1; k < SIEGES; k++) if (a.s.placeDe(k) !== 1) expect(a.s.mienne(k)).toBe(true); expect(vue(a, 1).x).toBeGreaterThan(5000);
  });
  /** B, arrêté en travers de la route ; A lui rentre dedans (ou passe à côté : témoin). */
  function choc(decale) {
    const w = enCourse(2, 6), [a, b] = w.tel, p = pose(700, 0, { x: 0, y: 0, h: 0 });
    for (const q of w.tel) q.conduit = r => stepCar(r.autos[0], { steer: 0, throttle: 0, brake: 0, handbrake: false }, F1_CAR, DT);
    const d = pose(700 - 30, decale, { x: 0, y: 0, h: 0 }); Object.assign(b.autos[0], makeCar(p.x, p.y, p.h)); Object.assign(a.autos[0], makeCar(d.x - Math.cos(p.h) * 40, d.y - Math.sin(p.h) * 40, p.h));
    w.avance(1500); Object.assign(a.autos[0], makeCar(d.x, d.y, p.h)); a.autos[0].vx = Math.cos(p.h) * 25; a.autos[0].vy = Math.sin(p.h) * 25; a.autos[0].vf = 25;
    let min = Infinity, vb = 0; w.avance(3000, () => { min = Math.min(min, ecart(a.autos[0], vue(a, 1))); vb = Math.max(vb, Math.hypot(b.autos[0].vx, b.autos[0].vy)); });
    return { min, vb, va: Math.hypot(a.autos[0].vx, a.autos[0].vy) };
  }
  it('un choc se voit des deux côtés : personne ne traverse, celui qui est heurté part ; à côté, rien ne bouge', () => {
    const r = choc(0), t = choc(5); console.log(`choc : au plus près ${r.min.toFixed(2)} m, le heurté prend ${r.vb.toFixed(1)} m/s ; témoin ${t.vb.toFixed(1)} m/s`);
    expect(r.min).toBeGreaterThan(1.5); expect(r.vb).toBeGreaterThan(3); expect(t.vb).toBeLessThan(0.2);
  });
  it('trois tours : même classement partout, celui du serveur ; un pilote qui quitte est dernier ; débit mesuré', () => {
    const w = enCourse(3, 1), [a, b, c] = w.tel; for (const q of w.tel) q.recus = q.envoyes = q.trames = 0; const t0 = w.t;
    w.avance(60_000); const s = (w.t - t0) / 1000; console.log(`débit par pilote : ${w.tel.map(q => `reçoit ${(q.recus / s).toFixed(0)}, envoie ${(q.envoyes / s).toFixed(0)} o/s`).join(' ; ')}`);
    expect(a.trames / s).toBeGreaterThan(13); expect(a.recus / s).toBeLessThan(3000);
    c.s.sortir(); w.avance(400_000, () => a.c.ph !== 'fini' || b.c.ph !== 'fini');
    expect(Math.max(a.ouverts, b.ouverts)).toBeGreaterThan(60);
    expect(a.c.ph).toBe('fini'); const cl = a.s.etat.cl; expect(b.s.etat.cl).toEqual(cl); expect(cl.at(-1)).toBe(2); expect([...cl].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    // les deux humains sont arrivés, et chacun lit le temps que l'autre a fait
    expect(a.c.pilotes[a.s.rangLocal(1)].fini).toBeCloseTo(b.c.pilotes[0].fini, 2); expect(b.s.etat.l[1][3]).toBeGreaterThan(150); expect(a.c.pilotes[0].couru).toBeGreaterThan(TOURS * LONGUEUR);
    const arrives = classement(a.c).filter(k => a.c.pilotes[k].fini !== Infinity).map(k => a.s.placeDe(k)); expect(cl.slice(0, arrives.length)).toEqual(arrives);
    // ENCORE : le groupe se retrouve au salon
    b.s.entrer(); w.avance(300); a.s.entrer(); w.avance(300); expect(a.s.salon.map(l => l[1])).toEqual(['B', 'A']);
  }, 60_000);
});

describe('B1144 : un tour honnête en ligne passe la relecture', () => {
  it('à quatre, contacts compris, le jeu d’un téléphone gelé deux fois : chacun de ses tours compte', async () => {
    const R = await import('../src/jeu/gp-record'); R.brancherRecordGp(); vu.length = 0;
    const w = monde(), l = [0, 1, 2, 3].map(k => w.ajoute('ABCD'[k])); for (const q of l) { q.s.entrer(); w.avance(300); }
    l[0].s.lancer(); w.avance(AVANCE_MS - 500); const q = l[1]; let parti = false, pas = 0;
    w.avance(400_000, () => {
      if (!q.c || q.gele) { if (q.gele && w.t >= q.gele) q.gele = 0; return; }
      if (!parti) { R.departRecordGp(q.autos[0]); parti = true; }
      R.pasRecordGp(q.c, q.autos[0], DT);
      // le premier gel avant le vert passé de peu, le second en plein tour
      if (q.c.ph === 'course' && (++pas === 60 || pas === 3000)) q.gele = w.t + 2500;
      return vu.length < TOURS;
    });
    expect(vu.length).toBe(TOURS); expect(q.ouverts).toBeGreaterThan(60); expect(q.aspiMax).toBeGreaterThan(0.5);
    for (const n of vu) expect(verifier(EPREUVE_GP, n.t, n.tr)).toBe(null);
  }, 90_000);
});
