// T128 — conducteur visible derrière les vitres (B19), sans navigateur : qui se voit au volant et qui ne se voit pas, le buste présent
// aux deux niveaux proches seulement, replié par le shader sans conducteur ou dans une épave, sous le toit et entre les vitres.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';

// `buildFleet` dessine deux petites textures sur un canevas : canevas factice, rien n'est dessiné
const ctx2d = () => new Proxy({ createImageData: (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createRadialGradient: () => ({ addColorStop() {} }) } as Record<string, unknown>,
  { get: (o, k: string) => o[k] ?? (() => undefined), set: () => true });
(globalThis as unknown as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: ctx2d, addEventListener() {} }) };

import { buildFleet, buildModel, CAR_MODELS, etatEpave, makeBody, posteDe } from '../src/cars';
import { buildF1, POSTE_F1 } from '../src/cars-f1';
import { pavillon } from '../src/cars-hd';
import { allure, allureCirculation, allureJoueur, auVolant, AVANT_BRAS, BRAS, CHOCS_FUMEE, conducteurCirculation, conducteurPartagee, CHEVEUX, FIXE, HAUT, HAUTS, lireAllure, LONGS, MANCHE, PEAU, PEAUX, PIECE_CONDUCTEUR, reperes, sommetConducteur, TEINTES_CHEVEUX, TRONC, type Volant } from '../src/cars-conducteur';
import { PLAYER_COLORS } from '@shared/proto';
import { IMPACTS_HS } from '@shared/explosion';
import { BATTE_POIDS, BRAISE } from '@shared/dommages';

const G = [buildModel(0), buildModel(1)], F1 = buildF1();
/** Les sommets du buste dans une géométrie : [x, y, z, partie]. */
const buste = (g: THREE.BufferGeometry) => { const P = g.attributes.position, K = g.attributes.aPiece, o: number[][] = [];
  for (let i = 0; i < P.count; i++) if (K.getX(i) > PIECE_CONDUCTEUR - 0.5) o.push([P.getX(i), P.getY(i), P.getZ(i), K.getY(i)]);
  return o; };
const libre: Volant = { garee: false, chocs: 0, battue: false, joueur: null, circulation: null };

