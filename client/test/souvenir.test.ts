// T481 : le lieu retenu en solo (jeu/lieu-memoire.ts) : valeur abîmée, hors carte, dans un obstacle, zone absente, écriture espacée.
import { describe, expect, it } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { Carnet, decoderLieu, encoderLieu, PERIODE, placeLibre, RETENUE, zoneAbsente } from '../src/jeu/lieu-memoire';
import { collideStatics, WALKER_R } from '@shared/walker';
import { makeCar } from '@shared/car';
import { boiteAire, dansAire, nomPaquet, rangEn, ZONES } from '@shared/zones';
import { fermerZone, ouvrirZone, STATICS, WORLD as PLACE } from '@shared/world';

const libre = (x: number, y: number) => { const s = { x, y, h: 0, vx: 0, vy: 0 }; collideStatics(s); return Math.hypot(s.x - x, s.y - y) < 0.02; };

describe('T481 : lecture du souvenir', () => {
  it('revient tel qu\'écrit, au centimètre', () => {
    expect(decoderLieu(encoderLieu({ x: 12.345, y: -40.001, h: 1.571 }))).toEqual({ x: 12.35, y: -40, h: 1.57 });
  });
  it('une valeur abîmée ne donne rien', () => {
    for (const t of [null, '', 'xx', 'null', '12', '{}', '{"v":2,"x":1,"y":1,"h":0}', '{"v":1,"x":"1","y":1,"h":0}', '{"v":1,"x":1,"y":null,"h":0}',
      '{"v":1,"x":1e999,"y":0,"h":0}', '{"v":1,"x":90000,"y":0,"h":0}', '{"v":1,"x":1,"y":1}']) expect(decoderLieu(t), String(t)).toBeNull();
  });
});
describe('T481 : place libre', () => {
  it('un point libre de la place est gardé', () => {
    expect(libre(30, -40)).toBe(true);
    expect(placeLibre({ x: 30, y: -40, h: 2 }, [])).toEqual({ x: 30, y: -40, h: 2 });
  });
  it('dans un obstacle (l\'obélisque, chaque rond du décor) : dégagé au plus près', () => {
    expect(libre(0, 0)).toBe(false);
    const ronds = STATICS.filter(s => s.kind === 'circle' && dansAire(s.x, s.y, 3)).slice(0, 20);
    expect(ronds.length).toBeGreaterThan(5);
    for (const c of [{ x: 0, y: 0 }, ...ronds]) {
      const p = placeLibre({ x: c.x, y: c.y, h: 0 }, [])!;
      expect(p).not.toBeNull(); expect(libre(p.x, p.y)).toBe(true); expect(dansAire(p.x, p.y, WALKER_R)).toBe(true);
      expect(Math.hypot(p.x - c.x, p.y - c.y)).toBeLessThanOrEqual(16);
    }
  });
  it('sous une voiture : à côté d\'elle', () => {
    const car = makeCar(30, -40, 0);
    const p = placeLibre({ x: 30, y: -40, h: 0 }, [car])!;
    expect(Math.hypot(p.x - 30, p.y + 40)).toBeGreaterThan(1);
  });
  it('au bord : rentré ; hors carte : départ habituel', () => {
    const p = placeLibre({ x: PLACE.halfW + 1, y: -40, h: 0 }, []);
    if (rangEn(PLACE.halfW + 1, -40, -1) < 0) expect(p!.x).toBeLessThanOrEqual(PLACE.halfW - WALKER_R);
    expect(placeLibre({ x: 2000, y: 2000, h: 0 }, [])).toBeNull();
  });
  it('dans une zone : rien tant qu\'elle n\'est pas ouverte, puis le lieu même', () => {
    for (const cat of ZONES) {
      const aire = cat.aire.map(boiteAire), b = aire.reduce((m, c) => (c.hw * c.hh > m.hw * m.hh ? c : m));
      const l = { x: b.x, y: b.y, h: 0 };
      if (dansAire(l.x, l.y)) continue;
      expect(zoneAbsente(l), cat.nom).toBe(true); expect(placeLibre(l, []), cat.nom).toBeNull();
      ouvrirZone({ nom: cat.nom, aire, solides: [], trottoirs: [] }, cat.porte);
      try { expect(zoneAbsente(l), cat.nom).toBe(false); expect(placeLibre(l, []), cat.nom).toEqual(l); } finally { fermerZone(cat.nom, cat.porte); }
    }
  });
});
describe('T481 : bassins', () => {
  it('nulle part au-dessus de l\'eau des Tuileries on n\'est reposé dans l\'eau (sorti au bord, ou départ habituel)', async () => {
    const Z = ZONES.find(z => z.nom === 'tuileries')!, texte = readFileSync(`public/zones/${nomPaquet(Z)}`, 'utf8');
    const p = lirePaquet(await decompresser(deBase64(texte)), Z, texte.length);
    // les triangles d'eau du paquet, dans le repère de la simulation (y = -z du rendu)
    const tris = p.mailles.filter(m => m.mat === 'z-eau').flatMap(m => Array.from({ length: m.idx.length / 3 }, (_, i) =>
      [0, 1, 2].map(j => [m.att.position.a[m.idx[3 * i + j] * 3], -m.att.position.a[m.idx[3 * i + j] * 3 + 2]])));
    const eau = (x: number, y: number) => tris.some(t => { const s = t.map(([ax, ay], i) => { const [bx, by] = t[(i + 1) % 3]; return (bx - ax) * (y - ay) - (by - ay) * (x - ax); }); return s.every(v => v >= 0) || s.every(v => v <= 0); });
    ouvrirZone(p.sim, Z.porte);
    try {
      let n = 0, sortis = 0;
      for (let x = 160; x < 590; x += 3) for (let y = -90; y < 90; y += 3) if (eau(x, y)) {
        n++; const q = placeLibre({ x, y, h: 0 }, []);
        if (q) { sortis++; expect(eau(q.x, q.y), `${x}, ${y}`).toBe(false); }
      }
      expect(n).toBeGreaterThan(100); expect(sortis).toBeGreaterThan(0);
    } finally { fermerZone(Z.nom, Z.porte); }
  });
});
describe('T481 : écriture', () => {
  it('espacée, puis immédiate quand la page s\'en va ; rien de neuf, rien d\'écrit', () => {
    const c = new Carnet();
    expect(c.vider()).toBeNull();
    let n = 0; for (let i = 0; i < 60 * 10 * PERIODE; i++) if (c.noter(1 / 60, i / 100, 0, 0, false)) n++;
    expect(n).toBeGreaterThanOrEqual(9); expect(n).toBeLessThanOrEqual(10);
    c.noter(1 / 60, 50, 1, 0, false);
    expect(decoderLieu(c.vider())).toEqual({ x: 50, y: 1, h: 0 });
    expect(c.vider()).toBeNull();
  });
  it('pendant un passage ou dans un autre monde, le dernier lieu de Paris reste', () => {
    const c = new Carnet(); c.noter(0, 5, 6, 1, false); c.noter(0, 40, 40, 2, true);
    expect(decoderLieu(c.vider())).toEqual({ x: 5, y: 6, h: 1 });
  });
  it('après un repli subi, le souvenir n\'est remplacé qu\'une fois le joueur parti plus loin', () => {
    const c = new Carnet({ x: 0, y: -20, h: 0 });
    expect(c.noter(PERIODE, 0, -20, 0, false)).toBeNull();
    expect(c.noter(PERIODE, RETENUE - 1, -20, 0, false)).toBeNull();
    expect(c.vider()).toBeNull();
    expect(c.noter(PERIODE, RETENUE + 1, -20, 0, false)).not.toBeNull();
  });
});
