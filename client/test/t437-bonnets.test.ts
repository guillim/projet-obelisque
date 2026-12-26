// T437 (B747) : un vrai bonnet de laine à Noël. Mesuré sur ce que la scène dessine : à chaque niveau de détail, rien du crâne, du chignon ni
// de l'afro ne traverse le bonnet, une fois rangé par le nuanceur (`tasser`, réécrit ici) ; témoin : sans ce rangement, le chignon et
// les afros le traversent. Et qui en porte un, dans quelle coupe, sans qu'une bascule n'hésite.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeCrowd } from '@shared/concert';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { FOULE } from '../src/personnages/foule';
import { NB } from '../src/personnages/squelette';
import { GENRE_JOUEUR } from '../src/people';
import { BONNET, HIVER_GLSL, TASSER_GLSL, codeJoueur, enBonnet, formeTete, laineDe } from '../src/personnages/hiver';
import { coupeBonnet, formeBonnet, posesBonnet } from '../src/personnages/bonnets';
import { BONNET_FIN, PORTEE_BONNET, accessoires } from '../src/personnages/accessoires';
import { MOTIF_JOUEUR, grainePromeneur, motifDe } from '../src/personnages/motifs';
import { lireGeo } from '../src/personnages/proches';
import { fichierPaquet } from './paquet-commite';
import { inflateRaw } from '../src/blob';

const NOMS = ['h1', 'f1', 'h2', 'h3', 'f2', 'h4', 'h5', 'f3'], lisse = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bord = (r: number, p: THREE.Vector3) => { const t = formeTete(r); return p.y - t.y - BONNET.pente * (p.x - t.cx); };
/** Le `tasser` du nuanceur pour un porteur de bonnet. */
function tasser(r: number, p: THREE.Vector3): THREE.Vector3 {
  const t = formeTete(r), h = bord(r, p); if (h < -0.035) return p;
  const x = (p.x - t.cx) / t.rx, y = Math.max(h, 0) / t.ry, z = p.z / t.rz, rho = (y ** BONNET.pot + Math.hypot(x, z) ** BONNET.pot) ** (1 / BONNET.pot);
  const g = rho > BONNET.serre ? lisse(-0.035, 0, h) : lisse(0, 0.02, h), e = 1 + (BONNET.serre / Math.max(rho, 0.2) - 1) * g;
  p.x = t.cx + (p.x - t.cx) * e; p.z *= e; p.y = t.y + BONNET.pente * (p.x - t.cx) + (h > 0 ? h * e : h); return p;
}
/** Ce qui sort du bonnet (m) au plus : milieu et sommets de chaque triangle au-dessus du bord, contre les facettes du bonnet dans la même direction. */
function sortie(r: number, g: THREE.BufferGeometry, d0: number, nb: number, fin: boolean, range: boolean): number {
  const chapeau = formeBonnet(fin, false), H = chapeau.getAttribute('position'), hx = chapeau.index!.array, L = posesBonnet(r)[0], t = formeTete(r), tri: THREE.Vector3[][] = [];
  for (let j = 0; j < hx.length; j += 3) tri.push([0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(H, hx[j + k]).applyMatrix4(L)));
  const P = g.getAttribute('position'), ix = g.index!.array, O = new THREE.Vector3(), ray = new THREE.Ray(), X = new THREE.Vector3(); let pire = -9;
  for (let j = d0; j < d0 + nb; j += 3) {
    const s = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(P, ix[j + k])); if (s.every(p => bord(r, p) < 0.02)) continue; if (range) s.forEach(p => tasser(r, p));
    for (const p of [s[0], s[0].clone().add(s[1]).add(s[2]).divideScalar(3)]) { const h = bord(r, p); if (h < 0.012) continue;
      O.set(t.cx, t.y + Math.min(h, 0.04), 0); const d = p.distanceTo(O); if (d < 0.05) continue; ray.set(O, p.clone().sub(O).normalize()); let loin = 0;
      for (const q of tri) if (ray.intersectTriangle(q[0], q[1], q[2], false, X)) loin = Math.max(loin, X.distanceTo(O));
      pire = Math.max(pire, d - loin); }
  }
  return pire;
}

