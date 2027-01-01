import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { F1_CAR, makeCar, stepCar } from '@shared/car';
import { courbure, LONGUEUR, nouvelleCourse, type Course } from '@shared/gp';
import { ARME, ECART_DRS, ECART_PERDU, F1_DRS, INDISPONIBLE, nouveauDrs, OUVERT, ouvrirDrs, PRET, reglageDrs, SECTEURS, stepDrs, ZONES_DRS, type Drs } from '@shared/drs';
import { buildF1 } from '../src/cars-f1';
import { buildFleet, VOLET_AXE } from '../src/cars';

// `buildFleet` dessine deux petites textures sur un canevas : canevas factice, rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

const DT = 1 / 60, V = 45, PAS = LONGUEUR / SECTEURS, Z = ZONES_DRS[3], DETECTION = Z.detection * PAS;
/** Deux voitures ou plus, menées à la main : la mienne (pilote 0) part `avant` mètres avant la détection de la quatrième zone, à 45 m/s,
 *  les autres `ecarts` secondes devant elle. */
class Banc {
  c: Course = nouvelleCourse(); d: Drs = nouveauDrs(); gaz = new Float32Array(8).fill(1); frein = new Float32Array(8); v = new Float32Array(8).fill(V);
  constructor(ecarts: number[], tour = 1, avant = 150) {
    this.c.ph = 'course'; this.c.t = 200; this.c.pilotes.length = ecarts.length + 1;
    this.c.pilotes.forEach((p, k) => { p.tour = tour; p.s = DETECTION - avant + (k ? ecarts[k - 1] * V : 0); });
  }
  pas(): number { this.c.t += DT; this.c.pilotes.forEach((p, k) => { p.s = (p.s + this.v[k] * DT + LONGUEUR) % LONGUEUR; }); stepDrs(this.d, this.c, [], this.gaz, this.frein, DT); return this.d.etat[0]; }
  /** jusqu'à l'abscisse `s` de ma voiture ; rend tous les états traversés */
  jusqua(s: number): Set<number> { const vus = new Set<number>(); while (this.c.pilotes[0].s < s) vus.add(this.pas()); return vus; }
  ouvrir = () => ouvrirDrs(this.d, 0, this.gaz[0], this.frein[0]);
}

