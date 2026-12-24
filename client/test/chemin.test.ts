// T145 (B319) : un promeneur calme hors de chez lui n'y reste pas coincé (encoignures des pavillons, balustrades, camion…).
import { describe, expect, it } from 'vitest';
import { libreAuSol, type Entour } from '../../shared/escalade';
import { makeGrimpeurs, surveille } from '../../shared/comportements/grimpe';
import { chemin } from '../../shared/comportements/chemin';
import { PARIS_CROSSINGS } from '../../shared/marks-data';
import { cerclesFestival } from '../../shared/festival';
import { makePeds, stepPeds, type PedGo } from '../../shared/peds';
import { makeProps, PED_ZONES, STATICS, staticGap, inPoly, surfaceAt, type BoxShape } from '../../shared/world';

const DT = 1 / 60;
/** Temps (s) qu'un promeneur posé en (x, y) met à rentrer dans la zone k, personne ne le conduisant ; Infinity au-delà de max. */
function rentre(x: number, y: number, k: number, max: number, cible?: [number, number]): number {
  const p = makePeds(1)[0], z = PED_ZONES[k], props = makeProps();
  const e: Entour = { voitures: [], cars: [], props, gens: [p.st] }, G = makeGrimpeurs(1, e);
  Object.assign(p.st, { x, y, vx: 0, vy: 0 });
  p.zone = k; p.speed = 1; p.wait = 0; p.grp = p.lead = -1;
  p.tx = cible?.[0] ?? (z[0] + z[1]) / 2; p.ty = cible?.[1] ?? (z[2] + z[3]) / 2;
  for (let n = 0; n < max / DT; n++) {
    stepPeds([p], [], DT, [null], props, 1, [], G);
    if (p.st.x >= z[0] && p.st.x <= z[1] && p.st.y >= z[2] && p.st.y <= z[3]) return n * DT;
  }
  return Infinity;
}

/** Les deux encoignures de chaque pavillon : contre la balustrade qui y entre, de chaque côté. */
function encoignures(): [number, number][] {
  const out: [number, number][] = [], e: Entour = { voitures: [], cars: [], props: [], gens: [] };
  for (const p of STATICS.filter(s => s.tag === 'pavilion')) for (const b of STATICS.filter(s => s.tag === 'balustrade') as BoxShape[]) {
    const long = b.hw > b.hh, demi = long ? b.hw : b.hh, bout = (s: number) => [b.x + (long ? s * demi : 0), b.y + (long ? 0 : s * demi)];
    const s = [-1, 1].find(s => staticGap(p, bout(s)[0], bout(s)[1]) === 0); if (!s) continue;
    for (const cote of [-1, 1]) for (let t = demi; t > -demi; t -= 0.05) {
      const x = b.x + (long ? s * t : cote * 0.75), y = b.y + (long ? cote * 0.75 : s * t);
      if (libreAuSol(x, y, e)) { out.push([x, y]); break; }
    }
  }
  return out;
}

describe('promeneurs coincés (B319)', () => {
  it('le cas signalé : entre le pavillon nord-est et sa balustrade, cible de l\'autre côté', () => {
    expect(rentre(84.7, 82.5, 15, 120, [96.4, 88.3])).toBeLessThan(90);
  }, 60000);
  // T186 : les deux restes de la sonde de 30 graines (restés pour de bon)
  it('entré dans le camion à crêpes par la porte arrière : il en ressort et rentre', () => {
    expect(rentre(52.83, -40.78, 3, 120)).toBeLessThan(90);
    expect(rentre(52.83, -37.82, 3, 120)).toBeLessThan(90);
  }, 60000);
  it('au bord est, entre le candélabre et la trémie du métro : il en sort', () => {
    expect(rentre(105.77, 33.18, 15, 120, [95.4, 42.8])).toBeLessThan(90);
    // entre les deux, un corps (0,42 m de rayon) passe
    const lampe = STATICS.find(s => s.tag === 'edgelamp' && s.x > 104 && s.y > 25 && s.y < 40)!, trou = STATICS.find(s => s.tag === 'metro' && s.x > 104 && s.y > 30 && s.y < 45)!;
    expect(staticGap(trou, lampe.x, lampe.y) - 0.3).toBeGreaterThan(0.9);
  }, 60000);
  it('les encoignures des huit pavillons, vers chaque zone à moins de 40 m', () => {
    const coins = encoignures(), restes: string[] = [];
    let essais = 0;
    expect(coins.length).toBe(16);
    for (const [x, y] of coins) PED_ZONES.forEach((z, k) => {
      // la zone 23 est l'intérieur du camion à crêpes
      if (k === 23 || Math.hypot(Math.max(0, z[0] - x, x - z[1]), Math.max(0, z[2] - y, y - z[3])) > 40) return;
      essais++;
      if (rentre(x, y, k, 180) === Infinity) restes.push(`${x.toFixed(1)},${y.toFixed(1)} zone ${k}`);
    });
    expect(essais).toBeGreaterThan(30);
    expect(restes).toEqual([]);
  }, 120000);
});

