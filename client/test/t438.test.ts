// T438 : palais vus de près. Portes différentes d'une arcade à l'autre et identiques d'un niveau de détail à l'autre, porte ouverte en
// profondeur, vitres calculées sans lecture de texture de plus, frontons debout, pignon peint dans la bande libre de la texture de la ville.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ShaderLib } from 'three';
import { ARC, arcadesMur, arcX, LANTERNE, logX, PORTE } from '../src/facades';
import { ATLAS, EMBRASURE, PORTES, portesPres, soubassement, surAtlas } from '../src/decor/portes';
import { carreaux, MASQUE, MENUISERIE, VITRE_MONDE, vitrageShader } from '../src/decor/vitrages';
import { Decor } from '../src/decor/contexte';
import { materiauxPalais, palais } from '../src/decor/palais';
import { BLANC, bloc, lumiereCuite, Maille, SOL_UV, V_FEU, V_SOL_SEUIL } from '../src/lointain';
import { cuireHiver } from '../src/decor/hiver-loin';
import { V_PIGNON } from '../src/decor/pignon';
import { basculerRenvois, SH } from '../src/soleil';

(globalThis as { document?: unknown }).document ??= { createElement: () => {
  const cv: Record<string, unknown> = { width: 0, height: 0 }, image = (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() {} });
  const base: Record<string | symbol, unknown> = { canvas: cv, createLinearGradient: degrade, createRadialGradient: degrade, measureText: () => ({ width: 0 }), getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h), createImageData: image };
  const g = new Proxy(base, { get: (t, k) => (k in t ? t[k] : () => undefined), set: (t, k, v) => { t[k] = v; return true; } }); cv.getContext = () => g; return cv; } };

type P = { p: THREE.Vector3[]; n: THREE.Vector3; uv: [number, number][] };
const tris = (g: THREE.BufferGeometry): P[] => { const { position: p, normal: n, uv } = g.attributes, o: P[] = [];
  for (let k = 0; k < p.count; k += 3) o.push({ p: [0, 1, 2].map(q => new THREE.Vector3().fromBufferAttribute(p, k + q)), n: new THREE.Vector3().fromBufferAttribute(n, k), uv: [0, 1, 2].map(q => [uv.getX(k + q), uv.getY(k + q)]) }); return o; };
const milieu = (t: P) => t.p[0].clone().add(t.p[1]).add(t.p[2]).divideScalar(3);
const SOL_PORTES = 1 - ATLAS.travee[1] / ATLAS.h;
/** Cellules de porte lues dans une arcade, par les triangles dont les trois UV diffèrent (les couleurs unies sont ponctuelles). */
const portesLues = (g: THREE.BufferGeometry, i: number, zmin: number) => { const s = new Set<number>(); for (const t of tris(g)) { const m = milieu(t), us = t.uv.map(q => q[0]);
  if (Math.abs(m.x - arcX(i)) > PORTE.hw + 0.05 || t.n.z < 0.9 || m.z < zmin || t.uv.some(q => q[1] >= SOL_PORTES) || Math.max(...us) - Math.min(...us) < 1e-4) continue;
  s.add(Math.floor((us[0] + us[1] + us[2]) / 3 * ATLAS.n)); } return [...s]; };

