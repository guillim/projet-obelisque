// T1282 : le corps au mur de l'Arc et sous la voile, sur les os réellement posés : mains sur leurs prises, aucun os perdu, aucun saut d'une image
// à l'autre quand un geste en coupe un autre, suspentes aux épaules, rien de créé par image, trois appels au plus.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { reguliers } from './jauge-alloc';
import { creerObjetsArc, PRISE_FRIABLE, type ObjetsArc } from '../src/jeu/arc-objets';
import { ARC_BOULE, ARC_CHUTE, ARC_ELAN, ARC_GLISSE, ARC_MAIN, ARC_OUVRE, ARC_POIGNEE, ARC_POSE, ARC_RANGE, ARC_REPOS, ARC_RETABLIT, ARC_ROULE, ARC_SAC, ARC_SAUT, ARC_TIENT, ARC_VOILE, creerVueArc, DOIGTS, POIGNET, LOIN_BOULE, LOIN_CHUTE, LOIN_MUR, LOIN_TERRASSE, LOIN_VOILE, trajetArc, vueDeLoin, type VueArc } from '../src/personnages/grimpeur';
import type { Pose } from '../src/people';
import { B } from '../src/personnages/squelette';
import { GENRE_JOUEUR } from '../src/personnages/rendu';

const MUR = 0.42, H = 5, NOMS = ['tient', 'main', 'saut', 'retablit', 'repos', 'glisse', '', '', '', '', 'sac', 'elan', 'chute', 'poignee', 'ouvre', 'voile', 'pose', 'roule', 'boule', 'range'];
let b: Banc, ob: ObjetsArc, T = 100;
const m4 = new THREE.Matrix4(), r = new THREE.Vector3(), r2 = new THREE.Vector3();
beforeAll(async () => { b = await banc(6); chargerPaquet(b); ob = creerObjetsArc(b.S, b.P); for (let i = 0; i < 6; i++) b.P.look(i, i, 0x808080, GENRE_JOUEUR); });
/** Hauteur du sol dessiné sous la personne, que `Pose.lift` ajoute. */
const solDe = (i: number, lift: number): number => { b.P.os(i, B.pelvis, m4, r); const y = r.applyMatrix4(m4).y; return y - b.P.probe(i)[1] - lift; };
/** Le bout des doigts, par la matrice de la main ; le mur commence 4,5 cm plus loin (épaisseur des doigts pliés). */
const doigts = (i: number, gauche: boolean): THREE.Vector3 => { b.P.os(i, gauche ? B.lowerarm_l : B.lowerarm_r, m4, r2); b.P.os(i, gauche ? B.hand_l : B.hand_r, m4, r); return r.clone().sub(r2).normalize().multiplyScalar(DOIGTS).add(r).applyMatrix4(m4); };
const tenir = (a: VueArc, zg = 1.75, zd = 1.95, yg = 0.25, yd = -0.22): void => { a.mains.set([MUR, yg, H + zg, MUR, yd, H + zd]); a.pieds.set([MUR, 0.18, H + 0.35, MUR, -0.2, H + 0.12]); a.vx = MUR; a.vy = 0; a.vz = H + 2.7; a.voit = 1; };
const jouer = (i: number, f: (s: number, a: VueArc, q: Pose) => void, duree: number, a = creerVueArc(), hz = 60): VueArc => { const q = { x: 0, y: 0, h: 0, phase: 0, speed: 0, lift: H, arc: a } as Pose; T += 5; for (let n = 0; n <= duree * hz; n++) { f(n / hz, a, q); b.P.pose(i, q, T + n / hz); } T += duree; return a; };

