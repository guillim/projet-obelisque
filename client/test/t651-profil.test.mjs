// T651, étape 2 : profil de la rue La Fayette (piste cyclable à contresens derrière sa bordurette, couloir de bus, zigzag de l'arrêt),
// voitures garées hors de ces bandes, hauteurs des fronts recalées sur la BD TOPO. Échoue sur `fayette` v1 (aucun de ces objets).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// le repère de la rue (fiche `style.repere`) : x en travers, vers le sud-est ; s le long, depuis la porte
const [OX, OY, CAP] = [412.27, 1126.52, -42.55 * Math.PI / 180], c = Math.cos(CAP), s = Math.sin(CAP);
const lieu = (x, y) => [(x - OX) * c + (y - OY) * s, (y - OY) * c - (x - OX) * s];
const fiche = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/fayette/fiche.json', import.meta.url), 'utf8')).paquet.style.profil;
const [PISTE, BORDURETTE] = fiche.piste, [BUS, B0, B1] = fiche.bus, [Z0, Z1] = fiche.zigzag, MARGE = 0.2;

/** Les rubans peints du paquet : { x0, x1, s0, s1, jaune, raye } dans le repère de la rue (quatre sommets par ruban). */
function rubans(P) {
  const R = [];
  for (const m of P.mailles.filter(q => /-peinture/.test(q.nom))) {
    const p = m.att.position.a, k = m.att.color.a, w = m.att.aP.a;
    for (let i = 0; i < p.length / 3; i += 4) {
      const L = [0, 1, 2, 3].map(j => lieu(p[3 * (i + j)], -p[3 * (i + j) + 2]));
      R.push({ x0: Math.min(...L.map(q => q[0])), x1: Math.max(...L.map(q => q[0])), s0: Math.min(...L.map(q => q[1])), s1: Math.max(...L.map(q => q[1])), jaune: k[4 * i] > 3 * k[4 * i + 2], raye: Math.round(w[4 * i + 3]) % 2 === 1 });
    }
  }
  return R;
}
/** Sommets des bordures à la hauteur `h`, dans le repère de la rue. */
function bordures(P, h) {
  const V = [];
  for (const m of P.mailles.filter(q => /-bordures/.test(q.nom))) { const p = m.att.position.a; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 1] - h) < 0.002) V.push(lieu(p[i], -p[i + 2])); }
  return V;
}

