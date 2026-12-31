// T163 — la peinture routière dessinée par-dessus le sol, les menus débris du shader du sol, la lueur des pièces et le reflet des
// plaques de fonte, sans navigateur. Ce que seul un navigateur voit (l'édition de liens des shaders, l'image) n'est pas ici.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { surfaceAt, WORLD } from '@shared/world';
import { couvertureRayee, hachePeinture, MARGE, PEINTURE_GLSL, PEINTURE_H, peintureGeometry, peintureMaterial, rubansPeinture, teintePeinture, tenueLoin, tenuePres, USURE, usurePeinture } from '../src/decor/peinture';
import { detailTexture } from '../src/decor/sol-texture';
import { DEBRIS, FISSURE, SOL_CARTE_GLSL } from '../src/decor/sol';
import { CROSSINGS, PASSAGES_EST, FONTE_REFLET, inPoly, kerbMaterial, paintMarks } from '../src/marks';
import { JOUR } from '../src/soleil';
import { PIECE_LUEUR_NUIT } from '../src/decor/nuit';

const rubans = rubansPeinture(), rayes = rubans.filter(r => r.raye), traits = rubans.filter(r => !r.raye);
const longueur = (r: { pts: [number, number][] }) => r.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - r.pts[i][0], p[1] - r.pts[i][1]), 0);
// le shader Lambert de Three.js tel que le matériau le reçoit, passé par son crochet
const compiler = (m: THREE.Material) => { const sh = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  m.onBeforeCompile(sh as never, null as never); return sh; };

