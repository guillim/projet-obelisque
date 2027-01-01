// T391 : ce que personne ne voit ne part plus au GPU. Le jeu entier et la vue des foules sont montés sans navigateur (faux-page.ts, banc-pose.ts) et on
// compte ce qui serait dessiné, avec et sans le tri. T391_MESURE=1 affiche les chiffres.
import './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { makeCrowd } from '@shared/concert';
import { banc, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { lireGeo } from '../src/personnages/proches';
import { fichierPaquet } from './paquet-commite';
import { inflateRaw } from '../src/blob';
import { cachee, ECRAN } from '../src/personnages/caches';
import { PIETON_LOIN, palierPieton, partFoule } from '../src/personnages/pieton-loin';
import { FENETRE, suitesDe } from '../src/decor/fenetre';
import { OMBRE_CENTRE } from '../src/soleil';
import { GENRE_JOUEUR, GENRE_PROMENEUR } from '../src/personnages/rendu';
import { listeFine } from '../src/personnages/foule-fine';
import { FOULE } from '../src/personnages/foule';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const dire = (...a: unknown[]) => { if (process.env.T391_MESURE) process.stderr.write('T391 ' + a.join(' ') + '\n'); };

describe('décor : la fenêtre des grands maillages', () => {
  let M: typeof import('../src/jeu/monde'), S: THREE.Scene;
  const cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500), champ = new THREE.Frustum(), PV = new THREE.Matrix4();
  /** La caméra du jeu : 4 m derrière la personne, à 2,9 m de haut. */
  const viser = (x: number, y: number, deg: number) => { const h = deg * Math.PI / 180, c = Math.cos(h), s = Math.sin(h);
    cam.position.set(x - 4 * c, 2.9, -(y - 4 * s)); cam.lookAt(x + 4 * c, 1.2, -(y + 4 * s)); cam.updateMatrixWorld(); champ.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    M.world.update(12, x, y); S.updateMatrixWorld(); S.onBeforeRender(M.renderer, S, cam, null as never, null as never, null as never); };
  /** Triangles d'un exemplaire de `m`, entre `onBeforeRender` et `onAfterRender` : la plage de three, ou les suites de T432. */
  const envoyes = (m: THREE.Mesh) => { const N = m.geometry.index?.count ?? m.geometry.attributes.position.count; return suitesDe(m).reduce((n, [d, k]) => n + Math.max(0, Math.min(N, d + k) - d) / 3, 0); };
  /** Triangles que three enverrait pour la vue courante (décor seul), et les maillages dessinés. */
  const compter = () => { let tri = 0; const l: THREE.Mesh[] = [];
    S.traverseVisible(o => { const m = o as THREE.InstancedMesh; if (!m.isMesh || !(m.layers.mask & 1) || /^(foule|proche|accessoires|lot-)/.test(m.name) || m.frustumCulled && !champ.intersectsObject(m)) return;
      m.onBeforeRender(M.renderer, S, cam, m.geometry, m.material as THREE.Material, null as never);
      const n = envoyes(m) * (m.isInstancedMesh && suitesDe(m).length < 2 ? m.count : 1); if (n > 0) { tri += n; l.push(m); }
      m.onAfterRender(M.renderer, S, cam, m.geometry, m.material as THREE.Material, null as never); });
    return { tri, l }; };
  beforeAll(async () => { await import('../src/jeu/crochets'); M = await import('../src/jeu/monde'); await import('../src/jeu/rendu'); S = M.scene; M.world.hater();
    // le corps du joueur, tiré au hasard au chargement (11 000 à 13 500 triangles selon le modèle), n'est pas du décor : compté, il faisait passer ou échouer le plafond au hasard
    let corps = 0; S.traverse(o => { if ((o as THREE.Mesh).geometry?.attributes.aFw && !o.name) { o.name = 'proche-integre'; corps++; } }); expect(corps).toBeGreaterThan(0); });
  const VUES = [[78, -64, 135], [65, -64, 180], [52, 157, 270], [0, 0, 0], [-65, -38, 0], [-90, 100, 300], [100, 0, 225]];
  const FENETRES = ['ornements', 'chantiers', 'mobilier-fixe', 'palais-pierre', 'looping', 't46-jardins', 'nuit-flaques', 'festival-corps', 'festival-lumieres', 't230-ailes'];
  it('tout triangle dont un bout peut être dans l’image est dans la plage dessinée ; la plage est rendue après', async () => {
    const nuit = await import('../src/decor/nuit'); nuit.basculerNuit(S, M.renderer, true);
    const A = new THREE.Vector4(), Q = new THREE.Matrix4(); let coupes = 0;
    for (const [x, y, d] of VUES) { viser(x, y, d);
      for (const nom of FENETRES) { const m = S.getObjectByName(nom) as THREE.InstancedMesh, g = m.geometry, I = g.index!, p = g.attributes.position, avant = { ...g.drawRange };
        m.onBeforeRender(M.renderer, S, cam, g, m.material as THREE.Material, null as never); const S9 = suitesDe(m), count = S9.reduce((n, q) => n + q[1], 0); m.onAfterRender(M.renderer, S, cam, g, m.material as THREE.Material, null as never);
        expect({ ...g.drawRange }, nom).toEqual(avant);
        const cle = (k: number) => I.getX(k) * 1e6 + I.getX(k + 1), dedans = new Set<number>(); for (const [d, n] of S9) for (let k = d; k < d + n; k += 3) dedans.add(cle(k));
        Q.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(m.matrixWorld); if (m.isInstancedMesh) Q.multiply(new THREE.Matrix4().fromArray(m.instanceMatrix.array));
        const code = new Uint8Array(p.count); for (let v = 0; v < p.count; v++) { A.set(p.getX(v), p.getY(v), p.getZ(v), 1).applyMatrix4(Q); code[v] = (A.x < -A.w ? 1 : 0) | (A.x > A.w ? 2 : 0) | (A.y < -A.w ? 4 : 0) | (A.y > A.w ? 8 : 0) | (A.z < -A.w ? 16 : 0) | (A.z > A.w ? 32 : 0); }
        const oeil = cam.position.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(m.matrixWorld, m.isInstancedMesh ? new THREE.Matrix4().fromArray(m.instanceMatrix.array) : new THREE.Matrix4()).invert()), pt = (v: number) => new THREE.Vector3().fromBufferAttribute(p as THREE.BufferAttribute, v);
        // T432 : un triangle vu de dos, d'une matière à une face, n'a pas à partir (le GPU le jetterait), ni un triangle plat
        const deDos = (i: number, j: number, l: number) => { const T = new THREE.Triangle(pt(i), pt(j), pt(l)); return T.getArea() === 0 || (m.material as THREE.Material).side === THREE.FrontSide && T.getNormal(new THREE.Vector3()).dot(oeil.clone().sub(T.a)) < 0; };
        const a = avant.start, z = Math.min(I.count, avant.start + avant.count); let perdus = 0;
        for (let k = a; k < z; k += 3) if (!(code[I.getX(k)] & code[I.getX(k + 1)] & code[I.getX(k + 2)]) && !dedans.has(cle(k)) && !deDos(I.getX(k), I.getX(k + 1), I.getX(k + 2))) { const [i, j, l] = [0, 1, 2].map(q => I.getX(k + q)); if (p.getX(i) !== p.getX(j) || p.getZ(i) !== p.getZ(l) || p.getY(i) !== p.getY(l) || p.getY(i) !== p.getY(j)) perdus++; }
        expect(perdus, `${nom} en ${x}, ${y}, ${d}°`).toBe(0); if (count < z - a) coupes++; } }
    expect(coupes, 'et la fenêtre sert').toBeGreaterThan(25);
  });
  it('un bloc réécrit hors de sa boîte (lisse levée, vantail ouvert) reste dessiné', async () => {
    const m = S.getObjectByName('chantiers') as THREE.Mesh, g = m.geometry, p = g.attributes.position;
    const { elargir } = await import('../src/decor/fenetre'), garde = [p.getX(0), p.getY(0), p.getZ(0)];
    // un sommet parti à 300 m au-dessus : vu d'une caméra qui ne regarde que là, son triangle est dessiné
    p.setXYZ(0, 0, 300, 0); const haut = () => { cam.position.set(0, 300, 8); cam.lookAt(0, 300, 0); cam.updateMatrixWorld(); m.onBeforeRender(M.renderer, S, cam, g, m.material as THREE.Material, null as never); const n = envoyes(m); m.onAfterRender(M.renderer, S, cam, g, m.material as THREE.Material, null as never); return n; };
    expect(haut()).toBe(0); elargir(g, 0, 1); expect(haut()).toBeGreaterThan(0); p.setXYZ(0, garde[0], garde[1], garde[2]);
  });
  it('potelets et colonnes : ceux en vue seulement, à leur place, et qui les renverse retrouve sa matrice', () => {
    viser(78, -64, 135); const tries = S.children.filter((o): o is THREE.InstancedMesh => (o as THREE.InstancedMesh).isInstancedMesh && Object.prototype.hasOwnProperty.call(o, 'getMatrixAt') && !(o as THREE.InstancedMesh).instanceColor);   // les arbres : t432.test.ts
     expect(tries.length).toBeGreaterThanOrEqual(5);
    const A = new THREE.Matrix4(), V = new THREE.Sphere(); let ecartes = 0;
    for (const im of tries) { const total = im.count, R: string[] = [], Q = im.geometry.attributes.position, W = new THREE.Vector3(); let proches = 0; for (let i = 0; i < total; i++) { im.getMatrixAt(i, A); V.copy(im.geometry.boundingSphere!).applyMatrix4(A); if (!champ.intersectsSphere(V)) continue; proches++;
        // T432 : la boule d'un réverbère déborde de plusieurs mètres ; doit partir qui a un sommet dans l'image
        for (let k = 0; k < Q.count; k++) if (champ.containsPoint(W.fromBufferAttribute(Q, k).applyMatrix4(A))) { R.push(A.elements.map(v => Math.fround(v)).join()); break; } }
      im.onBeforeRender(M.renderer, S, cam, im.geometry, im.material as THREE.Material, null as never); const n = im.count, L = Array.from({ length: n }, (_, k) => Array.from(im.instanceMatrix.array.slice(k * 16, k * 16 + 16)).join()); im.onAfterRender(M.renderer, S, cam, im.geometry, im.material as THREE.Material, null as never);
      expect(im.count).toBe(total); for (const r of R) expect(L).toContain(r); expect(n).toBeLessThanOrEqual(proches + 3); ecartes += total - n; }
    expect(ecartes).toBeGreaterThan(50);
    const im = tries.find(o => o.count > 5)!, M1 = new THREE.Matrix4().makeTranslation(1, 2, 3), M0 = new THREE.Matrix4(); im.getMatrixAt(5, M0); im.setMatrixAt(5, M1); im.getMatrixAt(5, A); expect(A.elements).toEqual(M1.elements); im.setMatrixAt(5, M0);
  });
  it('plafond des vues les plus lourdes, la nuit : le décor ne peut pas regrossir sans que ce test le dise', () => {
    const sans: number[] = [], avec: number[] = [];
    for (const [x, y, d] of VUES.slice(0, 3)) { FENETRE.active = false; viser(x, y, d); sans.push(compter().tri); FENETRE.active = true; viser(x, y, d); avec.push(compter().tri); }
    dire('décor, nuit :', sans.join(' '), '→', avec.join(' '));
    avec.forEach((n, k) => { expect(n, VUES[k].join()).toBeLessThanOrEqual(PLAFOND[k]); expect(sans[k], 'le plafond échoue sans la fenêtre').toBeGreaterThan(PLAFOND[k]); });
  });
});
// mesuré le 26 déc. sans les corps des gens, le même compte à chaque lancement : 255 706, 231 943 et 302 962 avant T432, 205 731, 168 373 et
// 232 077 depuis (blocs vus de dos écartés, suites en un seul appel, fontaines et colonnes allégées au loin) ; plus 1 %
// T433 : 202 061, 165 577 et 226 397, la voiture, la monoplace et la moto du départ garées ailleurs (remises à leur ancienne place, l'essai passe)
// T501 : 230 027 pour la dernière (deux barrières de plus, bordures, rue de Rivoli et quai derrière elles) ; 204 264 pour la première, avec la rue de T502 ; plus 1 %
// T733 : la sixième cabine (orange, à l'écart du rang), 339 triangles de plus au-dessus de la deuxième vue (167 539 mesurés)
const PLAFOND = [206300, 168000, 232300];

