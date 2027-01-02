// Les courses de lévriers (shared/levriers.ts, jeu/levriers-bourse.ts) : cotes fidèles aux chances, arrivée tenue par la course écrite,
// suspense, places des chiens, paris réglés.
import { describe, expect, it } from 'vitest';
import { gens } from '../src/decor/tribune';
import * as L from '@shared/levriers';
import { lireBourse, miser, regler, secourir } from '../src/jeu/levriers-bourse';

const N0 = 17_000_000, COURSES = Array.from({ length: 160 }, (_, i) => L.ecrireCourse(N0 + i));
const som = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0);

describe('écurie et cotes', () => {
  it('cinquante-deux chiens, tous différents ; dix partants sans doublon, dont les chances font 1', () => {
    expect(new Set(L.ECURIE.map(c => c.nom)).size).toBe(L.ECURIE.length); expect(L.ECURIE.length).toBeGreaterThanOrEqual(52);
    for (let n = N0; n < N0 + 300; n++) { const l = L.partants(n); expect(new Set(l.map(p => p.chien)).size).toBe(10); expect(som(l.map(p => p.p))).toBeCloseTo(1, 9); for (const p of l) { expect(p.gagnant).toBeGreaterThanOrEqual(1.1); expect(p.place).toBeLessThanOrEqual(p.gagnant); } }
  });
  it('la même course pour tous, et une autre au numéro suivant', () => { expect(L.ecrireCourse(N0)).toEqual(COURSES[0]); expect(L.partants(N0)).not.toEqual(L.partants(N0 + 1)); });
  it('à la longue, chaque pari rend à peu près ce que la cote promet', () => {
    // 60 000 courses : on mise 1 sur chaque chien, gagnant et placé ; la part rendue suit RENDU, à l'arrondi des cotes près
    let g = 0, p = 0, mises = 0, attendu = 0, sorti = 0; const M = 60_000;
    for (let n = 0; n < M; n++) { const l = L.partants(n), a = L.arrivee(n, l); let fav = 0; l.forEach((x, i) => { if (x.p > l[fav].p) fav = i; mises++; }); attendu += l[fav].p; if (a[0] === fav) sorti++; g += l[a[0]].gagnant; for (let k = 0; k < 3; k++) p += l[a[k]].place; }
    expect(sorti / M).toBeCloseTo(attendu / M, 2); expect(g / mises).toBeGreaterThan(0.88); expect(g / mises).toBeLessThan(0.96); expect(p / mises).toBeGreaterThan(0.88); expect(p / mises).toBeLessThan(0.97);
  });
  it('le tiercé : ordre et désordre se partagent la part rendue', () => {
    const l = L.partants(N0), P = l.map(x => x.p); let e = 0, total = 0;
    for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) for (let c = 0; c < 10; c++) if (a !== b && a !== c && b !== c) { const q = P[a] * P[b] / (1 - P[a]) * P[c] / (1 - P[a] - P[b]); total += q; const r = L.rapportsTierce(l, a, b, c); expect(r.ordre).toBeLessThanOrEqual(L.PLAFOND); expect(r.ordre).toBeGreaterThanOrEqual(r.desordre); if (r.ordre < L.PLAFOND) e = Math.max(e, Math.abs(q * r.ordre - L.RENDU / 2)); }
    expect(total).toBeCloseTo(1, 9); expect(e).toBeLessThan(0.05);
  });
});

