// T823 : les traversées de la porte entre la cour Carrée et la Colonnade, et ce qui l'entoure, avec le vrai moteur, les vrais paquets et le vrai marcheur
// (banc de `npm run raccord`). Les distances sont en [s, d] depuis la porte : s vers la Colonnade, d à droite.
import { expect, vi } from 'vitest';
import { DEFAULT_WALKER, WALKER_R } from '@shared/walker';
import { SPRINT } from '@shared/sprint';
import { ecartV, rayonV } from '@shared/car';
import { ZONES_PROTO } from '@shared/proto';
import { admettre, boiteAire, PORTES, ZONES } from '@shared/zones';
import { boxU, boxV } from '@shared/world';
import { charger, lignee } from './lieu/index.mjs';
import { chemin, jugerTrajet, monterDuo, portesEntre, versPorte } from './lieu/passage.mjs';
import { depuis, passer } from './porte-voiture.mjs';
import { brancher, H } from './t550-conduite.mjs';
import { REGLES } from '../src/zones/cycle';
import { tranches } from './tranches';

// T1203 : 3 fichiers (`t823-traversees-1` à `t823-traversees-3.test.mjs`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 3, COUPES = [6, 12];
const T = tranches(PARTS, COUPES), { afterAll, beforeAll, describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = part => T.jouer(part);

// les copies et la décompression ne jouent aucun rôle dans un trajet (comme t608)
vi.mock('../src/zones/inst', async o => ({ ...(await o()), monterCopies: () => ({ mailles: [], geometries: [], maj() {} }) }));
vi.mock('../src/zones/paquet', async o => { const m = await o(), vus = new Map(); return { ...m, decompresser: async f => { const k = f.length + ':' + f[9]; if (!vus.has(k)) vus.set(k, await m.decompresser(f)); return vus.get(k); } }; });

const cat = nom => ZONES.find(z => z.nom === nom);
const G = cat('colonnade'), ALLURES = [['à pied', DEFAULT_WALKER.speed], ['en sprint', SPRINT.v]];
let p, porteLouvre, colonnade, long;

beforeAll(async () => {
  brancher(vi); H.etapes = 2700;
  const carree = await charger('carree'); colonnade = await charger('colonnade');
  p = portesEntre('carree', 'colonnade')[0]; porteLouvre = portesEntre('louvre', 'carree')[0];
  // de 130 m dans `louvre` (le carrefour charge ses voisins à 90 m), par la porte ouest de la cour, puis du passage ouest au bout de la place
  const O = chemin(porteLouvre, monterDuo(await charger('louvre'), carree), true, 130), E = chemin(p, monterDuo(carree, colonnade), true);
  long = [...O.slice(0, O.porte + 1), ...E.filter(q => q[0] > O[O.porte][0] + 2)];
}, 120_000);
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); H.etapes = 0; H.niveau = Infinity; });

/** Comme `npm run raccord` : chaque lieu de la chaîne depuis la place, 20 m après sa porte puis au bout le plus loin, le temps que le précédent se ferme. */
const bout = z => z.aire.flatMap(([x, y, , h, a = 0]) => [1, -1].map(q => [x - q * (h - 4) * Math.sin(a * Math.PI / 180), y + q * (h - 4) * Math.cos(a * Math.PI / 180)])).reduce((m, q) => (Math.hypot(q[0] - z.x, q[1] - z.y) > Math.hypot(m[0] - z.x, m[1] - z.y) ? q : m));
const chaine = de => [...lignee(cat(de)).slice(0, -1).flatMap(z => [[...depuis(z.nom, 20, 0), z.nom], [...bout(z), z.nom, 26]]), de];
/** Distance du départ à la porte ouest de la cour au-delà de laquelle le carrefour ne charge pas `colonnade`. */
const LOIN = REGLES.CARREFOUR + 20;
/** `points` en [s, d] depuis la porte ; le lieu d'arrivée `vers` est celui dont on juge l'ouverture. */
const trajet = (points, de, vers, allure) => passer({ nom: p, vers, chaine: chaine(de), points, pied: true, v: 6, allure });
const enSD = P => P.map(([x, y]) => versPorte(p, x, y));
const sain = (t, quoi) => {
  expect(jugerTrajet(t, 6).points, quoi).toEqual([]);
  expect(t.frein, quoi).toBe(1);
};

