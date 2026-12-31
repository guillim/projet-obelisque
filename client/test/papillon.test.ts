// Le papillon à balançoire (shared/festival-papillon.ts) : sa place (trottoir du sud, hors des voies et des autres pièces), ses solides, le
// pendule (rien ne bouge sans poussée ; des poussées en rythme lancent la balançoire ; l'élan se perd), et des ailes menées par elle.
import { describe, expect, it } from 'vitest';
import { AILE, balancoireNeuve, DEVANT_ASSISE, PAPILLON, PENDULE, pasBalancoire, poserPapillon, presBalancoire, SOLIDES_PAPILLON } from '@shared/festival-papillon';
import { SOLIDS, STATICS, surfaceAt } from '@shared/world';
import { surPiste } from '@shared/playa';
import { cerclesFestival } from '@shared/festival';
import { makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { foot } from '../src/tuning';

const DT = 1 / 60;
/** Joue `s` secondes ; `pousse(t, b)` dit si l'on pousse à cet instant. Rend la plus grande amplitude et la course des ailes. */
function jouer(s: number, pousse: (t: number, b: ReturnType<typeof balancoireNeuve>) => boolean, b = balancoireNeuve()) {
  let amp = 0, aMin = Infinity, aMax = -Infinity, vAile = 0;
  for (let i = 0; i < s / DT; i++) { const avant = b.aile; pasBalancoire(b, DT, pousse(i * DT, b)); amp = Math.max(amp, Math.abs(b.a)); aMin = Math.min(aMin, b.aile); aMax = Math.max(aMax, b.aile); vAile = Math.max(vAile, Math.abs(b.aile - avant) / DT); }
  return { b, amp, aMin, aMax, vAile };
}
/** Pousse une fois par passage au bas de la course, dans le sens de la marche (comme un joueur attentif). */
const enRythme = (_t: number, b: { a: number; w: number }) => Math.abs(b.a) < 0.08;

describe('papillon : sa place', () => {
  it('sur le trottoir du sud, hors des voies, de la piste des éléphants et des autres pièces', () => {
    for (let dx = -9; dx <= 9; dx += 1.5) for (let dy = -9; dy <= 9; dy += 1.5) {
      if (dx * dx + dy * dy > 81) continue;
      expect(surfaceAt(PAPILLON.x + dx, PAPILLON.y + dy), `${dx},${dy}`).toBe('walk'); expect(surPiste(PAPILLON.x + dx, PAPILLON.y + dy)).toBe(false);
    }
    expect(STATICS.some(o => Math.hypot(o.x - PAPILLON.x, o.y - PAPILLON.y) < 9)).toBe(false);
    for (const c of cerclesFestival()) expect(Math.hypot(c.x - PAPILLON.x, c.y - PAPILLON.y)).toBeGreaterThan(c.r + 10);
  });
  it('ses pieds sont solides la nuit seulement, et rien ne reste le jour', () => {
    const n = [STATICS.length, SOLIDS.length];
    poserPapillon(true); poserPapillon(true); expect([STATICS.length, SOLIDS.length]).toEqual([n[0] + 4, n[1] + 4]);
    for (const s of SOLIDES_PAPILLON) {   // on ne traverse pas un pied : poussé droit dessus, on reste à son contact
      const w = makeWalker(s.x - 3, s.y, 0); let d = Infinity; for (let i = 0; i < 180; i++) { stepWalker(w, 1, 0, foot, [], DT); d = Math.min(d, Math.hypot(w.x - s.x, w.y - s.y)); }
      expect(d).toBeGreaterThan((s.kind === 'circle' ? s.r : 0) + WALKER_R - 0.05);
    }
    poserPapillon(false); expect([STATICS.length, SOLIDS.length]).toEqual(n);
  });
  it('on arrive devant l’assise à pied, depuis la place', () => {
    poserPapillon(true);
    const w = makeWalker(DEVANT_ASSISE.x, DEVANT_ASSISE.y + 8, -Math.PI / 2);
    for (let i = 0; i < 400 && !presBalancoire(w.x, w.y); i++) stepWalker(w, 0, -1, foot, [], DT);
    poserPapillon(false);
    expect(presBalancoire(w.x, w.y)).toBe(true); expect(presBalancoire(DEVANT_ASSISE.x, DEVANT_ASSISE.y + 3)).toBe(false);
  });
});

describe('papillon : la balançoire mène les ailes', () => {
  it('sans personne, rien ne bouge : ni balançoire ni ailes, aussi longtemps qu’on attend', () => {
    const r = jouer(120, () => false);
    expect(r.amp).toBe(0); expect(r.aMin).toBeCloseTo(AILE.milieu, 9); expect(r.aMax).toBeCloseTo(AILE.milieu, 9);
  });
  it('des poussées en rythme la lancent ; elle ne dépasse jamais sa course', () => {
    const r = jouer(25, enRythme);
    expect(r.amp).toBeGreaterThan(0.6); expect(r.amp).toBeLessThanOrEqual(PENDULE.max);
  });
  it('les poussées trop rapprochées ne comptent qu’une fois par repos', () => {
    const b = balancoireNeuve(); let prises = 0;
    for (let i = 0; i < 60; i++) if (pasBalancoire(b, DT, true)) prises++;   // une seconde, bouton tenu
    expect(prises).toBe(Math.ceil(1 / PENDULE.repos));
  });
  it('sans poussée, l’élan se perd : de moitié en 6 à 10 s, et elle s’arrête', () => {
    const { b, amp } = jouer(25, enRythme), a0 = amp;
    let t = 0, pic = a0; const pics: [number, number][] = [];
    for (let i = 0; i < 60 / DT; i++) { const avant = b.w; pasBalancoire(b, DT, false); t += DT; if (avant > 0 && b.w <= 0) { pic = b.a; pics.push([t, pic]); } }
    const moitie = pics.find(([, p]) => p < a0 / 2)!;
    expect(moitie[0]).toBeGreaterThan(6); expect(moitie[0]).toBeLessThan(12);
    expect(Math.abs(b.a)).toBeLessThan(0.02);
  });
  it('vers l’avant, les ailes s’ouvrent ; vers l’arrière, elles se ferment ; avec un retard', () => {
    const { b } = jouer(25, enRythme);
    let ouvertes = 0, fermees = 0, retard = 0, prec = b.a;
    for (let i = 0; i < 8 / DT; i++) {
      pasBalancoire(b, DT, false);
      if (b.a > 0.4 && b.aile < AILE.milieu) ouvertes++;
      if (b.a < -0.4 && b.aile > AILE.milieu) fermees++;
      if (prec < 0 && b.a >= 0 && Math.abs(b.aile - AILE.milieu) > 0.02) retard++;   // au passage au bas, l'aile n'y est pas encore
      prec = b.a;
    }
    expect(ouvertes).toBeGreaterThan(30); expect(fermees).toBeGreaterThan(30); expect(retard).toBeGreaterThan(0);
  });
  it('plus elle va vite, plus les ailes battent vite', () => {
    const lent = jouer(12, (t, b) => t < 3 && enRythme(t, b)), vite = jouer(12, enRythme);
    expect(vite.vAile).toBeGreaterThan(lent.vAile * 1.3); expect(vite.aMax - vite.aMin).toBeGreaterThan(lent.aMax - lent.aMin);
  });
});