describe('rubans de peinture', () => {
  it('un ruban rayé par passage piéton, un nombre entier de bandes de 50 cm au pas de 1 m, jamais sur la demi-place piétonne', () => {
    const passages = rayes.filter(r => r.hi[0] - r.lo[0] > 0.6);
    // (T183) un ruban par suite de bandes dont l'étendue va en ligne droite : au moins un par passage, chaque passage servi
    expect(passages.length).toBeGreaterThanOrEqual(CROSSINGS.length); expect(passages.length).toBeLessThan(CROSSINGS.length * 2);
    for (const p of CROSSINGS) expect(passages.some(r => { const L = longueur(r), v = (r.lo[0] + r.hi[0]) / 2, d = [(r.pts[1][0] - r.pts[0][0]) / L, (r.pts[1][1] - r.pts[0][1]) / L];
      return inPoly(p, r.pts[0][0] + d[0] * 0.25 - d[1] * v, r.pts[0][1] + d[1] * 0.25 + d[0] * v); })).toBe(true);
    for (const r of rayes) { const L = longueur(r), nb = L + 0.5; expect(Math.abs(nb - Math.round(nb))).toBeLessThan(1e-6); expect(nb).toBeGreaterThanOrEqual(1);
      expect(r.pts).toHaveLength(2);
      const d = [(r.pts[1][0] - r.pts[0][0]) / L, (r.pts[1][1] - r.pts[0][1]) / L];
      // les deux bouts de la première et de la dernière bande, 5 cm en dedans : sur la chaussée ou sous un dallage, jamais sur la demi-place
      for (const [k, u] of [[0, 0.25], [1, L - 0.25]] as const) for (const v of [r.lo[k] + 0.05, r.hi[k] - 0.05]) {
        expect(r.hi[k]).toBeGreaterThan(r.lo[k]);
        expect(surfaceAt(r.pts[0][0] + d[0] * u - d[1] * v, r.pts[0][1] + d[1] * u + d[0] * v)).not.toBe('plaza'); } }
  });
  it('(T183) aucune bande ne sort du contour de son passage ni ne mord sur la demi-place ; aucun carré de traversée cyclable non plus', () => {
    // points semés dans chaque bande telle que le shader la dessine (étendue en v interpolée de la première à la dernière bande du ruban), 2 cm en dedans
    let n = 0; const dehors: string[] = [], place: string[] = [];
    for (const r of rayes) { const L = longueur(r), nb = Math.round(L + 0.5), d = [(r.pts[1][0] - r.pts[0][0]) / L, (r.pts[1][1] - r.pts[0][1]) / L];
      const pt = (u: number, v: number): [number, number] => [r.pts[0][0] + d[0] * u - d[1] * v, r.pts[0][1] + d[1] * u + d[0] * v];
      const passage = r.hi[0] - r.lo[0] > 0.6, milieu = pt(0.25, (r.lo[0] + r.hi[0]) / 2), contour = passage ? [...CROSSINGS, ...PASSAGES_EST].find(p => inPoly(p, milieu[0], milieu[1])) : undefined;
      if (passage) expect(contour, `ruban en (${milieu.map(v => v.toFixed(1))}) hors de tout passage`).toBeDefined();
      for (let k = 0; k < nb; k++) { const tb = Math.min(1, k / Math.max(L - 0.5, 1)), lo = r.lo[0] + (r.lo[1] - r.lo[0]) * tb, hi = r.hi[0] + (r.hi[1] - r.hi[0]) * tb;
        for (const u of [k + 0.02, k + 0.25, k + 0.48]) for (let j = 0; j < 5; j++) { const [x, y] = pt(u, lo + 0.02 + (hi - lo - 0.04) * j / 4); n++;
          if (contour && !inPoly(contour, x, y)) dehors.push(`${x.toFixed(1)};${y.toFixed(1)}`); if (surfaceAt(x, y) === 'plaza') place.push(`${x.toFixed(1)};${y.toFixed(1)}`); } } }
    expect(n).toBeGreaterThan(900);
    expect(dehors, `${dehors.length} points sur ${n} hors du contour`).toEqual([]); expect(place, `${place.length} points sur ${n} sur la demi-place`).toEqual([]);
  });
  it('tirets blancs d\'environ 3 m (de 2 à 4 m dans les courbes) sur 15 cm, lignes jaunes des couloirs de bus et hachures : tous sur la chaussée', () => {
    const tirets = traits.filter(r => !r.jaune && r.hi[0] === 0.075);
    expect(tirets.length).toBeGreaterThan(40);
    for (const r of tirets) { expect(longueur(r)).toBeGreaterThan(2); expect(longueur(r)).toBeLessThan(4.5); for (const [x, y] of [r.pts[0], r.pts[r.pts.length - 1]]) expect(surfaceAt(x, y)).toBe('road'); }
    const jaunes = traits.filter(r => r.jaune);
    expect(jaunes.filter(r => r.hi[0] === 0.055).length).toBeGreaterThanOrEqual(2); expect(jaunes.filter(r => r.hi[0] === 0.075).length).toBeGreaterThan(8);
    // chaque croisillon reste dans le cadre des hachures (20 × 10 m autour de (73 ; 154,5))
    for (const r of jaunes.filter(r => r.hi[0] === 0.075)) for (const [x, y] of r.pts) expect(Math.hypot(x - 73, y - 154.5)).toBeLessThan(Math.hypot(10, 5) + 0.01);
  });
});

