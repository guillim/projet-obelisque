// (T399) Le sol habité : où les choses sont posées, ce qu'une vue en dessine, le passage des petits volumes, les trois mondes, l'humide cuit.
// @ts-expect-error : pas de types Node dans le client
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { groundAt, STATICS, staticGap, inWorld } from '@shared/world';
import { deposer, ESPECE, type Depots } from '../src/decor/sol-depots';
import { contourHumide, FLAQUES } from '../src/decor/sol-humide';
import { CIEL_VU, EAU_GLSL, materiauVivant, REFLET_GLSL, tuileFeuilles, vivantMesh, VIVANT, VIVANT_GLSL } from '../src/decor/sol-vivant';
import { NEIGE } from '../src/neige';

let D: Depots; const AVANT = STATICS.length;
beforeAll(() => { D = deposer(); });
afterEach(() => { NEIGE.value[0] = 0; });
const espece = (l: Depots['lots'][number]) => D.k[D.idx[l.de] * 4 + 3];
/** Triangles que garde l'index pour un joueur en (px, py), la caméra derrière lui regardant au cap `h`. */
function vue(m: ReturnType<typeof vivantMesh>, px: number, py: number, h: number): number {
  const c = new THREE.PerspectiveCamera(); c.position.set(px - 4.7 * Math.cos(h), 2.35, -(py - 4.7 * Math.sin(h))); c.lookAt(px, 1.3, -py); c.updateMatrixWorld();
  m.mesh.onBeforeRender(null as never, null as never, c, null as never, null as never, null as never); m.choisir(px + 50, py); m.choisir(px, py); return m.mesh.geometry.drawRange.count / 3;
}

describe('T399 : ce qui est posé', () => {
  test('la pièce est inscrite, avant la fusion', () => { const t = readFileSync(new URL('../src/scene.ts', import.meta.url), 'utf8') as string, a = t.search(/^  \['sol-vivant', solVivant\],/m), b = t.search(/^  \['fusion', fusion\],/m); expect(a).toBeGreaterThan(0); expect(a).toBeLessThan(b); });
  test('le même sol à chaque chargement, et rien de solide en plus', () => { const E = deposer(); expect(E.pos).toEqual(D.pos); expect(E.idx).toEqual(D.idx); expect(STATICS.length).toBe(AVANT); });
  test('toutes les espèces y sont, et tout est dans la carte', () => {
    const vus = new Set(D.lots.map(l => espece(l) + (l.noel ? 10 : 0))); for (const e of [ESPECE.objet, ESPECE.jonchee, ESPECE.eau, ESPECE.grille, ESPECE.neige + 10]) expect(vus.has(e)).toBe(true);
    for (const l of D.lots) expect(inWorld(l.x, l.y, 0)).toBe(true); });
  test('jamais réparti également : la moitié des feuilles tient dans moins d un quart des cases', () => {
    const k = new Map<string, number>(); let n = 0; for (const l of D.lots) if (espece(l) === ESPECE.objet && !l.noel) { const c = `${Math.floor(l.x / 10)},${Math.floor(l.y / 10)}`; k.set(c, (k.get(c) ?? 0) + l.n); n += l.n; }
    let s = 0, i = 0; for (const v of [...k.values()].sort((a, b) => b - a)) { s += v; i++; if (s > n / 2) break; } expect(i / (21.3 * 34.4)).toBeLessThan(0.25); });
  test('une flaque tient sur une seule hauteur de sol, hors des solides', () => {
    const faux: string[] = []; for (const f of FLAQUES) { const h = groundAt(f[0], f[1]); if (contourHumide(f, 1).some(([x, y]) => groundAt(x, y) !== h) || STATICS.some(s => staticGap(s, f[0], f[1]) <= 0)) faux.push(f.join(',')); }
    expect(faux).toEqual([]); });
});

