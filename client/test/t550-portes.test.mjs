// T550 (docs/domaines/zones.md) : une voiture trouve la porte du lieu suivant ouverte à vitesse de ville, et n'est jamais abîmée par une
// barrière de chargement. Vrais paquets, vrai catalogue, vrai moteur, vrai modèle de voiture ; 30 images par seconde, chantier de 75 images :
// une hypothèse, la durée sur iPhone n'est pas mesurée (sensibilité à 45, 75 et 140 images : PROGRESS.md, T550).
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
// décompresser une fois chaque paquet : l'essai en ouvre une centaine
vi.mock('../src/zones/paquet', async o => { const m = await o(), vus = new Map(); return { ...m, decompresser: async f => { const k = f.length + ':' + f[9]; if (!vus.has(k)) vus.set(k, await m.decompresser(f)); return vus.get(k); } }; });
import { DEFAULT_CAR, ecartV, makeCar, MOTO_CAR, rayonV, stepCar } from '@shared/car';
import { garer, peuplerPas } from '@shared/comportements/vie-zones';
import { CHOC_V } from '@shared/explosion';
import { COTES, partPermise, surBarriere } from '@shared/portes';
import { fermerZone, LANES, ouvrirZone, staticGap } from '@shared/world';
import { GENS } from '@shared/comportements/enfants';
import { boiteAire, nomPaquet, PARENT, ZONES } from '@shared/zones';
import { chemin, REGLES } from '../src/zones/cycle';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { brancher, DT, H, poser, rouler } from './t550-conduite.mjs';
import { TRAJETS } from './t550-trajets.mjs';
beforeAll(() => brancher(vi)); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Limite connue : la place est prise par un autre lieu jusqu'au virage (la rue qu'on quitte se voit encore, ou la porte ouest, dans l'axe du
 *  boulevard, s'est ouverte d'abord). La voiture y est retenue, sans choc. */
const VIRAGE = ['ouest, par Tronchet', 'Havre, par le boulevard'];
describe('aux portes ouest, Tronchet et Havre, dans les deux sens', () => {
  for (const v of [8, 14, 34]) it(`à ${v} m/s : aucun choc${v === 8 ? ', porte toujours ouverte' : v === 14 ? ', porte ouverte sauf après deux virages' : ''}`, async () => {
    for (const T of TRAJETS) {
      const s = await poser(...T.depart, v, T.chaine), r = await rouler(s, T.points, v, { porte: T.porte });
      expect([T.nom, r.chocs, r.arrive]).toEqual([T.nom, [], true]); expect(r.lieux).toBeLessThanOrEqual(2);
      if (v === 8 || (v === 14 && !VIRAGE.includes(T.nom))) expect(r.vmin, T.nom).toBeGreaterThan(v * 0.9);
      // un paquet n'est demandé qu'une fois
      expect(new Set(H.demandes).size, `${T.nom} : ${H.demandes}`).toBeGreaterThanOrEqual(H.demandes.length - 1);
    }
  }, 180000);
});

