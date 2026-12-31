// T284 (docs/domaines/zones.md) : platanes de la rue Royale et de la place de la Madeleine. Lu dans le paquet publié, sans navigateur.
import { describe, expect, it } from 'vitest';
import { rueEtPlace } from './blocs-zone.mjs';
import * as THREE from 'three';
import { ROYALE_MURS } from '../../shared/zones';
import { derriere, MARGE_MODELE, niveauModele } from '../src/zones/inst';
import { BAS, BOIS, boisSousImage } from '../src/decor/feuillage';
import { Maille, MASSIF, PLATANES_LOIN, platanesLoin, relaisRoyale } from '../src/lointain';
import { CARTE_N } from '../src/decor/arbres-loin';

const { CAT, paquet, rue, place } = await rueEtPlace();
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
// T302 : les mêmes maillages portent aussi les cartes de fleurs des baraques et des parterres (moins de 1 m de large) ; seules les
// touffes des arbres (plus de 4 m de large) sont comptées ici
const FEUILLES = HOUPPIERS.flatMap(n => { const P = maille(n).att.position.a, r = [];
  for (let i = 0; i < P.length; i += 12) if (Math.hypot(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]) > 2) for (let k = i; k < i + 12; k += 3) r.push([P[k], -P[k + 2], P[k + 1]]);
  return r; });
const autour = (x, y, r) => FEUILLES.filter(f => Math.hypot(f[0] - x, f[1] - y) < r);

