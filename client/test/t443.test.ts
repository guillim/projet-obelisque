// T443 : la scène du concert, la mosaïque et la nuit du festival vues de près et de tous les côtés. Chaque essai échoue sur la version d'avant (dos de
// scène noir et plat, cyclistes sans épaisseur, public en bâtons, ovale opaque sous les éléphants).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PORTIQUE, SPEAKERS, STAGE } from '@shared/concert';
import { groundAt } from '@shared/world';
import { EPAIS, HAUTEUR, MOSAIQUE, PIED_H } from '@shared/mosaique';
import { posVelo, ROBOT, VELOS } from '@shared/festival';
import { ELEPHANTS } from '@shared/playa';
import { stageGeo } from '../src/concert';
import { mosaique } from '../src/decor/mosaique';
import type { Decor } from '../src/decor/contexte';
import { construireFestival } from '../src/decor/festival';
import { ajouterPublic, niveauPublic, placePublic, PUBLIC, PUBLIC_N, TACHES_NUIT } from '../src/decor/public-nuit';
import { TACHE } from '../src/contact';
import { FIN } from '../src/personnages/foule-fine';
import type { CrowdMesh } from '../src/people';

/** Luminance linéaire et profondeur de ce que rencontre chaque rayon parallèle à `d` parti des points donnés ; null s'il passe à travers. */
function tirer(g: THREE.BufferGeometry, points: THREE.Vector3[], d: THREE.Vector3): ({ lum: number; d: number } | null)[] {
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()), r = new THREE.Raycaster(), c = g.getAttribute('color'); m.updateMatrixWorld();
  return points.map(p => { r.set(p, d); const h = r.intersectObject(m)[0]; if (!h) return null; const i = h.face!.a; return { lum: 0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i), d: h.distance }; });
}
const quantile = (v: number[], q: number) => [...v].sort((a, b) => a - b)[Math.floor(v.length * q)];

describe('scène du concert', () => {
  const geo = stageGeo().geo, g0 = groundAt(STAGE.x, STAGE.y), y0 = STAGE.y - STAGE.hh, top = g0 + STAGE.z;
  const grille = (za: number, zb: number) => Array.from({ length: 30 * 16 }, (_, k) => new THREE.Vector3(STAGE.x - 4.2 + 8.4 * ((k % 30) + 0.5) / 30, za + (zb - za) * (Math.floor(k / 30) + 0.5) / 16, -(y0 - 6)));
  it('vue de derrière : la toile est claire, pleine, et devant elle il y a du relief', () => {
    const h = tirer(geo, grille(top + 0.05, top + PORTIQUE.toile[1] - 0.05), new THREE.Vector3(0, 0, -1));
    expect(h.every(Boolean), 'aucun trou dans la toile (caches.ts)').toBe(true);
    // le molleton d'avant (0x1d1f2a) : 0,013
    expect(quantile(h.map(x => x!.lum), 0.5)).toBeGreaterThan(0.25);
    const prof = h.map(x => x!.d), fond = Math.max(...prof); expect(prof.filter(d => fond - d > 0.08).length / prof.length, 'échafaudage, câbles et armoires').toBeGreaterThan(0.08);
  });
  it('dessous du plateau : des pieds et des caisses devant le fond, pas un aplat', () => {
    const h = tirer(geo, grille(g0 + 0.05, top - 0.25), new THREE.Vector3(0, 0, -1)).map(x => x!);
    const prof = h.map(x => x.d), fond = Math.max(...prof); expect(prof.filter(d => fond - d > 0.05).length / prof.length).toBeGreaterThan(0.25);
    expect(h.filter(x => x.lum > 0.02).length / h.length).toBeGreaterThan(0.25);
  });
  it('rien ne sort de l’emprise solide, à hauteur d’homme comme en haut', () => {
    const p = geo.getAttribute('position'), dans = (x: number, y: number) => Math.abs(x - STAGE.x) < STAGE.hw + 0.03 && Math.abs(y - STAGE.y) < STAGE.hh + 0.03
      || SPEAKERS.some(([sx, sy, hw, hh]) => Math.abs(x - sx) < hw + 0.05 && Math.abs(y - sy) < hh + 0.05)
      || x > STAGE.x + STAGE.hw - 1.61 && x < STAGE.x + STAGE.hw - 0.59 && y > y0 - 1.21;
    let dehors = 0; for (let i = 0; i < p.count; i++) if (!dans(p.getX(i), -p.getZ(i))) dehors++;
    expect(dehors).toBe(0);
  });
});

