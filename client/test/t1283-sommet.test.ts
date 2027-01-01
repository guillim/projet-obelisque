// T1283 : ce que l'Étoile montre du haut de l'Arc. Le moteur (`hauteur.ts`) : seuils avec retour, levée continue, repères du lointain vus sous
// leur vraie direction. Le paquet : la terrasse dessinée là où la règle (`shared/arc.ts`) la met, des replats fermés, rien de neuf au sol.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ARC, ESCALIER, OBSTACLES, REPLATS, SAC, TERRASSE } from '@shared/arc';
import { auDessus, dansBoite, etatHaut, leveeDe, MARGE, reglerHaut, type Haut } from '../src/zones/hauteur';
import { horsChamp } from '../src/zones/inst';
import { placeArc } from './arc-place';
// @ts-expect-error module JavaScript sans types
import { charger, controler, preparer } from './lieu/index.mjs';
// @ts-expect-error module JavaScript sans types
import { aHauteur } from './lieu/regles.mjs';

type V = [number, number, number];
interface Piece { nom: string; haut?: Haut; modele?: boolean; att: { position: { a: Float32Array } }; idx: Uint16Array | Uint32Array }
interface Lot { nom: string; modele: string; haut?: Haut; poses: Float32Array }
let mailles: Piece[], inst: Lot[], lieu: { cat: unknown; paquet: { mailles: Piece[]; inst: Lot[] } };
/** Triangles d'une pièce, repère de l'Arc (x est, y nord, z). */
const tris = (re: RegExp, m = mailles): [V, V, V][] => m.filter(q => re.test(q.nom)).flatMap(q => {
  const p = q.att.position.a, s = [...q.idx].map(i => [p[i * 3] - ARC.x, -p[i * 3 + 2] - ARC.y, p[i * 3 + 1]] as V); return s.flatMap((_, i) => i % 3 ? [] : [[s[i], s[i + 1], s[i + 2]] as [V, V, V]]);
});
/** Hauteurs des faces tournées vers le ciel au-dessus d'un point. */
const dessus = (T: [V, V, V][], x: number, y: number): number[] => T.flatMap(([a, b, c]) => {
  const d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (d < 1e-7) return [];
  const u = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / d, v = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / d;
  return u < 0 || v < 0 || u + v > 1 ? [] : [a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2])];
});
beforeAll(async () => { lieu = await charger('etoile'); ({ mailles, inst } = lieu.paquet); });