describe('la porte entre `carree` et `colonnade`, à pied (T823)', () => {
  // de face, en biais des deux côtés, demi-tour sur la porte (des deux côtés) et dans la voûte
  const CAS = [
    ['de face', [[-14, 0], [14, 0], [-14, 0]]],
    ['en biais', [[-12, -1.5], [12, 1.5], [-12, -1.5], [-6, 1.5], [6, -1.5], [-6, 1.5]]],
    ['demi-tour sur la porte', [[-12, 0], [0, 0], [-12, 0], [0, 1.2], [12, 0], [0, 0], [12, 0], [0, -1.2], [-12, 0]]],
    ['demi-tour dans la voûte', [[-12, 0], [-3, 1.4], [-12, -1], [7, -1.4], [-4, 0], [12, 1], [4, 1.4], [12, -1]]],
  ];
  for (const [quoi, P] of CAS) for (const [nom, allure] of ALLURES) {
    it(`${quoi}, ${nom} : tous les points atteints, ni choc ni arrêt`, async () => {
      for (const [de, vers, Q] of [['carree', 'colonnade', P], ['colonnade', 'carree', P.map(([s, d]) => [-s, d])]]) sain(await trajet(Q, de, vers, allure), `${quoi}, ${nom}, depuis ${de}`);
    }, 240_000);
  }

  // nus des murs lus dans les paquets : dans la voûte de la Colonnade à 2,26 m à gauche et 2,34 m à droite ; au vestibule de la cour, des piliers à 3 m
  it('la voûte tient le marcheur : poussé en travers, le corps reste en deçà des murs, de chaque côté de la porte', async () => {
    for (const [s, mur] of [[-3, 2.93], [0, 2.26], [5, 2.26]]) for (const c of [-1, 1]) {
      const t = await trajet([[s, 0], [s, 7 * c]], 'carree', 'colonnade', SPRINT.v), [u, d] = versPorte(p, ...t.fin);
      expect(t.arrive, `${s} ${c}`).toBe(false);
      expect(d * c + WALKER_R, `en s = ${s} : dans le mur`).toBeLessThan(mur + 0.02);
      expect(d * c + WALKER_R, `en s = ${s} : arrêté trop tôt`).toBeGreaterThan(mur - 0.4);
      expect(Math.abs(u - s)).toBeLessThan(1);
    }
  }, 240_000);
});

describe('un lieu ouvre l\'autre (T823)', () => {
  for (const [nom, allure] of ALLURES) {
    it(`${nom}, du \`louvre\` au bout de la Colonnade et retour : la Colonnade, absente au départ, s'ouvre avant qu'on l'atteigne`, async () => {
      const Q = enSD(long);
      expect(versPorte(p, ...long.at(-1))[0], 'le chemin trouvé s\'arrête avant le bout de la place').toBeGreaterThan(90);
      // aller : parti assez loin pour que `colonnade` ne soit pas chargée
      expect(Math.hypot(long[0][0] - porteLouvre.x, long[0][1] - porteLouvre.y)).toBeGreaterThan(LOIN);
      const a = await trajet(Q, 'louvre', 'colonnade', allure);
      expect(a.deja, '`colonnade` déjà ouverte au départ').toBe(false);
      sain(a, `${nom}, aller`);
      // avant même d'entrer dans la cour : à plus que ce qui sépare les deux portes
      expect(a.ouverte).toBeGreaterThan(Math.hypot(porteLouvre.x - p.x, porteLouvre.y - p.y));
      // retour : le moteur garde la cour et le `louvre` tant qu'on est dans la Colonnade (voisins de carrefour), rien n'a à se rouvrir
      const r = await trajet([...Q].reverse(), 'colonnade', 'louvre', allure);
      expect(r.deja, '`louvre` refermé depuis la Colonnade : juger alors son ouverture').toBe(true);
      expect(jugerTrajet(r, 6).points, `${nom}, retour`).toEqual([]);
      expect(r.frein).toBe(1);
    }, 240_000);
  }

  it('dans la Colonnade, la cour ne se ferme jamais : aucun point n\'est à plus de la distance de fermeture de la porte', () => {
    // c'est pourquoi aucune ouverture de `carree` ne peut se juger depuis la Colonnade
    const coins = G.aire.flatMap(([x, y, hw, hh, a = 0]) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => { const r = a * Math.PI / 180; return Math.hypot(x + i * hw * Math.cos(r) - j * hh * Math.sin(r) - p.x, y + i * hw * Math.sin(r) + j * hh * Math.cos(r) - p.y); }));
    expect(Math.max(...coins)).toBeLessThan(REGLES.FERME_D);
  });

  it(`serveur d'un niveau trop ancien : la porte reste fermée, à pied et en sprint ; au niveau du lieu, elle s'ouvre`, async () => {
    expect(ZONES_PROTO).toBeGreaterThanOrEqual(G.proto);
    expect(cat('carree').proto, 'sinon `carree` serait fermée aussi et l\'essai ne dirait rien').toBeLessThan(G.proto);
    try {
      for (const niveau of [G.proto - 1, G.proto]) {
        H.niveau = niveau;
        for (const [nom, allure] of ALLURES) {
          const t = await trajet([[-14, 0], [14, 0]], 'carree', 'colonnade', allure);
          expect(t.arrive, `${nom}, niveau ${niveau}`).toBe(niveau >= G.proto);
          expect(t.ouverte !== null, `${nom}, niveau ${niveau}`).toBe(niveau >= G.proto);
          // fermée : arrêté du côté de la cour, à la porte et pas avant
          if (niveau < G.proto) { expect(versPorte(p, ...t.fin)[0]).toBeLessThan(1); expect(versPorte(p, ...t.fin)[0]).toBeGreaterThan(-4); }
        }
      }
    } finally { H.niveau = Infinity; }
  }, 240_000);
});

