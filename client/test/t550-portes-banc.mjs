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
import { boiteAire, CHARGES_MAX, dansZone, nomPaquet, PORTES, ZONES } from '@shared/zones';
import { approche, chemin, REGLES } from '../src/zones/cycle';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { brancher, DT, H, poser, rouler, zone } from './t550-conduite.mjs';
import { TRAJETS } from './t550-trajets.mjs';
beforeAll(() => brancher(vi)); afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Limite connue : la place est prise par un autre lieu jusqu'au virage (la rue qu'on quitte se voit encore, ou la porte ouest, dans l'axe du
 *  boulevard, s'est ouverte d'abord). La voiture y est retenue, sans choc. */
const VIRAGE = ['ouest, par Tronchet', 'Havre, par le boulevard'];
export const auxPortes = (...vitesses) => describe('aux portes ouest, Madeleine, Tronchet et Havre, dans les deux sens', () => {
  for (const v of vitesses) it(`à ${v} m/s : aucun choc${v === 8 ? ', porte toujours ouverte' : v === 14 ? ', porte ouverte sauf après deux virages' : ''}`, async () => {
    for (const T of TRAJETS) {
      const s = await poser(...T.depart, v, T.chaine), r = await rouler(s, T.points, v, { porte: T.porte });
      expect([T.nom, r.chocs, r.arrive]).toEqual([T.nom, [], true]); // T582, T608 : aux carrefours (Madeleine, Tronchet, Haussmann) les voisines chargent ensemble, ailleurs deux lieux
      expect(r.lieux).toBeLessThanOrEqual(CHARGES_MAX);
      if (v === 8 || (v === 14 && !VIRAGE.includes(T.nom))) { expect([T.nom, r.frein]).toEqual([T.nom, 1]); if (!T.coude) expect(r.vmin, T.nom).toBeGreaterThan(v * 0.9); }
      // un paquet n'est demandé qu'une fois ; T709 : la Madeleine a quatre voisines pour trois places (T608), un lieu qui a cédé la sienne est redemandé
      // s'il revient devant : jamais plus de deux fois, et deux lieux au plus dans un trajet (les annexes suivent leur lieu)
      const fois = new Map(); for (const d of H.demandes) fois.set(d, (fois.get(d) ?? 0) + 1);
      const lieux = ZONES.map(nomPaquet).filter(n => fois.get(n) > 1), carrefour = H.demandes.some(d => d.startsWith('madeleine-v')) && ZONES.some(z => z.nom === 'vignon');
      expect(Math.max(...fois.values(), 0), `${T.nom} : ${H.demandes}`).toBeLessThanOrEqual(2); expect(lieux.length, `${T.nom} : ${lieux}`).toBeLessThanOrEqual(carrefour ? 2 : 1);
    }
  }, 180000);
});

