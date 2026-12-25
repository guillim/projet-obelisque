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
  it('devantures du sud : baies renfoncées de 0,42 m (arcs) et 0,30 m (devantures droites), le mur ouvert devant chacune', () => {
    // rangée de l'ouest entre les palais et le carrefour : mur droit, face à l'est (+x) ; l'archivolte avance de 0,12 m
    const m = maille('royale-murs-dos'), P = m.att.position.a, N = m.att.normal.a, I = m.idx, r2 = v => Math.round(v * 100) / 100;
    const T = []; for (let i = 0; i < I.length; i += 3) { const t = [I[i], I[i + 1], I[i + 2]].map(k => [P[k * 3], -P[k * 3 + 2], P[k * 3 + 1], N[k * 3]]); if (t.every(q => q[1] > 199.4 && q[1] < 347.6 && q[2] < 5.81 && q[3] > 0.9)) T.push(t); }
    const xs = [...new Set(T.flatMap(t => t.map(q => r2(q[0]))))].sort((a, b) => a - b);
    expect(xs.length).toBe(4); expect(xs[1] - xs[0]).toBeCloseTo(0.12, 2); expect(xs[2] - xs[1]).toBeCloseTo(0.3, 2); expect(xs[3] - xs[2]).toBeCloseTo(0.12, 2);
    const a = x => T.filter(t => t.every(q => r2(q[0]) === x)), arcs = a(xs[0]), droites = a(xs[1]), mur = a(xs[2]);
    // un fond d'arc : 10 triangles ; une devanture droite : 2. Autant de baies de chaque sorte, à une près (les bouts de rangée)
    expect(droites.length / 2).toBeGreaterThanOrEqual(15); expect(arcs.length % 10).toBe(0); expect(Math.abs(arcs.length / 10 - droites.length / 2)).toBeLessThanOrEqual(1);
    const dedans = (y, z, t) => { const s = (i, j) => (t[j][1] - t[i][1]) * (z - t[i][2]) - (t[j][2] - t[i][2]) * (y - t[i][1]), d = [s(0, 1), s(1, 2), s(2, 0)]; return d.every(v => v >= -1e-6) || d.every(v => v <= 1e-6); };
    // témoin : le milieu d'un trumeau est bien couvert par le mur ; le milieu de chaque fond renfoncé ne l'est pas
    for (const t of [...arcs, ...droites]) { const y = (t[0][1] + t[1][1] + t[2][1]) / 3, z = (t[0][2] + t[1][2] + t[2][2]) / 3; expect(mur.some(q => dedans(y, z, q)), `mur devant (${y.toFixed(1)} ; ${z.toFixed(1)})`).toBe(false); }
    const ys = droites.map(t => (t[0][1] + t[1][1] + t[2][1]) / 3).sort((p, q) => p - q), trumeau = ys[0] + 3.8333 / 2;
    expect(mur.some(q => dedans(trumeau, 1.5, q))).toBe(true);
  });
  it('platanes : le lot porte la teinte du dessous du houppier et du bois, et le lecteur la rend', () => {
    const lot = paquet.inst.find(i => i.nom === 'arbres-pres-royale');
    expect(lot.teinte.voute.length).toBe(3); expect(lot.teinte.bois.length).toBe(3);
    for (const v of [...lot.teinte.voute, ...lot.teinte.bois]) { expect(v).toBeGreaterThan(1.1); expect(v).toBeLessThan(2); }
    // jaune-vert : moins de bleu que de vert sous les feuilles
    expect(lot.teinte.voute[2]).toBeLessThan(lot.teinte.voute[1] - 0.3);
  });
  it('contre-allées de l\u2019église : cônes et chaînes dans le solide de leur groupe, peinture à la hauteur de la dalle', () => {
    const groupes = paquet.sim.solides.filter(s => s.tag === 'zone-borne' && s.hh > 4);
    expect(groupes.length).toBe(16); for (const s of groupes) { expect(Math.abs(s.x)).toBeGreaterThan(28.6); expect(Math.abs(s.x)).toBeLessThan(29.1); expect(s.z).toBeGreaterThan(0.7); }
    // tout sommet du mobilier bas au bord de la contre-allée (cônes, chaînes) est dans un de ces solides : rien ne se traverse
    const P = reunir(paquet, 'royale-mobilier').att.position.a; let n = 0;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = -P[i + 2], z = P[i + 1]; if (Math.abs(x) < 28.6 || Math.abs(x) > 29.1 || y < 512 || y > 642 || z > 0.8) continue;
      n++; expect(groupes.some(s => Math.abs(x - s.x) <= s.hw + 0.02 && Math.abs(y - s.y) <= s.hh + 0.02), `sommet (${x.toFixed(2)} ; ${y.toFixed(2)})`).toBe(true);
    }
    // 16 groupes de 4 cônes à 5 pans (au moins 20 sommets par cône) et 3 chaînes
    expect(n).toBeGreaterThan(16 * 4 * 20);
    const Q = maille('royale-peinture').att.position.a; let chaussee = Infinity, allee = Infinity, m = 0;
    for (let i = 0; i < Q.length; i += 3) { const x = Math.abs(Q[i]), y = -Q[i + 2]; if (x > 28.4 && x < 35 && y > 506 && y < 648) { m++; allee = Math.min(allee, Q[i + 1]); } else chaussee = Math.min(chaussee, Q[i + 1]); }
    // 2 côtés × (1 rive + 24 traits + 2 passages) rubans de 4 sommets ; sur la dalle, donc plus haut que la peinture de la chaussée
    expect(m).toBe(2 * 27 * 4); expect(allee).toBeGreaterThan(chaussee + 0.05);
  });
});