describe('les voitures (T823)', () => {
  it('aucune n\'arrive à la porte : ni aire roulante, ni voiture garée, et le relais refuse celle qui s\'y dirait', () => {
    const roulantes = ZONES.filter(z => !z.pietons).flatMap(z => z.aire.map(boiteAire));
    for (let s = -40; s <= 40; s += 1) for (const d of [-1.5, 0, 1.5]) {
      const [x, y] = depuis(p, s, d);
      expect(roulantes.filter(b => Math.abs(boxU(b, x, y)) <= b.hw && Math.abs(boxV(b, x, y)) <= b.hh), `aire roulante en ${s}, ${d}`).toEqual([]);
      const voiture = { x: 0, y: 0 }, pieton = { x: 0, y: 0 };
      admettre(x, y, voiture, true); admettre(x, y, pieton);
      expect(Math.hypot(voiture.x - x, voiture.y - y), `voiture admise en ${s}, ${d}`).toBeGreaterThan(100);
      expect(pieton).toEqual({ x, y });
    }
    for (const c of [cat('carree'), G]) expect(c.pietons, c.nom).toBe(true);
    for (const s of monterDuo(colonnade, colonnade)) expect(s.solides.filter(q => /voiture/.test(q.tag ?? ''))).toEqual([]);
  });

  it('venue du `louvre`, une vraie voiture s\'arrête à l\'entrée de la cour, à plus de 100 m de la porte de la Colonnade', async () => {
    const q = porteLouvre;
    for (const v of [8, 14]) {
      const t = await passer({ nom: q, vers: 'carree', chaine: chaine('louvre'), points: [[-60, 0], [-30, 0], [-8, 0], [60, 0]], v });
      expect(t.arrive, `${v} m/s`).toBe(false);
      const s = versPorte(q, ...t.fin)[0];
      // le nez, pas le centre
      expect(s + ecartV({}) + rayonV({}), `${v} m/s : entrée dans la cour`).toBeLessThan(12);
      expect(s, `${v} m/s : arrêtée loin avant la porte`).toBeGreaterThan(-12);
      expect(Math.hypot(t.fin[0] - p.x, t.fin[1] - p.y)).toBeGreaterThan(100);
    }
  }, 240_000);
});

describe('le sud, vers `pontneuf` : encore fermé (T823)', () => {
  const triangles = (x, y) => { let m = Infinity; for (const q of colonnade.paquet.mailles) { const P = q.att.position.a; for (let k = 0; k < q.idx.length; k += 3) { const T = [0, 1, 2].map(j => 3 * q.idx[k + j]), H = T.map(i => P[i + 1]); if (Math.max(...H) < 0.3 || Math.min(...H) > 1.6) continue; for (let a = 0; a <= 6; a++) for (let b = 0; a + b <= 6; b++) { const c = 6 - a - b, X = (a * P[T[0]] + b * P[T[1]] + c * P[T[2]]) / 6, Y = -(a * P[T[0] + 2] + b * P[T[1] + 2] + c * P[T[2] + 2]) / 6; m = Math.min(m, Math.hypot(X - x, Y - y)); } } } return m; };

  it('aucune porte du catalogue', () => {
    const de = ZONES.indexOf(G), voisins = PORTES.flatMap(q => (q.a === de ? [ZONES[q.b]?.nom] : q.b === de ? [ZONES[q.a]?.nom] : []));
    expect(voisins).toEqual(['carree']);
  });

  it('marcheur et sprinteur s\'arrêtent au bout de la rue, devant quelque chose de dessiné', async () => {
    // l'ouverture proposée, non posée : (1549,1 ; -36,4), normale (0,118 ; -0,993)
    const Q = (e, d) => [1549.1 + 0.118 * e - 0.993 * d, -36.4 - 0.993 * e - 0.118 * d], u = ([x, y]) => (x - 1549.1) * 0.118 - (y + 36.4) * 0.993;
    for (const [nom, allure] of ALLURES) for (const d of [-2, 0, 2]) {
      const t = await trajet(enSD([Q(-30, d), Q(-12, d), Q(20, d)]), 'colonnade', 'colonnade', allure);
      expect(t.arrive, `${nom}, ${d} : passé`).toBe(false);
      expect(u(t.fin), `${nom}, ${d} : passé`).toBeLessThan(2.5);
      expect(u(t.fin), `${nom}, ${d} : arrêté trop tôt`).toBeGreaterThan(-4);
      expect(triangles(...t.fin), `${nom}, ${d} : mur invisible`).toBeLessThan(1.2);
    }
  }, 240_000);
});
