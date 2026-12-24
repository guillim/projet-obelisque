// T200, seconde partie — B172 (voitures dans une ombre cuite du sol) et B297 (personnes dans l'ombre du plateau du concert).
// Les lignes des nuanceurs sont exécutées, pas lues : on les sort du nuanceur que les crochets des vrais matériaux composent.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';

const ctx2d = () => new Proxy({}, { get: (_, k) => k === 'createImageData' || k === 'getImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

import { buildFleet, buildModel, GAREE_BOITE, GAREE_ECH, GAREE_MARGE, OMBRE_AIR, OMBRE_BORD } from '../src/cars';
import { buildF1 } from '../src/cars-f1';
import { buildMoto, buildPilote } from '../src/cars-moto';
import { GAREE_OMBRE, OMBRE_U, ombresGarees } from '../src/decor/sol-texture';
import { ombrePlateau, PLATEAU_BORD, SH } from '../src/soleil';
import { ombreRecue } from '../src/personnages/materiaux';
import { SINGER, STAGE } from '@shared/concert';
import silhouettes from '../src/personnages/silhouettes.ts?raw';
import accessoires from '../src/personnages/accessoires.ts?raw';
import materiaux from '../src/personnages/materiaux.ts?raw';
import { PARKED, WORLD } from '@shared/world';

type Nuanceur = { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string };
const compose = (m: THREE.Material): Nuanceur => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh as never, null as never); return sh; };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
type Couche = (x: number, y: number) => number;
type Garee = { x: number; y: number; h: number };
/** Les lignes scalaires de la lecture, sorties du nuanceur de sommets composé, face à une couche d'ombre (x, y du jeu → 0 à 1).
 *  `sol` : un sommet d'une voiture qui roule, à (x, y) et à la hauteur h. `garee` : le sommet local (lx, ly, lz) d'une voiture
 *  garée en (x, y, cap h), dont la matrice d'instance porte l'étirement `ech` en hauteur. */
function lecture(vs: string) {
  const lignes = /float hs = [\s\S]+?float sol = [^;]+;/.exec(vs)![0];
  const js = lignes.split('\n').filter(l => !l.startsWith('#')).join('\n').replace(/float /g, 'let ').replace('texture2D( uOmbre, vec2( ou, ov ) ).r', 'tex( ou, ov )')
    .replace('dot( instanceMatrix[ 1 ].xyz, instanceMatrix[ 1 ].xyz )', 'ech2').replace(/instanceMatrix\[ (\d) \]/g, 'im[$1]');
  if (/instanceMatrix|texture2D|vec[234]|dot\(/.test(js)) throw new Error('lecture : ligne non scalaire\n' + js);
  const f = new Function('P', 'pO', 'im', 'ech2', 'uOmbreK', 'tex', 'max', 'min', 'abs', 'sign', 'clamp', js + ' return sol;') as (...a: unknown[]) => number;
  // hors de [0, 1] la texture rend son texel de bord (ClampToEdge)
  const tex = (couche: Couche) => (u: number, v: number) => couche((clamp(u, 0, 1) - 0.5) * 2 * WORLD.halfW, (0.5 - clamp(v, 0, 1)) * 2 * WORLD.halfH);
  const V = (x: number, y: number, z: number) => ({ x, y, z });
  return { lignes,
    sol: (k: unknown, couche: Couche, x: number, y: number, h: number) => f(V(x, h, -y), V(x, h, -y), [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1), V(0, 0, 0)], 1, k, tex(couche), Math.max, Math.min, Math.abs, Math.sign, clamp),
    garee: (k: unknown, couche: Couche, v: Garee, lx: number, ly: number, lz: number, ech = GAREE_ECH) => { const c = Math.cos(v.h), s = Math.sin(v.h), P = V(v.x + lx * c + lz * s, ly * ech, -v.y - lx * s + lz * c);
      return f(P, P, [V(c, 0, -s), V(0, ech, 0), V(s, 0, c), V(v.x, 0, -v.y)], ech * ech, k, tex(couche), Math.max, Math.min, Math.abs, Math.sign, clamp); } };
}
/** La couche telle que le processeur graphique la lit : texels de la taille de la vraie (768 de long), filtrage bilinéaire. */
function bilineaire(couche: Couche): Couche {
  const th = 768, tw = Math.round(th * WORLD.halfW / WORLD.halfH), px = 2 * WORLD.halfW / tw, py = 2 * WORLD.halfH / th;
  const t = (i: number, j: number) => couche((clamp(i, 0, tw - 1) + 0.5) * px - WORLD.halfW, (clamp(j, 0, th - 1) + 0.5) * py - WORLD.halfH);
  return (x, y) => { const fx = (x + WORLD.halfW) / px - 0.5, fy = (y + WORLD.halfH) / py - 0.5, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
    return (t(i, j) * (1 - a) + t(i + 1, j) * a) * (1 - b) + (t(i, j + 1) * (1 - a) + t(i + 1, j + 1) * a) * b; };
}

