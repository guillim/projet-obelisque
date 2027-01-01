// T371 : niveau fin des corps de foule, repris des modèles du paquet déjà en mémoire. Vue du concert construite sans page, avec le paquet
// commité ; on lit ce qui est dessiné. T371_MESURE=1 affiche les chiffres.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd } from '@shared/concert';
import { addAmbient } from '@shared/ambiance';
import { makeProps } from '@shared/world';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { fichierPaquet } from './paquet-commite';
import { buildConcertView, type ConcertView } from '../src/concert';
import { FIN_LOD } from '../src/foule-fin-data';
import { inflateRaw } from '../src/blob';
import { FOULE, geometriesFoule } from '../src/personnages/foule';
import { B } from '../src/personnages/squelette';
import { FIN, PALIERS, GARDE_M, listeFine, niveauFoule, poserFin } from '../src/personnages/foule-fine';
import { lireGeo, uneFois } from '../src/personnages/proches';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const dire = (...a: unknown[]) => { if (process.env.T371_MESURE) process.stderr.write('T371 ' + a.join(' ') + '\n'); };
const NEAR = 24, MAN = (JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] }).modeles;
const octets = (nom: string) => inflateRaw(Uint8Array.from(atob(fichierPaquet(`${nom}-geo`)), c => c.charCodeAt(0)), MAN.find(m => m.nom === nom)!.fichiers.geo.taille).buffer as ArrayBuffer;
const crc = (s: string) => { let c = -1; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i); for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
/** Liste brute des mèches telle que livrée (avant lireGeo), et points quantifiés. */
function mechesLivrees(buf: ArrayBuffer): { ix: Uint16Array; qp: Uint16Array } | null {
  const d = new DataView(buf), nj = d.getUint32(0, true), t = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nj))) as { sommets: number; listes: { coupe: boolean; n: number[] }[] };
  let o = 4 + nj; const pad = () => { o += (4 - o % 4) % 4; }; pad(); const qp = new Uint16Array(buf, o, t.sommets * 3); o += t.sommets * 6;
  for (let k = 0; k < 4; k++) { pad(); o += t.sommets * 4; }
  for (const l of t.listes) for (const n of l.n) { pad(); if (l.coupe) return { ix: new Uint16Array(buf, o, n), qp }; o += n * 2; }
  return null;
}