it('mosaïque : son dos est un enduit clair sur une ossature, son avant garde le ton des joints', () => {
  let g!: THREE.BufferGeometry; const d = { add: (q: THREE.BufferGeometry) => { g = q; return { name: '' }; }, fondre: (_: string, m: object) => m, scene: new THREE.Scene() } as unknown as Decor; mosaique(d);
  const o = new THREE.Vector3(MOSAIQUE.x, groundAt(MOSAIQUE.x, MOSAIQUE.y), -MOSAIQUE.y), av = new THREE.Vector3(Math.cos(MOSAIQUE.h), 0, -Math.sin(MOSAIQUE.h)), co = new THREE.Vector3(av.z, 0, -av.x);
  const pts = Array.from({ length: 400 }, (_, k) => o.clone().addScaledVector(av, -3).addScaledVector(co, -2.4 + 4.8 * ((k % 20) + 0.5) / 20).add(new THREE.Vector3(0, PIED_H + 0.05 + (HAUTEUR - PIED_H - 1.8) * (Math.floor(k / 20) + 0.5) / 20, 0)));
  const h = tirer(g, pts, av); expect(h.every(Boolean)).toBe(true);
  // la dalle d'avant (0x5b5852) : 0,098
  expect(quantile(h.map(x => x!.lum), 0.5)).toBeGreaterThan(0.4); expect(Math.min(...h.map(x => x!.d))).toBeLessThan(3 - EPAIS / 2 - 0.08);
  expect(Math.min(...h.map(x => x!.d)), 'dans l’épaisseur des cercles solides du mur (0,32 m)').toBeGreaterThan(3 - 0.32);
});

describe('public de la scène-son', () => {
  type Appel = { m: number; tier: number; x: number; y: number; g: number };
  const image = (cx: number, cy: number, t: number, part = 1) => {
    const corps: Appel[] = [], ombres: { g: number; k: number }[] = [], taches: number[] = [], loin: number[] = [];
    const mesh = { fin: () => true, add: (m: number, tier: number, x: number, y: number, g: number) => { corps.push({ m, tier, x, y, g }); }, ombre: (_x: number, _y: number, g: number, k: number) => { ombres.push({ g, k }); },
      loin: (m: number) => { loin.push(m); }, tache: (...a: number[]) => { taches.push(a[6]); }, main: (...a: unknown[]) => { (a[9] as THREE.Vector3).set(1, 2, 3); (a[12] as THREE.Vector3).set(0, 1, 0); } } as unknown as CrowdMesh;
    const cam = new THREE.PerspectiveCamera(100, 2.2, 0.5, 500), F = new THREE.Frustum(); cam.position.set(cx, 3, -cy); cam.lookAt(27.8, 1, -40); cam.updateMatrixWorld();
    F.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    ajouterPublic(mesh, F, cx, cy, t, part, Uint8Array.from({ length: 150 }, (_, i) => i % 7), new Float32Array(150 * 13), 13);
    return { corps, ombres, taches, loin };
  };
  it('vingt-quatre corps de la foule, au sol dans leur cercle solide, dont les sauts laissent l’ombre au sol', () => {
    const [u, , r] = ROBOT.cercles[3], c = [ROBOT.x + u * Math.cos(ROBOT.h), ROBOT.y + u * Math.sin(ROBOT.h)]; let sauts = 0;
    for (let t = 0; t < 2; t += 0.05) { const { corps, ombres } = image(15, 40, t); expect(corps.length).toBe(PUBLIC_N);
      const sol = corps.filter(p => p.g < 2); expect(sol.length).toBe(18); expect(ombres.length).toBe(18);
      for (const p of sol) { expect(Math.hypot(p.x - c[0], p.y - c[1])).toBeLessThan(r); const h = p.g - groundAt(p.x, p.y); expect(h).toBeGreaterThan(-0.02); expect(h).toBeLessThan(0.16); if (h > 0.05) sauts++; }
      for (const o of ombres) expect(o.g).toBeLessThan(0.3); }
    expect(sauts).toBeGreaterThan(50);
    for (let i = 0; i < PUBLIC_N; i++) for (let j = 0; j < i; j++) { const a = placePublic(i), b = placePublic(j); expect(Math.hypot(a.x - b.x, a.y - b.y) + Math.abs(a.z - b.z), `${i} ${j}`).toBeGreaterThan(0.45); }
  });
  it('au plus quatre modèles, deux seulement au niveau fin (un appel de dessin chacun, et un de plus pour les mèches), et une part retirée par le garde-fou', () => {
    const { corps } = image(22, 38, 1); expect(new Set(corps.map(p => p.m)).size).toBeLessThanOrEqual(4); const fins = corps.filter(p => p.tier === FIN); expect(fins.length).toBeGreaterThan(3); expect(new Set(fins.map(p => p.m)).size).toBeLessThanOrEqual(2);
    expect(image(15, 40, 1, 0.5).corps.length).toBe(12); const l = image(-60, 40, 1); expect(l.corps.length).toBe(0); expect(l.loin.length).toBe(PUBLIC_N); image(15, 40, 1);
  });
  it('niveau de détail : ±20 cm autour d’un seuil ne change rien', () => {
    for (const s of [8, 10, 15, 17]) for (const avant of [FIN, 1, 2]) { let n = niveauPublic(s, 3, avant, true), k = 0; for (let i = 0; i < 20; i++) { const v = niveauPublic(s + (i % 2 ? 0.2 : -0.2), 3, n, true); if (v !== n) k++; n = v; } expect(k, `${s} m`).toBeLessThanOrEqual(1); }
    expect([niveauPublic(4, 0, 2, true), niveauPublic(4, 0, 2, false), niveauPublic(13, 0, 2, true), niveauPublic(30, 0, 1, true)]).toEqual([FIN, 0, 1, 2]);
  });
  it('éléphants : une ombre douce et un contact chacun ; toutes les taches tiennent dans la réserve', () => {
    const { taches, ombres } = image(27, 38, 3); expect(taches.filter(k => k === TACHE.CAISSE).length).toBe(ELEPHANTS.length); expect(taches.filter(k => k === TACHE.OMBRE).length).toBeGreaterThanOrEqual(ELEPHANTS.length);
    expect(taches.length + ombres.length).toBeLessThanOrEqual(TACHES_NUIT);
  });
});