describe('T200 (B172) : une voiture dans une ombre cuite du sol', () => {
  const scene = new THREE.Scene(); buildFleet(scene, [0, 1, 2, 3, 0], [0xffffff, 0xffffff, 0xffffff, 0xffffff, 0xffffff], 4);
  const mats = new Map<THREE.Material, string[]>();
  scene.traverse(o => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && (o as THREE.InstancedMesh).isInstancedMesh) mats.set(m, [...(mats.get(m) ?? []), o.name || m.name]); });
  const eclaires = [...mats.keys()].filter(m => (m as THREE.MeshStandardMaterial).isMeshStandardMaterial), nus = [...mats.keys()].filter(m => !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial);
  const sh = eclaires.map(compose), L = lecture(sh[0].vertexShader), K = sh[0].uniforms.uOmbreK.value;

  it('tous les matériaux éclairés de la flotte lisent la couche des personnes, une fois par sommet, et rien par pixel', () => {
    // peinture, vitres, trois garnitures, deux roues, niveaux d'une pièce (moyen, lointain, coque), laque, garnitures et lointain de course
    expect(eclaires.length).toBe(11); expect(nus.length).toBeGreaterThan(0);
    const noms = eclaires.map(m => m.name);
    for (const n of ['t38-peinture', 't38-vitres-voiture', 'garnitures-simples', 'voiture-roues', 't47-garnitures', 'voiture-garnitures', 't47-roues', 'f1-laque', 'f1-garnitures', 'f1-loin']) expect(noms, n).toContain(n);
    eclaires.forEach((m, i) => { const s = sh[i];
      expect(s.uniforms.uOmbre, m.name).toBe(OMBRE_U);
      expect(s.vertexShader.split('texture2D( uOmbre').length - 1, m.name).toBe(1);
      expect(s.fragmentShader, m.name).not.toMatch(/uOmbre|texture2D\( *uOmbre/);
      // la même lecture à tous les niveaux : la valeur ne dépend que du point du monde, rien ne change à une bascule
      expect(lecture(s.vertexShader).lignes, m.name).toBe(L.lignes);
      // la lumière directe de Three.js passe par la fonction qui la coupe, déclarée après celle qu'elle appelle
      const f = s.fragmentShader, iPars = f.indexOf('#include <lights_physical_pars_fragment>'), iFn = f.indexOf('void RE_Direct_Ombre'), iDef = f.indexOf('#define RE_Direct RE_Direct_Ombre'), iLum = f.indexOf('#include <lights_fragment_begin>');
      expect(iPars, m.name).toBeGreaterThan(0); expect(iFn, m.name).toBeGreaterThan(iPars); expect(iDef, m.name).toBeGreaterThan(iFn); expect(iLum, m.name).toBeGreaterThan(iDef);
      expect(/lumiere\.color \*= vSoleil; RE_Direct_Physical\( lumiere,/.test(f), m.name).toBe(true);
      expect(m.customProgramCacheKey().startsWith('ombre|'), m.name).toBe(true);
      // l'éclat net du vernis : coupé par sommet là où ses gains sont par sommet, par pixel sinon ; jamais oublié, jamais deux fois
      const verni = f.includes('directionalLights[ 0 ].color * ('), parSommet = s.vertexShader.includes('vVernis.y *= sol;'), parPixel = f.includes('directionalLights[ 0 ].color * ( vSoleil * vs * ');
      if (verni) expect(parSommet !== parPixel, m.name).toBe(true); else expect(parSommet || parPixel, m.name).toBe(false);
      if (parSommet) expect(s.vertexShader.indexOf('vVernis.y *= sol;'), m.name).toBeGreaterThan(s.vertexShader.indexOf('vVernis = vec2('));
    });
    // les feux éclairent d'eux-mêmes : rien n'y est lu
    for (const m of nus) { const s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader }; m.onBeforeCompile(s as never, null as never); expect(s.uniforms.uOmbre).toBeUndefined(); }
  });

  it('à l\'ombre sous le point du sol que le rayon de soleil atteint, au soleil ailleurs', () => {
    const est: Couche = x => x > 10 ? 1 : 0, nord: Couche = (_x, y) => y > 20 ? 1 : 0;
    expect(L.sol(K, est, 9.9, 0, 0)).toBe(1); expect(L.sol(K, est, 10.1, 0, 0)).toBe(0);
    // un sommet à 1 m de haut lit SH.dx × SH.k plus loin du soleil : le toit entre dans l'ombre avant les roues
    const dx = SH.dx * SH.k, dy = SH.dy * SH.k;
    expect(L.sol(K, est, 10.1 - dx, 0, 1)).toBe(0); expect(L.sol(K, est, 9.9 - dx, 0, 1)).toBe(1); expect(L.sol(K, est, 9.9, 0, 1)).toBe(0);
    expect(L.sol(K, nord, 0, 20.1, 0)).toBe(0); expect(L.sol(K, nord, 0, 19.9, 0)).toBe(1); expect(L.sol(K, nord, 0, 20.1 - 1.5 * dy, 1.5)).toBe(0); expect(L.sol(K, nord, 0, 19.9 - 1.5 * dy, 1.5)).toBe(1);
    // une ombre à 89 % (arbres) laisse 11 % du soleil
    expect(L.sol(K, () => 0.89, 0, 0, 0.5)).toBeCloseTo(0.11, 6);
  });

  it('hors de la place : plein soleil, joint en rampe sur OMBRE_BORD mètres, sans marche', () => {
    const tout: Couche = () => 1;
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const bord = ax ? WORLD.halfW : WORLD.halfH, en = (d: number) => L.sol(K, tout, ax * (bord + d), ay * (bord + d), 0);
      expect(en(1)).toBe(1); expect(en(40)).toBe(1); expect(en(0)).toBeCloseTo(1, 6); expect(en(-OMBRE_BORD - 0.01)).toBe(0); expect(en(-OMBRE_BORD / 2)).toBeCloseTo(0.5, 3);
      let saut = 0; for (let d = -4; d < 3; d += 0.05) saut = Math.max(saut, Math.abs(en(d + 0.05) - en(d)));
      expect(saut).toBeLessThan(0.05 / OMBRE_BORD + 1e-6); }
    // le point lu compte, pas le sommet : un toit dont le rayon sort de la place est au soleil
    expect(L.sol(K, tout, WORLD.halfW - 0.5, 0, 1.6)).toBe(1);
  });

  it('en l\'air (looping, chute) l\'ombre du sol ne s\'applique plus ; au sol tout le véhicule la reçoit', () => {
    const tout: Couche = () => 1;
    expect(L.sol(K, tout, 0, 0, OMBRE_AIR[0])).toBe(0); expect(L.sol(K, tout, 0, 0, OMBRE_AIR[1])).toBe(1); expect(L.sol(K, tout, 0, 0, 12)).toBe(1);
    let saut = 0; for (let h = 0; h < 8; h += 0.05) saut = Math.max(saut, Math.abs(L.sol(K, tout, 0, 0, h + 0.05) - L.sol(K, tout, 0, 0, h)));
    expect(saut).toBeLessThan(0.05 / (OMBRE_AIR[1] - OMBRE_AIR[0]) + 1e-6);
    // plus haut sommet de chaque véhicule posé au sol, à tous ses niveaux, pilote compris : sous le début de la rampe
    const haut = (g: THREE.BufferGeometry | null | undefined) => { if (!g) return 0; const p = g.attributes.position; let m = 0; for (let i = 0; i < p.count; i++) m = Math.max(m, p.getY(i)); return m; };
    const G = [buildModel(0), buildModel(1), buildF1(), buildMoto()], hauts = G.map(g => Math.max(haut(g.paint), haut(g.glass), haut(g.trim), haut(g.trimHD), haut(g.mid), haut(g.far), haut(g.coque)));
    hauts.push(haut(buildPilote().geo));
    for (const h of hauts) { expect(h).toBeGreaterThan(0.8); expect(h).toBeLessThan(OMBRE_AIR[0] - 0.5); }
  });

  it('le bord d\'une ombre traverse la caisse en dégradé : aucun sommet ne saute quand la voiture avance, aux trois niveaux', () => {
    // bord d'ombre de biais, couche aux texels de la vraie ; la voiture avance de 5 cm par pas (3 m/s à 60 images par seconde)
    const couche = bilineaire((x, y) => x * 0.8 + y * 0.6 > 30 ? 1 : 0), cap = 0.6, c = Math.cos(cap), s = Math.sin(cap), PAS = 0.05, texel = 2 * WORLD.halfH / 768;
    const g = buildModel(0);
    for (const geo of [g.paint, g.mid, g.far, g.coque!]) { const p = geo.attributes.position; let saut = 0, ombre = 0, soleil = 0, mi = 0;
      for (let i = 0; i < p.count; i += 3) { let avant = -1;
        for (let d = 22; d < 40; d += PAS) { const lx = p.getX(i), lz = p.getZ(i), x = d * 0.8 + lx * c + lz * s, y = d * 0.6 + lx * s - lz * c, v = L.sol(K, couche, x, y, p.getY(i));
          if (avant >= 0) saut = Math.max(saut, Math.abs(v - avant)); avant = v;
          if (Math.abs(d - 30) < PAS / 2) { if (v < 0.02) ombre++; else if (v > 0.98) soleil++; else mi++; } } }
      // à cheval sur le bord : des sommets à l'ombre, d'autres au soleil, et des valeurs intermédiaires entre les deux
      expect(ombre).toBeGreaterThan(0); expect(soleil).toBeGreaterThan(0); expect(mi).toBeGreaterThan(0);
      // un filtrage bilinéaire ne change pas plus vite que le pas (0,8 en x plus 0,6 en y) rapporté au texel
      expect(saut).toBeLessThan(PAS * 1.4 / texel * 1.02); expect(saut).toBeGreaterThan(0.02); }
  });
  // --- voitures garées : leur propre ombre cuite est dans la couche (T172)
  const dans = (pts: [number, number][], x: number, y: number) => { let d = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) d = !d; } return d; };
  const sommets = function* (modele: number): Generator<[number, number, number]> { const g = buildModel(modele); for (const geo of [g.paint, g.glass, g.trim, g.mid, g.far, g.coque!]) { const p = geo.attributes.position; for (let i = 0; i < p.count; i += 2) yield [p.getX(i), p.getY(i), p.getZ(i)]; } };

  it('une voiture garée ne tombe pas dans sa propre ombre cuite ; sans sa marque, presque toute sa caisse y tomberait', () => {
    // chaque voiture devant sa propre ombre (deux volumes) : celle d'une voisine garée 6 m plus près du soleil l'atteint pour de bon
    const O = ombresGarees(), propre = PARKED.map((_, k) => bilineaire((x, y) => dans(O[2 * k], x, y) || dans(O[2 * k + 1], x, y) ? 1 : 0)); expect(O.length).toBe(2 * PARKED.length);
    // la boîte de recul couvre les emprises des deux modèles
    for (const m of GAREE_OMBRE) for (const [x0, x1, hw] of m) { expect(Math.max(-x0, x1)).toBeLessThan(GAREE_BOITE[0]); expect(hw).toBeLessThan(GAREE_BOITE[1]); }
    let pire = 1, total = 0, ombreSans = 0;
    PARKED.forEach((v, k) => { for (const [lx, ly, lz] of sommets(v.model)) { pire = Math.min(pire, L.garee(K, propre[k], v, lx, ly, lz)); total++; if (L.garee(K, propre[k], v, lx, ly, lz, 1) < 0.5) ombreSans++; } });
    expect(total).toBeGreaterThan(20000); expect(pire).toBeGreaterThan(0.98);
    // témoin : la même voiture sans l'étirement (lue comme une voiture qui roule) est à l'ombre de sa propre emprise
    expect(ombreSans / total).toBeGreaterThan(0.6);
  });

  it('une voiture garée reçoit l\'ombre des arbres et des immeubles : en entier, ou en dégradé le long de leur bord', () => {
    const v = PARKED[0];
    for (const [lx, ly, lz] of sommets(v.model)) expect(L.garee(K, () => 0.89, v, lx, ly, lz)).toBeCloseTo(0.11, 6);
    // bord d'ombre qui longe le soleil au travers de la voiture : le recul suit le soleil, le bord reste où il est au sol
    const n = Math.hypot(SH.dx, SH.dy), tx = -SH.dy / n, ty = SH.dx / n, bord = bilineaire((x, y) => (x - v.x) * tx + (y - v.y) * ty > 0 ? 1 : 0); let ombre = 0, soleil = 0, faux = 0;
    for (const [lx, ly, lz] of sommets(v.model)) { const c = Math.cos(v.h), s = Math.sin(v.h), d = (lx * c + lz * s) * tx + (lx * s - lz * c) * ty, r = L.garee(K, bord, v, lx, ly, lz);
      if (r < 0.02) ombre++; else if (r > 0.98) soleil++; if (Math.abs(d) > 0.7 && (r > 0.5) !== (d < 0)) faux++; }
    expect(ombre).toBeGreaterThan(100); expect(soleil).toBeGreaterThan(100); expect(faux).toBe(0);
    // le recul est borné : jamais plus loin que la traversée de la boîte plus la marge
    expect(GAREE_MARGE).toBeGreaterThan(2 * WORLD.halfH / 768); expect(GAREE_MARGE).toBeLessThan(1);
  });

  it('la vraie flotte : la matrice d\'une voiture garée et de ses roues porte la marque, à chaque niveau, jamais celle d\'une voiture qui roule', () => {
    const sc = new THREE.Scene(), f = buildFleet(sc, [0, 1, 0, 1], [0xffffff, 0xffffff, 0xffffff, 0xffffff], 2), cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900), m = new THREE.Matrix4();
    f.set(0, 0, 0, 0.3); f.set(1, 6, 0, 0.3); f.set(2, 0, 30, 1.1); f.set(3, 6, 30, 1.1);
    const seuil = (1 + GAREE_ECH * GAREE_ECH) / 2, vus = new Set<string>();
    expect(new RegExp('> ' + seuil.toFixed(5).replace('.', '\\.') + ' \\)').test(L.lignes)).toBe(true);
    for (const d of [4, 7, 15, 30, 50, 70, 90, 120]) { cam.position.set(3, 3, -30 + d); cam.lookAt(3, 0.8, -30); cam.updateMatrixWorld(true);
      sc.onBeforeRender(null as never, sc, cam, null as never, null as never, null as never);
      sc.traverse(o => { const im = o as THREE.InstancedMesh; if (!im.isInstancedMesh || !(im.material as THREE.MeshStandardMaterial).isMeshStandardMaterial) return;
        for (let k = 0; k < im.count; k++) { im.getMatrixAt(k, m); const e = m.elements, n2 = e[4] * e[4] + e[5] * e[5] + e[6] * e[6], garee = -e[14] > 15;
          if (Math.hypot(e[12] - 3, 0) > 8) continue;
          if (garee) { expect(n2, (im.material as THREE.Material).name).toBeGreaterThan(seuil + 0.001); vus.add((im.material as THREE.Material).name + (im.geometry.attributes.aTour ? '' : '|' + (im.geometry.index ? im.geometry.index.count : im.geometry.attributes.position.count))); }
          else expect(n2, (im.material as THREE.Material).name).toBeLessThan(seuil - 0.001); } }); }
    // vues garées : peinture, vitres, garnitures, roues du niveau proche, et les maillages d'une pièce (moyen, lointain, coque : au moins trois tailles)
    const noms = [...vus].map(n => n.split('|')[0]);
    for (const n of ['t38-peinture', 't38-vitres-voiture']) expect(noms, n).toContain(n);
    expect(noms.some(n => n.endsWith('-roues'))).toBe(true);
    expect(noms.some(n => n.includes('garnitures'))).toBe(true);
    expect([...vus].filter(n => !['t38-peinture', 't38-vitres-voiture', 'voiture-roues', 't47-roues'].includes(n.split('|')[0]) && !n.includes('garnitures')).length).toBeGreaterThanOrEqual(3);
  });
});

