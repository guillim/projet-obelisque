// T928 : traversées `garnier` <-> `capucines`, à pied et en voiture, dans les deux sens. Vrais paquets, vrai moteur des zones (chargement,
// barrières), le marcheur et la voiture du jeu. Porte : (507 ; 893) ; `s` m le long de sa normale (vers `capucines`), `d` m à droite.
import { expect, vi } from 'vitest';
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
import { boxU, boxV } from '@shared/world';
import { dansAire, ZONES, zoneOuverte } from '@shared/zones';
import { ZONES_PROTO } from '@shared/proto';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { ALLURES, SPRINT } from '@shared/sprint';
import { brancher, DT, H, pas, poser, rouler, zone } from './t550-conduite.mjs';
import { TRAJETS } from './t550-trajets.mjs';
import { charger } from './lieu/index.mjs';
import { allures, chemin, depuisPorte, monterDuo, portesEntre, versPorte } from './lieu/passage.mjs';
import { depuis, passer } from './porte-voiture.mjs';
import { tranches } from './tranches';

// T1203 : 6 fichiers (`t928-traversee-capucines-1` à `t928-traversee-capucines-6.test.mjs`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 6, COUPES = [3, 6, 7, 8, 9];
const T = tranches(PARTS, COUPES), { afterAll, beforeAll, describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = part => T.jouer(part);

const G = ZONES.find(z => z.nom === 'garnier'), C = ZONES.find(z => z.nom === 'capucines');
// jusque dans `garnier`, 20 m après sa porte
const CHAINE = [...TRAJETS.find(t => t.nom === 'ouest, par le boulevard').chaine, [298, 1055, 'garnier'], [...depuis('garnier', 20, 0), 'garnier']];
const [P] = portesEntre('garnier', 'capucines');
const porte = (s, d = 0) => depuisPorte(P, s, d), sd = w => versPorte(P, w.x, w.y);
const barriere = () => H.scene.getObjectByName('zone-garnier-porte-capucines');
let sims;

beforeAll(async () => {
  brancher(vi);
  sims = monterDuo(await charger('garnier'), await charger('capucines'));
}, 60_000);
afterAll(() => { H.roule = true; H.niveau = Infinity; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Un pas du jeu : moteur des zones puis marcheur, manette vers (mx, my). Rend le déplacement. */
async function un(w, mx, my, vitesse = DEFAULT_WALKER.speed) {
  await pas(w);
  const x = w.x, y = w.y; stepWalker(w, mx, my, { ...DEFAULT_WALKER, speed: vitesse }, [], DT);
  return Math.hypot(w.x - x, w.y - y);
}
const pousser = async (w, sens, secondes, vitesse) => { let saut = 0; for (let i = 0; i < secondes * 60; i++) saut = Math.max(saut, await un(w, sens * P.nx, sens * P.ny, vitesse)); return saut; };
/** Les deux lieux chargés et ouverts, puis un marcheur au point (s, d). */
async function aPied(s, d = 0) {
  H.roule = false; H.niveau = Infinity;
  await poser(...porte(30), 0, 0, [...CHAINE, [...porte(20), 'capucines']]);
  return makeWalker(...porte(s, d), 0);
}

describe('T928 : la porte des Capucines à pied', () => {
  // de -14,5 à 17 m : du trottoir de gauche à celui de droite. On pousse jusqu'à 1,5 m de l'autre côté, avant les platanes et les voitures garées.
  it('toute la largeur, trottoirs et chaussée, se franchit droit dans les deux sens', async () => {
    const w = await aPied(-8), ecarts = [];
    const jusqua = async (sens, d) => { for (let i = 0; i < 300 && sens * sd(w)[0] < 1.5; i++) await un(w, sens * P.nx, sens * P.ny); const [s, d1] = sd(w); if (sens * s < 1.5 || Math.abs(d1 - d) > 0.05) ecarts.push([d, sens, +s.toFixed(2), +d1.toFixed(2)]); };
    for (let d = -14.5; d <= 17; d += 0.5) {
      Object.assign(w, makeWalker(...porte(-6, d), 0)); await jusqua(1, d);
      Object.assign(w, makeWalker(...porte(2, d), 0)); await jusqua(-1, d);
    }
    expect(ecarts).toEqual([]);
  }, 120_000);

  it('serveur : un niveau trop bas, la porte reste fermée et dressée ; au sien elle s\'ouvre', async () => {
    expect(ZONES_PROTO).toBeGreaterThanOrEqual(C.proto);
    H.roule = false; H.niveau = C.proto - 1;
    await poser(...porte(-40), 0, 0, CHAINE);
    const w = makeWalker(...porte(-10), 0); H.demandes.length = 0;
    await pousser(w, 1, 30);
    expect(zoneOuverte('capucines')).toBe(false); expect(H.demandes.filter(n => n.startsWith('capucines-'))).toEqual([]);
    expect(barriere().visible).toBe(true); expect(barriere().matrix.elements[13]).toBeGreaterThan(-0.7);
    expect(sd(w)[0]).toBeGreaterThan(-1); expect(sd(w)[0]).toBeLessThan(0);
    H.niveau = C.proto;
    await pousser(w, 1, 30);
    expect(zoneOuverte('capucines')).toBe(true); expect(sd(w)[0]).toBeGreaterThan(8); expect(barriere().visible).toBe(false);
    H.niveau = Infinity;
  }, 120_000);
});

describe('T928 : du fond du boulevard à la place de l\'Opéra et retour', () => {
  // le bornage à l'aire peut rattraper un corps de quelques centimètres à un angle (0,248 m au sprint côté `garnier`) : 10 cm de jeu, loin d'un saut
  const suivre = async (w, points, vitesse) => {
    let i = 0, mieux = 0, depuis = 0, saut = 0, lieux = 0; const sauts = [];
    for (let k = 0; k < 60 * 900; k++) {
      while (i < points.length - 1 && Math.hypot(points[i][0] - w.x, points[i][1] - w.y) < 1.5) i++;
      const dx = points[i][0] - w.x, dy = points[i][1] - w.y, n = Math.hypot(dx, dy);
      if (i === points.length - 1 && n < 1) return { saut, lieux, sauts };
      const pas1 = await un(w, dx / n, dy / n, vitesse); if (pas1 > vitesse * DT + 0.1) sauts.push([+pas1.toFixed(3), +sd(w)[0].toFixed(1), +sd(w)[1].toFixed(1)]); saut = Math.max(saut, pas1); lieux = Math.max(lieux, ['opera', 'garnier', 'capucines', 'haussmann', 'paix', 'fayette'].filter(x => zone(x) && !['repos', 'echec'].includes(zone(x).etat)).length);
      if (i > mieux) { mieux = i; depuis = k; } else if (k - depuis > 90 + 60 * 2 / vitesse) throw new Error(`arrêté en (${w.x.toFixed(1)} ; ${w.y.toFixed(1)}), s/d ${sd(w).map(v => v.toFixed(1))}`);
    }
    throw new Error('trop long');
  };
  it.each([['en marchant', ALLURES.v], ['au sprint', SPRINT.v]])('à pied %s : sans arrêt ni saut, aller et retour', async (_, v) => {
    const R = chemin(P, sims, true, 360), pts = R.map(q => [q[0], q[1]]), iP = R.porte;
    const w = await aPied(20);
    Object.assign(w, makeWalker(...pts.at(-1), 0));
    for (let i = 0; i < 60 * 3; i++) await un(w, 0, 0);
    const a = await suivre(w, pts.slice().reverse(), v);
    expect(Math.hypot(w.x - pts[0][0], w.y - pts[0][1])).toBeLessThan(1.5);
    const b = await suivre(w, pts, v);
    expect(Math.hypot(w.x - pts.at(-1)[0], w.y - pts.at(-1)[1])).toBeLessThan(1.5);
    expect([...a.sauts, ...b.sauts]).toEqual([]);
    expect(Math.max(a.lieux, b.lieux)).toBeLessThanOrEqual(2);
  }, 280_000);

  it.each([8, 14])('en voiture à %s m/s : aller et retour sans choc, frein ni attente', async v => {
    H.roule = true;
    const R = chemin(P, sims, false, 360), A = allures(R, v);
    const sdp = R.map((q, i) => [...versPorte(P, ...q), A[i]]).filter((_, i) => i % 2 === 0);
    for (const [vers, chaine, points] of [['capucines', [...CHAINE.slice(0, -1), 'garnier'], sdp], ['garnier', [...CHAINE, 'capucines'], sdp.slice().reverse()]]) {
      const t = await passer({ nom: P, vers, chaine, points, v: points[0][2] });
      expect([t.chocs, t.arrive, t.frein, t.attente, t.trop], vers).toEqual([[], true, 1, 0, '']);
    }
  }, 280_000);
});

describe('T928 : en voiture sur la porte', () => {
  /** La voiture posée en (s0, d), les deux lieux ouverts, suit `points` en [s, d]. */
  async function conduire(points, v) {
    H.roule = true; H.niveau = Infinity;
    const [a, b] = points, h = Math.atan2(porte(...b)[1] - porte(...a)[1], porte(...b)[0] - porte(...a)[0]);
    const s = await poser(...porte(...a), h, v, [...CHAINE, [...porte(20), 'capucines']]);
    const r = await rouler(s, points.slice(1).map(q => porte(...q)), v, { porte: [P.x, P.y] });
    return { ...r, fin: sd(s) };
  }
  // chaque file : entre les traits de la chaussée, et la bande entre les platanes et le stationnement
  const FILES = [-10.5, -5.5, -1.5, 2.3, 6];
  for (const v of [8, 14]) it(`à ${v} m/s : chaque file, dans les deux sens, tout droit sans choc ni frein`, async () => {
    const ecarts = [];
    for (const d of FILES) for (const sens of [1, -1]) {
      const pts = [-14, -7, 0, 7, 14, 21, 28].map(s => [sens > 0 ? s : 14 - s, d]), t = await conduire(pts, v);
      if (t.chocs.length || !t.arrive || t.frein < 1 || Math.abs(t.fin[1] - d) > 0.3) ecarts.push({ d, sens, ...t });
    }
    expect(ecarts).toEqual([]);
  }, 200_000);

  // le boulevard est droit après la porte : chaque file d'un bout à l'autre, au-delà de ce que juge l'outil de raccord (158 m)
  for (const v of [8, 14]) it(`à ${v} m/s : chaque file jusqu'au fond du boulevard, dans les deux sens`, async () => {
    const ecarts = [];
    for (const d of [-3, -0.5, 2.5]) for (const sens of [1, -1]) {
      const pts = []; for (let s = 20; s <= 356; s += 12) pts.push([sens > 0 ? s : 376 - s, d]);
      const t = await conduire(pts, v);
      if (t.chocs.length || !t.arrive) ecarts.push([d, sens, t.arrive, t.chocs.length, ...t.chocs.slice(0, 1).map(c => versPorte(P, c.x, c.y).map(Math.round))]);
    }
    expect(ecarts).toEqual([]);
  }, 280_000);

  it('demi-tour sur la porte, dans les deux sens', async () => {
    for (const sens of [1, -1]) {
      const pts = [[-18, -4], [-8, -4], [-1, -3], [2, 0], [-1, 3], [-8, 4], [-18, 4]].map(([s, d]) => [sens * s, d]);
      const t = await conduire(pts, 6);
      expect([t.chocs, t.arrive, t.frein], `sens ${sens}`).toEqual([[], true, 1]);
      expect(Math.sign(t.fin[0])).toBe(-sens);
    }
  }, 120_000);
});

describe('T928 : les bornes du catalogue', () => {
  it('le `retourA` de `garnier` dépasse le coin de son aire le plus loin de sa porte', () => {
    const loin = Math.max(...G.aire.flatMap(([x, y, hw, hh, a = 0]) => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => Math.hypot(x + i * hw * c - j * hh * s - G.x, y + i * hw * s + j * hh * c - G.y)); }));
    expect(G.retourA).toBeGreaterThan(loin);
  });
});
