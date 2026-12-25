// T316 : les témoins d'un coup gardent leurs distances avec son auteur (shared/comportements/temoins.ts).
import { describe, expect, it } from 'vitest';
import { addAmbient, stepAmbient, type AmbCrowd } from '@shared/ambiance';
import { makeCrowd, SPEC_R, specX, specY, stepCrowd, type Crowd, type Pusher } from '@shared/concert';
import { agression, CONCERT_ECART, type Contexte, FOULE, libre, makeTemoins, MARCHEUR_R, oublier, PAS, pasFoule, pasPromeneurs, type Point, rayon, type Temoins, VUE, YEUX } from '@shared/comportements/temoins';
import { stepHumeur } from '@shared/foule-humeur';
import { makeBody, stepPeds, type Ped, type PedGo } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { makeProps, PED_ZONES, staticGap, STATICS, staticZ, surfaceAt, type Prop } from '@shared/world';

const DT = 1 / 60, AUTEUR = -2;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
// un carré dégagé d'une zone piétonne, loin de tout
function degage(props: Prop[], c = 9): { x: number; y: number; zone: number } {
  for (let zone = 0; zone < PED_ZONES.length; zone++) {
    const z = PED_ZONES[zone];
    for (let x = z[0] + c; x <= z[1] - c; x += 1) for (let y = z[2] + c; y <= z[3] - c; y += 1) {
      let ok = true;
      for (let k = -c; ok && k <= c; k += 0.5) ok = libre(x - c, y + k, x + c, y + k, 0.5, props);
      if (ok) return { x, y, zone };
    }
  }
  throw new Error('aucun carré dégagé de ' + c + ' m');
}
function corps(x: number, y: number, zone: number): Ped { const p = makeBody(makeWalker(x, y, 0)); p.zone = zone; p.tx = x; p.ty = y; p.wait = 1e9; return p; }
const voir = (gens: [number, Point][]) => (v: (id: number, x: number, y: number) => void) => { for (const [id, p] of gens) v(id, p.x, p.y); };
const tousPeds = (peds: Ped[]) => voir(peds.map((p, i) => [i, p.st]));
function monde(props: Prop[], aut: Point) {
  const T = makeTemoins(), C: Contexte = { ou: a => a === AUTEUR ? aut : null, props };
  return { T, C };
}
function jouer(T: Temoins, C: Contexte, peds: Ped[], s: number, chaque?: () => void): void {
  const go: (PedGo | null)[] = [];
  for (let n = Math.round(s / DT); n > 0; n--) {
    for (let i = 0; i < peds.length; i++) go[i] = null;
    oublier(T, DT); pasPromeneurs(T, C, peds, peds.length, go, DT); stepPeds(peds, [], DT, go, C.props); chaque?.();
  }
}