describe('portes des palais (T438)', () => {
  for (const cote of ['ouest', 'est'] as const) {
    const S = PORTES[cote], pres = portesPres(S), loin = soubassement(S);
    it(`${cote} : dix-sept portes, au moins sept modèles, jamais deux pareilles côte à côte, une seule ouverte`, () => {
      expect(S.length).toBe(ARC.n); expect(new Set(S).size).toBeGreaterThanOrEqual(7); expect(S.filter(t => t === 6).length).toBe(1);
      for (let i = 1; i < ARC.n; i++) expect(S[i], `arcade ${i}`).not.toBe(S[i - 1]);
    });
    it(`${cote} : chaque arcade montre la même porte de près et de loin (rien ne change au passage de 45 m)`, () => {
      for (let i = 0; i < ARC.n; i++) { expect(portesLues(pres, i, -9), `près ${i}`).toEqual([S[i]]); expect(portesLues(loin, i, -9), `loin ${i}`).toEqual([S[i]]); }
    });
    it(`${cote} : faces tournées vers leur normale (aucune invisible)`, () => {
      for (const g of [pres, loin, soubassement(S, false)]) for (const t of tris(g)) { const c = t.p[1].clone().sub(t.p[0]).cross(t.p[2].clone().sub(t.p[0])); expect(c.dot(t.n), milieu(t).toArray().join()).toBeGreaterThan(0); }
    });
    it(`${cote} : porte ouverte sur un vestibule, les autres en retrait de leur embrasure`, () => {
      for (let i = 0; i < ARC.n; i++) { const fond = Math.min(...tris(pres).filter(t => Math.abs(milieu(t).x - arcX(i)) < 1).map(t => milieu(t).z)); expect(fond).toBeCloseTo(-ARC.prof - (S[i] === 6 ? EMBRASURE.vestibule : EMBRASURE.porte), 5); }
    });
    it(`${cote} : le mur percé lit la travée de son arcade, sans déborder sur la voisine`, () => {
      for (const t of tris(surAtlas(arcadesMur(), S))) { const i = Math.floor((milieu(t).x / ARC.w + 0.5) * ARC.n), v = S[i] >> 1; for (const [u, h] of t.uv) { expect(u).toBeGreaterThanOrEqual(v / 4 - 1e-6); expect(u).toBeLessThanOrEqual((v + 1) / 4 + 1e-6); expect(h).toBeGreaterThan(SOL_PORTES); } }
    });
  }
  it('la lanterne lointaine est à la cote de la lanterne en relief', () => {
    const l = tris(soubassement(PORTES.est)).filter(t => t.p.every(q => Math.abs(q.y - LANTERNE.bas) < 1e-4 || Math.abs(q.y - LANTERNE.haut) < 1e-4)); expect(l.length).toBe(2 * ARC.n);
  });
});

