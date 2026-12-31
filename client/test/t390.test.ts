// T390 : appels de dessin. Le jeu entier est chargé sans navigateur (faux-page.ts) : les pièces réunies doivent être celles d'avant,
// au même endroit, et le nombre de maillages dessinables ne peut pas remonter sans que ce plafond le dise.
import './faux-page';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { AFondre } from '../src/decor/fusion';

const GROUPES = vi.hoisted(() => new Map<string, unknown[]>()) as Map<string, AFondre[]>;
vi.mock('../src/decor/fusion', async original => {
  const F = await original<typeof import('../src/decor/fusion')>();
  return { ...F, fusion(d: Parameters<typeof F.fusion>[0]) { for (const [n, p] of d.groupes) GROUPES.set(n, [...p]); F.fusion(d); } };
});

let M: typeof import('../src/jeu/monde'), S: THREE.Scene;
const mesh = (nom: string) => S.getObjectByName(nom) as THREE.InstancedMesh, pos = (m: THREE.Mesh) => m.geometry.attributes.position.array as Float32Array;
const rendre = () => S.onBeforeRender(M.renderer, S, M.camera, null as never, null as never, null as never);
/** Maillages et points qu'une vue pourrait dessiner, s'ils sont dans son champ. */
const dessinables = () => { let n = 0; S.traverseVisible(o => { const m = o as THREE.InstancedMesh; if (m.layers.mask && (m.isMesh || (o as THREE.Points).isPoints) && !(m.isInstancedMesh && !m.count) && m.geometry.drawRange.count) n++; }); return n; };
beforeAll(async () => {
  await import('../src/jeu/crochets'); M = await import('../src/jeu/monde'); await import('../src/jeu/rendu'); S = M.scene; M.world.hater();
});

describe('T390 : pièces immobiles réunies', () => {
  it('mêmes réglages dans chaque groupe, et le maillage réuni occupe exactement la place de ses pièces', () => {
    expect([...GROUPES.keys()].sort()).toEqual(['aplats', 'fontaines-pierre', 'grille-ouest', 'mobilier-fixe', 'palais-arcades', 'palais-faite', 'palais-loggias', 'palais-pavillons', 'palais-pierre', 'palais-toits', 't111-quai']);
    for (const [nom, pieces] of GROUPES) {
      const f = mesh(nom), un = pieces[0].m, boite = new THREE.Box3(), b = new THREE.Box3(); let n = 0;
      for (const { m, garde } of pieces) {
        if (nom !== 'aplats') expect(m.material, nom).toBe(un.material); else expect((m.material as THREE.MeshLambertMaterial).map, nom).toBeNull();
        expect([m.renderOrder, m.castShadow, m.receiveShadow, m.frustumCulled], nom).toEqual([un.renderOrder, false, false, true]);
        expect(garde ? !m.visible : !m.parent, nom).toBe(true);
        const g = m.geometry, im = m as THREE.InstancedMesh; n += (g.index?.count ?? g.attributes.position.count) * (im.isInstancedMesh ? im.count : 1);
        m.updateWorldMatrix(true, false); if (im.isInstancedMesh) im.computeBoundingBox(); else g.computeBoundingBox(); boite.union(b.copy(im.isInstancedMesh ? im.boundingBox! : g.boundingBox!).applyMatrix4(m.matrixWorld));
      }
      expect(f.geometry.attributes.position.count, nom).toBe(n); f.updateWorldMatrix(true, false); f.geometry.computeBoundingBox(); b.copy(f.geometry.boundingBox!).applyMatrix4(f.matrixWorld);
      if (nom === 'aplats') expect(b.max.y - b.min.y).toBeLessThan(0.1);   // devant.ts
      expect(Math.max(b.min.distanceTo(boite.min), b.max.distanceTo(boite.max)), nom).toBeLessThan(0.01);
    }
  });
  it('niveaux lointains dans les ornements : un bloc s’efface quand son niveau proche paraît, et revient à l’identique', () => {
    const o = mesh('ornements'); M.world.update(0, 400, 400); const loin = pos(o).slice(); M.world.update(0, 0, 0); const pres = pos(o);
    let effaces = 0; for (let i = 0; i < loin.length; i += 3) if (pres[i] !== loin[i] || pres[i + 1] !== loin[i + 1] || pres[i + 2] !== loin[i + 2]) { effaces++; expect(Math.abs(pres[i]) + Math.abs(pres[i + 1]) + Math.abs(pres[i + 2])).toBe(0); }
    expect(effaces).toBeGreaterThan(1000);
    M.world.update(0, 400, 400); let ecart = 0; for (let i = 0; i < loin.length; i++) ecart = Math.max(ecart, Math.abs(pos(o)[i] - loin[i])); expect(ecart).toBeLessThan(1e-4);
  });
  it('ce qui bouge dans un maillage réuni : portes des cabines et lisses des barrières', async () => {
    const { vuePassage } = await import('../src/decor/cabines'), { GATE_LIFT } = await import('@shared/world');
    const change = (nom: string, f: () => void) => { const a = pos(mesh(nom)).slice(); f(); const b = pos(mesh(nom)); let n = 0; for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 1e-4) n++; return n; };
    expect(change('mobilier-fixe', () => vuePassage!.ouvrir(0))).toBe(0);
    expect(change('mobilier-fixe', () => vuePassage!.ouvrir(1))).toBeGreaterThan(30);
    vuePassage!.ouvrir(0);
    expect(change('chantiers', () => M.world.update(0, 400, 400))).toBe(0);
    GATE_LIFT[0] = 1; const n = change('chantiers', () => M.world.update(0, 400, 400)); GATE_LIFT[0] = 0; M.world.update(0, 400, 400);
    expect(n).toBeGreaterThan(30); expect(n).toBeLessThanOrEqual(mesh('ouv-lisses').geometry.attributes.position.count);
  });
});

