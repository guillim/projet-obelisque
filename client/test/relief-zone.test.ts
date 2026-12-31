// T1240 (repris du T630 d'OrqueStoique21) : relief par lieu (shared/relief.ts). Une colline de 40 m dans une zone factice : lue dans
// le paquet, posée à l'ouverture, gravie sans saut, retirée à la fermeture sans rien laisser ; le ruban du Grand Prix et les buttes
// du stade de Noël passent toujours avant elle.
import { afterEach, describe, expect, it } from 'vitest';
import { AIRES, boiteAire, zoneOuverte, type ZoneSim } from '@shared/zones';
import { fermerZone, groundAt, ouvrirZone, poserRelief, poserRuban, reliefEn, SOLIDS, STATICS } from '@shared/world';
import { RELIEFS, reliefDeGrille, type ReliefGrille } from '@shared/relief';
import { makeWalker, stepWalker } from '@shared/walker';
import { foot } from '../src/tuning';
import { lirePaquet } from '../src/zones/paquet';

const NOM = 'colline-essai', CX = 300, CY = 0, PAS = 1, DEMI = 100, N = 2 * DEMI / PAS + 1, R = 90, HAUT = 40;
/** Colline en cosinus de 40 m au centre, 90 m de rayon (pente 0,7 au plus), nulle au bord de la grille ; z en centimètres. */
const cloche = (u: number, v: number) => { const r = Math.hypot(u, v); return r >= R ? 0 : HAUT * (0.5 + 0.5 * Math.cos(Math.PI * r / R)); };
const PENTE = HAUT * Math.PI / (2 * R);
function colline(cap = 0): ReliefGrille {
  const z: number[] = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) z.push(Math.round(100 * cloche(i * PAS - DEMI, j * PAS - DEMI)));
  const a = cap * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);   // origine telle que le centre de la grille tombe sur (CX, CY)
  return { x0: CX - (DEMI * c - DEMI * s), y0: CY - (DEMI * s + DEMI * c), pas: PAS, nx: N, ny: N, cap, z };
}
const zone = (relief?: ReliefGrille): ZoneSim => ({ nom: NOM, pietons: true, aire: [boiteAire([CX, CY, DEMI, DEMI])], solides: [], trottoirs: [], ...relief && { relief } });
/** Points témoins sur la place et au bord du mur est (l'ouverture d'une zone ne les touche pas) ; et dans la zone. */
const PLACE: [number, number][] = [[0, 0], [30, -40], [-60, 80], [105, 10]], ZONE: [number, number][] = [[CX, CY], [CX + 30, CY - 10], [CX - 55, CY + 50]];
const sol = (l: [number, number][]) => l.map(([x, y]) => groundAt(x, y));

afterEach(() => { if (zoneOuverte(NOM)) fermerZone(NOM, -2); poserRelief(null); poserRuban(0); });