describe('qui a vu', () => {
  const haut = STATICS.find(s => s.kind === 'box' && s.ca === undefined && staticZ(s) >= YEUX && s.hw < 2 && s.hh < 2)!;
  if (haut.kind !== 'box') throw new Error('pas de boîte haute');
  const x = haut.x - haut.hw - 1, y = haut.y, derriere = { x: haut.x + haut.hw + 1, y };
  const vuPar = (p: Point) => { const T = makeTemoins(); agression(T, AUTEUR, 7, x, y, voir([[1, p]])); return T.auteurs.get(AUTEUR)!.temoins.has(1); };
  it('rien à travers un mur ; à la même distance sans mur, on voit', () => {
    expect(vuPar(derriere)).toBe(false);
    expect(vuPar({ x: x - (derriere.x - x), y })).toBe(true);
  });
  it('rien au-delà de 10 m', () => {
    const o = degage([], 9);
    const a = (d: number) => { const T = makeTemoins(); agression(T, AUTEUR, 7, o.x - 5, o.y, voir([[1, { x: o.x - 5 + d, y: o.y }]])); return T.auteurs.get(AUTEUR)!.temoins.has(1); };
    expect(a(VUE - 0.1)).toBe(true); expect(a(VUE + 0.1)).toBe(false);
  });
  it('plusieurs victimes différentes élargissent, la même deux fois non, 6 m au plus, et une victime sort du compte au bout de 2 min', () => {
    const T = makeTemoins(), coup = (v: number) => agression(T, AUTEUR, v, 0, 0, voir([]));
    coup(1); expect(rayon(T, AUTEUR)).toBe(3); coup(1); expect(rayon(T, AUTEUR)).toBe(3);
    coup(2); expect(rayon(T, AUTEUR)).toBe(4.5); coup(3); coup(4); coup(5); expect(rayon(T, AUTEUR)).toBe(6);
    oublier(T, 121); expect(rayon(T, AUTEUR)).toBe(0); expect(T.auteurs.size).toBe(0);
  });
  it('rendre un coup, ou venger un allié, n\'est pas une agression', () => {
    const T = makeTemoins(), gens = voir([[9, { x: 1, y: 0 }]]);
    expect(agression(T, AUTEUR, 1, 0, 0, gens)).toBe(true);
    expect(agression(T, 1, AUTEUR, 0, 0, gens)).toBe(false);
    expect(agression(T, 2, AUTEUR, 0, 0, gens, (a, b) => a === 2 && b === 1)).toBe(false);
    expect(T.auteurs.size).toBe(1);
    expect(agression(T, 3, AUTEUR, 0, 0, gens)).toBe(true);
  });
});

