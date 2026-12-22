import { describe, expect, it } from 'vitest';
import { calibImage, calibrage, descendre, garde, HAUT_S, remontee, remonter, seconde, type Garde } from '../src/finesse';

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

// ---- T75 : téléphones simulés. cout(r, t) : ms d'une image à la finesse r, à l'instant t ms ; `vsync` : intervalles multiples de 16,7 ms.
const NIVEAUX = [2, 1.875, 1.75, 1.625, 1.5, 1.375, 1.25, 1.125, 1, 0.875, 0.75];
type Cout = (r: number, t: number) => number;
const vsync = (c: Cout): Cout => (r, t) => Math.ceil(c(r, t) / (1000 / 60) - 0.01) * 1000 / 60;
const bride30 = (c: Cout): Cout => (r, t) => Math.ceil(c(r, t) / (1000 / 30) - 0.01) * 1000 / 30;
function calibrer(cout: Cout, depart = 0) {
  const c = calibrage(NIVEAUX, depart); let t = 1000, r = NIVEAUX[depart];
  for (let k = 0; k < 2000; k++) {
    t += cout(r, t); const v = calibImage(c, t);
    if (!v) continue;
    if ('poser' in v) { r = NIVEAUX[v.poser]; continue; }
    return { ...v, r, t, essais: c.essais };
  }
  throw new Error('calibrage sans fin');
}
/** `secondes` de jeu : garde-fou appelé une fois par seconde, photos, ombre et foule présentes au départ. */
function jouer(cout: Cout, r: number, secondes: number, g: Garde = garde(2), t = 0) {
  const e = { hd: true, ombre: true, foule: true }, trace: { r: number; ips: number }[] = [];
  for (let s = 0; s < secondes; s++, t += 1000) {
    const ips = 1000 / cout(r, t); trace.push({ r, ips });
    const a = seconde(g, ips, { r, min: 0.75, ...e });
    if (a?.type === 'finesse') r = a.r; else if (a) e[a.type] = false;
  }
  return { r, trace, ...e, g };
}
const rapide: Cout = r => 6 + 2 * r * r;                                  // tient x2 (14 ms)
const faible: Cout = r => 6 + 9 * r * r;                                  // x1,125 : 17,4 ms (57 i/s) ; x1,25 : 49,8 i/s

describe('T75 : calibrage sur téléphones simulés', () => {
  it('téléphone qui tient x2 : x2 tout de suite, un seul essai', () => {
    const f = calibrer(vsync(rapide));
    expect(f.r).toBe(2);
    expect(f.essais.length).toBe(1);
  });
  it('départ à froid lent (2,5 s) puis rapide : le plus fin est réessayé, x2', () => {
    expect(calibrer((r, t) => (t < 3500 ? 70 : rapide(r, t))).r).toBe(2);
  });
  it('téléphone vraiment lent : un niveau qui tient 50 i/s, jamais plus fin', () => {
    const f = calibrer(faible);
    expect(f.r).toBe(1.125);
    expect(f.bride).toBeNull();
  });
  it('page bridée à 30 i/s (économie d\'énergie) : reste x2 et le dit', () => {
    const f = calibrer(bride30(rapide));
    expect(f.r).toBe(2);
    expect(f.bride).toBeCloseTo(30, 0);
  });
  it('à-coups isolés (+60 ms, une image sur 13) : x2 tient', () => {
    let n = 0;
    expect(calibrer((r, t) => rapide(r, t) + (++n % 13 === 0 ? 60 : 0)).r).toBe(2);
  });
  it('niveau retenu au plus bas la dernière fois : ne tire pas cette visite vers le bas', () => {
    expect(calibrer(vsync(rapide), NIVEAUX.length - 1).r).toBe(2);
  });
});

describe('T75 : garde-fou en jeu sur téléphones simulés', () => {
  it('parti à x0,75 par erreur, le téléphone tient x2 : x2 en 8 s au plus', () => {
    const p = jouer(vsync(rapide), 0.75, 20);
    expect(p.trace[8].r).toBe(2);
    expect(p.r).toBe(2);
  });
  it('froid pendant 6 s puis rapide : photos, ombre et foule gardées, x2 à 16 s', () => {
    const p = jouer((r, t) => (t < 6000 ? 70 : rapide(r, t)), 0.75, 30);
    expect(p.trace[16].r).toBe(2);
    expect([p.hd, p.ombre, p.foule]).toEqual([true, true, true]);
  });
  it('vraiment lent, calibré à x1,125 : au plus 4 s sous 50 i/s en 60 s (une par remontée essayée), rien de retiré', () => {
    const p = jouer(vsync(faible), 1, 60), lentes = p.trace.filter(x => x.ips < 50);
    expect(lentes.length).toBeLessThanOrEqual(4);
    expect(p.trace.every(x => x.ips >= 29)).toBe(true);
    expect([p.hd, p.ombre, p.foule]).toEqual([true, true, true]);
  });
  it('bridée à 30 i/s dès le calibrage : x2, rien de retiré en 60 s, aucune baisse', () => {
    const c = calibrer(bride30(rapide)), p = jouer(bride30(rapide), c.r, 60, garde(2, c));
    expect(p.trace.every(x => x.r === 2)).toBe(true);
    expect([p.hd, p.ombre, p.foule]).toEqual([true, true, true]);
  });
  it('économie d\'énergie activée en pleine partie : au pire 8 s de baisse, x2 rendu, rien de retiré', () => {
    const p = jouer((r, t) => (t < 40000 ? vsync(rapide) : bride30(rapide))(r, t), 2, 100);
    expect(p.r).toBe(2);
    expect(p.trace.filter(x => x.r < 2).length).toBeLessThanOrEqual(8);
    expect([p.hd, p.ombre, p.foule]).toEqual([true, true, true]);
  });
  it('mauvais moment de 8 s (40 i/s à toute finesse fine) : les photos ne sont pas retirées pour de bon', () => {
    const p = jouer((r, t) => (t >= 40000 && t < 48000 ? 6 + 5 * r * r : rapide(r, t)), 2, 120);
    expect(p.hd).toBe(true);
    expect(p.r).toBe(2);
  });
  it('lenteur qui dure : finesse d\'abord, puis les photos (pas avant 10 s), puis l\'ombre', () => {
    const lourd: Cout = r => 30 + 20 * r * r;
    expect(jouer(lourd, 2, 9).hd).toBe(true);
    const p = jouer(lourd, 2, 40);
    expect([p.hd, p.ombre]).toEqual([false, false]);
    expect(p.r).toBeLessThan(1.5);
  });
});
