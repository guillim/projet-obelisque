// T432 : au-delà de DETAIL_D, le corps détaillé garde ses sommets, son relief et son ombre et sa tête, mais prend dessous les triangles du niveau suivant. Banc sans
// navigateur, paquet commité ; T432_MESURE=1 affiche les chiffres.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './main-tenue.test';
import { fichierPaquet } from './paquet-commite';
import { inflateRaw } from '../src/blob';
import { lireGeo } from '../src/personnages/proches';
import { teteEntiere } from '../src/personnages/normales';
import { DETAIL_D, DETAIL_MARGE } from '../src/personnages/rendu';
import { GENRE_JOUEUR } from '../src/people';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const dire = (...a: unknown[]) => { if (process.env.T432_MESURE) process.stderr.write('T432 ' + a.join(' ') + '\n'); };

describe('T432 : liste de triangles du corps détaillé', () => {
  let b: Banc, t = 100; const cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500), rien = null as never;
  const corps = () => b.S.children.filter((o): o is THREE.InstancedMesh => /^proche-\d-0$/.test(o.name)).find(o => o.count)!;
  /** Les personnes 0, 1… à ces distances de la caméra, même corps ; la suite d'indices dessinée. */
  const image = (...ds: number[]): string => { t += 1 / 60; cam.position.set(0, 2.9, 0); cam.lookAt(10, 1.2, 0); cam.updateMatrixWorld();
    ds.forEach((d, i) => { b.P.look(i, 0, 0x808080, GENRE_JOUEUR); b.P.pose(i, { x: d, y: i * 0.8, h: 1, phase: 0, speed: 0 }, t); }); b.P.commit(0, 0, cam); const r = corps().geometry.drawRange; return `${r.start}+${r.count}`; };
  beforeAll(async () => { b = await banc(3); await chargerPaquet(b); for (let i = 0; i < 3; i++) b.P.hide(i); });

  it('une seule bascule par sens, aucune en hésitant de ±20 cm à un seuil', () => {
    const pres = image(2), loin = image(8); dire('de près', pres, 'plus loin', loin); expect(+loin.split('+')[1]).toBeLessThan(+pres.split('+')[1] * 0.76);
    const marche = (de: number, a: number) => { let e = image(de), n = 0; for (let d = de; de < a ? d < a : d > a; d += de < a ? 0.05 : -0.05) { const v = image(d); if (v !== e) n++; e = v; } return n; };
    expect([marche(2, 8), marche(8, 2)]).toEqual([1, 1]);
    for (const s of [DETAIL_D - DETAIL_MARGE, DETAIL_D + DETAIL_MARGE]) { let e = image(s), n = 0; for (let k = 0; k < 30; k++) { const v = image(s + (k % 2 ? 0.2 : -0.2)); if (v !== e) n++; e = v; } expect(n, `${s} m`).toBeLessThanOrEqual(1); }
  });
  it('la plus proche décide pour tout le maillage ; qui n’est que dans la carte d’ombre ne compte pas', () => {
    const loin = image(8), pres = image(2); expect(image(8, 2.5)).toBe(pres); expect(corps().count).toBe(2); expect(image(8, 9)).toBe(loin);
  });
  it('la carte d’ombre garde sa liste, et rend ensuite celle de l’image', () => {
    for (const d of [2, 8]) { const v = image(d), m = corps(), g = m.geometry; m.onBeforeShadow(rien, rien, rien, rien, rien, rien, rien); const n = g.drawRange.count; m.onAfterShadow(rien, rien, rien, rien, rien, rien, rien);
      expect(`${g.drawRange.start}+${g.drawRange.count}`).toBe(v); expect(n / 3, 'liste d’ombre').toBeLessThan(1700); }
  });
  it('au seuil, la surface allégée est à moins de 0,6 pixel de l’autre sur 95 % des sommets, deux pixels au plus', () => {
    const man = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] }, A = new THREE.Vector3(), Q = new THREE.Vector3(), T = new THREE.Triangle();
    // un pixel d'iPhone (860 lignes, champ de 60°) à la distance où l'on quitte la liste complète
    const px = (DETAIL_D - DETAIL_MARGE) * 2 * Math.tan(Math.PI / 6) / 860;
    for (const e of man.modeles) { const mod = lireGeo(inflateRaw(Uint8Array.from(atob(fichierPaquet(`${e.nom}-geo`)), c => c.charCodeAt(0)), e.fichiers.geo.taille).buffer as ArrayBuffer), P = mod.pos, l = mod.listes[0]; expect(l.coupe).toBe(false);
      const pt = (v: number, o: THREE.Vector3) => o.set(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]), deux = teteEntiere(mod.uv, l.idx[0], l.idx[1]), [n0, n1] = deux.suite[1], ix = deux.ix.slice(n0, n0 + n1), garde = new Set(ix), d: number[] = [];
      const tri = Array.from({ length: ix.length / 3 }, (_, k) => { const q = [0, 1, 2].map(j => pt(ix[k * 3 + j], new THREE.Vector3())); return { q, lo: Math.min(...q.map(v => v.y)), hi: Math.max(...q.map(v => v.y)) }; });
      for (const v of new Set(l.idx[0])) { if (garde.has(v)) { d.push(0); continue; } pt(v, A); let m = 0.03; for (const { q, lo, hi } of tri) { if (A.y < lo - m || A.y > hi + m) continue; T.set(q[0], q[1], q[2]); T.closestPointToPoint(A, Q); m = Math.min(m, A.distanceTo(Q)); } d.push(m); }
      // la tête entière est là, et son bord suit celui du corps allégé : pas de jour au cou
      const tete = new Set(deux.ix.slice(n0, deux.suite[0][1])), bas = tri.slice((deux.suite[0][1] - n0) / 3), cles = new Set([...new Set(deux.ix.slice(0, n0))].map(v => `${P[v * 3]},${P[v * 3 + 1]},${P[v * 3 + 2]}`)); let jour = 0, bord = 0;
      for (const v of tete) if (cles.has(`${P[v * 3]},${P[v * 3 + 1]},${P[v * 3 + 2]}`)) { bord++; pt(v, A); let m = 1; for (const { q } of bas) { T.set(q[0], q[1], q[2]); T.closestPointToPoint(A, Q); m = Math.min(m, A.distanceTo(Q)); } jour = Math.max(jour, m); }
      expect(tete.size, e.nom).toBeGreaterThan(1000); expect(bord, e.nom).toBeGreaterThan(10); dire(e.nom, 'bord de la tête', bord, 'sommets, jour', (jour * 1000).toFixed(1), 'mm'); expect(jour, `${e.nom} : jour au cou`).toBeLessThan(px);
      d.sort((x, y) => x - y); const p95 = d[Math.floor(d.length * 0.95)], max = d[d.length - 1]; dire(e.nom, l.idx[0].length / 3, '→', ix.length / 3, `95 % ${(p95 * 1000).toFixed(1)} mm, max ${(max * 1000).toFixed(1)} mm, un pixel ${(px * 1000).toFixed(1)} mm`);
      expect(p95, e.nom).toBeLessThan(px * 0.6); expect(max, e.nom).toBeLessThan(px * 2); }
  }, 60000);
});