describe('promeneurs témoins', () => {
  const props = makeProps(), o = degage(props);
  const scene = (frappe: boolean) => {
    const aut = { x: o.x, y: o.y }, { T, C } = monde(props, aut), peds = [corps(o.x + 2, o.y, o.zone), corps(o.x, o.y - 2.2, o.zone)];
    if (frappe) agression(T, AUTEUR, 7, aut.x, aut.y, tousPeds(peds));
    return { aut, T, C, peds };
  };
  it('après un temps de réaction propre à chacun, ils s\'écartent à 3 m, au pas, puis restent là une minute', () => {
    const { aut, T, C, peds } = scene(true), depart = peds.map(p => ({ x: p.st.x, y: p.st.y })), partis = [0, 0];
    let t = 0, vmax = 0;
    jouer(T, C, peds, 6, () => { t += DT; peds.forEach((p, i) => { vmax = Math.max(vmax, Math.hypot(p.st.vx, p.st.vy)); if (!partis[i] && dist(p.st, depart[i]) > 0.02) partis[i] = t; }); });
    expect(Math.min(...partis)).toBeGreaterThan(0.2); expect(Math.abs(partis[0] - partis[1])).toBeGreaterThan(0.2);
    for (const p of peds) { expect(dist(p.st, aut)).toBeGreaterThan(2.95); expect(dist(p.st, aut)).toBeLessThan(4); }
    expect(vmax).toBeLessThan(PAS + 0.05);
    // il approche à 53 s : ils s'écartent encore ; à 61 s, plus
    jouer(T, C, peds, 47); aut.x = peds[0].st.x - 1.5; aut.y = peds[0].st.y; jouer(T, C, peds, 4); expect(dist(peds[0].st, aut)).toBeGreaterThan(2.9);
    jouer(T, C, peds, 4); aut.x = peds[0].st.x - 1.5; aut.y = peds[0].st.y; jouer(T, C, peds, 4); expect(dist(peds[0].st, aut)).toBeLessThan(1.6);
    expect(T.auteurs.size === 0 || T.auteurs.get(AUTEUR)!.temoins.size === 0).toBe(true);
  });
  it('sans coup, personne ne bouge', () => { const { aut, T, C, peds } = scene(false); jouer(T, C, peds, 4); expect(dist(peds[0].st, aut)).toBeCloseTo(2, 5); });
  it('qui traverse en courant n\'est pas entouré d\'une bulle : on ne le fuit ni d\'avance ni à sa vitesse', () => {
    const aut = { x: o.x - 8, y: o.y }, { T, C } = monde(props, aut), peds = [0, 1, 2, 3].map(k => corps(o.x - 3 + 2 * k, o.y + 1.2, o.zone));
    agression(T, AUTEUR, 7, o.x, o.y, tousPeds(peds));
    const proche = peds.map(() => 99); let vmax = 0;
    jouer(T, C, peds, 16 / 6.2, () => { aut.x += 6.2 * DT; peds.forEach((p, i) => { proche[i] = Math.min(proche[i], dist(p.st, aut)); vmax = Math.max(vmax, Math.hypot(p.st.vx, p.st.vy)); }); });
    expect(Math.max(...proche)).toBeLessThan(2); expect(vmax).toBeLessThan(PAS + 0.05);
    jouer(T, C, peds, 2); for (const p of peds) expect(Math.hypot(p.st.vx, p.st.vy)).toBeLessThan(0.05);
  });
  it('ni obstacle, ni chaussée, ni barrière : acculé, il reste ; libre du même côté, il s\'en va', () => {
    const barriere: Prop = { kind: 4, x: o.x + 2.7, y: o.y, r: 0.2, l: 1.1, h: Math.PI / 2, down: false, dx: 0, dy: 0 } as Prop;
    const fin = (ps: Prop[]) => { const aut = { x: o.x, y: o.y }, { T, C } = monde(ps, aut), peds = [corps(o.x + 2, o.y, o.zone)]; agression(T, AUTEUR, 7, o.x, o.y, tousPeds(peds)); jouer(T, C, peds, 6); return peds[0].st; };
    const avec = fin([barriere]), sans = fin([]);
    expect(sans.x).toBeGreaterThan(o.x + 2.9);
    // il passe à côté de la barrière sans la franchir
    expect(avec.x < o.x + 2.15 || Math.abs(avec.y - o.y) > 1.3).toBe(true);
    // chaussée et décor : depuis des centaines de places de bord, jamais on n'y entre
    let essais = 0, bouges = 0;
    for (let zone = 0; zone < PED_ZONES.length; zone++) {
      const z = PED_ZONES[zone];
      for (let x = z[0] + 0.4; x < z[1]; x += 7) for (const y of [z[2] + 0.4, z[3] - 0.4]) {
        if (!libre(x, y, x + 0.01, y, 0.45, props)) continue;
        const aut = { x, y: y + (y < (z[2] + z[3]) / 2 ? 1.5 : -1.5) }, { T, C } = monde(props, aut), peds = [corps(x, y, zone)];
        agression(T, AUTEUR, 7, aut.x, aut.y, voir([[0, peds[0].st]]));
        if (!T.auteurs.get(AUTEUR)!.temoins.size) continue;
        essais++; let mal = 0;
        jouer(T, C, peds, 4, () => { const s = peds[0].st; if (surfaceAt(s.x, s.y) === 'road' || STATICS.some(q => Math.abs(q.x - s.x) < 40 && staticGap(q, s.x, s.y) < 0.25)) mal++; });
        expect([x, y, mal]).toEqual([x, y, 0]); if (dist(peds[0].st, { x, y }) > 1) bouges++;
      }
    }
    expect(essais).toBeGreaterThan(40); expect(bouges).toBeGreaterThan(essais / 2);
  });
  it('à ±0,2 m autour de chaque seuil, pas de va-et-vient : un seul départ au plus', () => {
    for (const d of [3, 3.3, 4]) {
      const aut = { x: o.x, y: o.y }, { T, C } = monde(props, aut), peds = [corps(o.x + 2, o.y, o.zone)];
      agression(T, AUTEUR, 7, o.x, o.y, tousPeds(peds)); jouer(T, C, peds, 5);
      let departs = 0, marche = false, n = 0;
      jouer(T, C, peds, 8, () => { aut.x = peds[0].st.x - (d + (n++ % 90 < 45 ? 0.2 : -0.2)); const m = Math.hypot(peds[0].st.vx, peds[0].st.vy) > 0.3; if (m && !marche) departs++; marche = m; });
      expect([d, departs]).toEqual([d, 0]);
    }
  });
  it('qui reste (ami, bagarreur) ne s\'écarte pas, ni la victime', () => {
    const aut = { x: o.x, y: o.y }, { T, C } = monde(props, aut), peds = [corps(o.x + 2, o.y, o.zone), corps(o.x - 2, o.y, o.zone)];
    agression(T, AUTEUR, 1, o.x, o.y, tousPeds(peds)); C.reste = id => id === 0;
    jouer(T, C, peds, 4); expect(dist(peds[0].st, aut)).toBeCloseTo(2, 5); expect(dist(peds[1].st, aut)).toBeCloseTo(2, 5);
  });
});

