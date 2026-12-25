// Nuit du passage secret (T64a, T64b) : la même place, une nuit de festival. Ciel noir étoilé avec la lune (elle prend la place du
// soleil : même direction, donc les ombres cuites restent justes), lueur du festival sur l'horizon, lasers qui montent de
// derrière les toits, réverbères allumés avec leur flaque de lumière au sol.
// Coût : rien au chargement pour qui ne trouve jamais la porte ; tout est construit au premier passage, par petits morceaux
// répartis sur la séquence de la porte (preparerNuit), avant le changement de monde.
// Aucun programme nouveau : la voûte de nuit a les réglages de celle du jour, les lasers et les flaques ceux de la lueur de la
// porte (decor/cabines.ts), les halos des lanternes ceux des projecteurs de la scène (decor/reverberes.ts) ; ces programmes-là
// sont préchauffés au chargement (T34). Le reste n'est que valeurs d'uniformes (lumières, brume, exposition, teintes).
// De nuit : +3 appels de dessin mesurés (lasers, flaques, lanternes) et 6 pour le festival (T64c, decor/festival.ts) ;
// aucune passe plein écran.
import { fenetrer } from './fenetre';
import * as THREE from 'three';
import { EDGE, groundAt, STATICS, WORLD } from '@shared/world';
import { eclat, LASER_L, LASERS, rayon } from '@shared/nuit';
import { TACHE_PAVE, tachePave } from '../contact';
import { basculerRenvois, OMBRE_JOUR, OMBRE_NUIT, OMBRE_SOL, pierreDeNuit, PIERRE_SOLEIL, PIERRE_SOLEIL_JOUR, REFLET_SOL_JOUR, SH, SOL_REFLET, SOL_SOLEIL, SOL_FONCE, SOL_FONCE2, SOL_SOLEIL_JOUR, SOL_VECU, solFonce, solVecu, T36, TONS } from '../soleil';
import { ECRAN, ECRAN_JOUR, ECRAN_NUIT } from '../ornements';
import { lointainNuit, type TeinteLoin } from '../lointain';
import { rng } from './outils';
import { glowTex, lanternes } from './reverberes';
import { domeParLignes } from './sud';
import { eclairerFeuillage } from './feuillage';
import { construireFestival, departAllumeurs, tempsAllumeurs, type Festival } from './festival';
import { eauNuit } from './monuments';
import { habitsFestival } from '../personnages/tenues';
import { DRONES, spectacle } from '@shared/drones';
import { abscisseAllumeur, ALLUMEURS, heureMeneur, poserFestival, procheRoute, surRoute } from '@shared/festival';
import { construireCube, poserCubeNuit } from './cube';
import type { Decor } from './contexte';
import { heureMur, MUR_TUILERIES } from './mur';
import { fenetresDeNuit, fenetresLoin } from './fenetres-nuit';
import { DECALQUES, decalquesLampes } from './lampes-pierre';
import { pharesDeNuit } from './phares';
import { carteSol, lampesDuSol, niveauLampe, rythmeSol, solCompte, solDeNuit } from './sol-nuit';

/** Réglages de la nuit (couleurs en hexadécimal sRGB). */
/** (T163) Lueur propre des pièces la nuit (`PIECE_LUEUR` le jour, `scene.ts`) : l'exposition de nuit est 0,29 fois celle du
 *  jour, la pièce n'y renvoyait presque rien et se confondait avec le sol. */
export const PIECE_LUEUR_NUIT = 1.5;
export const NUIT = {
  expo: TONS.expoNuit,                                   // exposition de nuit (0,42 × celle du jour d'avant T91, 1,08 ; la courbe de tons s'y règle)
  brume: 0x1f1830, pres: 40, loin: 620,                  // brume violette, raccord avec le bas du ciel de nuit ; la ville se perd plus tôt
  // Lisibilité (T64b, 22 déc.) : la lumière va sur les gens et le sol, pas dans l'exposition (ciel, brume, lanternes, lasers et
  // feux des voitures ne bougent pas). La lune éclaire le sol ; la lumière du festival, par en dessous, ne touche que les faces
  // verticales : passants, voitures, bordures et façades se détachent du sol bleu. D'abord 0x9fb6ff × 0,7 et 0x1e2a50 / 0x5a2c4e × 1,1
  // (sol et joueur à 14–17 % de la luminance du jour), puis × 0,95 et × 2,4 (18–22 %) : les passants restaient des silhouettes.
  lune: { c: 0xb4c6ff, i: 1.7 },                         // le soleil devient la lune : froide, plus faible que lui (2,7)
  hemi: { ciel: 0x2c3a70, sol: 0xd88068, i: 5.2 },       // ciel bleu nuit ; par en dessous, la lumière chaude du festival
  env: 0.16,                                             // × reflets du ciel (la carte d'environnement reste celle du jour)
  plat: 0.5,                                             // × matières sans éclairage (lumière du jour cuite dans leurs couleurs ; 0,2 puis 0,34)
  pano: 0x120f1c,                                        // toits peints de l'horizon (lointain.ts) : silhouettes
  seine: { profond: 0x04101a, clair: 0x0a2430, quai: 0x1e1a26, ville: [26, 20, 38] as [number, number, number] },
  chantier: [0.62, 0.8, 1.5] as [number, number, number],   // (T254) teinte des volumes de chantier sans éclairage : kaki le jour, bleu-gris la nuit
  flaque: { c: 0xffad5c, a: 0.6 },                       // flaque de lumière des réverbères (sodium chaud ; 0,3 puis 0,45 : le sol est plus clair)
  lanterne: { c: 0xffc27a, taille: 2.4 },
};