describe('maillage et matériau de la peinture', () => {
  const g = peintureGeometry(rubans), pos = g.attributes.position, idx = g.index!;
  it('cinq attributs, posé à plat 6 mm au-dessus de la chaussée, toutes les faces tournées vers le ciel', () => {
    expect(Object.keys(g.attributes).sort()).toEqual(['aP', 'aQ', 'color', 'normal', 'position']);
    expect(idx.count / 3).toBe(rubans.reduce((s, r) => s + 2 * (r.pts.length - 1), 0)); expect(idx.count / 3).toBeLessThan(4000);
    for (let i = 0; i < pos.count; i++) expect(pos.getY(i)).toBeCloseTo(PEINTURE_H, 6);
    let dessous = 0;
    for (let t = 0; t < idx.count; t += 3) { const [a, b, c] = [0, 1, 2].map(k => idx.getX(t + k));
      const ny = (pos.getZ(b) - pos.getZ(a)) * (pos.getX(c) - pos.getX(a)) - (pos.getX(b) - pos.getX(a)) * (pos.getZ(c) - pos.getZ(a)); if (ny <= 0) dessous++; }
    // un coude serré d'un pictogramme peut retourner un triangle de l'onglet : moins d'un sur cent
    expect(dessous).toBeLessThan(idx.count / 3 * 0.01);
  });
  it('la géométrie déborde de la peinture de la marge où tient le filtre du bord', () => {
    const aP = g.attributes.aP, aQ = g.attributes.aQ;
    for (let i = 0; i < aP.count; i++) { const v = aP.getY(i), lo = Math.min(aQ.getX(i), aQ.getY(i)), hi = Math.max(aQ.getZ(i), aQ.getW(i));
      expect(Math.min(Math.abs(v - (lo - MARGE)), Math.abs(v - (hi + MARGE)))).toBeLessThan(2e-5);   // un pas de flottant 32 bits à 190 m (T501)
      expect(aP.getX(i)).toBeGreaterThanOrEqual(-MARGE - 1e-5); expect(aP.getX(i)).toBeLessThanOrEqual(aP.getZ(i) + MARGE + 1e-5); }
  });
  it('le crochet du matériau trouve ses cinq points d\'ancrage dans le shader Lambert ; trois lectures de texture', () => {
    const t = new THREE.Texture(), m = peintureMaterial(t, t, t), sh = compiler(m);
    expect(sh.vertexShader).toContain('vP = vec4( aP.xyz, aP.w - 2.0 * pli ); vQ = aQ;'); expect(sh.vertexShader).toContain('attribute vec4 aQ;');
    expect(sh.fragmentShader).toContain('float peintS( float x )'); expect(sh.fragmentShader).toContain('#define RE_Direct RE_Direct_Sol');
    expect(sh.fragmentShader).toContain('diffuseColor.a *= cu * cv'); expect(sh.fragmentShader).toContain('* mix( solOmbre, solSoleil, solReste ) + totalEmissiveRadiance');
    expect(PEINTURE_GLSL.match(/texture2D\(/g)).toHaveLength(3);
    expect(m.transparent).toBe(true); expect(m.depthWrite).toBe(false); expect(m.customProgramCacheKey()).toBe('peinture'); expect(m.userData.nue).toBe(true);   // pas de neige sur la peinture : le monde de Noël la cache
  });
});

describe('couverture des rayures filtrée à la taille du pixel', () => {
  const len = 7.5;
  it('de près : pleine sur la bande, nulle dans le vide, bord large d\'un pixel', () => {
    expect(couvertureRayee(2.25, 0.01, len)).toBeCloseTo(1, 6); expect(couvertureRayee(2.75, 0.01, len)).toBe(0);
    expect(couvertureRayee(2.5, 0.01, len)).toBeCloseTo(0.5, 6); expect(couvertureRayee(2.5 + 0.006, 0.01, len)).toBe(0); expect(couvertureRayee(-0.2, 0.01, len)).toBe(0);
  });
  it('au loin : la moyenne exacte, sans crénelage — un pixel de la taille du pas vaut 0,5 où qu\'il tombe', () => {
    for (let u = 1.5; u < 6; u += 0.137) { expect(couvertureRayee(u, 1, len)).toBeCloseTo(0.5, 6); expect(couvertureRayee(u, 2, len)).toBeCloseTo(0.5, 6); }
    // à toute taille de pixel, la somme sur des pixels jointifs rend la peinture posée (4 bandes de 0,5 m entre u = 1 et u = 5)
    for (const w of [0.03, 0.2, 0.37, 0.8, 1.3]) { let s = 0; const n = Math.round(4 / w); for (let k = 0; k < n; k++) s += couvertureRayee(1 + (k + 0.5) * (4 / n), 4 / n, len) * (4 / n); expect(s).toBeCloseTo(2, 6); }
  });
  it('le GLSL porte la même primitive', () => {
    expect(PEINTURE_GLSL).toContain('peintS( ub ) - peintS( ua )'); expect(PEINTURE_GLSL).toContain('fwidth( vP.x )');
  });
});

describe('(T183) usure qui suit les pavés', () => {
  // la vraie texture de détail du sol : canal R les pavés en éventail, canal B l'enrobé
  const d = detailTexture().image.data as Uint8Array, N = 512, M = N * N, PAVE = 0.1;
  const tenues = (us: number, wr: number) => { const a = new Float32Array(M); for (let k = 0; k < M; k++) a[k] = tenuePres(teintePeinture(d[k * 4] / 255, d[k * 4 + 2] / 255, wr), us, wr); return a; };
  const moyenne = (a: Float32Array) => a.reduce((s, v) => s + v, 0) / a.length;
  it('plus de grille d\'écailles ni de sinus : quatre tirages sur de petits nombres, les mêmes à la précision d\'une puce graphique près', () => {
    expect(PEINTURE_GLSL).not.toContain('floor( vW.zw * 28.0 )'); expect(PEINTURE_GLSL.match(/peintH\(/g)).toHaveLength(4);
    const sh = compiler(peintureMaterial(new THREE.Texture(), new THREE.Texture(), new THREE.Texture()));
    expect(sh.fragmentShader).toMatch(/float peintH\( vec2 p \) \{[^}]*fract\([^}]*\}/); expect(sh.fragmentShader).not.toMatch(/float peintH\( vec2 p \) \{[^}]*sin\(/);
    // nœuds de la grille des nappes sur toute la place : flottants de 32 bits (la puce) contre 64 bits
    const nx = Math.ceil(WORLD.halfW / USURE.maille) + 2, ny = Math.ceil(WORLD.halfH / USURE.maille) + 2, ecart = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));
    let pire = 0, somme = 0, n = 0, ancien = 0;
    const sinus = (x: number, y: number, r: (v: number) => number) => { const v = r(Math.sin(r(r(x * r(12.9898)) + r(y * r(78.233)))) * r(43758.5453)); return v - Math.floor(v); };
    for (let x = -nx; x <= nx; x++) for (let y = -ny; y <= ny; y++) { const h = hachePeinture(x, y); pire = Math.max(pire, ecart(h, hachePeinture(x, y, v => v))); somme += h; n++;
      // témoin : l'ancien tirage (sinus) aux nœuds de son ancienne grille de 3,6 cm, mêmes deux précisions
      if (ecart(sinus(x * 25, y * 25, Math.fround), sinus(x * 25, y * 25, v => v)) > 0.02) ancien++; }
    expect(pire).toBeLessThan(0.02); expect(Math.abs(somme / n - 0.5)).toBeLessThan(0.01); expect(ancien / n).toBeGreaterThan(0.5);
  });
  it('de loin, la moyenne des éclats de près : pas de saut de clarté quand ils s\'effacent (mesuré sur la vraie texture de détail)', () => {
    for (let us = 0; us <= 1.001; us += 0.125) { expect(Math.abs(moyenne(tenues(us, 1)) - tenueLoin(us)), `pavés, usure ${us}`).toBeLessThan(0.05); expect(Math.abs(moyenne(tenues(us, 0)) - tenueLoin(us)), `enrobé, usure ${us}`).toBeLessThan(0.13); }
    // la moyenne des nappes (hors passages de roues), où tout s'efface plus loin encore
    let s = 0, n = 0; const h = (x: number, y: number) => hachePeinture(x, y);
    for (let x = -100; x < 100; x += 0.37) for (let y = -150; y < 150; y += 0.41) { const gx = x / USURE.maille, gy = y / USURE.maille, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      s += tenueLoin(usurePeinture((h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy, 0)); n++; }
    expect(Math.abs(s / n - USURE.moyenne)).toBeLessThan(0.02);
  });
  it('les joints cèdent d\'abord, puis les pavés un à un ; une peinture neuve couvre tout', () => {
    const joint = (k: number) => d[k * 4] / 255 < 0.33, coeur = (k: number) => d[k * 4] / 255 > 0.56;
    const part = (a: Float32Array, f: (k: number) => boolean) => { let s = 0, n = 0; for (let k = 0; k < M; k++) if (f(k)) { s += a[k]; n++; } expect(n).toBeGreaterThan(M * 0.1); return s / n; };
    const neuve = tenues(0.2, 1), mi = tenues(0.5, 1), usee = tenues(1, 1);
    expect(part(neuve, joint)).toBeGreaterThan(0.9); expect(part(neuve, coeur)).toBeGreaterThan(0.99);
    expect(part(mi, joint)).toBeLessThan(0.15); expect(part(mi, coeur)).toBeGreaterThan(0.75);
    // des éclats francs aux bords tendres : la plupart des texels tiennent ou ont cédé, quelques-uns font le bord
    const bord = mi.reduce((s, v) => s + (v > 0.1 && v < 0.9 ? 1 : 0), 0) / M; expect(bord).toBeGreaterThan(0.03); expect(bord).toBeLessThan(0.25);
    expect(part(usee, coeur)).toBeGreaterThan(0.3); expect(part(usee, coeur)).toBeLessThan(0.75);
  });
  it('aucun trou dans une bande : à l\'usure la plus forte, toute fenêtre de 50 cm garde au moins 0,6 fois la tenue moyenne de la tuile', () => {
    const F = Math.round(0.5 / (2.4 / N));
    for (const us of [usurePeinture(1, 0), 1]) { const a = tenues(us, 1), moy = moyenne(a), I = new Float64Array((N + 1) * (N + 1)); let pire = 1;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) I[(y + 1) * (N + 1) + x + 1] = a[y * N + x] + I[y * (N + 1) + x + 1] + I[(y + 1) * (N + 1) + x] - I[y * (N + 1) + x];
      for (let y = 0; y + F <= N; y += 8) for (let x = 0; x + F <= N; x += 8) pire = Math.min(pire, (I[(y + F) * (N + 1) + x + F] - I[y * (N + 1) + x + F] - I[(y + F) * (N + 1) + x] + I[y * (N + 1) + x]) / F / F);
      expect(moy, `tenue moyenne à l'usure ${us}`).toBeGreaterThan(0.3); expect(pire / moy, `fenêtre la plus nue à l'usure ${us}`).toBeGreaterThan(0.6);
      // la bande se lit encore : opacité moyenne d'au moins 0,4 là où elle est la plus usée
      expect(USURE.fond + (USURE.plein - USURE.fond) * moy).toBeGreaterThan(0.4); }
    // hors des passages de roues l'usure plafonne : les nappes seules ne vont pas au bout
    expect(usurePeinture(1, 0)).toBeLessThan(0.8); expect(usurePeinture(1, 1)).toBe(1); expect(usurePeinture(0, 0)).toBe(0);
  });
  it('rien de plus petit qu\'un pixel : les éclats s\'effacent quand un pavé (10 cm) couvre encore plus d\'un pixel et demi, les nappes de même', () => {
    expect(USURE.loin).toBeLessThan(PAVE / 1.5); expect(USURE.pres).toBeLessThan(USURE.loin); expect(USURE.uni[1]).toBeLessThan(USURE.maille / 1.5); expect(USURE.uni[0]).toBeGreaterThan(USURE.loin);
    expect(PEINTURE_GLSL).toContain(`clamp( ( ${USURE.loin.toFixed(3)} - px ) *`); expect(PEINTURE_GLSL).toContain(`tenue = mix( ${USURE.moyenne.toFixed(3)}, tenue, clamp( ( ${USURE.uni[1].toFixed(3)} - px ) *`);
    // les passages de roues : le poli du masque du sol, déjà lu, sur les pavés seulement ; toujours trois lectures de texture
    expect(PEINTURE_GLSL).toContain('* pm.a * wr * wr'); expect(PEINTURE_GLSL.match(/texture2D\(/g)).toHaveLength(3);
  });
});

describe('shader du sol : ce que la peinture rend et ce que les débris coûtent', () => {
  it('le raidissement de la peinture est parti : une seule dérivée d\'écran, quatre lectures de texture comme avant', () => {
    // T370 : l'unique dérivée est écrite dFdx et dFdy, le relief des dalles s'en sert aussi
    expect(SOL_CARTE_GLSL.match(/fwidth\(|dFdx\(/g)).toEqual(['dFdx(']); expect(SOL_CARTE_GLSL).not.toContain('smoothstep( 0.3, 0.62');
    expect(SOL_CARTE_GLSL.match(/texture2D\(/g)).toHaveLength(4);
  });
  it('débris : derrière une branche par la taille du pixel, sans lecture de texture ni horloge, rares', () => {
    const i = SOL_CARTE_GLSL.indexOf('if ( lfD < '); expect(i).toBeGreaterThan(0);
    const bloc = SOL_CARTE_GLSL.slice(i); expect(bloc).not.toContain('texture2D'); expect(bloc).not.toMatch(/uTime|temps|horloge/);
    // posés après le détail : leur couleur ne passe pas par le grain du sol
    expect(SOL_CARTE_GLSL.slice(0, i)).toContain('diffuseColor.rgb *= dt * 2.0;');
    expect(DEBRIS.part).toBeLessThanOrEqual(0.3); expect(DEBRIS.case).toBeGreaterThanOrEqual(0.5); expect(DEBRIS.loin).toBeLessThan(0.1);
    // le plus grand débris (feuille, demi-axe 5 cm) tient dans sa case : centre tiré entre 25 et 75 % de la case
    expect(0.05).toBeLessThan(0.25 * DEBRIS.case);
    expect(FISSURE.part).toBeGreaterThan(0.8); expect(FISSURE.large).toBeLessThan(0.005);
  });
  it('plus aucune peinture blanche ou jaune dans la texture du sol', () => {
    const styles: string[] = [], g = new Proxy({}, { get: (_, k) => typeof k === 'string' && /Style$|^line(Width|Join|Cap)$|^global/.test(k) ? '' : () => {}, set: (_, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') styles.push(String(v)); return true; } });
    const r = paintMarks(g as never, x => x, y => y, 9);
    expect(r.crossings).toBe(CROSSINGS.length); expect(styles.length).toBeGreaterThan(10);
    expect(styles).not.toContain('rgba(236,233,224,0.86)'); expect(styles).not.toContain('rgba(222,178,48,0.84)');
  });
});

describe('pièces et plaques de fonte', () => {
  it('la lueur des pièces remonte la nuit, où l\'exposition est 0,29 fois celle du jour', async () => {
    const { PIECE_GLSL, PIECE_LUEUR, pieceMaterial } = await import('../src/scene');
    expect(PIECE_LUEUR_NUIT).toBeGreaterThan(PIECE_LUEUR * 2); expect(PIECE_LUEUR_NUIT).toBeLessThan(PIECE_LUEUR / 0.29 * 1.2);
    // la lueur suit le relief : teinte du sommet (0,5 dans le champ en creux) et orientation de la facette
    expect(PIECE_GLSL).toContain('totalEmissiveRadiance *= vColor.rgb *'); expect(PIECE_GLSL).toContain('dot( normal, normalize( vViewPosition ) )');
    const sh = { uniforms: {}, vertexShader: '', fragmentShader: THREE.ShaderLib.standard.fragmentShader }; pieceMaterial().onBeforeCompile(sh as never, null as never);
    expect(sh.fragmentShader).toContain('totalEmissiveRadiance *= vColor.rgb');
  });
  it('le reflet du soleil sur la fonte ajoute moins que la fonte ne renvoie, et suit les bossages', () => {
    const sh = compiler(kerbMaterial(new THREE.Texture()));
    expect(sh.fragmentShader).toContain(`plaqueFonte * solReste * ${FONTE_REFLET.toFixed(3)} * pow(`); expect(sh.fragmentShader).toContain('plaqueFonte = cadre * ( 0.45 + 0.55 * bos );');
    // fonte : albédo 0,176 (× 1,55 sur un bossage), éclairée par le soleil à 30° (sinus 0,5) ; l'ancien 0,22 ajoutait plus d'une fois et demie ce qu'elle renvoie
    const fonte = 0.176 * 1.55 * JOUR.soleilI * 0.5;
    expect(JOUR.soleilI * FONTE_REFLET).toBeLessThan(fonte * 0.5); expect(JOUR.soleilI * 0.22).toBeGreaterThan(fonte * 1.5);
  });
});