describe('T390 : taches et porteurs d’ombre', () => {
  it('toutes les taches dans une nappe : celles de chaque famille, à leur place ; une famille voilée n’y est pas', () => {
    const familles = S.children.filter(o => o.userData.taches && o.name !== 'ombres-toutes') as THREE.InstancedMesh[], nappe = mesh('ombres-toutes'); rendre();
    expect(familles.map(f => f.name)).toEqual(expect.arrayContaining(['ombres-mobilier', 'ombres-voitures', 'ombres-personnes'])); expect(familles.every(f => !f.isMesh)).toBe(true);
    const total = () => familles.reduce((n, f) => n + (f.visible && f.layers.mask & 1 ? f.count : 0), 0);
    expect(nappe.count).toBe(total()); expect(nappe.count).toBeGreaterThan(100);
    let n = 0; for (const f of familles) { if (!f.visible) continue; expect(Array.from(nappe.instanceMatrix.array.slice(n * 16, (n + f.count) * 16))).toEqual(Array.from(f.instanceMatrix.array.slice(0, f.count * 16))); n += f.count; }
    const v = familles.find(f => f.name === 'ombres-mobilier')!; v.layers.set(31); rendre(); expect(nappe.count).toBe(total()); expect(nappe.count).toBe(n - v.count); v.layers.set(0);
  });
  it('un porteur écarté ne peut rien laisser dans la carte d’ombre', async () => {
    const { ombrePossible } = await import('../src/porteurs'), sun = S.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight;
    const P = new THREE.Vector3(); let dedans = 0, pourRien = 0;
    for (const [px, py] of [[0, 0], [60, -90], [-88, 140]]) {
      M.world.update(0, px, py); sun.updateMatrixWorld(); sun.shadow.updateMatrices(sun); const boite = sun.shadow.camera, dans = (x: number, y: number, z: number) => { P.set(x, z, -y).project(boite); return Math.abs(P.x) <= 1 && Math.abs(P.y) <= 1; };
      for (let x = px - 90; x <= px + 90; x += 1.7) for (let y = py - 90; y <= py + 90; y += 1.7) {
        let touche = false; for (const z of [0, 1.1, 2.2]) for (const [a, b] of [[0, 0], [2.4, 2.4], [-2.4, 2.4], [2.4, -2.4], [-2.4, -2.4]]) touche ||= dans(x + a, y + b, z);
        const k = ombrePossible(x, y, 2.2, 3.5); if (touche) { dedans++; if (!k) throw new Error(`ombre perdue en ${x}, ${y}`); } else if (k) pourRien++; } }
    // et le tri sert à quelque chose : la marge ne garde pas grand-chose pour rien (mesuré : 1 366 places pour 5 861 utiles, sur 34 347)
    expect(dedans).toBeGreaterThan(1000); expect(pourRien).toBeLessThan(0.4 * dedans);
  });
  it('les boucles d’acier sont couvertes par leurs repères, et entrent dans la carte quand on s’en approche', () => {
    const l = mesh('looping'), R = l.userData.porteur as number[][], p = pos(l);
    for (let i = 0; i < p.length; i += 3) if (!R.some(([x, y, h]) => p[i + 1] <= h && Math.hypot(p[i] - x, -p[i + 2] - y) < 6)) throw new Error(`sommet hors des repères : ${p[i]}, ${-p[i + 2]}, ${p[i + 1]}`);
    M.world.update(0, 0, 0); rendre(); expect(l.castShadow).toBe(false); M.world.update(0, 90, -60); rendre(); expect(l.castShadow).toBe(true);
  });
  it('vitre à deux faces en un passage : les faces arrière, retournées, puis les faces avant', async () => {
    const { deuxFaces } = await import('../src/decor/fusion'), g = new THREE.PlaneGeometry(1, 1), d = deuxFaces(g), n = d.attributes.normal, I = d.index!;
    expect(I.count).toBe(12); expect(n.getZ(I.getX(0))).toBe(-1); expect(n.getZ(I.getX(6))).toBe(1);
    expect([I.getX(6), I.getX(7), I.getX(8)]).toEqual([0, 1, 2].map(k => g.index!.getX(k)));
  });
});

