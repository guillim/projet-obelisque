// T126 — épaves (B143, B140), sans navigateur : la roue qu'une épave perd est cachée à chaque niveau de détail, la caisse repose
// sur son moyeu, l'état d'épave atteint tous les maillages de la voiture, et les shaders reçoivent bien leurs lignes.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';

// `buildFleet` dessine deux petites textures sur un canevas : canevas factice, rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

import { buildFleet, buildModel, CAR_MODELS, etatEpave, GLASS_FAR, moyeu, PAINT, PIECE_ROUE, VITRE_CUITE, wheelGeo } from '../src/cars';
import { buildDebris, ROUE_M } from '../src/debris';
import { AR_D, AV_D, rouePerdue, visible } from '@shared/dommages';

const G = [buildModel(0), buildModel(1)];
type Niveau = 'mid' | 'far' | 'coque';
/** Les sommets que le shader du niveau d'un seul tenant replie pour l'état `e` (même calcul que `cabosse`, partie « loin »). */
const replies = (g: THREE.BufferGeometry, e: number) => { const P = g.attributes.position, K = g.attributes.aPiece, o: number[] = [];
  for (let i = 0; i < P.count; i++) if (K.getX(i) > PIECE_ROUE - 0.5 && Math.abs((K.getX(i) - PIECE_ROUE) * 2 + (P.getZ(i) <= 0 ? 1 : 0) + 1 - Math.floor(e % 16 * 0.5)) < 0.5) o.push(i);
  return o; };

