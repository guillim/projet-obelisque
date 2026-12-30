// T257 — Phares et feux des voitures la nuit du festival (decor/phares.ts), et la ville de nuit (îlots lointains, pelouses, bordures).
// La flotte réelle est construite sans navigateur ; les mondes passent par le vrai `eclairer`.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ShaderLib } from 'three';
import solVie from '../src/sol-vie.ts?raw';
import nuitSource from '../src/decor/nuit.ts?raw';
import { STATICS } from '@shared/world';
import { buildFleet } from '../src/cars';
import { EVENTAILS, maillagePhares, niveauPhare, PHARES, pharesDeNuit, PLACES, portee, SOMMETS, TRIANGLES } from '../src/decor/phares';
import { eclairer, NUIT, relever } from '../src/decor/nuit';
import { NOEL } from '../src/decor/noel';
import { LOIN_JOUR, lointainNuit, MUR_LOIN, MUR_LOIN_NUIT, MUR_LOIN_OMBRE } from '../src/lointain';
import { facteurPierreNuit, PIERRE_NUIT, pierreDeNuit } from '../src/soleil';
import { kerbMaterial } from '../src/marks';
import { aoSol } from '../src/contact';
import { JARDIN_NUIT } from '../src/sol-vie';

const image = (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
const ctx = () => new Proxy({ createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h), createImageData: image } as Record<string | symbol, unknown>,
  { get: (t, k) => (k in t ? t[k] : () => undefined), set: (t, k, v) => { t[k] = v; return true; } });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx, addEventListener() {} }) };

// T395 : sur la place le sol prend lui-même les phares et les éventails de devant s'effacent ; ces tests jugent leur forme, celle qu'ils ont hors d'elle
PHARES.seuil = 1e9;
const DT = 1 / 60, N = Math.PI / 2;
// modèles : 0 et 1 voitures, 2 monoplace, 3 moto ; la dernière voiture est garée
const scene = new THREE.Scene(), flotte = buildFleet(scene, [0, 1, 2, 3, 0, 0], [0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xffffff], 5, 5);
const halos = scene.children.find(o => (o as THREE.Points).isPoints) as THREE.Points, hc = () => halos.geometry.attributes.color.array as Float32Array;
const cam = new THREE.PerspectiveCamera(55, 2, 0.1, 1200);
const voir = (x: number, y: number, z: number) => { cam.position.set(x, y, z); cam.lookAt(x, 0, z - 10); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); (scene.onBeforeRender as (...a: unknown[]) => void)(null, scene, cam); };
/** Fait rouler la voiture `i` vers le nord à `v` m/s pendant `n` images, depuis (x, y) ; renvoie son y final. */
const rouler = (i: number, x: number, y: number, v: number, n: number, h = N) => { for (let k = 0; k < n; k++) { y += v * DT * Math.sin(h); x += v * DT * Math.cos(h); flotte.set(i, x, y, h); flotte.commit(DT); } return { x, y }; };
const garer = () => { for (let i = 0; i < 6; i++) { flotte.conduit(i, 0); flotte.boum(i, null, 0); flotte.set(i, -60 + i * 8, -300, 0); } for (let k = 0; k < 3; k++) flotte.commit(DT); pharesDeNuit(false); for (let k = 0; k < 2; k++) flotte.commit(DT); };
const pos = () => maillagePhares()!.geometry.attributes.position.array as Float32Array, alpha = (k: number) => (maillagePhares()!.geometry.attributes.color.array as Float32Array)[k * 4 + 3];
/** Point du sol d'un sommet : défait la remontée le long de la ligne de visée. */
const auSol = (k: number) => { const p = pos(), t = PHARES.h / cam.position.y; return [cam.position.x + (p[k * 3] - cam.position.x) / (1 - t), cam.position.z + (p[k * 3 + 2] - cam.position.z) / (1 - t)]; };