describe('T759 : le DRS', () => {
  it('quatre lignes droites désignées, la détection avant chacune, dans l\'ordre du tour', () => {
    expect(ZONES_DRS.length).toBe(4); let fin = 0;
    for (const z of ZONES_DRS) {
      expect(z.detection * PAS).toBeGreaterThan(fin); expect(z.de - z.detection * PAS).toBeGreaterThan(50); expect(z.de - z.detection * PAS).toBeLessThan(95); expect(z.a - z.de).toBeGreaterThan(110); fin = z.a;
      for (let s = z.de; s <= z.a; s += 2) expect(Math.abs(courbure(s)), `${s}`).toBeLessThan(1 / 130);
    }
  });
  it('armé à une seconde au plus derrière un adversaire, pas au-delà ; l\'écart est celui du point de détection', () => {
    for (const [e, arme] of [[0.1, true], [0.5, true], [ECART_DRS - 0.004, true], [ECART_DRS + 0.004, false], [1.2, false], [3, false]] as const) {
      const b = new Banc([e]); expect([...b.jusqua(DETECTION - 1)], `${e}`).toEqual([INDISPONIBLE]);
      b.jusqua(DETECTION + 5); expect(b.d.etat[0], `${e}`).toBe(arme ? ARME : INDISPONIBLE); expect(b.ouvrir()).toBe(false);
      b.jusqua(Z.de + 5); expect(b.d.etat[0], `${e}`).toBe(arme ? PRET : INDISPONIBLE); expect(b.ouvrir()).toBe(arme);
      expect(reglageDrs(b.d, 0)).toBe(arme ? F1_DRS : F1_CAR);
    }
  });
  it('inerte sans adversaire devant : seul, en tête avec une voiture juste derrière, ou derrière un pilote déjà arrivé', () => {
    for (const e of [[], [-0.4], [-0.4, -0.8]]) { const b = new Banc(e); while (b.c.pilotes[0].s < Z.a + 20) { expect(b.pas()).toBe(INDISPONIBLE); expect(b.ouvrir()).toBe(false); } }
    const b = new Banc([0.5]); b.c.pilotes[1].fini = 199; expect([...b.jusqua(Z.a)]).toEqual([INDISPONIBLE]);
  });
  it('pas de DRS au premier tour, ni une fois la course finie', () => {
    expect([...new Banc([0.5], 0).jusqua(Z.a)]).toEqual([INDISPONIBLE]);
    const b = new Banc([0.5]); b.jusqua(Z.de + 5); b.ouvrir(); expect(b.pas()).toBe(OUVERT); b.c.pilotes[0].fini = b.c.t; expect(b.pas()).toBe(INDISPONIBLE);
  });
  it('se referme au frein, au pied levé et au bout de la ligne droite ; se rouvre sur un nouvel ordre', () => {
    for (const [gaz, frein] of [[1, 0.5], [0, 0], [0.1, 0]]) {
      const b = new Banc([0.5]); b.jusqua(Z.de + 5); expect(b.ouvrir()).toBe(true); expect(b.pas()).toBe(OUVERT);
      b.gaz[0] = gaz; b.frein[0] = frein; expect(b.pas()).toBe(PRET); expect(b.ouvrir()).toBe(false);
      b.gaz[0] = 1; b.frein[0] = 0; expect(b.pas()).toBe(PRET); expect(b.ouvrir()).toBe(true);
      b.jusqua(Z.a - 2); expect(b.d.etat[0]).toBe(OUVERT); b.jusqua(Z.a + 1); expect(b.d.etat[0]).toBe(INDISPONIBLE); expect(b.ouvrir()).toBe(false);
    }
  });
  it('se referme quand l\'adversaire s\'échappe, avec une marge ; reste ouvert si on le double', () => {
    const b = new Banc([0.9]); b.jusqua(Z.de + 5); b.ouvrir(); b.v[1] = 75; let perdu = 0;
    while (!perdu && b.c.pilotes[0].s < Z.a) if (b.pas() === INDISPONIBLE) perdu = (b.c.pilotes[1].s - b.c.pilotes[0].s) / V;
    expect(perdu).toBeGreaterThan(ECART_PERDU); expect(b.c.pilotes[0].s).toBeLessThan(Z.a - 20);
    // un écart qui respire autour d'une seconde ne fait pas clignoter le volet
    const r = new Banc([0.98]); r.jusqua(Z.de + 5); r.ouvrir(); for (let i = 0; r.c.pilotes[0].s < Z.a - 3; i++) { r.v[1] = V + (i % 40 < 20 ? 8 : -8); expect(r.pas()).toBe(OUVERT); }
    const m = new Banc([0.2]); m.d.passe.fill(80); m.jusqua(Z.de + 5); m.ouvrir(); m.v[0] = 60; m.jusqua(Z.a - 3); expect(m.c.pilotes[0].s).toBeGreaterThan(m.c.pilotes[1].s); expect(m.d.etat[0]).toBe(OUVERT);
  });
  it('la même règle pour un concurrent, qui l\'ouvre de lui-même une fois par ligne droite', () => {
    const essai = (e: number) => { const b = new Banc([-e]); let ouvert = 0, avant = 0; for (let i = 0; i < 60 * 14; i++) { b.gaz[1] = i % 30 < 25 ? 1 : 0; b.pas(); if (b.d.etat[1] === OUVERT && avant !== OUVERT) ouvert++; avant = b.d.etat[1]; expect(b.d.etat[0]).toBe(INDISPONIBLE); } return ouvert; };
    expect(essai(0.6)).toBe(1); expect(essai(ECART_DRS + 0.1)).toBe(0);
  });
  it('plus de pointe, 10 % et pas plus, et une reprise plus franche à 45 m/s', () => {
    const lancee = (c: typeof F1_CAR, v: number, t: number) => { const s = makeCar(0, 0, Math.PI / 2); s.vy = v; for (let i = 0; i < t * 60; i++) { stepCar(s, { steer: 0, throttle: 1, brake: 0, handbrake: false }, c, DT); s.x = 0; s.y = 0; } return Math.hypot(s.vx, s.vy); };
    const gain = lancee(F1_DRS, V, 2.5) / lancee(F1_CAR, V, 2.5); expect(gain).toBeGreaterThan(1.06); expect(gain).toBeLessThan(1.12);
    expect(F1_DRS.maxSpeed / F1_CAR.maxSpeed).toBeCloseTo(1.1, 6); expect(F1_DRS.brake).toBe(F1_CAR.brake); expect(F1_DRS.steerMax).toBe(F1_CAR.steerMax);
  });
  it('déterministe, et rien n\'est créé pendant la course', () => {
    const suite = () => { const b = new Banc([0.7, 1.3, -0.5]); const o: number[] = [], d = b.d, etat = d.etat; while (b.c.pilotes[0].s < Z.a + 30) { b.pas(); b.ouvrir(); o.push(...d.etat); } expect(b.d.etat).toBe(etat); return o.join(''); };
    expect(suite()).toBe(suite());
  });
  it('le volet de la monoplace, et lui seul, est marqué à tous les niveaux de détail, et le shader de ses garnitures le couche', () => {
    const f = buildF1();
    for (const [nom, g] of Object.entries({ trim: f.trim, trimHD: f.trimHD, mid: f.mid, far: f.far })) {
      const m = g.getAttribute('aPiece'), p = g.getAttribute('position'); let n = 0;
      for (let i = 0; i < p.count; i++) if (m.getX(i) < 0.5 && m.getY(i) > 0.5) { n++; expect(Math.hypot(p.getX(i) - VOLET_AXE[0], p.getY(i) - VOLET_AXE[1]), nom).toBeLessThan(0.22); expect(p.getX(i)).toBeLessThan(-2.15); }
      expect(n, nom).toBeGreaterThan(7);
    }
    const scene = new THREE.Scene(), flotte = buildFleet(scene, [0, 2], [0xffffff, 0xffffff], 2, 2), cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900); cam.position.set(0, 1.6, 0); cam.lookAt(10, 0.8, 0); cam.updateMatrixWorld(true);
    const f1s = (scene.children as THREE.InstancedMesh[]).filter(o => ['f1-garnitures', 't47-garnitures'].includes((o.material as THREE.Material)?.name) && (o.geometry.index ?? o.geometry.attributes.position).count === f.trim.attributes.position.count);
    const lu = () => { flotte.set(0, 5, 0, 0, 0); flotte.set(1, 12, -3, 0, 0); scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never); const im = f1s.filter(o => o.count > 0); expect(im.length).toBe(1); return (im[0].userData.casse as THREE.InstancedInterleavedBuffer).array[6]; };
    expect(lu()).toBeCloseTo(0, 6); flotte.volet(1, 1); expect(lu()).toBe(-1); flotte.volet(1, 0.5); expect(lu()).toBe(-0.5); flotte.volet(1, 0); expect(lu()).toBeCloseTo(0, 6);
    const sh = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} }; (f1s[0].material as THREE.Material).onBeforeCompile(sh as never, null as never); expect(f1s.length).toBe(2); expect(sh.vertexShader).toContain('if ( aBosse2.z < 0.0 && abs( aPiece.x ) < 0.5 && aPiece.y > 0.5 )');
  });
});