describe('T1282 : le corps du grimpeur', () => {
  it('les deux mains sont à moins de 3 cm de leurs prises, hommes et femmes, prises à portée', () => {
    const pire: string[] = []; let max = 0;
    for (let i = 0; i < 4; i++) for (const [zg, zd, yg, yd] of [[1.75, 1.95, 0.25, -0.22], [1.55, 1.7, 0.45, -0.4], [2.05, 1.5, 0.15, -0.3], [1.4, 1.95, 0.35, -0.15]]) for (const souffle of [1, 0.6]) {
      b.P.probe(i);
      const a = jouer(i, (s, v) => { tenir(v, zg, zd, yg, yd); v.geste = ARC_TIENT; v.t = s; v.souffle = souffle; }, 0.8), sol = solDe(i, H);
      for (const g of [true, false]) { const d = doigts(i, g), o = g ? 0 : 3, e = Math.sqrt((d.x + POIGNET - a.mains[o]) ** 2 + (d.y - sol - a.mains[o + 2]) ** 2 + (-d.z - a.mains[o + 1]) ** 2) * 100; max = Math.max(max, e); if (e > 3) pire.push(`${i} ${g ? 'g' : 'd'} ${zg} ${zd} : ${e.toFixed(1)} cm`); }
    }
    expect(pire, `au plus ${max.toFixed(2)} cm`).toEqual([]);
  });
  it('un bras trop court ne casse rien : prise à 4 m, prise dans le corps, aucun os perdu', () => {
    for (const z of [6, 0.9, 1.2]) for (let ge = 0; ge < NOMS.length; ge++) if (NOMS[ge]) { jouer(0, (s, v) => { tenir(v, z, z); v.geste = ge; v.k = Math.min(1, s * 2); v.t = s; v.pend = ge % 2; }, 0.6); expect([...b.P.probe(0).slice(0, 67)].every(Number.isFinite), NOMS[ge]).toBe(true); }
  });
  it('un geste coupé par un autre, à 120 Hz : aucune main, aucun pied ne saute (15 cm par image contre le bassin, 17 au choc de l\'ouverture), course avant et marche après', () => {
    const suites: [number, number][][] = [[[ARC_TIENT, 0.4], [ARC_MAIN, 0.13], [ARC_GLISSE, 0.35], [ARC_REPOS, 0.5]], [[ARC_TIENT, 0.4], [ARC_SAUT, 0.37], [ARC_GLISSE, 0.4]], [[ARC_TIENT, 0.3], [ARC_RETABLIT, 1], [ARC_REPOS, 0.4]],
      [[ARC_SAC, 0.45], [ARC_ELAN, 0.9], [ARC_CHUTE, 0.3], [ARC_POIGNEE, 0.1], [ARC_OUVRE, 0.7], [ARC_VOILE, 0.6], [ARC_POSE, 0.8]], [[ARC_CHUTE, 1], [ARC_OUVRE, 0.3], [ARC_ROULE, 1.3]], [[ARC_CHUTE, 1], [ARC_BOULE, 4]],
      [[ARC_POSE, 0.8], [ARC_RANGE, 1.2]], [[ARC_ROULE, 1.3], [ARC_RANGE, 1.2]], [[ARC_BOULE, 4], [ARC_RANGE, 1.2]]];
    const lignes: string[] = []; let pire = 0;
    for (const [n, suite] of suites.entries()) {
      const i = n % 4, J = b.P.probe(i), q = { x: 0, y: 0, h: 0, phase: 0, speed: 6 } as Pose, a = creerVueArc(), av = new Float32Array(15); T += 5; let premier = true; b.P.hide(i);
      const pas = (nom: string): void => { T += 1 / 120; b.P.pose(i, q, T); for (const [c, o] of [9, 13, 16, 20].entries()) { let d = 0; for (let e = 0; e < 3; e++) { const v = J[o * 3 + e] - J[e]; if (!premier) d += (v - av[c * 3 + e]) ** 2; av[c * 3 + e] = v; } d = Math.sqrt(d) * 100; if (d > pire) pire = d; if (d > (nom === 'ouvre' ? 17 : 15)) lignes.push(`${nom} os ${o} : ${d.toFixed(1)} cm`); } premier = false; };
      for (let f = 0; f < 60; f++) { q.x += 0.05; pas('course'); } q.x = 0; q.speed = 0; q.arc = a; q.lift = H;
      for (const [ge, d] of suite) for (let f = 0; f < d * 120; f++) { const s = f / 120; a.geste = ge; a.t = s; a.k = Math.min(1, s / d); a.bouge = ge === ARC_SAUT ? 3 : 1; const e = trajetArc(ge, a.k); if (ge !== ARC_REPOS) q.x = 0; q.lift = H + (ge === ARC_SAUT ? 1.7 * e : 0); tenir(a, 1.75 + (ge === ARC_MAIN ? 0.5 * e : 0)); if (ge === ARC_RETABLIT) { const m = a.k * a.k * (3 - 2 * a.k); q.lift = H + 1.8 * m; q.x = 0.75 * m; } if (ge === ARC_SAUT) for (let z = 2; z < 6; z += 3) { a.mains[z] += 1.7 * e; a.pieds[z] += 1.7 * e; } pas(NOMS[ge]); }
      q.arc = undefined; q.lift = undefined; for (let f = 0; f < 60; f++) pas('après');
    }
    expect(lignes, `au plus ${pire.toFixed(1)} cm par image`).toEqual([]);
  });
  it('un autre joueur : ses quatre étapes se posent, la terrasse et l\'inconnu laissent marcher', () => {
    const a = creerVueArc(); for (const p of [0, LOIN_TERRASSE, 6, -1, NaN]) expect(vueDeLoin(a, p, 1, 0, 0, 9, 0, 1), String(p)).toBe(false);
    for (const [p, g] of [[LOIN_MUR, ARC_TIENT], [LOIN_CHUTE, ARC_CHUTE], [LOIN_VOILE, ARC_VOILE], [LOIN_BOULE, ARC_BOULE]]) { expect(vueDeLoin(a, p, 1, 0, 0, 9, 0, 1)).toBe(true); expect(a.geste).toBe(g); }
  });
});