describe('T257 : de jour, rien', () => {
  it('halos du jour inchangés, aucun maillage, aucun niveau ; le gabarit est fermé et s\'éteint à son bord', () => {
    garer(); flotte.conduit(0, 3); rouler(0, -95, 40, 14, 30);
    expect(PHARES.nuit).toBe(false); expect(niveauPhare(0)).toBe(0);
    // phares : la teinte discrète du jour ; feux arrière : 0,05 hors freinage
    expect(hc()[0]).toBeCloseTo(0.22, 6); expect(hc()[2 * 3]).toBeCloseTo(0.05, 6);
    expect(maillagePhares()?.visible ?? false).toBe(false);
    for (const e of EVENTAILS) { expect(e.anneaux[e.anneaux.length - 1][1]).toBe(0); expect(e.anneaux[0][1]).toBeLessThan(1); }
    expect(SOMMETS).toBe(EVENTAILS.reduce((s, e) => s + 1 + e.seg * e.anneaux.length, 0));
    expect(TRIANGLES).toBe(EVENTAILS.reduce((s, e) => s + e.seg * (2 * e.anneaux.length - 1), 0)); expect(TRIANGLES).toBeLessThan(180);
  });
});

describe('T257 : la nuit du festival', () => {
  it('le maillage naît à la première nuit, additif comme les flaques, dessiné juste après la peinture', () => {
    garer(); pharesDeNuit(true, scene);
    const m = maillagePhares()!; expect(m.name).toBe('t257-phares'); expect(scene.getObjectByName('t257-phares')).toBe(m);
    const mat = m.material as THREE.MeshBasicMaterial;
    expect([mat.blending, mat.vertexColors, mat.transparent, mat.depthWrite, mat.toneMapped, mat.fog, mat.map]).toEqual([THREE.AdditiveBlending, true, true, false, false, false, null]);
    expect(m.renderOrder).toBe(-4); expect(m.geometry.attributes.color.itemSize).toBe(4); expect(m.geometry.index!.count).toBe(PLACES * TRIANGLES * 3);
    pharesDeNuit(true, scene); expect(maillagePhares()).toBe(m);
  });
  it('s\'allume sans saut pour qui conduit ; feux arrière en veille, plus forts au freinage ; garée, jamais roulé, épave : éteints', () => {
    garer(); pharesDeNuit(true, scene); flotte.conduit(0, 3);
    let y = 40, avant = 0; const pas = DT / PHARES.monte + 1e-6;
    for (let k = 0; k < 40; k++) { y += 14 * DT; flotte.set(0, -95, y, N); flotte.commit(DT); const nv = niveauPhare(0); expect(nv - avant).toBeLessThanOrEqual(pas); expect(nv).toBeGreaterThanOrEqual(avant); avant = nv; }
    expect(niveauPhare(0)).toBe(1);
    expect(hc()[0]).toBeCloseTo(0.22 * PHARES.haloAvant, 5); expect(hc()[2 * 3]).toBeCloseTo(PHARES.haloArriere, 5);
    // freinage franc : la vitesse tombe
    let v = 14; for (let k = 0; k < 12; k++) { v -= 0.8; y += v * DT; flotte.set(0, -95, y, N); flotte.commit(DT); }
    expect(hc()[2 * 3]).toBe(1); voir(-95, 4, -y + 9);
    const frein = alpha(SOMMETS - 13);
    for (let k = 0; k < 80; k++) { y += v * DT; flotte.set(0, -95, y, N); flotte.commit(DT); } voir(-95, 4, -y + 9);
    expect(frein).toBeGreaterThan(alpha(SOMMETS - 13) * 2.5); expect(alpha(SOMMETS - 13)).toBeGreaterThan(0.03);
    // voiture libre jamais roulée (1), garée (5) : rien ; la garée n'a pas de halo
    expect(niveauPhare(1)).toBe(0); expect(niveauPhare(5)).toBe(0); expect(hc().length).toBe(6 * 12);
    // épave : s'éteint en `monte` s, sans saut
    flotte.boum(0, null, 2); avant = 1; for (let k = 0; k < 30; k++) { flotte.commit(DT); const nv = niveauPhare(0); expect(avant - nv).toBeLessThanOrEqual(pas); avant = nv; }
    expect(niveauPhare(0)).toBe(0); voir(-95, 4, -y + 9); expect(maillagePhares()!.visible).toBe(false); expect(maillagePhares()!.geometry.drawRange.count).toBe(0);
  });
  it('une voiture sans conducteur qui vient de rouler reste allumée quelques secondes, puis s\'éteint', () => {
    garer(); pharesDeNuit(true, scene); const p = rouler(1, 0, 40, 8, 40); expect(niveauPhare(1)).toBe(1);
    for (let k = 0; k < (PHARES.veille - 0.5) * 60; k++) { flotte.set(1, p.x, p.y, N); flotte.commit(DT); } expect(niveauPhare(1)).toBe(1);
    for (let k = 0; k < 90; k++) { flotte.set(1, p.x, p.y, N); flotte.commit(DT); } expect(niveauPhare(1)).toBe(0);
  });
  it('la nappe est dans la pose de la voiture à l\'image même, sur la ligne de visée à 16 cm, et se dessine devant elle', () => {
    garer(); pharesDeNuit(true, scene); flotte.conduit(0, 3); rouler(0, 20, -60, 10, 40, 0.4);
    for (const [x, y, h] of [[20, -40, 0.4], [26, -33, 1.9], [-12, 50, -2.2]]) {
      // d'une image à l'autre la voiture saute de plusieurs mètres et tourne : la nappe y est aussitôt
      flotte.set(0, x, y, h); flotte.commit(DT); voir(x + 3, 5, -y + 12);
      const q = Math.max(PHARES.serre, Math.min(1, (portee(x, y, h) - 2.29) / (PHARES.portee - 2.29)));
      const lf = 2.29 + EVENTAILS[1].c * q, ls = -1.3 * 0.72, c0 = 1 + EVENTAILS[0].seg * EVENTAILS[0].anneaux.length, s = auSol(c0);
      expect(s[0]).toBeCloseTo(x + Math.cos(h) * lf + Math.sin(h) * ls, 3); expect(-s[1]).toBeCloseTo(y + Math.sin(h) * lf - Math.cos(h) * ls, 3);
      for (let k = 0; k < SOMMETS; k++) expect(pos()[k * 3 + 1]).toBeCloseTo(PHARES.h, 5);
      // la nappe large porte plus loin devant que derrière, et rien ne dépasse `portee`
      let loin = 0; for (let k = 0; k < c0; k++) { const g = auSol(k), d = (g[0] - x) * Math.cos(h) + (-g[1] - y) * Math.sin(h); loin = Math.max(loin, d); expect(d).toBeGreaterThan(-12); }
      expect(loin).toBeGreaterThan(q * 40); expect(loin).toBeLessThanOrEqual(PHARES.portee + 1e-3);
    }
    expect(maillagePhares()!.geometry.drawRange.count).toBe(TRIANGLES * 3); expect(maillagePhares()!.visible).toBe(true);
  });
  it('un solide haut devant raccourcit le faisceau, un potelet non ; rien devant : pleine portée', () => {
    const pav = STATICS.find(s => s.tag === 'pavilion' && s.kind === 'box')!, mat = STATICS.find(s => s.tag === 'edgelamp')!;
    const d = portee(pav.x - 22, pav.y, 0); expect(d).toBeGreaterThan(8); expect(d).toBeLessThan(22.5);
    expect(portee(pav.x - 22, pav.y, Math.PI)).toBeGreaterThan(d + 10);
    expect(portee(mat.x - 6, mat.y, 0)).toBeGreaterThan(8);
    expect(portee(-40, 0, Math.PI)).toBe(PHARES.portee);
    // sans le mur (témoin) la même voiture éclaire plus loin : part gardée
    garer(); pharesDeNuit(true, scene); flotte.conduit(0, 3); rouler(0, pav.x - 30, pav.y, 8, 60, 0); voir(pav.x - 24, 6, -pav.y + 10);
    let loin = -Infinity; for (let k = 0; k < 31; k++) loin = Math.max(loin, auSol(k)[0]);
    expect(loin).toBeLessThan(pav.x + 1); expect(loin).toBeGreaterThan(pav.x - 14);
  });
  it('au loin la nappe s\'efface sans bascule, et plus rien n\'est dessiné au-delà de 100 m', () => {
    garer(); pharesDeNuit(true, scene); flotte.conduit(0, 3); const p = rouler(0, 0, -60, 10, 60, -N);
    let avant = -1;
    for (let d = PHARES.loin - PHARES.fondu - 2; d < PHARES.loin + 2; d += 0.2) {
      voir(p.x, 3, -p.y + d); const m = maillagePhares()!, a = m.visible ? alpha(0) : 0;
      if (avant >= 0) expect(Math.abs(a - avant)).toBeLessThan(PHARES.large.a * 0.2 / PHARES.fondu + 0.004);
      avant = a;
    }
    expect(avant).toBe(0); voir(p.x, 3, -p.y + 60); expect(alpha(0)).toBeCloseTo(PHARES.large.a, 5);
  });
  it('moto : un seul phare, dans l\'axe ; monoplace : deux petits phares (T430) et son feu de pluie', () => {
    garer(); pharesDeNuit(true, scene); flotte.conduit(3, 3); const p = rouler(3, 0, -60, 10, 40, -N); voir(p.x, 5, -p.y + 12);
    const f1 = 31, f2 = 31 + 25; expect(alpha(f1)).toBeGreaterThan(PHARES.phare.a); expect(alpha(f2)).toBe(0);
    expect(auSol(f1)[0]).toBeCloseTo(p.x, 4);
    for (let k = f2; k < f2 + 25; k++) { expect(pos()[k * 3]).toBe(pos()[f2 * 3]); expect(pos()[k * 3 + 2]).toBe(pos()[f2 * 3 + 2]); }
    // la moto : un halo blanc au nez (les deux points confondus), allumé
    const hp = halos.geometry.attributes.position.array as Float32Array; expect(hp[3 * 12]).toBe(hp[3 * 12 + 3]); expect(hc()[3 * 12]).toBeGreaterThan(0.2);
    garer(); pharesDeNuit(true, scene); flotte.conduit(2, 3); const r = rouler(2, 0, -60, 10, 40, -N); voir(r.x, 5, -r.y + 12);
    expect(alpha(f1)).toBeCloseTo(PHARES.phare.a, 5); expect(alpha(f2)).toBe(alpha(f1)); expect(alpha(SOMMETS - 13)).toBeGreaterThan(0.03);
    expect(hc()[2 * 12]).toBeCloseTo(0.22 * 0.6 * PHARES.haloAvant, 5); pharesDeNuit(false); flotte.commit(DT); expect(hc()[2 * 12]).toBe(0);
  });
});

