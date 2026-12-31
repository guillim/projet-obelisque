import * as THREE from 'three';
import { garderZones, zonesGardees } from '../src/zones/zones';
import { decorGp, RUBAN } from '../src/decor/gp';
import { carteGp, cadre, CADENCE, CARTE_H, CARTE_L, MARGE, MOI } from '../src/jeu/gp-carte';
import { DEFAULT_CAM } from '../src/tuning';
import { describe, expect, it } from 'vitest';
import { collideCars, F1_CAR, makeCar, stepCar, type CarInput } from '@shared/car';
import { t } from '../src/jeu/langue';
import { BARRIERES, bordure, COULOIR, courbure, demi, distanceCouloir, ETROIT, LARGE, LIEUX, DECOMPTE, DEPART_S, DUREE_VERT, FEUX, feuxAllumes, feuxVerts, REACTION, grille, LONGUEUR, nouvelleCourse, PILOTES, PISTE, pose, projeter, stepCourse, ATTENTE_LIEUX, LIEUX_MIN, peutPartir, texteAttente } from '@shared/gp';
import { piloter, trajectoire } from '@shared/gp-pilote';
import { inWorld, laneDist, LANES, makeProps, staticGap, STATICS } from '@shared/world';
import { inscrire, desinscrire, horsAire, ZONES, nomPaquet } from '@shared/zones';
import { deBase64, decompresser, lirePaquet, POSE } from '../src/zones/paquet';
import { deblayer, DEMONTABLES } from '../src/zones/deblai';
import { courir, DT, largesT762 } from './gp-banc';
import { ARRET, COURSE, devantPorte, GIVREE, HOTE, presPorte, SECRETE, TOUTES_CABINES } from '@shared/passage';