it('cyclistes : de face, des épaules, un guidon et un corps plein, pas un trait ; et les bâtons suivent les mains', () => {
  const gen = construireFestival(); let r = gen.next(); while (!r.done) r = gen.next(); const f = r.value, feux = f.objets.find(o => o.name === 'festival-feux') as THREE.Mesh, bras = f.objets.find(o => o.name === 'festival-tentacules') as THREE.Mesh;
  let vus = 0; for (let b = 0; b < VELOS.length; b++) { const t = 5 + b, p = posVelo(VELOS[b], t), c = Math.cos(p.h), s = Math.sin(p.h);
    f.maj(t, new THREE.Vector3(p.x + 6 * c, 2, -(p.y + 6 * s)));
    // largeur en travers, à hauteur du buste, de ce qui est à moins de 70 cm du cycliste dans chacun des deux maillages
    const large = (m: THREE.Mesh, z0: number, z1: number) => { const q = m.geometry.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3(); let a = 9, d = -9; m.updateMatrixWorld(true);
      for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld); const x = v.x - p.x, y = -v.z - p.y, u = x * c + y * s, w = -x * s + y * c; if (Math.abs(u) > 0.7 || Math.abs(w) > 0.45 || v.y < z0 || v.y > z1) continue; a = Math.min(a, w); d = Math.max(d, w); } return d - a; };
    const g = groundAt(p.x, p.y); if (large(feux, g + 1.3, g + 1.6) > 0.35 && large(bras, g + 1.3, g + 1.6) > 0.35) vus++; }
  expect(vus).toBe(VELOS.length);
  PUBLIC.tient.fill(0); PUBLIC.tient[0] = 1; PUBLIC.mains.set([30, 2, -40, 0, 1, 0], 0); f.maj(9, new THREE.Vector3(26, 3, -38));
  const p = feux.geometry.getAttribute('position'), col = feux.geometry.getAttribute('color'); let n = 0; for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - 30, p.getZ(i) + 40) < 0.05 && Math.abs(p.getY(i) - 2.13) < 0.2) { n++; expect(col.getW(i)).toBeGreaterThan(0.5); }
  expect(n).toBe(8);
});
