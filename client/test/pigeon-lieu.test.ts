// T1323 : la cabine du pigeon et sa branche dans la vraie rue de Maubeuge, et les textes du jeu en dix langues.
import { beforeAll, describe, expect, it } from 'vitest';
import { A, ARBRE, FACADE, V, versRue } from '@shared/pigeon';
import { ARRET, CABINE_R, CABINES, devantPorte, PIGEON, presPorte, TOUTES_CABINES } from '@shared/passage';
import { inWorld, offRoad, staticGap, STATICS, surfaceAt } from '@shared/world';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { porteDe } from '../src/jeu/carte-plan';
import { JEU } from '../src/jeu/textes';

const packs = import.meta.glob('../public/zones/maubeuge*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const lire = async (nom: string) => { const cat = ZONES.find(z => z.nom === nom)!; return lirePaquet(await decompresser(deBase64(packs[`../public/zones/${nomPaquet(cat)}`])), cat); };
const c = TOUTES_CABINES[PIGEON];
let rue: Awaited<ReturnType<typeof lire>>;
beforeAll(async () => { rue = await lire(ARBRE.lieu); });

describe('la cabine du pigeon', () => {
  it('est hors de la place, logée par la rue de Maubeuge, et un solide de ce lieu seul', async () => {
    expect(inWorld(c.x, c.y)).toBe(false); expect(c.hote!.lieu).toBe(ARBRE.lieu);
    const sur = (l: readonly { tag: string; x: number; y: number }[]) => l.filter(s => s.tag === 'cabine').map(s => [s.x, s.y]);
    expect(sur(rue.sim.solides)).toEqual([[c.x, c.y]]); expect(sur(STATICS)).not.toContainEqual([c.x, c.y]);
    expect(sur((await lire('maubeuge2')).sim.solides)).toEqual([]);
  });
  it('est à côté de l\'arbre, ne touche rien, et laisse le trottoir libre côté façades', () => {
    expect(Math.hypot(c.x - ARBRE.x, c.y - ARBRE.y)).toBeLessThan(3);
    const autres = rue.sim.solides.filter(s => s.tag !== 'cabine');
    for (const s of autres) expect(staticGap(s, c.x, c.y), s.tag).toBeGreaterThan(CABINE_R);
    // du flanc de la cabine à la façade, mesuré en travers de la rue
    const s = (c.x - ARBRE.x) * A.x + (c.y - ARBRE.y) * A.y;
    expect(FACADE - s - CABINE_R).toBeGreaterThan(2);
  });
  it('reste en retrait des bornes : aucune voiture ne peut la toucher sans monter sur le trottoir', () => {
    const versCaniveau = (x: number, y: number, r: number) => -((x - ARBRE.x) * A.x + (y - ARBRE.y) * A.y) + r;
    const bornes = rue.sim.solides.filter(s => s.tag === 'zone-borne' && Math.hypot(s.x - c.x, s.y - c.y) < 12); expect(bornes.length).toBeGreaterThan(2);
    for (const b of bornes) expect(versCaniveau(c.x, c.y, CABINE_R)).toBeLessThan(versCaniveau(b.x, b.y, 0));
  });
  it('se prend depuis le trottoir : abord dégagé, aucune autre porte à portée', () => {
    const p = devantPorte(c, ARRET), autres = rue.sim.solides.filter(s => s.tag !== 'cabine');
    for (const q of [p, devantPorte(c, 1.2)]) expect(Math.min(...autres.map(s => staticGap(s, q.x, q.y)))).toBeGreaterThan(0.3);
    expect(presPorte(p.x, p.y, PIGEON)).toBe(true);
    for (let i = 0; i < CABINES.length; i++) expect(presPorte(p.x, p.y, i)).toBe(false);
  });
  it('la sortie de secours est sur la place, dégagée, dans aucun lieu : elle sert quand celui de la cabine manque (T1331)', () => {
    const q = c.hote!.secours; expect(inWorld(q.x, q.y, 1)).toBe(true); expect(Math.min(...STATICS.map(s => staticGap(s, q.x, q.y)))).toBeGreaterThan(2);
    // sur le trottoir, à un mètre de la chaussée au moins ; l'ancien point (-96 ; 14) était au milieu des voies (T1360)
    expect([surfaceAt(q.x, q.y), offRoad(q.x, q.y, 1)]).toEqual(['walk', true]); expect(offRoad(-96, 14)).toBe(false);
    for (const k of TOUTES_CABINES) if (k.hote) expect(k.hote.secours).toEqual(q);
    expect(Math.hypot(q.x - c.x, q.y - c.y)).toBeGreaterThan(1000);
  });
  it('la carte mène devant sa porte, face à elle', () => {
    const p = porteDe('pigeon')!; expect(presPorte(p.x, p.y, PIGEON)).toBe(true);
    expect(Math.cos(p.h - Math.atan2(c.y - p.y, c.x - p.x))).toBeGreaterThan(0.99);
  });
});

it('le trottoir des passants est libre : aucun solide de la rue sur leurs lignes', () => {
  expect(rue.sim.solides.some(s => s.tag === 'zone-arbre' && Math.hypot(s.x - ARBRE.x, s.y - ARBRE.y) < 0.1)).toBe(true);
  expect(Math.abs(A.x * V.x + A.y * V.y)).toBeLessThan(1e-6);
  const p = { x: 0, y: 0 };
  for (let s = 0.85; s <= 3.3; s += 0.2) for (let d = -6; d <= 11; d += 0.25) {
    versRue(s, d, p); for (const o of rue.sim.solides) if (o.tag !== 'cabine') expect(staticGap(o, p.x, p.y), `${o.tag} s ${s.toFixed(1)} d ${d}`).toBeGreaterThan(0.05);
    expect(Math.hypot(p.x - c.x, p.y - c.y) - CABINE_R, `cabine s ${s.toFixed(1)} d ${d}`).toBeGreaterThan(0);
  }
});

it('tous les textes du jeu existent en dix langues', () => {
  const T = JEU as unknown as Record<string, Record<string, string>>, cles = Object.keys(T).filter(k => k.startsWith('pigeon'));
  expect(cles.length).toBe(11);
  for (const k of cles) { const v = Object.values(T[k]); expect(v.length, k).toBe(10); for (const x of v) expect(x.trim(), k).not.toBe(''); }
});