describe('la course écrite', () => {
  it('l’arrivée est celle qui a été tirée, et les chiens passent la ligne à l’heure', () => { for (const c of COURSES) { const o = [...c.temps.keys()].sort((a, b) => c.temps[a] - c.temps[b]); expect(o).toEqual(L.arrivee(c.n)); expect(Math.abs(c.temps[o[0]] - L.T_LIGNE)).toBeLessThan(0.1); expect(c.temps[o[9]]).toBeLessThan(L.T_LIGNE + 5); } });
  it('du suspense : des meneurs qui changent, un vainqueur caché à cinq secondes de la ligne', () => {
    let meneurs = 0, devant = 0; const i5 = Math.round((L.T_LIGNE - 5) * L.HZ);
    const M = COURSES.filter(c => c.scenario === 'photo' || c.scenario === 'peloton'); for (const c of M) { let m = -1; const s = (d: number, i: number): number => c.s[d * L.PAS + i]; for (let i = 2 * L.HZ; i < L.T_LIGNE * L.HZ; i++) { let b = 0; for (let d = 1; d < 10; d++) if (s(d, i) > s(b, i)) b = d; if (b !== m) { m = b; meneurs++; } } for (let d = 0; d < 10; d++) if (s(d, i5) > s(c.arrivee[0], i5)) devant++; }
    expect(meneurs / M.length).toBeGreaterThan(5); expect(devant / M.length).toBeGreaterThan(2);
  });
  it('les courses ne se ressemblent pas : la photo est rare, un échappé tient, un autre craque, un dernier gagne', () => {
    const s = (c: L.Course, d: number, t: number): number => c.s[d * L.PAS + Math.round(t * L.HZ)], devant = (c: L.Course, d: number, t: number): number => { let m = -1e9; for (let e = 0; e < 10; e++) if (e !== d) m = Math.max(m, s(c, e, t)); return s(c, d, t) - m; };
    const nb = new Map<L.Scenario, number>(); let serre = 0;
    for (const c of COURSES) {
      nb.set(c.scenario, (nb.get(c.scenario) ?? 0) + 1); const h = c.heros, v = c.arrivee[0], ecart = (c.temps[c.arrivee[1]] - c.temps[v]) * 16; if (ecart < 0.5) serre++; if (c.photo) expect(ecart).toBeLessThan(0.5);
      if (c.scenario === 'echappee') { expect(h).toBe(v); expect(devant(c, h, 18)).toBeGreaterThan(5); expect(ecart).toBeGreaterThan(6); }
      if (c.scenario === 'rattrape') { expect(h).not.toBe(v); expect(devant(c, h, 16)).toBeGreaterThan(4); expect(c.arrivee.indexOf(h)).toBeLessThan(4); }
      if (c.scenario === 'remontee') { expect(devant(c, h, 14)).toBeLessThan(-8); expect(c.arrivee.indexOf(h)).toBeLessThan(3); }
      // une annonce dit ce qu'on voit
      for (const m of c.moments) { if (m.quoi === 'echappe' || m.quoi === 'creuse') expect(devant(c, m.chien, m.t)).toBeGreaterThan(3); if (m.quoi === 'lache') expect(devant(c, m.chien, m.t)).toBeLessThan(-9); if (['gagne', 'facile', 'revenant'].includes(m.quoi)) expect(m.chien).toBe(v); }
    }
    expect(nb.size).toBe(6); for (const k of nb.values()) expect(k).toBeGreaterThan(5); expect(serre / COURSES.length).toBeLessThan(0.35);
  });
  it('les bêtises ne touchent que les derniers ; un trébucheur est dans les trois premiers', () => { let n = 0; for (const c of COURSES) for (const x of c.incidents) { const r = c.arrivee.indexOf(x.chien); if (x.quoi === 'trebuche') expect(r).toBeLessThan(3); else { n++; expect(r).toBeGreaterThanOrEqual(7); } } expect(n).toBeGreaterThan(COURSES.length); });
  it('personne ne recule, sauf qui repart à l’envers ; personne ne file à plus de 80 km/h', () => { for (const c of COURSES) for (let d = 0; d < 10; d++) { const envers = c.incidents.some(x => x.chien === d && x.quoi === 'demiTour'); for (let i = 1; i < L.PAS; i++) { const v = (c.s[d * L.PAS + i] - c.s[d * L.PAS + i - 1]) * L.HZ; if (!envers && v < -0.01) throw new Error(`course ${c.n}, chien ${d}, pas ${i} : ${v}`); if (v > 22.2) throw new Error(`course ${c.n}, chien ${d}, pas ${i} : ${v}`); } } });
  it('les chiens restent sur la piste et ne se traversent presque jamais', () => {
    let choc = 0; for (const c of COURSES) for (let i = 2 * L.HZ; i < L.T_LIGNE * L.HZ; i++) for (let d = 0; d < 10; d++) { const y = c.lat[d * L.PAS + i]; if (y < 0.3 || y > L.ANNEAU.l) throw new Error(`course ${c.n}, chien ${d} : ${y}`); for (let e = d + 1; e < 10; e++) if (Math.abs(c.s[d * L.PAS + i] - c.s[e * L.PAS + i]) < 1.4 && Math.abs(y - c.lat[e * L.PAS + i]) < 0.36) choc++; }
    expect(choc / COURSES.length).toBeLessThan(8);
  });
  it('du chenil aux boîtes, de l’arrivée au chenil : jamais un saut', () => {
    const o = L.etatNeuf(), a = { x: 0, y: 0, h: 0 }, c = COURSES[3];
    for (let d = 0; d < 10; d++) { let x = 0, y = 0; for (let k = 0; k <= 100 * 60; k++) { const cy = Math.min(99.999, k / 60); L.etatChien(c, d, cy, o); L.surPiste(o.s, o.lat, a); const v = Math.sqrt((a.x - x) ** 2 + (a.y - y) ** 2) * 60; if (k && v > 26) throw new Error(`chien ${d}, ${cy.toFixed(2)} s : ${v}`); x = a.x; y = a.y; } expect(o.allure).toBe('cache'); L.etatChien(c, d, 0, o); expect(o.allure).toBe('cache'); L.etatChien(c, d, L.HORAIRE.depart - 6, o); expect(o.allure).toBe('boite'); }
  });
  it('personne ne disparaît sous les yeux : on s’efface et on paraît entre les deux rideaux du chenil, à terre quand la course passe', () => {
    const o = L.etatNeuf(), places = new Float64Array(10), demi = 0.9;   // du museau à la queue, de part et d'autre
    expect(L.CHENIL.rideau).toBeGreaterThan(demi); expect(L.CHENIL.rideau).toBeLessThan(L.CHENIL.l / 2);
    for (const c of COURSES.slice(0, 40)) for (let cy = 0; cy < 100; cy += 0.1) {
      for (let d = 0; d < 10; d++) { L.etatChien(c, d, cy, o); const u = ((o.s - L.CHENIL.s) % L.TOUR + L.TOUR) % L.TOUR; places[d] = o.allure === 'cache' ? NaN : o.s; if (o.allure === 'cache') { expect(Math.min(u, L.TOUR - u)).toBeLessThan(0.01); expect(L.rideaux(cy)).toBe(1); } }
      if (cy > 50 && cy < L.RESULTAT) expect(L.rideaux(cy)).toBeLessThan(cy < 53 ? 1 : 0.01);
      // au retour, à la file : plus d'une longueur entre deux chiens
      if (cy > L.HORAIRE.retour + 1) for (let a = 0; a < 10; a++) for (let b = a + 1; b < 10; b++) if (Math.abs(places[a] - places[b]) < 1.6) throw new Error(`course ${c.n}, ${cy.toFixed(1)} s, chiens ${a} et ${b}`);
    }
  });
  it('le ralenti de l’arrivée ne casse pas l’horloge', () => { for (let t = -5; t < 40; t += 0.37) expect(L.tempsCourse(L.instantCycle(t))).toBeCloseTo(t, 9); expect(L.RESULTAT).toBeLessThan(L.HORAIRE.retour); });
});

