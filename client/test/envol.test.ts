// L'Envol, la statue ailée de lumière de la nuit du festival (shared/envol.ts, decor/envol.ts) : emplacement, foule de jour inchangée,
// emprise solide la nuit seulement, forme (triangles, hauteur, sol), et rien de plus à dessiner.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cerclesEnvol, ENVOL, envolPose, horsEnvol, poserEnvol, sousEnvol } from '@shared/envol';
import { BOUCLES, cerclesFestival, LONGUEUR_ROUTE, longueurBoucle, surBoucle, surRoute } from '@shared/festival';
import { surPiste } from '@shared/playa';
import { BALLOON_SPOTS, CHANTIERS, LANES, laneDist, makeProps, SOLIDS, START_LINE, STATICS, staticGap, surfaceAt } from '@shared/world';
import { makeCrowd, STAGE } from '@shared/concert';
import { addAmbient } from '@shared/ambiance';
import { CAR_SPAWNS } from '@shared/proto';
import { CABINES } from '@shared/passage';
import { makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { foot } from '../src/tuning';
import { envol } from '../src/decor/envol';
import { construireFestival } from '../src/decor/festival';

const C = cerclesEnvol();

describe("l'Envol : emplacement", () => {
  it('trois cercles sur la place pavée, hors de tout solide du décor', () => {
    expect(C.length).toBe(3);
    for (const c of C) {
      for (let a = 0; a < 8; a++) expect(surfaceAt(c.x + Math.cos(a) * c.r, c.y + Math.sin(a) * c.r)).toBe('plaza');
      for (const s of STATICS) expect(staticGap(s, c.x, c.y) - c.r).toBeGreaterThan(2 * WALKER_R + 0.2);
    }
  });
  it('hors des voies, du concert, des ballons, des départs, des chantiers et des cabines', () => {
    for (const c of C) {
      for (const l of LANES) expect(laneDist(l, c.x, c.y) - c.r).toBeGreaterThan(2.5);
      expect(Math.hypot(c.x - STAGE.x, c.y - STAGE.y)).toBeGreaterThan(25);
      for (const [x, y] of BALLOON_SPOTS) expect(Math.hypot(c.x - x, c.y - y)).toBeGreaterThan(c.r + 4);
      for (const s of CAR_SPAWNS) expect(Math.hypot(c.x - s[0], c.y - s[1])).toBeGreaterThan(c.r + 5);
      expect(Math.abs(c.y - START_LINE.y) > c.r + 3 || c.x < START_LINE.x0 - 2 || c.x > START_LINE.x1 + 2).toBe(true);
      for (const [x0, x1, y0, y1] of CHANTIERS) expect(c.x + c.r < x0 - 1 || c.x - c.r > x1 + 1 || c.y + c.r < y0 - 1 || c.y - c.r > y1 + 1).toBe(true);
      for (const k of CABINES) expect(Math.hypot(c.x - k.x, c.y - k.y)).toBeGreaterThan(15);
      for (const q of cerclesFestival()) expect(Math.hypot(c.x - q.x, c.y - q.y) - c.r - q.r).toBeGreaterThan(5);
    }
  });
  it('ni sur la boucle des vélos, ni sur la piste des éléphants, ni sur le chemin des allumeurs', () => {
    let velos = Infinity, allumeurs = Infinity;
    for (let b = 0; b < BOUCLES.length; b++) for (let s = 0; s < longueurBoucle(b); s += 0.5) { const p = surBoucle(b, s); for (const c of C) velos = Math.min(velos, Math.hypot(p.x - c.x, p.y - c.y) - c.r); }
    for (let s = 0; s <= LONGUEUR_ROUTE; s += 0.5) { const p = surRoute(s); for (const c of C) allumeurs = Math.min(allumeurs, Math.hypot(p.x - c.x, p.y - c.y) - c.r); }
    expect(velos).toBeGreaterThan(3);
    expect(allumeurs).toBeGreaterThan(3);
    for (const c of C) for (let a = 0; a < 16; a++) expect(surPiste(c.x + Math.cos(a / 16 * 2 * Math.PI) * c.r, c.y + Math.sin(a / 16 * 2 * Math.PI) * c.r)).toBe(false);
  });
});

describe("l'Envol : la nuit seulement", () => {
  it('la foule de jour est la même, avant comme après dix nuits', () => {
    const avant = addAmbient(makeCrowd(), makeProps());
    for (let k = 0; k < 10; k++) { poserEnvol(true); poserEnvol(false); }
    const apres = addAmbient(makeCrowd(), makeProps());
    expect(Array.from(apres.hx)).toEqual(Array.from(avant.hx));
    expect(Array.from(apres.hy)).toEqual(Array.from(avant.hy));
    // hors des pièces lues par la foule de jour
    expect(cerclesFestival().some(q => Math.hypot(q.x - ENVOL.x, q.y - ENVOL.y) < 1)).toBe(false);
  });
  it('dix allers-retours jour et nuit ne laissent rien ; la nuit, trois solides à la hauteur de la traîne', () => {
    const n0 = STATICS.length, s0 = SOLIDS.length;
    for (let k = 0; k < 10; k++) {
      poserEnvol(true); poserEnvol(true);
      expect(envolPose()).toBe(true);
      expect(STATICS.filter(s => s.tag === 'envol').length).toBe(3);
      expect(SOLIDS.filter(s => s.tag === 'envol').every(s => s.z === ENVOL.z)).toBe(true);
      poserEnvol(false); poserEnvol(false);
    }
    expect(STATICS.length).toBe(n0); expect(SOLIDS.length).toBe(s0); expect(envolPose()).toBe(false);
  });
  it('on la contourne à pied sans y entrer', () => {
    const w = makeWalker(ENVOL.x - 9, ENVOL.y, 0); let pire = Infinity;
    poserEnvol(true);
    try { for (let i = 0; i < 400; i++) { stepWalker(w, 1, 0, foot, [], 1 / 60); for (const c of C) pire = Math.min(pire, Math.hypot(w.x - c.x, w.y - c.y) - c.r - WALKER_R); } }
    finally { poserEnvol(false); }
    expect(pire).toBeGreaterThan(-0.05);
    expect(w.x).toBeGreaterThan(ENVOL.x);   // passé de l'autre côté
  });
  it("qui est dans l'emprise à son arrivée en sort par le bord, hors des trois cercles", () => {
    const o = { x: 0, y: 0 };
    for (let i = 0; i < 400; i++) {
      const x = ENVOL.x + (i % 20 - 10) * 0.4, y = ENVOL.y + (Math.floor(i / 20) - 10) * 0.4, dedans = C.some(c => Math.hypot(x - c.x, y - c.y) < c.r + WALKER_R);
      expect(horsEnvol(x, y, WALKER_R, o)).toBe(dedans);
      for (const c of C) expect(Math.hypot(o.x - c.x, o.y - c.y)).toBeGreaterThanOrEqual(c.r + WALKER_R);
      if (dedans) expect(Math.hypot(o.x - x, o.y - y)).toBeLessThan(2.5);
    }
    expect(sousEnvol(ENVOL.x + 4, ENVOL.y)).toBe(true); expect(sousEnvol(ENVOL.x + 5, ENVOL.y)).toBe(false);
  });
});

const triangles = (g: THREE.BufferGeometry) => g.attributes.position.count / 3;
describe("l'Envol : la forme", () => {
  const { corps, lum } = envol();
  it('au plus 2 300 triangles, le plus haut entre 9,5 et 10,5 m, rien à plus de 2 cm sous le sol', () => {
    expect(triangles(corps) + triangles(lum)).toBeLessThanOrEqual(2300);
    for (const g of [corps, lum]) { g.computeBoundingBox(); expect(g.boundingBox!.min.y).toBeGreaterThan(-0.02); }
    expect(corps.boundingBox!.max.y).toBeGreaterThan(9.5); expect(corps.boundingBox!.max.y).toBeLessThan(10.5);
  });
  it('mêmes attributs que les autres pièces (tôle : couleur RVB ; fentes : RVBA), une seule famille de couleurs chaudes', () => {
    expect(Object.keys(corps.attributes).sort()).toEqual(['color', 'normal', 'position']);
    expect(Object.keys(lum.attributes).sort()).toEqual(['color', 'normal', 'position']);
    expect(corps.attributes.color.itemSize).toBe(3); expect(lum.attributes.color.itemSize).toBe(4);
    const c = lum.attributes.color.array;
    // ni bleu, ni rose, ni blanc pur : rouge ≥ vert ≥ bleu, et du bleu toujours bien en dessous du rouge
    for (let i = 0; i < c.length; i += 4) { expect(c[i]).toBeGreaterThanOrEqual(c[i + 1]); expect(c[i + 1]).toBeGreaterThanOrEqual(c[i + 2]); expect(c[i + 2]).toBeLessThan(0.5 * c[i]); }
    const t = corps.attributes.color.array; for (let i = 0; i < t.length; i++) expect(t[i]).toBeLessThan(0.1);   // tôle presque noire
  });
  it('la tôle reste visible entre les fentes', () => {
    const aire = (g: THREE.BufferGeometry) => { const p = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let s = 0;
      for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); s += b.cross(c).length() / 2; } return s; };
    const part = aire(lum) / aire(corps);
    expect(part).toBeGreaterThan(0.2); expect(part).toBeLessThan(0.55);
  });
});

describe("l'Envol : rien de plus à dessiner", () => {
  it('dans les maillages fixes du festival, mêmes objets qu\'avant', () => {
    const gen = construireFestival(); let r = gen.next(); while (!r.done) r = gen.next();
    expect(r.value.objets.map(o => o.name)).toEqual(['festival-corps', 'festival-lumieres', 'festival-tentacules', 'festival-feux', 'festival-manege']);
  });
});
