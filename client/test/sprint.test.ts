// Les trois allures au stick (shared/sprint.ts) : marche, course, sprint, chacune tenue sur une plage ; le vrai pas du marcheur.
import { expect, it } from 'vitest';
import { ALLURES, allure, elanNeuf, pasElan, SPRINT, voitureProposee } from '@shared/sprint';
import { avancer, DEFAULT_WALKER, makeWalker } from '@shared/walker';

const V0 = DEFAULT_WALKER.speed, DT = 1 / 60;
// un marcheur sans décor, le stick poussé à m(t) vers +x ; rend sa vitesse à chaque pas
const joueur = () => { const s = makeWalker(0, 0, 0), e = elanNeuf(); return { s, e, va: (sec: number, m: number | ((i: number) => number), cap = 0) => { const v: number[] = [];
  for (let i = 0; i < Math.round(sec * 60); i++) { const q = typeof m === 'number' ? m : m(i), x = q * Math.cos(cap), y = q * Math.sin(cap);
    avancer(s, x, y, { speed: pasElan(e, x, y, s.vx, s.vy, V0, DT), accel: DEFAULT_WALKER.accel }, DT); v.push(Math.hypot(s.vx, s.vy)); } return v; } }; };
const fin = (v: number[]) => v[v.length - 1];

it('trois plages : marche, course, sprint', () => {
  for (const m of [0.2, 0.3, 0.4]) expect(fin(joueur().va(3, m))).toBeCloseTo(ALLURES.v, 6);
  for (const m of [0.55, 0.7, 0.84]) expect(fin(joueur().va(3, m))).toBeCloseTo(V0, 6);
  for (const m of [0.85, 1]) expect(fin(joueur().va(3, m))).toBeCloseTo(SPRINT.v, 6);
});
it('la vitesse voulue monte avec le stick, sans saut, et rien au repos', () => {
  expect(allure(0, V0)).toBe(0); for (let m = 0.005; m <= 1; m += 0.005) { const d = allure(m, V0) - allure(m - 0.005, V0); expect(d).toBeGreaterThanOrEqual(0); expect(d).toBeLessThan(0.2); }
});
it('du sprint on revient à la course, puis à la marche, sans lâcher le stick', () => {
  const j = joueur(); expect(fin(j.va(2, 1))).toBeCloseTo(SPRINT.v, 6);
  expect(fin(j.va(1, 0.62))).toBeCloseTo(V0, 6); expect(fin(j.va(1, 0.3))).toBeCloseTo(ALLURES.v, 6); expect(fin(j.va(0.6, 0))).toBeCloseTo(0, 6);
  // tout droit à la marche : sans attendre la tolérance au tremblement
  const k = joueur(); k.va(2, 1); expect(fin(k.va(SPRINT.descend + 0.3, 0.3))).toBeCloseTo(ALLURES.v, 6);
});
it('l’élan monte sans à-coup, après un court appui au bout', () => {
  const v = joueur().va(2, 1); expect(Math.max(...v.slice(0, 14))).toBeLessThanOrEqual(V0 + 1e-6);
  for (let i = 30; i < v.length; i++) { expect(v[i]).toBeGreaterThanOrEqual(v[i - 1] - 1e-9); expect(v[i] - v[i - 1]).toBeLessThan(0.3); }
});
it('le pouce tremble : le sprint tient à la même vitesse ; il ne part pas d’un tremblement en course', () => {
  const j = joueur(); j.va(1.5, 1); for (const v of j.va(5, i => i % 12 < 7 ? 0.95 : 0.6)) expect(v).toBeCloseTo(SPRINT.v, 1);
  for (const v of joueur().va(5, i => i % 12 < 7 ? 0.6 : 0.82).slice(60)) expect(v).toBeCloseTo(V0, 6);
});
it('pas d’élan contre un mur ni en demi-tour ; un virage court le rend', () => {
  const e = elanNeuf(); for (let i = 0; i < 180; i++) expect(pasElan(e, 1, 0, 0.2, 0, V0, DT)).toBe(V0);
  const j = joueur(); j.va(2, 1); j.va(0.1, 1, Math.PI); expect(j.e.k).toBeLessThan(0.8);
});
it('B792 : passer au sprint près d’une voiture ne fait pas clignoter MONTER ; à la course, il est là', () => {
  // voiture à 2 m sur le côté, proposée à moins de 3,8 m (jeu/pas.ts) ; images comptées bouton affiché pendant le passage
  const passe = (m: number) => { const j = joueur(); j.va(3, m); let n = 0; const x0 = j.s.x + 6;
    for (let i = 0; i < 240; i++) { const [v] = j.va(1 / 60, m); expect(v).toBeGreaterThan(0);
      if (voitureProposee(Math.hypot(j.s.x - x0, 2) < 3.8 ? 0 : -1, j.e.k)) n++; } return n; };
  expect(passe(1)).toBe(0); expect(passe(0.7)).toBeGreaterThan(60);
});
