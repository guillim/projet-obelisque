// T185 — voitures, lot 2 du carnet (B412 : bascule de 32 à 37 m), sans navigateur : géométrie des niveaux d'un seul tenant, règle de l'ombre.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';

// `buildFleet` dessine deux petites textures sur un canevas (halos des feux, taches d'ombre) : canevas factice, rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

import { buildFleet, buildModel, GLASS_FAR, JANTE_CUITE, JANTE_LOIN, OMBRE_H, PIECE_ROUE, TEINTE_NUIT, VERNIS_VITRE, VITRE_CUITE, vitreCuite, type Vitre } from '../src/cars';
import { CAISSE_MARGE, TACHE, VOITURE_MARGE } from '../src/contact';
import { WORLD } from '@shared/world';
import { BARRE_LOIN } from '../src/cars-hd';
import { OMBRE_CENTRE, OMBRE_DEMI, SH } from '../src/soleil';
import ciel from '../src/decor/ciel.ts?raw';

const G = [0, 1].map(buildModel);
// le tampon des voitures convertit ses teintes sRGB par une puissance 2,2 (`Buf.v`)
const lin = (hex: number) => [16, 8, 0].map(d => Math.pow(((hex >> d) & 255) / 255, 2.2));
const tri = (g: THREE.BufferGeometry) => g.attributes.position.count / 3;
const proche = (c: number[], hex: number, tol = 1) => [16, 8, 0].every((d, k) => Math.abs(Math.round(255 * Math.pow(c[k], 1 / 2.2)) - ((hex >> d) & 255)) <= tol);
interface Som { p: THREE.Vector3; n: THREE.Vector3; c: number[]; piece: number }
const sommets = (g: THREE.BufferGeometry): Som[] => { const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, K = g.attributes.aPiece;
  return Array.from({ length: P.count }, (_, i) => ({ p: new THREE.Vector3().fromBufferAttribute(P, i), n: new THREE.Vector3().fromBufferAttribute(N, i), c: [C.getX(i), C.getY(i), C.getZ(i)], piece: Math.round(K.getX(i)) })); };
// la règle du shader qui reconnaît le vitrage cuit (VITRAGE_LOIN, VITRE_LOIN de cars.ts), sur des couleurs linéaires
const vitrage = (c: number[]) => c[0] * 1.5 <= c[2] && c[2] >= 0.03;