/** Lumières d'un monde (la nuit du festival, Noël) : tout ce que le décor du jour partage. */
export interface Lumieres { expo: number; brume: number; pres: number; loin: number; lune: { c: number; i: number }; hemi: { ciel: number; sol: number; i: number }; env: number; plat: number; pano: number; seine: { profond: number; clair: number; quai: number; ville: [number, number, number] }; ombre?: number[]; ecran?: number; piece?: number; lointain?: TeinteLoin; chantier?: [number, number, number] }
interface Etat { scene: THREE.Scene; renderer: THREE.WebGLRenderer; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight | null }
let etat: Etat | null = null;
let horloge = 0;
let base = 1;
let nuitActive = false;

// Le jour, retenu au premier appel (avant tout fondu)
let jour: { expo: number; brume: THREE.Color; pres: number; loin: number; sunC: THREE.Color; sunI: number; hemiC: THREE.Color; hemiS: THREE.Color; hemiI: number; envI: number; piece?: number } | null = null;
// Ce que les lumières de la scène n'atteignent pas (relevé une fois, au premier passage vers l'un des mondes)
let commun: {
  voute: THREE.Mesh | null; halo: THREE.Object3D | null; pano: THREE.MeshBasicMaterial | null; panoJour: THREE.Color; seine: THREE.ShaderMaterial | null; domeJour: THREE.Texture | null;
  reflets: [THREE.MeshStandardMaterial, number][]; plats: [THREE.MeshBasicMaterial, THREE.Color][]; seineJour: THREE.Color[];
} | null = null;
// La nuit, construite au premier passage
let vue: { ciel: THREE.Mesh; flaques: THREE.Mesh; lanternes: THREE.Points; domeNuit: THREE.Texture | null; festival: Festival } | null = null;

/** Horloge de la nuit (s) ; −1 de jour. */
export const heureNuit = () => nuitActive ? horloge : -1;

/** Exposition du monde courant (jour ou nuit), avant les fondus du passage. */
export const expoBase = () => base;