describe('T128 : conducteur visible', () => {
  it('règle : personne dans une voiture garée, libre, retirée de la circulation, qui fume ou en épave, ni dans une voiture automatique battue ; quelqu\'un sinon', () => {
    const moi = { couleur: PLAYER_COLORS[2], pf: 3 }, ia = { k: 4, gen: 0 };
    expect(auVolant(libre)).toBe(0);
    expect(auVolant({ ...libre, joueur: moi })).toBeGreaterThan(0);
    expect(auVolant({ ...libre, circulation: ia })).toBeGreaterThan(0);
    // garée, ou à partir du moteur qui fume (deux chocs ; flammes à 2,5, épave à 3) : personne, même si quelqu'un est annoncé au volant
    expect(CHOCS_FUMEE).toBe(IMPACTS_HS - 1); expect(CHOCS_FUMEE).toBeLessThan(BRAISE);
    for (const qui of [{ joueur: moi }, { circulation: ia }, { joueur: moi, circulation: ia }]) {
      expect(auVolant({ ...libre, ...qui, garee: true })).toBe(0);
      for (const chocs of [CHOCS_FUMEE, BRAISE, 2.75, IMPACTS_HS]) expect(auVolant({ ...libre, ...qui, chocs }), 'chocs ' + chocs).toBe(0);
      // juste avant la fumée (15 coups de batte sur ma voiture, un choc moyen) : toujours quelqu'un
      if (qui.joueur) for (const chocs of [1, CHOCS_FUMEE - BATTE_POIDS]) expect(auVolant({ ...libre, ...qui, chocs })).toBeGreaterThan(0);
    }
    // voiture de la circulation : plus personne dès le premier coup de batte ; un choc sans batte (bordure, accrochage) laisse son conducteur
    expect(auVolant({ ...libre, circulation: ia, chocs: BATTE_POIDS, battue: true })).toBe(0);
    expect(auVolant({ ...libre, circulation: ia, chocs: BATTE_POIDS, battue: false })).toBeGreaterThan(0); expect(auVolant({ ...libre, circulation: ia, chocs: 1 })).toBeGreaterThan(0);
    // la batte ne chasse pas un joueur de sa voiture (il conduit toujours) : seul le stade de la fumée efface son buste
    expect(auVolant({ ...libre, joueur: moi, chocs: BATTE_POIDS, battue: true })).toBeGreaterThan(0);
    // le joueur passe avant la circulation (voiture prise à la circulation) et porte sa couleur ; un autre joueur porte la sienne
    for (let c = 0; c < PLAYER_COLORS.length; c++) for (const pf of [0, 3, 9]) {
      const q = auVolant({ ...libre, joueur: { couleur: PLAYER_COLORS[c], pf }, circulation: ia });
      expect(lireAllure(q).haut).toBe(c); expect(HAUTS[lireAllure(q).haut]).toBe(PLAYER_COLORS[c]);
      // même profil, même tête, quelle que soit la couleur
      expect({ ...lireAllure(q), haut: 0 }).toEqual({ ...lireAllure(allureJoueur(PLAYER_COLORS[0], pf)), haut: 0 });
    }
    // couleur inconnue (joueur absent de la liste du relais) : quelqu'un quand même, en teinte de ville
    expect(lireAllure(auVolant({ ...libre, joueur: { couleur: -1, pf: 1 } })).haut).toBeGreaterThanOrEqual(PLAYER_COLORS.length);
  });

  it('branchement du jeu : moi dans la voiture que je conduis et nulle part ailleurs, le joueur distant dans la sienne, la circulation tant qu\'elle roule', () => {
    const moi = { couleur: PLAYER_COLORS[4], pf: 7 }, etat = { mode: 'car' as const, driving: 3, moi, distant: false, autre: undefined, chocs: 0, modeles: new Int8Array(10).fill(-1) };
    // je conduis la voiture 3 : elle seule a mon buste (ni la 0, ni une autre)
    for (let i = 0; i < 8; i++) expect(conducteurPartagee(i, etat), 'voiture ' + i).toBe(i === 3 ? allureJoueur(moi.couleur, moi.pf) : 0);
    // à pied, même si le numéro de ma dernière voiture traîne : personne
    for (let i = 0; i < 8; i++) expect(conducteurPartagee(i, { ...etat, mode: 'foot' })).toBe(0);
    // voiture tenue par un autre joueur : sa couleur et son profil ; absent de la liste du relais : quelqu'un quand même
    expect(conducteurPartagee(5, { ...etat, distant: true, autre: { color: PLAYER_COLORS[6], pf: 2 } })).toBe(allureJoueur(PLAYER_COLORS[6], 2));
    expect(conducteurPartagee(5, { ...etat, distant: true })).toBeGreaterThan(0); expect(conducteurPartagee(5, { ...etat, distant: false, autre: { color: PLAYER_COLORS[6], pf: 2 } })).toBe(0);
    // ma voiture ou celle d'un autre qui fume : le buste s'efface (le joueur conduit toujours)
    expect(conducteurPartagee(3, { ...etat, chocs: CHOCS_FUMEE })).toBe(0); expect(conducteurPartagee(5, { ...etat, distant: true, chocs: CHOCS_FUMEE })).toBe(0);
    expect(conducteurPartagee(3, { ...etat, chocs: CHOCS_FUMEE - BATTE_POIDS })).toBeGreaterThan(0);
    // circulation : son conducteur tant que `gone` vaut 0 ; retirée (prise par un joueur, ou épave en attente de sa remplaçante) : personne
    expect(conducteurCirculation(4, { gone: 0, gen: 1 }, 0, false)).toBe(allureCirculation(4, 1));
    for (const gone of [0.5, 20, 45]) expect(conducteurCirculation(4, { gone, gen: 1 }, 0, false)).toBe(0);
    // premier coup de batte, puis fumée : personne ; un quart de choc sans batte : toujours là
    expect(conducteurCirculation(4, { gone: 0, gen: 1 }, BATTE_POIDS, true)).toBe(0); expect(conducteurCirculation(4, { gone: 0, gen: 1 }, CHOCS_FUMEE, false)).toBe(0);
    expect(conducteurCirculation(4, { gone: 0, gen: 1 }, 0.25, false)).toBe(allureCirculation(4, 1));
  });

  it('circulation : le même conducteur pour la même voiture, un autre pour sa remplaçante, et de la variété d\'une voiture à l\'autre', () => {
    const hauts = new Set<number>(), cheveux = new Set<number>(), peaux = new Set<number>(), coupes = new Set<boolean>(), manches = new Set<boolean>(), tous = new Set<number>();
    for (let k = 0; k < 14; k++) {
      const q = allureCirculation(k, 0), a = lireAllure(q); expect(allureCirculation(k, 0)).toBe(q); expect(q).toBeGreaterThan(0);
      // teintes de ville, jamais une couleur de joueur
      expect(a.haut).toBeGreaterThanOrEqual(PLAYER_COLORS.length); expect(a.haut).toBeLessThan(HAUTS.length);
      expect(a.cheveux).toBeLessThan(TEINTES_CHEVEUX.length); expect(a.peau).toBeLessThan(PEAUX.length);
      hauts.add(a.haut); cheveux.add(a.cheveux); peaux.add(a.peau); coupes.add(a.longs); manches.add(a.courtes); tous.add(q);
    }
    // les 14 voitures du jeu, première génération : mesuré 14 allures distinctes, 7 hauts, 5 teintes de cheveux, 4 peaux
    expect(tous.size).toBeGreaterThanOrEqual(12); expect(hauts.size).toBeGreaterThanOrEqual(6); expect(cheveux.size).toBeGreaterThanOrEqual(4); expect(peaux.size).toBeGreaterThanOrEqual(4);
    expect(coupes.size).toBe(2); expect(manches.size).toBe(2);
    let autres = 0; for (let k = 0; k < 14; k++) if (allureCirculation(k, 1) !== allureCirculation(k, 0)) autres++;
    expect(autres).toBeGreaterThanOrEqual(13);
  });

  it('nombre par instance : l\'allure se relit, tient à côté de l\'état d\'épave, et une épave n\'a jamais de conducteur', () => {
    for (let haut = 0; haut < 16; haut++) for (let ch = 0; ch < 6; ch++) for (let peau = 0; peau < 5; peau++) for (const longs of [false, true]) for (const courtes of [false, true]) {
      const a = { haut, cheveux: ch, peau, longs, courtes }, q = allure(a); expect(q).toBeGreaterThan(0); expect(lireAllure(q)).toEqual(a);
    }
    const max = allure({ haut: 15, cheveux: 5, peau: 4, longs: true, courtes: true });
    for (const q of [0, 1, 17, max]) for (let roue = -1; roue < 4; roue++) {
      const e = etatEpave(0, roue, q), ep = etatEpave(2, roue, q);
      // exact en flottant simple, comme dans le tampon envoyé au processeur graphique
      expect(Math.fround(e)).toBe(e); expect(Math.floor(e / 16)).toBe(q); expect(e % 16).toBe(etatEpave(0, roue));
      expect(Math.floor(ep / 16)).toBe(0); expect(ep).toBe(etatEpave(2, roue));
    }
  });

  it('géométrie : le même buste aux deux niveaux proches, rien aux niveaux d\'un seul tenant ni dans la peinture, les vitres et les feux', () => {
    for (const model of [0, 1]) { const g = G[model], a = buste(g.trim), b = buste(g.trimHD);
      // mêmes sommets des deux côtés de la bascule à 16 m : rien ne saute
      expect(a.length).toBeGreaterThan(300); expect(b).toEqual(a);
      // mesuré : 266 triangles par buste (238 pour le pilote casqué)
      expect(a.length / 3).toBeLessThanOrEqual(280);
      for (const autre of [g.mid, g.far, g.coque!, g.paint, g.glass, g.lamps, g.wheel, g.wheelHD]) expect(buste(autre).length).toBe(0);
      const parties = new Set(a.map(v => v[3])); expect([...parties].sort()).toEqual([PEAU, HAUT, CHEVEUX, MANCHE, LONGS, TRONC]);
      // conduite à gauche : tout le buste du côté z négatif
      for (const v of a) expect(v[2]).toBeLessThan(0);
    }
    // monoplace : pilote casqué au niveau proche, rien plus loin
    const f = buste(F1.trim); expect(f.length).toBeGreaterThan(200); expect(buste(F1.trimHD)).toEqual(f); expect(buste(F1.mid).length).toBe(f.length); expect(buste(F1.far).length).toBe(0);   // T177 (B321) : aussi au niveau intermédiaire
    expect([...new Set(f.map(v => v[3]))].sort()).toEqual([HAUT, FIXE]);
  });

  it('habitacle : la tête sous le toit, le buste entre les vitres, les mains sur la jante du volant, bras non étirés', () => {
    for (const model of [0, 1]) { const B = makeBody(CAR_MODELS[model]), Pv = pavillon(B), p = posteDe(B, model), r = reperes(p);
      let marge = Infinity, cote = Infinity;
      for (const [x, y, z] of buste(G[model].trim)) {
        const g = Pv.base(x); marge = Math.min(marge, Pv.dessus(x, z)[1] - y);
        // au-dessus de la ceinture de caisse : le flanc vitré à cette hauteur ; en dessous : la contre-porte
        const u = (y - g.yb) / Math.max(1e-3, g.H); cote = Math.min(cote, (u > 0 ? Pv.cote(x, Math.min(0.9, u))[2] : g.wb) - Math.abs(z));
      }
      // mesuré : toit à 10,2 cm (SUV) et 5,4 cm (citadine) au-dessus du point le plus proche, flanc à 22,9 cm et 14,2 cm ;
      // portée des bras 0,641 m (SUV) et 0,462 m (citadine) pour 0,65 m de bras
      expect(marge, 'toit ' + model).toBeGreaterThan(0.05); expect(cote, 'flanc ' + model).toBeGreaterThan(0.12);
      // tête : son sommet est le point le plus haut du buste
      const haut = Math.max(...buste(G[model].trim).map(v => v[1])); expect(haut).toBeCloseTo(r.tete[1] + r.dims[2], 3);
      for (const b of r.bras) {
        expect(b.portee, 'portée ' + model).toBeLessThanOrEqual(BRAS + AVANT_BRAS - 0.004);
        // la paume est sur la jante : à un rayon du centre du volant, dans son plan
        const dv = [b.G[0] - p.volant[0], b.G[1] - p.volant[1], b.G[2] - p.volant[2]]; expect(Math.hypot(...dv)).toBeCloseTo(p.rayon, 1);
        expect(Math.abs(dv[0] * Math.cos(p.pente) - dv[1] * Math.sin(p.pente))).toBeLessThan(0.005);
      }
    }
    // monoplace : le casque passe sous la couronne de l'arceau (son dessous est lu dans la géométrie) et devant l'appuie-tête
    const P = F1.trim.attributes.position, K = F1.trim.attributes.aPiece; let arceau = Infinity;
    for (let i = 0; i < P.count; i++) if (K.getX(i) < 0.5 && P.getY(i) > 0.85 && P.getX(i) > -0.35 && P.getX(i) < 0.42 && Math.abs(P.getZ(i)) > 0.1 && Math.abs(P.getZ(i)) < 0.32) arceau = Math.min(arceau, P.getY(i));
    expect(arceau).toBeGreaterThan(0.88); expect(arceau).toBeLessThan(0.95);
    const f = buste(F1.trim), r = reperes(POSTE_F1);
    // mesuré : dessus du casque à 0,861 m, dessous de la couronne à 0,896 m
    expect(arceau - Math.max(...f.map(v => v[1]))).toBeGreaterThan(0.03);
    expect(Math.min(...f.filter(v => v[1] > 0.7).map(v => v[0]))).toBeGreaterThan(-0.27);
    for (const b of r.bras) expect(b.portee).toBeLessThanOrEqual(BRAS + AVANT_BRAS - 0.004);
  });

  it('shader : le buste est replié sans conducteur ou dans une épave, coloré sinon ; la roue perdue ne lit plus que l\'état d\'épave', () => {
    const q = allure({ haut: 9, cheveux: 3, peau: 2, longs: false, courtes: true }), ql = allure({ haut: 2, cheveux: 1, peau: 0, longs: true, courtes: false });
    for (const partie of [PEAU, HAUT, CHEVEUX, MANCHE, LONGS, FIXE]) { expect(sommetConducteur(partie, 0, false)).toBeNull(); expect(sommetConducteur(partie, q, true)).toBeNull(); }
    expect(sommetConducteur(PEAU, q, false)).toBe(PEAUX[2]); expect(sommetConducteur(HAUT, q, false)).toBe(HAUTS[9]); expect(sommetConducteur(CHEVEUX, q, false)).toBe(TEINTES_CHEVEUX[3]);
    // manches courtes : l'avant-bras est de la couleur de la peau ; coupe courte : la nappe de cheveux longs reste repliée
    expect(sommetConducteur(MANCHE, q, false)).toBe(PEAUX[2]); expect(sommetConducteur(LONGS, q, false)).toBeNull();
    expect(sommetConducteur(MANCHE, ql, false)).toBe(HAUTS[2]); expect(sommetConducteur(LONGS, ql, false)).toBe(TEINTES_CHEVEUX[1]); expect(sommetConducteur(FIXE, ql, false)).toBe(-1);
    // B321 : le tronc d'un joueur garde le blouson de son sommet, celui d'un automobiliste prend son haut
    expect(sommetConducteur(TRONC, ql, false)).toBe(-1); expect(sommetConducteur(TRONC, q, false)).toBe(HAUTS[9]);
    const scene = new THREE.Scene(); buildFleet(scene, [0, 1, 2, 3], [0xffffff, 0xffffff, 0xffffff, 0xffffff]);
    const tous = scene.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
    const source = (m: THREE.Material) => { const sh = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} }; m.onBeforeCompile(sh as never, null as never); return sh.vertexShader; };
    const mat = (nom: string) => tous.map(o => o.material as THREE.Material).find(m => m.name === nom)!;
    for (const nom of ['voiture-garnitures', 't47-garnitures', 'f1-garnitures']) { const v = source(mat(nom));
      expect(v, nom).toContain('const vec3 C_HAUTS[ 16 ]'); expect(v).toContain('float cQ = floor( ( aBosse2.w + 0.5 ) / 16.0 );');
      // restes décalés d'un demi, comme les divisions : jamais d'indice égal à la taille de la table
      expect(v).toContain('C_PEAUX[ int( mod( floor( ( cV + 0.5 ) / 6.0 ) + 0.5, 5.0 ) ) ]'); expect(v).toContain('C_CHEVEUX[ int( mod( cV + 0.5, 6.0 ) ) ]'); expect(v).not.toMatch(/mod\( cV, |\), [25]\.0 \) [<+]/);
      expect(v).toContain('if ( cQ < 0.5 || mod( aBosse2.w, 2.0 ) > 0.5 ) transformed = vec3( 0.0, 0.5, 0.0 );');
      // les tables sont déclarées avant `main`, le pli vient après `begin_vertex`
      expect(v.indexOf('C_HAUTS[ 16 ]')).toBeLessThan(v.indexOf('void main')); expect(v.indexOf('float cQ')).toBeGreaterThan(v.indexOf('void main'));
    }
    // niveaux d'un seul tenant : les lignes du conducteur depuis T177 (pilote de la monoplace au niveau intermédiaire) ; peinture et vitres : aucune ; la roue perdue (T126) est lue sous 16
    const loin = source(tous.find(o => (o.geometry.index ?? o.geometry.attributes.position).count === G[0].far.attributes.position.count)!.material as THREE.Material);
    expect(loin).toContain('C_HAUTS'); expect(loin).toContain('floor( mod( aBosse2.w, 16.0 ) * 0.5 )');
    for (const nom of ['t38-peinture', 't38-vitres-voiture']) expect(source(mat(nom))).not.toContain('C_HAUTS');
  });

  it('flotte : le nombre du conducteur atteint les garnitures des deux niveaux proches, s\'efface dans une épave et quand on descend', () => {
    // 0 et 1 : voitures partagées ; 2 : monoplace ; 3 : voiture garée
    const scene = new THREE.Scene(), flotte = buildFleet(scene, [0, 1, 2, 0], [0xffffff, 0xffffff, 0xffffff, 0xffffff], 3, 3);
    const cam = new THREE.PerspectiveCamera(55, 844 / 390, 0.3, 900); cam.position.set(0, 1.6, 0); cam.lookAt(10, 0.8, 0); cam.updateMatrixWorld(true);
    const tous = scene.children.filter(o => (o as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
    const garn = (nom: string, sommets: number) => tous.find(o => (o.material as THREE.Material).name === nom && (o.geometry.index ?? o.geometry.attributes.position).count === sommets)!;
    const image = (pos: number[][]) => { pos.forEach(([x, y], i) => flotte.set(i, x, y, 0, 0)); scene.onBeforeRender(null as never, scene, cam, null as never, null as never, null as never); };
    const lu = (im: THREE.InstancedMesh, k = 0) => (im.userData.casse as THREE.InstancedInterleavedBuffer).array[k * 12 + 7];
    const q = allureJoueur(PLAYER_COLORS[1], 2), q2 = allureCirculation(3, 0);
    // SUV à 5 m (détaillé, première instance), citadine à 24 m (proche ordinaire : au-delà des 16 m du niveau détaillé), monoplace à 12 m, garée à 8 m
    const place = [[5, 0], [24, 2], [12, -3], [8, 3]];
    const hd = garn('t47-garnitures', G[0].trimHD.attributes.position.count), proche = garn('voiture-garnitures', G[1].trim.attributes.position.count);
    const f1 = tous.find(o => (o.material as THREE.Material).name === 'f1-garnitures' && (o.geometry.index ?? o.geometry.attributes.position).count === F1.trim.attributes.position.count)!;
    const garnitures = tous.filter(o => ['t47-garnitures', 'voiture-garnitures', 'f1-garnitures'].includes((o.material as THREE.Material).name));
    image(place); expect(flotte.lod(0)).toBe(3); expect(flotte.lod(1)).toBe(2);
    // personne nulle part au départ
    for (const im of garnitures) for (let k = 0; k < im.count; k++) expect(Math.floor(lu(im, k) / 16)).toBe(0);
    flotte.conduit(0, q); flotte.conduit(1, q2); flotte.conduit(2, q); image(place);
    expect(Math.floor(lu(hd) / 16)).toBe(q); expect(Math.floor(lu(proche) / 16)).toBe(q2); expect(Math.floor(lu(f1) / 16)).toBe(q);
    // la voiture garée n'a reçu personne : toutes les autres instances de garnitures restent à zéro
    let avec = 0, sans = 0; for (const im of garnitures) for (let k = 0; k < im.count; k++) if (Math.floor(lu(im, k) / 16) > 0) avec++; else sans++;
    expect(avec).toBe(3); expect(sans).toBe(1);
    // épave : plus personne, à l'image même ; l'état d'épave (T126) est intact
    flotte.boum(0, null, 2); flotte.degats(0, 0, 1); image(place); expect(Math.floor(lu(hd) / 16)).toBe(0); expect(lu(hd)).toBe(etatEpave(2, 0));
    // voiture remplacée par une neuve, toujours conduite : le conducteur revient
    flotte.boum(0, null, 0); flotte.degats(0, 0); image(place); expect(Math.floor(lu(hd) / 16)).toBe(q); expect(lu(hd) % 16).toBe(0);
    // on descend : plus personne dès l'image suivante
    flotte.conduit(0, 0); image(place); expect(lu(hd)).toBe(0);
    // la citadine s'éloigne au niveau intermédiaire : son buste n'y existe pas (vitrage opaque), le nombre voyage sans effet
    image([[5, 0], [50, 2], [12, -3], [8, 3]]); expect(flotte.lod(1)).toBe(1); expect(proche.count).toBe(0);
  });
});
