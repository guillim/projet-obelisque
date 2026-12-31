// T624 : la vie et les retouches du tour du palais Garnier, lues dans la fiche et le paquet : terrasse du café en vrais sièges, ceinture de
// pierre du seul côté du palais, vitrines calmées, part du budget. Chaque essai échoue sur la v3 (paquet et fiche de l'historique Git).
import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const lire = c => fs.readFileSync(new URL('../../' + c, import.meta.url), 'utf8');
const TOUT = JSON.parse(lire('tools/lieux/garnier/fiche.json')), AIRE = TOUT.catalogue.aire, FICHE = TOUT.paquet, F = FICHE.style, [RX, RY, RC] = F.repere, CAP = (RC - 90) * Math.PI / 180;
const jeu = ([x, y]) => [RX + x * Math.cos(CAP) - y * Math.sin(CAP), RY + x * Math.sin(CAP) + y * Math.cos(CAP)];
// mesuré sur la v3 (docs/lieux/garnier.md) ; la part de T624, donnée par son brief
const V3 = { octets: 1610804, triangles: 49468 }, PART = { octets: 180000, triangles: 4500 };
const CAFE = F.commerces.filter(c => c[2] === 'entente').map(([c, L]) => ({ C: jeu(c), L }));
let P, T, N, H = [];
beforeAll(async () => {
  P = (await charger('garnier')).paquet;
  // le front du café : tangente d'une devanture à l'autre, normale vers la rue (du côté de la première table)
  const [a, b] = CAFE, d = Math.hypot(b.C[0] - a.C[0], b.C[1] - a.C[1]); T = [(b.C[0] - a.C[0]) / d, (b.C[1] - a.C[1]) / d];
  const t = P.sim.solides.find(s => s.tag === 'zone-terrasse'), c = (t.x - a.C[0]) * -T[1] + (t.y - a.C[1]) * T[0]; N = c > 0 ? [-T[1], T[0]] : [T[1], -T[0]];
  // sommets à la hauteur du dessus d'une balustrade de pierre (1,08 m), repère du jeu
  for (const m of P.mailles.filter(m => !m.modele)) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 1] - 1.08) < 0.004) H.push([p[i], -p[i + 2]]); }
});
/** Position d'un point devant le café : [le long du front depuis la première devanture, distance au mur]. */
const devant = ([x, y]) => [(x - CAFE[0].C[0]) * T[0] + (y - CAFE[0].C[1]) * T[1], (x - CAFE[0].C[0]) * N[0] + (y - CAFE[0].C[1]) * N[1]];

describe('T624 : la vie du tour du palais Garnier', () => {
  it('la terrasse du café : deux chaises par table, copies du modèle `chaise` (de vrais sièges), chacune avec son solide', () => {
    const tables = P.sim.solides.filter(s => s.tag === 'zone-terrasse'), lot = P.inst.find(i => i.modele === 'chaise');
    expect(tables.length).toBe(10); for (const t of tables) expect(Math.max(t.hw, t.hh), 'plus de boîte autour de la terrasse').toBeLessThan(0.5);
    expect(lot.poses.length / 5).toBe(2 * tables.length);
    const chaises = P.sim.solides.filter(s => s.tag === 'zone-chaise'); expect(chaises.length).toBe(2 * tables.length);
    for (const c of chaises) { const [s, d] = devant([c.x, c.y]); expect(s).toBeGreaterThan(-6); expect(s).toBeLessThan(19); expect(d).toBeGreaterThan(0.6); expect(d).toBeLessThan(1.0); }
  });
  it('le devant de chaque chaise est libre : aucun solide à moins de 0,3 m de la place où l\'on se tient (0,78 m devant), qui est dans l\'aire', () => {
    const chaises = P.sim.solides.filter(s => s.tag === 'zone-chaise'), boite = F.aire.at(-1); expect(boite.length).toBe(5);
    expect(chaises.length).toBeGreaterThan(0);
    for (const c of chaises) {
      const q = [c.x + N[0] * 0.78, c.y + N[1] * 0.78];
      for (const s of P.sim.solides) expect(Math.hypot(s.x - q[0], s.y - q[1]) - Math.max(s.r ?? 0, s.hw ?? 0, s.hh ?? 0), `${s.tag} devant la chaise (${c.x} ; ${c.y})`).toBeGreaterThan(0.3);
      expect(AIRE.some(b => { const k = Math.cos((b[4] ?? 0) * Math.PI / 180), n = Math.sin((b[4] ?? 0) * Math.PI / 180), u = (q[0] - b[0]) * k + (q[1] - b[1]) * n, v = (q[1] - b[1]) * k - (q[0] - b[0]) * n; return Math.abs(u) < b[2] && Math.abs(v) < b[3]; })).toBe(true);
    }
  });
  it('ceinture : aucune balustrade de pierre devant le café (dessus à 1,08 m, de 0,3 à 9 m du mur), mais il en reste autour du palais', () => {
    expect(H.length).toBeGreaterThan(200);
    expect(H.filter(v => { const [s, d] = devant(v); return s > -6 && s < 19 && d > 0.3 && d < 9; }).length).toBe(0);
  });
  it('vitrines : la fiche calme leur teinte et leur éclat sans les éteindre', () => {
    const [teinte, eclat] = F.vitrines; expect(teinte).toBeLessThan(0.8); expect(teinte).toBeGreaterThan(0.4); expect(eclat).toBeLessThan(0.9); expect(eclat).toBeGreaterThan(0.6);
  });
  it('reste dans sa part du budget : octets et triangles ajoutés à la v3', () => {
    const octets = fs.statSync(new URL(`../public/zones/garnier-v${FICHE.version}.txt`, import.meta.url)).size, triangles = P.mailles.reduce((s, m) => s + m.idx.length / 3, 0);
    expect(FICHE.version).toBeGreaterThanOrEqual(4);
    expect(octets - V3.octets).toBeLessThanOrEqual(PART.octets); expect(triangles - V3.triangles).toBeLessThanOrEqual(PART.triangles);
  });
});