describe('foule témoin', () => {
  const props = makeProps();
  const foule = () => addAmbient(makeCrowd(), props);
  // le pas du jeu : marcheurs, foule, humeur ; temoinsPas passe avant (pnj.ts)
  function pas(T: Temoins, C: Contexte, c: AmbCrowd, aut: Point): void {
    const push: Pusher[] = [{ x: aut.x, y: aut.y, r: 0.42 }];
    oublier(T, DT); pasFoule(T, C, c, DT); stepAmbient(c, DT, push); stepCrowd(c, push, DT); stepHumeur(c, push, [], DT);
  }
  const chacun = (c: Crowd) => (v: (id: number, x: number, y: number) => void) => { for (let i = 0; i < c.n; i++) v(FOULE + i, specX(c, i), specY(c, i)); };
  const serres = (c: Crowd, ids: number[]) => { let n = 0; for (const i of ids) for (let j = 0; j < c.n; j++) if (j !== i && Math.hypot(specX(c, i) - specX(c, j), specY(c, i) - specY(c, j)) < 2 * SPEC_R - 0.05) n++; return n; };
  function essai(concert: boolean, victimes: number) {
    const c = foule(), amb = c.amb;
    // le centre du concert, ou la personne d'ambiance debout qui a le plus de voisins debout
    let centre = 0, best = -1;
    for (let i = concert ? 0 : amb.n0; i < (concert ? amb.n0 : amb.fin); i++) {
      if (amb.kind[i]) continue; let n = 0;
      for (let j = 0; j < c.n; j++) if (!amb.kind[j] && Math.hypot(c.hx[i] - c.hx[j], c.hy[i] - c.hy[j]) < 3) n++;
      if (n > best) { best = n; centre = i; }
    }
    const aut = { x: c.hx[centre] + 0.3, y: c.hy[centre] }, { T, C } = monde(props, aut);
    for (let n = 0; n < 120; n++) pas(T, C, c, aut);
    for (let v = 0; v < victimes; v++) agression(T, AUTEUR, FOULE + c.n + v, aut.x, aut.y, chacun(c));
    const debout = [...Array(c.n).keys()].filter(i => !amb.kind[i] && Math.hypot(c.hx[i] - aut.x, c.hy[i] - aut.y) < 2.5);
    const avant = debout.map(i => Math.hypot(specX(c, i) - aut.x, specY(c, i) - aut.y));
    const serresAvant = serres(c, debout);
    for (let n = 0; n < 600; n++) pas(T, C, c, aut);
    const apres = debout.map(i => Math.hypot(specX(c, i) - aut.x, specY(c, i) - aut.y));
    // tremblement : chemin parcouru par tous une fois installés
    const p = debout.map(i => [specX(c, i), specY(c, i)]); let chemin = 0;
    for (let n = 0; n < 300; n++) { pas(T, C, c, aut); debout.forEach((i, k) => { chemin += Math.hypot(specX(c, i) - p[k][0], specY(c, i) - p[k][1]); p[k] = [specX(c, i), specY(c, i)]; }); }
    const ecartMax = Math.max(...debout.map(i => Math.hypot(c.ox[i], c.oy[i])));
    const gagne = apres.reduce((s, d, k) => s + d - avant[k], 0) / debout.length;
    const serresApres = serres(c, debout);
    aut.x += 40;
    for (let n = 0; n < 900; n++) pas(T, C, c, aut);
    const retour = Math.max(...debout.map(i => Math.hypot(c.ox[i], c.oy[i])));
    for (let n = 0; n < 5700; n++) pas(T, C, c, aut);
    return { debout: debout.length, gagne, chemin: chemin / debout.length / 5, ecartMax, serresAvant, serresApres, retour, reste: c.ecart };
  }
  for (const [nom, concert] of [['ambiance', false], ['concert', true]] as const) {
    it(`${nom} : on s'écarte par des pas, sans s'entasser ni trembler, puis chacun reprend sa place`, () => {
      const r = essai(concert, 1);
      console.log(nom, JSON.stringify(r));
      expect(r.debout).toBeGreaterThan(2);
      expect(r.gagne).toBeGreaterThan(concert ? 0.05 : 0.5);
      if (concert) expect(r.ecartMax).toBeLessThan(CONCERT_ECART + 0.1);
      expect(r.serresApres).toBeLessThanOrEqual(r.serresAvant);
      // m/s en moyenne une fois installés
      expect(r.chemin).toBeLessThan(0.02);
      expect(r.retour).toBeLessThan(0.05); expect(r.reste).toBeUndefined();
    });
  }
  it('un marcheur témoin passe plus au large, et passe', () => {
    const passe = (frappe: boolean) => {
      const c = foule(), a = c.amb;
      let best = { d: 0, i: 0 };
      for (let i = a.n0; i < a.fin; i++) if (a.kind[i] && a.len[i] > best.d) best = { d: a.len[i], i };
      const i = best.i; a.s[i] = 1; a.dir[i] = 1; a.st[i] = 0; a.dv[i] = 0;
      for (let n = 0; n < 2; n++) stepAmbient(c, DT);
      const aut = { x: a.ax[i] + a.ux[i] * 6 - a.uy[i] * a.lat[i], y: a.ay[i] + a.uy[i] * 6 + a.ux[i] * a.lat[i] }, { T, C } = monde(props, aut);
      if (frappe) agression(T, AUTEUR, 7, aut.x, aut.y, voir([[FOULE + i, { x: specX(c, i), y: specY(c, i) }]]));
      let min = 99, loin = 0;
      for (let n = 0; n < 900; n++) { pas(T, C, c, aut); min = Math.min(min, Math.hypot(specX(c, i) - aut.x, specY(c, i) - aut.y)); loin = Math.max(loin, a.s[i]); }
      return { min, loin };
    };
    const sans = passe(false), avec = passe(true);
    console.log('marcheur', JSON.stringify({ sans, avec }));
    expect(sans.loin).toBeGreaterThan(8); expect(avec.loin).toBeGreaterThan(8);
    expect(avec.min).toBeGreaterThan(sans.min + 0.3); expect(avec.min).toBeLessThan(MARCHEUR_R + 0.3);
  });
  it('coût par pas avec 350 personnes et un auteur', () => {
    const c = foule(), { T, C } = monde(props, { x: c.hx[0], y: c.hy[0] });
    const mesure = () => { const t0 = performance.now(); for (let n = 0; n < 2000; n++) { oublier(T, DT); pasFoule(T, C, c, DT); } return (performance.now() - t0) / 2000; };
    const rien = mesure();
    for (let v = 0; v < 4; v++) agression(T, AUTEUR, FOULE + c.n + v, c.hx[0], c.hy[0], chacun(c));
    const un = mesure();
    console.log(`coût : ${c.n} personnes, rien ${rien.toFixed(5)} ms/pas, un auteur ${un.toFixed(4)} ms/pas`);
    expect(rien).toBeLessThan(0.005); expect(un).toBeLessThan(1);
  });
});
