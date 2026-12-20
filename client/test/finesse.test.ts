import { describe, expect, it } from 'vitest';
import { descendre, HAUT_S, remontee, remonter } from '../src/finesse';

// Joue des secondes à un nombre d'images donné par la finesse (cadence(r)) avec le garde-fou réduit à : 2 s sous 50 → un cran plus bas.
function partie(depart: number, cadence: (r: number) => number, secondes: number, avecRemontee = true) {
  const m = remontee(2); let r = depart, bas = 0; const trace: number[] = [];
  for (let s = 0; s < secondes; s++) {
    const ips = cadence(r), now = s * 1000;
    bas = ips < 50 ? bas + 1 : 0;
    const plus = avecRemontee ? remonter(m, ips, now, r) : null;
    if (plus !== null) r = plus;
    else if (bas >= 2 && r > 0.75) { descendre(m, now, r); r -= 0.125; bas = 0; }
    trace.push(r);
  }
  return { r, trace, plafond: m.plafond };
}

describe('finesse : remontée après un mauvais moment', () => {
  it('un mauvais moment de 3 s fait descendre ; sans remontée la partie reste plus floue, avec elle la finesse revient', () => {
    const cadence = (s: { t: number }) => (r: number) => { s.t++; return s.t >= 10 && s.t < 13 ? 30 : r <= 1.5 ? 60 : 45; };
    const sans = partie(1.5, cadence({ t: 0 }), 60, false), avec = partie(1.5, cadence({ t: 0 }), 60);
    expect(sans.r).toBe(1.375);
    expect(avec.r).toBe(1.5);
    expect(Math.min(...avec.trace.slice(12))).toBe(1.375);
  });
  it('une remontée qui ne tient pas fixe le plafond : une seule tentative, pas de va-et-vient', () => {
    const p = partie(1.5, r => (r <= 1.5 ? 60 : 45), 120);
    expect(p.r).toBe(1.5);
    expect(p.plafond).toBe(1.5);
    const essais = p.trace.filter((r, i) => i > 0 && r > p.trace[i - 1]).length;
    expect(essais).toBe(1);
  });
  it('il faut HAUT_S secondes de suite au-dessus du seuil', () => {
    const m = remontee(2); let n = 0;
    for (let s = 0; s < HAUT_S - 1; s++) if (remonter(m, 60, s * 1000, 1) !== null) n++;
    expect(remonter(m, 55, 9000, 1)).toBeNull();
    expect(n).toBe(0);
  });
});
