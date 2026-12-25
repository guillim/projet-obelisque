// T284 (docs/domaines/zones.md) : platanes de la rue Royale et de la place de la Madeleine. Lu dans le paquet publié, sans navigateur.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { ZONES, nomPaquet } from '../../shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { derriere, MARGE_MODELE, niveauModele } from '../src/zones/inst';
import { BAS, BOIS } from '../src/decor/feuillage';

const CAT = ZONES.find(z => z.nom === 'royale'), texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const maille = nom => paquet.mailles.find(m => m.nom === nom);
const lot = paquet.inst.find(i => i.nom === 'platanes'), HOUPPIERS = ['royale-platanes', 'royale-platanes-no', 'royale-platanes-ne'];
const boite = m => { const b = new THREE.Box3(), P = m.att.position.a, v = new THREE.Vector3(); for (let i = 0; i < P.length; i += 3) b.expandByPoint(v.set(P[i], P[i + 1], P[i + 2])); return b; };
/** Hauteur réelle (m) d'un sommet du bois une fois passé le shader de la place (`boisSousImage`, decor/feuillage.ts), à l'échelle `s`. */
const hauteur = (y, s) => s * (y + (BAS / s + BOIS.entre - BOIS.cime) * Math.min(1, Math.max(0, (y - BOIS.fourche) / (BOIS.cime - BOIS.fourche))));
/** Sommets du modèle posés comme le jeu pose la copie `k` : (x, y de la simulation, hauteur). */
const poser = (m, k) => { const P = m.att.position.a, p = lot.poses, c = Math.cos(p[k + 3]), s = Math.sin(p[k + 3]), e = p[k + 4], r = [];
  for (let i = 0; i < P.length; i += 3) { const x = e * P[i], z = e * P[i + 2]; r.push([p[k] + x * c + z * s, -(p[k + 2] - x * s + z * c), hauteur(P[i + 1], e)]); }
  return r; };
const lum = (c, i) => 0.2126 * c[i] + 0.7152 * c[i + 1] + 0.0722 * c[i + 2];
/** Feuilles (sommets des cartes) à moins de `r` m de l'axe d'un arbre. */
const FEUILLES = HOUPPIERS.flatMap(n => { const P = maille(n).att.position.a, r = []; for (let i = 0; i < P.length; i += 3) r.push([P[i], -P[i + 2], P[i + 1]]); return r; });
const autour = (x, y, r) => FEUILLES.filter(f => Math.hypot(f[0] - x, f[1] - y) < r);