/** Un promeneur calme seul, avec l'état de l'escalade. */
function seul(x: number, y: number, k: number) {
  const p = makePeds(1)[0], props = makeProps(), e: Entour = { voitures: [], cars: [], props, gens: [p.st] }, G = makeGrimpeurs(1, e);
  Object.assign(p.st, { x, y, vx: 0, vy: 0 });
  p.zone = k; p.speed = 0.7; p.wait = 0; p.grp = p.lead = -1;
  p.tx = (PED_ZONES[k][0] + PED_ZONES[k][1]) / 2; p.ty = (PED_ZONES[k][2] + PED_ZONES[k][3]) / 2;
  return { p, G, props };
}

describe('recherche de chemin', () => {
  it('suit le décor qui change : les pièces du festival, posées la nuit puis retirées', () => {
    const nuit = cerclesFestival().map(c => ({ kind: 'circle' as const, x: c.x, y: c.y, r: c.r, tag: 'festival' }));
    const but = [42, 44, -81, -79], props = makeProps();
    const touche = (via: [number, number][]) => via.slice(1).some(([x1, y1], k) => nuit.some(c => {
      const [x0, y0] = via[k], t = Math.max(0, Math.min(1, ((c.x - x0) * (x1 - x0) + (c.y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2)));
      return Math.hypot(x0 + (x1 - x0) * t - c.x, y0 + (y1 - y0) * t - c.y) < c.r + 0.3;
    }));
    const jour = chemin(28.9, -79.9, but, props);
    expect(touche(jour)).toBe(true);
    STATICS.push(...nuit);
    try {
      const via = chemin(28.9, -79.9, but, props);
      expect(via.length).toBeGreaterThan(1); expect(touche(via)).toBe(false);
    } finally { STATICS.splice(STATICS.length - nuit.length, nuit.length); }
    expect(chemin(28.9, -79.9, but, props)).toEqual(jour);
  });
  it('un but efface l\'attente : rendu au calme, il ne cherche qu\'après un délai entier', () => {
    const { p, G, props } = seul(84.7, 82.5, 15);
    const pas = (go: PedGo | null) => stepPeds([p], [], DT, [go], props, 1, [], G);
    for (let n = 0; n < 5 / DT; n++) pas(null);
    expect(G.cale[0]).toBeGreaterThan(3);
    pas({ dx: 0, dy: 0, speed: 0 });
    expect(G.cale[0]).toBe(0); expect(G.pres[0]).toBe(Infinity);
  });
  it('le temps accordé au chemin se compte à son allure de calme, même pressé à cet instant', () => {
    const { p, G } = seul(84.7, 82.5, 15);
    for (let n = 0; n < 20 / DT && !G.via[0].length; n++) surveille(G, 0, Object.assign(p, { speed: 0.7 }), PED_ZONES[15], null, DT);
    const via = G.via[0]; expect(via.length).toBeGreaterThan(1);
    let long = 0; for (let k = 1; k < via.length; k++) long += Math.hypot(via[k][0] - via[k - 1][0], via[k][1] - via[k - 1][1]);
    expect(G.reste[0]).toBeGreaterThan(long / 0.7);
  });
  it('sans chemin possible, les recherches s\'espacent', () => {
    // chez lui : au cœur de l'obélisque
    const { p, G } = seul(20, 0, 0), ici = [-0.2, 0.2, -0.2, 0.2];
    let recherches = 0, avant = 0;
    for (let n = 0; n < 120 / DT; n++) { surveille(G, 0, p, ici, null, DT); if (G.cale[0] < avant) recherches++; avant = G.cale[0]; }
    expect(G.via[0]).toEqual([]);
    expect(recherches).toBeGreaterThan(1); expect(recherches).toBeLessThan(5);
  });
});

// T186 (B360) : le chemin du retour évite la chaussée hors passage piéton
describe('le chemin et la chaussée', () => {
  const metres = (x: number, y: number, k: number) => {
    let route = 0, long = 0, a: [number, number] = [x, y];
    for (const b of chemin(x, y, PED_ZONES[k], makeProps())) {
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 0.25);
      for (let j = 1; j <= n; j++) {
        const px = a[0] + (b[0] - a[0]) * j / n, py = a[1] + (b[1] - a[1]) * j / n;
        long += d / n; if (surfaceAt(px, py) === 'road' && !PARIS_CROSSINGS.some(c => inPoly(c, px, py))) route += d / n;
      }
      a = b;
    }
    return { route, long };
  };
  it('avec un détour raisonnable, il ne passe pas par la chaussée (43 m de 60 sinon)', () => {
    const m = metres(-11.8, -19.7, 4);
    expect(m.route).toBeLessThan(3); expect(m.long).toBeGreaterThan(100); expect(m.long).toBeLessThan(160);
  });
  it('sans détour raisonnable, il traverse quand même', () => {
    const m = metres(-21.8, -50.4, 8);
    expect(m.route).toBeGreaterThan(20); expect(m.long).toBeLessThan(90);
  });
});
