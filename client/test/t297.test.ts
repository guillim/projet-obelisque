// T297 : véhicules fixes du décor (decor/engins.ts, decor/pelle.ts, decor/carrosserie.ts). Lu dans les maillages construits, sans
// navigateur : coût en triangles, emprises et toits de shared/world.ts tenus, faces tournées vers l'extérieur, deux niveaux de
// même silhouette, changement de niveau à marge, plage dessinée qui montre un seul niveau de chaque engin.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { autocar, distanceSite, engins, fourgon, NIVEAU_ENGINS as N, plageEngins, siteProche, SITES } from '../src/decor/engins';
import { pelle } from '../src/decor/pelle';
import { PELLES } from '../src/temporaire';
import { BUS, CLOSURE_Z, VAN } from '@shared/world';

/** Triangles des véhicules d'avant T297 (mesurés sur la base fe14193 par ce même comptage) : une pelle, l'autocar, le fourgon. */
const AVANT = { pelle: 132, autocar: 766, fourgon: 582 };
/** Triangles en repère du véhicule : sommets [u, v, z], normale géométrique, normale stockée. */
function triangles(geo: THREE.BufferGeometry) {
  const p = geo.getAttribute('position'), n = geo.getAttribute('normal'), o: { s: number[][]; g: THREE.Vector3; n: THREE.Vector3; aire: number }[] = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2);
    const g = B.clone().sub(A).cross(C.clone().sub(A)), aire = g.length() / 2, m = new THREE.Vector3();
    for (let k = 0; k < 3; k++) m.add(new THREE.Vector3().fromBufferAttribute(n, i + k));
    o.push({ s: [A, B, C].map(q => [q.x, -q.z, q.y]), g: g.normalize(), n: m.normalize(), aire });
  }
  return o;
}
const boite = (ts: ReturnType<typeof triangles>, sous = Infinity) => {
  const b = { u: [Infinity, -Infinity], v: [Infinity, -Infinity], z: [Infinity, -Infinity] };
  for (const t of ts) for (const s of t.s) if (s[2] < sous) [b.u, b.v, b.z].forEach((r, a) => { r[0] = Math.min(r[0], s[a]); r[1] = Math.max(r[1], s[a]); });
  return b;
};
const P0 = PELLES[0], ENGINS = {
  autocar: { pres: triangles(autocar(true)), loin: triangles(autocar(false)), hw: BUS.hw, hh: BUS.hh, toit: CLOSURE_Z['ouv-autocar'] },
  fourgon: { pres: triangles(fourgon(true)), loin: triangles(fourgon(false)), hw: VAN.hw, hh: VAN.hh, toit: CLOSURE_Z['ouv-camionnette'] },
};
const pelles = { pres: triangles(pelle(true, P0.tourne, P0.portee, P0.zg)), loin: triangles(pelle(false, P0.tourne, P0.portee, P0.zg)) };

