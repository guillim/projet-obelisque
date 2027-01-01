// B1144 : un tour honnête passe même après un arrêt du jeu en ligne, et la relecture refuse ce que la monoplace ne peut pas faire.
import { describe, expect, it, vi } from 'vitest';
import { courbure, BARRIERES, COULOIR, DEPART_S, grille, LONGUEUR, nouvelleCourse, pose, stepCourse, TOURS } from '@shared/gp';
import { collideCars, F1_CAR, makeCar, stepCar } from '@shared/car';
import { INDISPONIBLE, nouveauDrs, OUVERT, ouvrirDrs, reglageDrs, stepDrs, ZONES_DRS } from '@shared/drs';
import { piloter } from '@shared/gp-pilote';
import { STATICS } from '@shared/world';
import { desinscrire, inscrire } from '@shared/zones';
import { trajectoire } from '@shared/gp-pilote';
import { EPREUVE_GP } from '@shared/records';
import { debut, finir, makeTrace, noter } from '@shared/trace/trace';
import { LATERAL, verifier } from '@shared/trace/verif';
import { courseGp, toursGp } from './courses';

const vu = vi.hoisted(() => ({ notes: [] as { t: number; tr: string | null }[] }));
vi.mock('../src/jeu/monde', () => ({ el: () => ({ textContent: '', replaceChildren() {}, append() {} }) }));
vi.mock('../src/jeu/records', () => ({ noter: (_id: string, t: number, tr: string | null) => { vu.notes.push({ t, tr }); return 'inconnu'; }, avant: () => 'inconnu', bat: () => false, envois: { relancer: () => {}, meilleurs: () => [], connu: () => false } }));

/** Un tour forgé à vitesse constante le long de `ec`. */
function forge(v: number | ((s: number) => number), ec: (s: number) => number = () => 0): [number, string] {
  const r = makeTrace(); let s = DEPART_S, p = pose(s, ec(s)), t = 0; debut(r, p.x, p.y);
  while (s < DEPART_S + LONGUEUR) { s += 0.5; const q = pose(s, ec(s)); t += Math.hypot(q.x - p.x, q.y - p.y) / (typeof v === 'number' ? v : v(s)); p = q; noter(r, t, q.x, q.y); }
  return [Math.round(t * 100) / 100, finir(r, t, p.x, p.y)!];
}
const corde = (s: number): number => trajectoire(s);

describe('B1144 : le chrono du tour', () => {
  it('le jeu gelé quelques secondes en ligne (l’horloge saute) : chaque tour compte, au temps conduit', async () => {
    const R = await import('../src/jeu/gp-record');
    R.brancherRecordGp(); let parti = false, pas = 0, conduit = 0, saute = 0; const durees: number[] = [];
    courseGp(0, 1, (c, s, dt) => {
      if (!parti) { R.departRecordGp(s); parti = true; }
      // départ 3 s après le vert, puis un gel de 2 s toutes les 40 s : ce que fait `caler` (shared/gp-enligne.ts)
      if (c.ph !== 'feux') { if (pas === 0) { c.t += 3; saute += 3; } else if (pas % 2400 === 0) { c.t += 2; saute += 2; } pas++; conduit += dt; }
      R.pasRecordGp(c, s, dt); if (c.pilotes[0].tour > durees.length) durees.push(conduit);
    });
    expect(saute).toBeGreaterThan(10); expect(vu.notes.length).toBe(TOURS);
    vu.notes.forEach((n, i) => { expect(n.t).toBeCloseTo(durees[i] - (durees[i - 1] ?? 0), 6); expect(verifier(EPREUVE_GP, n.t, n.tr!)).toBe(null); });
  }, 60_000);
});

