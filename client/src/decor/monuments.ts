// Monuments : obélisque, fontaines (eau, nappes, embruns), guérites et statues, balustrades des anciens fossés.
import { fenetrer, trierInstances } from './fenetre';
import * as THREE from 'three';
import { BALUSTRADES, groundAt, SLAB_H, STATICS } from '@shared/world';
import { basinMat, box, canvasTex, colored, lam, T, vcStone } from './outils';
import { pierreAuSoleil, pierreSansSoleil } from '../soleil';
import { CLE_ARCADES, hdMurShader } from '../hd';
import { portesAllumees } from './portes';
import { aoSol } from '../contact';
import { balusterPanels, balusterTexture, grimeMaterial, setSoot } from '../saison';
import { basinGeo, curtainGeo, curtainTexture, peindreNappe, fountainMetal, obeliskMetal, pavilionStatue, pedestalBox, pedestalTextures, TRES_LOIN, TRES_MARGE, waterGeo } from '../ornements';
import { hdMonu } from '../hd';
import { effacer } from './efface';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mouluresCarrees } from '../facades';
import { obeliskTexture, stoneShader } from '../pierre';
import type { Decor } from './contexte';

function waveNormals(): THREE.CanvasTexture {
  const N = 128, t = canvasTex(N, N, (g, w, h) => {
    const img = g.createImageData(w, h), H = (x: number, y: number) => Math.sin(x * 0.196 + y * 0.098) + 0.6 * Math.sin(x * 0.393 - y * 0.294 + 1.3) + 0.4 * Math.sin(-x * 0.147 + y * 0.589 + 2.1) + 0.3 * Math.sin(x * 0.785 + y * 0.687);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = H(x + 1, y) - H(x - 1, y), dy = H(x, y + 1) - H(x, y - 1), i = (y * w + x) * 4;
      img.data[i] = 128 + dx * 60; img.data[i + 1] = 128 + dy * 60; img.data[i + 2] = 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/** Obélisque : marches, piédestal, fût gravé, pyramidion doré. */
export function obelisque(d: Decor): void {
  const { add } = d;
  // --- Obélisque ---
  // Marches et plateforme de granit pâle, corniche grise, bande claire des appareils d'éclairage au pied du fût (T16 D-4)
  // (revue T7 : pierre de taille, appareil et teinte par bloc, dans le même draw call)
  vcStone.onBeforeCompile = sh => { stoneShader(sh, '1.0'); pierreAuSoleil(sh, false, 'relief'); }; vcStone.customProgramCacheKey = () => 'vcStone'; aoSol(vcStone);
  add(colored([[box(9.2, 0.5, 9.2, 0, 0.25, 0), 0xb4b0a6], [box(8, 0.5, 8, 0, 0.75, 0), 0xc2beb3], [box(4.6, 0.5, 4.6, 0, 5.45, 0), 0x9d9a94], [box(4.3, 0.12, 4.3, 0, 5.14, 0), 0x8a8782], [box(2.62, 0.2, 2.62, 0, 5.8, 0), 0xd8d6cf]]), vcStone);
  // Piédestal de granit gris : schémas de l'érection et inscriptions dorés (or métallique via le masque rugosité/métal)
  const ped = pedestalTextures();
  // T254 : pierre de nuit sur le piédestal (le seul programme de plus de la tâche)
  const pedM = new THREE.MeshStandardMaterial({ map: ped.map, roughnessMap: ped.orm, metalnessMap: ped.orm, roughness: 1, metalness: 1, envMapIntensity: 1.4 });
  pedM.onBeforeCompile = sh => pierreAuSoleil(sh, false, 'relief'); pedM.customProgramCacheKey = () => 't254-piedestal';
  const caches = [add(pedestalBox(4.1, 4.2), pedM, 0, 3.1, 0)];
  // fût de granit rose : signes abstraits en creux (ombre et arête claire peintes), cartouches, épaufrures et coulures (T7)
  // T254 : le fût prend la pierre de nuit (classe `aiguille`) sans programme de plus : même matériau Lambert à texture que
  // les arcades des palais, il en emprunte le crochet et la clé, avec une teinte de soleil neutre (le jour ne bouge pas)
  const futM = lam(0xffffff, { map: obeliskTexture() }); futM.onBeforeCompile = sh => { hdMurShader(sh, false); portesAllumees(sh, false); pierreSansSoleil(sh, 'aiguille'); }; futM.customProgramCacheKey = () => CLE_ARCADES;
  caches.push(add(new THREE.CylinderGeometry(1.08, 1.78, 22, 4, 1, true), futM, 0, 16.7, 0, Math.PI / 4));
  // Pyramidion et pointe dorés, grille basse noire à pointes et palmettes dorées : dans le maillage du métal du décor, donc ils
  // restent la nuit : le pyramidion sort du haut du sapin comme une flèche dorée, sous l'étoile
  d.metal.push(obeliskMetal());
  sapin = on => { for (const m of caches) m.visible = !on; };
}

let sapin: ((on: boolean) => void) | null = null;
/** Nuit du festival : le piédestal, le fût et le pyramidion s'effacent, le grand sapin (decor/festival.ts) prend leur place sur les marches. */
export const obelisqueNuit = (on: boolean) => sapin?.(on);
let gel: ((on: boolean) => void) | null = null;
/** Monde de Noël : l'eau des fontaines prise en glace, nappes et houle arrêtées. */
export const geler = (on: boolean) => gel?.(on);
let arcEnCiel: ((on: boolean) => void) | null = null;
/** Nuit du festival : l'eau des fontaines aux couleurs de l'arc-en-ciel (nappes rayées, bassins et embruns qui changent de teinte). */
export const eauNuit = (on: boolean) => arcEnCiel?.(on);
/** (B114, T115) L'eau des bassins : couleur, rugosité et part du reflet du ciel (`sol.test.ts`). */
export const EAU_BASSIN = { couleur: 0x44724f, rugosite: 0.24, reflet: 0.68 };

/** Fontaines : bassins, bronzes, eau, nappes et embruns animés. */
export function fontaines(d: Decor): void {
  const { scene, add, lodSet, env } = d;
  // --- Fontaines : bassin, vasques en bronze, eau réfléchissante, jets animés ---
  // T16 D-4 + T7 : figures de bronze brun-vert et dorures (un maillage par fontaine), mur à pilastres et urnes (T42), margelle mouillée,
  // eau sombre à double houle, nappes qui tombent des vasques et écume (un maillage pour les deux fontaines), embruns en points.
  const waves = waveNormals(); waves.repeat.set(3, 3);
  // T42 : eau verdâtre des photos (0x2c5658, puis 0x2d5a4a), reflet 1,5 → 1,1. B114 (T115) : de près l'eau se lisait encore en
  // mosaïque bleue, chaque facette de la houle renvoyant le ciel comme un miroir (rugosité 0,05). Rugosité 0,24 : le reflet est lu
  // dans un niveau flou de la carte d'environnement (même lecture, même coût), il baisse à 0,68 et l'eau est plus verte et plus claire.
  const water = new THREE.MeshStandardMaterial({ color: EAU_BASSIN.couleur,
    metalness: 0.05, roughness: EAU_BASSIN.rugosite, transparent: true, opacity: 0.9, normalMap: waves, normalScale: new THREE.Vector2(0.18, 0.18), envMap: env, envMapIntensity: EAU_BASSIN.reflet });
  // seconde lecture de la carte de houle, tournée et à une autre échelle : la répétition disparaît et l'eau semble bouger dans deux sens
  // T192 : le paquet d'une zone nomme ce matériau (bassins du jardin)
  water.name = 'eau-bassin';
  water.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
    'vec3 mapN = ( texture2D( normalMap, vNormalMapUv ).xyz + texture2D( normalMap, mat2( 0.8, -0.6, 0.6, 0.8 ) * vNormalMapUv * 1.7 + 0.31 ).xyz ) - 2.0; mapN.z = max( mapN.z, 0.4 );'); };
  const fountains = STATICS.filter(s => s.tag === 'fountain');
  const FS = (fountains[0] as { r: number }).r / 9.9;   // diamètre réel du bassin
  // mur du bassin : pierre de taille en cylindre autour de l'axe (blocs de 1 m d'arc, assises de 50 cm), même draw call (revue T7)
  basinMat.onBeforeCompile = sh => stoneShader(sh, '1.0', 'cyl', Math.round(9.9 * FS * Math.PI * 2), '', { local: true }); basinMat.userData.local = true;
  basinMat.customProgramCacheKey = () => 'basin'; aoSol(basinMat);
  const basin = basinGeo(FS), fMetal = fountainMetal(FS), fWater = waterGeo(FS), mouths: number[][] = [], curtains: THREE.BufferGeometry[] = [];
  for (const f of fountains) {
    d.fondre('fontaines-pierre', add(basin, basinMat, f.x, 0, -f.y)); add(fWater, water, f.x, 0, -f.y);
    for (const m of fMetal.mouths) { const l = Math.hypot(m.x, m.z); mouths.push([m.x + f.x, m.y, m.z - f.y, m.x / l, m.z / l]); }
    curtains.push(curtainGeo(FS).translate(f.x, 0, -f.y));
  }
  // figures sculptées de près (≤ 20 m du centre du bassin, ~10 m du bord), figures simples au-delà : toujours deux draw calls pour les deux fontaines (T7)
  lodSet(fMetal.near, fMetal.far, fountains.map(f => T(f.x, 0, -f.y, 0)), 20, undefined, undefined, { geo: fMetal.tres, R: TRES_LOIN, marge: TRES_MARGE });
  const fall = curtainTexture(); fall.name = 'nappe-fontaine';
  // T261 : nommé, le matériau des nappes sert au jet d'un bassin dans le paquet d'une zone (docs/domaines/zones.md)
  const nappeMat = new THREE.MeshBasicMaterial({ map: fall, color: 0xe4f0f2, transparent: true, depthWrite: false, side: THREE.DoubleSide }); nappeMat.name = 'nappe-eau';
  add(mergeGeometries(curtains)!, nappeMat);
  // Embruns : jet central, jets des poissons, brume au pied des nappes (un nuage de points, positions recalculées à chaque image)
  const PER = 12, MIST = 24, nSpray = fountains.length * (PER + MIST) + mouths.length * PER;
  const sprayPos = new Float32Array(nSpray * 3), sprayGeo = new THREE.BufferGeometry(); sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const sprayTex = canvasTex(32, 32, g => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.4, 'rgba(240,248,255,0.35)'); gr.addColorStop(1, 'rgba(240,248,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
  const spray = new THREE.Points(sprayGeo, new THREE.PointsMaterial({ map: sprayTex, color: 0xf2f8fb, size: 0.42, transparent: true, opacity: 0.8, depthWrite: false }));
  spray.frustumCulled = false; scene.add(spray);
  const libre = water.color.clone(), rugosite = water.roughness, opacite = water.opacity, houle = water.normalScale.x, nappes = d.scene.children[d.scene.children.indexOf(spray) - 1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>, nap = nappes.material.color.clone();
  gel = on => { spray.visible = !on; water.color.set(on ? 0x9fc6dc : libre); water.roughness = on ? 0.22 : rugosite; water.opacity = on ? 1 : opacite; water.normalScale.setScalar(on ? 0.05 : houle); nappes.material.color.set(on ? 0xb8dcf2 : nap); };
  // Nuit : aucun programme ni texture de plus. La nappe est repeinte rayée d'arc-en-ciel sur sa propre toile, l'eau garde sa
  // matière (seule sa lueur propre, `emissive`, toujours lue par le programme, change de teinte), les embruns leur couleur.
  const embruns = spray.material.color.clone(); let nuit = false;
  arcEnCiel = on => {
    if (on === nuit) return;
    nuit = on; peindreNappe(fall, on); nappes.material.color.set(on ? 0xffffff : nap);
    if (!on) { water.emissive.setScalar(0); spray.material.color.copy(embruns); fall.offset.x = 0; }
  };
  d.maj.push(t => {
    if (!spray.visible) return;   // gelées : ni houle, ni chute, ni embruns
    waves.offset.set(t * 0.05, t * 0.035); fall.offset.y = (t * 0.9) % 1;
    if (nuit) {   // les bandes tournent lentement autour des vasques ; bassins et embruns parcourent le cercle des teintes
      fall.offset.x = (t * 0.04) % 1;
      water.emissive.setHSL((t * 0.05) % 1, 1, 0.3); spray.material.color.setHSL((t * 0.05 + 0.5) % 1, 1, 0.72);
    }
    // Embruns : gouttes sur des paraboles, recyclées en boucle ; brume qui monte et s'étale au pied de la nappe basse
    let n = 0; const sp = (x: number, y: number, z: number) => { sprayPos[n++] = x; sprayPos[n++] = y; sprayPos[n++] = z; };
    for (const f of fountains) {
      for (let k = 0; k < PER; k++) { const u = (t * 0.55 + k / PER) % 1; sp(f.x + (k % 2 ? 0.25 : -0.25) * u, 7.95 + 5.2 * u * (1 - u) - u * 1.2, -f.y + (k % 3 - 1) * 0.25 * u); }
      for (let k = 0; k < MIST; k++) { const u = (t * 0.3 + k * 0.618) % 1, a = k * 2.4 + t * 0.05, rad = (4.75 + 0.5 * Math.sin(k * 7.1)) * FS + u * 0.5;
        sp(f.x + Math.cos(a) * rad, 0.9 + u * 0.9, -f.y + Math.sin(a) * rad); }
    }
    mouths.forEach(([x, y, z, ux, uz], j) => { for (let k = 0; k < PER; k++) { const u = (t * 0.7 + k / PER + j * 0.17) % 1, r = 1.1 * u;
      sp(x + ux * r, y + 1.2 * u * (1 - u) - (y - 0.82) * u * u, z + uz * r); } });
    sprayGeo.attributes.position.needsUpdate = true;
  });
}

/** T256 — guérite : hauteur (statue comprise) et demi-côtés de la boîte qui s'efface entre la caméra et le joueur (`efface.ts`). */
export const EFFACE_GUERITE: [number, [number, number]] = [9, [3.3, 3.3]];
/** Pavillons d'angle (guérites) et statues assises. */
export function guerites(d: Decor): void {
  const { inst, lodSet } = d;
  // --- Pavillons d'angle (guérites) et statues assises ---
  // T16 D-5 : portes blanches à losanges, petites fenêtres, médaillons ovales à couronne sur les flancs ; patine calculée dans le
  // shader (croûtes noires, coulures sous la corniche, mousse au socle). Lille et Strasbourg (nord-est et est) sont restaurées,
  // claires ; les six autres sont noircies. Un attribut instancié porte la salissure : toujours un seul draw call.
  const W8 = 0xeeece6, DK = 0x4a4a48, LZ = 0x9a9890, MED = 0xcac7bc, LAU = 0x8f8a6a;
  const pavParts: [THREE.BufferGeometry, number][] = [[mouluresCarrees([[3.7, 0], [3.7, 0.42], [3.55, 0.52], [3.45, 0.6], [3.3, 0.66]]), 0xb9b6ab], [box(6.6, 4.6, 6.6, 0, 2.9, 0), 0xd0cdc2], [box(5.2, 3.2, 0.1, 0, 2.9, 3.31), 0xb7b4a9], [box(5.2, 3.2, 0.1, 0, 2.9, -3.31), 0xb7b4a9],
    [box(0.1, 3.2, 5.2, 3.31, 2.9, 0), 0xb7b4a9], [box(0.1, 3.2, 5.2, -3.31, 2.9, 0), 0xb7b4a9], 
    // T48 : corniche moulurée (filet, quart-de-rond, larmier, doucine) au lieu d'une dalle
    [mouluresCarrees([[3.3, 5.08], [3.42, 5.14], [3.42, 5.22], [3.6, 5.38], [3.8, 5.42], [3.8, 5.62], [3.86, 5.66], [3.86, 5.72], [2.2, 5.72]]), 0xc3c0b5], [box(4.4, 0.8, 4.4, 0, 6.1, 0), 0xd0cdc2],
    // porte côté place : chambranle, battants blancs à panneaux losangés, imposte
    [box(0.08, 2.75, 1.75, 3.37, 1.97, 0), 0xada697], [box(0.06, 2.45, 1.4, 3.42, 1.83, 0), W8], [box(0.04, 0.5, 1.3, 3.44, 2.95, 0), DK],
    ...[-0.36, 0.36].flatMap(z => [1.2, 2.15].map((y): [THREE.BufferGeometry, number] => [new THREE.BoxGeometry(0.03, 0.42, 0.42).rotateX(Math.PI / 4).translate(3.46, y, z), LZ])),
    [box(0.03, 2.45, 0.04, 3.46, 1.83, 0), LZ],
    // petites fenêtres carrées sur la face arrière, médaillon ovale à couronne de laurier sur les flancs
    [box(0.05, 0.7, 0.7, -3.38, 3.4, -1.2), DK], [box(0.05, 0.7, 0.7, -3.38, 3.4, 1.2), DK],
    ...[-1, 1].flatMap((sz): [THREE.BufferGeometry, number][] => [[new THREE.CylinderGeometry(0.78, 0.78, 0.07, 14).rotateX(Math.PI / 2).scale(1, 1.3, 1).translate(0, 3.0, sz * 3.38), LAU],
      [new THREE.CylinderGeometry(0.58, 0.58, 0.1, 14).rotateX(Math.PI / 2).scale(1, 1.3, 1).translate(0, 3.0, sz * 3.4), MED]])];
  // T7 : bossages d'angle, bandeau et sous-face de corniche essayés puis retirés (≈ 3 % de temps d'image chacun sur la vue rapprochée,
  // le shader de patine les payait en surdessin).
  const pav = colored(pavParts);
  const pavS = STATICS.filter(s => s.tag === 'pavilion');
  const pavM = pavS.map(p => T(p.x, groundAt(p.x, p.y), -p.y, Math.atan2(-p.y, -p.x)));
  const restored = (x: number, y: number) => x > 0 && y > 60;                                 // Lille (67.5, 120.8) et Strasbourg (85.6, 86.8)
  pav.setAttribute('aSoot', new THREE.InstancedBufferAttribute(new Float32Array(pavS.flatMap((p, i) => [restored(p.x, p.y) ? 0.06 : 0.85 + 0.15 * Math.sin(i * 2.1), i * 3.7])), 2));
  // T256 : dos à une guérite, la caméra est derrière elle et n'en voyait qu'un mur. Elle s'efface, avec sa statue, quand l'axe
  // de visée la traverse (`efface.ts`) ; sur le matériau lui-même, les huit guérites le partagent : aucun programme de plus.
  // T52 : calcaire photo
  const pavMat = hdMonu(effacer(grimeMaterial({ vertexColors: true, flatShading: true }, [5.18, 5.68], 0.75, 'pav', 0.45), 0, EFFACE_GUERITE[0], EFFACE_GUERITE[1]));
  const guer = inst(pav, pavMat, pavM); guer.name = 'd5-guerites'; trierInstances(guer);   // T432 : avec la suie de chacune
  // figure assise drapée et couronnée sur bloc à feuillage : allégorie modelée à moins de 18 m (on la voit alors d'en bas, de près), figure simple au-delà (T7) ;
  // statues restaurées claires, les autres noircies (couleur d'instance)
  lodSet(() => pavilionStatue(true), pavilionStatue(), pavM, 18, pavS.map(p => new THREE.Color().setScalar(restored(p.x, p.y) ? 1.12 : 0.3)), [0, EFFACE_GUERITE[0], ...EFFACE_GUERITE[1]]);
  d.pavM = pavM;
}

/** Balustrades de pierre le long des anciens fossés. */
export function balustrades(d: Decor): void {
  const { add } = d;
  // --- Balustrades de pierre le long des anciens fossés ---
  // T16 D-5 : socle, dés carrés tous les ~2,6 m (et à chaque bout, y compris aux sections manquantes), balustres en vase sur deux
  // plans à alpha, couronnement mouluré ; coulures grises et lichen dans le shader ; celle de Strasbourg (est, restaurée en 1998) est propre.
  const balStone: THREE.BufferGeometry[] = [], balPanels: THREE.BufferGeometry[] = [];
  BALUSTRADES.forEach(([x, y, hw, hh], i) => {
    const ns = hh > hw, len = 2 * (ns ? hh : hw), ry = ns ? Math.PI / 2 : 0, soot = x > 80 && y > 10 && y < 90 ? 0.12 : 0.55 + 0.25 * Math.sin(i * 1.7), y0 = SLAB_H;
    const n = Math.max(1, Math.round(len / 2.6)), parts: [THREE.BufferGeometry, number][] = [[box(len + 0.3, 0.3 + y0, 0.6 + 0.3, 0, (0.3 + y0) / 2, 0), 0xc2c0b6],
      [box(len + 0.3, 0.16, 0.6 + 0.3, 0, 1.0 + y0, 0), 0xcbc9bf], [box(len + 0.1, 0.06, 0.66, 0, 0.9 + y0, 0), 0xd0cec4], [box(len, 0.06, 0.62, 0, 0.33 + y0, 0), 0xd0cec4]];
    for (let k = 0; k <= n; k++) parts.push([box(0.5, 0.62, 0.62, -len / 2 + 0.25 + (len - 0.5) * k / n, 0.61 + y0, 0), 0xd4d2c8]);
    const st = colored(parts).rotateY(ry).translate(x, 0, -y); balStone.push(setSoot(st, soot, i * 5.3));
    const pn = balusterPanels(len, 0.36 + y0, 0.87 + y0), cc = new Float32Array(pn.attributes.position.count * 3).fill(1);
    pn.setAttribute('color', new THREE.BufferAttribute(cc, 3)); balPanels.push(setSoot(pn.rotateY(ry).translate(x, 0, -y), soot, i * 5.3));
  });
  const pierre = add(mergeGeometries(balStone)!, hdMonu(grimeMaterial({ vertexColors: true, flatShading: true }, [0.92 + SLAB_H, 0.82 + SLAB_H], 0.3, 'bal'))); pierre.name = 'd5-balpierre'; fenetrer(pierre);   // T432
  add(mergeGeometries(balPanels)!, grimeMaterial({ vertexColors: true, map: balusterTexture(), alphaTest: 0.5, side: THREE.DoubleSide }, [0.92 + SLAB_H], 0.3, 'balp')).name = 'd5-balustres';
}

