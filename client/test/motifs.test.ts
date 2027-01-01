// T158 : motifs des hauts. Un motif ne déplace pas la teinte moyenne du haut (celle que lisent les silhouettes lointaines et les
// règles de sosies) ; la même personne porte le même code dans son corps de foule et dans son corps complet ; les deux nuanceurs
// partagent le même texte. `T158_MESURE=1` affiche les écarts mesurés.
import { describe, it, expect } from 'vitest';
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { HAUTS, JEAN } from '../src/personnages/tenues';
import { FOULE, geometriesFoule } from '../src/personnages/foule';
import { B } from '../src/personnages/squelette';
import { MOTIF_GLSL, MOTIF_JOUEUR, PARTS, RAIES, FONDU_RAIES, corpsMotif, couleurs, graineTenue, grainePromeneur, mesurerMotif, motifDe, part, partMoyenne, surHaut } from '../src/personnages/motifs';
import { sansNotes } from '../src/personnages/lots';
import { TENUE, TENUE_GLSL, basDuHaut, coupeTenue } from '../src/personnages/motifs';
import { PLAYER_COLORS } from '../../shared/proto';

const TEINTES: number[][] = []; for (let j = 0; j < HAUTS.length; j += 3) if (HAUTS[j] >= 0) TEINTES.push([HAUTS[j], HAUTS[j + 1], HAUTS[j + 2]]);
const CODES = [1, 2, 3, 4, 5, 6].flatMap(k => [0.1, 0.5, 0.9].map(f => k + f));
const geos = geometriesFoule(), modeles = FOULE.map((mo, s) => { const corps = corpsMotif(mo.joints[B.upperarm_l]); return { corps, moy: mesurerMotif(mo.rang, geos[s][0], corps).toArray(), nom: mo.nom }; });
const mesure = !!(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T158_MESURE;

describe('T158 : un motif garde la teinte moyenne du haut', () => {
  it('base et seconde couleur se mêlent exactement à la teinte, sans sortir de 0 à 0,94', () => {
    for (const M of TEINTES) for (const code of [0.3, ...CODES]) for (const mo of modeles) {
      const [b, d] = couleurs(M, code, mo.moy), mu = partMoyenne(code, mo.moy);
      for (let j = 0; j < 3; j++) { expect((1 - mu) * b[j] + mu * d[j]).toBeCloseTo(M[j], 6); expect(b[j]).toBeGreaterThanOrEqual(-1e-9); expect(b[j]).toBeLessThanOrEqual(0.94 + 1e-9); expect(d[j]).toBeGreaterThanOrEqual(-1e-9); expect(d[j]).toBeLessThanOrEqual(0.94 + 1e-9); }
    }
    expect(couleurs(TEINTES[0], 0.4)[0]).toEqual(TEINTES[0]);
  });
  it('sur les corps de foule, la couleur moyenne du haut à motif est la teinte (et ne l’est pas si la seconde couleur est posée sur la teinte)', () => {
    let pire = 0, pireStries = 0, temoin = 1;
    modeles.forEach((mo, s) => {
      for (const code of CODES) for (const M of TEINTES) {
        const [b, d] = couleurs(M, code, mo.moy), surface = code >= 4;
        // la part est mesurée sur le corps de foule le plus fin (au loin le nuanceur lit le même masque de texture, par pixel) ;
        // les raies sont fondues en leur part µ par le nuanceur avant la silhouette
        const m2 = surface ? surHaut(geos[s][0], p => part(p, code, mo.corps)) : partMoyenne(code);
        const e = Math.max(...M.map((c, j) => Math.abs(b[j] + (d[j] - b[j]) * m2 - c)));
        pire = Math.max(pire, e);
        // l'ancienne règle (teinte en base, couleur de contraste par-dessus) déplace la moyenne : le contrôle doit le voir
        const cible = couleurs(M, code, mo.moy)[1], vieux = Math.max(...M.map((c, j) => Math.abs((cible[j] - c) * m2)));
        if (Math.max(...M.map((c, j) => Math.abs(d[j] - c))) > 0.2) temoin = Math.min(temoin, vieux);
      }
      // raies nettes, de près (niveau le plus fin) : la part mesurée sur le maillage est la part annoncée
      for (const k of [1, 2, 3]) pireStries = Math.max(pireStries, Math.abs(surHaut(geos[s][0], p => part(p, k, mo.corps)) - partMoyenne(k)));
    });
    if (mesure) console.log('écart de teinte sur le corps de foule', pire, '; part des raies de près', pireStries, '; témoin', temoin, modeles.map(m => m.nom + ' ' + m.moy.map(x => x.toFixed(3))).join(' | '));
    // Le témoin vaut au moins l'écart de couleur retenu plus haut (0,2) fois la plus petite part admise d'un motif (0,08, essai suivant) :
    // huit fois la tolérance. T303 : f3, au buste étroit, a une part de 0,088 (0,0199 mesuré ; la borne d'avant, 0,02, la refusait).
    expect(pire).toBeLessThan(0.002); expect(pireStries).toBeLessThan(0.04); expect(temoin).toBeGreaterThan(0.2 * 0.08);
  });
  it('motifs de surface : la part mesurée sur le niveau moyen reste celle du plus fin', () => {
    let pire = 0;
    const par = [0, 0, 0];
    modeles.forEach((mo, s) => { for (const k of [4, 5, 6]) for (const t of [1, 2]) { const e = Math.abs(surHaut(geos[s][t], p => part(p, k, mo.corps)) - mo.moy[k - 4]); par[t] = Math.max(par[t], e); pire = Math.max(pire, t === 1 ? e : 0); } });
    if (mesure) console.log('part des motifs de surface, niveaux 1 et 2 contre le plus fin', par);
    expect(pire).toBeLessThan(0.12); expect(par[2]).toBeLessThan(0.3);
    for (const mo of modeles) { expect(mo.moy[0]).toBeGreaterThan(0.08); expect(mo.moy[0]).toBeLessThan(0.5); expect(mo.moy[2]).toBeGreaterThan(0.05); expect(mo.moy[1]).toBeGreaterThan(mo.moy[0]); }
  });
  it('un haut moyen porte des raies qui se voient ; les raies fines s’effacent avant de scintiller', () => {
    const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const bleu = [HAUTS[3], HAUTS[4], HAUTS[5]], [b, d] = couleurs(bleu, 1.2);
    expect(lum(b) - lum(d)).toBeGreaterThan(0.3);
    let vus = 0; for (const M of TEINTES) { const [x, y] = couleurs(M, 2.2); if (Math.abs(lum(x) - lum(y)) > 0.12) vus++; }
    expect(vus).toBeGreaterThanOrEqual(TEINTES.length - 3);
    // fondu vers la part moyenne : entier quand un pixel couvre 0,8 pas, donc bien avant la fréquence de repliement (un pas pour deux pixels)
    expect(FONDU_RAIES[1]).toBeLessThan(1); expect(FONDU_RAIES[0]).toBeGreaterThan(0.2);
    expect(MOTIF_GLSL).toContain(`smoothstep( ${FONDU_RAIES[0].toFixed(3)}, ${FONDU_RAIES[1].toFixed(3)}, px / pas )`);
    expect(MOTIF_GLSL).toContain(`code < 2.0 ? vec2( ${RAIES.fines[0].toFixed(3)}, ${RAIES.fines[1].toFixed(3)} )`);
    expect(MOTIF_GLSL).toContain('deux = M + kap * d; return M - kap * g;');
  });
});

describe('T158 : la même personne, le même motif dans ses deux corps', () => {
  it('le code vient de la tenue seule, et des mêmes douze nombres', () => {
    const t13 = new Float32Array(26).map((_, i) => Math.fround(0.1 + i * 0.037)), t12 = new Float32Array(12); t12.set(t13.subarray(13, 25));
    expect(motifDe(graineTenue(t13, 13))).toBe(motifDe(graineTenue(t12, 0)));
    t12[10] += 0.01; expect(graineTenue(t12, 0)).not.toBe(graineTenue(t13, 13));
    const rendu: string = readFileSync(new URL('../src/personnages/rendu.ts', import.meta.url), 'utf8');
    // corps de foule (add) et corps complet (ajouter) : la même expression sur la tenue ; le joueur a sa tenue à lui
    expect(rendu.split('motifDe(graineTenue(ten, o))').length - 1).toBe(2);
    // un promeneur : sa graine, donc codeDe(i) = motifDe(grainePromeneur(i)) ; un personnage habillé (T856b) : le motif de sa tenue
    expect(rendu).toContain('const graine = (i: number): number => genre[i] === GENRE_PROMENEUR ? grainePromeneur(i) : ');
    expect(rendu).toContain('codeDe = (i: number): number => { if (habit[i]) return habit[i].motif; const g = graine(i); return g >= 0 ? motifDe(g) : genre[i] === GENRE_JOUEUR ? codeJ[i] : 0; };');
    for (let i = 0; i < 4000; i++) expect(grainePromeneur(i)).toBeGreaterThanOrEqual(0);
    // ses deux corps lisent ce code : de près (branche du promeneur d'ajouter) et de loin (corps de foule de vifs)
    expect(rendu).toMatch(/if \(m\.bas && genre\[i\] === GENRE_PROMENEUR\) \{(?:.*\n){2}.*m\.motif!\.setW\(k, codeDe\(i\)\); \}/);
    expect(rendu).toContain('m.row.setXY(k, l, codeDe(i));');
  });
  it('tous les motifs dans la rue, l’uni en tête, jamais la tenue du joueur', () => {
    const n = new Array(8).fill(0); for (let i = 0; i < 4000; i++) n[Math.floor(motifDe(grainePromeneur(i)))]++;
    PARTS.forEach((p, k) => { expect(n[k] / 4000).toBeGreaterThan(p / 1000 - 0.03); expect(n[k] / 4000).toBeLessThan(p / 1000 + 0.03); });
    expect(n[MOTIF_JOUEUR]).toBe(0); expect(PARTS.reduce((a, b) => a + b, 0)).toBe(1000);
    const rue = new Set<number>(); for (let i = 0; i < 36; i++) rue.add(Math.floor(motifDe(grainePromeneur(i))));
    expect(rue.size).toBeGreaterThanOrEqual(6);
  });
  it('les deux nuanceurs portent le même texte et le même calcul', async () => {
    const { crowdMat } = await import('../src/personnages/materiaux'), { matProche, cartesAttente } = await import('../src/personnages/proches');
    const os = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType), scene = new THREE.Scene();
    const f = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    crowdMat(os, [0.2, 0.2, 0.2], scene, new THREE.Vector2(0.2, 1.4), new THREE.Vector3(0.2, 0.4, 0.1)).onBeforeCompile(f as never, null as never);
    const p = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    matProche(cartesAttente(), os, true, false, scene).onBeforeCompile(p as never, null as never);
    for (const sh of [f, p]) {
      // le corps proche part sans ses lignes de commentaire (T1398)
      const texte = sh === p ? sansNotes(MOTIF_GLSL) : MOTIF_GLSL; expect(sh.vertexShader).toContain(texte); expect(sh.fragmentShader).toContain(texte);
      expect(sh.fragmentShader).toContain('motifTeinte( vBaseM, vMotif.rgb, motifPart( vRepos, vMotif.a, uCorps, pxM, pxM ) )');
      expect(sh.vertexShader).toMatch(/vBaseM = motifCouleurs\( aShirt(\.rgb)?, aMotif, uMoy, deuxM \)/);
      expect(sh.uniforms.uCorps).toBeDefined(); expect(sh.uniforms.uMoy).toBeDefined();
    }
    // sans le paquet (uTex nul) un corps de foule garde sa teinte : le motif n'existe que là où les corps proches le portent aussi
    expect(f.vertexShader).toContain('mix( aShirt, motifTeinte( vBaseM, deuxM, motifPart( position, aMotif, uCorps, 0.004, 1.0 ) ), uTex )');
  });
});

