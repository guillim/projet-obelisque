// Caméra contre une façade et terrasses, étals, grilles solides de la rue Royale (T281).
import { describe, expect, it } from 'vitest';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { dansBoite, dansUnMur, ECART_MUR, glisseMur, PRES_MIN, suivi, TAGS_MUR, tenirCamera, type Mur } from '../src/zones/camera-mur';
import { dehors, immeuble } from '../src/decor/devant';
import { fermerZone, ouvrirZone } from '@shared/world';
import { collideStatics } from '@shared/walker';
import { nomPaquet, ZONES } from '@shared/zones';
import { foot } from '../src/tuning';

const cat = ZONES[0];
const textes = import.meta.glob<string>('../public/zones/*.txt', { query: '?raw', import: 'default', eager: true });
const brut = await decompresser(deBase64(textes[`../public/zones/${nomPaquet(cat)}`]));
const sim = lirePaquet(brut.slice(), cat).sim;
// T556 : terrasses, étals et grilles sont dans le lieu de la place de la Madeleine
const catPlace = ZONES.find(z => z.nom === 'madeleine')!, place = lirePaquet(await decompresser(deBase64(textes[`../public/zones/${nomPaquet(catPlace)}`])), catPlace).sim;
const lieu = { aire: sim.aire, cat };
const dedans = (x: number, y: number) => sim.aire.some(b => dansBoite(b, x, y)) && !cat.murs!.some(b => dansBoite(b, x, y));
const glisse = (x: number, y: number, yaw: number) => glisseMur(lieu, x, y, Math.cos(yaw), Math.sin(yaw), [0, 0]);
const NORD = Math.PI / 2;

describe('caméra contre une façade', () => {
  it('glisse de côté, dans les deux sens, jusqu\'à l\'écart voulu ; rien au large, rien sur la place, dos au mur', () => {
    // le héros longe un mur vers le nord : la caméra est foot.camDist derrière lui, à 0,3 ou 0,5 m du bord de l'aire
    for (const [x, y] of [[10.27, 184], [13.98, 250], [-13.5, 250]]) {
      const g = glisse(x, y - foot.camDist, NORD), cote = Math.sign(x);
      expect(g[1]).toBeCloseTo(0, 9);
      expect(Math.sign(g[0]), `${x},${y}`).toBe(-cote);
      expect(Math.abs(g[0])).toBeGreaterThan(0.1); expect(Math.abs(g[0])).toBeLessThan(1.3);
      // les deux côtés de la caméra sont alors à ECART_MUR du mur
      for (const s of [-1, 1]) expect(dedans(x + g[0] + s * ECART_MUR, y - foot.camDist)).toBe(true);
    }
    // juste après un décrochement de façade : glisser ne suffit pas, elle avance aussi
    const c = glisse(-13.5, 201.5 - foot.camDist, NORD);
    expect(c[0]).toBeGreaterThan(0.3); expect(c[1]).toBeGreaterThan(0.3); expect(c[1]).toBeLessThanOrEqual(foot.camDist - PRES_MIN);
    for (const s of [-1, 1]) expect(dedans(-13.5 + c[0] + s * ECART_MUR, 201.5 - foot.camDist + c[1])).toBe(true);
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
    const choses = place.solides.filter(s => s.kind === 'box' && ['zone-terrasse', 'zone-kiosque', 'zone-grille'].includes(s.tag as string));
    expect(new Set(choses.map(s => s.tag)).size).toBe(3);
    expect(choses.filter(s => bloque(s.x, s.y))).toEqual([]);
    ouvrirZone(sim, cat.porte); ouvrirZone(place, catPlace.porte);
    try {
      expect(choses.filter(s => !bloque(s.x, s.y))).toEqual([]);
      // les flancs des palais : on s'arrête devant leur face (10,69 m), des deux côtés
      for (const s of [-1, 1]) { const b = { x: s * 10.9, y: 184, vx: 0, vy: 0, h: 0 }; collideStatics(b); expect(Math.abs(b.x)).toBeLessThan(10.69 - 0.4); }
    }
    finally { fermerZone(catPlace.nom, catPlace.porte); fermerZone(cat.nom, cat.porte); }
  });
});