describe('vitres et relief des palais (T438)', () => {
  const d = new Decor(new THREE.Scene(), null as never); materiauxPalais(d); palais(d);
  const M = d.scene.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[], nom = (n: string) => M.find(m => m.name === n)!;
  const neuf = () => ({ uniforms: {} as Record<string, { value: number[] }>, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader });
  const compiler = (m: THREE.Material) => { const s = neuf(); m.onBeforeCompile(s as never, null as never); return s; };
  it('un seul programme ; réglages par matière ; la rue Royale garde l\'ancien calcul ; aucune lecture de texture ajoutée', () => {
    const lo = compiler(nom('t48-loggia').material), pav = compiler(nom('royale-flanc-haut').material), rue = compiler(nom('royale-murs').material);
    // même clé de programme : même nuanceur au caractère près (sinon la première matière compilée l'emporterait)
    const cles = new Map<string, string>(); let memes = 0; for (const m of M) if (m.geometry?.attributes?.aFen) { const c = m.material.customProgramCacheKey(), f = compiler(m.material).fragmentShader; if (cles.has(c)) memes++; expect(cles.get(c) ?? f, m.name).toBe(f); cles.set(c, f); }
    expect(memes).toBeGreaterThanOrEqual(5);
    expect(lo.uniforms.uVi.value[0]).toBe(5.5); expect(pav.uniforms.uVi.value[0]).toBe(3.6); expect(rue.uniforms.uVi.value).toEqual([0, 0, 0, 0]);
    const s = neuf(), lectures = (t: string) => t.match(/texture\w*\(/g)?.length ?? 0, avant = lectures(s.fragmentShader); vitrageShader(s, null, [0.22, 1.9]); expect(lectures(s.fragmentShader)).toBe(avant); expect(s.fragmentShader).toContain('uVj');
  });
  it('vitres éteintes : réglage par monde, le même objet pour toutes les matières (la nuit, la pièce ne rougeoie pas)', () => {
    const a = compiler(nom('t48-loggia').material).uniforms.uVk, b = compiler(nom('royale-flanc-haut').material).uniforms.uVk; expect(a).toBe(b); expect(a.value).toEqual(VITRE_MONDE.jour);
    basculerRenvois('nuit'); expect(a.value).toEqual(VITRE_MONDE.nuit); expect(a.value[1]).toBeLessThan(0.2); basculerRenvois('jour'); expect(a.value).toEqual(VITRE_MONDE.jour);
  });
  it('masque : huit carreaux par fenêtre, séparés par le bois ; la pente tient dans le vert, le bois n\'en a pas', () => {
    const f: [number, number, number, number] = [84, 250, 88, 210], c = carreaux(f); expect(c.length).toBe(8);
    for (const [x, y, w, h] of c) { expect(x).toBeGreaterThanOrEqual(f[0] + MENUISERIE.dormant); expect(x + w).toBeLessThanOrEqual(f[0] + f[2] - MENUISERIE.dormant); expect(y).toBeGreaterThanOrEqual(f[1] + MENUISERIE.dormant); expect(y + h).toBeLessThanOrEqual(f[1] + f[3] - MENUISERIE.dormant); }
    expect(c[1][0] - c[0][0] - c[0][2]).toBeCloseTo(MENUISERIE.battement, 6); expect(MASQUE.b / 255).toBeGreaterThan(0.75); expect(MASQUE.g - MASQUE.dg).toBeGreaterThanOrEqual(0);
  });
  it('fronton des grandes baies : pointe en haut, au milieu de la fenêtre', () => {
    const g = nom('t48-relief').geometry, p = g.attributes.position, loin = nom('t48-arcades').geometry; loin.computeBoundingBox(); const axe = (loin.boundingBox!.max.x + loin.boundingBox!.min.x) / 2 + 58.7;
    let vus = 0; for (let i = 0; i < 13; i++) { let y = 0, x = 0; for (let k = 0; k < p.count; k++) { const h = p.getY(k), dx = p.getX(k) - axe - logX(i); if (h > 13.8 && h < 14.6 && Math.abs(dx) < 1.4 && h > y + 1e-4) { y = h; x = dx; } } if (y > 14.2) vus++; expect(Math.abs(x), `baie ${i}`).toBeLessThan(0.2); }
    expect(vus).toBe(13);
  });
});

describe('pignon aveugle (T438)', () => {
  const m = new Maille(lumiereCuite(SH as never)); bloc(m, () => 0.4, 150, 180, 20, 13, 0, 22, { croupe: false, souches: 1, bout: -1 });
  const dedans = (v: number) => v >= V_PIGNON[0] - 1e-6 && v <= V_PIGNON[1] + 1e-6, n = m.p.length / 3, ks = Array.from({ length: n }, (_, k) => k).filter(k => dedans(m.u[2 * k + 1]));
  it('sa bande évite le feuillage, le texel blanc et celui des sols', () => {
    expect(V_PIGNON[0]).toBeGreaterThan(V_FEU[1] + 0.005); expect(V_PIGNON[1]).toBeLessThan(BLANC[1] - 0.008); expect(BLANC[1]).toBeLessThan(V_SOL_SEUIL); expect(SOL_UV[1]).toBeGreaterThan(V_SOL_SEUIL);
  });
  it('les deux pignons y sont, la hauteur suit u sur toute leur largeur', () => {
    expect(ks.length).toBe(16);
    // T1022 (B802) : l'un des deux est à l'envers et ne montre que les 82 % du bas de la peinture, l'autre est entier et à l'endroit
    const cotes = [ks.slice(0, 8), ks.slice(8)].map(l => { const e = [1, 0.82].find(f => l.every(k => Math.abs(m.u[2 * k] - 0.004 - 0.992 * f * m.p[3 * k + 1] / 26.5) < 1e-5));
      return { e, premier: m.u[2 * l[0] + 1] }; });
    expect(cotes.map(c => c.e).sort()).toEqual([0.82, 1]); expect(Math.abs(cotes[0].premier - cotes[1].premier)).toBeCloseTo(V_PIGNON[1] - V_PIGNON[0], 6);
   
    const larg = ks.map(k => m.u[2 * k + 1]); expect(Math.max(...larg) - Math.min(...larg)).toBeCloseTo(V_PIGNON[1] - V_PIGNON[0], 6);
  });
  it('à Noël, il prend la lumière de la lune comme les façades', () => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(m.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(m.c, 3)); g.setIndex(m.i);
    const h = cuireHiver(g, new Float32Array(m.m)); for (const k of ks) expect(Math.abs(h.getZ(k) - m.c[3 * k + 2]), `sommet ${k}`).toBeGreaterThan(0.02);
  });
});