describe('niveau fin : ce que la page tire du paquet', () => {
  it('la table vient des fichiers commités (relancer tools/humans/foule_fin.py sinon), dans l’ordre des modèles de la foule', () => {
    expect(FIN_LOD.modeles.map(m => m.nom)).toEqual(FOULE.map(m => m.nom));
    for (const m of FIN_LOD.modeles) expect(crc(fichierPaquet(`${m.nom}-geo`)), m.nom).toBe(m.crc);
  });
  it('chaque mèche livrée deux fois n’est gardée qu’une fois : même ensemble de triangles', () => {
    let vus = 0;
    for (const m of MAN) { const l = mechesLivrees(octets(m.nom)); if (!l) continue; vus++;
      const cle = (ix: Uint16Array, j: number) => [0, 1, 2].map(k => Array.from(l.qp.subarray(ix[j + k] * 3, ix[j + k] * 3 + 3)).join()).sort().join(' '), une = uneFois(l.ix, l.qp);
      const tous = new Set<string>(), gardes: string[] = []; for (let j = 0; j < l.ix.length; j += 3) tous.add(cle(l.ix, j)); for (let j = 0; j < une.length; j += 3) gardes.push(cle(une, j));
      dire(m.nom, 'mèches', l.ix.length / 3, '→', une.length / 3); expect(new Set(gardes)).toEqual(tous); expect(gardes.length).toBe(tous.size); expect(une.length).toBeLessThan(l.ix.length * 0.52);
      expect(lireGeo(octets(m.nom)).listes.find(q => q.coupe)!.idx.map(q => q.length)).toEqual([une.length, une.length, une.length]); }
    expect(vus).toBe(6);
  });
  it('corps et mèches tiennent leur budget, deux fois plus près du personnage complet que le corps à 750 triangles', () => {
    const geos = geometriesFoule();
    FOULE.forEach((mo, s) => {
      const mod = lireGeo(octets(mo.nom)), corps = listeFine(mod, s, false), mec = listeFine(mod, s, true), l2 = mod.listes.find(l => !l.coupe)!.idx[2];
      dire(mo.nom, 'corps', l2.length / 3, '→', corps.length / 3, 'mèches', mec.length / 3);
      expect(corps.length / 3).toBeGreaterThan(1000); expect(corps.length / 3).toBeLessThan(1250); expect(mec.length / 3).toBeLessThan(400);
      // distance de chaque sommet du personnage complet à la surface allégée (mm) : tout le corps, tête, mains ; et la même mesure sur le
      // corps de foule à 750 triangles, d'où vient le seuil
      const P = mod.pos, A = new THREE.Vector3(), T = new THREE.Triangle(), Q = new THREE.Vector3(), G = geos[s][0];
      const os = (v: number) => { let g = 0; for (let q = 1; q < 4; q++) if (mod.bw[v * 4 + q] > mod.bw[v * 4 + g]) g = q; return mod.bi[v * 4 + g]; };
      const ecarts = (pos: ArrayLike<number>, ix: ArrayLike<number>) => {
        const e: Record<string, number[]> = { corps: [], tete: [], mains: [] }, pt = (v: number, o: THREE.Vector3) => o.set(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
        for (const v of new Set(l2)) { A.set(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); let m = Infinity; for (let t = 0; t < ix.length; t += 3) { pt(ix[t], T.a); pt(ix[t + 1], T.b); pt(ix[t + 2], T.c); T.closestPointToPoint(A, Q); m = Math.min(m, Q.distanceTo(A) * 1000); } const b = os(v); e.corps.push(m); if (b === B.head) e.tete.push(m); if (b === B.hand_l || b === B.hand_r) e.mains.push(m); }
        return Object.fromEntries(Object.entries(e).map(([k, l]) => { l.sort((x, y) => x - y); return [k, { n: l.length, moy: l.reduce((x, y) => x + y, 0) / l.length, p95: l[Math.floor(l.length * 0.95)], max: l[l.length - 1] }]; }));
      };
      const fin = ecarts(P, corps), avant = ecarts(G.getAttribute('position').array, G.index!.array);
      for (const k in fin) { const f = fin[k], a = avant[k], t = (q: typeof f) => `moy ${q.moy.toFixed(1)} p95 ${q.p95.toFixed(1)} max ${q.max.toFixed(1)}`; dire(mo.nom, k, f.n, '| fin', t(f), '| 750', t(a)); expect(f.n, `${mo.nom} ${k}`).toBeGreaterThan(20); expect(f.moy, `${mo.nom} ${k}, moyenne`).toBeLessThan(a.moy * (k === 'corps' ? 0.5 : 0.75)); }
      // h3 à part : depuis T1232, la coque de ses cheveux rapproche aussi le corps à 750 triangles du personnage complet, le corps fin n'a pas changé
      expect(fin.corps.p95, `${mo.nom}, 95 %`).toBeLessThan(avant.corps.p95 * (mo.nom === 'h3' ? 0.62 : 0.6));
    });
  });
});

describe('ombre propre du niveau fin', () => {
  it('un haut ne prend jamais l’ombre du pantalon qu’il couvre : nulle part plus sombre que le même haut du corps à 750 triangles alentour', () => {
    const geos = geometriesFoule(); let vus = 0; const mauvais: string[] = [];
    FOULE.forEach((mo, s) => {
      const c = geos[s][0], g = new THREE.BufferGeometry(); poserFin(lireGeo(octets(mo.nom)), s, c, g, new THREE.BufferGeometry());
      const K = c.getAttribute('aClasse').array, P = c.getAttribute('position').array, N = c.getAttribute('normal').array, U = c.getAttribute('aUv').array, p = g.getAttribute('position').array, n = g.getAttribute('normal').array, u = g.getAttribute('aUv').array;
      const dist = (v: number, i: number) => Math.hypot(P[v * 3] - p[i * 3], P[v * 3 + 1] - p[i * 3 + 1], P[v * 3 + 2] - p[i * 3 + 2]), clair = (a: ArrayLike<number>, i: number) => Math.hypot(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
      let sombres = 0;
      for (let i = 0; i < p.length / 3; i++) {
        let b = Infinity, w = 0; for (let v = 0; v < K.length; v++) { const e = Math.hypot(dist(v, i), U[v * 2] - u[i * 2], U[v * 2 + 1] - u[i * 2 + 1]); if (e < b) { b = e; w = v; } }
        if (K[w] !== 1) continue; let min = Infinity; for (let v = 0; v < K.length; v++) if (K[v] === 1 && dist(v, i) < 0.3) min = Math.min(min, clair(N, v));
        if (min < Infinity) { vus++; if (clair(n, i) < min - 0.02) sombres++; }
      }
      dire(mo.nom, 'sommets du haut trop sombres', sombres); if (sombres) mauvais.push(`${mo.nom} ${sombres}`);
    });
    expect(vus).toBeGreaterThan(1500); expect(mauvais).toEqual([]);
  });
});

describe('niveaux : distance, rang, marges', () => {
  const N = [FIN, 0, 1, 2];
  it('avec le paquet : du plus fin au plus grossier en s’éloignant et en reculant de rang', () => {
    for (const avant of N) { let o = 0; for (let d = 1; d < 40; d += 0.2) { const k = N.indexOf(niveauFoule(d, avant, 0, true)); expect(k).toBeGreaterThanOrEqual(o); o = k; } o = 0; for (let r = 0; r < 200; r++) { const k = N.indexOf(niveauFoule(5, avant, r, true)); expect(k).toBeGreaterThanOrEqual(o); o = k; } }
    expect(niveauFoule(5, 2, 0, true)).toBe(FIN); expect(niveauFoule(5, 2, 0, false)).toBe(0);
  });
  it('jamais plus grossier que sans le paquet, à aucune distance ni aucun rang', () => {
    for (const a of N) for (let d = 1; d < 40; d += 0.1) for (const r of [0, 20, 39, 45, 60, 150]) expect(N.indexOf(niveauFoule(d, a, r, true)), `${d.toFixed(1)} m, rang ${r}`).toBeLessThanOrEqual(N.indexOf(niveauFoule(d, a, r, false)));
  });
  it('± 0,2 m ou ± 3 rangs autour de chaque seuil : un changement au plus', () => {
    const seuils = [...new Set(PALIERS.flat().flatMap(([m]) => [m - GARDE_M, m + GARDE_M]))];
    for (const paquet of [true, false]) for (const s of paquet ? seuils : [8.5, 9.5, 15.5, 16.5]) for (const r of [0, 35, 45, 90]) for (const a of N) { let t = niveauFoule(s, a, r, paquet), n = 0; for (let k = 0; k < 12; k++) { const u = niveauFoule(s + (k % 2 ? -0.2 : 0.2), t, r, paquet); if (u !== t) n++; t = u; } expect(n, `${s} m, rang ${r}`).toBeLessThanOrEqual(1); }
    for (const [, r0] of PALIERS.flat()) if (r0 < Infinity) for (const d of [3, 12, 20, 28]) { let t = niveauFoule(d, 2, r0, true), n = 0; for (let k = 0; k < 12; k++) { const u = niveauFoule(d, t, r0 + (k % 2 ? -3 : 2), true); if (u !== t) n++; t = u; } expect(n, `rang ${r0}`).toBeLessThanOrEqual(1); }
  });
});

describe('au milieu du public, les 24 places prises', () => {
  let banque: Banc, vue: ConcertView; const c = addAmbient(makeCrowd(), makeProps()), cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500);
  let x = 0, y = 0; for (let i = 0; i < c.n0; i++) { x += c.hx[i] / c.n0; y += c.hy[i] / c.n0; }
  const dessines = (niv: number) => banque.S.children.filter((o): o is THREE.InstancedMesh => new RegExp(`^foule-\\d-${niv}$`).test(o.name)).flatMap(m => Array.from({ length: m.count }, (_, k) => Math.hypot(m.instanceMatrix.array[k * 16 + 12] - cam.position.x, m.instanceMatrix.array[k * 16 + 14] - cam.position.z)));
  const regarder = () => { cam.position.set(x, 2.9, -(y + 3)); cam.lookAt(x, 1.2, -(y - 3)); for (let k = 0; k < 30; k++) vue.update(10 + k / 60, cam, c.n0, 100 + k / 60); };
  beforeAll(async () => { banque = await banc(1 + NEAR); vue = buildConcertView(banque.P, c, banque.P.crowd(c.n), 0, 1, NEAR); });
  it('sans le paquet, les corps d’avant ; avec, les 40 plus proches au niveau fin et personne de plus grossier qu’avant', async () => {
    regarder(); expect(dessines(FIN).length).toBe(0); expect(dessines(0).filter(d => d < 6).length).toBeGreaterThan(20);
    const maillages = () => banque.S.children.filter(o => /^foule-/.test(o.name)).length, noms = maillages(); await chargerPaquet(banque); regarder();
    const fins = dessines(FIN), autres = [0, 1, 2].flatMap(dessines); dire('fins', fins.length, 'autres', autres.length, 'plus proche des autres', Math.min(...autres).toFixed(1));
    expect(maillages(), 'aucun maillage de foule créé à l’arrivée du paquet').toBe(noms);
    expect(fins.length).toBeGreaterThan(20); expect(fins.length).toBeLessThanOrEqual(PALIERS[0][0][1]);
    expect(autres.length).toBeGreaterThan(20); expect(Math.min(...autres), 'les fins sont les plus proches').toBeGreaterThan(Math.max(...fins) - 0.01);
    expect([1, 2].flatMap(dessines).every(d => d > 8), 'personne sous 8 m au corps de 300 triangles').toBe(true);
    const mec = banque.S.children.filter((o): o is THREE.InstancedMesh => /-coupe$/.test(o.name) && /^foule-/.test(o.name)); expect(mec.length).toBe(7);
    for (const m of mec) { const s = +m.name.split('-')[1], corps = banque.S.children.find(o => o.name === `foule-${s}-${FIN}`) as THREE.InstancedMesh; expect(m.count, m.name).toBe(FOULE[s].nom === 'h1' ? 0 : corps.count); expect(m.instanceMatrix).toBe(corps.instanceMatrix); }
  });
});