describe('T200 (B297) : les personnes dans l\'ombre du plateau du concert', () => {
  // le vrai crochet des corps proches (profils et paquet) : ses lignes du plateau, sorties du nuanceur composé et exécutées
  const sh = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; ombreRecue(sh);
  const lignes = /float pdz = [\s\S]+?vSoleil \*= 1\.0 - plateau;/.exec(sh.vertexShader)![0];
  const f = new Function('transformed', 'vSoleil', 'max', 'min', 'clamp', lignes.replace(/float /g, 'let ') + ' return vSoleil;') as (...a: unknown[]) => number;
  /** Part de soleil laissée par le plateau à un point (x, y du jeu, hauteur h). */
  const soleil = (x: number, y: number, h: number) => f({ x, y: h, z: -y }, 1, Math.max, Math.min, clamp);
  const S = STAGE, ox = SH.dx * SH.k, oy = SH.dy * SH.k, dans = (x: number, y: number, m = 0) => Math.abs(x - S.x) <= S.hw + m && Math.abs(y - S.y) <= S.hh + m;
  /** Longueur (m, au sol) que le rayon monté du point vers le soleil parcourt dans l'emprise avant la hauteur du plateau. */
  const traverse = (x: number, y: number, h: number) => { let n = 0; const N = 400, dz = S.z - h; if (dz <= 0) return 0; for (let i = 0; i < N; i++) { const t = (i + 0.5) / N * dz; if (dans(x - ox * t, y - oy * t)) n++; } return n / N * dz * Math.hypot(ox, oy); };

  it('les quatre lectures des personnes portent les mêmes lignes : corps proches, foule, silhouettes, objets portés', () => {
    expect(sh.vertexShader.split('float plateau =').length - 1).toBe(1);
    expect(lignes).toBe(ombrePlateau('transformed', 'vSoleil').trim());
    expect(materiaux.split('ombrePlateau(').length - 1).toBe(2); expect(materiaux).toContain("ombrePlateau('wp', 'soleil')");
    expect(silhouettes).toContain("ombrePlateau('wp', 'soleil')"); expect(accessoires).toContain("ombrePlateau('wpA', 'vSoleil')");
    // aucune texture, aucun uniforme : des constantes tirées du plateau et du soleil
    expect(lignes).not.toMatch(/texture|uniform|u[A-Z]/);
  });

  it('au sol dans les 2 m d\'ombre du plateau : à l\'ombre, jusqu\'à la hauteur que le plateau cache ; au-delà et côté soleil : au soleil', () => {
    const y = S.y, est = S.x + S.hw;
    expect(soleil(est + 0.5, y, 0)).toBe(0); expect(soleil(est + 0.5, y, 0.5)).toBe(0); expect(soleil(est + 1.0, y, 0.1)).toBe(0);
    // à 0,5 m du bord, le plateau cache jusqu'à 1,2 − 0,5 / (dx k) : la tête et les épaules sont au soleil
    const haut = S.z - 0.5 / ox; expect(haut).toBeGreaterThan(0.8); expect(soleil(est + 0.5, y, haut + 0.02)).toBe(1); expect(soleil(est + 0.5, y, 1.6)).toBe(1);
    expect(soleil(est + S.z * ox + 0.05, y, 0)).toBe(1);
    // devant la scène (nord) : 0,8 m d'ombre
    expect(soleil(S.x, S.y + S.hh + 0.3, 0)).toBe(0); expect(soleil(S.x, S.y + S.hh + S.z * oy + 0.05, 0)).toBe(1);
    // côté soleil (ouest, sud) : jamais, à aucune hauteur
    for (let h = 0; h <= 1.8; h += 0.1) { expect(soleil(S.x - S.hw - 0.5, y, h)).toBe(1); expect(soleil(S.x, S.y - S.hh - 0.5, h)).toBe(1); }
  });

  it('partout autour : la pleine ombre où le rayon traverse le plateau, le plein soleil où il ne le touche pas, sans marche', () => {
    let ombre = 0, clair = 0;
    for (let x = S.x - S.hw - 4; x <= S.x + S.hw + 4; x += 0.23) for (let y = S.y - S.hh - 4; y <= S.y + S.hh + 4; y += 0.23) for (const h of [0, 0.3, 0.6, 0.9, 1.05]) { if (dans(x, y, 0.02)) continue;
      const l = traverse(x, y, h), r = soleil(x, y, h);
      if (l > PLATEAU_BORD + 0.03) { expect(r, `${x} ${y} ${h}`).toBeLessThan(0.02 + (h > S.z - 0.13 ? 1 : 0)); if (h < 1) ombre++; } else if (l < 0.005) { expect(r, `${x} ${y} ${h}`).toBeGreaterThan(0.98); clair++; } else expect(r).toBeGreaterThanOrEqual(0); }
    expect(ombre).toBeGreaterThan(300); expect(clair).toBeGreaterThan(3000);
    // en traversant le bord de l'ombre et en montant : jamais plus de 12 % par 2 cm
    let saut = 0; for (let d = 0; d < 3; d += 0.02) saut = Math.max(saut, Math.abs(soleil(S.x + S.hw + d + 0.02, S.y, 0.2) - soleil(S.x + S.hw + d, S.y, 0.2)));
    for (let h = 0; h < 1.5; h += 0.02) saut = Math.max(saut, Math.abs(soleil(S.x + S.hw + 0.6, S.y, h + 0.02) - soleil(S.x + S.hw + 0.6, S.y, h)));
    expect(saut).toBeLessThan(0.12); expect(saut).toBeGreaterThan(0.02);
  });

  it('sur le plateau, la chanteuse et un joueur restent au soleil des pieds à la tête, où qu\'ils se tiennent', () => {
    for (let h = S.z; h <= S.z + 1.9; h += 0.05) expect(soleil(SINGER.x, SINGER.y, h)).toBe(1);
    for (let x = S.x - S.hw; x <= S.x + S.hw; x += 0.25) for (let y = S.y - S.hh; y <= S.y + S.hh; y += 0.25) for (const h of [S.z - 0.015, S.z, S.z + 0.4, S.z + 1.0, S.z + 1.8]) expect(soleil(x, y, h), `${x} ${y} ${h}`).toBe(1);
    // témoin : la couche d'ombre du sol, lue comme les personnes la lisent, mettrait sa tête à l'ombre du plateau (T118)
    const tete = S.z + 1.7, gx = SINGER.x + ox * tete, gy = SINGER.y + oy * tete; expect(traverse(gx, gy, 0)).toBeGreaterThan(0);
  });
});