describe('gens : promeneurs éloignés, ombre portée, toile de fond', () => {
  const N = 6; let b: Banc; const cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500), noms = (re: RegExp) => b.S.children.filter((o): o is THREE.InstancedMesh => re.test(o.name));
  let t = 100;
  /** Le promeneur 0 marche à la distance d de la caméra, au milieu de l'image ; `cote` : décalage en travers. */
  const image = (d: number, cote = 0, genre = GENRE_PROMENEUR) => { t += 1 / 60; cam.position.set(0, 2.9, 0); cam.lookAt(10, 1.2, 0); cam.updateMatrixWorld(); b.P.look(0, 0, 0x808080, genre); b.P.pose(0, { x: d, y: cote, h: 1, phase: t * 6, speed: 1.4 }, t); b.P.commit(0, 0, cam); };
  const tri = () => { let n = 0; for (const m of noms(/^(proche|foule)-/)) n += Math.min(m.geometry.index!.count, m.geometry.drawRange.count) / 3 * m.count; return n; };
  beforeAll(async () => { b = await banc(N); const v = b.P.crowd(makeCrowd().n); await chargerPaquet(b); v.begin(); v.end(true); for (let i = 1; i < N; i++) b.P.hide(i); OMBRE_CENTRE.x = OMBRE_CENTRE.y = 0; });
  it('fondu continu et paliers à marge : un pas de ±20 cm autour d’un seuil ne change rien', () => {
    let k0 = partFoule(10); for (let d = 10; d < 60; d += 0.1) { const k = partFoule(d); expect(k - k0).toBeLessThan(0.05); expect(k).toBeGreaterThanOrEqual(k0); k0 = k; }
    expect([partFoule(PIETON_LOIN.de - 0.1), partFoule(PIETON_LOIN.a)]).toEqual([0, 1]);
    for (const s of PIETON_LOIN.paliers) for (const s1 of [s - PIETON_LOIN.garde, s + PIETON_LOIN.garde]) { let p = palierPieton(s1 - 5, 0), n = 0; for (let k = 0; k < 20; k++) { const q = palierPieton(s1 + (k % 2 ? 0.2 : -0.2), p); if (q !== p) n++; p = q; } expect(n, `${s1} m`).toBeLessThanOrEqual(1); }
  });
  it('toujours dessiné, du pas de la porte au bout de la place, et quatre fois moins de triangles au loin', () => {
    const plein = () => noms(/^proche-/).reduce((n, m) => n + (/-coupe/.test(m.name) ? 0 : m.count), 0), foule = () => noms(/^foule-\d-\d$/).reduce((n, m) => n + m.count, 0);
    const vu: string[] = []; for (let d = 5; d < 70; d += 0.25) { image(d); const a = plein(), f = foule(); expect(a + f, `${d} m`).toBeGreaterThanOrEqual(1); if (partFoule(d) === 0) expect([a, f], `${d} m`).toEqual([1, 0]); else if (partFoule(d) < 1) expect([a, f], `${d} m`).toEqual([1, 1]); else expect([a, f], `${d} m`).toEqual([0, 1]); if (d % 5 === 0) vu.push(`${d} m ${tri()}`); }
    dire('un promeneur :', vu.join(', ')); image(33); expect(tri()).toBeLessThan(800);
  });
  it('dans sa pose : chaque os du corps de foule est celui du corps complet, au même endroit', () => {
    image(20); image(33); const m = noms(/^foule-\d-\d$/).find(o => o.count)!, s = +m.name[6], sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    (noms(/^lot-foule-0$/)[0].material as THREE.Material).onBeforeCompile(sh as never, null as never); const T = sh.uniforms.uBones.value.image as { data: Float32Array; width: number }, r = (m.geometry.getAttribute('aRow') as THREE.BufferAttribute).getX(0) * T.width * 4, I = new THREE.Matrix4(), A = new THREE.Matrix4(), R = new THREE.Vector3(), p = new THREE.Vector3(); m.getMatrixAt(0, I);
    // sa ligne d'os est après uVifs, la dernière ligne des boucles de la foule avant : le contraste des corps lointains (T262), que son corps du paquet n'a pas, ne s'applique qu'au public
    const ligne = (m.geometry.getAttribute('aRow') as THREE.BufferAttribute).getX(0), u = (sh.uniforms.uVifs.value as THREE.Vector2).x, h = (sh.uniforms.uBones.value.image as { height: number }).height;
    expect(ligne).toBeGreaterThan(u); expect(ligne - u).toBeLessThan(1); expect(u).toBeGreaterThan(h * 0.5); expect((sh as unknown as { vertexShader: string }).vertexShader).toMatch(/vif = step\( uVifs\.x, aRow\.x \), loinF = aClasse > 2\.5 \? 0\.0 : .* \* \( 1\.0 - vif \);/);
    for (const os of [0, 5, 9, 13, 16, 20]) { const q = r + os * 12, d = T.data, J = FOULE[s].joints[os]; A.set(d[q], d[q + 1], d[q + 2], d[q + 3], d[q + 4], d[q + 5], d[q + 6], d[q + 7], d[q + 8], d[q + 9], d[q + 10], d[q + 11], 0, 0, 0, 1); p.set(J[0], J[1], J[2]).applyMatrix4(A).applyMatrix4(I);
      b.P.os(0, os, A, R); expect(p.distanceTo(R.clone().applyMatrix4(A)), `os ${os}`).toBeLessThan(0.002); }
  });
  it('détaillé hors de l’image : dans la carte d’ombre seulement, avec la liste allégée', () => {
    image(3, 0, GENRE_JOUEUR); const m = noms(/^proche-\d-0$/).find(o => o.count)!, g = m.geometry, plein = { ...g.drawRange }; expect(m.count).toBe(1);
    m.onBeforeShadow(null as never, null as never, null as never, null as never, null as never, null as never, null as never); const n = g.drawRange.count, c = m.count; m.onAfterShadow(null as never, null as never, null as never, null as never, null as never, null as never, null as never);
    dire('ombre portée :', plein.count / 3, '→', n / 3); expect(c).toBe(1); expect(n).toBeLessThan(plein.count * 0.2); expect({ ...g.drawRange }).toEqual(plein);
    image(4, -8.5, GENRE_JOUEUR); const h = noms(/^proche-\d-0$/); expect(h.every(o => o.count === 0)).toBe(true);
    let ombre = 0; for (const o of h) { o.onBeforeShadow(null as never, null as never, null as never, null as never, null as never, null as never, null as never); if (!/coupe/.test(o.name)) ombre += o.count; o.onAfterShadow(null as never, null as never, null as never, null as never, null as never, null as never, null as never); } expect(ombre).toBe(1);
    // derrière la caméra, l'ombre tombe hors de l'image aussi : plus rien
    image(-6, 0, GENRE_JOUEUR); for (const o of noms(/^proche-\d-0$/)) { o.onBeforeShadow(null as never, null as never, null as never, null as never, null as never, null as never, null as never); expect(o.count).toBe(0); o.onAfterShadow(null as never, null as never, null as never, null as never, null as never, null as never, null as never); }
  });
  it('le troisième niveau du paquet, montré dès 13,5 m, reste à moins d’un pixel du deuxième', () => {
    const man = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] }, A = new THREE.Vector3(), Q = new THREE.Vector3(), T = new THREE.Triangle();
    FOULE.forEach((mo, s) => { const e = man.modeles.find(m => m.nom === mo.nom)!, mod = lireGeo(inflateRaw(Uint8Array.from(atob(fichierPaquet(`${mo.nom}-geo`)), c => c.charCodeAt(0)), e.fichiers.geo.taille).buffer as ArrayBuffer), P = mod.pos, ix = listeFine(mod, s, false), l1 = mod.listes.find(l => !l.coupe)!.idx[1], d: number[] = [];
      const pt = (v: number, o: THREE.Vector3) => o.set(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      for (const v of new Set(l1)) { pt(v, A); let m = Infinity; for (let k = 0; k < ix.length; k += 3) { pt(ix[k], T.a); pt(ix[k + 1], T.b); pt(ix[k + 2], T.c); T.closestPointToPoint(A, Q); m = Math.min(m, Q.distanceTo(A)); } d.push(m * 1000); }
      // un pixel à 13,5 m : 594 lignes à x2 pour 2 × 13,5 × tan 30°
      d.sort((x, y) => x - y); const p95 = d[Math.floor(d.length * 0.95)], px = 2 * 13500 * Math.tan(cam.fov * Math.PI / 360) / 594; dire(mo.nom, '95 % des sommets à moins de', p95.toFixed(1), 'mm, pixel', px.toFixed(1), 'mm'); expect(p95, mo.nom).toBeLessThan(px); });
  });
  it('toile de fond : qui est déclaré caché l’est en entier, et le test cache vraiment', () => {
    let caches = 0, bords = 0; const g = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
    for (let k = 0; k < 20000; k++) { const cx = 60 + 22 * g(k), dos = k % 2 ? -1 : 1, cy = ECRAN.y + dos * (0.5 + 12 * g(k + 0.1)), cz = 1 + 4 * g(k + 0.2), x = 58 + 26 * g(k + 0.3), y = ECRAN.y - dos * (0.2 + 14 * g(k + 0.4)); if (!cachee(cx, cy, cz, x, y, 0)) continue; caches++;
      // tout point du corps (0,6 m autour de l'axe, 2,3 m de haut) : le rayon qui le vise traverse la toile ou le plateau
      for (let q = 0; q < 24; q++) { const a = q / 24 * 2 * Math.PI, X = x + 0.6 * Math.cos(a), Y = y + 0.6 * Math.sin(a); for (const z of [0, 1.2, 2.3]) { const s = (ECRAN.y - cy) / (Y - cy), u = cx + (X - cx) * s, h = cz + (z - cz) * s; if (!(s > 0 && s < 1 && u > ECRAN.x0 && u < ECRAN.x1 && h < ECRAN.haut)) bords++; } } }
    dire('cachés', caches, 'sur 20000'); expect(caches).toBeGreaterThan(2000); expect(bords).toBe(0);
    expect(cachee(71, ECRAN.y - 5, 2.9, 71, ECRAN.y + 8, 0)).toBe(true); expect(cachee(71, ECRAN.y + 5, 2.9, 71, ECRAN.y + 8, 0), 'même côté').toBe(false);
  });
});