describe('T284 : platanes de la rue Royale', () => {
  it('B650 : la tuile d\u2019écorce s\u2019efface à la fourche des platanes (elle rayait les charpentières en travers), et jamais sur le bois de la place', () => {
    const bois = paquet.mats.find(d => d.nom === 'z-platane'), h0 = bois.uni.uEcHaut, P = maille('platane').att.position.a, rangs = new Map();
    expect(Object.keys(bois.uni)).toEqual(['uEcHaut']);
    // la fourche du modèle : l'anneau le plus haut d'au moins huit sommets (fût à huit pans, départ commun des charpentières à trois pans)
    for (let i = 1; i < P.length; i += 3) { const y = Math.round(P[i] * 1000) / 1000; rangs.set(y, (rangs.get(y) || 0) + 1); }
    const fourche = Math.max(...[...rangs].filter(r => r[1] >= 8).map(r => r[0])), haut = [...rangs.keys()].filter(y => y > h0 + BOIS.fondu);
    expect(h0).toBeLessThan(fourche); expect(h0 + BOIS.fondu).toBeGreaterThan(fourche);
    expect(hauteur(h0, 1)).toBeGreaterThan(0.9 * hauteur(fourche, 1)); expect(haut.length).toBeGreaterThanOrEqual(8);
    // le crochet du bois de la place : sans paquet, la hauteur est hors de tout arbre (rien ne change sur la place ni au jardin)
    const m = new THREE.MeshLambertMaterial(), sh = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>' };
    boisSousImage(m); m.onBeforeCompile(sh, null);
    expect(sh.uniforms.uEcHaut.value).toBeGreaterThan(100); expect(sh.fragmentShader).toContain('smoothstep( uEcHaut, uEcHaut + ' + BOIS.fondu.toFixed(4));
  });
  it('plus aucune copie de l\u2019arbre de la place : un bois du paquet sur le bois de la place, en trois niveaux nommés par le lot', () => {
    expect(paquet.inst.some(i => i.modele === 'arbre' || i.modele === 'arbre-loin')).toBe(false);
    expect(lot.modele).toBe('platane'); expect(lot.mat).toBe('z-platane'); expect(lot.poses.length / 5).toBe(86);
    // T302 (B636) : le bois des platanes dérive du bois de la place et n'y change que la tuile d'écorce, apportée par le paquet
    const bois = paquet.mats.find(d => d.nom === 'z-platane'), tuile = paquet.tex.find(t => t.nom === bois.tex.uEcorce);
    expect(bois.base).toBe('bois-arbre'); expect(Object.keys(bois.tex)).toEqual(['uEcorce']); expect([tuile.c, tuile.rep, tuile.l, tuile.h]).toEqual([1, true, 256, 256]);
    const noms = [lot.modele, ...lot.niveaux.map(v => v[0])], tri = noms.map(n => maille(n).tri);
    expect(noms.length).toBe(3); expect(tri[0]).toBeGreaterThan(tri[1] * 2); expect(tri[1]).toBeGreaterThan(tri[2] * 2); expect(tri[0]).toBeLessThanOrEqual(170);
    for (const n of noms) { const m = maille(n); expect(m.modele).toBe(true); expect(m.mat).toBe('z-platane'); expect(Object.keys(m.att).sort().map(k => `${k}:${m.att[k].t}`).join(' ')).toBe('color:3 normal:3 position:3'); }
    // le bois de la place n'est dessiné qu'en instances : un maillage ordinaire sur lui lierait un programme
    for (const m of paquet.mailles) if (!m.modele) { expect(m.mat).not.toBe('bois-arbre'); expect(m.mat).not.toBe('z-platane'); }
  });
  it('niveaux du bois : rien ne change à ± 0,2 m d\u2019un seuil, la marge fait basculer', () => {
    const S = lot.niveaux.map(v => v[1]); expect(S.length).toBe(2); expect(S[1]).toBeGreaterThan(S[0] + 2 * MARGE_MODELE);
    for (let k = 0; k < S.length; k++) for (const avant of [k, k + 1]) for (const e of [-0.2, 0, 0.2]) expect(niveauModele(S[k] + e, avant, S)).toBe(avant);
    expect(niveauModele(S[0] + MARGE_MODELE + 0.1, 0, S)).toBe(1); expect(niveauModele(S[1] - MARGE_MODELE - 0.1, 2, S)).toBe(1);
  });
  it('fût nu jusqu\u2019à la fourche, cime à 14,2 m par le shader du bois de la place ; écorce pâle en plaques, de même clarté aux trois niveaux', () => {
    const pres = maille('platane'), P = pres.att.position.a, C = pres.att.color.a;
    let cime = 0; for (let i = 1; i < P.length; i += 3) cime = Math.max(cime, hauteur(P[i], 1));
    // la hauteur du modèle a été calculée à l'envers du shader : si `BOIS` ou `BAS` changent sans refaire le paquet, ce contrôle tombe
    expect(cime).toBeCloseTo(14.2, 2);
    // sous la fourche (4 m), rien que le fût : aucun sommet à plus de 0,45 m de l'axe
    for (let i = 0; i < P.length; i += 3) if (hauteur(P[i + 1], 1) < 3.8) expect(Math.hypot(P[i], P[i + 2])).toBeLessThan(0.45);
    const tons = (n, h0 = 0.9, h1 = 4.1) => { const m = maille(n), Q = m.att.position.a, K = m.att.color.a, r = []; for (let i = 0; i < Q.length; i += 3) { const h = hauteur(Q[i + 1], 1); if (h >= h0 && h < h1) r.push(lum(K, i)); } return r; };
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
    // rue au sud de y = 470, place par côté (T302 : les parterres du palier de l'église, à 3,2 m de l'axe et plus, sont dans ces blocs)
    const b = HOUPPIERS.map(n => boite(maille(n)));
    expect(-b[0].min.z).toBeLessThan(470); expect(-b[1].max.z).toBeGreaterThan(500); expect(b[1].max.x).toBeLessThan(-3); expect(b[2].min.x).toBeGreaterThan(3);
    // dos à la Madeleine depuis (0 ; 492), les deux blocs de la place sont derrière la caméra ; témoin : face au nord
    const cam = (x, y, sens) => { const c = new THREE.PerspectiveCamera(60, 844 / 390, 0.1, 1600); c.position.set(x, 2.9, -(y - 6 * sens)); c.lookAt(x, 1, -y); c.updateMatrixWorld(); return c; };
    expect(derriere(cam(0, 492, -1), b[1])).toBe(true); expect(derriere(cam(0, 492, -1), b[2])).toBe(true); expect(derriere(cam(0, 492, -1), b[0])).toBe(false);
    expect(derriere(cam(0, 492, 1), b[1])).toBe(false);
  });
  it('chaque platane a son houppier : feuilles au-dessus de la tête, charpentières dedans, fût dessous ; lumière cuite', () => {
    const pres = maille('platane');
    // quinze faces de quatre sommets par arbre ; T566 : huit houppiers de plus au loin, boulevard Malesherbes, sans copie du modèle
    expect(FEUILLES.length).toBe((lot.poses.length / 5 + 8) * 60);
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
    for (const c of soleil) expect(c[1] - c[2]).toBeGreaterThan(0.08);
  });
  it('budget : moins de 60 000 triangles à l\u2019endroit le plus chargé, copies comprises à leur niveau, et au plus 40 appels de dessin', () => {
    // T566 : lieu par lieu, chacun avec sa vue de l'autre ; réunis, ils ne sont plus un paquet
    for (const { cat, paquet } of [rue, place]) {
    const lot = paquet.inst[0], maille = n => paquet.mailles.find(m => m.nom === n), fixes = paquet.mailles.filter(m => !m.modele).reduce((n, m) => n + m.tri, 0), S = lot.niveaux.map(v => v[1]), T = [lot.modele, ...lot.niveaux.map(v => v[0])].map(n => maille(n).tri);
    // le pire : chaque copie au niveau le plus fin que sa marge permet (le joueur s'en éloigne)
    const ici = (x, y) => { let t = 0; for (let k = 0; k < lot.poses.length; k += 5) { const d = Math.hypot(lot.poses[k] - x, -lot.poses[k + 2] - y); t += T[d < S[0] + MARGE_MODELE ? 0 : d < S[1] + MARGE_MODELE ? 1 : 2]; } return t; };
    let pire = 0, loin = 1e9;
    for (const [cx, cy, hw, hh] of cat.aire) for (let x = cx - hw; x <= cx + hw; x += 2) for (let y = cy - hh; y <= cy + hh; y += 2) { const t = ici(x, y); pire = Math.max(pire, t); loin = Math.min(loin, t); }
    expect(fixes + pire, cat.nom).toBeLessThan(60000); expect(pire, cat.nom).toBeGreaterThan(loin * 3);
    expect(paquet.mailles.filter(m => !m.modele).length, cat.nom).toBeLessThanOrEqual(40);
    }
  });
  it('feuille de sol : luminance par pas de 3 (le grain de l\u2019enrobé ne se comprime pas autrement), paquet sous 2 Mo', () => {
    const t = paquet.tex.find(q => q.nom === 'sol'); expect(t.c).toBe(2);
    const vus = new Set(); for (let i = 0; i < t.data.length; i += 2) vus.add(t.data[i] % 3);
    expect([...vus]).toEqual([1]); for (const z of [rue, place]) expect(z.paquet.octets).toBeLessThan(z.cat.octetsMax);
  });
  it('relais à la porte : le lointain de la place porte les rangs de platanes là où le paquet les plante, dans un maillage que la zone remplace', () => {
    expect(CAT.remplace).toContain('lointain-royale');
    const dans = PLATANES_LOIN.map(() => 0);
    for (let k = 0; k < lot.poses.length; k += 5) { const x = lot.poses[k], y = -lot.poses[k + 2], b = PLATANES_LOIN.findIndex(q => x > q[0] && x < q[1] && y > q[2] && y < q[3]); expect(b, `arbre en (${x} ; ${y})`).toBeGreaterThanOrEqual(0); dans[b]++; }
    for (const n of dans) expect(n).toBeGreaterThanOrEqual(4);
    // T322 : des images d'arbres, chacune dans sa bande (à 1 m près), aussi hautes que les platanes du paquet
    const hauts = FEUILLES.map(f => f[2]), P = platanesLoin(), cimes = []; expect(platanesLoin()).toEqual(P);
    for (let k = 0; k < P.length; k += CARTE_N) { expect(PLATANES_LOIN.some(q => P[k] > q[0] - 1 && P[k] < q[1] + 1 && P[k + 1] > q[2] - 1 && P[k + 1] < q[3] + 1)).toBe(true); cimes.push(P[k + 2] * MASSIF.haut); }
    expect(Math.max(...cimes)).toBeLessThan(Math.max(...hauts) + 1.5); expect(Math.min(...cimes)).toBeGreaterThan(13);
    // un rez-de-chaussée par mur du relevé, des souches ; aucun tirage : deux constructions identiques
    const faire = () => { const m = new Maille(() => [1, 1, 1]); relaisRoyale(m); return m; }, m = faire();
    expect(m.i.length / 3).toBeGreaterThanOrEqual(ROYALE_MURS.length * 2 * 2); expect(faire().p).toEqual(m.p);
  });
  it('mur de fond derrière les façades : dans le maillage du sol (jamais tramé), tourné vers la rue, derrière les baies renfoncées', () => {
    const m = maille('royale-sol'), P = m.att.position.a, U = m.att.uv.a, I = m.idx, fonds = [];
    for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]], h = [a, b, c].map(v => P[v * 3 + 1]);
      if (Math.max(...h) - Math.min(...h) < 3) continue;
      const A = new THREE.Vector3(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]), n = new THREE.Vector3(P[b * 3], P[b * 3 + 1], P[b * 3 + 2]).sub(A).cross(new THREE.Vector3(P[c * 3], P[c * 3 + 1], P[c * 3 + 2]).sub(A)).normalize();
      expect(Math.abs(n.y)).toBeLessThan(1e-6); expect([U[a * 2], U[a * 2 + 1]]).toEqual([U[b * 2], U[b * 2 + 1]]); expect([U[a * 2], U[a * 2 + 1]]).toEqual([U[c * 2], U[c * 2 + 1]]);
      fonds.push({ x: (P[a * 3] + P[b * 3] + P[c * 3]) / 3, y: -(P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3, nx: n.x, ny: -n.z, haut: Math.max(...h) }); }
    expect(fonds.length).toBeGreaterThanOrEqual(20);
    const aire = (x, y) => CAT.aire.some(q => Math.abs(x - q[0]) <= q[2] && Math.abs(y - q[1]) <= q[3]);
    // rue au sud du carrefour (T566 : le fond est à 1,75 m derrière le mur, au dos des vitrines) : 2,4 m devant lui on est dans la rue, 1,2 m derrière on n'y est pas (témoin) ; il est derrière le mur de 0,5 m au moins
    const rue = fonds.filter(f => f.y > 205 && f.y < 340 && Math.abs(f.ny) < 0.1); expect(rue.length).toBeGreaterThanOrEqual(4);
    for (const f of rue) { expect(aire(f.x + 2.4 * f.nx, f.y)).toBe(true); expect(aire(f.x - 1.2 * f.nx, f.y)).toBe(false); expect(f.haut).toBeGreaterThan(6);
      expect(Math.abs(f.x)).toBeGreaterThan((f.x < 0 ? ROYALE_MURS[0][2] : ROYALE_MURS[0][3]) + 0.5); }
  });
});