describe('relief par zone (T1240)', () => {
  it('sans relief : la liste reste vide et la place ne bouge pas', () => {
    const avant = sol(PLACE);
    ouvrirZone(zone(), -2); expect(RELIEFS.length).toBe(0); expect(sol(PLACE)).toEqual(avant);
  });
  it('la colline est posée à l’ouverture et lue en bilinéaire ; refermée, rien ne reste', () => {
    const avant = [...sol(PLACE), ...sol(ZONE)], nS = STATICS.length, nV = SOLIDS.length, nA = AIRES.length;
    ouvrirZone(zone(), -2); const platZone = sol(ZONE); fermerZone(NOM, -2);   // la même zone sans relief, pour comparer
    ouvrirZone(zone(colline()), -2);
    expect(groundAt(CX, CY)).toBeCloseTo(HAUT, 2); expect(reliefEn(CX, CY)).toBeCloseTo(HAUT, 2);
    expect(groundAt(CX + 0.5, CY)).toBeCloseTo((groundAt(CX, CY) + groundAt(CX + 1, CY)) / 2, 6);   // bilinéaire entre deux sommets
    expect(sol(PLACE)).toEqual(avant.slice(0, PLACE.length)); expect(reliefEn(0, 0)).toBe(0);   // la place ne bouge pas
    expect(sol(ZONE).every((z, k) => z > platZone[k])).toBe(true);
    fermerZone(NOM, -2);
    expect(RELIEFS.length).toBe(0); expect([...sol(PLACE), ...sol(ZONE)]).toEqual(avant);
    expect([STATICS.length, SOLIDS.length, AIRES.length]).toEqual([nS, nV, nA]);
  });
  it('une grille tournée garde la même colline autour du même centre', () => {
    for (const cap of [30, 115.8, -90]) {
      const r = reliefDeGrille('t', colline(cap));
      expect(r.dedans(CX, CY)).toBe(true); expect(r.f(CX, CY)).toBeCloseTo(HAUT, 2);
      expect(r.f(CX + 20, CY - 15)).toBeCloseTo(cloche(20, -15), 1);   // la cloche est ronde : même valeur quel que soit le cap
      expect(r.dedans(CX + 150, CY + 150)).toBe(false);
    }
  });
  it('on gravit la colline et on la redescend sans saut : la hauteur suit la pente, à 5 mm près par pas', () => {
    ouvrirZone(zone(colline()), -2);
    const w = makeWalker(CX - 95, CY, 0); let x0 = w.x, y0 = w.y, z0 = groundAt(w.x, w.y), ecart = 0, haut = 0;
    for (let k = 0; k < 60 * 60 && w.x < CX + 95; k++) {
      stepWalker(w, 1, 0, foot, [], 1 / 60);
      const z = groundAt(w.x, w.y), d = Math.hypot(w.x - x0, w.y - y0);
      ecart = Math.max(ecart, Math.abs(z - z0) - PENTE * d); haut = Math.max(haut, z); x0 = w.x; y0 = w.y; z0 = z;
    }
    expect(w.x).toBeGreaterThan(CX + 90);   // la marche reste en deux dimensions : la pente ne l'arrête pas
    expect(haut).toBeGreaterThan(HAUT - 0.5); expect(ecart).toBeLessThan(0.005);
  });
  it('les buttes du stade passent avant le relief d’un lieu, quel que soit l’ordre', () => {
    const f = (x: number, y: number) => 0.5 + 0.01 * x + 0.02 * y, avant = sol(PLACE), mur = groundAt(106.5, 0);
    for (const stadeDabord of [true, false]) {
      if (stadeDabord) poserRelief(f);
      ouvrirZone(zone(colline()), -2); poserRelief(f);
      expect(groundAt(CX, CY)).toBe(f(CX, CY)); expect(reliefEn(CX, CY)).toBe(f(CX, CY));
      expect(groundAt(106.5, 0)).toBe(mur); expect(sol(PLACE)).toEqual(avant); expect(reliefEn(105, 10)).toBe(0);
      poserRelief(null); expect(groundAt(CX, CY)).toBeCloseTo(HAUT, 2);
      fermerZone(NOM, -2); expect(sol(PLACE)).toEqual(avant);
    }
  });
  it('le ruban du Grand Prix passe avant le relief d’un lieu, à l’ouest de x = -440 seulement', () => {
    const plat = (x0: number): ReliefGrille => ({ x0, y0: -10, pas: 20, nx: 2, ny: 2, cap: 0, z: [700, 700, 700, 700] });
    ouvrirZone(zone(plat(-450)), -2); expect(groundAt(-445, 0)).toBe(7); expect(groundAt(-435, 0)).toBe(7);
    poserRuban(0.11); expect(groundAt(-445, 0)).toBe(0.11); expect(groundAt(-435, 0)).toBe(7);
    poserRuban(0); expect(groundAt(-445, 0)).toBe(7);
  });
  it('le relief écrit dans un paquet arrive jusqu’au sol ; abîmé, le paquet est refusé à la lecture', () => {
    const lire = (relief?: unknown) => {
      const js = new TextEncoder().encode(JSON.stringify({ v: 2, nom: NOM, version: 1, source: '', vie: {}, tex: [], mats: [], mailles: [],
        sim: { aire: [[CX, CY, DEMI, DEMI]], solides: [], trottoirs: [], ...relief !== undefined && { relief } } }));
      const brut = new Uint8Array(8 + js.length); brut.set([0x5a, 0x4f, 0x4e, 0x31]); new DataView(brut.buffer).setUint32(4, js.length, true); brut.set(js, 8);
      return lirePaquet(brut, { nom: NOM, version: 1, pietons: true }).sim;
    };
    expect(lire().relief).toBeUndefined();
    ouvrirZone(lire(colline()), -2); expect(groundAt(CX, CY)).toBeCloseTo(HAUT, 2);
    const g = colline();
    for (const faux of [{ ...g, z: g.z.slice(1) }, { ...g, z: g.z.map((h, i) => (i === 7 ? null : h)) }, { ...g, pas: 0 }, { ...g, nx: 1.5 }, { ...g, cap: 'nord' }]) expect(() => lire(faux)).toThrow(/relief/);
  });
  it('une grille abîmée est refusée avant que rien ne soit posé', () => {
    const nS = STATICS.length, g = colline(); g.z = g.z.slice(1);
    expect(() => ouvrirZone(zone(g), -2)).toThrow(/relief/);
    expect(zoneOuverte(NOM)).toBe(false); expect(RELIEFS.length).toBe(0); expect(STATICS.length).toBe(nS);
  });
});
