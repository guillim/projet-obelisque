// T193 : la place vue d'une zone s'efface par la distance (docs/lieux/moteur.md, « The square seen from a zone »).
// Règle pure (zones/recul.ts), mobilier en instances et objets entiers (jeu/place-loin.ts), branchements lus dans le code.
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error module Node, absent des types du client
import fs from 'node:fs';
import { WORLD } from '@shared/world';
import { DEFAULT_CAM } from '../src/tuning';
import { BANDE, BORD, fondu, placeHorsDePortee, portee, PORTEE_MIN, PORTEE_PERSONNES, PORTEE_PLACE, porteeDe, PROFONDEUR, reculDe, VUE } from '../src/zones/recul';
import { imagePlaceLoin, inscrirePlaceLoin, inscrits } from '../src/jeu/place-loin';

const image = (x: number, z: number) => imagePlaceLoin({ position: { x, z } });
const PORTEES = [PORTEE_MIN, porteeDe(1.2), PORTEE_PERSONNES, porteeDe(2.6), 400];
afterEach(() => { VUE.recul = 0; });

describe('règle de distance', () => {
  it('sur la place, rien n\'est retiré, à aucune distance', () => {
    let s = 7; const alea = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let k = 0; k < 4000; k++) { const x = (alea() * 2 - 1) * WORLD.halfW, y = (alea() * 2 - 1) * WORLD.halfH; expect(reculDe(x, y)).toBe(0); }
    expect(reculDe(WORLD.halfW, WORLD.halfH)).toBe(0); expect(reculDe(0, WORLD.halfH + BORD)).toBe(0);
    for (const r of PORTEES) for (const d of [0, 100, 405, 2000]) expect(fondu(d, r, 0)).toBe(1);
  });
  it('franchir le bord ne retire rien : la bande de fondu commence au-delà de la plus longue ligne de vue de la place', () => {
    const vue = Math.hypot(2 * WORLD.halfW, 2 * WORLD.halfH) + DEFAULT_CAM.dist;
    expect(PORTEE_PLACE * (1 - BANDE)).toBeGreaterThan(vue);
    for (const r of PORTEES) expect(fondu(vue, r, 1e-6)).toBe(1);
    // témoin : sans la descente de portée, la même personne à l'autre bout de la place disparaîtrait d'un coup au bord
    expect(fondu(vue, PORTEE_PERSONNES, PROFONDEUR)).toBe(0);
  });
  it('aucune bascule : par pas de 0,2 m du joueur ou de l\'objet, la part visible bouge de moins d\'un quart', () => {
    // distances jusqu'à la plus longue ligne de vue de la place depuis son bord (au-delà, il n'y a rien de la place)
    const vue = Math.hypot(2 * WORLD.halfW, 2 * WORLD.halfH) + DEFAULT_CAM.dist;
    const saut = (f: (d: number, r: number, recul: number) => number) => { let m = 0;
      for (const r of PORTEES) for (let d = 20; d <= vue; d += 7) { for (let q = 0; q < 60; q += 0.2) m = Math.max(m, Math.abs(f(d, r, q + 0.2) - f(d, r, q))); }
      for (const r of PORTEES) for (const q of [0.5, 5, 12, PROFONDEUR - 0.1, PROFONDEUR, 40]) for (let d = 20; d <= vue; d += 0.2) m = Math.max(m, Math.abs(f(d + 0.2, r, q) - f(d, r, q)));
      return m; };
    expect(saut(fondu)).toBeLessThan(0.25);
    // témoin : la même règle en seuil (visible sous la portée, absente au-delà) saute de 1
    expect(saut((d, r, q) => (q > 0 && d >= portee(r, q) ? 0 : 1))).toBe(1);
  });
  it('au-delà de la profondeur de descente : une personne est entière à 120 m, absente à 150 m ; ±0,2 m autour des deux bornes', () => {
    const q = PROFONDEUR + 3, debut = PORTEE_PERSONNES * (1 - BANDE);
    expect(fondu(debut - 0.2, PORTEE_PERSONNES, q)).toBe(1); expect(fondu(debut + 0.2, PORTEE_PERSONNES, q)).toBeGreaterThan(0.98); expect(fondu(debut + 0.2, PORTEE_PERSONNES, q)).toBeLessThan(1);
    expect(fondu(PORTEE_PERSONNES - 0.2, PORTEE_PERSONNES, q)).toBeGreaterThan(0); expect(fondu(PORTEE_PERSONNES - 0.2, PORTEE_PERSONNES, q)).toBeLessThan(0.02); expect(fondu(PORTEE_PERSONNES + 0.2, PORTEE_PERSONNES, q)).toBe(0);
  });
  it('la portée suit la taille : même hauteur à l\'écran qu\'une personne à 150 m, jamais sous 80 m', () => {
    expect(porteeDe(1.75)).toBeCloseTo(PORTEE_PERSONNES, 6); expect(porteeDe(3.5)).toBeCloseTo(2 * PORTEE_PERSONNES, 6); expect(porteeDe(0.3)).toBe(PORTEE_MIN);
    // hauteur à l'écran (px, 390 de haut, champ vertical de la caméra de jeu) d'une personne à sa portée : moins de 4
    expect(1.75 / PORTEE_PERSONNES * 390 / (2 * Math.tan(DEFAULT_CAM.fov * Math.PI / 360))).toBeLessThan(4);
  });
  it('la foule locale dort quand plus personne de la place ne peut être à portée, avec sa marge', () => {
    expect(placeHorsDePortee(PORTEE_PERSONNES + 9.8, 10)).toBe(false); expect(placeHorsDePortee(PORTEE_PERSONNES + 10.2, 10)).toBe(true);
    expect(placeHorsDePortee(PORTEE_PERSONNES + 5.2, 5)).toBe(true); expect(placeHorsDePortee(PORTEE_PERSONNES + 4.8, 5)).toBe(false);
    // à cette profondeur, la personne la plus proche possible (au bord de la place) est déjà absente
    expect(fondu(PORTEE_PERSONNES + 5 + BORD, PORTEE_PERSONNES, PORTEE_PERSONNES + 5)).toBe(0);
  });
});