describe('T1283, le moteur : selon la hauteur de la caméra', () => {
  const vu = (h: Haut, zs: number[], x = 0, y = 0) => { const e = etatHaut(), m = new THREE.Matrix4().elements; return zs.map(z => reglerHaut(h, e, m, x, y, z)); };
  it('un seuil ne clignote pas : ± 0,2 m autour de lui, un seul changement', () => {
    const zs = Array.from({ length: 40 }, (_, i) => 12 + (i % 2 ? 0.2 : -0.2)), r = vu({ dessus: 12 }, zs); expect(r[0]).toBe(false); expect(r.slice(1).every(Boolean)).toBe(true);
    expect(auDessus(12 - MARGE + 0.01, 12, true)).toBe(true); expect(auDessus(12 - MARGE - 0.01, 12, true)).toBe(false);
    const e = etatHaut(), m = new THREE.Matrix4().elements, F: Haut = { fin: [30, 42] }; const peu = zs.map(z => { reglerHaut(F, e, m, 0, 0, z + 30); return e.peu; }); expect(peu.filter((p, i) => i && p !== peu[i - 1])).toHaveLength(1);
  });
  it('le bord de la boîte a sa marge', () => {
    const b = [-10, -20, 10, 20, 49.8, 53.5], r: boolean[] = []; let d = false; for (let i = 0; i < 20; i++) r.push(d = dansBoite(b, 10 + (i % 2 ? 0.1 : -0.1), 0, 51, d)); expect(r.every(Boolean)).toBe(true); expect(dansBoite(b, 10.2, 0, 51, true)).toBe(false);
  });
  it('la levée va de rien à tout, sans saut, et se renverse', () => {
    expect([leveeDe([12, 24], 12), leveeDe([12, 24], 24), leveeDe([24, 12], 24), leveeDe([24, 12], 12)]).toEqual([0, 1, 0, 1]);
    for (let z = 10, a = leveeDe([12, 24], 10); z < 26; z += 0.2) { const b = leveeDe([12, 24], z); expect(b - a).toBeGreaterThanOrEqual(0); expect(b - a).toBeLessThan(0.03); a = b; }
    expect(vu({ leve: [12, 24] }, [11.9, 12.5])).toEqual([false, true]);
  });
  it('un repère rapproché garde la direction de sa vraie place quand la caméra bouge', () => {
    const k = 0.12, oeil: V = [0, 0, 51], vrai: V = [-4400, 300, 180], pose = vrai.map((v, i) => oeil[i] + (v - oeil[i]) * k), m = new THREE.Matrix4().elements;
    for (const [x, y, z] of [[0, 0, 51], [9, -20, 51], [30, 25, 30]]) {
      reglerHaut({ suit: [k, ...oeil] }, etatHaut(), m, x, y, z); const p = [pose[0] + m[12], pose[1] - m[14], pose[2] + m[13]];
      const a = [p[0] - x, p[1] - y, p[2] - z], b = [vrai[0] - x, vrai[1] - y, vrai[2] - z], na = Math.hypot(...a), nb = Math.hypot(...b); expect(a.reduce((s, q, i) => s + q * b[i], 0) / na / nb).toBeGreaterThan(1 - 1e-9);
    }
  });
  it('une caméra qui plonge écarte aussi ce qui est au-dessus et au-dessous de l’image', () => {
    const c = new THREE.PerspectiveCamera(50, 2, 0.1, 900), b = (y: number) => new THREE.Box3(new THREE.Vector3(-1, y - 1, -21), new THREE.Vector3(1, y + 1, -19)); c.updateMatrixWorld();
    expect([0, 9, 16, -16].map(y => horsChamp(c, b(y), true))).toEqual([false, false, true, true]); expect(horsChamp(c, b(16))).toBe(false);
  });
});