describe('T399 : ce qu une vue dessine', () => {
  test('au plus 10 000 triangles, un seul maillage, partout sur la place', () => { const m = vivantMesh(D, new THREE.MeshBasicMaterial()); let max = 0;
    for (let x = -100; x <= 100; x += 20) for (let y = -160; y <= 160; y += 20) for (let h = 0; h < 8; h++) max = Math.max(max, vue(m, x, y, h * Math.PI / 4));
    expect(max).toBeGreaterThan(2000); expect(max).toBeLessThanOrEqual(10000); });
  test('aucun objet de l image ne manque à l index, même quand la caméra vient de tourner sans relecture', () => { const m = vivantMesh(D, new THREE.MeshBasicMaterial()), c = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500), F = new THREE.Frustum(), M4 = new THREE.Matrix4(), V = new THREE.Vector3(); let vus = 0;
    for (const [x, y] of [[0, 0], [23, -75], [70, -60], [-90, 0]]) for (let h = 0; h < 6; h++) { vue(m, x, y, h); const g = m.mesh.geometry, dans = new Set<number>(); for (let i = 0; i < g.drawRange.count; i++) dans.add(g.index!.array[i]);
      const q = h + VIVANT.tour * 0.95; c.position.set(x - 4.7 * Math.cos(q), 2.35, -(y - 4.7 * Math.sin(q))); c.lookAt(x, 1.3, -y); c.updateMatrixWorld(); F.setFromProjectionMatrix(M4.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
      for (const l of D.lots) { if (l.noel || Math.hypot(l.x - x, l.y - y) > (l.proche ? VIVANT.rayon : VIVANT.feuillage[1])) continue; let vu = false; for (let k = l.de; k < l.de + l.n && !vu; k++) { const i = D.idx[k]; vu = F.containsPoint(V.set(D.pos[i * 3], D.pos[i * 3 + 1], D.pos[i * 3 + 2])); } if (vu) { vus++; expect(dans.has(D.idx[l.de]), `${x},${y} cap ${h} : objet en ${l.x},${l.y}`).toBe(true); } } }
    expect(vus).toBeGreaterThan(500); });
  test('après un déplacement d un coup au même cap, la caméra arrivée une image plus tard, l index est refait', () => { const m = vivantMesh(D, new THREE.MeshBasicMaterial()), n = vue(m, 0, -30, Math.PI / 2); vue(m, 60, 60, Math.PI / 2);
    const c = new THREE.PerspectiveCamera(); m.choisir(0, -30); const faux = m.mesh.geometry.drawRange.count / 3; c.position.set(0, 2.35, 34.7); c.lookAt(0, 1.3, 30); c.updateMatrixWorld(); m.mesh.onBeforeRender(null as never, null as never, c, null as never, null as never, null as never); m.choisir(0, -30);
    expect(faux).not.toBe(n); expect(m.mesh.geometry.drawRange.count / 3).toBe(n); });
  test('un petit volume est rentré dans le sol avant de quitter l index, même après un pas sans relecture', () => {
    // la caméra est au plus à 4,7 m du joueur, qui peut avancer de `pas` m avant la relecture
    expect(VIVANT.rayon - VIVANT.pas).toBeGreaterThanOrEqual(VIVANT.fondu[1]); expect(VIVANT.fondu[1] - VIVANT.fondu[0]).toBeGreaterThanOrEqual(3);
    expect(VIVANT.feuillage[2] - VIVANT.pas).toBeGreaterThanOrEqual(VIVANT.feuillage[1]); });
  test('à Noël les congères et les pas, ailleurs les feuilles et l eau, sans autre appel que la neige', () => { const m = vivantMesh(D, new THREE.MeshBasicMaterial()), idx = () => { const a = m.mesh.geometry.index!.array, n = m.mesh.geometry.drawRange.count, s = new Set<number>(); for (let i = 0; i < n; i++) s.add(D.k[a[i] * 4 + 3]); return s; };
    m.choisir(0, 0); expect(idx().has(ESPECE.neige)).toBe(false); expect(idx().has(ESPECE.eau)).toBe(true);
    NEIGE.value[0] = 1; m.choisir(0, 0); expect([...idx()]).toEqual([ESPECE.neige]); NEIGE.value[0] = 0; m.choisir(0, 0); expect(idx().has(ESPECE.neige)).toBe(false); });
  test('le nuanceur est éclairé comme le sol, de jour et sous les lampes, sans variante enneigée', () => {
    const m = materiauVivant(new THREE.Texture()), l = THREE.ShaderLib.lambert, sh = { uniforms: {} as Record<string, unknown>, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader }; m.onBeforeCompile(sh as never, null as never);
    for (const u of ['solOmbre', 'solSoleil', 'uSolCarte', 'uSolBande', 'solCarte', 'vivFeuilles']) expect(sh.uniforms[u], u).toBeDefined();
    for (const f of ['texture2D( uSolBande', 'solCuit = 1.0 - texture2D( solCarte, vS ).g', 'vivReflet( vM', 'mix( solOmbre, solSoleil, solReste )', 'gl_FragColor.rgb *= gl_FragColor.a']) expect(sh.fragmentShader, f).toContain(f);
    expect(sh.vertexShader).toContain(`smoothstep( ${VIVANT.fondu[1].toFixed(1)}, ${VIVANT.fondu[0].toFixed(1)}`); expect(m.userData.nue).toBe(true); expect(m.depthWrite).toBe(false); });
  test('la tuile de feuilles : bords adoucis, un seul rang sous chaque bord, tons secs, presque pas de vert ni de rouge dans la palette', () => { const T = VIVANT.texels, t = tuileFeuilles(); let plein = 0, doux = 0, sauts = 0; const rangs = new Set<number>();
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const i = (y * T + x) * 4, k = (y * T + (x + 1) % T) * 4, a = t[i + 3]; rangs.add(t[i + 2]); if (a > 250) plein++; else if (a > 5) doux++; if (a > 250 && t[k + 3] < 5) sauts++; }
    const p = plein / (T * T); expect(p).toBeGreaterThan(0.08); expect(p).toBeLessThan(0.5); expect(rangs.size).toBeGreaterThan(100);
    // un bord franc (plein contre vide sans texel entre deux) ferait l escalier d avant : rare
    expect(doux / plein).toBeGreaterThan(0.15); expect(sauts / plein).toBeLessThan(0.03);
    const cols = [...VIVANT_GLSL.matchAll(/vec3\( (0\.\d+), (0\.\d+), (0\.\d+) \)/g)].map(m => m.slice(1).map(Number)).slice(0, 4); expect(cols.length).toBe(4); for (const [r, g, b] of cols) { expect(r).toBeGreaterThan(g); expect(g).toBeGreaterThan(b); expect(r / g).toBeLessThan(1.6); } });
  test('l eau : réflexion de l eau vraie (0,3 à 13° au-dessus d elle), et le ciel lu dans la voûte', () => {
    const m = /vivF = \( (0\.\d+) \+ (0\.\d+) \* fr \* fr \* fr \* fr \* fr \)/.exec(EAU_GLSL)!, f = (deg: number) => Number(m[1]) + Number(m[2]) * (1 - Math.sin(deg * Math.PI / 180)) ** 5;
    expect(f(13)).toBeGreaterThan(0.26); expect(f(13)).toBeLessThan(0.34); expect(f(60)).toBeLessThan(0.03); expect(REFLET_GLSL).toContain('textureLod( vivCiel'); });
  test('une flaque montre la voûte visible : celle du jour, puis celle de la nuit', () => { const S = new THREE.Scene(), v = (n: string) => { const o = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: new THREE.Texture() })); o.name = n; S.add(o); return o; }, j = v('ciel'), n = v('nuit-ciel'), m = vivantMesh(D, new THREE.MeshBasicMaterial()), c = new THREE.PerspectiveCamera(); n.visible = false;
    const rendre = () => { m.mesh.onBeforeRender(null as never, S, c, null as never, null as never, null as never); return CIEL_VU.vivCiel.value; }; expect(rendre()).toBe(j.material.map); j.visible = false; n.visible = true; expect(rendre()).toBe(n.material.map); });
  test('les pas de Noël : 28 à 30 cm, gauche et droite en alternance, dans l axe de la marche', () => { const P = D.lots.filter(l => l.noel && l.proche); expect(P.length).toBeGreaterThan(100); let alterne = 0, n = 0;
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = Math.hypot(b.x - a.x, b.y - a.y); if (d > 1) continue; n++; if (D.k[D.idx[a.de] * 4 + 2] !== D.k[D.idx[b.de] * 4 + 2]) alterne++; expect(d).toBeGreaterThan(0.4); }
    expect(alterne / n).toBeGreaterThan(0.95); const [, c0, r0, c1, r1] = /vec2\( (0\.05), 0\.0 \) \) \/ vec2\( (0\.\d+).*?vec2\( (-0\.\d+), 0\.0 \) \) \/ vec2\( (0\.\d+)/.exec(VIVANT_GLSL)!.map(Number), L = c0 + r0 - (c1 - r1); expect(L).toBeGreaterThanOrEqual(0.28); expect(L).toBeLessThanOrEqual(0.3); expect(VIVANT_GLSL).toContain('* neig )'); });
});
