// T163 — la peinture routière dessinée par-dessus le sol, les menus débris du shader du sol, la lueur des pièces et le reflet des
// plaques de fonte, sans navigateur. Ce que seul un navigateur voit (l'édition de liens des shaders, l'image) n'est pas ici.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { surfaceAt } from '@shared/world';
import { couvertureRayee, MARGE, PEINTURE_GLSL, PEINTURE_H, peintureGeometry, peintureMaterial, rubansPeinture } from '../src/decor/peinture';
import { DEBRIS, FISSURE, SOL_CARTE_GLSL } from '../src/decor/sol';
import { CROSSINGS, FONTE_REFLET, kerbMaterial, paintMarks } from '../src/marks';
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
    expect(passages.length).toBe(CROSSINGS.length);
    for (const r of rayes) { const L = longueur(r), nb = L + 0.5; expect(Math.abs(nb - Math.round(nb))).toBeLessThan(1e-6); expect(nb).toBeGreaterThanOrEqual(1);
      expect(r.pts).toHaveLength(2);
      const d = [(r.pts[1][0] - r.pts[0][0]) / L, (r.pts[1][1] - r.pts[0][1]) / L];
      // les deux bouts de la première et de la dernière bande, 5 cm en dedans : sur la chaussée ou sous un dallage, jamais sur la demi-place
      for (const [k, u] of [[0, 0.25], [1, L - 0.25]] as const) for (const v of [r.lo[k] + 0.05, r.hi[k] - 0.05]) {
        expect(r.hi[k]).toBeGreaterThan(r.lo[k]);
        expect(surfaceAt(r.pts[0][0] + d[0] * u - d[1] * v, r.pts[0][1] + d[1] * u + d[0] * v)).not.toBe('plaza'); } }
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
      expect(Math.min(Math.abs(v - (lo - MARGE)), Math.abs(v - (hi + MARGE)))).toBeLessThan(1e-5);
      expect(aP.getX(i)).toBeGreaterThanOrEqual(-MARGE - 1e-5); expect(aP.getX(i)).toBeLessThanOrEqual(aP.getZ(i) + MARGE + 1e-5); }
  });
  it('le crochet du matériau trouve ses cinq points d\'ancrage dans le shader Lambert ; trois lectures de texture', () => {
    const t = new THREE.Texture(), m = peintureMaterial(t, t, t), sh = compiler(m);
    expect(sh.vertexShader).toContain('vP = aP; vQ = aQ;'); expect(sh.vertexShader).toContain('attribute vec4 aQ;');
    expect(sh.fragmentShader).toContain('float peintS( float x )'); expect(sh.fragmentShader).toContain('#define RE_Direct RE_Direct_Sol');
    expect(sh.fragmentShader).toContain('diffuseColor.a = cu * cv'); expect(sh.fragmentShader).toContain('* mix( solOmbre, solSoleil, solReste ) + totalEmissiveRadiance');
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

describe('shader du sol : ce que la peinture rend et ce que les débris coûtent', () => {
  it('le raidissement de la peinture est parti : une seule dérivée d\'écran, quatre lectures de texture comme avant', () => {
    expect(SOL_CARTE_GLSL.match(/fwidth\(/g)).toHaveLength(1); expect(SOL_CARTE_GLSL).not.toContain('smoothstep( 0.3, 0.62');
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