describe('T158, deuxième passe : attributs du matériau de foule et tenue du joueur', () => {
  const nuanceurs = async () => {
    const { crowdMat } = await import('../src/personnages/materiaux'), { matProche, cartesAttente } = await import('../src/personnages/proches');
    const os = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType), scene = new THREE.Scene();
    const f = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    crowdMat(os, [0.2, 0.2, 0.2], scene, new THREE.Vector2(0.2, 1.4), new THREE.Vector3(0.2, 0.4, 0.1)).onBeforeCompile(f as never, null as never);
    const p = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    matProche(cartesAttente(), os, true, false, scene).onBeforeCompile(p as never, null as never);
    return { f, p };
  };
  it('un corps proche qui se fond tient dans les 16 attributs que WebGL garantit (17 : « Too many attributes », la personne disparaissait pendant le fondu)', async () => {
    const { p } = await nuanceurs(), { matFondu } = await import('../src/personnages/materiaux');
    const q = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    const { matProche, cartesAttente } = await import('../src/personnages/proches');
    const os = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
    (matFondu(matProche(cartesAttente(), os, true, false, new THREE.Scene())) as THREE.Material).onBeforeCompile(q as never, null as never);
    const nb = (t: string) => (t.match(/\battribute\s+\w+\s+\w+\s*;/g) ?? []).length;
    expect(nb(q.vertexShader)).toBe(nb(p.vertexShader) + 1);
    // position, normal, uv, et instanceMatrix qui en compte quatre
    // exactement 16 : plus aucune marge (personnages.md le dit ; un attribut libéré ou ajouté fait échouer ce test, et la ligne se met à jour)
    expect(nb(q.vertexShader) + 3 + 4).toBe(16);
  });
  it('le matériau de foule déclare 9 attributs, comme avant T158 : avec un dixième le programme ne se liait plus (« Too many attributes »)', async () => {
    const { f } = await nuanceurs();
    expect((f.vertexShader.match(/\battribute\s+\w+\s+\w+\s*;/g) ?? []).length).toBe(9);
    // le motif voyage avec la ligne des os, écrit avec elle à chaque image
    expect(f.vertexShader).toContain('attribute vec2 aRow;'); expect(f.vertexShader).toContain('float aMotif = aRow.y;');
    const rendu = readFileSync(new URL('../src/personnages/rendu.ts', import.meta.url), 'utf8');
    expect(rendu).toContain('m.row.setXY(k, slot * par + image(l, phase), motifDe(graineTenue(ten, o)))'); expect(rendu).toContain('d[o + 15] = R[k * 2]; d[o + 19] = R[k * 2 + 1];');
  });
  it('la tenue du joueur n’existe que dans le matériau proche, et sa manche longue couvre la peau du bras', async () => {
    const { f, p } = await nuanceurs();
    expect(p.fragmentShader).toContain(sansNotes(TENUE_GLSL)); expect(f.fragmentShader).not.toContain('tenueJoueur'); expect(f.vertexShader).not.toContain('tenueJoueur');
    expect(p.fragmentShader).toContain('if ( vMotif.a >= 7.0 && vMotif.a < 9.0 ) hautM = tenueJoueur( vRepos, vShirt, uCorps, uCoupe, pxM, hautW, pliM, gPeau,');
    expect(p.uniforms.uCoupe.value).toBe(coupeTenue(-1));
    expect(TENUE_GLSL).toMatch(/couvre = manche \* \( 1\.0 - smoothstep\( coupe\.x[^;]*\) \* peau;/); expect(TENUE_GLSL).toContain('poids = max( poids, couvre ); peau *= 1.0 - couvre;');
    // un joueur ne reçoit aucun motif de passant
    expect(couleurs([0.5, 0.3, 0.1], MOTIF_JOUEUR)).toEqual([[0.5, 0.3, 0.1], [0.5, 0.3, 0.1]]); expect(part([0, 1.2, 0.1], MOTIF_JOUEUR, { x: 0.2, y: 1.4 })).toBe(0);
  });
  it('haut clair (T1161) : chacune des couleurs de joueur (col, poignets, écusson) s’en détache, il ne brûle pas au soleil, et le jean est bien plus sombre', () => {
    const lum = (c: ArrayLike<number>) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], l = PLAYER_COLORS.map(h => lum(new THREE.Color(h).toArray()));
    if (mesure) console.log('luminance haut', lum(TENUE.toile).toFixed(4), 'jean', lum(JEAN).toFixed(4), 'joueurs', l.map(x => x.toFixed(3)).join(' '));
    const ecart = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    for (const h of PLAYER_COLORS) expect(ecart(new THREE.Color(h).toArray(), TENUE.toile)).toBeGreaterThan(0.2);
    expect(Math.max(...TENUE.toile)).toBeLessThan(0.6); expect(lum(JEAN)).toBeLessThan(lum(TENUE.toile) / 4);
  });
  it('le bas du blouson est mesuré sur le buste de chaque corps de foule, et vaut la coupe par défaut sans haut', () => {
    const bas = modeles.map((mo, s) => basDuHaut(geos[s][0], mo.corps));
    if (mesure) console.log('bas du haut sous l’épaule (m)', modeles.map((mo, s) => `${mo.nom} ${bas[s].toFixed(3)}`).join(' '));
    FOULE.forEach((mo, s) => { expect(bas[s]).toBeLessThan(-0.3); expect(bas[s]).toBeGreaterThan(-0.75); expect(coupeTenue(mo.rang).z).toBe(bas[s]); });
    const vide = new THREE.BufferGeometry(); vide.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, 0.1, 1, 0, 0, 1.1, 0], 3)); vide.setAttribute('aClasse', new THREE.Float32BufferAttribute([0, 0, 0], 1)); vide.setIndex([0, 1, 2]);
    expect(basDuHaut(vide, new THREE.Vector2(0.2, 1.4))).toBe(TENUE.ourlet);
  });
});