describe('véhicules fixes du décor (T297)', () => {
  it('coût : au plus 9 000 triangles de plus près d’un site, moins qu’avant partout ailleurs', () => {
    const avant = AVANT.autocar + AVANT.fourgon + PELLES.length * AVANT.pelle;
    const avenue = ENGINS.autocar.pres.length + ENGINS.fourgon.pres.length + PELLES.length * pelles.loin.length;
    const chantier = ENGINS.autocar.loin.length + ENGINS.fourgon.loin.length + PELLES.length * pelles.pres.length;
    const loin = ENGINS.autocar.loin.length + ENGINS.fourgon.loin.length + PELLES.length * pelles.loin.length;
    expect(avenue).toBeGreaterThan(avant);
    expect(avenue - avant).toBeLessThanOrEqual(9000);
    expect(chantier - avant).toBeLessThanOrEqual(9000);
    expect(loin - avant).toBeLessThan(600);
    for (const e of [ENGINS.autocar, ENGINS.fourgon, pelles]) expect(e.loin.length).toBeLessThan(e.pres.length * 0.35);
  });

  it.each(Object.entries(ENGINS))('%s : tient dans son emprise à 10 cm près là où on le touche, toit à sa hauteur', (_nom, e) => {
    for (const ts of [e.pres, e.loin]) {
      // sous 1,9 m : ce qu'un passant ou une voiture touche ; au-dessus, les rétroviseurs en oreilles de l'autocar débordent
      const b = boite(ts, 1.9), h = boite(ts);
      expect(b.u[0]).toBeGreaterThan(-e.hh - 0.1); expect(b.u[1]).toBeLessThan(e.hh + 0.1);
      expect(b.u[0]).toBeLessThan(-e.hh + 0.1); expect(b.u[1]).toBeGreaterThan(e.hh - 0.1);
      expect(b.v[0]).toBeGreaterThan(-e.hw - 0.2); expect(b.v[1]).toBeLessThan(e.hw + 0.2);
      expect(b.v[0]).toBeLessThan(-e.hw + 0.1); expect(b.v[1]).toBeGreaterThan(e.hw - 0.1);
      expect(h.u[1]).toBeLessThan(e.hh + 0.15);
      expect(Math.abs(h.z[1] - e.toit)).toBeLessThan(0.1);
      expect(h.z[0]).toBeGreaterThan(-0.001);
    }
  });

  it('pavillon : la surface où l’on se tient est à moins de 10 cm sous la hauteur de l’obstacle, sur l’axe', () => {
    for (const e of Object.values(ENGINS)) {
      let haut = -Infinity;
      for (const t of e.pres) if (t.n.y > 0.9 && t.s.every(s => Math.abs(s[1]) < 0.5 && Math.abs(s[0]) < e.hh * 0.3)) haut = Math.max(haut, ...t.s.map(s => s[2]));
      expect(e.toit - haut).toBeGreaterThan(-0.06);
      expect(e.toit - haut).toBeLessThan(0.1);
    }
  });

  it('aucune face retournée : la normale stockée suit le sens des sommets, partout', () => {
    for (const e of [ENGINS.autocar, ENGINS.fourgon, pelles]) for (const ts of [e.pres, e.loin]) {
      const mauvais = ts.filter(t => t.aire > 1e-7 && t.g.dot(t.n) < 0.05);
      expect(mauvais.length).toBe(0);
    }
  });

  it('coques tournées vers l’extérieur : sur chaque flanc, les grandes faces regardent dehors', () => {
    for (const e of Object.values(ENGINS)) for (const ts of [e.pres, e.loin]) {
      let dehors = 0, dedans = 0;
      for (const t of ts) { const v = (t.s[0][1] + t.s[1][1] + t.s[2][1]) / 3, z = (t.s[0][2] + t.s[1][2] + t.s[2][2]) / 3; if (t.aire > 0.02 && Math.abs(v) > e.hw - 0.12 && z > 1.3 && z < 2 && Math.abs(t.n.y) < 0.3) { if (-t.n.z * Math.sign(v) > 0.5) dehors += t.aire; else dedans += t.aire; } }
      expect(dehors).toBeGreaterThan(2 * e.hh * 0.5);
      expect(dedans).toBeLessThan(dehors * 0.02);
    }
  });

  it('deux niveaux de même silhouette', () => {
    for (const e of [ENGINS.autocar, ENGINS.fourgon, pelles]) {
      const a = boite(e.pres), b = boite(e.loin);
      for (const k of ['u', 'v', 'z'] as const) for (const i of [0, 1]) expect(Math.abs(a[k][i] - b[k][i])).toBeLessThan(0.12);
    }
  });

  it('mini-pelle : chenilles au sol, godet posé à la hauteur demandée, rien sous le sol', () => {
    for (const p of PELLES) {
      const ts = triangles(pelle(true, p.tourne, p.portee, p.zg)), b = boite(ts);
      expect(b.z[0]).toBeGreaterThan(-0.005); expect(b.z[0]).toBeLessThan(0.03);
      expect(b.z[1]).toBeGreaterThan(2.2); expect(b.z[1]).toBeLessThan(2.9);
      // le godet : tout ce qui est à plus de 1,9 m de l'axe de la tourelle
      const godet = ts.filter(t => t.s.every(s => Math.hypot(s[0], s[1]) > 1.9));
      expect(godet.length).toBeGreaterThan(20);
      expect(Math.abs(Math.min(...godet.flatMap(t => t.s.map(s => s[2]))) - p.zg)).toBeLessThan(0.03);
      expect(Math.max(...ts.flatMap(t => t.s.map(s => Math.hypot(s[0], s[1]))))).toBeLessThan(2.75);
    }
  });

  it('niveau de détail : marge au seuil, aucun aller-retour à ±0,2 m', () => {
    expect(N.loin - N.pres).toBeGreaterThanOrEqual(2);
    for (const k of [1, 2]) {
      const sp = (e: number, x: number) => k === 1 ? siteProche(e, x, 1e3) : siteProche(e, 1e3, x);
      expect(sp(0, N.pres + 0.2)).toBe(0);
      expect(sp(0, N.pres - 0.2)).toBe(k);
      expect(sp(k, N.pres + 0.2)).toBe(k);
      expect(sp(k, N.loin - 0.2)).toBe(k);
      expect(sp(k, N.loin + 0.2)).toBe(0);
      // on tremble de ±0,2 m autour de chaque seuil : l'état ne change qu'une fois
      for (const seuil of [N.pres, N.loin]) { let e = seuil === N.pres ? 0 : k, n = 0; for (let i = 0; i < 20; i++) { const s = sp(e, seuil + (i % 2 ? 0.2 : -0.2)); if (s !== e) n++; e = s; } expect(n).toBeLessThanOrEqual(1); }
    }
  });

  it('les deux sites ne sont jamais proches à la fois (une seule plage suffit)', () => {
    for (const a of SITES[0]) for (const b of SITES[1]) expect(Math.hypot(a[0] - b[0], a[1] - b[1]) - a[2] - a[3] - b[2] - b[3]).toBeGreaterThan(2 * N.loin + 10);
    expect(PELLES.length).toBeGreaterThan(0);
  });

  it('plage dessinée : un seul niveau de chaque engin, les ornements toujours, selon où l’on est', () => {
    const reste = new THREE.BoxGeometry(1, 1, 1).toNonIndexed().translate(0, 500, 0);
    reste.deleteAttribute('uv'); reste.setAttribute('color', new THREE.BufferAttribute(new Float32Array(reste.getAttribute('position').count * 4), 4));
    const E = engins(reste), p = E.parts, pos = E.geo.getAttribute('position');
    expect(pos.count).toBe(p.pellesPres + p.avenueLoin + p.reste + p.pellesLoin + p.avenuePres);
    const dessines = () => {
      const r = E.geo.drawRange, o = { reste: 0, pelles: 0, avenue: 0 };
      for (let i = r.start; i < r.start + r.count; i++) { if (pos.getY(i) > 400) o.reste++; else if (pos.getX(i) < -90) o.avenue++; else o.pelles++; }
      return o;
    };
    const [bx, by] = [BUS.x + 20, BUS.y], [qx, qy] = [PELLES[0].x, PELLES[0].y + 20];
    E.suivre(0, 0);
    expect(distanceSite(1, 0, 0)).toBeGreaterThan(N.loin); expect(distanceSite(2, 0, 0)).toBeGreaterThan(N.loin);
    expect(dessines()).toEqual({ reste: p.reste, pelles: p.pellesLoin, avenue: p.avenueLoin });
    E.suivre(bx, by);
    expect(dessines()).toEqual({ reste: p.reste, pelles: p.pellesLoin, avenue: p.avenuePres });
    E.suivre(qx, qy);
    expect(dessines()).toEqual({ reste: p.reste, pelles: p.pellesPres, avenue: p.avenueLoin });
    E.suivre(0, 0);
    expect(dessines()).toEqual({ reste: p.reste, pelles: p.pellesLoin, avenue: p.avenueLoin });
    expect(p.pellesPres).not.toBe(p.pellesLoin); expect(p.avenuePres).not.toBe(p.avenueLoin);
    for (const e of [0, 1, 2]) { const [d, n] = plageEngins(e, p); expect(d).toBeGreaterThanOrEqual(0); expect(d + n).toBeLessThanOrEqual(pos.count); }
  });
});