describe('B1144 : ce que la monoplace ne peut pas faire', () => {
  it('65 m/s de bout en bout (58,8 s), au milieu ou à la corde : refusé', () => {
    for (const ec of [undefined, corde]) { const [t, tr] = forge(65, ec); expect(t).toBeLessThan(60); expect(['virage', 'vitesse']).toContain(verifier(EPREUVE_GP, t, tr)); }
  });
  it('au-delà de ce que l’aspiration et le volet permettent, ralenti dans les virages : refusé par les mètres en trop', () => {
    // à la corde, 69 m/s en ligne droite, et jamais plus de 120 m/s² de côté, 30 m avant et après chaque courbe
    const allure = (s: number) => { let k = 1e-4; for (let d = -30; d <= 30; d += 3) k = Math.max(k, Math.abs(courbure(s + d))); return Math.min(69, Math.sqrt(120 / k)); };
    const [t, tr] = forge(allure, corde); expect(verifier(EPREUVE_GP, t, tr)).toBe('vitesse');
  });
  it('un virage pris trop vite, à une allure par ailleurs honnête : refusé', () => {
    // le plus serré du tracé, traversé à 90 % de la pointe de relecture ; partout ailleurs 50 m/s
    const r = makeTrace(); let s = DEPART_S, p = pose(s), t = 0; debut(r, p.x, p.y);
    let serre = 0, k = 0; for (let x = 0; x < LONGUEUR; x++) { const a = pose(x - 8), b = pose(x + 8); let d = b.h - a.h; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / 16; if (d > k) { k = d; serre = x; } }
    const vite = Math.ceil(Math.sqrt(1.3 * LATERAL / k));
    while (s < DEPART_S + LONGUEUR) { s += 0.5; const q = pose(s); const pres = Math.abs((((s - serre) % LONGUEUR) + LONGUEUR * 1.5) % LONGUEUR - LONGUEUR / 2) < 40; t += Math.hypot(q.x - p.x, q.y - p.y) / (pres ? Math.min(70, vite) : 50); p = q; noter(r, t, q.x, q.y); }
    expect(verifier(EPREUVE_GP, Math.round(t * 100) / 100, finir(r, t, p.x, p.y)!)).toBe('virage');
  });
  it('témoin : 55 m/s passe, au milieu comme à la corde', () => {
    for (const ec of [undefined, corde]) { const [t, tr] = forge(55, ec); expect(verifier(EPREUVE_GP, t, tr)).toBe(null); }
  });
});

describe('B1144 : les tours honnêtes passent', () => {
  it('à huit, mêlée, DRS honnête, frein à main par à-coups : aucun tour refusé', () => {
    const DT = 1 / 60, c = nouvelleCourse(), autos = c.grille.map(r => { const g = grille(r); return makeCar(g.x, g.y, g.h); }), drs = nouveauDrs();
    const entrees = autos.map(() => ({ steer: 0, throttle: 0, brake: 0, handbrake: false })), gaz = new Float32Array(8), frein = new Float32Array(8);
    const traces = autos.map(a => { const r = makeTrace(); debut(r, a.x, a.y); return r; }), depuis = autos.map(() => 0), tour = autos.map(() => 0);
    let juges = 0;
    STATICS.push(...BARRIERES); inscrire(COULOIR);
    try {
      for (let i = 0; i < 60 * 600 && c.pilotes.some(p => p.tour < TOURS); i++) {
        if (c.ph !== 'feux') for (let k = 0; k < 8; k++) {
          const f1 = reglageDrs(drs, k), inp = piloter(c, autos, k, f1, DT, entrees[k]);
          if (k === 0) ouvrirDrs(drs, 0, inp.throttle, inp.brake);
          inp.handbrake = (i + k * 97) % 700 < 12; gaz[k] = inp.throttle; frein[k] = inp.brake; stepCar(autos[k], inp, f1, DT);
        }
        for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) collideCars(autos[a], autos[b], F1_CAR);
        stepCourse(c, autos, DT); stepDrs(drs, c, autos, gaz, frein, DT);
        if (c.ph === 'feux') continue;
        for (let k = 0; k < 8; k++) {
          if (tour[k] >= TOURS) continue;
          if (c.pilotes[k].tour > tour[k]) {
            const t = c.t - depuis[k]; tour[k]++; depuis[k] = c.t;
            expect(verifier(EPREUVE_GP, Math.round(t * 100) / 100, finir(traces[k], t, autos[k].x, autos[k].y)!)).toBe(null); juges++;
            debut(traces[k], autos[k].x, autos[k].y);
          } else noter(traces[k], c.t - depuis[k], autos[k].x, autos[k].y);
        }
      }
    } finally { desinscrire(COULOIR.nom); for (const b of BARRIERES) STATICS.splice(STATICS.indexOf(b), 1); }
    expect(juges).toBe(8 * TOURS);
  }, 90_000);
});

describe('B1141 : les tours honnêtes dans l’aspiration passent', () => {
  // le pire qu’un tour honnête permette : une voiture devant tout le tour, le volet ouvert dans ses seules zones, passé le premier tour
  const d = nouveauDrs(); d.aspi[0] = 1;
  const aspire = (tour: number, s: number) => { d.etat[0] = tour > 0 && ZONES_DRS.some(z => s >= z.de && s < z.a) ? OUVERT : INDISPONIBLE; return reglageDrs(d, 0); };
  it('à la limite des pneus, aspiré de bout en bout : les trois tours sont pris', () => {
    const tours = toursGp(0, 6, aspire);
    expect(tours.length).toBe(TOURS);
    for (const q of tours) expect(verifier(EPREUVE_GP, q.s, q.tr)).toBe(null);
  }, 60_000);
  it('forgé à allure constante le long de la corde : aucune allure plus vive ne passe', () => {
    for (let v = 65; v < 72; v += 0.5) { const [t, tr] = forge(v, corde); expect(verifier(EPREUVE_GP, t, tr), `${v} m/s, ${t} s`).not.toBe(null); }
  }, 60_000);
});
