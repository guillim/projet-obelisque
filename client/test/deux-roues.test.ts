// T325 (B603) — scooters et motos garés : places, solidité, chute, niveaux de détail.
import { describe, expect, it } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { DEUX_ROUES, DR_LONG, DR_MOTO, DR_R } from '@shared/deux-roues';
import { lacher, makeDeuxRoues, makeMonture, monter, M_ROULE, pasTrott, trottProche } from '@shared/trottinette';
import { GENRES, G_MOTO, G_SCOOTER } from '@shared/montures';
import { makeWalker } from '@shared/walker';
import { inWorld, KNOCK_SPEED, laneDist, LANES, makeProps, offRoad, PARKED, PED_ZONES, PK, poserRonds, pushFromProps, SCOOTERS, staticGap, STATICS } from '@shared/world';
import { CAR_SPAWNS, COINS, spawnPoint } from '@shared/proto';
import { OSM_KERB_DROPS, PARIS_CROSSINGS } from '@shared/marks-data';
import { carVsProps, DEFAULT_CAR, makeCar, stepCar } from '@shared/car';
import * as THREE from 'three';
import { batirDeuxRoues, DR_CHUTE_MS, DR_PRES, DR_SORT, drProche, gabarits, peau } from '../src/decor/deux-roues';
import { vcMetal } from '../src/ornements';
import { PEINT } from '../src/decor/camion-caisse';

const N = DEUX_ROUES.length, props0 = makeProps(), base = props0.length - N;
const inPoly = (poly: readonly [number, number][], x: number, y: number) => { let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; }
  return c; };
// cinq points le long du deux-roues, d'un bout à l'autre de son segment solide épaissi
const points = (d: { x: number; y: number; h: number }) => [-1, -0.5, 0, 0.5, 1].map(t => [d.x + Math.cos(d.h) * (DR_LONG + DR_R) * t, d.y + Math.sin(d.h) * (DR_LONG + DR_R) * t]);

describe('T325 : places des deux-roues garés', () => {
  it('liste indexée : les derniers objets renversables, dans l\'ordre, sans déplacer les autres', () => {
    expect(N).toBeGreaterThanOrEqual(15);
    expect(props0.findIndex(q => q.kind === PK.DEUX_ROUES)).toBe(base);
    DEUX_ROUES.forEach((d, i) => { const q = props0[base + i]; expect([q.kind, q.x, q.y, q.h, q.r, q.l]).toEqual([PK.DEUX_ROUES, d.x, d.y, d.h, DR_R, DR_LONG]); });
    expect(new Set(DEUX_ROUES.map(d => d.modele)).size).toBe(3);
    expect(new Set(DEUX_ROUES.map(d => d.teinte)).size).toBeGreaterThanOrEqual(8);
  });
  it('hors chaussée, files, passages, bateaux, apparitions, pièces, obstacles, mobilier et zones de promenade', () => {
    const SP = Array.from({ length: 18 }, (_, id) => spawnPoint(id)), autres = props0.slice(0, base);
    DEUX_ROUES.forEach((d, i) => { for (const [x, y] of points(d)) { const ou = `deux-roues ${i} (${x.toFixed(1)}, ${y.toFixed(1)})`;
      expect(inWorld(x, y, 1.2), ou).toBe(true); expect(offRoad(x, y, 0.3), ou).toBe(true);
      expect(Math.min(...LANES.map(l => laneDist(l, x, y))), ou).toBeGreaterThan(2.6);
      expect(Math.min(...STATICS.map(s => staticGap(s, x, y))), ou).toBeGreaterThan(0.9);
      expect(Math.min(...autres.map(q => Math.hypot(q.x - x, q.y - y) - q.l)), ou).toBeGreaterThan(0.9);
      expect(Math.min(...CAR_SPAWNS.map(c => Math.hypot(c[0] - x, c[1] - y))), ou).toBeGreaterThan(5);
      expect(Math.min(...SP.map(c => Math.hypot(c[0] - x, c[1] - y))), ou).toBeGreaterThan(2.5);
      expect(Math.min(...COINS.map(c => Math.hypot(c[0] - x, c[1] - y))), ou).toBeGreaterThan(2);
      expect(PARIS_CROSSINGS.some(p => inPoly(p, x, y)), ou).toBe(false);
      expect(Math.min(...PARIS_CROSSINGS.flat().map(c => Math.hypot(c[0] - x, c[1] - y))), ou).toBeGreaterThan(2.5);
      expect(Math.min(...OSM_KERB_DROPS.map(c => Math.hypot(c[0] - x, c[1] - y))), ou).toBeGreaterThan(2.5);
      expect(PED_ZONES.some(([x0, x1, y0, y1]) => x > x0 - 0.4 && x < x1 + 0.4 && y > y0 - 0.4 && y < y1 + 0.4), ou).toBe(false);
      // loin des trottinettes (T326) et des voitures garées (leur ombre cuite se recompose, T300)
      expect(Math.min(...SCOOTERS.map(c => Math.hypot(c[0] - x, c[1] - y))), ou).toBeGreaterThan(6);
      expect(Math.min(...PARKED.map(c => Math.hypot(c.x - x, c.y - y))), ou).toBeGreaterThan(8); } });
    // entre voisins : jamais l'un dans l'autre, et jamais la place de passer à pied dans une rangée
    DEUX_ROUES.forEach((a, i) => DEUX_ROUES.forEach((b, j) => { if (j <= i) return; const e = Math.hypot(a.x - b.x, a.y - b.y); expect(e, `${i}-${j}`).toBeGreaterThan(2 * DR_R + 0.2); }));
  });
});

