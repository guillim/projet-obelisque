import { describe, expect, it } from 'vitest';
import { descendre, HAUT_S, remontee, remonter } from '../src/finesse';

// Joue des secondes ; cadence(r, s, depuis) : images par seconde à la finesse r, à la seconde s, `depuis` secondes après la dernière
// remontée ; garde-fou réduit à : 2 s de suite sous 50 → un cran plus bas.
function partie(depart: number, cadence: (r: number, s: number, depuis: number) => number, secondes: number, avecRemontee = true) {
  const m = remontee(2); let r = depart, bas = 0, tUp = 0, montees = 0, descentes = 0; const trace: number[] = [];
  for (let s = 0; s < secondes; s++) {
    const ips = cadence(r, s, s - tUp);
    bas = ips < 50 ? bas + 1 : 0;
    const plus = avecRemontee ? remonter(m, ips, r) : null;
    if (plus !== null) { r = plus; tUp = s; montees++; }
    else if (bas >= 2 && r > 0.75) { descendre(m, r); r -= 0.125; bas = 0; descentes++; }
    trace.push(r);
  }
  return { r, trace, plafond: m.plafond, montees, descentes };
}

describe('finesse : remontée après un mauvais moment', () => {
  it('un mauvais moment de 3 s fait descendre ; sans remontée la partie reste plus floue, avec elle la finesse revient', () => {
    const cadence = (r: number, s: number) => (s >= 10 && s < 13 ? 30 : r <= 1.5 ? 60 : 45);
    const sans = partie(1.5, cadence, 60, false), avec = partie(1.5, cadence, 60);
    expect(sans.r).toBe(1.375);
    expect(avec.r).toBe(1.5);
    expect(Math.min(...avec.trace.slice(12))).toBe(1.375);
  });
  it('une remontée qui ne tient pas tout de suite : deux tentatives au plus, puis plafond sous ce niveau', () => {
    const p = partie(1.5, r => (r <= 1.5 ? 60 : 45), 600);
    expect(p.r).toBe(1.5);
    expect(p.plafond).toBe(1.5);
    expect(p.montees).toBe(2);
  });
  it('un niveau qui tient 12 s puis lâche (58 i/s à 1,5, 47 à 1,625 au bout de 13 s) : au plus deux remontées en 10 min', () => {
    const p = partie(1.5, (r, _s, d) => (r <= 1.5 ? 58 : d >= 13 ? 47 : 52), 600);
    expect(p.montees).toBeLessThanOrEqual(2);
    expect(p.descentes).toBeLessThanOrEqual(2);
    expect(p.r).toBe(1.5);
  });
  it('échec tardif (creux de 2 s 13 s après chaque remontée, 52 i/s sinon) : attente doublée, puis plafond', () => {
    const p = partie(1.5, (r, _s, d) => (r <= 1.5 ? 58 : d === 13 || d === 14 ? 47 : 52), 600);
    expect(p.montees).toBe(2);
    expect(p.plafond).toBe(1.5);
  });
  it('il faut HAUT_S secondes de suite au-dessus du seuil', () => {
    const m = remontee(2); let n = 0;
    for (let s = 0; s < HAUT_S - 1; s++) if (remonter(m, 60, 1) !== null) n++;
    expect(remonter(m, 55, 1)).toBeNull();
    expect(n).toBe(0);
  });
});
