// T932 : quand le joueur arrive devant un poste, le personnage y est. Vrai départ (spawnPoint, sans coupe), marche droite à 3 m/s d'un
// personnage à l'autre, caméra 5 m derrière, ordres et graines variés ; les zones s'ouvrent à 60 m de leur porte et se ferment à 150 m
// (client/src/zones/cycle.ts, REGLES), ou de même autour de leur poste (dedans, loin de la porte, comme la galerie). À six rangs pour dix personnages, un poste sur deux était vide à l'arrivée.
import { expect } from 'vitest';
import { makePeds, stepPeds, type PedGo } from '@shared/peds';
import { type Entree, entreeVide, makeCaracteres } from '@shared/comportements/caracteres/etat';
import { stepCaracteres } from '@shared/comportements/caracteres/pas';
import { A_TERRE } from '@shared/comportements/caracteres/influenceur';
import { BANC, INFLUENCEUR, POSTES } from '@shared/comportements/caracteres/postes';
import { fermerZone, makeProps, ouvrirZone } from '@shared/world';
import { nomPaquet, type ZoneSim, ZONES, zoneOuverte } from '@shared/zones';
import { spawnPoint } from '@shared/proto';
import { REGLES } from '../src/zones/cycle';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { tranches } from './tranches';

// T1203 : 4 fichiers (`caracteres-arrivees-1` à `caracteres-arrivees-4.test.ts`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 4, COUPES = [24, 26, 28];
const T = tranches(PARTS, COUPES), { afterAll, beforeAll, describe, it } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = (part: number) => T.jouer(part);

const DT = 1 / 60, N = 42, V = 3, PRES_DE_LUI = 6, LOIN_DU_POSTE = 10;
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default' });
const LIEUX = [...new Set(POSTES.flatMap(q => q.lieu ?? []))];
const catalogue = (nom: string) => ZONES.find(z => z.nom === nom)!;
const paquets = new Map<string, ZoneSim>();
beforeAll(async () => {
  for (const nom of LIEUX) { const c = catalogue(nom); paquets.set(nom, lirePaquet(await decompresser(deBase64(await textes[`../public/zones/${nomPaquet(c)}`]())), c).sim as ZoneSim); }
});
function fermeTout(): void { for (const nom of LIEUX) if (zoneOuverte(nom)) fermerZone(nom, catalogue(nom).porte); }
afterAll(fermeTout);

/** `zones` : elles s'ouvrent et se ferment seules, selon la distance. */
function monde(graine: number, zones = true) {
  const peds = makePeds(N, graine), s = makeCaracteres(), [sx, sy, sh] = spawnPoint(0);
  const e: Entree = { ...entreeVide(), x: sx, y: sy, h: sh }, go: (PedGo | null)[] = new Array(N).fill(null), props = makeProps(), moi = { x: 0, y: 0, fast: false };
  const place = POSTES.flatMap((q, i) => q.lieu === undefined ? [i] : []);
  const b = {
    s, e, peds, manquants: new Set<string>(),
    pas(): void {
      for (const nom of zones ? LIEUX : []) {
        const c = catalogue(nom), d = Math.hypot(c.x - e.x, c.y - e.y), aLui = Math.min(...POSTES.flatMap(q => q.lieu === nom ? [Math.hypot(q.x - e.x, q.y - e.y)] : []));
        if (!zoneOuverte(nom) && Math.min(d, aLui) < REGLES.PRES) ouvrirZone(paquets.get(nom)!, c.porte); else if (zoneOuverte(nom) && Math.min(d, aLui) > REGLES.FERME_D) fermerZone(nom, c.porte);
      }
      e.cdx = Math.cos(e.h) * 0.95; e.cdy = Math.sin(e.h) * 0.95; e.cx = e.x - Math.cos(e.h) * 5; e.cy = e.y - Math.sin(e.h) * 5;
      go.fill(null); stepCaracteres(s, peds, N, go, e, DT, undefined, props); moi.x = e.x; moi.y = e.y; stepPeds(peds, [moi], DT, go, props, N, []);
      // ceux de la place ne quittent jamais la partie, retour d'une zone compris
      for (const q of place) if (s.c[q].rang < 0 || peds[s.c[q].rang].absent) b.manquants.add(POSTES[q].nom);
    },
    /** Marche droit sur ce point mouvant jusqu'à `court` m. */
    va(cible: () => { x: number; y: number }, court: number): void {
      for (let n = 0; n < 1200 / DT; n++) {
        const t = cible(), dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy); if (d < court) { e.v = 0; return; }
        e.x += dx / d * V * DT; e.y += dy / d * V * DT; e.h = Math.atan2(dy, dx); e.v = V; b.pas();
      }
      throw new Error('jamais arrivé');
    },
    run(sec: number): void { for (let n = Math.round(sec / DT); n > 0; n--) b.pas(); },
    /** Est-il là, debout au monde ? */
    la(q: number): boolean { const c = s.c[q]; return c.rang >= 0 && !peds[c.rang].absent; },
  };
  return b;
}
const ordreDe = (essai: number): number[] => {
  let r = 1234 + essai * 977; const alea = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296;
  const l = POSTES.map((_, i) => i); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
};

