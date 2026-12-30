// T432 : les vues les plus lourdes de la nuit et de Noël. Le jeu entier est monté sans navigateur (faux-page.ts) ; on compte ce que le décor envoie, et on
// vérifie que rien de visible ne manque quand on tourne, qu'on marche ou qu'une pièce bouge. T432_MESURE=1 affiche les chiffres.
import './faux-page';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FENETRE, SUITES, suitesDe } from '../src/decor/fenetre';
import { BALLON_LOIN } from '../src/balloons';
import { TRES_LOIN, TRES_MARGE } from '../src/ornements';

declare const process: { env: Record<string, string | undefined>; stderr: { write(s: string): unknown } };
const dire = (...a: unknown[]) => { if (process.env.T432_MESURE) process.stderr.write('T432 ' + a.join(' ') + '\n'); };

describe('T432 : ce que le décor envoie', () => {
  let M: typeof import('../src/jeu/monde'), S: THREE.Scene, T = 12;
  const PIECE_LOIN = { R: 0 };
  const cam = new THREE.PerspectiveCamera(60, 667 / 297, 0.5, 1500), champ = new THREE.Frustum(), PV = new THREE.Matrix4(), vide = null as never;
  /** La caméra du jeu : 4 m derrière la personne, à 2,9 m de haut. */
  const viser = (x: number, y: number, deg: number) => { const h = deg * Math.PI / 180, c = Math.cos(h), s = Math.sin(h);
    cam.position.set(x - 4 * c, 2.9, -(y - 4 * s)); cam.lookAt(x + 4 * c, 1.2, -(y + 4 * s)); cam.updateMatrixWorld(); champ.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    M.world.update(T, x, y); S.updateMatrixWorld(); S.onBeforeRender(M.renderer, S, cam, vide, vide, vide); };
  const avant = (m: THREE.Mesh) => m.onBeforeRender(M.renderer, S, cam, m.geometry, m.material as THREE.Material, vide), apres = (m: THREE.Mesh) => m.onAfterRender(M.renderer, S, cam, m.geometry, m.material as THREE.Material, vide);
  const parties = (m: THREE.Mesh) => { avant(m); const N = m.geometry.index?.count ?? m.geometry.attributes.position.count, l = suitesDe(m).filter(q => q[1] > 0).map(([d, n]) => [d, Math.min(N, d + n)]); apres(m); return l; };
  const envoyes = (m: THREE.Mesh) => parties(m).reduce((n, [d, z]) => n + (z - d) / 3, 0);
  const compter = () => { let tri = 0; S.traverseVisible(o => { const m = o as THREE.InstancedMesh; if (!m.isMesh || !(m.layers.mask & 1) || /^(foule|proche|accessoires|lot-)/.test(m.name) || m.frustumCulled && !champ.intersectsObject(m)) return;
    avant(m); const n = m.isInstancedMesh && suitesDe(m).length < 2 ? m.count : 1, N = m.geometry.index?.count ?? m.geometry.attributes.position.count; tri += suitesDe(m).reduce((s, [d, k]) => s + Math.max(0, Math.min(N, d + k) - d) / 3, 0) * n; apres(m); }); return tri; };
  const VUES = [[78, -64, 135], [72, -72, 135], [-70, -30, 0], [56, 168, 270]];
  beforeAll(async () => { await import('../src/jeu/crochets'); M = await import('../src/jeu/monde'); await import('../src/jeu/rendu'); S = M.scene;  PIECE_LOIN.R = (await import('../src/scene')).PIECE_LOIN.R; M.world.hater();
    // les corps intégrés à la page, sans nom et tirés au sort au chargement (11 000 à 13 500 triangles pour celui du joueur), ne sont pas du décor
    S.traverse(o => { const m = o as THREE.InstancedMesh; if (m.isInstancedMesh && !m.name && m.geometry.attributes.aFw) m.name = 'proche-integre'; }); }, 120000);

  it('fontaines : trois niveaux, une seule bascule par sens, et jamais deux niveaux ni aucun', () => {
    const loin = S.getObjectByName('fontaines-loin') as THREE.Mesh, f = [0.3, -63.3], etat = (d: number) => { M.world.update(T, f[0] + 1000, f[1]); M.world.update(T, f[0] + d, f[1]); cam.position.set(f[0] + d, 3, -f[1]); cam.lookAt(f[0], 3, -f[1]); cam.updateMatrixWorld(); return envoyes(loin); };
    expect(loin, 'un maillage pour les deux').toBeTruthy();
    const marche = (de: number, a: number) => { let n = 0, e = -1; for (let d = de; de < a ? d <= a : d >= a; d += de < a ? 4.1 : -4.1) { M.world.update(T, f[0] + d, f[1]); cam.position.set(f[0] + d, 3, -f[1]); cam.lookAt(f[0], 3, -f[1]); cam.updateMatrixWorld(); const v = envoyes(loin); if (e >= 0 && v !== e) n++; e = v; } return n; };
    const pres = etat(TRES_LOIN - TRES_MARGE - 5), tres = etat(TRES_LOIN + TRES_MARGE + 5);
    dire('fontaine à 57 m', pres, 'à 72 m', tres); expect(tres).toBeLessThan(pres * 0.8); expect(tres).toBeGreaterThan(1000);
    expect(marche(50, 80)).toBeLessThanOrEqual(2); expect(etat(10), 'de près, le maillage lointain ne la dessine plus').toBe(0);
  });
  it('colonnes du palais : un pan sur deux au-delà de 90 m, dans l’enveloppe des vraies, sans hésiter au seuil', async () => {
    const { OSM_REF } = await import('@shared/map-data'); const Y = OSM_REF.north.facadeY;
    const col = (S.children as THREE.InstancedMesh[]).find(o => o.isInstancedMesh && o.instanceMatrix.count === 40 && o.geometry.index?.count === (136 + 80) * 3)!, g = col.geometry;
    const lu = (d: number) => { M.world.update(T, 0, Y - d); return g.drawRange.count / 3; };
    expect([lu(80), lu(100)]).toEqual([136, 80]);
    for (const s of [87.5, 92.5]) { lu(s - 20); let e = lu(s), n = 0; for (let k = 0; k < 20; k++) { const v = lu(s + (k % 2 ? 0.2 : -0.2)); if (v !== e) n++; e = v; } expect(n, `${s} m`).toBeLessThanOrEqual(1); }
    const vol = (a: number, z: number) => { const P = g.attributes.position as THREE.BufferAttribute, I = g.index!.array, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let v = 0; for (let k = a; k < z; k += 3) { A.fromBufferAttribute(P, I[k]); B.fromBufferAttribute(P, I[k + 1]); C.fromBufferAttribute(P, I[k + 2]); v += A.dot(B.cross(C)) / 6; } return v; };
    const r = vol(408, 648) / vol(0, 408); expect(r).toBeGreaterThan(0.9); expect(r).toBeLessThan(1);
  });
  describe('la nuit', () => {
    beforeAll(async () => { const nuit = await import('../src/decor/nuit'); nuit.basculerNuit(S, M.renderer, true); }, 120000);
    // mesuré le 26 déc. sur cette branche sans les corps des gens (210 099, 218 713, 204 694, 227 263), plus 1 % ; sans les fenêtres : au-dessus
    // T433 : 206 429 et 217 159 pour les deux premières, les trois voitures du départ garées ailleurs (Noël : 206 895 et 209 439)
    // T501 : 202 220 pour la troisième (deux barrières de plus, bordures, rue de Rivoli et quai derrière elles) ; 225 271 pour la dernière ; 208 632 et 219 324 pour les deux premières, 231 817 et 235 071 à Noël, avec la rue de T502 ; plus 1 %
    // T1080, 30 déc. : 240 580 pour la dernière, plus 1 %. Deux voitures garées à 10 et 12 m y sont passées du modèle intermédiaire au modèle détaillé
    // (demande du propriétaire : mêmes distances que la circulation) ; temps d'image de cette vue mesuré à +3,3 % (rendu logiciel, 16 paires)
    const PLAFOND = [210700, 221500, 204200, 242900];
    it('plafond du décor des vues les plus lourdes', () => {
      const avec: number[] = [], sans: number[] = [];
      for (const [x, y, d] of VUES) { FENETRE.active = false; viser(x, y, d); sans.push(compter()); FENETRE.active = true; viser(x, y, d); avec.push(compter()); }
      dire('nuit', sans.join(' '), '→', avec.join(' '));
      avec.forEach((n, k) => { expect(n, VUES[k].join()).toBeLessThanOrEqual(PLAFOND[k]); expect(sans[k], 'le plafond échoue sans les fenêtres').toBeGreaterThan(PLAFOND[k]); });
    }, 60000);
    it('ce qui bouge (bras, éléphants, danseurs, feux, vélos) : rien de visible ne manque, du départ à 40 s, et une pièce éteinte ne part pas', () => {
      const A = new THREE.Vector4(), Q = new THREE.Matrix4(); let coupes = 0, eteints = 0;
      for (let k = 0; k < 60; k++) { T = 12 + k * 0.67; const [x, y] = VUES[k % 4]; viser(x, y, (k * 47) % 360);
        for (const nom of ['festival-tentacules', 'festival-feux']) { const m = S.getObjectByName(nom) as THREE.Mesh, g = m.geometry, I = g.index!, p = g.attributes.position, c = g.attributes.color, L = parties(m); expect(L.length).toBeLessThanOrEqual(SUITES);
          const vu = new Uint8Array(I.count / 3); for (const [d, z] of L) vu.fill(1, d / 3, z / 3); if (vu.includes(0)) coupes++;
          Q.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(m.matrixWorld); const code = new Uint8Array(p.count);
          for (let v = 0; v < p.count; v++) { A.set(p.getX(v), p.getY(v), p.getZ(v), 1).applyMatrix4(Q); code[v] = (A.x < -A.w ? 1 : 0) | (A.x > A.w ? 2 : 0) | (A.y < -A.w ? 4 : 0) | (A.y > A.w ? 8 : 0) | (A.z < -A.w ? 16 : 0) | (A.z > A.w ? 32 : 0); }
          const oeil = cam.position.clone().applyMatrix4(m.matrixWorld.clone().invert()), v3 = (i: number) => new THREE.Vector3().fromBufferAttribute(p as THREE.BufferAttribute, i); let perdus = 0;
          for (let t = 0; t < vu.length; t++) { if (vu[t]) continue; const [i, j, l] = [0, 1, 2].map(q => I.getX(t * 3 + q)); if (code[i] & code[j] & code[l]) continue;
            // éteint (additif, opacité nulle aux trois sommets) ou vu de dos : invisible
            if (nom === 'festival-feux' && c.getW(i) === 0 && c.getW(j) === 0 && c.getW(l) === 0) { eteints++; continue; }
            const F = new THREE.Triangle(v3(i), v3(j), v3(l)); if (F.getArea() < 1e-9 || F.getNormal(new THREE.Vector3()).dot(oeil.clone().sub(F.a)) < 0) continue;
            perdus++; }
          expect(perdus, `${nom} à ${T} s`).toBe(0); } }
      T = 12; dire('images où quelque chose est écarté', coupes, 'sur 120 ; triangles éteints écartés', eteints); expect(coupes).toBeGreaterThan(80); expect(eteints).toBeGreaterThan(1000);
    }, 120000);
    it('arbres : en tournant sur soi et en marchant, aucun arbre en vue ne manque, et le tampon n’est pas réécrit à chaque image', () => {
      const cartes = S.getObjectByName('t141-cartes') as THREE.InstancedMesh, ecrans = S.getObjectByName('t212-ecrans') as THREE.InstancedMesh, bois = S.getObjectByName('t36-bois-loin') as THREE.InstancedMesh, m = new THREE.Matrix4(), p = new THREE.Vector3();
      let images = 0, total = 0;
      for (const [x0, y0] of [[78, -64], [-60, 90]]) for (let k = 0; k < 180; k++) { viser(x0 + (k % 90) * 0.05, y0, k * 2); images++;
        for (const im of [cartes, bois]) { avant(im); const n = im.count; apres(im); total += n / im.count; const vus = new Set(Array.from({ length: n }, (_, i) => `${im.instanceMatrix.array[i * 16 + 12]},${im.instanceMatrix.array[i * 16 + 14]}`));
          for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); p.set(m.elements[12], 7, m.elements[14]); if (champ.containsPoint(p)) expect(vus.has(`${Math.fround(p.x)},${Math.fround(p.z)}`), `${im.name} ${p.x} ${p.z}`).toBe(true); }
          if (im === cartes) { avant(ecrans); expect(ecrans.count).toBe(n); apres(ecrans); } } }
      const v0 = cartes.instanceMatrix.version; for (let k = 0; k < 90; k++) viser(78, -64, k); const refaits = cartes.instanceMatrix.version - v0;
      dire('arbres envoyés', (total / images / 2 * 100).toFixed(0), '% ; réécritures en 90 images d’un demi-tour :', refaits); expect(total / images / 2).toBeLessThan(0.8); expect(refaits).toBeLessThan(45); expect(refaits).toBeGreaterThan(0);
      const c = cartes.count, v1 = cartes.instanceMatrix.version; for (let k = 0; k < 10; k++) viser(78, -64, 90); expect(cartes.instanceMatrix.version - v1, 'immobile : au plus une').toBeLessThanOrEqual(1); expect(cartes.count).toBe(c);
    }, 60000);
  });
  it('Noël : plafond, et une plaque du stand posée en jeu est dessinée', async () => {
    const noel = await import('../src/decor/noel'), nuit = await import('../src/decor/nuit'); nuit.basculerNuit(S, M.renderer, false); noel.basculerNoel(S, M.renderer, true);
    // patinoire (cannes, sapins, statues, bonshommes, rennes, animaux de loin cachés) : 229 289 et 232 673 mesurés, plus 1 %
    const avec: number[] = [], sans: number[] = [], PLAFOND = [234100, 237400];
    for (const [x, y, d] of VUES.slice(0, 2)) { FENETRE.active = false; viser(x, y, d); sans.push(compter()); FENETRE.active = true; viser(x, y, d); avec.push(compter()); }
    dire('Noël', sans.join(' '), '→', avec.join(' ')); avec.forEach((n, k) => { expect(n).toBeLessThanOrEqual(PLAFOND[k]); expect(sans[k]).toBeGreaterThan(PLAFOND[k]); });
    const l = S.getObjectByName('noel-stade-cibles') as THREE.Mesh, p = l.geometry.attributes.position, bouge: number[] = [], y0 = Array.from({ length: p.count }, (_, i) => p.getY(i)); noel.cacher(2, true);
    for (let i = 0; i < p.count; i++) if (p.getY(i) !== y0[i]) bouge.push(i); expect(bouge.length).toBeGreaterThan(3); const q = new THREE.Vector3().fromBufferAttribute(p as THREE.BufferAttribute, bouge[0]);
    // vue de près, des deux côtés : au moins un sommet de la plaque est dans ce qui part
    const vue = (s: number) => { cam.position.set(q.x + s * 3, q.y + 0.5, q.z + s * 3); cam.lookAt(q); cam.updateMatrixWorld(); const I = l.geometry.index!, B = new Set(bouge); return parties(l).some(([d, z]) => { for (let k = d; k < z; k++) if (B.has(I.getX(k))) return true; return false; }); };
    expect(vue(1) || vue(-1)).toBe(true); noel.cacher(2, false); noel.basculerNoel(S, M.renderer, false);
  }, 120000);
  it('mobilier et réverbères triés : qui ne part pas n’a aucun sommet dans l’image, et un réverbère juste à côté du cadre ne part pas', () => {
    const tries = S.children.filter((o): o is THREE.InstancedMesh => (o as THREE.InstancedMesh).isInstancedMesh && Object.prototype.hasOwnProperty.call(o, 'getMatrixAt') && !/^t141|^t36/.test(o.name)), m = new THREE.Matrix4(), v = new THREE.Vector3(); let absents = 0, droles = 0, boule = 0; expect(tries.length).toBeGreaterThan(5);
    const b = new THREE.Sphere();
    for (const [x, y] of [[78, -64], [-60, 90], [30, 10]]) for (let d = 0; d < 360; d += 15) { viser(x, y, d);
      for (const im of tries) { if (!im.visible) continue; avant(im); const n = im.count; apres(im); const vus = new Set(Array.from({ length: n }, (_, i) => Array.from(im.instanceMatrix.array.slice(i * 16, i * 16 + 16)).join())), P = im.geometry.attributes.position;
        for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); if (vus.has(Array.from(new Float32Array(m.elements)).join())) continue; absents++; b.copy(im.geometry.boundingSphere!).applyMatrix4(m); if (!champ.intersectsSphere(b)) continue; boule++;
          for (let k = 0; k < P.count; k++) if (champ.containsPoint(v.fromBufferAttribute(P, k).applyMatrix4(m))) { droles++; break; } } } }
    dire('triés :', tries.length, 'maillages,', absents, 'absents, dont', boule, 'que leur boule gardait'); expect(droles).toBe(0); expect(boule).toBeGreaterThan(20);
  }, 120000);
  it('guérites : la suie de chacune la suit quand le tampon est retrié', () => {
    const im = S.getObjectByName('d5-guerites') as THREE.InstancedMesh, a = im.geometry.getAttribute('aSoot'), m = new THREE.Matrix4(), cle = (o: ArrayLike<number>, k: number) => `${Math.fround(o[k])},${Math.fround(o[k + 2])}`, suie = new Map<string, number>(); let moins = 0;
    // la seconde composante numérote la guérite (i × 3,7)
    for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); suie.set(cle(m.elements, 12), Math.fround(i * 3.7)); }
    for (let d = 0; d < 360; d += 30) { viser(78, -64, d); avant(im); const n = im.count; apres(im); if (n < im.count) moins++; for (let k = 0; k < n; k++) expect(a.getY(k)).toBe(suie.get(cle(im.instanceMatrix.array, k * 16 + 12))); }
    expect(suie.size).toBe(8); expect(moins).toBeGreaterThan(6);
  });
  it('pièces et ballons : la liste de loin quand le plus proche est au-delà du seuil, sans hésiter à 20 cm près', () => {
    for (const [im, R] of [[S.getObjectByName('pieces'), PIECE_LOIN.R], [S.getObjectByName('ballons'), BALLON_LOIN]] as [THREE.InstancedMesh, number][]) { const m = new THREE.Matrix4(), n0 = im.count, g = im.geometry;
      const a = (d: number) => { im.count = 1; im.getMatrixAt(0, m); cam.position.set(m.elements[12] + d, m.elements[13], m.elements[14]); cam.updateMatrixWorld(); avant(im); const r = g.drawRange; im.count = n0; return `${r.start}+${r.count}`; };
      im.setMatrixAt(0, m.makeTranslation(0, 2, 0)); const pres = a(5), loin = a(R + 10); expect(loin).not.toBe(pres); expect(+loin.split('+')[0]).toBe(+pres.split('+')[1]); expect(+loin.split('+')[1]).toBeLessThan(+pres.split('+')[1] * 0.6);
      for (const s of [R - 2, R + 2]) { let e = a(s), n = 0; for (let k = 0; k < 20; k++) { const w = a(s + (k % 2 ? 0.2 : -0.2)); if (w !== e) n++; e = w; } expect(n).toBeLessThanOrEqual(1); }
      im.setMatrixAt(0, m.makeTranslation(300, 2, 300)); im.count = n0; a(5); }
  });
  it('la carte d’ombre ne reçoit des boucles que ce qui est dans la boîte de la lumière', () => {
    const m = S.getObjectByName('looping') as THREE.Mesh, L = new THREE.OrthographicCamera(-24, 24, 24, -24, 1, 200), n = (x: number, y: number) => { L.position.set(x + 40, 60, -y); L.lookAt(x, 0, -y); L.updateMatrixWorld(); m.onBeforeShadow(M.renderer, m as never, cam, L, m.geometry, m.material as THREE.Material, vide); const t = suitesDe(m).reduce((s, q) => s + q[1] / 3, 0); m.onAfterShadow(M.renderer, m as never, cam, L, m.geometry, m.material as THREE.Material, vide); return t; };
    m.geometry.computeBoundingSphere(); const c = m.geometry.boundingSphere!.center, tout = m.geometry.drawRange.count / 3, dedans = n(c.x, -c.z), dehors = n(c.x + 300, -c.z); dire('ombre des boucles', tout, dedans, dehors);
    expect(dedans).toBeGreaterThan(tout * 0.4); expect(dehors).toBe(0);
  });
});