describe('T1282 : sac, voile, prises', () => {
  const equipe = (ge: number, k: number, i = 0, p = 0): void => { const a = jouer(i, (s, v) => { v.geste = ge; v.k = k; v.t = s; }, 0.5); ob.equiper(p, i, a, true, 0, 0.5); ob.maj(0.5); };
  const vider = (): void => { for (let p = 0; p < 4; p++) ob.ranger(p); ob.montrer(0, 0); ob.viser(-1, 0); ob.maj(50); };
  it('caché au chargement, et de nouveau quand on range', () => { expect(ob.mesures().appels).toBe(0); equipe(ARC_VOILE, 1); expect(ob.mesures().appels).toBe(1); vider(); expect(ob.mesures().appels).toBe(0); });
  it('les suspentes partent des épaules, la voile est au-dessus, large de 5 à 7 m', () => {
    for (let i = 0; i < 4; i++) {
      equipe(ARC_VOILE, 1, i); const { epaules, corps } = ob.mesures(), J = b.P.probe(i); b.P.pose(i, { x: 0, y: 0, h: 0, phase: 0, speed: 0, lift: H, arc: Object.assign(creerVueArc(), { geste: ARC_VOILE, k: 1, t: 0.5 }) } as Pose, T + 0.5);
      for (const [e, os] of [[0, B.upperarm_r], [1, B.upperarm_r], [2, B.upperarm_l], [3, B.upperarm_l]]) { b.P.os(i, os, m4, r); r.applyMatrix4(m4); const d = r.distanceTo(new THREE.Vector3(epaules[e * 3], epaules[e * 3 + 1], epaules[e * 3 + 2])); expect(d, `personne ${i} attache ${e}`).toBeLessThan(0.2); }
      const p = corps.geometry.attributes.position.array as Float32Array, tete = J[4 * 3 + 1]; let haut = -9, zmin = 9, zmax = -9; for (let o = 0; o < p.length; o += 3) { if (p[o + 1] > haut) haut = p[o + 1]; if (p[o + 1] > tete + 1) { zmin = Math.min(zmin, p[o + 2]); zmax = Math.max(zmax, p[o + 2]); } }
      expect(haut - tete).toBeGreaterThan(3); expect(zmax - zmin).toBeGreaterThan(5); expect(zmax - zmin).toBeLessThan(7); expect(p.every(Number.isFinite)).toBe(true);
    } vider();
  });
  it('quatre personnes sous voile, les prises et le halo : trois appels', () => {
    for (let i = 0; i < 4; i++) equipe(ARC_VOILE, 1, i, i); const n = 40, xyz: number[] = []; for (let i = 0; i < n; i++) xyz.push(MUR, (i % 5) * 0.6, i * 0.3);
    ob.prises(n, xyz, new Array(n).fill(Math.PI), xyz.map((_, i) => i % 3).slice(0, n)); ob.montrer(10, 20); ob.viser(12, 1); expect(ob.mesures().appels).toBe(3);
    // la marque de la prise 12 est devant le mur, sur sa prise ; elle disparaît quand la prise cède et revient ensuite
    const at = ob.mesures().prises.geometry.attributes.position, par = at.count / n, d = 12 * par, y = at.getY(d); expect(at.getX(d)).toBeLessThan(MUR); expect(y).toBeCloseTo(3.6, 5); expect(-at.getZ(d)).toBeCloseTo(1.2, 5);
    ob.cedee(12, true); expect(at.getY(d)).toBe(0); expect(at.getY(d - par)).toBeCloseTo(3.3, 5); ob.cedee(12, false); expect(at.getY(d)).toBe(y); vider(); expect(PRISE_FRIABLE).toBe(2);
  });
  it('la roulade et la boule rangent les fils ; la voile gonfle avec k', () => {
    const large = (k: number): number => { equipe(ARC_OUVRE, k); const p = ob.mesures().corps.geometry.attributes.position.array as Float32Array; let a = 9, z = -9; for (let o = 0; o < p.length; o += 3) { if (!p[o + 1]) continue; a = Math.min(a, p[o + 2]); z = Math.max(z, p[o + 2]); } vider(); return z - a; };
    const l = [0.1, 0.4, 0.7, 1].map(large); expect(l[1]).toBeGreaterThan(l[0] - 0.3); expect(l[2]).toBeGreaterThan(l[1] + 1); expect(l[3]).toBeGreaterThan(5);
  });
  it('posé, la voile se ramasse dans le sac puis le sac quitte le dos : sans à-coup depuis chaque arrivée (T1293)', () => {
    for (const [arrive, ge] of [[0, ARC_POSE], [1, ARC_ROULE], [2, ARC_BOULE]]) {
      const a = creerVueArc(), q = { x: 0, y: 0, h: 0, phase: 0, speed: 0, lift: 0, arc: a } as Pose; let t = 0; T += 5;
      const image = (g: number, k: number): Float32Array => { a.geste = g; a.k = k; a.t = t; a.arrive = arrive; t += 1 / 120; b.P.pose(1, q, T + t); ob.equiper(0, 1, a, true, 0, t); ob.maj(t); return (ob.mesures().corps.geometry.attributes.position.array as Float32Array).slice(); };
      // étendue (m) de ce qui est dessiné
      const etendue = (p: Float32Array): number => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let o = 0; o < p.length; o += 3) { if (!p[o] && !p[o + 1] && !p[o + 2]) continue; for (let e = 0; e < 3; e++) { lo[e] = Math.min(lo[e], p[o + e]); hi[e] = Math.max(hi[e], p[o + e]); } } return Math.max(0, hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); };
      for (let i = 0; i < 119; i++) image(ge, i / 120);
      let avant = image(ge, 1), pire = 0; const debut = etendue(avant), milieu: number[] = [];
      for (let i = 0; i <= 144; i++) {
        const p = image(ARC_RANGE, i / 144);
        // le tout premier changement de geste : la toile ne saute pas
        if (i === 0) expect(Math.abs(etendue(p) - debut), `arrivée ${arrive}`).toBeLessThan(0.25);
        // une toile qui bouge : les points allumés d'une image à l'autre (un morceau éteint ou rallumé ne compte pas)
        for (let o = 0; o < p.length; o += 3) if ((p[o] || p[o + 1] || p[o + 2]) && (avant[o] || avant[o + 1] || avant[o + 2])) pire = Math.max(pire, Math.hypot(p[o] - avant[o], p[o + 1] - avant[o + 1], p[o + 2] - avant[o + 2]));
        if (i === 40 || i === 72 || i === 144) milieu.push(etendue(p)); avant = p;
      }
      expect(debut, `arrivée ${arrive}`).toBeGreaterThan(1); expect(milieu[1], `arrivée ${arrive}`).toBeLessThan(milieu[0]); expect(milieu[2], `arrivée ${arrive}`).toBeLessThan(0.05);
      expect(pire, `arrivée ${arrive} : ${(pire * 100).toFixed(1)} cm par image`).toBeLessThan(0.2);
      vider();
    }
  });
  it('posé, la voile reste près de lui : jamais devant l’œil, du toucher à la fin du rangement, aux trois arrivées (T1293)', () => {
    for (const [arrive, ge, duree] of [[0, ARC_POSE, 0.8], [1, ARC_ROULE, 1.3], [2, ARC_BOULE, 4]]) {
      const a = creerVueArc(), q = { x: 0, y: 0, h: 0, phase: 0, speed: 0, lift: 0, arc: a } as Pose; let t = 0, recul = 0; T += 5;
      let couvre = 0; const oeil = new THREE.PerspectiveCamera(60, 2.16, 0.5, 1600), v = new THREE.Vector3(); oeil.position.set(-5, 2.1, 0); oeil.lookAt(0, 0.9, 0); oeil.updateMatrixWorld();
      const image = (g: number, k: number): void => {
        a.geste = g; a.k = k; a.t = t; a.arrive = arrive; t += 1 / 60; b.P.pose(1, q, T + t); ob.equiper(0, 1, a, true, 0, t); ob.maj(t);
        const p = ob.mesures().corps.geometry.attributes.position.array as Float32Array, n = ob.mesures().corps.geometry.drawRange.count, ix = ob.mesures().corps.geometry.index!.array;
        // l'avant est +x : la vue du sol est à 5 m derrière lui, à 2,1 m de haut (jeu/arc-vue.ts) ; à moins de 2,5 m derrière, rien ne passe à moins de 2,5 m de l'œil
        for (let i = 0; i < n; i++) { const o = ix[i] * 3; if (p[o] || p[o + 1] || p[o + 2]) recul = Math.max(recul, -p[o]); }
        // et ce que la toile couvre de l'écran, vu de là, pendant qu'elle se range
        if (g === ARC_RANGE) { let x0 = 1, x1 = -1, y0 = 1, y1 = -1; for (let i = 0; i < n; i++) { const o = ix[i] * 3; if (!p[o] && !p[o + 1] && !p[o + 2]) continue; v.set(p[o], p[o + 1], p[o + 2]).project(oeil); x0 = Math.min(x0, Math.max(-1, v.x)); x1 = Math.max(x1, Math.min(1, v.x)); y0 = Math.min(y0, Math.max(-1, v.y)); y1 = Math.max(y1, Math.min(1, v.y)); } couvre = Math.max(couvre, Math.max(0, x1 - x0) * Math.max(0, y1 - y0) / 4); }
      };
      for (let i = 0; i <= duree * 60; i++) image(ge, i / (duree * 60));
      for (let i = 0; i <= 72; i++) image(ARC_RANGE, i / 72);
      expect(recul, `arrivée ${arrive} : la toile à ${recul.toFixed(2)} m derrière lui`).toBeLessThan(2.5);
      expect(couvre, `arrivée ${arrive} : la toile couvre ${(couvre * 100).toFixed(0)} % de l’écran au rangement`).toBeLessThan(0.2);
      vider();
    }
  });
  it('les quatre élévateurs rentrent dans le sac avec la toile : leur longueur tombe à zéro avant qu’ils s’éteignent (T1293)', () => {
    const a = creerVueArc(), q = { x: 0, y: 0, h: 0, phase: 0, speed: 0, lift: 0, arc: a } as Pose; let t = 0; T += 5;
    const longueurs = (g: number, k: number): number[] | null => {
      a.geste = g; a.k = k; a.t = t; a.arrive = 0; t += 1 / 120; b.P.pose(1, q, T + t); ob.equiper(0, 1, a, true, 0, t); ob.maj(t);
      return ob.mesures().elevateurs();
    };
    for (let i = 0; i < 96; i++) longueurs(ARC_POSE, i / 96);
    let avant = longueurs(ARC_POSE, 1)!, pire = 0;
    expect(Math.min(...avant)).toBeGreaterThan(0.2);
    for (let i = 0; i <= 144; i++) {
      const l = longueurs(ARC_RANGE, i / 144);
      // éteints : ils n'avaient plus de longueur à l'image d'avant
      if (!l) { pire = Math.max(pire, ...avant); avant = [0, 0, 0, 0]; continue; }
      pire = Math.max(pire, ...l.map((v, e) => avant[e] - v)); avant = l;
    }
    expect(pire, `${(pire * 100).toFixed(1)} cm d’un coup`).toBeLessThan(0.05);
    vider();
  });
  // T1431 : fenêtres de 1344 images et non 336, pour diluer les objets du profileur et du compilateur de V8 (le seuil ne change pas)
  it('rien de créé par image : pose, sac, voile et tas de toile', () => {
    const a = creerVueArc(), q = { x: 0, y: 0, h: 0, phase: 0, speed: 0, lift: H, arc: a } as Pose, gestes = [ARC_TIENT, ARC_MAIN, ARC_CHUTE, ARC_OUVRE, ARC_VOILE, ARC_POSE, ARC_BOULE, ARC_RANGE]; let n = 0; tenir(a); T += 5;
    const o = reguliers(() => { n++; a.geste = gestes[(n >> 4) % gestes.length]; a.k = (n & 15) / 15; a.arrive = (n >> 7) % 3; a.t = n / 60; b.P.pose(0, q, T + n / 60); ob.equiper(0, 0, a, true, 0, n / 60); ob.maj(n / 60); ob.viser(n & 7, n / 60); }, 1344, 1500);
    vider(); expect(o.parAppel).toBeLessThan(0.5);
  });
});