describe('T284 : platanes de la rue Royale', () => {
  it('plus aucune copie de l\u2019arbre de la place : un bois du paquet sur le bois de la place, en trois niveaux nommés par le lot', () => {
    expect(paquet.inst.some(i => i.modele === 'arbre' || i.modele === 'arbre-loin')).toBe(false);
    expect(lot.modele).toBe('platane'); expect(lot.mat).toBe('bois-arbre'); expect(lot.poses.length / 5).toBe(86);
    const noms = [lot.modele, ...lot.niveaux.map(v => v[0])], tri = noms.map(n => maille(n).tri);
    expect(noms.length).toBe(3); expect(tri[0]).toBeGreaterThan(tri[1] * 2); expect(tri[1]).toBeGreaterThan(tri[2] * 2); expect(tri[0]).toBeLessThanOrEqual(160);
    for (const n of noms) { const m = maille(n); expect(m.modele).toBe(true); expect(m.mat).toBe('bois-arbre'); expect(Object.keys(m.att).sort().map(k => `${k}:${m.att[k].t}`).join(' ')).toBe('color:3 normal:3 position:3'); }
    // le bois de la place n'est dessiné qu'en instances : un maillage ordinaire sur lui lierait un programme
    for (const m of paquet.mailles) if (!m.modele) expect(m.mat).not.toBe('bois-arbre');
  });
  it('niveaux du bois : rien ne change à ± 0,2 m d\u2019un seuil, la marge fait basculer', () => {
    const S = lot.niveaux.map(v => v[1]); expect(S.length).toBe(2); expect(S[1]).toBeGreaterThan(S[0] + 2 * MARGE_MODELE);
    for (let k = 0; k < S.length; k++) for (const avant of [k, k + 1]) for (const e of [-0.2, 0, 0.2]) expect(niveauModele(S[k] + e, avant, S)).toBe(avant);
    expect(niveauModele(S[0] + MARGE_MODELE + 0.1, 0, S)).toBe(1); expect(niveauModele(S[1] - MARGE_MODELE - 0.1, 2, S)).toBe(1);
  });
  it('fût haut et nu, cime à 14,2 m par le shader du bois de la place ; écorce pâle en plaques, de même clarté aux trois niveaux', () => {
    const pres = maille('platane'), P = pres.att.position.a, C = pres.att.color.a;
    let cime = 0; for (let i = 1; i < P.length; i += 3) cime = Math.max(cime, hauteur(P[i], 1));
    // la hauteur du modèle a été calculée à l'envers du shader : si `BOIS` ou `BAS` changent sans refaire le paquet, ce contrôle tombe
    expect(cime).toBeCloseTo(14.2, 2);
    // sous 5 m, rien que le fût : aucun sommet à plus de 0,45 m de l'axe
    for (let i = 0; i < P.length; i += 3) if (hauteur(P[i + 1], 1) < 5) expect(Math.hypot(P[i], P[i + 2])).toBeLessThan(0.45);
    const tons = (n, h0 = 0.9, h1 = 5.8) => { const m = maille(n), Q = m.att.position.a, K = m.att.color.a, r = []; for (let i = 0; i < Q.length; i += 3) { const h = hauteur(Q[i + 1], 1); if (h >= h0 && h < h1) r.push(lum(K, i)); } return r; };
    const l = tons('platane'), moy = a => a.reduce((s, v) => s + v, 0) / a.length;
    // pâle : l'écorce des marronniers de la place est à 0,17 au plus ; en plaques : claires et sombres en parts comparables
    expect(moy(l)).toBeGreaterThan(0.3); expect(Math.max(...l) / Math.min(...l)).toBeGreaterThan(2.5);
    const claires = l.filter(v => v > 0.4).length / l.length; expect(claires).toBeGreaterThan(0.25); expect(claires).toBeLessThan(0.75);
    expect(Math.abs(moy(tons('platane-moyen')) / moy(l) - 1)).toBeLessThan(0.3); expect(Math.abs(moy(tons('platane-loin', 0, 99)) / moy(l) - 1)).toBeLessThan(0.1);
    expect(C.length).toBe(P.length);
  });
  it('houppiers : cartes découpées sur le matériau ajouré de la place, une petite feuille de touffes, en trois blocs', () => {
    const mat = paquet.mats.find(d => d.nom === 'z-feuilles'); expect(mat.base).toBe('ajoure'); expect(mat.tex).toEqual({ map: 'feuilles' });
    const t = paquet.tex.find(q => q.nom === 'feuilles'); expect([t.l, t.h, t.c, t.type]).toEqual([512, 256, 0, 'image/webp']);
    for (const n of HOUPPIERS) { const m = maille(n); expect(m.mat).toBe('z-feuilles'); expect(m.modele).toBe(false); expect(m.tri).toBeGreaterThan(500);
      expect(Object.keys(m.att).sort().map(k => `${k}:${m.att[k].t}`).join(' ')).toBe('color:3 normal:3 position:3 uv:2'); }
    // rue au sud de y = 470, place par côté
    const b = HOUPPIERS.map(n => boite(maille(n)));
    expect(-b[0].min.z).toBeLessThan(470); expect(-b[1].max.z).toBeGreaterThan(500); expect(b[1].max.x).toBeLessThan(-25); expect(b[2].min.x).toBeGreaterThan(25);
    // dos à la Madeleine depuis (0 ; 492), les deux blocs de la place sont derrière la caméra ; témoin : face au nord
    const cam = (x, y, sens) => { const c = new THREE.PerspectiveCamera(60, 844 / 390, 0.1, 1600); c.position.set(x, 2.9, -(y - 6 * sens)); c.lookAt(x, 1, -y); c.updateMatrixWorld(); return c; };
    expect(derriere(cam(0, 492, -1), b[1])).toBe(true); expect(derriere(cam(0, 492, -1), b[2])).toBe(true); expect(derriere(cam(0, 492, -1), b[0])).toBe(false);
    expect(derriere(cam(0, 492, 1), b[1])).toBe(false);
  });
  it('chaque platane a son houppier : feuilles au-dessus de la tête, charpentières dedans, fût dessous ; lumière cuite', () => {
    const pres = maille('platane');
    // quinze faces de quatre sommets par arbre
    expect(FEUILLES.length).toBe(lot.poses.length / 5 * 60);
    for (let k = 0; k < lot.poses.length; k += 5) {
      const x = lot.poses[k], y = -lot.poses[k + 2], f = autour(x, y, 5.5); expect(f.length, `arbre ${k / 5}`).toBeGreaterThanOrEqual(40);
      const z = f.map(q => q[2]), bas = Math.min(...z), haut = Math.max(...z);
      expect(bas).toBeGreaterThan(4.2); expect(haut).toBeGreaterThan(13); expect(haut).toBeLessThan(24);
      const bx = [Math.min(...f.map(q => q[0])), Math.max(...f.map(q => q[0]))], by = [Math.min(...f.map(q => q[1])), Math.max(...f.map(q => q[1]))];
      for (const v of poser(pres, k)) {
        // pointes des charpentières (au-dessus de 10 m × l'échelle) dans la boîte des feuilles ; le fût à 3 m est dessous (témoin)
        if (v[2] > 10 * lot.poses[k + 4]) { expect(v[0]).toBeGreaterThan(bx[0]); expect(v[0]).toBeLessThan(bx[1]); expect(v[1]).toBeGreaterThan(by[0]); expect(v[1]).toBeLessThan(by[1]); expect(v[2]).toBeLessThan(haut); }
        if (v[2] < 3) expect(v[2]).toBeLessThan(bas);
      }
    }
    // lumière cuite : des cartes au soleil plus claires et plus jaunes que celles à l'ombre des immeubles (vert ≥ rouge, bleu en retrait)
    const tons = HOUPPIERS.flatMap(n => { const c = maille(n).att.color.a, r = []; for (let i = 0; i < c.length; i += 12) r.push([c[i + 6], c[i + 7], c[i + 8]]); return r; });
    const soleil = tons.filter(c => c[1] > 1.0), ombre = tons.filter(c => c[1] < 0.75 && c[2] > c[0]);
    expect(soleil.length).toBeGreaterThan(200); expect(ombre.length).toBeGreaterThan(20);
    for (const c of soleil) expect(c[1] - c[2]).toBeGreaterThan(0.15);
  });
  it('budget : moins de 60 000 triangles à l\u2019endroit le plus chargé, copies comprises à leur niveau, et au plus 40 appels de dessin', () => {
    const fixes = paquet.mailles.filter(m => !m.modele).reduce((n, m) => n + m.tri, 0), S = lot.niveaux.map(v => v[1]), T = [lot.modele, ...lot.niveaux.map(v => v[0])].map(n => maille(n).tri);
    // le pire : chaque copie au niveau le plus fin que sa marge permet (le joueur s'en éloigne)
    const ici = (x, y) => { let t = 0; for (let k = 0; k < lot.poses.length; k += 5) { const d = Math.hypot(lot.poses[k] - x, -lot.poses[k + 2] - y); t += T[d < S[0] + MARGE_MODELE ? 0 : d < S[1] + MARGE_MODELE ? 1 : 2]; } return t; };
    let pire = 0, loin = 1e9;
    for (const [cx, cy, hw, hh] of CAT.aire) for (let x = cx - hw; x <= cx + hw; x += 2) for (let y = cy - hh; y <= cy + hh; y += 2) { const t = ici(x, y); pire = Math.max(pire, t); loin = Math.min(loin, t); }
    expect(fixes + pire).toBeLessThan(60000); expect(pire).toBeGreaterThan(loin * 3);
    expect(paquet.mailles.filter(m => !m.modele).length + T.length).toBeLessThanOrEqual(40);
  });
  it('feuille de sol : luminance par pas de 3 (le grain de l\u2019enrobé ne se comprime pas autrement), paquet sous 2 Mo', () => {
    const t = paquet.tex.find(q => q.nom === 'sol'); expect(t.c).toBe(2);
    const vus = new Set(); for (let i = 0; i < t.data.length; i += 2) vus.add(t.data[i] % 3);
    expect([...vus]).toEqual([1]); expect(texte.length).toBeLessThan(CAT.octetsMax);
  });
});