const textes = import.meta.glob('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const sources = import.meta.glob('../src/jeu/passage.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const decor = () => [...STATICS.filter(s => s.tag !== 'gp' && s.tag !== 'cabine'), ...makeProps().map(p => ({ kind: 'circle' as const, x: p.x, y: p.y, r: p.r, tag: String(p.kind) }))];

const dansPoly = (p: readonly (readonly number[])[], x: number, y: number) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < p[i][0] + (y - p[i][1]) * (p[j][0] - p[i][0]) / (p[j][1] - p[i][1])) d = !d; return d; };
const tourne = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
describe('grand prix : le circuit', () => {
  it('une boucle de 3,5 à 4,1 km, des palais à l\'Étoile, un point par mètre, fermée', () => {
    expect(LONGUEUR).toBeGreaterThan(3500); expect(LONGUEUR).toBeLessThan(4100);
    PISTE.forEach((p, i) => { const q = PISTE[(i + 1) % LONGUEUR]; expect(Math.abs(Math.hypot(q.x - p.x, q.y - p.y) - 1)).toBeLessThan(0.2); });
    // elle fait le tour de l'Arc (x = -2125) ; au Rond-Point (x = -897), l'aller passe au nord du centre et le retour au sud
    const tour = (cx: number, cy: number) => { let a = 0; PISTE.forEach((p, i) => { const q = PISTE[(i + 1) % LONGUEUR]; a += tourne(Math.atan2(p.y - cy, p.x - cx), Math.atan2(q.y - cy, q.x - cx)); }); return a; };
    expect(tour(-2124.7, -3.5)).toBeCloseTo(2 * Math.PI, 5); expect(tour(-897, -2)).toBeCloseTo(2 * Math.PI, 5);
  });
  it('T737b : la piste alterne de larges endroits et des passages serrés, sans décrochement', () => {
    let etats = '', min = Infinity, max = 0, ouvre = 0, ferme = 0, place = 0;
    for (let s = 0; s < LONGUEUR; s++) { const w = demi(s), e = w > 7 ? 'L' : w < 6 ? 'S' : ''; min = Math.min(min, w); max = Math.max(max, w); ouvre = Math.max(ouvre, demi(s + 1) - w); ferme = Math.max(ferme, w - demi(s + 1)); if (w > 6.4) place++; if (e && !etats.endsWith(e)) etats += e; }
    // jamais moins de 11 m entre les bords (9 m partout avant), jusqu'à 26 ; au moins cinq fois large puis serré ; chaque bord s'écarte
    // d'un mètre en quatre au plus, et se referme plus doucement (T762)
    expect(min).toBeGreaterThanOrEqual(ETROIT); expect(max).toBeGreaterThan(LARGE - 0.1); expect(max).toBeLessThanOrEqual(LARGE);
    expect(etats.split('LS').length - 1).toBeGreaterThanOrEqual(5); expect(ouvre).toBeLessThan(0.26); expect(ferme).toBeLessThan(0.23); expect(place / LONGUEUR).toBeGreaterThan(0.4);
    console.log('largeur', (2 * min).toFixed(1), 'à', (2 * max).toFixed(1), 'm', etats, 'au-dessus de 12,8 m', (place / LONGUEUR).toFixed(2), 's\'ouvre de', ouvre.toFixed(3), 'se ferme de', ferme.toFixed(3));
  });
  it('T762 : trois endroits deux fois plus larges, assez longs pour doubler, répartis sur le tour, chacun avant un virage', () => {
    const l = largesT762(); expect(l.length).toBe(3);
    // le reste du tour, sans leurs entrées et leurs sorties : ce qu'était la piste
    const ailleurs = Array.from({ length: LONGUEUR }, (_, s) => s).filter(s => l.every(([a, b]) => s < a - 45 || s > b + 45)), moyenne = ailleurs.reduce((t, s) => t + demi(s), 0) / ailleurs.length;
    l.forEach(([a, b], i) => {
      expect(b - a, `${a}`).toBeGreaterThanOrEqual(115);
      for (let s = a; s <= b; s++) { expect(demi(s) / moyenne, `${s}`).toBeGreaterThan(1.9); expect(Math.abs(courbure(s)), `${s}`).toBeLessThan(1 / 80); }
      // de la place serrée avant le suivant, au moins le cinquième du tour entre les deux ; et un vrai virage dans les 90 m
      const [c] = l[(i + 1) % 3], ecart = (c - b + LONGUEUR) % LONGUEUR; expect(ecart).toBeGreaterThan(LONGUEUR / 5);
      expect(Math.min(...Array.from({ length: ecart }, (_, k) => demi(b + k)))).toBeLessThan(5.6);
      expect(Math.max(...Array.from({ length: 90 }, (_, k) => Math.abs(courbure(b + k))))).toBeGreaterThan(1 / 60);
    });
    console.log('larges', l.map(([a, b]) => `${a}-${b} (${b - a} m)`).join(' '), 'ailleurs', (moyenne * 2).toFixed(1), 'm en moyenne');
  });
  it('T735 : de vrais virages, dans les deux sens, et des lignes droites courtes', () => {
    // un virage : une suite de courbures de même signe, à moins de 200 m de rayon, qui tourne d'au moins 12°
    const vire: { t: number; r: number }[] = []; let droite = 0, large = 0, courbe = 0;
    for (let s = Math.round(DEPART_S), n = 0, t = 0, r = Infinity, signe = 0; n <= LONGUEUR; n++, s++) {
      const c = courbure(s), q = Math.abs(c) < 1 / 200 ? 0 : Math.sign(c);
      if (q !== signe || n === LONGUEUR) { if (signe && Math.abs(t) > 12 * Math.PI / 180) vire.push({ t, r }); signe = q; t = 0; r = Infinity; }
      t += c; if (q) { r = Math.min(r, 1 / Math.abs(c)); courbe++; droite = 0; } else large = Math.max(large, ++droite);
    }
    expect(vire.filter(v => v.t > 0).length).toBeGreaterThanOrEqual(12); expect(vire.filter(v => v.t < 0).length).toBeGreaterThanOrEqual(12);
    expect(large).toBeLessThan(200); expect(courbe / LONGUEUR).toBeGreaterThan(0.4);
    // l'épingle devant le pont (à moins de 20 m), et jamais plus serré que ce qu'une monoplace braque
    const epingle = vire.filter(v => Math.abs(v.t) > 2.5 && v.r < 20); expect(epingle.length).toBeGreaterThanOrEqual(1);
    expect(Math.min(...vire.map(v => v.r))).toBeGreaterThan(13);
    console.log('virages', vire.map(v => `${Math.round(v.t * 180 / Math.PI)}°/${Math.round(v.r)} m`).join(' '), 'droite', large, 'en courbe', (courbe / LONGUEUR).toFixed(2));
  });
  it('l\'aller et le retour ne se touchent pas : leurs murets restent dos à dos', () => {
    let pire = Infinity;
    for (let i = 0; i < LONGUEUR; i += 2) for (let k = i + 60; k < LONGUEUR - 60 + i && k < LONGUEUR; k += 2) pire = Math.min(pire, Math.hypot(PISTE[i].x - PISTE[k].x, PISTE[i].y - PISTE[k].y) - bordure(i) - bordure(k));
    expect(pire).toBeGreaterThan(0);
  });
  it('les lieux traversés sont dégagés de ce qui se démonte, et de rien d\'autre ; ce qui reste est à plus de 20 cm des murets', async () => {
    let otes = 0, arbres = 0, vus = 0, ajoure = 0, pire = Infinity, avant = Infinity;
    for (const n of LIEUX) {
      const cat = ZONES.find(z => z.nom === n)!, lire = async () => lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(cat)}`])), cat), p = await lire(), q = await lire();
      deblayer(q, distanceCouloir, 0, 1);
      const gap = (o: (typeof p.sim.solides)[number]) => { let d = Infinity; for (let i = 0; i < LONGUEUR; i += 1) if (Math.abs(PISTE[i].x - o.x) < 40 && Math.abs(PISTE[i].y - o.y) < 40) d = Math.min(d, staticGap(o, PISTE[i].x, PISTE[i].y) - bordure(i)); return d; };
      for (const o of p.sim.solides) if (DEMONTABLES.has(o.tag)) avant = Math.min(avant, gap(o)); for (const o of q.sim.solides) pire = Math.min(pire, gap(o));
      const reste = (l: typeof p.sim.solides) => l.filter(o => !DEMONTABLES.has(o.tag)).length; expect(reste(q.sim.solides), n).toBe(reste(p.sim.solides));
      // les troncs dessinés et les troncs solides partent ensemble
      const nb = (x: typeof p) => [x.inst.filter(i => ['platanes', 'i-tronc', 'arbres-pres'].includes(i.nom)).reduce((t, i) => t + i.poses.length / POSE, 0), x.sim.solides.filter(o => o.tag === 'zone-arbre').length], [ia, sa] = nb(p), [ib, sb] = nb(q);
      expect(ia - ib, n).toBe(sa - sb); arbres += ia - ib; otes += p.sim.solides.length - q.sim.solides.length;
      // le feuillage taillé en rideau : plus une feuille au-dessus d'un arbre retiré, aucune de moins sur un arbre gardé
      const feuilles = (x: typeof p, o: { x: number; y: number }) => { let c = 0; for (const m of x.mailles) if (m.mat === 'z-feuilles' && !m.modele) { const a = m.att.position.a; for (let k = 0; k < m.idx.length; k += 3) { const [i, j, l] = [m.idx[k] * 3, m.idx[k + 1] * 3, m.idx[k + 2] * 3]; if (a[i + 1] + a[j + 1] + a[l + 1] > 9 && Math.hypot((a[i] + a[j] + a[l]) / 3 - o.x, (a[i + 2] + a[j + 2] + a[l + 2]) / 3 + o.y) < 3.4) c++; } } return c; };
      const garde = new Set(q.sim.solides.map(o => `${o.x} ${o.y}`)); let sur = 0, retires = 0;
      for (const o of p.sim.solides) if (o.tag === 'zone-arbre' && distanceCouloir(o.x, o.y) < 3) { const f = feuilles(p, o); if (garde.has(`${o.x} ${o.y}`)) expect(feuilles(q, o), `${n} ${o.x} ${o.y}`).toBe(f); else { sur += f; retires++; expect(feuilles(q, o), `${n} ${o.x} ${o.y}`).toBe(0); } }
      if (retires > 10 && n !== 'champs') expect(sur / retires, n).toBeGreaterThan(5);
      vus += retires;
      // un rang coupé se referme : des faces retirées sont tournées en travers des bouts, chacune contre un arbre gardé
      let bouts = 0;
      q.mailles.forEach((m, k) => { const a = m.att.position.a, b = p.mailles[k].att.position.a; for (let i = 0; i < a.length; i += 3) if (a[i] !== b[i]) { bouts++; expect(Math.min(...q.sim.solides.filter(o => o.tag === 'zone-arbre').map(o => Math.hypot(o.x - a[i], o.y + a[i + 2])))).toBeLessThan(8); } });
      if (n === 'elysees') expect(bouts).toBeGreaterThan(8);
      q.mailles.forEach((m, k) => {
        const o = p.mailles[k]; expect(m.idx.length).toBe(m.tri * 3); expect(m.idx.length).toBeLessThanOrEqual(o.idx.length);
        if (m.coupes) expect(m.coupes.map(c => c[0])).toEqual(o.coupes!.map(c => c[0]));
        if (/-(sol|bordures|peinture)/.test(m.nom)) expect(m.idx.length, m.nom).toBe(o.idx.length);
        if (m.modele || !m.nom.startsWith(`${n}-mobilier`)) return;
        // rien des meubles fondus ne reste au-dessus de la piste (témoin : le paquet entier y en a)
        const pos = m.att.position.a; for (const i of m.idx) expect(distanceCouloir(pos[i * 3], -pos[i * 3 + 2]), `${m.nom}`).toBeGreaterThan(-0.75);
      });
      // T737b : ni le dessous des houppiers dont le tronc est parti (matériau « z-ajoure »)
      const basses = (x: typeof p) => { let c = 0; for (const m of x.mailles) if (m.mat === 'z-ajoure' && !m.modele) { const a = m.att.position.a; for (let k = 0; k < m.idx.length; k += 3) if (distanceCouloir((a[m.idx[k] * 3] + a[m.idx[k + 1] * 3] + a[m.idx[k + 2] * 3]) / 3, -(a[m.idx[k] * 3 + 2] + a[m.idx[k + 1] * 3 + 2] + a[m.idx[k + 2] * 3 + 2]) / 3) < -0.75) c++; } return c; };
      ajoure += basses(p); expect(basses(q), n).toBe(0);
    }
    console.log('retirés', otes, 'dont arbres', arbres, 'plus proche avant', avant.toFixed(2), 'après', pire.toFixed(2));
    expect(ajoure).toBeGreaterThan(20); expect(avant).toBeLessThan(-5); expect(arbres).toBeGreaterThan(50); expect(vus).toBeGreaterThan(50); expect(pire).toBeGreaterThan(0.2);
  });
  it('l\'aire de course contient toute la piste, que les lieux soient ouverts ou non', () => {
    inscrire(COULOIR);
    try { for (let s = 0; s < LONGUEUR; s += 2) for (const e of [-demi(s), demi(s)]) { const p = pose(s, e); expect(horsAire(p.x, p.y, 1), `s=${s}`).toBeLessThanOrEqual(0); } }
    finally { desinscrire(COULOIR.nom); }
  });
  it('rien du décor de la place sur la piste ni dans les barrières', () => {
    const d = decor(); let pire = Infinity;
    for (let s = 0; s < LONGUEUR; s++) for (let e = -demi(s); e <= demi(s); e += 0.5) { const p = pose(s, e); for (const o of d) pire = Math.min(pire, staticGap(o, p.x, p.y)); }
    expect(pire).toBeGreaterThan(0);
  });
  it('les barrières sont jointives : on ne sort pas de la piste, même lancé droit dessus', () => {
    STATICS.push(...BARRIERES); inscrire(COULOIR); let lances = 0, contre = 0;
    try {
      for (let s = 0; s < LONGUEUR; s += 23) for (const cote of [1, -1]) {
        const p = pose(s), a = makeCar(p.x, p.y, p.h + cote * 1.2);
        for (let i = 0; i < 150; i++) stepCar(a, { steer: 0, throttle: 1, brake: 0, handbrake: false }, F1_CAR, DT);
        // autour de s : à côté d'un endroit large, l'axe le plus proche peut être celui de l'autre sens
        const q = projeter(a.x, a.y, s); expect(Math.abs(q.ecart), `s=${s} cote=${cote}`).toBeLessThan(demi(q.s));
        // le témoin : presque toutes finissent contre le mur, pas en route vers lui
        lances++; if (demi(q.s) - Math.abs(q.ecart) < 3) contre++;
      }
      console.log('lancées contre le mur', lances, 'arrivées', contre); expect(contre / lances).toBeGreaterThan(0.8);
    } finally { desinscrire(COULOIR.nom); for (const b of BARRIERES) STATICS.splice(STATICS.indexOf(b), 1); }
  });
  it('la grille est devant le Petit Palais, le pont dans le dos, en quinconce derrière la ligne', () => {
    const g = Array.from({ length: PILOTES }, (_, k) => grille(k));
    g.forEach((a, i) => {
      expect(a.x).toBeLessThan(-500); expect(a.x).toBeGreaterThan(-516); expect(a.y).toBeLessThan(-100); expect(a.y).toBeGreaterThan(-126); expect(Math.abs(a.h - Math.PI / 2)).toBeLessThan(0.25);
      expect(DEPART_S - projeter(a.x, a.y).s).toBeCloseTo(4 + i * 3, 0);
      expect(Math.sign(projeter(a.x, a.y).ecart)).toBe(i % 2 ? -1 : 1);
      for (const b of g.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(5.5);
    });
  });
  it('les barrières laissent la cabine dehors', () => {
    for (const b of BARRIERES) expect(staticGap(b, cab.x, cab.y)).toBeGreaterThan(0.6);
    expect(distanceCouloir(devantPorte(cab, ARRET).x, devantPorte(cab, ARRET).y)).toBeGreaterThan(0.6);
  });
});
const cab = TOUTES_CABINES[COURSE];

describe('grand prix : la course', () => {
  it('les cinq feux s\'allument un à un puis s\'éteignent au vert', () => {
    const c = nouvelleCourse(), g = c.grille.map(r => grille(r)), autos = g.map(p => makeCar(p.x, p.y, p.h)), vus = [feuxAllumes(c)];
    for (let i = 0; i < (DECOMPTE + 1) / DT; i++) { stepCourse(c, autos, DT); const n = feuxAllumes(c); if (n !== vus[vus.length - 1]) vus.push(n); }
    expect(vus).toEqual([0, 1, 2, 3, 4, 5, 0]); expect(c.ph).toBe('course');
  });
  it('T756 : au vert, les cinq feux verts, un temps borné, puis plus rien, même aux tours suivants', () => {
    const c = nouvelleCourse(), autos = c.grille.map(r => { const p = grille(r); return makeCar(p.x, p.y, p.h); }), vus: string[] = [];
    for (let i = 0; i < 200 / DT; i++) {
      stepCourse(c, autos, DT); const e = feuxVerts(c) ? 'vert' : `${feuxAllumes(c)}`;
      if (e !== vus[vus.length - 1]) { vus.push(e); if (e === 'vert') { expect(c.t).toBeGreaterThanOrEqual(0); expect(c.t).toBeLessThan(DT); } else if (vus.length > 7) expect(c.t).toBeCloseTo(DUREE_VERT, 1); }
    }
    expect(vus).toEqual(['0', '1', '2', '3', '4', '5', 'vert', '0']);
  });
  it('T756 : les concurrents réagissent après le vert, chacun à son temps ; qui part au signal est devant eux à l’accélération', () => {
    const c = nouvelleCourse(), autos = c.grille.map(r => { const g = grille(r); return makeCar(g.x, g.y, g.h); }), depart = autos.map(a => ({ x: a.x, y: a.y })), bouge = autos.map(() => Infinity);
    const inp: CarInput[] = autos.map(() => ({ steer: 0, throttle: 0, brake: 0, handbrake: false }));
    inscrire(COULOIR);
    try {
      while (c.t < 1) {
        // le joueur garde les gaz depuis les feux : le jeu le repose sur sa case jusqu'au vert
        autos.forEach((a, k) => { if (c.ph !== 'feux') stepCar(a, k ? piloter(c, autos, k, F1_CAR, DT, inp[k]) : { ...inp[0], throttle: 1 }, F1_CAR, DT); });
        stepCourse(c, autos, DT);
        autos.forEach((a, k) => { if (bouge[k] === Infinity && Math.hypot(a.x - depart[k].x, a.y - depart[k].y) > 1e-6) bouge[k] = c.t; });
      }
    } finally { desinscrire(COULOIR.nom); }
    expect(bouge[0]).toBeLessThan(2.5 * DT);
    for (let k = 1; k < PILOTES; k++) { expect(bouge[k], `pilote ${k}`).toBeGreaterThan(0.19); expect(Math.abs(bouge[k] - REACTION[k]), `pilote ${k}`).toBeLessThan(3 * DT); }
    const fait = autos.map((a, k) => Math.hypot(a.x - depart[k].x, a.y - depart[k].y));
    for (let k = 1; k < PILOTES; k++) expect(fait[0] - fait[k], `pilote ${k}`).toBeGreaterThan(1.5);
  });
  it('T735 : sans les lieux du circuit, le décompte ne commence jamais, et repart de zéro quand ils sont là', () => {
    const c = nouvelleCourse(), autos = c.grille.map(r => { const p = grille(r); return makeCar(p.x, p.y, p.h); });
    for (let i = 0; i < 300 / DT; i++) stepCourse(c, autos, DT, false);
    expect([c.ph, c.t, feuxAllumes(c)]).toEqual(['feux', -DECOMPTE, 0]);
    for (let i = 0; i < (DECOMPTE - 0.1) / DT; i++) stepCourse(c, autos, DT, true); expect(c.ph).toBe('feux');
    for (let i = 0; i < 0.2 / DT; i++) stepCourse(c, autos, DT, true); expect(c.ph).toBe('course');
  });
  it('T736b : l’attente des lieux est bornée : départ avec tous, sinon au bout du délai avec plus de la moitié, sinon un message', () => {
    const n = LIEUX.length;
    expect(peutPartir(n, 0)).toBe(true); expect(peutPartir(n - 1, ATTENTE_LIEUX - DT)).toBe(false);
    expect(peutPartir(n - 1, ATTENTE_LIEUX)).toBe(true); expect(peutPartir(LIEUX_MIN, ATTENTE_LIEUX)).toBe(true); expect(peutPartir(LIEUX_MIN - 1, 1e6)).toBe(false);
    expect(texteAttente(3, 10, 'etoile : x', t)).toEqual([`CIRCUIT 3/${n}`, `Chargement du décor, encore ${ATTENTE_LIEUX - 10} s au plus (etoile : x)`]);
    const [titre, sous] = texteAttente(0, ATTENTE_LIEUX, '', t); expect(titre).toBe('CIRCUIT INDISPONIBLE'); expect(sous).toContain('touchez QUITTER'); expect(sous).not.toContain('(');
  });
  it('rien ne bouge avant le vert', () => {
    const { autos } = courir(DECOMPTE - 0.1);
    autos.forEach((a, k) => { const g = grille(nouvelleCourse().grille[k]); expect(Math.hypot(a.x - g.x, a.y - g.y)).toBeLessThan(0.01); });
  });
  it('T763 : la trajectoire use de la largeur, bien moins courbée que le milieu de la piste, sans en sortir', () => {
    const somme = (f: (s: number) => number) => { let t = 0; for (let s = 0; s < LONGUEUR; s += 6) { const p = (u: number) => pose(u, f(u)), a = p(s), b = p(s + 6), c = p(s + 12); t += Math.abs(tourne(Math.atan2(b.y - a.y, b.x - a.x), Math.atan2(c.y - b.y, c.x - b.x))); } return t; };
    for (let s = 0; s < LONGUEUR; s++) expect(Math.abs(trajectoire(s)), `${s}`).toBeLessThan(demi(s) - 1);
    let bords = 0; for (let s = 0; s < LONGUEUR; s++) if (Math.abs(trajectoire(s)) > demi(s) - 2.5) bords++;
    const ligne = somme(trajectoire), axe = somme(() => 0);
    expect(ligne / axe).toBeLessThan(0.75); expect(bords / LONGUEUR).toBeGreaterThan(0.2);
    console.log('trajectoire : virage cumulé', (ligne / axe).toFixed(2), 'de celui de l\'axe, au bord sur', (bords / LONGUEUR).toFixed(2), 'du tour');
  });
  /** Une course lancée où seuls comptent les pilotes nommés, posés sur la piste à leur vitesse ; les autres sont hors jeu, loin. */
  const scene = (places: Record<number, { s: number; e?: number; v: number }>) => {
    const c = nouvelleCourse(); c.ph = 'course'; c.t = 30;
    const autos = c.pilotes.map((p, k) => {
      const d = places[k], q = d ? pose(d.s, d.e ?? trajectoire(d.s)) : pose(2900 + k * 40), a = makeCar(q.x, q.y, q.h);
      p.s = projeter(q.x, q.y).s; p.couru = p.s; if (d) { a.vx = Math.cos(q.h) * d.v; a.vy = Math.sin(q.h) * d.v; }
      return a;
    });
    return { c, autos };
  };
  const libre = (): CarInput => ({ steer: 0, throttle: 0, brake: 0, handbrake: false });
  it('T763 : une voiture arrêtée sur la piste est contournée sans la toucher, et de loin', () => {
    // au milieu d'une ligne droite, sur la trajectoire ; témoin sans elle
    for (const s0 of [640, 1650, 2360]) {
      const { c, autos } = scene({ 0: { s: s0, v: 0 }, 1: { s: s0 - 140, v: 45 } }), inp = libre(), arret = { x: autos[0].x, y: autos[0].y };
      STATICS.push(...BARRIERES); inscrire(COULOIR);
      try {
        let pres = Infinity;
        for (let i = 0; i < 8 / DT; i++) { stepCar(autos[1], piloter(c, autos, 1, F1_CAR, DT, inp), F1_CAR, DT); collideCars(autos[0], autos[1], F1_CAR); stepCourse(c, autos, DT); pres = Math.min(pres, Math.hypot(autos[1].x - arret.x, autos[1].y - arret.y)); }
        expect(Math.hypot(autos[0].x - arret.x, autos[0].y - arret.y), `${s0}`).toBeLessThan(0.01);
        expect(pres, `${s0}`).toBeGreaterThan(2.2);
        expect(projeter(autos[1].x, autos[1].y, c.pilotes[1].s).s, `${s0}`).toBeGreaterThan(s0 + 100);
      } finally { desinscrire(COULOIR.nom); for (const b of BARRIERES) STATICS.splice(STATICS.indexOf(b), 1); }
    }
  });
  it('T763 : suivi de près avant un virage, on prend l\'intérieur, sans zigzag', () => {
    let gardes = 0;
    for (let s0 = 100; s0 < LONGUEUR && gardes < 4; s0 += 10) {
      // en ligne droite, avant un virage net, là où l'on se tient d'ordinaire à l'extérieur
      let cote = 0; for (let d = 15; d < 80 && !cote; d += 5) { const k = courbure(s0 + d); if (Math.abs(k) > 1 / 60) cote = Math.sign(k); }
      if (!cote || Math.abs(courbure(s0 + 6)) > 1 / 200 || trajectoire(s0 + 17) * cote > -2) continue;
      gardes++;
      const vise = (suivi: boolean) => { const { c, autos } = scene(suivi ? { 1: { s: s0, v: 45 }, 0: { s: s0 - 8, v: 45 } } : { 1: { s: s0, v: 45 } }); return piloter(c, autos, 1, F1_CAR, DT, libre()).steer * cote; };
      expect(vise(true), `${s0}`).toBeGreaterThan(vise(false) + 0.05);
    }
    expect(gardes).toBeGreaterThan(1);
  });
  it('rouler à l\'envers ne compte pas de tour', () => {
    const c = nouvelleCourse(), g = c.grille.map(r => grille(r)), autos = g.map(p => makeCar(p.x, p.y, p.h));
    // passés les feux : avant le vert, la course ne suit personne
    stepCourse(c, autos, DECOMPTE);
    let s = c.pilotes[0].s;
    for (let i = 0; i < 2000; i++) { s -= 0.5; const p = pose(s); autos[0].x = p.x; autos[0].y = p.y; stepCourse(c, autos, DT); }
    expect(c.pilotes[0].tour).toBe(0); expect(c.pilotes[0].couru).toBeLessThan(0);
  });
});

describe('grand prix : la cabine', () => {
  it('T737b : on y entre hors de la place : aucune condition d\'être sur la place', () => {
    expect(inWorld(TOUTES_CABINES[COURSE].x, TOUTES_CABINES[COURSE].y)).toBe(false); expect(sources['../src/jeu/passage.ts']).not.toContain('inWorld');
  });
  const c = TOUTES_CABINES[COURSE];
  it('T737b : sur le trottoir de l\'avenue, à hauteur de la ligne de départ, porte vers elle, abord dégagé, barrières et arbres compris', async () => {
    const cat = ZONES.find(z => z.nom === HOTE)!, champs = lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(cat)}`])), cat), l = pose(DEPART_S);
    expect(Math.hypot(c.x - l.x, c.y - l.y)).toBeLessThan(21); expect(distanceCouloir(c.x, c.y)).toBeGreaterThan(1.5);
    // le trottoir pavé borde la chaussée sur 13 m ; au-delà, ce sont les pelouses et les allées du palais, que le lieu compte aussi comme trottoir
    const trottoir = (d: number) => champs.sim.trottoirs.some(t => dansPoly(t, c.x - Math.cos(c.h) * d, c.y - Math.sin(c.h) * d));
    expect(trottoir(0) && trottoir(3) && !trottoir(12.5), 'sur le trottoir pavé').toBe(true);
    // la porte regarde la ligne, à trente degrés près
    expect(Math.cos(c.h - Math.atan2(l.y - c.y, l.x - c.x))).toBeGreaterThan(0.866);
    expect(Math.min(...LANES.map(l => laneDist(l, c.x, c.y)))).toBeGreaterThan(3);
    const autres = [...STATICS.filter(s => !(s.kind === 'circle' && s.x === c.x && s.y === c.y)), ...decor(), ...champs.sim.solides.filter(q => q.tag !== 'cabine'), ...BARRIERES];
    for (const o of champs.sim.solides.filter(q => q.tag !== 'cabine')) expect(staticGap(o, c.x, c.y), o.tag).toBeGreaterThan(1.2);
    for (const d of [0.1, ARRET, 1.6]) { const p = devantPorte(c, d); for (const o of autres) expect(staticGap(o, p.x, p.y), o.tag).toBeGreaterThan(0.4); }
    expect(presPorte(devantPorte(c, ARRET).x, devantPorte(c, ARRET).y, COURSE)).toBe(true);
    for (const i of [SECRETE, GIVREE]) expect(presPorte(devantPorte(c, ARRET).x, devantPorte(c, ARRET).y, i)).toBe(false);
  });
  it('elle est un solide de son lieu, et de lui seul : ni de la place, hors de laquelle elle est, ni des quatre autres lieux de la course', async () => {
    const sur = (l: readonly { tag: string; x: number; y: number }[]) => l.filter(s => s.tag === 'cabine').map(s => [s.x, s.y]);
    for (const nom of LIEUX) { const cat = ZONES.find(z => z.nom === nom)!; expect(sur(lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(cat)}`])), cat).sim.solides), nom).toEqual(nom === HOTE ? [[c.x, c.y]] : []); }
    expect(sur(STATICS)).not.toContainEqual([c.x, c.y]);
  });
});

describe('grand prix : les lieux', () => {
  it('garde les cinq lieux de la course tant qu\'elle dure, et les rend ensuite', () => {
    expect(zonesGardees()).toBe(false);
    garderZones(LIEUX); expect(zonesGardees()).toBe(true);
    garderZones([]); expect(zonesGardees()).toBe(false);
  });
  it('le décor de la course n\'est pas pris pour une pièce de la place (que les lieux cessent de dessiner)', () => {
    const scene = new THREE.Scene(), sol = new THREE.MeshStandardMaterial(); sol.name = 'sol'; scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sol)); decorGp(scene);
    for (const nom of ['gp-circuit', 'gp-feux', 'gp-ruban', 'gp-public', 'gp-drapeaux']) expect(scene.getObjectByName(nom)!.userData.mobile, nom).toBe(true);
  });
});

describe('T756 : les feux du portique', () => {
  const scene = new THREE.Scene(), sol = new THREE.MeshStandardMaterial(); sol.name = 'sol'; scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sol));
  const d = decorGp(scene), feux = scene.getObjectByName('gp-feux') as THREE.Mesh, col = feux.geometry.attributes.color as THREE.BufferAttribute, n = col.count / FEUX;
  /** La teinte de chaque lampe ; tous ses sommets ont la même. */
  const lampes = () => Array.from({ length: FEUX }, (_, k) => {
    const t = new Set<string>(); for (let i = k * n; i < (k + 1) * n; i++) t.add(col.getX(i) > 0.9 && col.getY(i) < 0.1 ? 'rouge' : col.getY(i) > 0.9 && col.getX(i) < 0.1 ? 'vert' : Math.max(col.getX(i), col.getY(i), col.getZ(i)) < 0.05 ? 'éteint' : 'autre');
    return [...t].join('+');
  });
  it('s’allument en rouge un à un, passent tous au vert, s’éteignent', () => {
    for (let k = 0; k <= FEUX; k++) { d.allumer(k); expect(lampes()).toEqual(Array.from({ length: FEUX }, (_, i) => i < k ? 'rouge' : 'éteint')); }
    d.allumer(FEUX, true); expect(lampes()).toEqual(Array(FEUX).fill('vert'));
    d.allumer(0); expect(lampes()).toEqual(Array(FEUX).fill('éteint'));
  });
  it('les couleurs ne sont renvoyées à la carte graphique qu’au changement', () => {
    d.allumer(2); const v = col.version; for (let i = 0; i < 100; i++) d.allumer(2); expect(col.version).toBe(v); d.allumer(3); expect(col.version).toBe(v + 1);
  });
  it('larges d’un mètre, au-dessus de la caméra de la voiture qui passe dessous', () => {
    feux.geometry.computeBoundingBox(); const b = feux.geometry.boundingBox!;
    expect(b.max.y - b.min.y).toBeGreaterThan(1); expect(b.min.y).toBeGreaterThan(RUBAN + DEFAULT_CAM.height + 0.3);
  });
});

describe('T756 : la petite carte', () => {
  /** Une toile qui note ce qu’on y dessine. */
  const toile = () => {
    const lignes: number[][] = [], ronds: { x: number; y: number; r: number; teinte: string }[] = [], n = { images: 0, traits: 0 };
    const ctx = { fillStyle: '', strokeStyle: '', lineWidth: 0, lineJoin: '', beginPath() {}, moveTo() {}, closePath() {}, fill() {}, fillRect() {}, clearRect() { ronds.length = 0; }, stroke() { n.traits++; }, drawImage() { n.images++; },
      lineTo(x: number, y: number) { lignes.push([x, y]); }, arc(x: number, y: number, r: number) { ronds.push({ x, y, r, teinte: ctx.fillStyle }); } };
    return { lignes, ronds, n, t: { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement };
  };
  const TEINTES = [1, 2, 3, 4, 5, 6, 7], monter = () => { const e = toile(), f = toile(); return { e, f, c: carteGp(e.t, TEINTES, () => f.t) }; };
  const voitures = () => nouvelleCourse().grille.map(r => ({ ...grille(r) }));
  it('le circuit entier tient dans l’image, dessiné une seule fois, au chargement', () => {
    const { e, f, c } = monter(), xs = f.lignes.map(l => l[0]), ys = f.lignes.map(l => l[1]), traits = f.n.traits;
    expect(f.lignes.length).toBeGreaterThan(900);
    for (const [v, max] of [[xs, CARTE_L], [ys, CARTE_H]] as const) { expect(Math.min(...v)).toBeGreaterThan(MARGE - 1); expect(Math.min(...v)).toBeLessThan(MARGE + 2); expect(Math.max(...v)).toBeLessThan(max - MARGE + 1); expect(Math.max(...v)).toBeGreaterThan(max - MARGE - 2); }
    const a = voitures(); for (let i = 0; i < 600; i++) { a[0].x += 0.5; c.suivre(a); }
    expect(f.n.traits).toBe(traits); expect(e.n.traits).toBe(0); expect(e.n.images).toBeGreaterThan(20);
  });
  it('huit voitures à leur place, la mienne plus grosse, d’une teinte à elle, dessinée par-dessus', () => {
    const { e, c } = monter(), a = voitures(), k = cadre(); a.forEach((v, i) => Object.assign(v, pose(i * 400))); c.suivre(a);
    const pleins = e.ronds.filter((_, i) => i % 2 === 1); expect(pleins.length).toBe(PILOTES);
    const moi = pleins[pleins.length - 1]; expect(moi.teinte).toBe(MOI); expect(pleins.filter(p => p.teinte === MOI).length).toBe(1);
    expect(Math.abs(moi.x - k.x(a[0].x))).toBeLessThanOrEqual(0.5); expect(Math.abs(moi.y - k.y(a[0].y))).toBeLessThanOrEqual(0.5);
    for (const p of pleins.slice(0, -1)) expect(moi.r).toBeGreaterThan(p.r * 1.3);
    for (let i = 1; i < PILOTES; i++) { const p = pleins.find(q => q.teinte === `#00000${i}`)!; expect(Math.hypot(p.x - k.x(a[i].x), p.y - k.y(a[i].y))).toBeLessThan(1); }
  });
  it('dix dessins par seconde au plus, aucun quand rien ne bouge', () => {
    const { e, c } = monter(), a = voitures();
    for (let i = 0; i < 300; i++) c.suivre(a); expect(e.n.images).toBe(1);
    for (let i = 0; i < 300; i++) { a[0].x -= 1; c.suivre(a); } expect(e.n.images).toBeGreaterThan(40); expect(e.n.images).toBeLessThanOrEqual(1 + 300 / CADENCE);
    expect(60 / CADENCE).toBeLessThanOrEqual(10);
  });
  it('l’aller et le retour de l’avenue ne se confondent pas', () => {
    // au trait de 4,5 px bordé (8,5), il faut plus que l'épaisseur du trait entre les deux sens, en travers de l'avenue
    const k = cadre(), loin: number[] = [];
    for (let s = 700; s < 1500; s += 50) { const p = pose(s), q = PISTE.filter((o, i) => Math.abs(o.x - p.x) < 1 && Math.min(Math.abs(i - s), LONGUEUR - Math.abs(i - s)) > 300); for (const o of q) loin.push(Math.abs(k.y(o.y) - k.y(p.y))); }
    expect(loin.length).toBeGreaterThan(10); expect(Math.min(...loin)).toBeGreaterThan(8.5);
  });
});