describe('T325 : solides, puis couchés par une voiture', () => {
  const rang = 4, d = DEUX_ROUES[rang], nx = -Math.sin(d.h), ny = Math.cos(d.h);
  // un marcheur (rayon 0,36 m) qui vise le flanc du deux-roues, depuis 2 m, à 1,4 m/s
  const marche = (props: ReturnType<typeof makeProps>) => { const s = { x: d.x - nx * 2, y: d.y - ny * 2 }; let max = -9;
    for (let k = 0; k < 360; k++) { s.x += nx * 1.4 / 60; s.y += ny * 1.4 / 60; pushFromProps(props, s, 0.36); max = Math.max(max, (s.x - d.x) * nx + (s.y - d.y) * ny); }
    return max; };
  it('un piéton ne le traverse pas (témoin : couché, il passe)', () => {
    const props = makeProps();
    expect(marche(props)).toBeLessThanOrEqual(-(DR_R + 0.36) + 1e-6);
    for (let i = 0; i < N; i++) props[base + i].down = true;
    expect(marche(makeProps().map((q, i) => i >= base ? { ...q, down: true } : q))).toBeGreaterThan(5);
  });
  it('ni entre deux voisins d\'une rangée', () => {
    const a = DEUX_ROUES[3], b = DEUX_ROUES[4], props = makeProps(), s = { x: a.x - 2.5, y: (a.y + b.y) / 2 }; let max = -9;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(2 * (DR_R + 0.36));
    for (let k = 0; k < 480; k++) { s.x += 1.4 / 60; pushFromProps(props, s, 0.36); if (Math.abs(s.y - (a.y + b.y) / 2) < 0.6) max = Math.max(max, s.x - a.x); }
    // il bute sur les bouts arrondis : jamais plus loin que l'arrière des deux segments
    expect(max).toBeLessThan(-DR_LONG);
  });
  // le deux-roues seul dans sa liste : ses voisins de rangée n'arrêtent pas la voiture à sa place
  const roule = (v: number, debout: boolean) => { const props = [{ ...makeProps()[base + rang], down: !debout }], gaz = { steer: 0, throttle: 0.3, brake: 0, handbrake: false };
    const s = makeCar(d.x - nx * 4.5, d.y - ny * 4.5, Math.atan2(ny, nx)), touche: number[] = []; let max = -9;
    // vitesse tenue à chaque pas : la voiture pousse sans relâche
    for (let k = 0; k < 150; k++) { s.vf = v; s.vx = nx * v; s.vy = ny * v; stepCar(s, gaz, DEFAULT_CAR, 1 / 60);
      carVsProps(s, DEFAULT_CAR, props, i => { touche.push(i); props[i].down = true; });
      max = Math.max(max, (s.x - d.x) * nx + (s.y - d.y) * ny); }
    return { max, touche }; };
  it('une voiture lente est arrêtée, une voiture rapide le couche (témoin sans lui)', () => {
    const lente = roule(KNOCK_SPEED - 1, true), temoin = roule(KNOCK_SPEED - 1, false), rapide = roule(12, true);
    expect(lente.touche).toEqual([]);
    expect(temoin.max).toBeGreaterThan(2);
    // l'avant de la voiture reste devant le flanc : son centre ne passe pas à moins de 1,5 m
    expect(lente.max).toBeLessThan(-1.5);
    expect(rapide.touche).toEqual([0]);
    expect(rapide.max).toBeGreaterThan(2);
  });
});