describe('B412 — jantes cuites du niveau intermédiaire', () => {
  it('flasque en dégradé du moyeu sombre au bord clair, des deux côtés, sans triangle de plus', () => {
    const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    for (const m of [0, 1]) { const sp = G[m].spec, rim = sp.wr * [0.74, 0.66][m];
      // flasque : sommets des roues cuites tournés vers l'extérieur, dans le rayon de la jante, hors pneu et dos sombres
      const v = sommets(G[m].mid).filter(q => q.piece >= PIECE_ROUE && q.piece <= PIECE_ROUE + 1 && q.n.z * q.p.z > 0.99 * Math.abs(q.p.z) && lum(q.c) > 0.015);
      const r = (q: Som) => Math.min(Math.hypot(q.p.x - sp.axF, q.p.y - sp.wr), Math.hypot(q.p.x - sp.axR, q.p.y - sp.wr));
      const centre = v.filter(q => r(q) < 1e-4), bord = v.filter(q => Math.abs(r(q) - rim) < 1e-4);
      // 4 roues (2 cuites et leur miroir) × 10 triangles : un sommet au centre, deux au bord
      expect(v.length).toBe(120); expect(centre.length).toBe(40); expect(bord.length).toBe(80);
      expect(centre.filter(q => q.p.z > 0).length).toBe(20); expect(bord.filter(q => q.p.z < 0).length).toBe(40);
      // le bord est plus clair que le centre (le disque uni d'avant T185 échoue ici) ; la moyenne sur la surface (centre + 2/3 de
      // l'écart) est la teinte unie de la jante du niveau lointain à 20 % près
      const c = lum(centre[0].c), b = lum(bord[0].c); expect(b).toBeGreaterThan(1.25 * c); expect(b).toBeGreaterThan(c + 0.1);
      const loin = sommets(G[m].far).filter(q => q.piece >= PIECE_ROUE && q.n.z * q.p.z > 0.99 * Math.abs(q.p.z)), f = Math.max(...loin.map(q => lum(q.c)));
      expect((c + (b - c) * 2 / 3) / f).toBeGreaterThan(0.8); expect((c + (b - c) * 2 / 3) / f).toBeLessThan(1.2);
      // ni peinture (blanc pur, teinté par instance) ni vitrage : aucun sommet de roue n'est pris par la règle du shader
      for (const q of sommets(G[m].mid).filter(q => q.piece >= PIECE_ROUE)) { expect(vitrage(q.c)).toBe(false); expect(Math.min(...q.c)).toBeLessThan(0.99); }
      for (const h of [...JANTE_CUITE[m], JANTE_LOIN[m]]) expect(vitrage(lin(h))).toBe(false);
    }
  });
  it('triangles des niveaux d\'un seul tenant : citadine inchangée, SUV + 16 (barres de toit) au niveau intermédiaire seulement', () => {
    expect(tri(G[0].mid)).toBe(2318 + 16); expect(tri(G[1].mid)).toBe(2002); expect(tri(G[0].far)).toBe(880); expect(tri(G[1].far)).toBe(824); expect(tri(G[0].coque!)).toBe(162); expect(tri(G[1].coque!)).toBe(162);
  });
});