// T980 : la zone s'ouvre quand son paquet est prêt, parfois au pas de la porte (la dame du banc est à 14 m de la sienne). Le décor
// paraît alors d'un coup : son personnage est là au même pas, debout sur le sol, jamais ensuite. D : mètres de la porte à l'ouverture.
describe('arrivé par la porte, le personnage d\'une zone est là dès que son décor paraît (T980)', () => {
  const cas = POSTES.flatMap((q, i) => q.lieu === undefined ? [] : [45, 10, 0].flatMap(D => [['au pas', 1.6], ['en courant', 5]].map(([nom, v]) => [q.nom, D, nom, v, i] as [string, number, string, number, number])));
  it.each(cas)('%s, zone ouverte à %i m de la porte, %s (%f m/s)', (_n, D, _a, v, q) => {
    fermeTout();
    const poste = POSTES[q], porte = catalogue(poste.lieu!), m = monde(77, false), c = m.s.c[q];
    const va = (tx: number, ty: number, court: number, chaque: () => boolean | void): void => {
      for (let n = 0; n < 400 / DT; n++) {
        const dx = tx - m.e.x, dy = ty - m.e.y, d = Math.hypot(dx, dy); if (d < court) return;
        m.e.x += dx / d * v * DT; m.e.y += dy / d * v * DT; m.e.h = Math.atan2(dy, dx); m.e.v = v; m.pas(); if (chaque()) return;
      }
      throw new Error('jamais arrivé');
    };
    m.e.x = porte.x - porte.nx * 50; m.e.y = porte.y - porte.ny * 50; m.pas();
    va(porte.x, porte.y, D + 0.1, () => {});
    expect(m.la(q), 'zone fermée').toBe(false);
    ouvrirZone(paquets.get(poste.lieu!)!, porte.porte); m.e.h = Math.atan2(porte.ny, porte.nx); m.pas();
    expect(m.la(q), `à ${Math.hypot(poste.x - m.e.x, poste.y - m.e.y).toFixed(1)} m du poste, à l'ouverture`).toBe(true); expect(c.paru, 'sans sortir de terre').toBe(1);
    const reste = (): boolean => { expect(m.la(q)).toBe(true); expect(c.paru).toBe(1); return Math.hypot(poste.x - m.e.x, poste.y - m.e.y) < 8; };
    if (D > 0) va(porte.x, porte.y, 0.5, reste);
    va(poste.x, poste.y, PRES_DE_LUI, reste);
    if (q === BANC) expect(c.assis, 'assise quand on arrive').toBe(1);
  });
});

describe('à l\'arrivée devant son poste, chaque personnage y est (T932)', () => {
  it.each([0, 1, 2, 3, 4, 5])('ordre et graine %i : place et zones, sans un seul poste vide', essai => {
    fermeTout();
    const m = monde(77 + essai), vides: string[] = [];
    for (const q of ordreDe(essai)) {
      const c = m.s.c[q], poste = POSTES[q];
      // vers son poste ; un itinérant (cycliste, influenceur) : vers lui, s'il est là
      const cible = () => poste.itinerant && m.la(q) ? m.peds[c.rang].st : poste;
      m.va(cible, PRES_DE_LUI);
      const p = m.la(q) ? m.peds[c.rang].st : null;
      if (!p || Math.hypot(p.x - cible().x, p.y - cible().y) > LOIN_DU_POSTE) vides.push(poste.nom);
      m.run(3);
    }
    expect(vides).toEqual([]); expect([...m.manquants]).toEqual([]);
  });

  it('au centre huit minutes, puis le trépied : ceux de la place sont tous là, et qui marche dans le trépied le renverse', () => {
    fermeTout();
    const m = monde(77), tour: [number, number][] = [[5, -5], [10, -21.9], [-10, -21.9], [-5, 10], [0.3, 45], [-11.5, 30], [10.9, 22], [30, 20]];
    while (m.s.t < 480) for (const [x, y] of tour) { m.va(() => ({ x, y }), 0.5); m.run(5); }
    expect([...m.manquants]).toEqual([]);
    const c = m.s.c[INFLUENCEUR]; expect(c.ah).not.toBe(0); expect(c.cas).not.toBe(A_TERRE);
    m.va(() => ({ x: c.ax, y: c.ay }), 0.1); expect(c.cas).toBe(A_TERRE);
  });
});