describe('T390 : la nuit', () => {
  it('le cube, les lumières du manège et les lasers n’ont pas de maillage à eux ; seul le cube ne repart pas à chaque image', async () => {
    // T433 : compté du centre de la place, pour que la place de départ et les voitures garées près d'elle, dont le détail dépend de la distance, n'y
    // changent rien ; la vue du départ a son propre plafond, elle montre trois véhicules détaillés à la fois
    const depart = dessinables(); M.camera.position.set(0, 1.7, 0); M.camera.updateMatrixWorld(); rendre();
    const jour = dessinables(), nuit = await import('../src/decor/nuit'); nuit.basculerNuit(S, M.renderer, true); M.world.update(12, 0, 0);
    for (const nom of ['cube-corps', 'cube-lumiere', 'nuit-lasers', 'festival-manege-lumieres']) expect(S.getObjectByName(nom), nom).toBeUndefined();
    const f = mesh('festival-feux').geometry.attributes.position as THREE.BufferAttribute; expect(f.updateRanges.length).toBe(1); expect(f.updateRanges[0].count).toBeLessThan(f.array.length); expect(f.updateRanges[0].start).toBe(0);
    const a = f.array.slice(); M.world.update(13, 0, 0); let dernier = 0; for (let i = 0; i < a.length; i++) if (a[i] !== f.array[i]) dernier = i; expect(dernier).toBeLessThan(f.updateRanges[0].count);
    const n = dessinables();
    // mesuré le 26 déc. : 98 le jour, 103 la nuit (96 et 101 avant T433) et 112 du départ (106), sans le paquet de personnes, plus trois de marge. Avant de le relever : réunir (`d.fondre`)
    // 26 déc. : 102 le jour, 107 la nuit et 116 au départ (101, 106 et 115 avant les abords du Louvre) : `louvre-massifs`, et `quai-est` (T503, la berge et la passerelle
    // lointaine que `quai` remplace) ; jardin, Louvre, rue de Rivoli, quai et bas des Champs-Élysées lointains sont un seul maillage dessiné, `lieux-loin`
    // T856a : 104, 109 et 118 : aucun maillage de plus, mais le touriste, à 40 m du centre et du départ, fait dessiner son corps, qui n'y était pas
    expect(jour).toBeLessThanOrEqual(104); expect(n).toBeLessThanOrEqual(109); expect(depart).toBeLessThanOrEqual(118);
    nuit.basculerNuit(S, M.renderer, false);
  });
});