export const devantBarriere = () => describe('devant une barrière fermée', () => {
  beforeAll(() => poser(-60, -100, 0, 0, []));   // tout fermé
  const biais = new Map();
  const approcher = (k, cote, v, c, retenue) => {
    const p = COTES[k][cote], ici = cote ? PORTES[k].b : PORTES[k].a;
    if (ici >= 0) ouvrirZone({ nom: 'essai', aire: ZONES[ici].aire.map(boiteAire), solides: [], trottoirs: [] }, -2);
    // T608 : l'élan est pris dans l'aire du lieu : à la porte du boulevard Malesherbes, à 39 degrés de la rue, 36 m droit derrière elle tombent
    // hors de la chaussée, et la voiture y heurtait le bord avant la barrière
    // T709, T711 : aux deux portes de `vignon` sur la rue Tronchet, la rue arrive en biais et la façade est à 12 m droit derrière la porte : l'élan prend alors le plus petit angle qui donne 20 m
    // à une demi-largeur de voiture des murs, la voiture tournée vers la porte ; partout ailleurs, droit devant elle (`biais`, vérifié plus bas)
    const elanDe = (t, r) => { const c = Math.cos(t), z = Math.sin(t), nx = p.nx * c - p.ny * z, ny = p.nx * z + p.ny * c; let e = 0; while (e < 36 && (ici < 0 || dansZone(p.x - nx * (e + 1), p.y - ny * (e + 1), r, ZONES[ici].aire.map(boiteAire)))) e++; return { e, nx, ny, t }; };
    let dir = elanDe(0, 0); for (let t = 1; dir.e < 20 && t <= 50; t++) for (const g of [t, -t]) { const d = elanDe(g * Math.PI / 180, 1.3); if (d.e >= 20 && d.e > dir.e) dir = d; }
    if (dir.t) biais.set(`${ZONES[PORTES[k].b].nom} ${k} ${cote}`, Math.round(Math.abs(dir.t) * 180 / Math.PI));
    const elan = dir.e;
    expect(elan, `élan ${ZONES[PORTES[k].b].nom} ${cote}`).toBeGreaterThanOrEqual(20);
    const s = makeCar(p.x - dir.nx * elan, p.y - dir.ny * elan, Math.atan2(dir.ny, dir.nx), c === MOTO_CAR); s.vx = dir.nx * v; s.vy = dir.ny * v;
    let pire = 0;
    for (let i = 0; i < 480; i++) {
      if (retenue) { const f = partPermise(s.x, s.y, s.vx, s.vy, ecartV(s) + rayonV(s), [p], DT); s.vx *= f; s.vy *= f; }
      stepCar(s, { steer: 0, throttle: 1, brake: 0, handbrake: false }, c, DT); pire = Math.max(pire, s.hit);
    }
    let reste = p.s - ((s.x - p.x) * p.nx + (s.y - p.y) * p.ny) - ecartV(s) - rayonV(s);
    // T710 : à une porte en biais (`mathurins`, 20 degrés de la rue Tronchet), `s` est pris au bord le plus proche et la voiture touche plus loin : on
    // mesure le jeu entre son cercle avant et le bord de l'aire, dans les 40 degrés autour de la porte
    if (ici >= 0) { const B = ZONES[ici].aire.map(boiteAire), fx = s.x + Math.cos(s.h) * ecartV(s), fy = s.y + Math.sin(s.h) * ecartV(s), a0 = Math.atan2(p.ny, p.nx); reste = Infinity;
      for (let a = -0.7; a <= 0.7; a += 0.05) { let d = 0; while (d < 8 && dansZone(fx + Math.cos(a0 + a) * d, fy + Math.sin(a0 + a) * d, 0, B)) d += 0.02; reste = Math.min(reste, d - rayonV(s)); } }
    if (ici >= 0) fermerZone('essai', -2);
    return { pire, reste };
  };
  it('à chaque porte du catalogue, des deux côtés, accélérateur à fond : elle la touche au pas, sans choc compté', () => {
    let n = 0;
    COTES.forEach((c, k) => { if (!ZONES[PORTES[k].b].pietons) c.forEach((p, cote) => { if (!p) return;
      for (const [v, conf] of [[8, DEFAULT_CAR], [14, DEFAULT_CAR], [28, DEFAULT_CAR]]) {
        const r = approcher(k, cote, v, conf, true); n++; expect(r.pire, `${ZONES[PORTES[k].b].nom} ${cote} à ${v}`).toBeLessThan(CHOC_V); expect(Math.abs(r.reste), `${ZONES[PORTES[k].b].nom} ${cote}`).toBeLessThan(0.6);
      }
      // sans le frein ; devant la porte en biais d'`amsterdam`, côté `havre`, seul le coin tape, en biais : un choc compté, pas un plein fouet
      // T711 : lancée en biais, elle ne heurte le bord que de sa vitesse le long de la normale (50 degrés à la bouche de la rue Vignon : 18 m/s)
      const cle = `${ZONES[PORTES[k].b].nom} ${k} ${cote}`, mini = ZONES[PORTES[k].b].nom === 'amsterdam' && !cote ? 2 * CHOC_V : Math.min(20, 28 * Math.cos((biais.get(cle) ?? 0) * Math.PI / 180));
      expect(approcher(k, cote, 28, DEFAULT_CAR, false).pire, `témoin ${ZONES[PORTES[k].b].nom} ${cote}`).toBeGreaterThan(mini);
    }); });
    expect(n).toBeGreaterThanOrEqual(27);
    // mesuré le 28 déc. : `vignon`, 12 degrés rue des Mathurins et 50 rue Vignon ; toutes les autres portes, droit devant
    for (const [porte, a] of biais) expect([porte, a <= ({ vignon: 50 }[porte.split(' ')[0]] ?? 0)]).toEqual([porte, true]);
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

/** Une case est-elle libre, calculé à la main, tout relu ; null là où d'autres règles jouent (files, gens des vitrines, bord d'une boîte). */
function aLaMain(sim, vie, cat, x, y) {
  const dans = p => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [d, e] = p[j]; if ((b > y) !== (e > y) && x < a + (y - b) * (d - a) / (e - b)) c = !c; } return c; };
  if (GENS.some(g => Math.hypot(g.x - x, g.y - y) < 1.5) || LANES.some(l => { for (let i = 0; i < l.n; i++) if (Math.hypot(l.x[i] - x, l.y[i] - y) < 3.5) return true; return false; })) return null;
  if (cat.pietons && (x - cat.x) * cat.nx + (y - cat.y) * cat.ny < 1) return false;
  const prof = Math.max(...sim.aire.map(b => { const dx = x - b.x, dy = y - b.y, u = b.ca === undefined ? dx : dx * b.ca + dy * b.sa, v = b.ca === undefined ? dy : dy * b.ca - dx * b.sa; return Math.min(b.hw - Math.abs(u), b.hh - Math.abs(v)); }));
  if (!sim.trottoirs.length && Math.abs(prof - 0.4) < 0.5) return null;   // une boîte droite se remplit case entière
  // T996, T1034 : aussi les solides des lieux voisins et les deux-roues garés de tous les lieux (1,86 × 0,56 m, le long du cap)
  const loin = (cx, cy, ca, sa, hw, hh) => Math.hypot(Math.max(0, Math.abs((x - cx) * ca + (y - cy) * sa) - hw), Math.max(0, Math.abs((y - cy) * ca - (x - cx) * sa) - hh)) >= 0.55;
  return prof >= 0.4 && (!sim.trottoirs.length || sim.trottoirs.some(dans)) && !(vie.pelouses ?? []).some(dans) && sim.solides.every(q => staticGap(q, x, y) >= 0.55)
    && (cat.solidesVoisins ?? []).every(q => loin(q.x, q.y, q.ca ?? 1, q.sa ?? 0, q.hw, q.hh))
    && ZONES.every(z => [...z.velos ?? [], ...z.scooters ?? []].every(([cx, cy, h]) => loin(cx, cy, Math.cos(h), Math.sin(h), 0.93, 0.28)));
}

export const quellePorte = () => {
describe('quelle porte charge', () => {
  const de = nom => ZONES.find(z => z.nom === nom), O = de('augustin'), V = de('havre');
  it('à pied, la plus proche ; en voiture, celle où mène la route, sans saut entre les deux', () => {
    const x = 10, y = 1027, t = Math.PI + 0.248, a = (z, v) => chemin(z, x, y, v * Math.cos(t), v * Math.sin(t));
    expect(a(V, 0)).toBeLessThan(a(O, 0)); expect(a(V, REGLES.VITE)).toBeCloseTo(a(V, 0), 9); expect(a(O, 14)).toBeLessThan(a(V, 14) - 10);
    for (let v = 0.1; v < 20; v += 0.1) expect(Math.abs(a(V, v) - a(V, v - 0.1))).toBeLessThan(2);
  });
});

// T625 : `garnier` (à pied seulement jusqu'au 28 déc., `aCote` depuis) a sa porte à 24 m du trottoir du boulevard. Une voiture qui passait le chargeait : il prenait la seconde place, en vue.
it('T625 : en voiture, longer la porte du tour de l\'Opéra ne le charge pas, et la porte du boulevard ouvre plus tôt', async () => {
  const k = ZONES.findIndex(z => z.nom === 'garnier'), g = ZONES[k], lien = PORTES.find(p => p.b === k), T = TRAJETS.find(t => t.nom === 'ouest, par le boulevard'), [x, y, h] = T.depart;
  const e = (v, cap, roule, large = false) => approche(g, { x, y, vx: v * Math.cos(cap), vy: v * Math.sin(cap), lien, roule, large });
  expect(Math.hypot(lien.x - x, lien.y - y)).toBeLessThan(REGLES.PRES);
  // lancée le long de la porte ; la même à pied ; au pas ; lancée droit sur la porte
  expect([e(8, h, true), e(8, h, false), e(REGLES.VITE - 0.5, h, true), e(10, Math.atan2(lien.y - y, lien.x - x), true)]).toEqual([false, true, true, true]);
  // T626 : la même lancée le long de la porte, dans une chaîne sans murs (le Louvre) : chargé, comme à pied
  expect(e(8, h, true, true)).toBe(true);
  // fusion du 27 déc. : la dernière halte est 29 m plus à l'ouest que celle du trajet, sinon `fayette`, ouvert là, tient la seconde place et `garnier` n'est chargé dans aucun des deux cas
  const chaine = [...T.chaine.slice(0, -1), [349.48, 1110.87, 'opera', 26]];
  /** Ce qui reste jusqu'à la porte de `haussmann` (m) quand elle s'ouvre, et si le paquet du tour a été demandé. */
  const marge = async roule => {
    H.roule = roule; const s = await poser(...T.depart, 8, chaine); let m = -1;
    await rouler(s, [T.points[0]], 8, { porte: T.porte, apres: () => { if (m < 0 && zone('haussmann').etat === 'ouverte') m = Math.hypot(s.x - 201.96, s.y - 1073.52); } });
    return [m, H.demandes.some(n => n.startsWith('garnier'))];
  };
  try {
    const [sans, charge] = await marge(false), [avec, rien] = await marge(true);
    // mesuré le 27 déc. : 23,9 m sans la règle, 46,8 m avec (2,9 s de plus à 8 m/s)
    expect([charge, rien]).toEqual([true, false]); expect(sans).toBeGreaterThan(0); expect(avec, `sans ${sans.toFixed(1)} m, avec ${avec.toFixed(1)} m`).toBeGreaterThan(sans + 20);
  } finally { H.roule = true; }
}, 120000);

it('peupler, rangée par rangée : la même grille que case par case', async () => {
  for (const nom of ['augustin', 'havre', 'tuileries']) {
    const cat = ZONES.find(z => z.nom === nom), p = lirePaquet(await decompresser(deBase64(readFileSync(new URL('../public/zones/' + nomPaquet(cat), import.meta.url), 'latin1'))), cat, 1); garer(p.sim, p.vie, cat);
    let r; const g = peuplerPas(p.sim, p.vie, cat); do r = g.next(); while (!r.done);
    const { ko, kw, x0, y0, cell } = r.value.grille; let faux = 0, libres = 0;
    for (let k = 0; k < ko.length; k += 101) { const x = x0 + (k % kw + 0.5) * cell, y = y0 + (Math.floor(k / kw) + 0.5) * cell, l = aLaMain(p.sim, p.vie, cat, x, y); if (l !== null && l !== !ko[k]) faux++; if (!ko[k]) libres++; }
    expect([nom, faux]).toEqual([nom, 0]); expect(libres).toBeGreaterThan(100);
  }
}, 180000);
};