/** Pièce du décor : ne construit rien ; retient les lumières et l'horloge, et pose les lasers avant chaque rendu de nuit. */
export function nuit(d: Decor): void {
  const hemi = (d.scene.children.find(o => (o as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight | undefined) ?? null;
  etat = { scene: d.scene, renderer: d.renderer, sun: d.sun, hemi };
  d.maj.push(t => { horloge = t; });
  const prev = d.scene.onBeforeRender;
  d.scene.onBeforeRender = (rd, sc, camera, a, b, c) => { prev.call(d.scene, rd, sc, camera, a, b, c); if (nuitActive && vue) { rythmeSol(horloge); poserLasers(camera.position, horloge); vue.festival.maj(horloge, camera.position); allumerLampes(tempsAllumeurs(horloge)); } };
}

// --- Ciel de nuit : hémisphère du haut, 2048 × 512 comme celui du jour (ligne 0 au zénith, dernière ligne sur l'horizon) ---
// Dessiné par petits morceaux (un `yield` toutes les quelques dizaines de traits) : la construction se répartit sur les images
// du passage au lieu de geler l'écran (0,7 s d'un bloc sur un Mac, plus sur un téléphone).
function* dessinerCiel(g: CanvasRenderingContext2D, K: number): Generator<void, void> {
    const w = 1024, h = 256; g.scale(K, K);   // dessin en unités 1024 × 256, toile de 1024 K × 256 K
    const r = rng(64);
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#020309'); gr.addColorStop(0.5, '#050918'); gr.addColorStop(0.8, '#0c0f2a'); gr.addColorStop(0.93, '#181433'); gr.addColorStop(1, '#1f1830');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const tous = (x: number, f: (x: number) => void) => { for (const dx of [-w, 0, w]) f(x + dx); };
    // Lueur du festival sur l'horizon : de larges nappes roses, orangées et violettes, plus vives par endroits
    const lueurs = ['255,70,150', '255,140,60', '140,80,255', '255,60,90'];
    for (let k = 0; k < 16; k++) {
      if (k % 4 === 0) yield;
      const x = r() * w, rx = 70 + r() * 170, ry = 18 + r() * 34, a = 0.08 + r() * 0.13, c = lueurs[k % lueurs.length];
      tous(x, cx => { g.save(); g.translate(cx, h); g.scale(1, ry / rx); const lg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
        lg.addColorStop(0, `rgba(${c},${a})`); lg.addColorStop(1, `rgba(${c},0)`); g.fillStyle = lg; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore(); });
    }
    // Voie lactée : un grand cercle incliné de 62°, en nuées pâles et bandes sombres, seulement au-dessus de l'horizon
    const incl = Math.tan(62 * Math.PI / 180), phi = 1.1, haut = (e: number) => h * (1 - e / (Math.PI / 2));
    const gauss = () => (r() + r() + r() - 1.5) * 0.8;
    for (let k = 0; k < 900; k++) {
      if (k % 40 === 0) yield;
      const u = r(), e = Math.atan(incl * Math.sin(u * Math.PI * 2 - phi)) + gauss() * 0.13; if (e < 0.06) continue;
      const rad = (3 + r() * 9) * (k % 7 === 0 ? 1.6 : 1), sx = 1 / Math.max(0.2, Math.cos(e)), sombre = r() < 0.18;
      const c = sombre ? '0,0,4' : r() < 0.5 ? '170,180,255' : '220,200,255', a = sombre ? 0.05 : 0.022 + r() * 0.025;
      tous(u * w, cx => { g.save(); g.translate(cx, haut(e)); g.scale(sx, 1); const lg = g.createRadialGradient(0, 0, 0, 0, 0, rad);
        lg.addColorStop(0, `rgba(${c},${a})`); lg.addColorStop(1, `rgba(${c},0)`); g.fillStyle = lg; g.fillRect(-rad, -rad, rad * 2, rad * 2); g.restore(); });
    }
    // Étoiles : réparties également sur la voûte (sinus de l'élévation uniforme), étirées en largeur près du zénith pour rester
    // rondes une fois la toile enroulée ; éteintes près de l'horizon par la brume ; quelques-unes bleutées ou orangées
    const teintes = ['255,255,255', '255,255,255', '200,215,255', '255,225,190', '255,245,230'];
    for (let k = 0; k < 3000; k++) {
      if (k % 150 === 0) yield;
      const e = Math.asin(r()), x = r() * w, y = haut(e), m = Math.pow(r(), 3.2), ext = Math.min(1, Math.max(0, (e - 0.03) / 0.16));
      const t = 0.28 + m * 0.5, sx = t / Math.max(0.12, Math.cos(e)), a = (0.35 + 0.65 * m) * ext, c = teintes[k % teintes.length];
      if (a < 0.04) continue;
      tous(x, cx => { if (cx < -8 || cx > w + 8) return;
        g.fillStyle = `rgba(${c},${a})`; g.beginPath(); g.ellipse(cx, y, sx, t, 0, 0, Math.PI * 2); g.fill();
        if (m > 0.8) { const rad = t * 4, lg = g.createRadialGradient(cx, y, 0, cx, y, rad); lg.addColorStop(0, `rgba(${c},${0.22 * a})`); lg.addColorStop(1, `rgba(${c},0)`); g.fillStyle = lg; g.fillRect(cx - rad, y - rad, rad * 2, rad * 2); } });
    }
    yield;
    // Lune : là où le soleil est de jour (ombres cuites raccord), disque pâle, mers grisées, halo froid
    const el = Math.atan(1 / SH.k), lu = 0.064 * w, lv = haut(el);
    tous(lu, cx => {
      const hl = g.createRadialGradient(cx, lv, 0, cx, lv, 70); hl.addColorStop(0, 'rgba(180,200,255,0.32)'); hl.addColorStop(0.12, 'rgba(160,185,255,0.12)'); hl.addColorStop(1, 'rgba(150,170,255,0)');
      g.fillStyle = hl; g.fillRect(cx - 70, lv - 70, 140, 140);
      g.save(); g.translate(cx, lv); g.scale(1 / Math.cos(el), 1);
      g.fillStyle = '#eef1f8'; g.beginPath(); g.arc(0, 0, 5.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(150,158,178,0.55)';
      for (const [mx, my, mr] of [[-1.6, -1.2, 1.7], [1.4, -0.4, 1.3], [0.2, 1.8, 1.4], [-2.2, 1.4, 0.8], [2.4, 1.9, 0.7]]) { g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill(); }
      g.restore();
    });
}

// Une normale par sommet (inutilisée par la matière sans éclairage) : la géométrie de la lueur de la porte en a une, et sa
// présence entre dans la clé du programme (vertexNormals) ; sans elle, lasers et flaques compileraient un programme à eux
export function normalesPlates(geo: THREE.BufferGeometry): void {
  const n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a[i * 3 + 1] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(a, 3));
}

// --- Lasers : deux rubans par faisceau (cœur fin et lueur large), toujours tournés vers la caméra, posés avant chaque rendu ---
const RUBANS: [number, number, number][] = [[0.45, 3.2, 1], [2.6, 20, 0.16]];   // [largeur au pied, largeur en haut (m), intensité]
const SOMMETS = 4 * RUBANS.length;
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpD = new THREE.Vector3(), tmpS = new THREE.Vector3();
/** T390 : dessinés au bout du maillage des feux du festival (même matière additive, réécrit à chaque image) : pas d'appel de dessin à eux. */
function lasersGeo(): THREE.BufferGeometry {
  const n = LASERS.length, pos = new Float32Array(n * SOMMETS * 3), col = new Float32Array(n * SOMMETS * 4), idx: number[] = [];
  for (let i = 0; i < n; i++) for (let q = 0; q < RUBANS.length; q++) { const o = (i * RUBANS.length + q) * 4; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setIndex(idx); normalesPlates(geo);
  return geo;
}
// B234 : rien n'est créé à chaque image (ni objet rendu par `rayon`, ni fermeture, ni petit tableau)
const couleur = new THREE.Color(), RAYON = { dx: 0, dy: 0, dz: 0 };
function poserLasers(cam: THREE.Vector3, t: number): void {
  const { geo, debut } = vue!.festival.lasers, pos = geo.attributes.position.array as Float32Array, col = geo.attributes.color.array as Float32Array;
  for (let i = 0; i < LASERS.length; i++) {
    const l = LASERS[i], r = rayon(l, t, RAYON), k = eclat(i, t);
    tmpD.set(r.dx, r.dz, -r.dy); tmpA.set(l.x, 0, -l.y); tmpB.copy(tmpD).multiplyScalar(LASER_L).add(tmpA);
    couleur.setHex(l.c);
    for (let q = 0; q < RUBANS.length; q++) {
      const R = RUBANS[q], w0 = R[0], w1 = R[1], a = R[2], o = debut + (i * RUBANS.length + q) * 4;
      for (let s = 0; s < 4; s++) {
        const bout = s >= 2, P = bout ? tmpB : tmpA, w = (bout ? w1 : w0) / 2 * (s % 2 ? 1 : -1);
        tmpS.subVectors(P, cam).cross(tmpD).normalize().multiplyScalar(w).add(P);
        const ip = (o + s) * 3, ic = (o + s) * 4;
        pos[ip] = tmpS.x; pos[ip + 1] = tmpS.y; pos[ip + 2] = tmpS.z;
        col[ic] = couleur.r; col[ic + 1] = couleur.g; col[ic + 2] = couleur.b; col[ic + 3] = bout ? 0 : a * k;
      }
    }
  }
  geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
}

// --- Flaques de lumière au pied des réverbères : un disque par lampe, centre vif, bord éteint, posé sur le sol ---
/** (T254) Flaque de lumière d'un réverbère sur le mur des Tuileries : plan à 4,5 cm de la face du mur (x), devant les plaques d'ombre de la verdure (3 cm), entre le dessus du
 *  socle et le dessous du chaperon, rayon et force au centre. `surMur` : la lampe longe-t-elle le mur (à moins de `pres` m
 *  de sa face, hors de la grille du jardin) ? */
export const MUR_FLAQUE = { x: WORLD.halfW + 0.255, bas: MUR_TUILERIES.socle.h, haut: MUR_TUILERIES.haut - 0.3, r: 4.6, a: 0.42, pres: 3 };
export const surMur = (x: number, y: number) => x > WORLD.halfW + 0.3 - MUR_FLAQUE.pres && x < WORLD.halfW + 0.3 && Math.abs(y) > EDGE.gateHalf + 2.6 && Math.abs(y) < WORLD.halfH;
export function* flaquesMesh(ls: ReturnType<typeof lanternes>, teinte = NUIT.flaque, scene: THREE.Scene | null = null): Generator<void, THREE.Mesh> {
  const SEG = 16, pos: number[] = [], col: number[] = [], idx: number[] = [], debuts = new Int32Array(ls.length).fill(-1);
  couleur.setHex(teinte.c);
  const sol = (px: number, py: number) => groundAt(px, py) + 0.05;
  for (const [n, l] of ls.entries()) {
    if (n % 30 === 29) yield;
    if (l.r <= 0) continue;
    // T395 : la nuit du festival, le sol de la place se compte lui-même cette lampe (decor/sol-nuit.ts) ; l'éventail ne reste qu'aux lampes
    // du chemin, que les allumeurs allument, et à celles du bord, dont la flaque sort de la place
    if (scene && solCompte(l.x, -l.z, l.r) && !surChemin(l.x, -l.z)) continue;
    const x = l.x, y = -l.z, o = pos.length / 3; debuts[n] = o;
    pos.push(x, sol(x, y), -y); col.push(couleur.r, couleur.g, couleur.b, teinte.a);
    for (const [kr, ka] of [[0.45, 0.42], [1, 0]]) for (let s = 0; s < SEG; s++) {
      const a = s / SEG * Math.PI * 2, b = l.bord ?? Infinity, px = Math.max(-b, Math.min(b, x + Math.cos(a) * l.r * kr)), py = y + Math.sin(a) * l.r * kr;
      pos.push(px, sol(px, py), -py); col.push(couleur.r, couleur.g, couleur.b, teinte.a * ka);
    }
    for (let s = 0; s < SEG; s++) { const s1 = (s + 1) % SEG, a = o + 1 + s, b = o + 1 + s1, c = o + 1 + SEG + s, d = o + 1 + SEG + s1;
      idx.push(o, a, b, a, c, d, a, d, b); }   // sens direct vu d'en haut (face avant)
  }
  // T254 : la même flaque, debout sur le mur des Tuileries derrière chaque réverbère qui le longe (même maillage, aucun appel
  // de dessin de plus) : la pierre est chaude près d'une lampe et froide entre deux. Posée à 4,5 cm de la face : socle, pilastres
  // et chaperon, plus saillants, la coupent par la profondeur.
  for (const l of ls) {
    const y = -l.z; if (!surMur(l.x, y)) continue;
    const o = pos.length / 3, hc = Math.min(l.y - 1.3, MUR_FLAQUE.haut - 0.5), h = (v: number) => Math.min(MUR_FLAQUE.haut, Math.max(MUR_FLAQUE.bas, v));
    pos.push(MUR_FLAQUE.x, hc, -y); col.push(couleur.r, couleur.g, couleur.b, MUR_FLAQUE.a);
    for (const [kr, ka] of [[0.45, 0.45], [1, 0]]) for (let s = 0; s < SEG; s++) {
      const a = s / SEG * Math.PI * 2;
      pos.push(MUR_FLAQUE.x, h(hc + Math.sin(a) * MUR_FLAQUE.r * kr), -y + Math.cos(a) * MUR_FLAQUE.r * kr); col.push(couleur.r, couleur.g, couleur.b, MUR_FLAQUE.a * ka);
    }
    for (let s = 0; s < SEG; s++) { const s1 = (s + 1) % SEG, a = o + 1 + s, b = o + 1 + s1, c = o + 1 + SEG + s, d = o + 1 + SEG + s1;
      idx.push(o, a, b, a, c, d, a, d, b); }   // face avant vers la place (−x)
  }
  // T255 : dans le même maillage, la lumière des lampes sur la pierre voisine (`lampes-pierre.ts`) et les fenêtres allumées des
  // immeubles lointains et de la rue Royale (`fenetres-nuit.ts`)
  let pierre = 0, fenetres = 0;
  if (scene) { pierre = yield* decalquesLampes(scene, ls, [couleur.r, couleur.g, couleur.b], pos, col, idx); yield; fenetres = fenetresLoin(scene, pos, col, idx); yield; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); geo.setIndex(idx); normalesPlates(geo);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const m = new THREE.Mesh(geo, mat); m.name = 'nuit-flaques'; m.renderOrder = -0.6; m.visible = false; m.userData.t255 = { pierre, fenetres, parMaillage: { ...DECALQUES } };
  m.userData.debuts = debuts;   // premier sommet de la flaque de chaque lampe (−1 : sans flaque), pour les allumeurs
  return m;
}

// Les drones du dragon (T64c, shared/drones.ts) sont au bout du même nuage de points : même programme, aucun appel de dessin
// de plus ; éteints (noirs, donc invisibles en mélange additif) entre deux spectacles.
function lanternesPoints(ls: ReturnType<typeof lanternes>): THREE.Points {
  const n = ls.length + DRONES, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  pos.set(ls.flatMap(l => [l.x, l.y, l.z])); col.fill(1, 0, ls.length * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  // mêmes réglages que les lueurs des projecteurs (même programme) ; la couleur dépasse 1 pour compenser l'exposition basse
  const mat = new THREE.PointsMaterial({ map: glowTex, color: NUIT.lanterne.c, vertexColors: true, size: NUIT.lanterne.taille, sizeAttenuation: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
  mat.color.multiplyScalar(1.6);
  const p = new THREE.Points(geo, mat); p.name = 'nuit-lanternes'; p.visible = false; p.frustumCulled = false;   // le dragon vole loin des lampes
  return p;
}

const origine = new THREE.Vector3(0, 2, 0);
/** Relève, une fois, les matières que les lumières de la scène n'atteignent pas (par morceaux, comme le reste). */
export function* relever(): Generator<void, void> {
  if (commun) return;
  const { scene } = etat!, voute = (scene.getObjectByName('ciel') as THREE.Mesh | undefined) ?? null;
  const seineM = (scene.getObjectByName('t38-seine') as THREE.Mesh | undefined)?.material as THREE.ShaderMaterial | undefined;
  const panoM = (scene.getObjectByName('lointain-panorama') as THREE.Mesh | undefined)?.material as THREE.MeshBasicMaterial | undefined;
  // Matières qui ne suivent pas les lumières : reflets du ciel du jour (carte propre) et matières sans éclairage, opaques, tonalisées
  // (sauf le feuillage, `userData.eclaire` : il a ses propres uniformes de lumière, posés par basculerNuit)
  const reflets: [THREE.MeshStandardMaterial, number][] = [], plats: [THREE.MeshBasicMaterial, THREE.Color][] = [], vus = new Set<THREE.Material>();
  // parcours de la scène à la main (même ordre que traverse) pour rendre la main toutes les 150 objets
  const pile: THREE.Object3D[] = [scene];
  for (let n = 1; pile.length; n++) {
    if (n % 150 === 0) yield;
    const o = pile.pop()!; for (let i = o.children.length - 1; i >= 0; i--) pile.push(o.children[i]);
    const mats = (o as THREE.Mesh).material; if (!mats || o === voute || o.name.startsWith('nuit-') || o.name.startsWith('noel-')) continue;
    for (const m of Array.isArray(mats) ? mats : [mats]) {
      if (vus.has(m)) continue; vus.add(m);
      const s = m as THREE.MeshStandardMaterial; if (s.isMeshStandardMaterial && s.envMap) reflets.push([s, s.envMapIntensity]);
      const b = m as THREE.MeshBasicMaterial; if (b.isMeshBasicMaterial && !b.transparent && b.toneMapped && m !== panoM && !b.userData.eclaire) plats.push([b, b.color.clone()]);
    }
  }
  const seineJour = seineM ? [seineM.uniforms.uDeep.value.clone(), seineM.uniforms.uShallow.value.clone(), seineM.uniforms.uQuay.value.clone()] : [];
  commun = { voute, halo: scene.getObjectByName('halo-soleil') ?? null, pano: panoM ?? null, panoJour: panoM ? panoM.color.clone() : new THREE.Color(), seine: seineM ?? null, domeJour: seineM ? seineM.uniforms.tDome.value as THREE.Texture : null, reflets, plats, seineJour };
}

let chantier: Generator<void, void> | null = null;
/** Construction de la nuit, en étapes courtes (chaque `yield` rend la main) ; pose `vue` à la fin. */
function* construction(): Generator<void, void> {
  const { scene } = etat!, voute = (scene.getObjectByName('ciel') as THREE.Mesh | undefined) ?? null;
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 512;
  // toile tenue côté processeur : chaque trait est peint tout de suite, dans son morceau (une toile accélérée garde les traits en
  // attente et les peint tous d'un bloc à la première lecture : on retrouvait le gel d'une seconde)
  yield* dessinerCiel(cv.getContext('2d', { willReadFrequently: true })!, 2);
  yield;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;   // comme canvasTex
  tex.repeat.set(1, 2); tex.offset.set(0, -1);   // comme le ciel du jour : hémisphère du haut seulement
  const ciel = new THREE.Mesh(voute ? voute.geometry : new THREE.SphereGeometry(900, 24, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
  ciel.name = 'nuit-ciel'; ciel.visible = false;
  yield;
  const ls = lanternes();
  const flaques = yield* flaquesMesh(ls, NUIT.flaque, scene); yield;
  const lant = lanternesPoints(ls); yield;
  const cube = yield* construireCube(); yield;   // T64d : le cube suit le festival (montré, caché, animé avec lui), qui le dessine avec ses sculptures et ses feux (T390)
  const festival = yield* construireFestival(lant.geometry, ls.length, (lant.material as THREE.PointsMaterial).color, lasersGeo(), cube);   // T64c : voitures d'art, sculptures, manège de l'obélisque, drones
  for (const o of festival.objets) o.visible = false;
  yield;
  yield* relever();
  const seineM = commun!.seine;
  // reflet dans la Seine : calculé sur une copie réduite du ciel (512 × 128 suffit pour un dôme de 256 × 256, et la relecture des
  // pixels de la toile entière coûtait cher)
  let domeNuit: THREE.Texture | null = null;
  if (seineM) { const petit = document.createElement('canvas'); petit.width = 512; petit.height = 128;
    // le même ciel redessiné en petit (même tirage) : relire la grande toile pour la réduire coûtait 14 à 16 ms d'un bloc
    yield* dessinerCiel(petit.getContext('2d', { willReadFrequently: true })!, 0.5);
    domeNuit = yield* domeParLignes(new THREE.CanvasTexture(petit), NUIT.seine.ville); }
  scene.add(ciel, flaques, lant, ...festival.objets);   // en dernier : rien de la nuit n'est dans la scène avant d'être complet
  vue = { ciel, flaques, lanternes: lant, domeNuit, festival };
  lampesDuSol(ls); preparerLampes(ls, flaques, lant); fenetrer(flaques); yield;   // T391
  yield* carteSol(new Set(lampes.map(l => l.i)));
}

// Allumeurs (T64c) : les lampes du chemin de la procession restent éteintes (lueur et flaque) jusqu'au passage du meneur, puis
// restent allumées. Écrit seulement quand une lampe change d'état.
let lampes: { i: number; t: number; f: number; on: boolean }[] = [], lampesCol: THREE.BufferAttribute | null = null, flaquesCol: THREE.BufferAttribute | null = null, flaquesA = new Float32Array(0);
const SEG_FLAQUE = 16;
const surChemin = (x: number, y: number) => procheRoute(x, y).d < ALLUMEURS.portee;
function preparerLampes(ls: ReturnType<typeof lanternes>, flaques: THREE.Mesh, lant: THREE.Points): void {
  const debuts = flaques.userData.debuts as Int32Array;
  lampesCol = lant.geometry.attributes.color as THREE.BufferAttribute; flaquesCol = flaques.geometry.attributes.color as THREE.BufferAttribute;
  flaquesA = Float32Array.from(flaquesCol.array as Float32Array);
  lampes = [];
  ls.forEach((l, i) => { const p = procheRoute(l.x, -l.z); if (surChemin(l.x, -l.z)) lampes.push({ i, t: heureMeneur(p.s) + 0.6, f: debuts[i], on: true }); });
  allumerLampes(0);
}
function allumerLampes(tr: number): void {
  if (!lampesCol || !flaquesCol) return;
  let change = false; const lc = lampesCol.array as Float32Array, fc = flaquesCol.array as Float32Array;
  for (let k = 0; k < lampes.length; k++) {   // B234 : boucle simple, aucune allocation
    const l = lampes[k], on = tr >= l.t; if (on === l.on) continue;
    l.on = on; change = true; const v = on ? 1 : 0;
    lc[l.i * 3] = v; lc[l.i * 3 + 1] = v; lc[l.i * 3 + 2] = v; niveauLampe(l.i, v);
    if (l.f >= 0) for (let k = 0; k < 1 + 2 * SEG_FLAQUE; k++) { const a = (l.f + k) * 4 + 3; fc[a] = flaquesA[a] * v; }
  }
  if (change) { lampesCol.needsUpdate = true; flaquesCol.needsUpdate = true; }
}

/** Avance la construction de la nuit pendant au plus `budget` ms (un morceau commencé est fini). Vrai quand elle est prête.
 *  Appelé à chaque pas du passage (jeu/passage.ts) pendant que l'écran s'éteint. */
export function preparerNuit(budget: number): boolean {
  if (vue) return true;
  if (!etat) return false;
  chantier ??= construction();
  const t0 = performance.now();
  do { if (chantier.next().done) return true; } while (performance.now() - t0 < budget);
  return false;
}

/** Pose les lumières d'un monde (`L`), ou celles du jour (null) ; `dome` : ciel reflété dans la Seine. La scène doit avoir été relevée. */
export function eclairer(scene: THREE.Scene, renderer: THREE.WebGLRenderer, L: Lumieres | null, dome: THREE.Texture | null = null): void {
  etat ??= { scene, renderer, sun: scene.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight, hemi: null };
  const { sun, hemi } = etat, fog = scene.fog as THREE.Fog | null;
  jour ??= { expo: renderer.toneMappingExposure, brume: fog ? fog.color.clone() : new THREE.Color(), pres: fog?.near ?? 0, loin: fog?.far ?? 0,
    sunC: sun.color.clone(), sunI: sun.intensity, hemiC: hemi ? hemi.color.clone() : new THREE.Color(), hemiS: hemi ? hemi.groundColor.clone() : new THREE.Color(), hemiI: hemi?.intensity ?? 0, envI: scene.environmentIntensity };
  base = L ? L.expo : jour.expo;
  renderer.toneMappingExposure = base;
  if (fog) { fog.color.set(L ? L.brume : jour.brume); fog.near = L ? L.pres : jour.pres; fog.far = L ? L.loin : jour.loin; }
  sun.color.set(L ? L.lune.c : jour.sunC); sun.intensity = L ? L.lune.i : jour.sunI;
  // T81 : l'ombre unique du sol suit la lumière (la lune pèse moins que le soleil devant la lumière du ciel)
  OMBRE_SOL.value = L ? L.ombre ?? OMBRE_NUIT : OMBRE_JOUR; SOL_SOLEIL.value = L ? [1, 1, 1] : SOL_SOLEIL_JOUR; SOL_REFLET.value = L ? [2, 2, 2] : REFLET_SOL_JOUR; PIERRE_SOLEIL.value = L ? [1, 1, 1] : PIERRE_SOLEIL_JOUR; basculerRenvois(L === NUIT ? 'nuit' : L ? 'noel' : 'jour');
  // T254 : la pierre de nuit (chaude au pied, bleu-violet en haut) ne vaut que pour la nuit du festival
  pierreDeNuit(L === NUIT);
  // T291 : l'écart de ton du sol est creusé la nuit du festival seulement (la glace et la neige de Noël gardent le leur)
  // T295 : de jour le sol est assombri (`SOL_JOUR`) et son ombre relevée par `OMBRE_FONCE_JOUR` ; la tache n'a alors qu'une teinte
  SOL_VECU.value = solVecu(L === NUIT ? 'nuit' : L ? 'noel' : 'jour'); { const f = solFonce(!L); SOL_FONCE.value = f.a; SOL_FONCE2.value = f.b; } TACHE_PAVE.value = tachePave(!L);
  // T255 : fenêtres allumées des palais, la nuit du festival seulement
  fenetresDeNuit(L === NUIT);
  // T257 : phares et feux des voitures, leur lumière sur la chaussée (decor/phares.ts)
  pharesDeNuit(L === NUIT, scene);
  // T395 : le sol se compte lui-même les lampes, le festival et les phares (decor/sol-nuit.ts)
  solDeNuit(L === NUIT);
  // T92 : la toile de fond du concert s'éclaire elle-même davantage (sans cela, un trou noir derrière la chanteuse)
  ECRAN.value = L ? L.ecran ?? ECRAN_NUIT : ECRAN_JOUR;
  // T163 : les pièces, ternes la nuit depuis que leur lueur propre est faible (T159) ; hors du jour seulement, elle remonte
  { const pieces = scene.getObjectByName('pieces') as THREE.Mesh | undefined, mp = pieces?.material as THREE.MeshStandardMaterial | undefined;
    if (mp) { jour.piece ??= mp.emissiveIntensity; mp.emissiveIntensity = L ? L.piece ?? PIECE_LUEUR_NUIT : jour.piece; } }
  lointainNuit(L !== null, L?.lointain); heureMur(L === NUIT ? 'nuit' : L ? 'noel' : 'jour');
  if (hemi) { hemi.color.set(L ? L.hemi.ciel : jour.hemiC); hemi.groundColor.set(L ? L.hemi.sol : jour.hemiS); hemi.intensity = L ? L.hemi.i : jour.hemiI; }
  scene.environmentIntensity = L ? T36.env * L.env : jour.envI;   // T91 : la nuit garde sa part de reflets, réglée sur le jour de T36
  // feuillage (T80) : éclairé par sommet hors des lumières de la scène, il reçoit le rapport de chacune à sa valeur du jour
  const rap = (c: THREE.Color, i: number, c0: THREE.Color, i0: number) => new THREE.Color(c.r * i / (c0.r * i0), c.g * i / (c0.g * i0), c.b * i / (c0.b * i0));
  if (hemi) eclairerFeuillage(rap(sun.color, sun.intensity, jour.sunC, jour.sunI), rap(hemi.color, hemi.intensity, jour.hemiC, jour.hemiI), rap(hemi.groundColor, hemi.intensity, jour.hemiS, jour.hemiI), L === NUIT, L === null);
  if (!commun) return;
  const v = commun;
  if (v.voute) v.voute.visible = !L; if (v.halo) v.halo.visible = !L;
  for (const [m, i] of v.reflets) m.envMapIntensity = L ? i * L.env : i;
  // T254 : les volumes de chantier et de fermeture (car, camionnette, blocs), sans éclairage, prennent en plus la teinte du monde
  for (const [m, c] of v.plats) { m.color.copy(c).multiplyScalar(L ? L.plat : 1); if (L?.chantier && m.userData.chantier) m.color.multiply(couleur.setRGB(L.chantier[0], L.chantier[1], L.chantier[2]));
    // T257 : teinte propre d'une matière sans éclairage, la nuit du festival seulement (pelouses des jardins ouest)
    if (L === NUIT && m.userData.teinteNuit) m.color.multiply(couleur.fromArray(m.userData.teinteNuit as number[])); }
  if (v.pano) { if (L) v.pano.color.set(L.pano); else v.pano.color.copy(v.panoJour); }
  if (v.seine) { const u = v.seine.uniforms; u.tDome.value = L ? dome : v.domeJour;
    if (L) { u.uDeep.value.set(L.seine.profond); u.uShallow.value.set(L.seine.clair); u.uQuay.value.set(L.seine.quai); }
    else { u.uDeep.value.copy(v.seineJour[0]); u.uShallow.value.copy(v.seineJour[1]); u.uQuay.value.copy(v.seineJour[2]); } }
}

/** Passe la place de jour (false) ou de nuit (true). Le premier passage de nuit construit le ciel, les lasers et les lumières. */
export function basculerNuit(scene: THREE.Scene, renderer: THREE.WebGLRenderer, n: boolean): void {
  if (n && !vue) { etat ??= { scene, renderer, sun: scene.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight, hemi: null }; preparerNuit(Infinity); }   // filet : normalement déjà prête, construite pendant le passage
  nuitActive = n;
  eclairer(scene, renderer, n ? NUIT : null, vue?.domeNuit ?? null);
  if (!vue) return;
  const v = vue;
  v.ciel.visible = n; (v.ciel.material as THREE.MeshBasicMaterial).color.setScalar(1 / base);   // la voûte de nuit compense l'exposition : étoiles nettes
  v.flaques.visible = v.lanternes.visible = n;
  for (const o of v.festival.objets) o.visible = n;
  // les pièces du festival sont solides de nuit seulement (joueur, promeneurs, voitures, ballon)
  poserFestival(n);
  poserCubeNuit(n);   // T64d : le cube arc-en-ciel, solide de nuit seulement
  eauNuit(n);   // l'eau des fontaines aux couleurs de l'arc-en-ciel (decor/monuments.ts)
  habitsFestival(n);   // tenues de festival pour les passants et les foules (personnages/tenues.ts)
  if (n) { departAllumeurs(horloge); v.festival.maj(horloge); poserLasers(origine, horloge); allumerLampes(tempsAllumeurs(horloge)); }   // une première pose ; ensuite avant chaque rendu
}

/** Pour les tests : ce qui est construit et allumé. */
export function etatNuit(): { construite: boolean; nuit: boolean; lasers: number; lanternes: number; flaques: number; expo: number; solides: number; horloge: number; dragon: boolean; meneur: number[]; lampesEteintes: number; lampesRoute: number } {
  const m = surRoute(abscisseAllumeur(0, tempsAllumeurs(horloge)));
  return { construite: !!vue, nuit: nuitActive, horloge, meneur: [+m.x.toFixed(1), +m.y.toFixed(1)], lampesEteintes: lampes.filter(l => !l.on).length, lampesRoute: lampes.length, solides: STATICS.filter(c => c.tag === 'festival').length, lasers: vue ? LASERS.length : 0, lanternes: vue ? vue.lanternes.geometry.attributes.position.count - DRONES : 0, dragon: !!vue && nuitActive && spectacle(horloge).actif,
    flaques: vue ? vue.flaques.geometry.index!.count / 6 : 0, expo: +base.toFixed(3) };
}
