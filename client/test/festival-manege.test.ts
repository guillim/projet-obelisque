// Le manège de l'obélisque (shared/festival-manege.ts) : il ne tourne jamais tout seul ; l'effort des cyclistes le lance doucement,
// jusqu'à une vitesse bornée (plus haute à plusieurs) ; lâché, il ralentit et s'arrête ; les chaises pendent droit au repos et
// s'écartent avec la vitesse ; les postes sont sur l'île de l'obélisque, hors de son socle, et on y arrive à pied.
import { describe, expect, it } from 'vitest';
import { elanManege, manegeNeuf, MECA, N_POSTES, pasManege, PLATEFORME, POSTES, poserManege, presPoste, SOLIDES_MANEGE, type Manege } from '@shared/festival-manege';
import { chaises, MANEGE } from '@shared/festival';
import { SOLIDS, STATICS, surfaceAt } from '@shared/world';
import { makeWalker, stepWalker } from '@shared/walker';
import { foot } from '../src/tuning';

const DT = 1 / 60;
/** Joue `s` secondes avec `n(t)` cyclistes ; rend la plus forte variation de vitesse d'un pas à l'autre (rad/s²). */
function jouer(r: Manege, s: number, n: (t: number) => number) {
  let saut = 0;
  for (let i = 0; i < s / DT; i++) { const w = r.w; pasManege(r, DT, n(i * DT)); saut = Math.max(saut, Math.abs(r.w - w) / DT); }
  return saut;
}

describe('manège de l’obélisque : il ne tourne que si l’on pédale', () => {
  it('sans personne, rien ne bouge, aussi longtemps qu’on attende', () => {
    const r = manegeNeuf(); jouer(r, 600, () => 0);
    expect([r.a, r.w, r.effort, r.chaise]).toEqual([0, 0, 0, 0]);
  });
  it('un cycliste le lance doucement, sans à-coup, jusqu’à une vitesse bornée', () => {
    const r = manegeNeuf(), saut = jouer(r, 1, () => 1), w1 = r.w;
    jouer(r, 4, () => 1); const w5 = r.w; jouer(r, 40, () => 1);
    expect(w1).toBeGreaterThan(0); expect(w1).toBeLessThan(0.25 * r.w);   // démarre lentement
    expect(w5).toBeGreaterThan(w1); expect(r.w).toBeGreaterThan(w5);   // accélère
    expect(r.w).toBeLessThanOrEqual(MECA.plafond); expect(r.w).toBeGreaterThan(0.2);   // vitesse limite
    expect(saut).toBeLessThan(0.1);
  });
  it('à plusieurs, il va plus vite, sans dépasser son maximum', () => {
    const un = manegeNeuf(), quatre = manegeNeuf(), huit = manegeNeuf();
    jouer(un, 60, () => 1); jouer(quatre, 60, () => 4); jouer(huit, 60, () => 8);
    expect(quatre.w).toBeGreaterThan(un.w * 1.3); expect(huit.w).toBeLessThanOrEqual(MECA.max);
  });
  it('lâché, il ralentit sans à-coup et s’arrête de lui-même en moins de 40 s', () => {
    const r = manegeNeuf(); jouer(r, 40, () => 1);
    let prec = r.w, monte = false, t = 0;
    for (; t < 60 && r.w > 0; t += DT) { pasManege(r, DT, 0); if (r.w > prec + 1e-9) monte = true; prec = r.w; }
    expect(monte).toBe(false); expect(r.w).toBe(0); expect(t).toBeGreaterThan(8); expect(t).toBeLessThan(40);
    const a = r.a; jouer(r, 30, () => 0); expect(r.a).toBe(a);
  });
  it('les chaises pendent droit au repos, hors du socle, et s’écartent avec la vitesse, avec un retard', () => {
    expect(chaises(0).r).toBeGreaterThan(4.7 * Math.SQRT2); expect(chaises(0).z).toBeGreaterThan(8);
    const r = manegeNeuf(); jouer(r, 0.5, () => 1); const tot = r.chaise; jouer(r, 60, () => 1);
    expect(tot).toBeLessThan(0.01); expect(r.chaise).toBeGreaterThan(0.3); expect(r.chaise).toBeLessThanOrEqual(MECA.ecartMax);
    expect(chaises(r.chaise).r).toBeGreaterThan(MANEGE.bras + 2); expect(chaises(MECA.ecartMax).z).toBeGreaterThan(8);
    expect(elanManege(r)).toBe(1);
  });
});

describe('manège de l’obélisque : les postes', () => {
  it('huit vélos sur la plateforme, sur l’île, hors du socle, tournés vers la place', () => {
    expect(POSTES).toHaveLength(N_POSTES);
    for (const p of POSTES) {
      const r = Math.hypot(p.x, p.y); expect(r).toBeGreaterThan(PLATEFORME.r1 + 0.3); expect(r + 0.85).toBeLessThan(PLATEFORME.r2 + 0.01);
      expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeGreaterThan(4.7 + 0.6);
      expect(surfaceAt(p.x, p.y)).toBe('island'); expect(Math.cos(p.h - Math.atan2(p.y, p.x))).toBeCloseTo(1, 6);
      expect(presPoste(p.x, p.y)).toBe(POSTES.indexOf(p));
    }
    expect(presPoste(0, 12)).toBe(-1);
  });
  it('les vélos sont solides la nuit seulement ; on rejoint chaque poste à pied', () => {
    const n = [STATICS.length, SOLIDS.length];
    poserManege(true); poserManege(true); expect([STATICS.length, SOLIDS.length]).toEqual([n[0] + N_POSTES, n[1] + N_POSTES]);
    for (const p of POSTES) {
      const w = makeWalker(p.x * 1.6, p.y * 1.6, Math.atan2(-p.y, -p.x));
      for (let i = 0; i < 600 && presPoste(w.x, w.y) < 0; i++) { const d = Math.hypot(p.x - w.x, p.y - w.y); stepWalker(w, (p.x - w.x) / d, (p.y - w.y) / d, foot, [], DT); }
      expect(presPoste(w.x, w.y), `poste ${POSTES.indexOf(p)} : ${w.x.toFixed(2)}, ${w.y.toFixed(2)} vers ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`).toBe(POSTES.indexOf(p));
    }
    for (const s of SOLIDES_MANEGE) expect(s.kind === 'circle' && Math.hypot(s.x, s.y)).toBeLessThan(PLATEFORME.r2);
    poserManege(false); expect([STATICS.length, SOLIDS.length]).toEqual(n);
  });
});
