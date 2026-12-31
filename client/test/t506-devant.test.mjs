// T506 : longer un long mur de rue (terrasse du quai, grille de Rivoli) ne l'ouvre pas : il laissait voir le vide derrière lui, sur 350 m. Et le pilier d'une
// galerie qui passe entre la caméra et moi s'ouvre avec toute sa rangée, sans clignoter.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { desinscrire, inscrire } from '@shared/zones';
import { boxU, boxV } from '@shared/world';
import { charger } from './lieu/index.mjs';
import { DEVANT, envahit, etatDevant, partDevant, regarderDevant } from '../src/decor/devant';
import { viserSujet } from '../src/decor/efface';
import { dansBoite } from '../src/zones/camera-mur';
import { cameraPied } from './camera-pied';
import { foot } from '../src/tuning';

const L = 844, H = 390, camera = new THREE.PerspectiveCamera(62, L / H, 0.5, 900), lieux = [];
beforeAll(async () => { for (const nom of ['quai', 'galerie', 'rivoli', 'rohan']) { const { cat, paquet } = await charger(nom); inscrire(paquet.sim); lieux.push({ nom, cat, aire: paquet.sim.aire, sim: paquet.sim }); } });
afterAll(() => { for (const { sim } of lieux) desinscrire(sim.nom); });
/** Une image du jeu à pied en (x, y) au cap h. */
function image(l, x, y, h, dt = 1) {
  const cx = Math.cos(h), cy = Math.sin(h), c = cameraPied(l, x, y, h);
  camera.position.set(c.x, c.z, -c.y); camera.lookAt(x + cx * 2 + c.dx, foot.camVise, -(y + cy * 2 + c.dy)); camera.updateMatrixWorld();
  viserSujet(x, 0, -y, 0.3, 0.3); regarderDevant(camera, dt, L, H); return { x: camera.position.x, y: -camera.position.z, z: foot.camHeight };
}
const pixel = (x, y, z) => { const v = new THREE.Vector3(x, z, -y).applyMatrix4(camera.matrixWorldInverse), d = -v.z; v.applyMatrix4(camera.projectionMatrix); return [(v.x + 1) * L / 2, (v.y + 1) * H / 2, d]; };
const cadre = ([u, v, d]) => d > 0.5 && u > 0 && u < L && v > 0 && v < H;
const dans = (l, x, y) => l.aire.some(b => dansBoite(b, x, y));
/** Les longs murs d'un lieu, et ce qu'il faut pour marcher à côté : le point à `t` m de leur milieu et `d` m de leur face, d'un côté ou de l'autre. */
const murs = l => l.sim.solides.filter(s => s.kind === 'box' && s.z >= 2 && Math.max(s.hw, s.hh) >= 5 && s.tag?.startsWith('zone-')).map(s => {
  const u = s.hw > s.hh, a = Math.atan2(s.sa ?? 0, s.ca ?? 1) + (u ? 0 : Math.PI / 2), long = u ? s.hw : s.hh, e = u ? s.hh : s.hw;
  return { s, cap: a, long, e, en: (t, d) => [s.x + Math.cos(a) * t - Math.sin(a) * (d + Math.sign(d) * e), s.y + Math.sin(a) * t + Math.cos(a) * (d + Math.sign(d) * e)] };
});

describe('T506 : longer un mur', () => {
  it('à toute distance, dans les deux sens, le mur reste entier ; sans la règle, il s\'ouvrait', () => {
    let poses = 0, avant = 0, autres = 0; const ouverts = [];
    for (const l of lieux) for (const m of murs(l)) for (let t = -m.long + 5; t < m.long - 5; t += 4) for (const d of [-2.6, -1.6, -0.9, -0.4, 0.4, 0.9, 1.6, 2.6]) for (const sens of [0, Math.PI]) for (const e of [-0.3, 0, 0.3]) {
      const [x, y] = m.en(t, d), h = m.cap + sens + e; if (!dans(l, x, y)) continue;
      const cam = image(l, x, y, h), etat = etatDevant(); if (!dans(l, cam.x, cam.y) || etat.facade) continue;
      // la caméra du même côté que moi, et rien d'autre entre nous
      const enU = m.s.hw < m.s.hh, cote = q => enU ? boxU(m.s, ...q) : boxV(m.s, ...q); if (cote([cam.x, cam.y]) > 0 !== cote([x, y]) > 0) continue;
      poses++;
      const f = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(); camera.matrixWorld.extractBasis(r, u, f); const p = v => ({ x: v.x, y: -v.z, z: v.y }), e0 = camera.projectionMatrix.elements;
      const vue = { f: p(f.negate()), r: p(r), u: p(u), tx: 1 / e0[0], ty: 1 / e0[5] }, loin = pixel(x, y, DEVANT.centre)[2] - 0.3 * DEVANT.dos;
      // un poteau, une pile ou un avant-corps court contre l'objectif s'ouvre, et c'est voulu
      if (envahit(cam, vue, loin, [l.sim.solides.filter(q => Math.max(q.hw, q.hh) < 6)], false)) { autres++; continue; }
      if (envahit(cam, vue, loin, [l.sim.solides], false)) avant++;
      if (etat.envahi) { ouverts.push(`${l.nom} ${m.s.tag} (${x.toFixed(1)} ; ${y.toFixed(1)} ; ${Math.round(h * 180 / Math.PI)})`); continue; }
      if (etat.bouche) continue;
      for (let k = 1; k < 14; k++) for (const z of [0.4, 1.4, 2.4]) { const q = pixel(...m.en(t + Math.cos(sens) * (k - 6), Math.sign(d) * 0.001), z); if (cadre(q) && partDevant(...q) > 0) ouverts.push(`${l.nom} ${m.s.tag} (${x.toFixed(1)} ; ${y.toFixed(1)}), mur à ${k - 6} m`); }
    }
    expect(poses).toBeGreaterThan(3000); expect(avant, 'témoin : poses où le mur s\'ouvrait').toBeGreaterThan(200); expect(autres / poses, 'poses écartées').toBeLessThan(0.05); expect(ouverts.filter(o => /terrasse/.test(o))).toEqual([]);
    // ce qui reste : un angle de façade et un socle à la fois, devant l'objectif
    expect(ouverts.length / poses, ouverts.slice(0, 8).join(' | ')).toBeLessThan(0.01);
  }, 60000);
  it('s\'approcher ou s\'éloigner du mur, image par image, ne l\'ouvre à aucun moment', () => {
    const l = lieux[0], m = murs(l).filter(q => q.s.tag === 'zone-terrasse').sort((a, b) => b.long - a.long)[0], cote = [1, -1].find(s => dans(l, ...m.en(0, s))); let n = 0;
    for (let i = 0; i <= 160; i++) { const [x, y] = m.en(i * 0.05, cote * (0.35 + (i < 80 ? i : 160 - i) * 0.04)); if (!dans(l, x, y)) continue; image(l, x, y, m.cap, 1 / 60); n++; expect(etatDevant().large, `(${x.toFixed(1)} ; ${y.toFixed(1)})`).toBe(0); }
    expect(n).toBeGreaterThan(100);
  });
});