// [tous lointains, pire en entrant (triangles, proches), pire dans la marge (triangles, proches)], relevés sur la géométrie
const PIRE = [2580, 8276, 6, 8276, 6];
describe('T325 : rendu sans navigateur', () => {
  const tris = (m: { geometry: { drawRange: { count: number } } }) => m.geometry.drawRange.count / 3;
  it('triangles par modèle : le lointain coûte moins du tiers du proche', () => {
    const G = gabarits();
    // seconde passe : triangles et sommets relevés (scooter, scooter à coffre, moto) ; le lointain n'a pas bougé
    expect(G.map(([a, b]) => [a.t, a.n, b.t])).toEqual([[1032, 732, 108], [1100, 782, 132], [1086, 804, 108]]);
    for (const [pres, loin] of G) { expect(pres.t).toBeLessThanOrEqual(1100); expect(pres.t).toBeGreaterThan(900); expect(loin.t).toBeLessThan(pres.t / 3); expect(loin.t).toBeGreaterThan(80); expect(loin.t).toBeLessThanOrEqual(132);
      // sommets soudés : moins d'un sommet par triangle au niveau proche (trois sans soudure), et aucun triangle sans surface
      expect(pres.n).toBeLessThan(pres.t);
      for (const g of [pres, loin]) for (let k = 0; k < g.idx.length; k += 3) { const [a, b, c] = [0, 1, 2].map(q => [0, 1, 2].map(x => g.pos[g.idx[k + q] * 3 + x]));
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        expect(Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])).toBeGreaterThan(1e-9); } }
    // l'index des maillages est sur 16 bits : tous les sommets des 23 doivent y tenir
    expect(DEUX_ROUES.reduce((n, d) => n + G[d.modele][0].n, 0)).toBeLessThan(65536);
    // pire cas sur toute la carte (pas de 1 m) : les proches à moins de DR_PRES, puis ce que la marge peut garder proche (DR_SORT)
    const pire = (seuil: number) => { let m = 0, ou = '', nb = 0; for (let x = -110; x <= 110; x++) for (let y = -180; y <= 180; y++) { let t = 0, k = 0;
      for (const d of DEUX_ROUES) { const p = Math.hypot(d.x - x, d.y - y) < seuil; t += G[d.modele][p ? 0 : 1].t; if (p) k++; } if (t > m) { m = t; ou = `${x},${y}`; nb = k; } } return { m, ou, nb }; };
    const loinTous = DEUX_ROUES.reduce((n, d) => n + G[d.modele][1].t, 0), a = pire(DR_PRES), b = pire(DR_SORT);
    expect([loinTous, a.m, a.nb, b.m, b.nb]).toEqual(PIRE);
  });
  it('les deux niveaux sur le métal commun, la carrosserie à la même teinte brillante aux deux (pas de saut de couleur à la bascule)', () => {
    const r = batirDeuxRoues(makeProps(), () => 0), g = gabarits(), c = new THREE.Color();
    expect(r.pres.material).toBe(vcMetal); expect(r.loin.material).toBe(vcMetal);
    for (const m of [r.pres, r.loin]) { const col = m.geometry.attributes.color, k = m === r.pres ? 0 : 1; expect(col.itemSize).toBe(4); let v = 0;
      DEUX_ROUES.forEach(d => { c.setHex(d.teinte); let n = 0; const fin = v + g[d.modele][k].n;
        for (; v < fin; v++) if (Math.abs(col.getX(v) - c.r) < 1e-6 && Math.abs(col.getY(v) - c.g) < 1e-6 && Math.abs(col.getZ(v) - c.b) < 1e-6) { expect(col.getW(v)).toBeCloseTo(PEINT, 6); n++; }
        // la teinte couvre une part comparable des sommets aux deux niveaux : au moins un dixième (moto : réservoir, garde-boue et coque arrière, 13 % au niveau proche)
        expect(n / g[d.modele][k].n, `modèle ${d.modele} niveau ${k}`).toBeGreaterThan(0.1); }); }
  });
  it('peau : faces vers l\'extérieur quel que soit l\'ordre des couples, arc ouvert compris', () => {
    const dehors = (g: THREE.BufferGeometry, cx: number, cy: number) => { const p = g.attributes.position, n = g.attributes.normal; let m = 9;
      for (let i = 0; i < p.count; i++) m = Math.min(m, (p.getX(i) - cx) * n.getX(i) + (p.getY(i) - cy) * n.getY(i) + p.getZ(i) * n.getZ(i)); return m; };
    const c = [[0, 0.5, 0.2, 0.2], [0.5, 0.5, 0.2, 0.2], [1, 0.5, 0.2, 0.2]];
    for (const g of [peau(c, 8), peau([...c].reverse(), 8), peau(c, 4, Math.PI / 2, 1, -1.2, 1.2), peau([...c].reverse(), 4, Math.PI / 2, 1, -1.2, 1.2)]) expect(dehors(g, 0.5, 0.5)).toBeGreaterThan(0);
    // tour complet : fermé aux deux bouts (deux éventails), couture soudée
    expect(peau(c, 8).index!.count / 3).toBe(2 * 8 * 2 + 2 * 8); expect(peau(c, 8).attributes.position.count).toBe(3 * 8 + 2);
  });
  it('au chargement tout est lointain, debout, posé au sol, à sa teinte', () => {
    const r = batirDeuxRoues(makeProps(), () => 0), g = gabarits();
    expect(r.pres.visible).toBe(false); expect(tris(r.pres)).toBe(0);
    expect(tris(r.loin)).toBe(DEUX_ROUES.reduce((n, d) => n + g[d.modele][1].t, 0));
    for (const m of [r.pres, r.loin]) { const p = m.geometry.attributes.position.array, c = m.geometry.attributes.color.array; let bas = 9, haut = 0, repere = 0;
      expect(c.length / 4).toBe(p.length / 3);
      for (let i = 0; i < p.length; i += 3) { bas = Math.min(bas, p[i + 1]); haut = Math.max(haut, p[i + 1]); }
      for (let i = 0; i < c.length; i += 4) if (c[i] === 1 && c[i + 1] === 0 && c[i + 2] === 1) repere++;
      expect(bas).toBeGreaterThan(-0.03); expect(bas).toBeLessThan(0.01); expect(haut).toBeGreaterThan(1); expect(haut).toBeLessThan(1.5); expect(repere).toBe(0); }
    expect(r.maj(0, 500, 500)).toBe(false);
  });
  it('niveau proche : une bascule par sens, à DR_PRES et DR_SORT, rien à ±0,2 m d\'un seuil', () => {
    expect(DR_SORT - DR_PRES).toBeGreaterThanOrEqual(2);
    for (const [deja, dist, attendu] of [[false, DR_PRES + 0.2, false], [false, DR_PRES - 0.2, true], [true, DR_PRES + 0.2, true], [true, DR_SORT - 0.2, true], [true, DR_SORT + 0.2, false], [false, DR_SORT - 0.2, false]] as const)
      expect(drProche(deja, dist), `${deja} ${dist}`).toBe(attendu);
    // un deux-roues isolé (le premier) : on s'approche puis on s'éloigne par pas de 0,2 m
    const r = batirDeuxRoues(makeProps(), () => 0), g = gabarits(), d = DEUX_ROUES[0], n = [g[d.modele][0].idx.length, g[d.modele][1].idx.length], tout = r.loin.geometry.drawRange.count;
    const bascules: number[] = []; let avant = false;
    const pas = (dist: number) => { r.maj(0, d.x + dist, d.y); const p = r.proches[0];
      // jamais les deux niveaux ni aucun : ses sommets sont dans un seul des deux index
      expect(r.pres.geometry.drawRange.count).toBe(p ? n[0] : 0); expect(r.loin.geometry.drawRange.count).toBe(tout - (p ? n[1] : 0)); expect(r.pres.visible).toBe(p);
      if (p !== avant) { bascules.push(dist); avant = p; } };
    const loin = DR_SORT + 5, pres = DR_PRES - 2, nPas = Math.round((loin - pres) / 0.2);
    for (let k = 0; k <= nPas; k++) pas(loin - k * 0.2);
    for (let k = 0; k <= nPas; k++) pas(pres + k * 0.2);
    expect(bascules.length).toBe(2);
    expect(bascules[0]).toBeGreaterThan(DR_PRES - 0.21); expect(bascules[0]).toBeLessThan(DR_PRES);
    expect(bascules[1]).toBeGreaterThanOrEqual(DR_SORT - 1e-9); expect(bascules[1]).toBeLessThan(DR_SORT + 0.21);
    // l'index proche ne désigne que ses sommets
    r.maj(0, d.x + 10, d.y); const idx = r.pres.geometry.index!.array; expect(Array.from(idx.slice(0, n[0]))).toEqual(Array.from(g[d.modele][0].idx));
    expect(Math.max(...g[d.modele][0].idx)).toBeLessThan(g[d.modele][0].n);
  });
  it('chute : échantillonnée à 120 Hz, sans saut, couché sur le sol du bon côté, puis plus rien n\'est écrit', () => {
    for (const cote of [1, -1]) for (const rang of [0, 1]) {
      const props = makeProps(), r = batirDeuxRoues(props, () => 0), d = DEUX_ROUES[rang], q = props[base + rang], g = gabarits()[d.modele][0];
      r.maj(0, d.x, d.y);
      const p = r.pres.geometry.attributes.position.array as Float32Array; expect(r.proches[rang]).toBe(true);
      const G = gabarits(), o = DEUX_ROUES.slice(0, rang).reduce((n, b) => n + G[b.modele][0].n * 3, 0), lire = () => p.slice(o, o + g.n * 3); let prec = lire(), saut = 0;
      q.down = true; q.dx = -Math.sin(d.h) * cote; q.dy = Math.cos(d.h) * cote; q.t0 = 1000;
      for (let k = 0; k <= 70; k++) { const ecrit = r.maj(1 + k / 120, d.x, d.y), c = lire();
        for (let i = 0; i < c.length; i += 3) saut = Math.max(saut, Math.hypot(c[i] - prec[i], c[i + 1] - prec[i + 1], c[i + 2] - prec[i + 2]));
        if (k / 120 * 1000 > DR_CHUTE_MS + 9) expect(ecrit, `image ${k}`).toBe(false);
        prec = c; }
      // le plus haut sommet (rétroviseur, 1,3 m) parcourt un quart de cercle en DR_CHUTE_MS : le pas le plus long est borné par sa vitesse de départ
      expect(saut).toBeLessThan(1.45 * 1.5 * 2 / (DR_CHUTE_MS / 1000) / 120 * 1.15);
      let bas = 9, haut = 0, cx = 0, cy = 0; for (let i = 0; i < prec.length; i += 3) { bas = Math.min(bas, prec[i + 1]); haut = Math.max(haut, prec[i + 1]); cx += prec[i] / g.n; cy -= prec[i + 2] / g.n; }
      // posé sur le sol : rien dessous, sauf la béquille latérale de la moto couchée sur elle (7 cm, cachée sous la moto)
      expect(bas).toBeGreaterThan(d.modele === DR_MOTO && cote > 0 ? -0.08 : -0.005); expect(bas).toBeLessThan(0.01); expect(haut).toBeLessThan(0.85);
      expect(((cx - d.x) * q.dx + (cy - d.y) * q.dy)).toBeGreaterThan(0.5);
      // relevé (liste du mobilier remise debout) : il se redresse
      q.down = false; expect(r.maj(3, d.x, d.y)).toBe(true); haut = 0; for (let i = o + 1; i < o + g.n * 3; i += 3) haut = Math.max(haut, p[i]); expect(haut).toBeGreaterThan(1);
    }
  });
  it('câblage : la pièce est inscrite après le mobilier renversable, qui ne fait pas tomber une famille sans maillage', () => {
    const lire = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8') as string;
    expect(lire('scene.ts')).toMatch(/\['renversables', renversables\], \['deux-roues', deuxRoues\],/);
    expect(lire('decor/mobilier.ts')).toMatch(/if \(meshes\[q\.kind\]\) falling\.push\(i\)/);
    expect(lire('decor/sol-texture.ts')).toMatch(/for \(const b of DEUX_ROUES\) for \(const \[x0, x1, hw, h\] of DR_OMBRE\) pg\(ombreVolume/);
  });
});