describe('T257 : les mondes et la ville de nuit', () => {
  const sc = new THREE.Scene(), rendu = { toneMappingExposure: 1 } as THREE.WebGLRenderer;
  sc.fog = new THREE.Fog(0xffffff, 1, 100); sc.add(new THREE.DirectionalLight(), new THREE.HemisphereLight());
  const jardin = new THREE.MeshBasicMaterial({ color: 0x808060 }), autre = new THREE.MeshBasicMaterial({ color: 0x808060 }); jardin.userData.teinteNuit = JARDIN_NUIT;
  sc.add(new THREE.Mesh(new THREE.BufferGeometry(), jardin), new THREE.Mesh(new THREE.BufferGeometry(), autre));
  it('îlots lointains et bordures : à la nuit du festival seulement ; phares à Noël aussi (T430), jamais le jour', () => {
    eclairer(sc, rendu, NUIT); expect(PHARES.nuit).toBe(true); expect(sc.getObjectByName('t257-phares')).toBeTruthy();
    expect(MUR_LOIN.value.toArray()).toEqual(new THREE.Vector3(...MUR_LOIN_NUIT).toArray()); expect(MUR_LOIN_NUIT[2]).toBeGreaterThan(MUR_LOIN_NUIT[0] * 1.8); expect(Math.max(...MUR_LOIN_NUIT)).toBeLessThan(1);
    const f = facteurPierreNuit('bordure', 0.06); expect(f[0]).toBeLessThan(0.55); expect(f[0]).toBeLessThan(f[1] * 0.7); expect(facteurPierreNuit('bordure', 0.12)).toEqual(facteurPierreNuit('bordure', 0));
    for (const L of [NOEL, null]) { eclairer(sc, rendu, L); expect(PHARES.nuit).toBe(L !== null); if (!L) expect(sc.getObjectByName('t257-phares')!.visible).toBe(false);
      // T1160 : de jour la ville lointaine suit le soleil doré ; à Noël et la nuit, une seule teinte pour l'ombre et le soleil
      expect(MUR_LOIN.value.toArray()).toEqual(L ? [1, 1, 1] : [...LOIN_JOUR.soleil]); expect(MUR_LOIN_OMBRE.value.toArray()).toEqual(L ? [1, 1, 1] : [...LOIN_JOUR.ombre]); expect(facteurPierreNuit('bordure', 0.06)).toEqual([1, 1, 1]); }
    lointainNuit(true); expect(MUR_LOIN.value.x).toBe(MUR_LOIN_NUIT[0]); expect(MUR_LOIN_OMBRE.value.toArray()).toEqual(MUR_LOIN.value.toArray()); lointainNuit(true, NOEL.lointain); expect(MUR_LOIN.value.toArray()).toEqual([1, 1, 1]); lointainNuit(false);
    expect(nuitSource).toMatch(/pharesDeNuit\(L !== null, scene\)/);
  });
  it('la bordure porte sa classe de nuit à travers `aoSol`, sur la ligne de la pierre de nuit', () => {
    const m = aoSol(kerbMaterial(new THREE.Texture()), 0.3), sh = { uniforms: {} as Record<string, unknown>, vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader };
    m.onBeforeCompile(sh as never, null as never);
    expect(sh.uniforms.pierreNuitA).toBe(PIERRE_NUIT.bordure.a); expect(sh.uniforms.pierreNuitB).toBe(PIERRE_NUIT.bordure.b); expect(sh.fragmentShader).toContain('pierreNuitA + pierreNuitB.rgb');
    pierreDeNuit('nuit'); expect(PIERRE_NUIT.bordure.a.value[0]).toBeLessThan(0.55); pierreDeNuit('jour'); expect(PIERRE_NUIT.bordure.a.value).toEqual([1, 1, 1]);
  });
  it('les pelouses des jardins prennent leur teinte la nuit du festival seulement, et le jour revient tel quel', () => {
    eclairer(sc, rendu, null); for (const _ of relever()) { /* relevé de la scène */ }
    const jour = jardin.color.clone();
    eclairer(sc, rendu, NUIT);
    expect(jardin.color.r).toBeCloseTo(jour.r * NUIT.plat * JARDIN_NUIT[0], 6); expect(jardin.color.b).toBeCloseTo(jour.b * NUIT.plat * JARDIN_NUIT[2], 6); expect(autre.color.r).toBeCloseTo(jour.r * NUIT.plat, 6);
    eclairer(sc, rendu, NOEL); expect(jardin.color.r).toBeCloseTo(jour.r * NOEL.plat, 6); expect(jardin.color.b / jardin.color.r).toBeCloseTo(jour.b / jour.r, 5);
    eclairer(sc, rendu, null); expect(jardin.color.equals(jour)).toBe(true);
    expect(JARDIN_NUIT[2]).toBeGreaterThan(JARDIN_NUIT[0] * 3); expect(solVie).toContain('m.userData.teinteNuit = JARDIN_NUIT');
  });
});
