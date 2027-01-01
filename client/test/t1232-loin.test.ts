// T1232 : au loin, le corps de foule garde la tête sculptée de la personne. Sur les maillages livrés et la tête du paquet : le contour des
// cheveux suit celui des cheveux sculptés à chaque niveau, aucune tête n'est trouée, et le contraste du public ne touche ni les passants, ni
// la peau, ni les cheveux. Seuils pris entre les corps d'avant (foule.py seul) et ceux d'aujourd'hui, mesurés par ce fichier.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeCrowd } from '@shared/concert';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { teteDe } from './tete-commitee';
import { FOULE, geometriesFoule, teinteLoin } from '../src/personnages/foule';
import { ANNEAUX, formeSilhouette } from '../src/personnages/silhouettes';

/** Écart moyen admis au contour des cheveux sculptés (cm) : 0,42 à 1,13 aujourd’hui, 1,20 à 3,70 avant pour h1, f1, h3 et f3 aux niveaux 1 et 2. */
const SEUIL = 1.18;
const T = teteDe('gens'), CHEV = 3, TETE = 5, dire = (...x: unknown[]) => console.log(...x), DEG = Math.PI / 180;
type P3 = [number, number, number];
const visage = (nom: string) => T.visages.findIndex(v => v.corps === nom);
/** Points des cheveux sculptés d'un visage (brins et coque), repère du corps. */
function cheveux(v: number): P3[] {
  const q = new Uint16Array(T.forme.buffer), i16 = new Int16Array(T.brin.buffer), out: P3[] = [];
  for (let i = 0; i < T.points; i++) { const s = v * T.points + i; if (T.brin[s * 4 + 2] >>> 24 === 0) out.push([0, 1, 2].map(x => i16[s * 8 + x] * 2 / 32767) as P3); }
  for (let i = 0; i < T.n; i++) if (T.part[i] === 3) { const s = (v * T.n + i) * 8; out.push([0, 1, 2].map(x => T.p0[x] + q[s + x] * T.ps[x]) as P3); }
  return out;
}
/** Triangles de la tête (un coin sur l'os de la tête) d'un maillage de foule, et la classe de chacun. */
function tete(g: THREE.BufferGeometry): { t: THREE.Vector3[]; chev: boolean }[] {
  const p = g.getAttribute('position'), c = g.getAttribute('aClasse'), o = g.getAttribute('aOs'), w = g.getAttribute('aPoids'), ix = g.index!.array, out = [];
  for (let j = 0; j < ix.length; j += 3) { const k = [ix[j], ix[j + 1], ix[j + 2]]; if (!k.some(i => o.getComponent(i, w.getX(i) >= 0.5 ? 0 : 1) === TETE)) continue; out.push({ t: k.map(i => new THREE.Vector3().fromBufferAttribute(p, i)), chev: Math.round(c.getX(k[2])) === CHEV }); }
  return out;
}
/** Distance de O à la dernière surface traversée vers d (0 : aucune). */
function sortie(O: THREE.Vector3, d: THREE.Vector3, tris: THREE.Vector3[][]): number { const r = new THREE.Ray(O, d), X = new THREE.Vector3(); let m = 0; for (const [a, b, c] of tris) if (r.intersectTriangle(a, b, c, false, X)) m = Math.max(m, X.distanceTo(O)); return m; }