describe('ils se prennent (Paul, 26 déc. : « ya des motos dans lesquelles on peut pas monter »)', () => {
  it('chacun s\'offre d\'un côté ou de l\'autre, sort de sa place et prend sa vitesse sans être jeté', () => {
    DEUX_ROUES.forEach((d, i) => { const props = makeProps(), l = makeDeuxRoues(props), t = l[i]; expect(l.length).toBe(N); expect(t.genre).toBe(d.modele === DR_MOTO ? G_MOTO : G_SCOOTER);
      // un marcheur poussé hors du mobilier trouve une place d'où monter
      const pris = Array.from({ length: 16 }, (_, k) => { const s = { x: d.x + 1.1 * Math.cos(k * Math.PI / 8), y: d.y + 1.1 * Math.sin(k * Math.PI / 8) }; pushFromProps(props, s, 0.36); return trottProche(l, s.x, s.y); }); expect(pris, `${i}`).toContain(i);
      const s = makeWalker(d.x, d.y, d.h), m = makeMonture(), a = { cars: [], props, gens: [], n: 0 }; monter(m, l, i, s.x, s.y); expect(props[base + i].down && props[base + i].pris).toBe(true);
      let choc = 0; for (let k = 0; k < 90; k++) choc = Math.max(choc, pasTrott(m, l, s, Math.cos(d.h) * 0.6, Math.sin(d.h) * 0.6, a, 1 / 60));
      expect(m.e, `${i}`).toBe(M_ROULE); expect(choc).toBe(0); expect(Math.hypot(s.x - d.x, s.y - d.y), `${i}`).toBeGreaterThan(1.5);
      lacher(m, l, s, a); expect(l[i].prise).toBe(false); expect(Math.hypot(l[i].x - s.x, l[i].y - s.y)).toBeLessThan(3); poserRonds([l[i].rond], false); });
  });
  it('pris, il est dessiné où on le pose ; les autres ne bougent pas', () => {
    const props = makeProps(), r = batirDeuxRoues(props, () => 0), p = r.loin.geometry.attributes.position as THREE.BufferAttribute, avant = p.array.slice();
    props[base + 1].down = props[base + 1].pris = true; r.placer(1, -10, 12, 1, 0); r.maj(5, -10, 12); let bouges = 0, xs = 0; for (let k = 0; k < p.count; k++) if (p.getX(k) !== avant[k * 3]) { bouges++; xs += p.getX(k); }
    expect(bouges).toBeGreaterThan(20); expect(xs / bouges).toBeCloseTo(-10, 0); expect(r.proches[1]).toBe(true); const n = p.updateRanges.length; r.placer(1, -11, 12, 1, 0); r.placer(1, -12, 12, 1, 0); expect(p.updateRanges.length).toBe(n);
  });
  it('la moto est la plus vive, le scooter moins, tous reconnus par les autres joueurs', () => { expect(GENRES[G_MOTO].v).toBeGreaterThan(GENRES[G_SCOOTER].v); expect(new Set(GENRES.map(g => g.fy)).size).toBe(GENRES.length); });
});