describe('piste', () => {
  it('un tour revient au même point ; les solides ne barrent pas la piste', () => {
    const a = { x: 0, y: 0, h: 0 }, b = { x: 0, y: 0, h: 0 }; L.surPiste(12, 3, a); L.surPiste(12 + L.TOUR, 3, b); expect(a.x).toBeCloseTo(b.x, 6); expect(a.y).toBeCloseTo(b.y, 6);
    const S = L.solidesLevriers(); for (let s = 0; s < L.TOUR; s += 0.5) for (const lat of [0.3, 3.5, 6.8]) { L.surPiste(s, lat, a); for (const q of S) { const dx = a.x - q.x, dy = a.y - q.y, u = dx * q.ca + dy * q.sa, v = dy * q.ca - dx * q.sa; if (Math.abs(u) < q.hw && Math.abs(v) < q.hh) throw new Error(`${s} ${lat}`); } }
  });
});

describe('les tribunes', () => {
  it('chacune le long d’une ligne droite, loin des boîtes, du guichet et du tableau ; son public tient dans sa pierre', () => {
    const p = { x: 0, y: 0, h: 0 }, q = { x: 0, y: 0, h: 0 };
    for (const t of L.TRIBUNES) { L.surPiste(t.s0 + 1, 7, p); L.surPiste(t.s1 - 1, 7, q); expect(Math.abs(Math.sin(p.h - q.h)), `tribune ${t.s0}`).toBeLessThan(0.05); }
    const o = gens(); expect(o.length).toBeGreaterThan(600); for (const g of o) { const t = L.TRIBUNES[g.t]; expect(g.s > t.s0 && g.s < t.s1 && g.rang < t.rangs).toBe(true); }
    expect(gens()).toEqual(o);
  });
});
describe('la bourse', () => {
  const l = L.partants(N0), a = L.arrivee(N0, l), fin = N0 * L.HORAIRE.cycle + L.RESULTAT;
  it('un pari gagnant, un perdant, réglés une seule fois et pas avant l’arrivée', () => {
    const b = lireBourse(null); expect(miser(b, { n: N0, genre: 'gagnant', chiens: [a[0]], mise: 50 })).toBeNull(); expect(miser(b, { n: N0, genre: 'place', chiens: [a[9]], mise: 50 })).toBeNull(); expect(b.solde).toBe(100);
    expect(regler(b, fin - 1)).toEqual([]); const r = regler(b, fin); expect(r.map(x => x.gain)).toEqual([Math.round(50 * l[a[0]].gagnant), 0]); expect(b.solde).toBe(100 + r[0].gain); expect(regler(b, fin + 500)).toEqual([]); expect(b.courses).toBe(1);
  });
  it('tiercé dans l’ordre, dans le désordre, manqué', () => { const q = L.rapportsTierce(l, a[0], a[1], a[2]); expect(L.gain({ n: N0, genre: 'tierce', chiens: a.slice(0, 3), mise: 10 })).toBe(Math.round(10 * q.ordre)); expect(L.gain({ n: N0, genre: 'tierce', chiens: [a[1], a[0], a[2]], mise: 10 })).toBe(Math.round(10 * L.rapportsTierce(l, a[1], a[0], a[2]).desordre)); expect(L.gain({ n: N0, genre: 'tierce', chiens: [a[0], a[1], a[3]], mise: 10 })).toBe(0); });
  it('refus, ration de secours, mémoire abîmée', () => {
    const b = lireBourse('{"solde":20,"paris":[{"n":1,"genre":"gagnant","chiens":[12],"mise":10},{"n":"x"}],"record":-4}'); expect(b).toEqual({ solde: 20, paris: [], record: 0, courses: 0 }); expect(lireBourse('n’importe quoi').solde).toBe(L.BOURSE);
    expect(miser(b, { n: 5, genre: 'gagnant', chiens: [1], mise: 50 })).toBe('pauvre'); b.solde = 1000; for (let i = 0; i < L.PARIS_MAX; i++) expect(miser(b, { n: 5, genre: 'gagnant', chiens: [i], mise: 10 })).toBeNull(); expect(miser(b, { n: 5, genre: 'gagnant', chiens: [6], mise: 10 })).toBe('plein');
    b.solde = 3; expect(secourir(b)).toBe(false); b.paris = []; expect(secourir(b)).toBe(true); expect(b.solde).toBe(3 + L.SECOURS);
  });
});