describe('T506 : piliers des galeries', () => {
  const piliers = l => l.sim.solides.filter(s => s.tag === 'zone-pilier');
  /** Les piliers entre la caméra et moi, à moins de 0,5 m de l'axe. */
  const devant = (l, cam, x, y) => piliers(l).filter(s => { const dx = x - cam.x, dy = y - cam.y, D = Math.hypot(dx, dy), t = ((s.x - cam.x) * dx + (s.y - cam.y) * dy) / D; return t > 0.7 && t < D - 1.2 && Math.abs((s.x - cam.x) * dy - (s.y - cam.y) * dx) / D < 0.3; });
  it('un pilier devant moi s\'ouvre en entier, du sol à l\'arc ; ni le sol, ni ceux de derrière', () => {
    let vus = 0;
    for (const [nom, x, y, cap] of [['rivoli', 200, 190.5, 0], ['rohan', 690, 190.5, 90], ...Array.from({ length: 60 }, (_, i) => ['rivoli', 240 + i * 0.7, 191.3, 90]), ...Array.from({ length: 60 }, (_, i) => ['rohan', 700 + i * 0.7, 189.1, 80])]) {
      const l = lieux.find(q => q.nom === nom), h = cap * Math.PI / 180; image(l, 0, 0, 0); const cam = image(l, x, y, h); if (etatDevant().facade) continue;
      for (const s of devant(l, cam, x, y)) { vus++;
        for (const z of [0.3, 1.2, 2.5, 3.8]) for (const e of [-1, 1]) { const q = pixel(s.x + e * s.hw * 0.9, s.y, z); if (cadre(q)) expect(partDevant(...q), `${nom} (${x} ; ${y} ; ${cap}) pilier (${s.x} ; ${s.y}) à ${z} m`).toBe(1); }
        const sol = pixel(s.x, s.y, 0); expect(partDevant(...sol)).toBe(0); }
      const loin = pixel(x + Math.cos(h) * 2, y + Math.sin(h) * 2, 1.5); expect(partDevant(...loin)).toBe(0);
    }
    expect(vus).toBeGreaterThan(10);
  });
  it('en marchant sous la galerie ou devant elle, à 120 images par seconde, l\'ouverture d\'un pilier ne saute pas et ne bat pas', () => {
    const R = [];
    for (const [nom, x0, x1, y, h] of [['rivoli', 250, 290, 190.5, 0.12], ['rivoli', 290, 250, 189.6, Math.PI - 0.1], ['rohan', 690, 730, 190.4, Math.PI / 2], ['rohan', 700, 730, 191.5, -0.25]]) {
      const l = lieux.find(q => q.nom === nom), s = piliers(l).filter(q => q.x > 240 && q.x < 750), n = Math.abs(x1 - x0) * 80, av = new Map(); let saut = 0, tours = 0, max = 0; image(l, 0, 0, 0);
      for (let i = 0; i <= n; i++) {
        const x = x0 + (x1 - x0) * i / n; image(l, x, y, h, 1 / 120); const dos = pixel(x, y, 0.9)[2] - 0.8;
        // un pilier devant mon dos, tant qu'il y est : sa part effacée d'une image à l'autre
        for (const q of s) { const v = pixel(q.x, q.y, 1.6), a = av.get(q); if (!cadre(v) || v[2] > dos || v[2] < 0.6) { av.delete(q); continue; } const p = partDevant(...v), d = a ? Math.sign(p - a.p) : 0; if (a) { saut = Math.max(saut, Math.abs(p - a.p)); if (d && a.d && d !== a.d) tours++; } max = Math.max(max, p); av.set(q, { p, d: d || a?.d || 0 }); }
      }
      R.push([nom, x0, +saut.toFixed(3), tours, max]);
    }
    for (const [, , saut, tours, max] of R) { expect(saut, JSON.stringify(R)).toBeLessThan(1 / 120 / DEVANT.monte + 0.01); expect(tours, JSON.stringify(R)).toBeLessThan(12); }
    expect(R.filter(r => r[4] === 1).length, JSON.stringify(R)).toBeGreaterThan(1);
  });
});