describe('B412 — vitrage cuit par vitre', () => {
  it('chaque teinte reste reconnue par la règle du shader (épave noircie, reflet du ciel) et les vitres latérales ne sont plus le bleu nuit', () => {
    const toutes = [VITRE_CUITE.cote, ...VITRE_CUITE.avant, VITRE_CUITE.arriere, VITRE_CUITE.toit];
    for (const h of toutes) expect(vitrage(lin(h))).toBe(true);
    const lum = (h: number) => { const [r, g, b] = lin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    expect(lum(VITRE_CUITE.cote)).toBeGreaterThan(1.8 * lum(GLASS_FAR)); expect(lum(VITRE_CUITE.toit)).toBeGreaterThan(3 * lum(GLASS_FAR));
    // gris à peine bleuté : le bleu ne dépasse pas 1,6 fois le rouge (GLASS_FAR : 3,2)
    expect(lin(VITRE_CUITE.cote)[2] / lin(VITRE_CUITE.cote)[0]).toBeLessThan(1.6); expect(lin(GLASS_FAR)[2] / lin(GLASS_FAR)[0]).toBeGreaterThan(3);
  });
  it('niveaux intermédiaire, lointain et coque : vitres latérales, pare-brise, lunette et toit vitré à leur teinte', () => {
    const hex = (c: number[]) => c.map(x => Math.round(255 * Math.pow(x, 1 / 2.2)).toString(16)).join('');
    for (const m of [0, 1]) for (const lv of ['mid', 'far'] as const) { // hors marque de vitre (pièce 0), seul le toit compte : plus bas, la règle prend aussi la glace des phares, inchangée
      const v = sommets(G[m][lv]).filter(q => vitrage(q.c) && q.piece < PIECE_ROUE && (q.piece > 0 || q.p.y > 1.2)), faux: string[] = [];
      const de = (piece: number) => v.filter(q => q.piece === piece), attendu = [VITRE_CUITE.toit, 0, vitreCuite(m, 'avant'), VITRE_CUITE.cote, VITRE_CUITE.arriere];
      for (const q of v) if (!proche(q.c, attendu[q.piece])) faux.push(`${lv} ${m} pièce ${q.piece} ${hex(q.c)}`);
      expect([...new Set(faux)]).toEqual([]);
      expect(de(3).length).toBeGreaterThan(20); expect(de(2).length).toBeGreaterThan(5); expect(de(4).length).toBeGreaterThan(5);
      if (m === 0) expect(de(0).length).toBeGreaterThan(5); else expect(de(0).length).toBe(0);
    }
    // coque : mêmes teintes (pas de marque de vitre : on compte les teintes présentes)
    for (const m of [0, 1]) { const v = sommets(G[m].coque!).filter(q => vitrage(q.c) && q.piece < PIECE_ROUE), permis = [VITRE_CUITE.cote, vitreCuite(m, 'avant'), VITRE_CUITE.arriere, ...(m === 0 ? [VITRE_CUITE.toit] : [])];
      for (const h of permis) expect(v.some(q => proche(q.c, h)), hex(lin(h))).toBe(true);
      expect([...new Set(v.filter(q => !permis.some(h => proche(q.c, h))).map(q => hex(q.c)))]).toEqual([]); }
  });
});

describe('B412 — barres de toit du SUV au niveau intermédiaire', () => {
  const barres = (g: THREE.BufferGeometry) => sommets(g).filter(q => proche(q.c, BARRE_LOIN, 0));
  it('16 triangles, les deux côtés, tournés vers l\'extérieur, au-dessus du toit ; rien sur la citadine ni au niveau lointain', () => {
    const v = barres(G[0].mid); expect(v.length).toBe(48); expect(v.filter(q => q.p.z > 0).length).toBe(24);
    for (let k = 0; k < v.length; k += 3) { const gn = v[k + 1].p.clone().sub(v[k].p).cross(v[k + 2].p.clone().sub(v[k].p)); expect(gn.dot(v[k].n)).toBeGreaterThan(0); }
    // même tracé que les barres proches : celles-ci sont l'alu le plus haut des garnitures, à |z| > 0,4
    const T = G[0].trim, P = T.attributes.position; let haut = 0, x0 = 9, x1 = -9; for (let i = 0; i < P.count; i++) if (Math.abs(P.getZ(i)) > 0.4 && P.getY(i) > haut) haut = P.getY(i);
    for (let i = 0; i < P.count; i++) if (Math.abs(P.getZ(i)) > 0.4 && P.getY(i) > haut - 0.06) { x0 = Math.min(x0, P.getX(i)); x1 = Math.max(x1, P.getX(i)); }
    const hm = Math.max(...v.map(q => q.p.y)); expect(Math.abs(hm - haut)).toBeLessThan(0.02);
    expect(Math.min(...v.map(q => q.p.x))).toBeGreaterThan(x0 - 0.01); expect(Math.max(...v.map(q => q.p.x))).toBeLessThan(x1 + 0.01);
    expect(barres(G[1].mid).length).toBe(0); expect(barres(G[0].far).length).toBe(0);
  });
});

describe('B454 (T224) — le vitrage cuit ne reçoit pas le soleil direct, à aucun azimut ; lui seul', () => {
  it('les lignes du shader, exécutées : ni lumière directe ni éclat du vernis, le ciel à part réduite ; peinture entière, jantes et pneus sans vernis', () => {
    const scene = new THREE.Scene(); buildFleet(scene, [0, 1, 2, 3], [0xffffff, 0xffffff, 0xffffff, 0xffffff]);
    const textes = new Set<string>();
    for (const o of scene.children as THREE.Mesh[]) { const m = o.material as THREE.Material; if (!(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) continue;
      const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(sh as never, null as never);
      if (!sh.vertexShader.includes('vVernis')) continue;
      // le fragment prend ses deux gains du sommet, et la lumière directe du pixel passe par vSoleil
      expect(sh.fragmentShader).toContain('vec3 vf3 = radiance * ( vf * vVernis.x * ( 1.0 - 0.500 * bosse ) );'); expect(sh.fragmentShader).toContain('indirectSpecular += vf3 + directionalLights[ 0 ].color * ( vs * vVernis.y )');
      // T439 : le vernis net des voitures proches prend la même part du sommet (vitrage réduit, roues sans vernis)
      expect(sh.fragmentShader).toMatch(/vernisNet\( cameraPosition \+ oe, Rm, vSoleil \) \* \( min\([^;]+\* \( vVernis\.x \* 0\.3846 \)/); expect(sh.fragmentShader).toContain('lumiere.color *= vSoleil;');
      // rien ne dépend plus de la place de la caméra : même vitre, même règle, à tout azimut
      expect(sh.vertexShader).not.toContain('reflect( normalize( ( modelMatrix');
      const l = (re: RegExp) => re.exec(sh.vertexShader)![1];
      textes.add([l(/float vitre = (.+), partVernis = /), l(/partVernis = ([^;]+);/), l(/vVernis = vec2\( ([^;]+) \);/), l(/vColor\.rgb \*= mix\( vec3\( 1\.0 \), mix\( vec3\( [\d., ]+ \), vec3\( ([\d., ]+) \), clamp\( toneMappingExposure/), l(/vSoleil = (sol[^;]*);\n vVernis\.y \*= sol;/)].join(' @ ')); }
    expect(textes.size).toBeGreaterThanOrEqual(1);
    const step = (e: number, x: number) => x >= e ? 1 : 0;
    for (const txt of textes) { const [vitre, part, gains, teinte, soleil] = txt.split(' @ ');
      const f = new Function('color', 'sol', 'step', 'max', 'min', `const vitre = ${vitre}, partVernis = ${part}, g = [${gains}], t = [${teinte}]; return { ciel: g[0], eclat: g[1] * sol, direct: ${soleil}, teinte: t.map(x => 1 + (x - 1) * vitre) };`) as (c: { r: number; g: number; b: number }, sol: number, ...fn: unknown[]) => { ciel: number; eclat: number; direct: number; teinte: number[] };
      const lire = (hex: number, sol = 1) => { const c = lin(hex); return f({ r: c[0], g: c[1], b: c[2] }, sol, step, Math.max, Math.min); }, tole = lire(0xffffff);
      expect(tole.direct).toBe(1); expect(tole.eclat).toBeGreaterThan(0.5); expect(tole.teinte).toEqual([1, 1, 1]); expect(lire(0xffffff, 0.11).direct).toBeCloseTo(0.11, 6);
      for (const m of [0, 1]) for (const p of ['cote', 'avant', 'arriere', 'toit'] as Vitre[]) { const v = lire(vitreCuite(m, p));
        expect(v.direct).toBe(0); expect(v.eclat).toBe(0); expect(v.ciel / tole.ciel).toBeCloseTo(VERNIS_VITRE, 6);
        // l'habitacle vu au travers est gris chaud : à l'écran la vitre n'est plus bleue, son rouge remonte au-dessus de son bleu
        const c = lin(vitreCuite(m, p)).map((x, k) => x * v.teinte[k]); expect(c[0]).toBeGreaterThan(c[2]); }
      for (const hex of [...JANTE_LOIN, ...JANTE_CUITE.flat(), 0x111111]) { const v = lire(hex); expect([v.ciel, v.eclat, v.direct]).toEqual([0, 0, 1]); expect(v.teinte).toEqual([1, 1, 1]); } }
    // la nuit, sans teinte : la lumière rouge du festival rougissait les vitres brunes
    expect(Math.max(...TEINTE_NUIT) / Math.min(...TEINTE_NUIT)).toBeLessThan(1.2); expect(Math.max(...TEINTE_NUIT)).toBeLessThan(0.7);
    // la vitre proche ne rend que les deux tiers du ciel ; un vernis entier l'éclaircirait, un vernis nul l'éteindrait
    expect(VERNIS_VITRE).toBeGreaterThan(0.5); expect(VERNIS_VITRE).toBeLessThan(0.8);
  });
});

// La flotte réelle, une voiture, sans navigateur : ce que `buildFleet` pose au sol pour elle à une image donnée.
const E = OMBRE_H * SH.k, NOMINAL = (1 - VOITURE_MARGE) / 2;
function banc(modele: number) {
  const scene = new THREE.Scene(), f = buildFleet(scene, [modele], [0xffffff]), cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900);
  const im = scene.getObjectByName('ombres-voitures') as THREE.InstancedMesh, tu = im.geometry.getAttribute('aTuile').array as Float32Array, m = new THREE.Matrix4();
  /** Voiture en (x, y, h), caméra à `d` m derrière elle : tuiles posées, matrice de la tache d'ombre portée (ou null), demi-caisse. */
  return (x: number, y: number, h: number, d: number) => {
    f.set(0, x, y, h); cam.position.set(x - d, 3, -y); cam.lookAt(x, 0.8, -y); cam.updateMatrixWorld(true);
    scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never);
    let portee: number[] | null = null, hl = 0, hw = 0; const tuiles: number[] = [];
    for (let k = 0; k < im.count; k++) { im.getMatrixAt(k, m); const e = m.elements; tuiles.push(tu[k]);
      if (tu[k] === TACHE.VOITURE) portee = [e[0], -e[2], e[8], -e[10], e[12] - x, -e[14] - y];
      if (tu[k] === TACHE.CAISSE) { hl = Math.hypot(e[0], e[2]) / 2 - CAISSE_MARGE; hw = Math.hypot(e[8], e[10]) / 2 - CAISSE_MARGE; } }
    // portee : côtés a et b puis centre de la tache, en mètres de simulation, depuis la voiture ; part : son allongement (0 à 1), au dix-millième (matrices en simple précision)
    return { tuiles, portee, hl, hw, niveau: f.lod(0), part: portee ? Math.round(2e4 * Math.hypot(portee[4], portee[5]) / (E * Math.hypot(SH.dx, SH.dy))) / 1e4 : 0 };
  };
}
// L'ombre vraie d'une caisse de hauteur OMBRE_H : son rectangle balayé le long du soleil. `n²` points, en mètres de simulation.
function* ombreVraie(x: number, y: number, h: number, hl: number, hw: number, n = 14): Generator<[number, number]> {
  const c = Math.cos(h), s = Math.sin(h);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (const t of [0, 0.5, 1]) { const u = ((i + 0.5) / n * 2 - 1) * hl, v = ((j + 0.5) / n * 2 - 1) * hw;
    yield [x + u * c - v * s + SH.dx * E * t, y + u * s + v * c + SH.dy * E * t]; }
}

describe('B138 — la flotte couche sa tache du côté opposé au soleil, à la taille de la voiture', () => {
  it('voiture au niveau intermédiaire, tous les caps : centre à mi-ombre, la tache couvre l\'ombre vraie et ne déborde guère', () => {
    for (const modele of [0, 1]) { const voir = banc(modele); let pire = 1, bave = 0;
      for (let deg = 0; deg < 360; deg += 15) { const h = deg * Math.PI / 180, r = voir(20, -30, h, 50), p = r.portee!;
        expect(r.niveau).toBe(1); expect(r.tuiles.slice().sort()).toEqual([TACHE.CAISSE, TACHE.VOITURE]); expect(r.part).toBe(1);
        expect(p[4]).toBeCloseTo(SH.dx * E / 2, 4); expect(p[5]).toBeCloseTo(SH.dy * E / 2, 4);
        // part de l'ombre vraie sous le bord nominal de la tache, et part de la tache hors de l'ombre vraie (rapport des aires)
        const det = p[0] * p[3] - p[1] * p[2]; let dedans = 0, n = 0;
        for (const [px, py] of ombreVraie(0, 0, h, r.hl, r.hw)) { const qx = px - p[4], qy = py - p[5], u = (qx * p[3] - qy * p[2]) / det, v = (p[0] * qy - p[1] * qx) / det; n++; if (Math.abs(u) <= NOMINAL + 1e-9 && Math.abs(v) <= NOMINAL + 1e-9) dedans++; }
        const cl = Math.abs(SH.dx * Math.cos(h) + SH.dy * Math.sin(h)), ct = Math.abs(SH.dy * Math.cos(h) - SH.dx * Math.sin(h));
        const aireVraie = 4 * r.hl * r.hw + 2 * E * (cl * r.hw + ct * r.hl), aireTache = Math.abs(det) * 4 * NOMINAL * NOMINAL;
        pire = Math.min(pire, dedans / n); bave = Math.max(bave, aireTache / aireVraie); }
      // mesuré sur cette scène, au pire des 24 caps : 0,87 de l'ombre vraie couverte (SUV), aire de la tache 0,95 fois la sienne
      expect(pire).toBeGreaterThan(0.85); expect(bave).toBeLessThanOrEqual(1); }
  });
});

describe('B412 — une ombre, une seule : la tache rend ce que la carte d\'ombre ne rend pas', () => {
  // La boîte de la lumière, telle que `decor/ciel.ts` la règle : caméra orthographique de ±OMBRE_DEMI qui regarde le centre depuis le soleil
  const lum = new THREE.OrthographicCamera(-OMBRE_DEMI, OMBRE_DEMI, OMBRE_DEMI, -OMBRE_DEMI, 1, 160), v = new THREE.Vector3();
  const viser = (cx: number, cy: number) => { OMBRE_CENTRE.x = cx; OMBRE_CENTRE.y = cy; lum.position.set(-SH.dx * SH.k, 1, SH.dy * SH.k).normalize().multiplyScalar(80).add(v.set(cx, 0, -cy)); lum.lookAt(cx, 0, -cy); lum.updateMatrixWorld(true); };
  // part de l'ombre vraie que rien ne rend : hors de la boîte de la lumière, ou hors du sol de la place, le seul qui reçoive l'ombre
  const sansOmbre = (x: number, y: number, h: number, hl: number, hw: number) => { let n = 0, dehors = 0;
    for (const [px, py] of ombreVraie(x, y, h, hl, hw)) { n++; v.set(px, 0, -py).project(lum); if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || Math.abs(px) > WORLD.halfW || Math.abs(py) > WORLD.halfH) dehors++; }
    return dehors / n; };
  it('la boîte de la lumière est bien celle du code qui règle le soleil', () => {
    expect(ciel).toMatch(/sc\.left = sc\.bottom = -OMBRE_DEMI; sc\.right = sc\.top = OMBRE_DEMI;/); expect(OMBRE_DEMI).toBeGreaterThan(10);
  });
  it('voiture proche, tous les azimuts, pas de 0,2 m : ni deux ombres, ni aucune, et jamais de saut', () => {
    for (const modele of [0, 1]) { const voir = banc(modele); viser(10, -20); OMBRE_CENTRE.on = true;
      let ecart = 0, saut = 0, pleines = 0, nulles = 0, entre = 0;
      for (let az = 0; az < 360; az += 15) for (const cap of [0, 40, 90, 155]) { const h = cap * Math.PI / 180; let avant = 0;
        for (let d = 0; d < 62; d += 0.2) { const x = 10 + Math.cos(az * Math.PI / 180) * d, y = -20 + Math.sin(az * Math.PI / 180) * d, r = voir(x, y, h, 20);
          expect(r.niveau).toBeGreaterThanOrEqual(2);
          const vrai = sansOmbre(x, y, h, r.hl, r.hw);
          // l'ombre réelle est entière : pas de tache du tout ; il n'en reste rien : la tache entière
          if (vrai === 0) { nulles++; expect(r.part, `deux ombres à ${d.toFixed(1)} m, azimut ${az}°, cap ${cap}°`).toBeLessThan(0.12); }
          else if (vrai === 1) { pleines++; expect(r.part, `aucune ombre à ${d.toFixed(1)} m, azimut ${az}°, cap ${cap}°`).toBeGreaterThan(0.88); }
          else { entre++; ecart = Math.max(ecart, Math.abs(r.part - vrai)); }
          expect(r.part).toBeGreaterThanOrEqual(avant - 1e-9); saut = Math.max(saut, r.part - avant); avant = r.part; }
        expect(avant).toBe(1); }
      expect(nulles).toBeGreaterThan(1000); expect(pleines).toBeGreaterThan(1000); expect(entre).toBeGreaterThan(100);
      // à cheval sur un bord, la tache suit la part d'ombre perdue (écart mesuré : 0,16 au pire) ; 0,2 m de plus n'en change jamais
      // plus que 0,2 m rapporté à la largeur de la voiture, sa plus petite étendue (mesuré : 0,062 et 0,071)
      expect(ecart).toBeLessThan(0.2); expect(saut).toBeLessThan(0.2 / (2 * voir(10, -20, 0, 20).hw)); }
  });
  it('hors du sol de la place rien ne reçoit l\'ombre réelle : la tache, à toute distance du joueur, et sans saut au bord', () => {
    const voir = banc(0); OMBRE_CENTRE.on = true;
    // 17 m au-delà du bord ouest, le joueur à 14 m : dans la boîte de la lumière, mais sur le sol lointain
    viser(-WORLD.halfW - 3, 0); expect(voir(-WORLD.halfW - 17, 0, 0.3, 20).part).toBe(1); expect(voir(-WORLD.halfW - 17, 0, 0.3, 20).tuiles.length).toBe(2);
    // témoin : la même à 17 m en deçà du bord
    viser(-WORLD.halfW + 31, 0); const temoin = voir(-WORLD.halfW + 17, 0, 0.3, 20); expect(temoin.part).toBe(0); expect(temoin.tuiles).toEqual([TACHE.CAISSE]);
    // dans une zone, loin de la place, joueur à côté
    viser(-420, 310); expect(voir(-415, 312, 1.1, 20).part).toBe(1);
    // les quatre bords, traversés pas à pas avec le joueur à 6 m
    for (const [ux, uy, lim] of [[1, 0, WORLD.halfW], [-1, 0, WORLD.halfW], [0, 1, WORLD.halfH], [0, -1, WORLD.halfH]]) for (const cap of [0, 1.2]) { let avant = 0, saut = 0;
      for (let d = lim - 8; d < lim + 8; d += 0.2) { viser(ux * (d - 6), uy * (d - 6)); const x = ux * d, y = uy * d, r = voir(x, y, cap, 20), vrai = sansOmbre(x, y, cap, r.hl, r.hw);
        if (vrai === 0) expect(r.part).toBeLessThan(0.12); if (vrai === 1) expect(r.part).toBeGreaterThan(0.88);
        expect(r.part).toBeGreaterThanOrEqual(avant - 1e-9); saut = Math.max(saut, r.part - avant); avant = r.part; }
      expect(avant).toBe(1); expect(saut).toBeLessThan(0.2 / (2 * voir(0, 0, 0, 20).hw)); }
  });
  it('ombre coupée par le garde-fou, ou voiture au niveau intermédiaire : la tache entière, où que soit la voiture', () => {
    const voir = banc(1); viser(0, 0);
    OMBRE_CENTRE.on = false; for (const [x, y] of [[3, 2], [20, -5], [-40, 30]]) { const r = voir(x, y, 0.7, 20); expect(r.niveau).toBeGreaterThanOrEqual(2); expect(r.part).toBe(1); }
    OMBRE_CENTRE.on = true; expect(voir(3, 2, 0.7, 20).part).toBe(0);
    const loin = banc(1)(3, 2, 0.7, 50); expect(loin.niveau).toBe(1); expect(loin.part).toBe(1);
  });
});
