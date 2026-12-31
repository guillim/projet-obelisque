// T706 : correction après relecture du boulevard Malesherbes (docs/lieux/malesherbes.md). Sur les vrais paquets : aucune texture vide nulle part, la place de la
// Madeleine vue porte fermée avec son sol et ce qui la ferme au sud, les potelets aux seuls coins, des sièges ; et les deux tris qui ôtent des appels hors champ.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { nomPaquet, ZONES } from '@shared/zones';
import { siegesDe } from '@shared/siege';
import { horsAxe, MARGE_AXE, traversDe } from '../src/zones/ecran';
import { derriere, horsChamp } from '../src/zones/inst';
import { deBase64, decompresser } from '../src/zones/paquet';
import { charger } from './lieu/monde.mjs';

const DOSSIER = path.resolve(import.meta.dirname, '../public/zones');
const M = (await charger('malesherbes', false)).paquet, P = (await charger('madeleine', false)).paquet, cat = ZONES.find(z => z.nom === 'malesherbes');
const [ox, oy, cap] = JSON.parse(fs.readFileSync(new URL('../../tools/lieux/malesherbes/fiche.json', import.meta.url), 'utf8')).paquet.style.repere, a = (cap - 90) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
/** Mètres du jeu -> repère de la rue (x en travers, y le long). */
const rue = (x, y) => [(x - ox) * c + (y - oy) * s, (y - oy) * c - (x - ox) * s];
const maille = (p, nom) => p.mailles.find(m => m.nom === nom);

/** Les textures sans un point d'un paquet, principal ou annexe, lues dans son en-tête. */
async function vides(texte, abimer = d => d) {
  const brut = await decompresser(deBase64(texte)), n = new DataView(brut.buffer, brut.byteOffset).getUint32(4, true);
  return abimer(JSON.parse(new TextDecoder().decode(brut.subarray(8, 8 + n)))).tex.filter(t => !(t.l > 0 && t.h > 0 && t.o[1] > 0)).map(t => t.nom);
}

describe('T706 : textures', () => {
  const fichiers = fs.readdirSync(DOSSIER).filter(f => f.endsWith('.txt'));
  it('aucun paquet, principal ou annexe, ne porte de texture vide ; témoin : une hauteur mise à 0', async () => {
    const r = {}; for (const f of fichiers) { const v = await vides(fs.readFileSync(path.join(DOSSIER, f), 'utf8')); if (v.length) r[f] = v; }
    expect(fichiers.length).toBeGreaterThan(ZONES.length); expect(r).toEqual({});
    expect(await vides(fs.readFileSync(path.join(DOSSIER, nomPaquet(ZONES.find(z => z.nom === 'madeleine'))), 'utf8'), d => { d.tex[0].h = 0; return d; })).toEqual(['sol']);
  });
  it('porte fermée, le sol de la place est celui du paquet de la place, au même endroit', () => {
    const feuille = (p, nom, u, v) => { const t = p.tex.find(q => q.nom === nom), k = (Math.floor((v - Math.floor(v)) * t.h) * t.l + Math.floor((u - Math.floor(u)) * t.l)) * t.c; return t.data[k]; };
    /** Triangles posés à plat d'un sol, en [x, y] et uv. */
    const plats = m => { const A = m.att.position.a, U = m.att.uv.a, r = []; for (let i = 0; i < m.idx.length; i += 3) { const t = [0, 1, 2].map(q => m.idx[i + q]); if (t.every(q => A[3 * q + 1] > -0.05)) r.push(t.map(q => [A[3 * q], -A[3 * q + 2], U[2 * q], U[2 * q + 1]])); } return r; };
    const en = (T, x, y) => { for (const [p, q, r] of T) { const d = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]); if (Math.abs(d) < 0.05) continue; const v = ((x - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (y - p[1])) / d, w = ((q[0] - p[0]) * (y - p[1]) - (x - p[0]) * (q[1] - p[1])) / d; if (v >= 0 && w >= 0 && v + w <= 1) return [2, 3].map(k => p[k] + v * (q[k] - p[k]) + w * (r[k] - p[k])); } return null; };
    const ici = plats(maille(M, 'loin-madeleine-sol')), la = plats(maille(P, 'madeleine-sol')); let n = 0, pareils = 0;
    for (let x = -62; x < -24; x += 1.7) for (let y = 484; y < 566; y += 2.3) { const g = en(ici, x, y), h = en(la, x, y); if (!g || !h) continue; n++; if (Math.abs(feuille(M, 'loin-madeleine-sol', ...g) - feuille(P, 'sol', ...h)) <= 24) pareils++; }
    expect(n).toBeGreaterThan(500); expect(pareils / n).toBeGreaterThan(0.9);
  });
  it('porte fermée, la place est fermée au sud par ce qu\'elle montre elle-même de la rue Royale', () => {
    const vrais = new Set(P.mailles.filter(m => m.nom.startsWith('repli-royale-')).flatMap(m => { const A = m.att.position.a, r = []; for (let i = 0; i < A.length; i += 3) r.push(`${A[i].toFixed(2)} ${A[i + 1].toFixed(2)} ${A[i + 2].toFixed(2)}`); return r; }));
    let n = 0; for (const m of M.mailles) if (m.nom.startsWith('loin-madeleine-mur') || m.nom === 'loin-madeleine-feuilles') { const A = m.att.position.a; for (let i = 0; i < A.length; i += 3) n += vrais.has(`${A[i].toFixed(2)} ${A[i + 1].toFixed(2)} ${A[i + 2].toFixed(2)}`); }
    expect(n).toBeGreaterThan(60);
  });
});