describe('T1283, le paquet', () => {
  it('les pièces du haut ne se dessinent pas d’en bas : toutes ont leur seuil, à 12 m ou plus', () => {
    const P = mailles.filter(m => /^etoile-(sommet|toits|horizon-)/.test(m.nom)), L = inst.filter(i => /^i-(toits-[ab]|ilots|fronts|cimes)-\d\d$/.test(i.nom)); expect(P).toHaveLength(4); expect(L.length).toBeGreaterThan(40);
    for (const q of [...P, ...L]) { const e = etatHaut(), m = new THREE.Matrix4().elements; expect(reglerHaut(q.haut ?? {}, e, m, ARC.x + 40, ARC.y, 11.9), q.nom).toBe(false); expect(reglerHaut(q.haut ?? {}, e, m, ARC.x + 40, ARC.y, 51), q.nom).toBe(true); }
  });
  it('le parachute et l’édicule sont dessinés là où la règle arrête le marcheur, à leur hauteur', () => {
    const S = tris(/^etoile-sommet$/).flat();
    for (const [nom, o] of [['sac', SAC], ['escalier', ESCALIER]] as const) {
      const x = o.x - ARC.x, y = o.y - ARC.y, P = S.filter(q => Math.abs(q[0] - x) < o.hw + 0.02 && Math.abs(q[1] - y) < o.hh + 0.02 && q[2] > TERRASSE.z + 0.3); expect(P.length, nom).toBeGreaterThan(20);
      expect(Math.max(...P.map(q => q[0])) - Math.min(...P.map(q => q[0])), nom).toBeGreaterThan(o.hw * 1.5);
      expect(Math.max(...P.map(q => q[2])) - TERRASSE.z, nom).toBeGreaterThan(o.z - 0.15);
    }
  });
  it('rien d’autre de plus de 30 cm là où l’on marche, et l’on quitte la terrasse par le milieu des quatre côtés', () => {
    const libre = (q: V) => Math.abs(q[0]) < TERRASSE.hw - 0.4 && Math.abs(q[1]) < TERRASSE.hh - 0.4 && OBSTACLES.every(o => Math.abs(q[0] - o.x + ARC.x) > o.hw + 0.75 || Math.abs(q[1] - o.y + ARC.y) > o.hh + 0.75);
    const S = tris(/^etoile-(sommet|volumes\d)$/).flat().filter(q => q[2] > TERRASSE.z + 0.31 && q[2] < 60 && Math.abs(q[0]) < ARC.demiX && Math.abs(q[1]) < ARC.demiY); expect(S.length).toBeGreaterThan(100);
    expect(S.filter(q => q[2] < TERRASSE.z + 2.2 && libre(q))).toEqual([]);
    expect(S.filter(q => q[2] < TERRASSE.z + 2.2 && (Math.abs(q[0]) < 2 && Math.abs(q[1]) > TERRASSE.hh - 1.5 || Math.abs(q[1]) < 2 && Math.abs(q[0]) > TERRASSE.hw - 1.5))).toEqual([]);
  });
  it('vu d’en haut, chaque replat où l’on se tient est fermé, sur les quatre faces', () => {
    const T = tris(/^etoile-arc(-dos)?$/);
    // (avancée du milieu du replat depuis le nu, hauteur)
    for (const [d, z] of [[0.1, 34.9], [0.45, 40.87], [-0.2, 49.0]]) for (const s of [-1, 1]) for (const q of [[s * (ARC.demiX + d), 9.3], [6.1, s * (ARC.demiY + d)]])
      expect(dessus(T, q[0], q[1]).some(h => Math.abs(h - z) < 0.1), `replat ${z} en ${q}`).toBe(true);
    for (const s of [-1, 1]) for (const c of [-1, 1]) expect(dessus(T, s * (ARC.demiX + 0.2), c * 14).some(h => Math.abs(h - REPLATS.imposte) < 0.05), `imposte ${s} ${c}`).toBe(true);
    const socles = [0, 1, 2, 3].map(i => [i & 1 ? 1 : -1, i & 2 ? 1 : -1]).filter(([a, b]) => dessus(T, a * (ARC.demiX + 1), b * 14.5).some(h => Math.abs(h - REPLATS.socle) < 0.05)); expect(socles).toHaveLength(4);
  });
  it('les petites pièces rangées en fin d’indices : moins de 3 m, et loin de l’Arc', () => {
    const F = mailles.filter(m => m.haut?.fin); expect(F.length).toBeGreaterThanOrEqual(3);
    for (const m of F) { const [n, z] = m.haut!.fin!; expect(z).toBe(42); expect(n % 3).toBe(0); expect(n).toBeLessThan(m.idx.length); for (const t of tris(/./, [{ ...m, idx: m.idx.slice(n) }])) { expect(Math.hypot(t[0][0], t[0][1])).toBeGreaterThan(65); expect(Math.hypot(...t[0].map((v, i) => v - t[1][i]))).toBeLessThan(5.2); } }
  });
  it('le dessus des saillies de l’Arc, en fin d’indices, n’est dessiné qu’au-dessus de 5,5 m, et rien d’autre avec lui', () => {
    const A = mailles.filter(m => /^etoile-arc(-dos)?$/.test(m.nom)); expect(A).toHaveLength(2);
    for (const m of A) {
      const [n, z] = m.haut!.suite!, e = etatHaut(), M = new THREE.Matrix4().elements, F = tris(/./, [{ ...m, idx: m.idx.slice(n) }]); expect(F.length).toBeGreaterThan(90);
      expect([3, 5.4, 5.6, 5, 4.6, 4.4].map(q => { reglerHaut(m.haut!, e, M, ARC.x + 40, ARC.y, q); return e.peu; })).toEqual([true, true, false, false, false, true]);
      // plats, à la hauteur d'un replat (ou sous l'architrave, 33,3 m) : aucun n'est tourné vers quelqu'un au sol plus près que cela
      for (const t of F) { const h = t.map(q => q[2]); expect(Math.max(...h) - Math.min(...h)).toBeLessThan(0.3); expect([5.9, 22.25, 33.3, 34.9, 40.875, 49].some(r => Math.abs((Math.max(...h) + Math.min(...h)) / 2 - r) < 0.02), `${h}`).toBe(true); expect(z).toBeLessThan(5.9); }
    }
  });
  it('à l’image, contre chaque mur et à chaque hauteur : 60 000 triangles et 48 appels au plus', async () => {
    const cam = new THREE.PerspectiveCamera(60, 844 / 390, 0.1, 5000), p = await placeArc(cam); vi.unstubAllGlobals(); vi.restoreAllMocks(); const lignes: string[] = [];
    for (const z of [3, 13, 25, 41, 51]) {
      const brut = controler(preparer(lieu.cat, aHauteur(lieu.paquet, z)), ['budget-triangles', 'budget-appels']); let t = 0, n = 0;
      for (const [nx, ny, fond, demi] of [[1, 0, ARC.demiX, ARC.demiY], [-1, 0, ARC.demiX, ARC.demiY], [0, 1, ARC.demiY, ARC.demiX], [0, -1, ARC.demiY, ARC.demiX]]) for (const s of [-0.6, 0.6]) for (const a of [-0.9, 0, 0.9]) {
        const x = ARC.x + nx * (fond + 5) - ny * s * demi, y = ARC.y + ny * (fond + 5) + nx * s * demi, c = Math.atan2(-ny, -nx) + a; cam.position.set(x, z, -y); cam.lookAt(x + Math.cos(c) * 5, z + 1.6, -y - Math.sin(c) * 5); cam.updateMatrixWorld(true);
        const v = p.compter(); t = Math.max(t, v.triangles); n = Math.max(n, v.appels);
      }
      lignes.push(`${z} m : ${t} triangles et ${n} appels à l'image, ${brut['budget-triangles'].valeur} et ${brut['budget-appels'].valeur} sans le cadrage`); expect(t, `${z} m`).toBeLessThanOrEqual(60_000); expect(n, `${z} m`).toBeLessThanOrEqual(48);
    }
    console.info(lignes.join('\n'));
  }, 60_000);
  it('tout ce qui se dessine d’en haut, sans compter le cadrage : 80 000 triangles et 78 appels du lieu à 51 m, et au sol pas plus qu’avant', () => {
    const a = (z: number) => { const r = controler(preparer(lieu.cat, aHauteur(lieu.paquet, z)), ['budget-triangles', 'budget-appels']); return [r['budget-triangles'].valeur, r['budget-appels'].valeur]; };
<<<<<<< HEAD
    const [t, n] = a(51), [ts, ns] = a(3); expect(t).toBeLessThanOrEqual(80000); expect(t).toBeGreaterThan(ts); expect(n).toBeLessThanOrEqual(78);   // 74, plus les quatre maillages de la porte de Wagram (T1299)
    expect(ts).toBeLessThanOrEqual(67585); expect(ns).toBeLessThanOrEqual(34);   // 30, plus les mêmes quatre
=======
    const [t, n] = a(51), [ts, ns] = a(3); expect(t).toBeLessThanOrEqual(80000); expect(t).toBeGreaterThan(ts); expect(n).toBeLessThanOrEqual(74); expect(ts).toBeLessThanOrEqual(67752); expect(ns).toBeLessThanOrEqual(30);
>>>>>>> origin/main
  }, 60000);
  it('la ville vue du haut tient dans son budget : 31 000 triangles en tout, 12 lots au plus par famille', () => {
    const T = new Map(mailles.filter(m => m.modele).map(m => [m.nom, m.idx.length / 3])), L = inst.filter(i => i.haut && T.has(i.modele)); let n = tris(/^etoile-(sommet|toits|horizon-)/).length; for (const i of L) n += i.poses.length / 5 * T.get(i.modele)!;
    expect(n).toBeGreaterThan(20000); expect(n).toBeLessThan(31000); for (const f of ['ilots', 'fronts', 'cimes']) expect(L.filter(i => i.modele === f).length).toBeLessThanOrEqual(12);
  });
});