describe('devant une barrière fermée', () => {
  beforeAll(() => poser(-60, -100, 0, 0, []));   // tout fermé
  const approcher = (k, cote, v, c, retenue) => {
    const p = COTES[k][cote], ici = cote ? k : PARENT[k];
    if (ici >= 0) ouvrirZone({ nom: 'essai', aire: ZONES[ici].aire.map(boiteAire), solides: [], trottoirs: [] }, -2);
    const s = makeCar(p.x - p.nx * 36, p.y - p.ny * 36, Math.atan2(p.ny, p.nx), c === MOTO_CAR); s.vx = p.nx * v; s.vy = p.ny * v;
    let pire = 0;
    for (let i = 0; i < 480; i++) {
      if (retenue) { const f = partPermise(s.x, s.y, s.vx, s.vy, ecartV(s) + rayonV(s), [p], DT); s.vx *= f; s.vy *= f; }
      stepCar(s, { steer: 0, throttle: 1, brake: 0, handbrake: false }, c, DT); pire = Math.max(pire, s.hit);
    }
    const reste = p.s - ((s.x - p.x) * p.nx + (s.y - p.y) * p.ny) - ecartV(s) - rayonV(s);
    if (ici >= 0) fermerZone('essai', -2);
    return { pire, reste };
  };
  it('à chaque porte du catalogue, des deux côtés, accélérateur à fond : elle la touche au pas, sans choc compté', () => {
    let n = 0;
    COTES.forEach((c, k) => { if (!ZONES[k].pietons) c.forEach((p, cote) => { if (!p) return;
      for (const [v, conf] of [[8, DEFAULT_CAR], [14, DEFAULT_CAR], [28, DEFAULT_CAR]]) {
        const r = approcher(k, cote, v, conf, true); n++; expect(r.pire, `${ZONES[k].nom} ${cote} à ${v}`).toBeLessThan(CHOC_V); expect(Math.abs(r.reste), `${ZONES[k].nom} ${cote}`).toBeLessThan(0.6);
      }
      expect(approcher(k, cote, 28, DEFAULT_CAR, false).pire, `témoin ${ZONES[k].nom}`).toBeGreaterThan(20);   // sans le frein
    }); });
    expect(n).toBeGreaterThanOrEqual(27);
  });
  it('à fond de loin (voiture 34 m/s, moto 62 m/s), et tournée vers elle à 4 m : aucun choc compté, ou excusé par le point heurté', () => {
    const p = COTES[ZONES.findIndex(z => z.nom === 'tronchet')][0];
    for (const [v, d] of [[34, 60], [62, 190]]) {
      let x = p.y - d, vy = v; const g = 1.7; for (let i = 0; i < 1200 && vy > 1.6; i++) { vy *= partPermise(0, x, 0, vy, g, [p], DT); x += vy * DT; }
      expect(p.y + p.s - x - g).toBeGreaterThan(-0.01); expect(p.y + p.s - x - g).toBeLessThan(1);
    }
    expect(surBarriere(3, p.y + p.s, [p])).toBe(true); expect(surBarriere(3, p.y + p.s - 5, [p])).toBe(false); expect(surBarriere(30, p.y + p.s, [p])).toBe(false);
  });
  it('le long de la porte, ou en s\'en éloignant, rien ne freine ; elle freine en douceur', () => {
    const p = COTES[ZONES.findIndex(z => z.nom === 'havre')][0], v = 34, t = Math.PI + 0.248;
    for (let u = 200; u > -100; u -= 2) expect(partPermise(u * Math.cos(0.248), 1024 + u * Math.sin(0.248), v * Math.cos(t), v * Math.sin(t), 2.25, [p], DT)).toBe(1);
    expect(partPermise(p.x - p.nx * 5, p.y - p.ny * 5, -p.nx * v, -p.ny * v, 2.25, [p], DT)).toBe(1);
    const q = COTES[ZONES.findIndex(z => z.nom === 'tronchet')][0]; let y = q.y - 100, vy = 34, pire = 0;
    for (let i = 0; i < 600 && vy > 1.6; i++) { const f = partPermise(0, y, 0, vy, 2.25, [q], DT); pire = Math.max(pire, vy * (1 - f) / DT); vy *= f; y += vy * DT; }
    expect(pire).toBeLessThan(DEFAULT_CAR.brake / 2);
  });
  it('le jeu branche les deux règles sur la voiture conduite, et le frein sur les engins', () => {
    const pas = readFileSync(new URL('../src/jeu/pas.ts', import.meta.url), 'utf8'), trott = readFileSync(new URL('../src/jeu/trottinette.ts', import.meta.url), 'utf8');
    expect(pas).toMatch(/if \(i === driving\) \{ const f = partPermise\(.*barrieres\(\), DT\); if \(f < 1\) \{ s\.vx \*= f; s\.vy \*= f; \} \}/);
    expect(pas).toMatch(/else if \(!surBarriere\(heurt\.x, heurt\.y, barrieres\(\)\)\) obstacle\(i, heurt/); expect(trott).toMatch(/maTrott\.v \*= partPermise\(/);
  });
});

describe('quelle porte charge', () => {
  const de = nom => ZONES.find(z => z.nom === nom), O = de('augustin'), V = de('havre');
  it('à pied, la plus proche ; en voiture, celle où mène la route, sans saut entre les deux', () => {
    const x = 10, y = 1027, t = Math.PI + 0.248, a = (z, v) => chemin(z, x, y, v * Math.cos(t), v * Math.sin(t));
    expect(a(V, 0)).toBeLessThan(a(O, 0)); expect(a(V, REGLES.VITE)).toBeCloseTo(a(V, 0), 9); expect(a(O, 14)).toBeLessThan(a(V, 14) - 10);
    for (let v = 0.1; v < 20; v += 0.1) expect(Math.abs(a(V, v) - a(V, v - 0.1))).toBeLessThan(2);
  });
});

/** Une case est-elle libre, calculé à la main, tout relu ; null là où d'autres règles jouent (files, gens des vitrines, bord d'une boîte). */
function aLaMain(sim, vie, cat, x, y) {
  const dans = p => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if ((b > y) !== (e > y) && x < a + (y - b) * (d - a) / (e - b)) c = !c; } return c; };
  if (GENS.some(g => Math.hypot(g.x - x, g.y - y) < 1.5) || LANES.some(l => { for (let i = 0; i < l.n; i++) if (Math.hypot(l.x[i] - x, l.y[i] - y) < 3.5) return true; return false; })) return null;
  if (cat.pietons && (x - cat.x) * cat.nx + (y - cat.y) * cat.ny < 1) return false;
  const prof = Math.max(...sim.aire.map(b => { const dx = x - b.x, dy = y - b.y, u = b.ca === undefined ? dx : dx * b.ca + dy * b.sa, v = b.ca === undefined ? dy : dy * b.ca - dx * b.sa; return Math.min(b.hw - Math.abs(u), b.hh - Math.abs(v)); }));
  if (!sim.trottoirs.length && Math.abs(prof - 0.4) < 0.5) return null;   // une boîte droite se remplit case entière
  return prof >= 0.4 && (!sim.trottoirs.length || sim.trottoirs.some(dans)) && !(vie.pelouses ?? []).some(dans) && sim.solides.every(q => staticGap(q, x, y) >= 0.55);
}
it('peupler, rangée par rangée : la même grille que case par case', async () => {
  for (const nom of ['augustin', 'havre', 'tuileries']) {
    const cat = ZONES.find(z => z.nom === nom), p = lirePaquet(await decompresser(deBase64(readFileSync(new URL('../public/zones/' + nomPaquet(cat), import.meta.url), 'latin1'))), cat, 1); garer(p.sim, p.vie, cat);
    let r; const g = peuplerPas(p.sim, p.vie, cat); do r = g.next(); while (!r.done);
    const { ko, kw, x0, y0, cell } = r.value.grille; let faux = 0, libres = 0;
    for (let k = 0; k < ko.length; k += 101) { const x = x0 + (k % kw + 0.5) * cell, y = y0 + (Math.floor(k / kw) + 0.5) * cell, l = aLaMain(p.sim, p.vie, cat, x, y); if (l !== null && l !== !ko[k]) faux++; if (!ko[k]) libres++; }
    expect([nom, faux]).toEqual([nom, 0]); expect(libres).toBeGreaterThan(100);
  }
}, 180000);