describe('T706 : rue', () => {
  it('les potelets ferment des coins, plus aucune file le long des vitrines', () => {
    const L = M.sim.solides.filter(q => q.tag === 'zone-potelet').map(q => rue(q.x, q.y)); let file = 0;
    for (const [x, y] of L) { const m = L.filter(q => Math.abs(q[0] - x) < 0.6 && q[1] >= y).sort((p, q) => p[1] - q[1]); let k = 1; while (k < m.length && m[k][1] - m[k - 1][1] < 1.6) k++; file = Math.max(file, m[k - 1][1] - y); }
    expect(L.length).toBeLessThan(260); expect(file).toBeLessThan(9);
  });
  it('les bancs des deux abris et les chaises des terrasses sont des sièges au devant libre', () => {
    const S = siegesDe(M.sim, M.vie, M.inst).map(q => ({ ...q, r: rue(q.x, q.y) }));
    for (const y of [92, 150]) expect(S.filter(q => Math.abs(q.r[1] - y) < 1.5).length, `abri ${y}`).toBe(3);
    expect(S.length).toBeGreaterThan(30);
  });
});

describe('T706 : tris', () => {
  const boite = m => new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(m.att.position.a, 3)), cam = (x, y, h) => { const k = new THREE.PerspectiveCamera(60, 844 / 390, 0.1, 1600); k.position.set(x, 2.9, -y); k.lookAt(x + Math.cos(h), 2.9, -(y + Math.sin(h))); k.updateMatrixWorld(); return k; };
  it('hors champ : une boîte n\'est ôtée que si aucun de ses coins ni de ses bords n\'est dans l\'image', () => {
    const v = new THREE.Vector3(); let otes = 0;
    for (const m of [...M.mailles, ...P.mailles]) { if (m.modele) continue; const b = boite(m); for (let h = 0; h < 6.28; h += 0.4) { const k = cam(-12, 661, h); if (!horsChamp(k, b)) continue; if (!derriere(k, b)) otes++;
      for (let i = 0; i < m.att.position.a.length; i += 9) { v.fromArray(m.att.position.a, i).project(k); expect(Math.abs(v.x) > 1 || v.z > 1).toBe(true); } } }
    expect(otes).toBeGreaterThan(50);
  });
  it('hors de l\'axe du boulevard, sa vue de Saint-Augustin est éteinte, sans battre au bord', () => {
    expect(horsAxe(cat, -12, 661, false)).toBe(true); expect(horsAxe(cat, -64, 512, false)).toBe(false); expect(horsAxe({ ...cat, axe: undefined }, -12, 661, false)).toBe(false);
    // un pas de 0,2 m autour du seuil ne rallume ni n'éteint deux fois
    const t = d => [cat.x - cat.ny * d - cat.nx * -500, cat.y + cat.nx * d - cat.ny * -500]; expect(Math.abs(traversDe(cat, ...t(20)))).toBeCloseTo(20, 3);
    let on = false, n = 0; for (let k = 0; k < 40; k++) { const v = horsAxe(cat, ...t(cat.axe + (k % 2 ? 0.2 : -0.2)), on); if (v !== on) n++; on = v; } expect(n).toBe(1); expect(MARGE_AXE).toBeGreaterThanOrEqual(2);
  });
});