describe('mobilier de la place', () => {
  // dix bornes de 1 m le long de l'axe (sim y de 160 à -110, tous les 30 m), deux réverbères de 9 m, un maillage réécrit à
  // chaque image (voitures, personnes), des balustres en hauteur (façade) : seules les bornes sont inscrites
  function scene() {
    const sc = new THREE.Scene(), m4 = new THREE.Matrix4();
    const pose = (g: THREE.BufferGeometry, n: number, y: number, nom: string) => { const im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), n);
      for (let i = 0; i < n; i++) { m4.makeRotationY(i).setPosition(i % 2 ? 3 : -3, y, -(160 - 30 * i)); im.setMatrixAt(i, m4); im.setColorAt(i, new THREE.Color(i / n, 0.5, 1 - i / n)); }
      im.name = nom; sc.add(im); return im; };
    const bornes = pose(new THREE.BoxGeometry(0.2, 1, 0.2).translate(0, 0.5, 0), 10, 0.15, 'bornes'), reverberes = pose(new THREE.BoxGeometry(0.3, 9, 0.3), 2, 0, 'reverberes');
    const mobiles = pose(new THREE.BoxGeometry(0.2, 1, 0.2), 4, 0, 'mobiles'); mobiles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const balustres = pose(new THREE.BoxGeometry(0.2, 1, 0.2), 4, 7, 'balustres');
    const pieces = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.8, 0.1), new THREE.MeshBasicMaterial(), 3); pieces.frustumCulled = false; pieces.name = 'pieces';
    for (let i = 0; i < 3; i++) pieces.setMatrixAt(i, m4.makeTranslation(i * 40 - 40, 1.25, 90 - 90 * i)); sc.add(pieces);
    const eclats = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial()); eclats.name = 'pieces-eclats'; sc.add(eclats);
    inscrirePlaceLoin(sc);
    return { bornes, reverberes, mobiles, balustres, pieces, eclats };
  }
  const copie = (im: THREE.InstancedMesh) => ({ m: Float32Array.from(im.instanceMatrix.array), c: Float32Array.from(im.instanceColor!.array), n: im.count });

  it('n\'inscrit que le petit mobilier fixe au sol, et les pièces', () => {
    scene();
    expect(inscrits().map(e => e.nom)).toEqual(['bornes', 'pieces', 'pieces-eclats']);
    expect(inscrits()[0].portee).toBe(porteeDe(1)); expect(inscrits()[1].portee).toBe(PORTEE_MIN);
  });
  it('sur la place : tableaux, nombre d\'instances et pièces intacts, où que soit la caméra', () => {
    const s = scene(), avant = copie(s.bornes);
    for (const z of [-170, 0, 170, -400]) image(0, z);
    expect(copie(s.bornes)).toEqual(avant); expect(s.pieces.visible).toBe(true); expect(s.pieces.position.y).toBe(0);
  });
  it('vu d\'une zone : les bornes hors de portée sortent du tableau, les autres gardent matrice et couleur ; au retour tout est remis au bit près', () => {
    const s = scene(), avant = copie(s.bornes), autres = [s.reverberes, s.mobiles, s.balustres].map(copie);
    VUE.recul = 40; image(0, -212);
    // caméra à y = 212 : bornes à 52, 82, 112… m ; portée 85,7 m, bande de 17,1 m : la première entière, la deuxième réduite, plus de troisième
    expect(s.bornes.count).toBe(2);
    expect(Array.from(s.bornes.instanceMatrix.array.subarray(0, 16))).toEqual(Array.from(avant.m.subarray(0, 16)));
    // caméra à y = 235 : la première borne (y = 160) est à 75 m, dans la bande : rétrécie vers son pied, à sa place
    image(0, -235);
    expect(s.bornes.count).toBe(1); const k = (porteeDe(1) - Math.hypot(3, 75)) / (porteeDe(1) * BANDE), a = s.bornes.instanceMatrix.array;
    expect(Math.hypot(a[0], a[1], a[2])).toBeCloseTo(k, 5); expect(k).toBeGreaterThan(0.5); expect(k).toBeLessThan(0.7); expect([a[12], a[13], a[14]]).toEqual([avant.m[12], avant.m[13], avant.m[14]]);
    // caméra à y = 140 : bornes 0 à 2 (160, 130, 100) entières avec leurs couleurs, la quatrième (70 m) réduite
    image(0, -140); expect(s.bornes.count).toBe(4);
    expect(Array.from(s.bornes.instanceColor!.array.subarray(0, 9))).toEqual(Array.from(avant.c.subarray(0, 9)));
    expect([s.reverberes, s.mobiles, s.balustres].map(copie)).toEqual(autres);
    VUE.recul = 0; image(0, -140); expect(copie(s.bornes)).toEqual(avant);
  });
  it('pas de saut : caméra reculée par pas de 0,2 m, une borne ne sort du tableau qu\'une fois réduite à moins de 3 % de sa taille', () => {
    const s = scene(); VUE.recul = 40; let n = -1, sorties = 0;
    for (let y = 172; y < 420; y += 0.2) { const a = s.bornes.instanceMatrix.array, dernier = n > 0 ? Math.hypot(a[(n - 1) * 16], a[(n - 1) * 16 + 1], a[(n - 1) * 16 + 2]) : 1;
      image(0, -y);
      if (n >= 0 && s.bornes.count < n) { sorties++; expect(s.bornes.count).toBe(n - 1); expect(dernier).toBeLessThan(0.03); }
      n = s.bornes.count; }
    expect(sorties).toBeGreaterThanOrEqual(3); expect(n).toBe(0);
  });
  it('une borne renversée pendant ce temps (écriture de decor/mobilier.ts à sa place d\'origine) garde sa pose, vue de loin et au retour', () => {
    const s = scene(), avant = copie(s.bornes), tombee = new THREE.Matrix4().makeRotationX(1.5).setPosition(-3, 0.2, -100);
    VUE.recul = 40; image(0, -212); expect(s.bornes.count).toBe(2);
    s.bornes.setMatrixAt(2, tombee); s.bornes.instanceMatrix.needsUpdate = true;
    image(0, -140); expect(s.bornes.count).toBe(4);
    expect(Array.from(s.bornes.instanceMatrix.array.subarray(32, 48))).toEqual(Array.from(Float32Array.from(tombee.elements)));
    VUE.recul = 0; image(0, -140);
    const fin = copie(s.bornes); expect(Array.from(fin.m.subarray(32, 48))).toEqual(Array.from(Float32Array.from(tombee.elements)));
    fin.m.set(avant.m.subarray(32, 48), 32); expect(fin).toEqual(avant);
  });
  it('les pièces s\'enfoncent puis ne sont plus dessinées, selon la distance à leur emprise, et reviennent', () => {
    const s = scene(); VUE.recul = 40;
    image(0, -150); expect(s.pieces.visible).toBe(true); expect(s.pieces.position.y).toBe(0);
    image(0, -166); expect(s.pieces.visible).toBe(true); expect(s.pieces.position.y).toBeLessThan(-0.5); expect(s.eclats.position.y).toBe(s.pieces.position.y);
    image(0, -171); expect(s.pieces.visible).toBe(false); expect(s.eclats.visible).toBe(false);
    VUE.recul = 0; image(0, -171); expect(s.pieces.visible).toBe(true); expect(s.pieces.position.y).toBe(0); expect(s.eclats.visible).toBe(true);
  });
});

describe('branchements', () => {
  const lire = (f: string) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
  it('promeneurs, foules, pas de la foule et recul du joueur passent par la règle', () => {
    expect(lire('../src/jeu/rendu.ts')).toMatch(/shown\(i\) \? fonduPersonne\(/);
    expect(lire('../src/concert.ts')).toMatch(/const kl = fonduPersonne\(dist\[i\]\); if \(kl <= 0\) continue;/);
    expect(lire('../src/jeu/pas.ts')).toMatch(/const dort = fouleDort\(\); if \(!dort \|\| vieLa\(\)\) stepConcert\(!dort\);/);
    expect(lire('../src/jeu/zones.ts')).toMatch(/VUE\.recul = GEL\.ailleurs \|\| !loin \? 0 : reculDe\(s\.x, s\.y\);/);
  });
});