describe('T651 : profil de la rue La Fayette', () => {
  it('le couloir de bus est en pointillés jaunes sur son tronçon, le zigzag à l’arrêt, et rien d’autre n’est jaune', async () => {
    const { paquet: P } = await charger('fayette'), J = rubans(P).filter(r => r.jaune), bus = J.filter(r => r.x1 - r.x0 < 0.7), zig = J.filter(r => r.x1 - r.x0 >= 0.7);
    expect(bus.length).toBe((B1 - B0) / 2);
    // T652 : la porte de `peletier` retaille le dernier trait du zigzag (298 à 308 m) : il n'est plus un rectangle à quatre sommets, il est lu par ses sommets, plus bas
    expect(zig.length).toBe(Z1 - Z0 - 1); expect(bus.length + zig.length).toBe(J.length - 1);
    expect(Math.min(...bus.map(r => r.s0))).toBeCloseTo(B0 - MARGE, 1); expect(Math.max(...bus.map(r => r.s1))).toBeCloseTo(B1 - 1 + MARGE, 1);
    expect(Math.min(...zig.map(r => r.s0))).toBeGreaterThan(Z0 - 0.5); expect(Math.max(...zig.map(r => r.s1))).toBeLessThan(Z1 + 0.5);
    const jaunes = P.mailles.filter(q => /-peinture/.test(q.nom)).flatMap(m => { const p = m.att.position.a, k = m.att.color.a, V = []; for (let i = 0; i < p.length / 3; i++) if (k[4 * i] > 3 * k[4 * i + 2]) V.push(lieu(p[3 * i], -p[3 * i + 2])[1]); return V; });
    expect(Math.max(...jaunes)).toBeGreaterThan(Z1 + 0.1); expect(Math.max(...jaunes)).toBeLessThan(Z1 + 0.5);
    // à droite de la marche (x > 0), le zigzag contre la bordure, le couloir à sa largeur de la bordure
    const droite = Math.max(...zig.map(r => r.x1)); expect(Math.min(...bus.map(r => r.x0))).toBeGreaterThan(0);
    expect(droite - (bus[0].x0 + bus[0].x1) / 2).toBeGreaterThan(BUS - 0.6); expect(droite - (bus[0].x0 + bus[0].x1) / 2).toBeLessThan(BUS + 0.3);
  });
  it('la bordurette longe la piste à gauche, plus basse que le trottoir, et s’interrompt aux passages piétons', async () => {
    const { paquet: P } = await charger('fayette'), B = bordures(P, 0.07), T = bordures(P, 0.12);
    expect(B.length).toBeGreaterThan(40); expect(T.length).toBeGreaterThan(B.length);
    // la rive gauche : le pied de la bordure du trottoir, dont les sommets sont aux bouts du tronçon (s 55 et 106)
    const gauche = Math.min(...bordures(P, 0).filter(([x, y]) => Math.abs(x) < 9 && y > 50 && y < 110).map(q => q[0]));
    // étape 5 : la coupe du sol à la porte laisse des sommets à mi-hauteur sur les bordures qu'elle tranche, hors de la rue
    for (const [x, y] of B.filter(q => q[1] < 100 && Math.abs(q[0]) < 10)) { expect(x).toBeGreaterThan(gauche + PISTE - 0.05); expect(x).toBeLessThan(gauche + PISTE + BORDURETTE + 0.05); }
    const zebres = rubans(P).filter(r => r.raye && r.x0 < -4 && r.x1 > -4 && r.s0 > fiche.de && r.s1 < fiche.a); expect(zebres.length).toBeGreaterThan(2);
    for (const z of zebres) expect(B.filter(([, y]) => y > z.s0 - 1 && y < z.s1 + 1).length).toBe(0);
    expect(Math.min(...B.map(q => q[1]))).toBeGreaterThan(fiche.de); expect(Math.max(...B.map(q => q[1]))).toBeLessThan(fiche.a);
  });
  it('aucune voiture n’est garée sur la piste, dans le couloir de bus ou à l’arrêt', async () => {
    const { paquet: P } = await charger('fayette'), G = P.vie.garees.map(g => lieu(g[0], g[1])).filter(([, y]) => y > fiche.de && y < fiche.a);
    expect(G.length).toBeGreaterThan(7);
    for (const [x, y] of G) { expect(x).toBeGreaterThan(3); expect(y > B0 - 6 && y < B1 + 6).toBe(false); expect(y > Z0 - 4 && y < Z1 + 4).toBe(false); }
  });
  it('les fronts suivent la BD TOPO : 19,9 m à gauche jusqu’à la rue Taitbout, 23 m à droite, 26,1 m passé la porte de `peletier`', () => {
    const M = [], lire = nom => { M.length = 0; for (const r of JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${nom}/rangees.json`, import.meta.url), 'utf8')).rangees) {
      const a = lieu(r[0], r[1]), b = lieu(r[2], r[3]), sens = Math.sign(b[1] - a[1]); if (Math.abs(Math.abs(a[0]) - 10) > 0.4 || Math.abs(Math.abs(b[0]) - 10) > 0.4) continue;
      for (const [u, v, h] of r[7]) M.push({ x: a[0], s: a[1] + sens * (u + v) / 2, h });
    } }; lire('fayette');
    const de = (k, s0, s1) => M.filter(m => Math.sign(m.x) === k && m.s > s0 && m.s < s1).map(m => m.h);
    expect(de(-1, 47, 190).length).toBeGreaterThan(3); expect(new Set(de(-1, 47, 190))).toEqual(new Set([19.9]));
    expect(de(1, 54, 305).length).toBeGreaterThan(8); expect(new Set(de(1, 54, 305))).toEqual(new Set([23]));
    // T652 : passé la porte (s 311), les fronts sont ceux de `peletier`, à la même hauteur
    expect(de(1, 312, 345)).toEqual([]); lire('peletier'); expect(de(1, 312, 345).length).toBeGreaterThan(0); expect(new Set(de(1, 312, 345))).toEqual(new Set([26.1]));
  });
});