describe('T126 : épaves', () => {
  it('B140 — la roue perdue : toujours une des quatre, celle du coin le plus abîmé, la même pour le même état', () => {
    let m = 12345; const vues = new Set<number>();
    for (let k = 0; k < 400; k++) { m = Math.imul(m, 1103515245) + 12345 | 0; const r = rouePerdue(m & 0xfffffff); expect(r).toBeGreaterThanOrEqual(0); expect(r).toBeLessThan(4); expect(rouePerdue(m & 0xfffffff)).toBe(r); vues.add(r); }
    expect(vues.size).toBe(4);
    // tôle arrière droite enfoncée à fond : roue arrière droite (3) ; avant droite : 1 ; à tôle égale, le pneu déjà à plat (arrière gauche, 2)
    expect(rouePerdue(3 << (AR_D * 2))).toBe(3); expect(rouePerdue(3 << (AV_D * 2))).toBe(1); expect(rouePerdue(1 << 24)).toBe(2);
  });

  it('B140 — niveaux d\'un seul tenant : chaque roue cuite est marquée, et le shader replie la bonne, entière et elle seule', () => {
    for (const model of [0, 1]) { const s = CAR_MODELS[model];
      for (const lv of ['mid', 'far', 'coque'] as Niveau[]) { const g = G[model][lv]!, P = g.attributes.position, K = g.attributes.aPiece;
        let marques = 0; for (let i = 0; i < P.count; i++) if (K.getX(i) > PIECE_ROUE - 0.5) marques++;
        // toutes les roues cuites sont marquées : quatre fois la roue du niveau (la coque a ses hexagones et ses rectangles à elle)
        if (lv !== 'coque') expect(marques).toBe(4 * wheelGeo(s, model, lv === 'mid' ? 1 : 0).attributes.position.count); else expect(marques).toBe(4 * 30);
        // roue w de la flotte (avant droite, avant gauche, arrière droite, arrière gauche) : ses sommets sont autour de son axe, de son côté
        const vus = new Set<number>();
        for (let w = 0; w < 4; w++) { const r = replies(g, etatEpave(2, w)); expect(r.length).toBe(marques / 4);
          for (const i of r) { expect(vus.has(i)).toBe(false); vus.add(i);
            expect(Math.hypot(P.getX(i) - (w < 2 ? s.axF : s.axR), P.getY(i) - s.wr), lv + ' ' + w).toBeLessThan(s.wr * (lv === 'coque' ? 1.5 : 1) + 0.02); expect(Math.sign(P.getZ(i))).toBe(w % 2 ? -1 : 1); } }
        // une épave qui a ses quatre roues, une voiture intacte : rien n'est replié
        expect(replies(g, etatEpave(2, -1)).length).toBe(0); expect(replies(g, etatEpave(0, -1)).length).toBe(0); }
      // les maillages du niveau proche n'ont aucune roue cuite
      for (const g of [G[model].paint, G[model].glass, G[model].trim, G[model].lamps]) { const K = g.attributes.aPiece; for (let i = 0; i < K.count; i++) expect(Math.abs(K.getX(i) - PIECE_ROUE - 0.5)).toBeGreaterThan(1); } }
  });

  it('flotte : l\'état d\'épave atteint chaque niveau, la roue perdue devient un moyeu posé au sol, le coin de la caisse descend dessus', () => {
    const scene = new THREE.Scene(), flotte = buildFleet(scene, [0, 1, 0, 1], [0xffffff, 0xffffff, 0xffffff, 0xffffff], 2, 2), s = CAR_MODELS[0];
    const cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900); cam.position.set(0, 0.8, 0); cam.lookAt(1, 0.8, 0); cam.updateMatrixWorld(true);
    const tous = scene.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
    const nomme = (nom: string) => tous.filter(o => (o.material as THREE.Material).name === nom), parGeo = (cle: Niveau, k = 0) => tous.filter(o => (o.geometry.index ?? o.geometry.attributes.position).count === G[0][cle]!.attributes.position.count)[k];
    const image = (pos: number[][]) => { pos.forEach(([x, y], i) => flotte.set(i, x, y, 0, 0)); scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never); };
    const loin = [-300, 0], etat = (im: THREE.InstancedMesh, k = 0) => (im.userData.casse as THREE.InstancedInterleavedBuffer).array[k * 12 + 7];
    const peinture = nomme('t38-peinture')[0], vitres = nomme('t38-vitres-voiture')[0], roues = nomme('t47-roues')[0], m4 = new THREE.Matrix4(), v = new THREE.Vector3();
    // hauteur du point de la caisse situé à l'axe de la roue w, et les quatre roues dessinées : [échelle, x, hauteur, z] dans le repère du monde
    const coin = (w: number) => { peinture.getMatrixAt(0, m4); return v.set(w < 2 ? s.axF : s.axR, s.wr, w % 2 ? -s.wz : s.wz).applyMatrix4(m4).y; };
    const lesRoues = () => [0, 1, 2, 3].map(k => { roues.getMatrixAt(k, m4); const e = m4.elements; return [Math.hypot(e[0], e[1], e[2]), e[12], e[13], e[14]]; });
    const tourY = () => [0, 1, 2, 3].map(k => (roues.geometry.attributes.aTour as THREE.InstancedBufferAttribute).getY(k));
    // voiture 0 (SUV) à 8 m, intacte
    image([[8, 0], loin, loin, loin]);
    expect(flotte.lod(0)).toBe(3); expect(roues.count).toBe(4); expect(etat(peinture)).toBe(0); expect(lesRoues().map(r => +r[0].toFixed(3))).toEqual([1, 1, 1, 1]); expect(tourY().map(Math.abs)).toEqual([1, 1, 1, 1]);
    const h0 = [0, 1, 2, 3].map(coin), sol = lesRoues()[3][2] - s.wr;
    // épave qui a ses quatre roues : calcinée partout, pneus à plat, aucune roue réduite
    flotte.boum(0, null, 2); flotte.degats(0, visible(0, true)); image([[8, 0], loin, loin, loin]);
    expect(etat(peinture)).toBe(1); expect(etat(vitres)).toBe(1); expect(lesRoues().map(r => +r[0].toFixed(3))).toEqual([1, 1, 1, 1]); expect(tourY().map(Math.abs)).toEqual([2, 2, 2, 2]);
    const h1 = [0, 1, 2, 3].map(coin);
    // elle perd sa roue arrière gauche (2 dans l'ordre de la simulation, 3 dans celui de la flotte)
    flotte.degats(0, visible(0, true), 2); image([[8, 0], loin, loin, loin]);
    expect(etat(peinture)).toBe(etatEpave(2, 3)); expect(etat(vitres)).toBe(etatEpave(2, 3)); expect(etat(nomme('t47-garnitures')[0])).toBe(etatEpave(2, 3));
    const r = lesRoues(); expect(roues.count).toBe(4); expect(r.map(q => +q[0].toFixed(3))).toEqual([1, 1, 1, 1]); expect(tourY().map(Math.abs)).toEqual([2, 2, 2, 3]);   // T177 (B314) : plus rapetissée, repliée sur son frein
    // le moyeu : à l'arrière gauche, posé au sol (son centre à son rayon), et le coin de la caisse descendu dessus à 3 cm près (mesuré : 2,1 cm, les trois autres pneus étant à plat)
    expect(r[3][2] - sol).toBeCloseTo(s.wr * moyeu(0), 3);
    expect(Math.abs(coin(3) - sol - s.wr * moyeu(0))).toBeLessThan(0.03); expect(h1[3] - coin(3)).toBeGreaterThan(0.03); expect(h0[3] - h1[3]).toBeGreaterThan(0.05);
    // le coin opposé ne descend pas
    expect(coin(0)).toBeGreaterThan(h1[0] - 0.005);
    // niveau intermédiaire (50 m), lointain (70 m) : le même état, donc la même roue repliée
    image([[50, 0], loin, loin, loin]); expect(flotte.lod(0)).toBe(1); expect(parGeo('mid').count).toBe(1); expect(etat(parGeo('mid'))).toBe(etatEpave(2, 3));
    image([[75, 0], loin, loin, loin]); expect(flotte.lod(0)).toBe(0); expect(parGeo('far').count).toBe(1); expect(etat(parGeo('far'))).toBe(etatEpave(2, 3));
    // voiture garée 2 (SUV), épave sans sa roue avant droite (1 → 0), en coque à 90 m
    flotte.boum(2, null, 2); flotte.degats(2, visible(0, true), 1); image([loin, loin, [90, 0], loin]);
    expect(flotte.lod(2)).toBe(-1); expect(parGeo('coque').count).toBe(1); expect(etat(parGeo('coque'))).toBe(etatEpave(2, 0));
    // voiture neuve à sa place : plus rien
    flotte.boum(0, null, 0); flotte.degats(0, 0); image([[8, 0], loin, loin, loin]);
    expect(etat(peinture)).toBe(0); expect(lesRoues().map(q => +q[0].toFixed(3))).toEqual([1, 1, 1, 1]); expect(tourY().map(Math.abs)).toEqual([1, 1, 1, 1]); expect(coin(3)).toBeCloseTo(h0[3], 4);
  });

  it('B143 — niveaux d\'un seul tenant : la règle qui noircit le vitrage d\'une épave prend tout le vitrage cuit, toit compris, et rien d\'autre', () => {
    const lin = (hex: number) => [16, 8, 0].map(d => Math.pow(((hex >> d) & 255) / 255, 2.2)), vitrage = (r: number, b: number) => r * 1.5 <= b && b >= 0.03, [vr, , vb] = lin(GLASS_FAR), [pr, , pb] = lin(PAINT);
    expect(vitrage(vr, vb)).toBe(true); expect(vitrage(pr, pb)).toBe(false);
    // T185 (B412) : le vitrage cuit a une teinte par vitre (`VITRE_CUITE`), toutes dans la règle
    const cuites = [VITRE_CUITE.cote, ...VITRE_CUITE.avant, VITRE_CUITE.arriere, VITRE_CUITE.toit].map(lin); for (const [r, , b] of cuites) expect(vitrage(r, b)).toBe(true);
    for (const model of [0, 1]) for (const lv of ['mid', 'far', 'coque'] as Niveau[]) { const g = G[model][lv]!, P = g.attributes.position, C = g.attributes.color, K = g.attributes.aPiece, h = CAR_MODELS[model];
      let vitres = 0, toit = 0, roues = 0, haut = 0; for (let i = 0; i < P.count; i++) haut = Math.max(haut, P.getY(i));
      for (let i = 0; i < P.count; i++) { const v = vitrage(C.getX(i), C.getZ(i)); if (cuites.some(([r, , b]) => Math.abs(C.getX(i) - r) < 1e-4 && Math.abs(C.getZ(i) - b) < 1e-4)) { expect(v).toBe(true); vitres++; if (P.getY(i) > haut - 0.12) toit++; }
        if (v && K.getX(i) > PIECE_ROUE - 0.5) roues++; }
      expect(vitres, lv).toBeGreaterThan(20); expect(roues).toBe(0);
      // le SUV a un toit vitré : il est dans la règle à chaque niveau
      if (h.glassRoof) expect(toit, lv + ' toit').toBeGreaterThan(0); }
  });

  it('B140 — la roue de débris : jamais plus de ROUE_M mètres, quelle que soit la vitesse de la voiture, et refusée quand la réserve est pleine', () => {
    const scene = new THREE.Scene(), d = buildDebris(scene), now = 5000;
    for (const [ux, uy] of [[0, 0], [30, 0], [0, -56], [-20, 20]]) { expect(d.roue(-40, -60, 0, -1, ux, uy, 0.33, now)).toBe(true); const r = d.stats(now).repos.slice(-1)[0]; expect(Math.hypot(r[0] + 40, r[1] + 60), ux + ' ' + uy).toBeLessThan(ROUE_M + 0.01); }
    // sans élan de la voiture elle roule tout de même (plus de 3 m)
    const scene2 = new THREE.Scene(), d2 = buildDebris(scene2); expect(d2.roue(-40, -60, 0, -1, 0, 0, 0.33, now)).toBe(true); const r0 = d2.stats(now).repos.slice(-1)[0]; expect(Math.hypot(r0[0] + 40, r0[1] + 60)).toBeGreaterThan(3);
    // réserve pleine : la roue n'est pas lancée, et la fonction le dit
    let lancees = 1; while (lancees < 200 && d2.roue(-40, -60, 0, -1, 0, 0, 0.33, now)) lancees++;
    expect(lancees).toBeLessThan(200); expect(d2.roue(-40, -60, 0, -1, 0, 0, 0.33, now)).toBe(false); expect(d2.stats(now).refuses).toBeGreaterThan(0);
    const pieces = scene.getObjectByName('debris-pieces') as THREE.Mesh; expect(pieces.geometry.attributes.position.count / 3).toBe(156);
  });

  it('shaders : vitrage d\'épave retiré, roue repliée, suie et rougeoiement posés dans les bons matériaux', () => {
    const scene = new THREE.Scene(); buildFleet(scene, [0, 1, 2, 3], [0xffffff, 0xffffff, 0xffffff, 0xffffff]);
    const tous = scene.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
    const source = (m: THREE.Material, lib: { vertexShader: string; fragmentShader: string }) => { const sh = { vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader, uniforms: {} as Record<string, unknown> }; m.onBeforeCompile(sh as never, null as never); return sh; };
    const mat = (nom: string) => tous.map(o => o.material as THREE.Material).find(m => m.name === nom)!, std = THREE.ShaderLib.standard;
    const vitre = source(mat('t38-vitres-voiture'), std);
    expect(vitre.vertexShader).toContain('mod( aBosse2.w, 2.0 ) > 0.5 ? 3.0'); expect(vitre.fragmentShader).toContain('if ( vBris.z > 2.5 && vBris.x < 1.5 ) discard;');
    const tole = source(mat('t38-peinture'), std); expect(tole.fragmentShader).toContain('uniform float uFeu;'); expect(tole.fragmentShader).toContain('totalEmissiveRadiance += vec3( 1.0, 0.3, 0.05 )'); expect(tole.uniforms.uFeu).toBeDefined();
    // niveau lointain des voitures : roue repliée et rougeoiement ; monoplace et moto : le même, à leurs foyers (T224)
    const loin = source(tous.find(o => (o.geometry.index ?? o.geometry.attributes.position).count === G[0].far.attributes.position.count)!.material as THREE.Material, std);
    expect(loin.vertexShader).toContain('floor( mod( aBosse2.w, 16.0 ) * 0.5 ) ) < 0.5 ) transformed = vec3( 0.0, 0.5, 0.0 );'); expect(loin.fragmentShader).toContain('uniform float uFeu;');
    // revue : l'état des vitres ne se lit que sur les vitrages (pièces 2 à 4), jamais sur les roues cuites (5, 6), qui prenaient celui de la lunette
    expect(loin.vertexShader).toContain('else if ( aPiece.x > 1.5 && aPiece.x < 4.5 ) { float bv ='); expect(loin.vertexShader).not.toMatch(/if \( aPiece\.x > 1\.5 \) \{ float bv/);
    expect(source(mat('f1-loin'), std).vertexShader).toContain('else if ( aPiece.x > 1.5 && aPiece.x < 4.5 ) { float bv =');
    // épave : tout le vitrage cuit noircit et perd son reflet du ciel (toit et coque compris)
    expect(loin.vertexShader).toContain('if ( color.r * 1.5 <= color.b && color.b >= 0.03 ) { vColor.rgb *= 0.1; vVernis = vec2( 0.0 ); }');
    expect(source(mat('f1-loin'), std).fragmentShader).toContain('uniform float uFeu;'); expect(source(mat('f1-laque'), std).fragmentShader).toContain('uniform float uFeu;');
    // garnitures et roues : suie par sommet, rugueuse et sans métal
    expect(source(mat('t47-garnitures'), std).vertexShader).toContain('vRM = vec2( 0.95, 0.0 );'); expect(source(mat('garnitures-simples'), std).vertexShader).not.toContain('vRM');
    expect(source(mat('t47-roues'), std).vertexShader).toContain('if ( abs( aTour.y ) > 1.5 )');
  });
});