describe('T1232 : la tête des corps de foule', () => {
  const geos = geometriesFoule();
  it('à chaque niveau, le contour des cheveux est celui de la tête sculptée', () => {
    FOULE.forEach((mo, s) => { const v = visage(mo.nom), C = T.visages[v].centre, H = cheveux(v);
      for (const n of [0, 1, 2]) { const tr = tete(geos[s][n]), e: number[] = [];
        // écart de portée, direction par direction, vu de face et de profil : ce que la silhouette montre
        // (de profil, sans le côté du visage : le nez et le menton y dépassent les cheveux)
        for (const [a, b] of [[2, 1], [0, 1]]) for (let t = a ? 0 : 45; t <= (a ? 180 : 165); t += 15) { const dx = Math.cos(t * DEG), dy = Math.sin(t * DEG), porte = (p: ArrayLike<number>) => (p[a] - C[a]) * dx + (p[b] - C[b]) * dy;
          const l = H.map(porte).sort((x, y) => x - y), loin = l[Math.floor(l.length * 0.98)]; let m = -9; for (const q of tr) for (const p of q.t) m = Math.max(m, porte(p.toArray())); e.push(Math.abs(m - loin) * 100); }
        const moy = e.reduce((x, y) => x + y, 0) / e.length; dire(mo.nom, 'niveau', n, 'contour (cm) : moyenne', moy.toFixed(2), 'pire', Math.max(...e).toFixed(2));
        expect(moy, `${mo.nom}, niveau ${n} (cm)`).toBeLessThan(SEUIL); } });
  });
  it('vue de face, la silhouette garde les cheveux du corps de foule qu’elle relaie', () => {
    // part des cheveux dans la tête vue de face (rayons vers le visage, tous les centimètres) ; la teinte d'une face de la silhouette
    // passe d'un coin à l'autre, une part de cheveux aussi
    const part = (tr: { t: THREE.Vector3[]; c: number[] }[]) => { const r = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(-1, 0, 0)), X = new THREE.Vector3(), B = new THREE.Vector3(); let n = 0, chev = 0;
      const Y = tr.flatMap(q => q.t.map(p => p.y)), h = Math.max(...Y), b = Math.min(...Y);
      for (let y = b + 0.005; y < h; y += 0.01) for (let z = -0.2; z <= 0.2; z += 0.01) { r.origin.set(3, y, z); let pres = 9, c = 0;
        for (const q of tr) if (r.intersectTriangle(q.t[0], q.t[1], q.t[2], false, X)) { const d = 3 - X.x; if (d < pres) { pres = d; THREE.Triangle.getBarycoord(X, q.t[0], q.t[1], q.t[2], B); c = B.x * q.c[0] + B.y * q.c[1] + B.z * q.c[2]; } }
        if (pres < 9) { n++; chev += c; } }
      return chev / n; };
    const pr = new Float32Array(ANNEAUX * 4); [[0, .1, .1, .1], [.8, .1, .1, .1], [.8, .1, .15, 0], [1.3, .1, .2, 0], [1.5, .06, .06, 0], [1.5, .09, .08, 0], [1.75, .09, .08, 0]].forEach((a, k) => pr.set(a, k * 4));
    const f = formeSilhouette(pr), p = f.getAttribute('position'), cl = f.getAttribute('aClasse'), an = f.getAttribute('aAnneau'), ix = f.index!.array, S = [];
    for (let j = 0; j < ix.length; j += 3) { const k = [ix[j], ix[j + 1], ix[j + 2]]; if (an.getX(k[0]) >= 5) S.push({ t: k.map(i => new THREE.Vector3().fromBufferAttribute(p, i)), c: k.map(i => 4 - cl.getX(i)) }); }
    const sil = part(S), ecarts = FOULE.map((mo, s) => { const c = part(tete(geos[s][2]).map(q => ({ t: q.t, c: q.chev ? [1, 1, 1] : [0, 0, 0] }))); dire(mo.nom, 'cheveux vus de face', c.toFixed(2), 'silhouette', sil.toFixed(2)); return Math.abs(c - sil); });
    expect(ecarts.reduce((a, b) => a + b, 0) / ecarts.length).toBeLessThan(0.15);
  });
  it('aucune tête trouée, des yeux au haut du front, tout autour', () => {
    FOULE.forEach((mo, s) => { const C = T.visages[visage(mo.nom)].centre;
      for (const n of [0, 1, 2]) { const tr = tete(geos[s][n]).map(x => x.t); let vides = 0, tous = 0;
        for (let y = -0.02; y <= 0.071; y += 0.01) for (let az = 0; az < 360; az += 7.5) { tous++; if (!sortie(new THREE.Vector3(C[0], C[1] + y, C[2]), new THREE.Vector3(Math.cos(az * DEG), 0, Math.sin(az * DEG)), tr)) vides++; }
        dire(mo.nom, 'niveau', n, 'trous', vides, '/', tous); expect(tous).toBe(480); expect(vides, `${mo.nom}, niveau ${n}`).toBeLessThanOrEqual(5); } });
  });
});

describe('T1232 : la lumière des corps de foule', () => {
  let b: Banc; const sh = (s: number) => { const q = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader }; ((b.S.getObjectByName(`lot-foule-${s}`) as THREE.Mesh).material as THREE.Material).onBeforeCompile(q as never, null as never); return q; };
  beforeAll(async () => { b = await banc(8); b.P.crowd(makeCrowd().n); await chargerPaquet(b); });
  it('le contraste du public épargne la peau, les cheveux et les passants', () => {
    expect(sh(0).vertexShader).toMatch(/loinF = aClasse > 2\.5 \? 0\.0 : smoothstep\( LOIN_FOULE\.x, [^;]* \* \( 1\.0 - vif \);/);
  });
  it('la barbe de h4 est grise, et personne d’autre n’en prend la teinte', () => {
    FOULE.forEach((mo, s) => { const u = sh(s).uniforms.uBarbe.value as THREE.Vector4; if (mo.nom === 'h4') { expect(u.w).toBeGreaterThan(0.5); expect(Math.max(u.x, u.y, u.z) - Math.min(u.x, u.y, u.z)).toBeLessThan(0.15); } else expect(u.toArray(), mo.nom).toEqual([0, 0, 0, 0]); });
  });
  it('un adulte a la lumière des têtes sculptées (uVifs.y), une teinte absente le reste', () => {
    FOULE.forEach((mo, s) => { expect((sh(s).uniforms.uVifs.value as THREE.Vector2).y, mo.nom).toBe(1); expect(teinteLoin(s, -1)).toBe(-1); expect(teinteLoin(s, 0.5)).toBeGreaterThan(teinteLoin(s, 0.1)); });
  });
  it('à Noël, tout passant à bonnet le garde jusqu’au relais, où le corps de foule en a la laine peinte', () => {
    const N = 8, objets = () => [4, 5, 6, 7].reduce((n, j) => n + (b.S.getObjectByName(`accessoires-${['bonnet', 'pompon', 'bonnet-loin', 'pompon-loin'][j - 4]}`) as THREE.InstancedMesh).count, 0);
    for (let i = 0; i < N; i++) { b.P.hide(i); b.P.look(i, i, 0x336699 + i); } b.P.hiver(true);
    const a = (d: number) => { for (let i = 0; i < N; i++) b.P.pose(i, { x: 0, y: 0, h: 0, phase: 0, speed: 0 }, 5); b.P.commit(d, 0); return objets(); }, pres = a(5);
    expect(pres).toBeGreaterThan(2);
    for (const d of [14, 17, 22, 27.9, 30]) expect(a(d), `${d} m`).toBe(pres);
    // au-delà, il ne reste que celui de h2, sans corps de foule
    expect(a(32.1)).toBeLessThanOrEqual(1); b.P.hiver(false);
  });
});