describe('T437 : bonnets de Noël', () => {
  let b: Banc;
  beforeAll(async () => { b = await banc(8); b.P.crowd(makeCrowd().n); await chargerPaquet(b); }, 60000);

  it('à chaque niveau, ni le crâne, ni le chignon, ni l’afro ne traversent le bonnet ; sans le rangement, si', () => {
    const nus: number[] = [];
    for (let r = 0; r < 8; r++) {
      const g0 = (b.S.getObjectByName(`proche-${r}-0`) as THREE.InstancedMesh).geometry, lot = (b.S.getObjectByName(`lot-proche-${r}`) as THREE.Mesh).geometry, un = (b.S.getObjectByName(`proche-${r}-1`) as THREE.InstancedMesh).geometry.index!.count, s = FOULE.findIndex(f => f.rang === r);
      nus.push(sortie(r, g0, 0, g0.drawRange.count, true, false));
      const cas: [string, THREE.BufferGeometry, number, number, boolean][] = [['0', g0, 0, g0.drawRange.count, true], ['1', lot, 0, un, false], ['2', lot, un, lot.index!.count - un, false]];
      if (s >= 0) { const g = (b.S.getObjectByName(`foule-${s}-3`) as THREE.InstancedMesh).geometry; cas.push(['foule', g, 0, g.index!.count, false]); }
      for (const [nom, g, d0, nb, fin] of cas) expect(sortie(r, g, d0, nb, fin, true), `${NOMS[r]} niveau ${nom} : sortie du bonnet (m)`).toBeLessThan(0);
    }
    // témoin : le chignon de f1, les afros de h3 et de f3
    for (const r of [1, 3, 7]) expect(nus[r], NOMS[r]).toBeGreaterThan(0.02);
  }, 60000);

  it('le bord est bas sur le front, au-dessus des yeux, sur le haut des oreilles et plus bas sur la nuque', () => {
    for (let r = 0; r < 8; r++) {
      // le milieu des yeux, mesuré sur le modèle : les sommets du globe, au même endroit de l'atlas de tous les modèles
      const g = (b.S.getObjectByName(`proche-${r}-0`) as THREE.InstancedMesh).geometry, U = g.getAttribute('uv'), P = g.getAttribute('position'), m = { x: -9, y: 0 }; let k = 0;
      for (let i = 0; i < U.count; i++) if (P.getX(i) > 0 && Math.hypot((U.getX(i) - 0.1325) / 0.035, (U.getY(i) - 0.975) / 0.0233) < 1) { m.x = Math.max(m.x, P.getX(i)); m.y += P.getY(i); k++; } m.y /= k;
      const ligne = (dx: number) => { const t = formeTete(r); return t.y + BONNET.pente * (m.x + dx - t.cx) - m.y; };
      expect(ligne(0.02), 'front').toBeGreaterThan(0.035); expect(ligne(0.02)).toBeLessThan(0.055); expect(Math.abs(ligne(-0.09)), 'oreilles').toBeLessThan(0.02); expect(ligne(-0.18), 'nuque').toBeLessThan(-0.01); }
  });

  it('même règle dans les nuanceurs ; les joueurs en portent un, le même sur chaque téléphone', () => {
    for (const x of ['p.y - uBonA.y - uBonA.z * ( p.x - uBonA.x )']) expect(HIVER_GLSL).toContain(x);
    for (const x of [BONNET.pot.toFixed(3), (1 / BONNET.pot).toFixed(3), `${BONNET.serre.toFixed(3)} / max( rho, 0.2 )`, 'smoothstep( -0.035, 0.0, h ) : smoothstep( 0.0, 0.02, h )']) expect(TASSER_GLSL).toContain(x);
    const laines = new Set<number>(); for (let c = 0; c < 200; c++) { const k = codeJoueur(c * 7919, c % 10); expect(Math.floor(k)).toBe(MOTIF_JOUEUR); expect(enBonnet(k)).toBe(true); expect(codeJoueur(c * 7919, c % 10)).toBe(k); laines.add(laineDe(k)); }
    expect(laines.size).toBe(8);
    const coupes = [0, 0, 0]; for (let i = 0; i < 2000; i++) { const c = motifDe(grainePromeneur(i)); if (enBonnet(c)) coupes[coupeBonnet(c)]++; } for (const n of coupes) expect(n).toBeGreaterThan(200);
  });

  it('dans la scène : joueur et promeneurs coiffés à Noël seulement ; la bascule de finesse n’hésite pas', () => {
    const lus = () => [4, 5, 6, 7].map(j => (b.S.getObjectByName(`accessoires-${['bonnet', 'pompon', 'bonnet-loin', 'pompon-loin'][j - 4]}`) as THREE.InstancedMesh).count);
    const image = () => { for (let i = 0; i < 8; i++) b.P.pose(i, { x: i, y: 0, h: 0, phase: 0, speed: 0 }, 5); b.P.commit(3, 0); return lus().reduce((x, y) => x + y, 0); };
    for (let i = 0; i < 8; i++) { b.P.hide(i); b.P.look(i, i, 0x336699 + i, i < 2 ? GENRE_JOUEUR : undefined); } const attendus = Array.from({ length: 8 }, (_, i) => enBonnet(b.P.code(i))).filter(Boolean).length;
    expect(image()).toBe(0); b.P.hiver(true); expect(image()).toBe(attendus); expect(attendus).toBeGreaterThan(2); b.P.hiver(false); expect(image()).toBe(0);
    const A = accessoires(4, new THREE.Scene()), os = new Float32Array(NB * 12), code = codeJoueur(1, 1); A.modele(0, lireGeo(inflateRaw(Uint8Array.from(atob(fichierPaquet('h1-geo')), c => c.charCodeAt(0)), (JSON.parse(fichierPaquet('manifeste')) as { modeles: { fichiers: { geo: { taille: number } } }[] }).modeles[0].fichiers.geo.taille).buffer as ArrayBuffer), 0);
    const niveau = (d: number) => { A.debut(); A.coiffer(0, 0, code, os, 0, d, 1, false); A.fin(); return A.mailles.slice(4).findIndex(m => m.count > 0) >> 1; };
    for (const depart of [BONNET_FIN.d - 3, BONNET_FIN.d + 3]) { const n = niveau(depart); for (const d of [0.2, -0.2, 0.2, -0.2]) expect(niveau(BONNET_FIN.d + d), `depuis ${depart} m`).toBe(n); }
    expect(niveau(PORTEE_BONNET[1] + 0.01)).toBe(-1);
  });
  it('coût : 120 triangles pour un bonnet léger, 360 pour un fin, 20 et 80 de plus avec le pompon', () => {
    const n = (f: boolean, p: boolean) => formeBonnet(f, p).index!.count / 3; expect([n(false, false), n(false, true), n(true, false), n(true, true)]).toEqual([120, 140, 360, 440]);
  });
});
