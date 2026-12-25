// Caméra contre une façade et terrasses, étals, grilles solides de la rue Royale (T281).
import { describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { BRAS, brasCamera, dansBoite, dansUnMur, ECART_MUR, glisseMur, type Mur } from '../src/zones/camera-mur';
import { fermerZone, ouvrirZone } from '@shared/world';
import { collideStatics } from '@shared/walker';
import { nomPaquet, ZONES } from '@shared/zones';

const cat = ZONES[0];
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
const brut = await decompresser(deBase64(textes[`../public/zones/${nomPaquet(cat)}`]));
const sim = lirePaquet(brut.slice(), cat).sim;
const lieu = { aire: sim.aire, cat };
const dedans = (x: number, y: number) => sim.aire.some(b => dansBoite(b, x, y)) && !cat.murs!.some(b => dansBoite(b, x, y));
const glisse = (x: number, y: number, yaw: number) => glisseMur(lieu, x, y, Math.cos(yaw), Math.sin(yaw), [0, 0]);
const NORD = Math.PI / 2;

describe('caméra contre une façade', () => {
  it('glisse de côté, dans les deux sens, jusqu\'à l\'écart voulu ; rien au large, rien sur la place, dos au mur', () => {
    // le héros longe un mur vers le nord : la caméra est 6 m derrière lui, à 0,3 ou 0,5 m du bord de l'aire
    for (const [x, y] of [[10.27, 184], [13.98, 250], [-13.5, 250]]) {
      const g = glisse(x, y - 6, NORD), cote = Math.sign(x);
      expect(g[1]).toBeCloseTo(0, 9);
      expect(Math.sign(g[0]), `${x},${y}`).toBe(-cote);
      expect(Math.abs(g[0])).toBeGreaterThan(0.1); expect(Math.abs(g[0])).toBeLessThan(1.3);
      // les deux côtés de la caméra sont alors à ECART_MUR du mur
      for (const s of [-1, 1]) expect(dedans(x + g[0] + s * ECART_MUR, y - 6)).toBe(true);
    }
    // juste après le décrochement du palais (le mur passe de 11,4 à 14,4 m) : glisser ne suffit pas, elle avance aussi
    const c = glisse(13.98, 198, NORD);
    expect(c[0]).toBeLessThan(0); expect(c[1]).toBeGreaterThan(1); expect(c[1]).toBeLessThanOrEqual(3);
    for (const s of [-1, 1]) expect(dedans(13.98 + c[0] + s * ECART_MUR, 198 + c[1])).toBe(true);
    // à la porte, la caméra en deçà reste en place
    expect(glisse(0, 168, NORD)).toEqual([0, 0]);
    expect(glisse(0, 250, NORD)).toEqual([0, 0]);
    // dos à la façade est : la caméra est dans le bâtiment, on ne la tire pas
    expect(glisse(13.9 + 6, 250, Math.PI)).toEqual([0, 0]);
    // loin de toute zone
    expect(glisse(30, 0, NORD)).toEqual([0, 0]);
  });
});

describe('murs, terrasses, étals et grilles sont solides', () => {
  const bloque = (x: number, y: number) => { const b = { x, y, vx: 0, vy: 0, h: 0 }; collideStatics(b); return Math.hypot(b.x - x, b.y - y) > 0.05; };
  it('un corps posé dessus est repoussé, et pas sans la zone (témoin)', () => {
    const choses = sim.solides.filter(s => s.kind === 'box' && ['zone-terrasse', 'zone-kiosque', 'zone-grille'].includes(s.tag as string));
    expect(new Set(choses.map(s => s.tag)).size).toBe(3);
    expect(choses.filter(s => bloque(s.x, s.y))).toEqual([]);
    ouvrirZone(sim, cat.porte);
    try {
      expect(choses.filter(s => !bloque(s.x, s.y))).toEqual([]);
      // les flancs des palais : on s'arrête devant leur face (10,69 m), des deux côtés
      for (const s of [-1, 1]) { const b = { x: s * 10.9, y: 184, vx: 0, vy: 0, h: 0 }; collideStatics(b); expect(Math.abs(b.x)).toBeLessThan(10.69 - 0.4); }
    }
    finally { fermerZone(cat.nom, cat.porte); }
  });
});

describe('terrasses du jardin : la caméra se rapproche au lieu d’y entrer', () => {
  const mur: Mur = { tag: 'zone-terrasse', x: 0, y: -5, hw: 20, hh: 5, z: 4.3 }, jamais = () => false, o: [number, number] = [0, 0];
  const bras = (x: number, y: number, yaw: number, murs: Mur[] = [mur]) => brasCamera(murs, jamais, x, y, Math.cos(yaw), Math.sin(yaw), 6, 2.9, o);
  it('jamais dans le mur, quel que soit le regard ; bras entier au large', () => {
    for (const y of [0.31, 0.5, 1, 2, 4]) for (let k = 0; k < 72; k++) { const a = k / 36 * Math.PI, d = bras(1, y, a); expect(d).toBeGreaterThanOrEqual(BRAS.min); expect(d).toBeLessThanOrEqual(6); expect(dansUnMur([mur], 1 - Math.cos(a) * d + o[0], y - Math.sin(a) * d + o[1]), `y ${y}, regard ${k * 5}°`).toBe(false); }
    expect(bras(0, 12, Math.PI / 2)).toBe(6); expect(Math.hypot(o[0], o[1])).toBe(0); expect(bras(1, 1, -Math.PI / 2)).toBe(6);
  });
  it('le bras varie sans saut quand le joueur s’approche ; un muret ou un arbre ne compte pas', () => {
    let a = bras(0, 9, Math.PI / 2); for (let y = 9; y > 1.2; y -= 0.05) { const b = bras(0, y, Math.PI / 2); expect(Math.abs(b - a)).toBeLessThan(0.3); a = b; }
    expect(bras(0, 1, Math.PI / 2, [{ ...mur, z: 0.7 }])).toBe(6); expect(bras(0, 1, Math.PI / 2, [{ ...mur, tag: 'zone-arbre' }])).toBe(6);
  });
});