describe('terrasses du jardin : la caméra longe le mur et monte au lieu d’y entrer (T573)', () => {
  const mur: Mur = { tag: 'zone-terrasse', x: 0, y: -5, hw: 20, hh: 5, z: 4.3 }, aire = [{ x: 0, y: 0, hw: 100, hh: 100 }];
  const pose = (x: number, y: number, yaw: number, murs: Mur[] = [mur], m = suivi(), dt = 1) => { const cx = Math.cos(yaw), cy = Math.sin(yaw), c = { x: x - cx * 6, y: 2.9, z: -(y - cy * 6) }, v = { x: x + cx * 2, y: 1.5, z: -(y + cy * 2) };
    const tenue = tenirCamera(m, murs, TAGS_MUR, aire, false, c, v, x, y, cx, cy, dt); return { tenue, x: c.x, y: -c.z, z: c.y, recul: Math.hypot(c.x - x, -c.z - y), loin: Math.hypot(c.x - x, -c.z - y, c.y - 1.1), vise: v }; };
  it('jamais dans le mur ni collée au joueur, quel que soit le regard ; à sa place au large', () => {
    for (const y of [0.31, 0.5, 1, 2, 4]) for (let k = 0; k < 72; k++) { const p = pose(1, y, k / 36 * Math.PI); expect(p.loin, `y ${y}, regard ${k * 5}°`).toBeGreaterThan(2.6); expect(dansUnMur([mur], p.x, p.y), `y ${y}, regard ${k * 5}°`).toBe(false); }
    for (const p of [pose(0, 12, Math.PI / 2), pose(1, 1, -Math.PI / 2)]) { expect(p.tenue).toBe(false); expect(p.recul).toBeCloseTo(6, 9); expect(p.z).toBe(2.9); }
    // dos au mur : au-dessus de lui, le regard vers le bas
    const p = pose(0, 0.4, Math.PI / 2); expect(p.recul).toBeLessThan(0.5); expect(p.z).toBeGreaterThan(3.7); expect(p.vise.y).toBeLessThan(1);
  });
  it('elle monte sans saut quand le joueur recule vers le mur ; un muret ou un arbre ne compte pas', () => {
    let a = pose(0, 9, Math.PI / 2); for (let y = 9; y > 0.4; y -= 0.05) { const b = pose(0, y, Math.PI / 2); expect(Math.hypot(b.recul - a.recul, b.z - a.z)).toBeLessThan(0.3); a = b; }
    expect(pose(0, 1, Math.PI / 2, [{ ...mur, z: 0.7 }]).tenue).toBe(false); expect(pose(0, 1, Math.PI / 2, [{ ...mur, tag: 'zone-arbre' }]).tenue).toBe(false);
  });
  it('le mur disparu (lieu refermé), elle reprend sa place en douceur, puis rien ne la tient', () => {
    const m = suivi(); let a = pose(0, 0.4, Math.PI / 2, [mur], m), n = 0; expect(a.tenue).toBe(true);
    for (; a.tenue && n < 200; n++) { const b = pose(0, 0.4, Math.PI / 2, [], m, 1 / 60); expect(Math.abs(b.recul - a.recul)).toBeLessThan(0.3); a = b; }
    expect(a.recul).toBeCloseTo(6, 9); expect(n).toBeLessThan(120);
  });
});

// T421 : dos à une façade la caméra reste à sa distance, dans l'immeuble, et l'immeuble s'ouvre en entier
describe('dos à une façade', () => {
  const pose = (x: number, y: number) => { const g = glisse(x - foot.camDist, y, 0), c = { x: x - foot.camDist + g[0], y: y + g[1], z: foot.camHeight }, s = { x, y, z: 0 };
    return { recul: Math.hypot(c.x - x, c.y - y), ouvert: immeuble(c, s, false) }; };
  it('la caméra ne s\'approche pas à moins de PRES_MIN, et tout s\'ouvre ; au milieu de la rue, non', () => {
    ouvrirZone(sim, cat.porte);
    try {
      for (const [x, y] of [[-9.8, 175.6], [-13.3, 325.6]]) { const p = pose(x, y); expect(p.recul, `${x},${y}`).toBeGreaterThanOrEqual(PRES_MIN); expect(p.ouvert, `${x},${y}`).toBe(true); }
      expect(pose(0, 250).ouvert).toBe(false);
      // la caméra au bord de l'aire : ouvert dès 0,1 m dehors, refermé à 0,35 m dedans ; ±0,2 m autour du seuil ne bascule pas
      const a = (x: number, tenu: boolean) => immeuble({ x, y: 325.6, z: foot.camHeight }, { x: x + foot.camDist, y: 325.6, z: 0 }, tenu);
      let bord = -10; while (!a(bord, false)) bord -= 0.01;
      expect(bord).toBeLessThan(-10.5); expect(a(bord + 0.2, true)).toBe(true); expect(a(bord + 0.4, true)).toBe(true); expect(a(bord + 0.2, false)).toBe(false); expect(a(bord + 0.5, true)).toBe(false);
      // T425 : sur la place aussi (piles des arcades), et pas dans le jardin, bordé d'arbres
      expect(dehors({ x: 0, y: -180, z: 2.35 }, { x: 0, y: -168, z: 0 }, false)).toBe(true); expect(immeuble({ x: 0, y: -180, z: 2.35 }, { x: 0, y: -168, z: 0 }, false)).toBe(true);
      // du ballon, non
      expect(immeuble({ x: 0, y: -180, z: 14 }, { x: 0, y: -168, z: 0 }, false)).toBe(false);
    } finally { fermerZone(cat.nom, cat.porte); }
  });
});

// T160 : à l'encoche entre deux boîtes de l'aire, les deux côtés de la caméra peuvent être dans l'aire et pas elle
describe('encoche entre deux boîtes', () => {
  it('la caméra elle-même est dans l\'aire, pas seulement ses deux côtés', () => {
    // couloir vers le nord fendu par un poteau mince ; la caméra juste dessus
    const z = { aire: [{ x: 0, y: 0, hw: 3, hh: 10 }], cat: { x: 0, y: -50, nx: 0, ny: 1, murs: [{ x: 0, y: 0, hw: 0.1, hh: 0.3 }] } };
    const g = glisseMur(z, 0, 0, 0, 1, [0, 0]);
    expect(Math.abs(g[0])).toBeGreaterThan(0.1); expect(Math.abs(g[0])).toBeLessThan(0.3);
    expect(glisseMur({ ...z, cat: { ...z.cat, murs: [] } }, 0, 0, 0, 1, [0, 0])).toEqual([0, 0]);
  });
});
