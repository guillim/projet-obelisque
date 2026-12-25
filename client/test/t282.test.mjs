// T282 (docs/domaines/zones.md) : la rue Royale après la revue 2. Lu dans le paquet publié, sans navigateur.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { ZONES, nomPaquet } from '../../shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { derriere } from '../src/zones/inst';
import { reunir } from './blocs-zone.mjs';

const CAT = ZONES.find(z => z.nom === 'royale'), texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const maille = nom => paquet.mailles.find(m => m.nom === nom);
/** Boîte d'un maillage, repère du rendu (x, hauteur, −y). */
const boite = m => { const b = new THREE.Box3(), P = m.att.position.a, v = new THREE.Vector3(); for (let i = 0; i < P.length; i += 3) b.expandByPoint(v.set(P[i], P[i + 1], P[i + 2])); return b; };
/** Caméra du jeu derrière un joueur en (x, y) qui regarde vers le sud : 6 m derrière lui, à 2,9 m, visant sa taille. */
const cameraSud = (x, y) => { const c = new THREE.PerspectiveCamera(60, 844 / 390, 0.1, 1600); c.position.set(x, 2.9, -(y + 6)); c.lookAt(x, 1, -y); c.updateMatrixWorld(); return c; };
const COUPE = 536, NORD = ['royale-mobilier-no', 'royale-mobilier-ne', 'royale-eglise-nord', 'royale-eglise-dos-nord'], SUD = ['royale-mobilier', 'royale-eglise', 'royale-eglise-dos'];

describe('T282 : rue Royale après la revue 2', () => {
  it('blocs (B580) : mobilier et église taillés à y = 536, le nord coupé en deux à x = 0 ; rien ne dépasse du plan', () => {
    for (const n of NORD) { const b = boite(maille(n)); expect(-b.max.z, n).toBeGreaterThanOrEqual(COUPE - 0.01); }
    for (const n of SUD) { const b = boite(maille(n)); expect(-b.min.z, n).toBeLessThanOrEqual(COUPE + 0.01); }
    expect(boite(maille('royale-mobilier-no')).max.x).toBeLessThanOrEqual(0.01); expect(boite(maille('royale-mobilier-ne')).min.x).toBeGreaterThanOrEqual(-0.01);
    // la taille ne perd rien : chaque bloc garde des triangles, et le nord en porte une part qui vaut d'être sortie du champ
    const tri = n => maille(n).tri, nord = NORD.reduce((t, n) => t + tri(n), 0), sud = SUD.reduce((t, n) => t + tri(n), 0);
    for (const n of [...NORD, ...SUD]) expect(tri(n), n).toBeGreaterThan(300);
    expect(nord / (nord + sud)).toBeGreaterThan(0.4);
    // réunis, mobilier et église couvrent la même étendue qu'un seul maillage (y de la rue au fond de la place)
    const tout = boite(reunir(paquet, 'royale-mobilier')); expect(-tout.max.z).toBeLessThan(215); expect(-tout.min.z).toBeGreaterThan(640);
  });
  it('vues de retour vers la place : les blocs du nord sont derrière la caméra, pas ceux du sud ; témoin face au nord', () => {
    for (const [x, y] of [[12.2, 299], [0, 492], [-43.7, 525]]) {
      const cam = cameraSud(x, y);
      for (const n of NORD) expect(derriere(cam, boite(maille(n))), `${n} depuis (${x} ; ${y})`).toBe(true);
      expect(derriere(cam, boite(maille('royale-mobilier')))).toBe(false);
    }
    // à ± 0,2 m du joueur, rien ne change autour de ces trois poses (la marge de 2 m de `derriere` est loin)
    for (const dy of [-0.2, 0.2]) for (const n of NORD) expect(derriere(cameraSud(-43.7, 525 + dy), boite(maille(n)))).toBe(true);
    // témoin : la même caméra tournée vers le nord les garde tous
    const nord = new THREE.PerspectiveCamera(60, 844 / 390, 0.1, 1600); nord.position.set(0, 2.9, -486); nord.lookAt(0, 1, -492); nord.updateMatrixWorld();
    for (const n of [...NORD, ...SUD]) expect(derriere(nord, boite(maille(n))), n).toBe(false);
  });
});
