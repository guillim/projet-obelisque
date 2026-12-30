// Palais nord (T7, T38, T48) : textures des façades, arcades et loggia, relief proche par paliers avec hystérésis, rue Royale, drapeaux.
import { fenetrer, trierInstances } from './fenetre';
import * as THREE from 'three';
import { ROYALE_MURS } from '@shared/zones';
import { ROYALE_HAUT, ROYALE_LOIN_DOS, ROYALE_LOIN_EST, ROYALE_PIERRE, ROYALE_REBOND, ROYALE_RENVOI } from '../lointain';
import { EDGE, WORLD } from '@shared/world';
import { box, canvasTex, colored, cyl, G, lam, Part, speckle, T, texBox, vcFlatP, vcSmoothP } from './outils';
import { OSM_REF } from '@shared/map-data';
import { aoSol } from '../contact';
import { arcadesMur, corniche, futColonne, LOG_COLS, LOGGIA, loggiaMur, loggiaPlan, logX, ombreGalerie, ombreLoggia, ombreNue, ombrer, PORTE, reliefPierre } from '../facades';
import { MASSE_JOUR, OMBRE_DU_JOUR, OMBRE_FACADE, OMBRE_FONCE, OMBRE_FONCE_JOUR, OMBRE_JOUR, SOL_SOLEIL_DU_JOUR, ombreMur, ombreSurSol, PIERRE_SOLEIL_JOUR, pierreAuSoleil, renvoyer, SH, SOL_SOLEIL_JOUR, suivreRenvois, type Monde } from '../soleil';
import { flags } from '../saison';
import { FENETRES, fenetreShader, lueurMasque, poserFen, poserFenPavillon } from './fenetres-nuit';
import { ATLAS, peindreAtlas, peindrePorte, PORTES, portesAllumees, portesPres, soubassement, surAtlas } from './portes';
import { appareil, bois, coulure, MENUISERIE, peindreBois, peindreCarreaux, VITRE_LEVEE, VITRE_REFLET, vitrageShader, type Vis } from './vitrages';
import { CLE_ARCADES, hdInscrire, hdMurShader } from '../hd';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LANTERNON, lanternonGeo } from './lanternon';
import { frontonParts } from './fronton';
import type { Decor } from './contexte';

const STONE = '#dfdcd3';
function stoneBase(g: G, w: number, h: number, color = STONE, seed = 2): void { g.fillStyle = color; g.fillRect(0, 0, w, h); speckle(g, w, h, w * h / 60, 0.035, seed); }

const css = (hex: number) => '#' + hex.toString(16).padStart(6, '0');
/** Ombre cuite (T84) : multiplie ce qui est peint par la part de lumière `k` (linéaire), d'un seul remplissage pour que deux
 *  ombres qui se recouvrent ne foncent pas deux fois. */
function ombre(g: G, k: [number, number, number], chemin: () => void): void {
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = css(ombrer(0xffffff, k)); g.beginPath(); chemin(); g.fill(); g.restore();
}
/** T322 : texture dont les ombres portent la lumière renvoyée du jour : repeinte sur son canevas aux changements de monde (dans le
 *  noir du passage), au lieu d'une seconde texture. `lecteurs` : les textures clonées d'elle que les matériaux lisent (même image). */
const lecteurs = new Map<THREE.Texture, THREE.Texture[]>();
function peinteParMonde(w: number, h: number, peindre: (g: G, w: number, h: number, monde: Monde) => void): THREE.CanvasTexture {
  const t = canvasTex(w, h, (g, l, k) => peindre(g, l, k, 'jour')); lecteurs.set(t, [t]);
  suivreRenvois(monde => { const g = (t.image as HTMLCanvasElement).getContext('2d')!; g.clearRect(0, 0, w, h); peindre(g, w, h, monde); for (const l of lecteurs.get(t)!) l.needsUpdate = true; });
  return t;
}
/** T322 : couleurs de sommets cuites avec cette même lumière : `cuire(monde)`, la même géométrie d'un autre monde, n'est
 *  construite qu'à la première visite ; seul son attribut de couleur sert. */
function suivreCouleurs(g: THREE.BufferGeometry, cuire: (monde: Monde) => THREE.BufferGeometry): THREE.BufferGeometry {
  const de: Partial<Record<Monde, THREE.BufferGeometry['attributes'][string]>> = { jour: g.attributes.color };
  suivreRenvois(m => { g.setAttribute('color', de[m] ??= cuire(m).attributes.color); }); return g;
}
// Une travée du soubassement : bossages et arcade en plein cintre. T84 : ombre de la pile (à gauche, le soleil vient de l'ouest) et du
// bandeau sur le mur ; derrière l'arcade, la galerie à l'ombre, sa porte à imposte et sa lanterne (mêmes cotes que le relief proche).
// T438 : quatre travées (pierre de taille, coulures et porte différentes) et, dessous, les huit portes de `portes.ts`.
function arcadeTexture(): THREE.CanvasTexture {
  const t = peinteParMonde(ATLAS.w, ATLAS.h, (g, _w, _h, monde) => {
    const [w, h] = ATLAS.travee;
    for (let v = 0; v < 4; v++) { g.save(); g.translate(v * w, 0); g.beginPath(); g.rect(0, 0, w, h); g.clip(); traveeArcade(g, w, h, v, monde); g.restore(); }
    peindreAtlas(g, monde);
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}
function traveeArcade(g: G, w: number, h: number, v: number, monde: Monde): void {
    const PIERRE = 0xd9d4cb, sx = w / (96 / 17), sy = h / 7, Y = (y: number) => h - y * sy;
    stoneBase(g, w, h, css(PIERRE), 2 + v);
    // T95 : refends horizontaux fins et gris (ils étaient bruns et larges de 6,5 cm) ; T438 : creusés, un ton par bloc
    appareil(g, w, h, sx, sy, 40 + v, 0.5, 0.6);
    // coulures sous le bandeau et l'arc : l'eau sale suit toujours les mêmes chemins
    for (let k = 0; k < 5; k++) { const x = alea(v * 9 + k * 5.3) * w; coulure(g, x, 4, 7 + 12 * alea(v + k), 60 + 110 * alea(v * 3 + k * 2), 0.16 + 0.1 * alea(k + v * 2)); }
    // pile (0,9 × 0,5 m, à cheval sur le bord de la travée, saillie de 0,43 m) et bandeau de l'entresol (saillie de 0,3 m)
    ombre(g, ombreNue(monde), () => { g.rect(0, 0, (0.45 + 0.43 * OMBRE_FACADE.est) * sx, h); g.rect(0, 0, w, (0.025 + 0.3 * OMBRE_FACADE.bas) * sy); });
    const ax = w / 2, aw = 70, top = 96, arche = () => { g.beginPath(); g.moveTo(ax - aw, h); g.lineTo(ax - aw, top + aw * 0.2); g.arc(ax, top + aw * 0.2, aw, Math.PI, 0); g.lineTo(ax + aw, h); g.closePath(); };
    // fond de la galerie, à l'ombre : le même appareil, sous la lumière renvoyée par la place
    g.save(); arche(); g.clip(); g.fillStyle = css(0xe3e0d8); g.fillRect(0, 0, w, h); appareil(g, w, h, sx, sy, 60 + v, 0.5);
    const ins = g.createLinearGradient(0, Y(6.14), 0, h);
    for (const q of [0, 0.5, 1]) ins.addColorStop(q, css(ombrer(0xffffff, ombreGalerie(6.14 * (1 - q), monde))));
    g.globalCompositeOperation = 'multiply'; g.fillStyle = ins; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
    const { hw, cadre } = PORTE, yh = Y(PORTE.h), porte = (e: number) => { g.beginPath(); g.moveTo(ax - (hw + e) * sx, h); g.lineTo(ax - (hw + e) * sx, yh); g.arc(ax, yh, (hw + e) * sx, Math.PI, 0); g.lineTo(ax + (hw + e) * sx, h); g.closePath(); g.fill(); };
    // chambranle : ombre portée, moulure claire, filet creux
    const G0 = ombreGalerie(1, monde), k = (c: number, f: number) => css(ombrer(c, [G0[0] * f, G0[1] * f, G0[2] * f]));
    g.fillStyle = k(0xa39c8e, 0.8); porte(cadre + 0.05); g.fillStyle = k(0xf4f1ea, 1.06); porte(cadre + 0.02); g.fillStyle = k(0xb9b2a4, 0.85); porte(cadre * 0.45); g.fillStyle = k(0xebe8e0, 1); porte(cadre * 0.32);
    g.save(); g.translate(ax, h); g.scale(sx, -sy); peindrePorte(g, v * 2, monde); g.restore();
    g.restore();
    arche(); g.strokeStyle = '#eae6de'; g.lineWidth = 7; g.stroke();
    const ao = g.createLinearGradient(0, h - 50, 0, h); ao.addColorStop(0, monde === 'jour' ? 'rgba(46,36,26,0)' : 'rgba(40,25,40,0)'); ao.addColorStop(1, monde === 'jour' ? 'rgba(46,36,26,0.38)' : 'rgba(40,25,40,0.45)');
    g.fillStyle = ao; g.fillRect(0, h - 50, w, 50);
}

// Vitres de la rue Royale : métal lisse du masque ORM, dont la teinte peinte est la réflectance (T38, T95). Celles des palais nord sont
// noires dans la texture : leur reflet et la pièce derrière sont calculés (`vitrages.ts`, T438) ; seuls les voilages y sont peints.
const VITRE = '#59544f', VITRE_CIEL = '#aaa49c', VOILAGE = '#b6b8ba', NOIR = '#090a0b';
type Rect = [number, number, number, number];
// T111 (B101, B236) : quatre variantes de travée, peintes côte à côte dans la texture de la loggia, dans celle des pavillons et dans
// leur masque commun ; chaque travée de la loggia en lit une, à l'endroit ou en miroir (`LOG_SUITE`, facades.ts). Par variante :
// les voilages et le store, en pixels de la travée, derrière la vitre (T438). 0 : voilages tirés, un jour de 30 cm au milieu ; 1 : baie nue,
// store à mi-hauteur de la mezzanine ; 2 : un seul pan tiré d'un côté ; 3 : deux pans écartés (la travée unique de T95).
const VARIANTES: { mats: Rect[] }[] = [
  { mats: [[84, 250, 37, 210], [135, 250, 37, 210]] },
  { mats: [[89, 70, 78, 46]] },
  { mats: [[84, 250, 30, 210]] },
  { mats: [[84, 250, 17, 150], [155, 250, 17, 150]] }];
const alea = (n: number) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

// vitres de la travée de l'étage noble [x, y, largeur, hauteur] en pixels de sa texture : mezzanine et grande baie
const LOGGIA_GLASS: Rect[] = [[89, 70, 78, 110], [84, 250, 88, 210]];
/** Rectangles d'une travée reportés dans chacune des variantes de la texture (256 px par variante). */
const parVariante = (de: (v: number) => Rect[]): Rect[] => VARIANTES.flatMap((_, v) => de(v).map(([x, y, w, h]): Rect => [x + v * 256, y, w, h]));
/** Une travée de l'étage noble : pierre de taille, haute fenêtre et mezzanine à menuiserie épaisse, coulures sous les appuis. */
function travee(g: G, x0: number, w: number, h: number, seed: number, pierre: string, variante: number): void {
  const { mats } = VARIANTES[variante], sx = 256 / 5.385, sy = h / (LOGGIA.haut - LOGGIA.bas);
  g.save(); g.translate(x0, 0); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  stoneBase(g, w, h, pierre, seed); appareil(g, w, h, sx, sy, seed);
  for (const [x, y, ww, hh] of LOGGIA_GLASS) for (let k = 0; k < 4; k++) coulure(g, k < 2 ? x - 14 + k * (ww + 18) : x + alea(seed + k * 3 + y) * ww, y + hh + 6, 6 + 7 * alea(seed * 2 + k), 26 + 60 * alea(seed + k * 7 + y), 0.2 + 0.12 * alea(k + seed));
  for (let k = 0; k < 3; k++) coulure(g, alea(seed * 5 + k * 2.3) * w, 8, 10 + 12 * alea(seed + k), 40 + 90 * alea(seed * 3 + k), 0.16);
  for (const f of LOGGIA_GLASS) {
    const [x, y, ww, hh] = f, grande = hh > 150;
    // chambranle peint : ombre portée à droite et dessous, arête claire, filet creux contre la fenêtre
    g.fillStyle = 'rgba(52,44,36,0.3)'; g.fillRect(x - 8, y - 6, ww + 21, hh + 15); g.fillStyle = '#efece4'; g.fillRect(x - 10, y - 10, ww + 20, hh + 15); g.fillStyle = 'rgba(92,82,68,0.55)'; g.fillRect(x - 3, y - 3, ww + 6, hh + 6);
    if (grande) { g.fillStyle = '#e7e4dc'; g.beginPath(); g.moveTo(w / 2 - ww / 2 - 16, y - 9); g.lineTo(w / 2, y - 34); g.lineTo(w / 2 + ww / 2 + 16, y - 9); g.closePath(); g.fill(); }
    g.fillStyle = NOIR; g.fillRect(x, y, ww, hh);
    for (const [rx, ry, rw, rh] of mats.filter(([, ry]) => ry >= y && ry < y + hh)) { g.fillStyle = VOILAGE; g.fillRect(rx, ry, rw, rh);   // voilage : plis et ourlet
      for (let px = rx; px < rx + rw; px += 9) { const d = g.createLinearGradient(px, 0, px + 9, 0); d.addColorStop(0, 'rgba(58,56,62,0.42)'); d.addColorStop(0.45, 'rgba(255,255,255,0.12)'); d.addColorStop(1, 'rgba(58,56,62,0.42)'); g.fillStyle = d; g.fillRect(px, ry, Math.min(9, rx + rw - px), rh); }
      g.fillStyle = 'rgba(50,48,54,0.3)'; g.fillRect(rx, ry + rh - 4, rw, 4); }
    // menuiserie : bois clair, chant à l'ombre en haut et à gauche, liseré éclairé en bas
    for (const [bx, by, bw, bh] of bois(f)) { g.fillStyle = MENUISERIE.teinte; g.fillRect(bx, by, bw, bh); g.fillStyle = 'rgba(48,42,36,0.42)'; if (bw > bh) g.fillRect(bx, by + bh - 1.2, bw, 1.2); else g.fillRect(bx + bw - 1.4, by, 1.4, bh); }
    // tableau de pierre en retrait : son ombre sur le haut et le côté de la fenêtre
    const o = g.createLinearGradient(0, y, 0, y + 20); o.addColorStop(0, 'rgba(20,17,15,0.75)'); o.addColorStop(1, 'rgba(20,17,15,0)'); g.fillStyle = o; g.fillRect(x, y, ww, 20);
    const q = g.createLinearGradient(x, 0, x + 10, 0); q.addColorStop(0, 'rgba(20,17,15,0.6)'); q.addColorStop(1, 'rgba(20,17,15,0)'); g.fillStyle = q; g.fillRect(x, y, 10, hh);
  }
  g.fillStyle = 'rgba(60,45,30,0.35)'; g.fillRect(0, 468, w, 6); g.fillRect(0, 0, w, 10);
  g.restore();
}
/** Mur du fond de la loggia (T84) : le calcaire pâle des colonnes, tout entier à l'ombre de l'entablement (l'ombre unique ramenée
 *  au mur, un peu plus sombre vers le plafond). Les vitres, noires ici, la calculent elles-mêmes (`vitrages.ts`). */
function loggiaTexture(): THREE.CanvasTexture {
  const t = peinteParMonde(256 * VARIANTES.length, 512, (g, w, h, monde) => {
    VARIANTES.forEach((_, v) => travee(g, v * 256, 256, h, 4 + (3 - v) * 5, '#eae7df', v));
    const d = g.createLinearGradient(0, 0, 0, h);
    for (const q of [0, 0.15, 0.5, 1]) d.addColorStop(q, css(ombrer(0xffffff, ombreLoggia(LOGGIA.haut - q * (LOGGIA.haut - LOGGIA.bas), monde))));
    g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = d; g.fillRect(0, 0, w, h); g.restore();
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}
/** Mur d'un pavillon d'about (T84) : trois travées de face (14 m) qui reçoivent l'ombre de leur portique (quatre colonnes à 0,9 m
 *  du mur, entablement en ressaut de 2,7 m dont l'ombre descend en biais depuis l'angle ouest), puis une travée nue pour les flancs. */
function pavillonTexture(): THREE.CanvasTexture {
  return peinteParMonde(1024, 512, (g, _w, h, monde) => {
    for (let k = 0; k < 4; k++) travee(g, k * 256, 256, h, 5 + k, '#dbd7ce', k);
    const sx = 768 / 14, sy = h / (LOGGIA.haut - LOGGIA.bas), X = (x: number) => (x + 7) * sx, Y = (y: number) => (LOGGIA.haut - y) * sy, { est, bas } = OMBRE_FACADE;
    const y1 = LOGGIA.plafond - 0.6 * bas, y2 = LOGGIA.plafond - 2.7 * bas;
    g.save(); g.beginPath(); g.rect(0, 0, 768, h); g.clip();
    ombre(g, ombreNue(monde), () => {
      g.moveTo(X(-7), 0); g.lineTo(X(7), 0); g.lineTo(X(7), Y(y2)); g.lineTo(X(-7.2 + 2.7 * est), Y(y2)); g.lineTo(X(-7.2 + 0.6 * est), Y(y1)); g.lineTo(X(-7), Y(y1)); g.closePath();
      for (const c of [-5.4, -1.8, 1.8, 5.4]) g.rect(X(c + 0.9 * est - 0.67), 0, 1.34 * sx, h);
    });
    g.restore();
  });
}

// Immeubles de rapport le long de la rue : rangées de fenêtres, balcons filants, combles.
function streetTexture(): THREE.CanvasTexture {
  const t = canvasTex(256, 512, (g, w, h) => {
    stoneBase(g, w, h, '#dedad2', 9);
    g.fillStyle = '#6a6e80'; g.fillRect(0, 0, w, 70);                                               // comble en zinc
    for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) {
      const x = 36 + i * 128, y = 96 + j * 82, hh = j === 4 ? 64 : 58;
      g.fillStyle = j === 4 ? '#2a2630' : alea(i * 13 + j * 5 + 2) < 0.2 ? VITRE_CIEL : VITRE; g.fillRect(x, y, 56, hh);
      g.fillStyle = 'rgba(255,230,170,0.06)'; g.fillRect(x, y, 24, hh);
      g.strokeStyle = '#eeece5'; g.lineWidth = 4; g.strokeRect(x - 3, y - 3, 62, hh + 6);
    }
    g.fillStyle = '#2b2730'; for (const y of [176, 422]) g.fillRect(0, y, w, 5);                     // balcons
    g.fillStyle = 'rgba(70,55,35,0.35)'; g.fillRect(0, 70, w, 6);
  });
  t.wrapS = THREE.RepeatWrapping; return t;
}

// Carte ORM (vert = rugosité, bleu = métal) : la pierre est mate, les vitres sont lisses et réfléchissantes.
// T255 : le canal rouge, libre, porte ce que chaque point d'une fenêtre laisse passer de la lumière du dedans (`lueurMasque`) ;
// additionné : vert et bleu ne bougent pas, et rien ne le lit le jour.
function glassMask(w: number, h: number, rects: Rect[], lueur?: Rect[]): THREE.CanvasTexture {
  const t = canvasTex(w, h, g => { g.fillStyle = 'rgb(0,235,0)'; g.fillRect(0, 0, w, h);
    // T438 : `lueur` (les voilages) : fenêtres des palais, un verre par carreau et le bois entre eux ; sinon une seule vitre
    if (lueur) peindreCarreaux(g, rects); else { g.fillStyle = 'rgb(0,26,235)'; for (const [x, y, ww, hh] of rects) g.fillRect(x, y, ww, hh); return; }
    g.save(); g.globalCompositeOperation = 'lighter'; for (const [x, y, ww, hh, r] of lueurMasque(rects, lueur)) { g.fillStyle = `rgb(${r},0,0)`; g.fillRect(x, y, ww, hh); } g.restore();
    peindreBois(g, rects); }, false);
  t.wrapS = THREE.RepeatWrapping; return t;
}
const STREET_GLASS: Rect[] = [0, 1, 2, 3, 4].flatMap(j => [0, 1].map((i): Rect => [36 + i * 128, 96 + j * 82, 56, j === 4 ? 64 : 58]));

// Encadrements en relief des fenêtres de l'étage noble (T7), calés sur les travées peintes de la loggia (13 travées sur 70 m, mur à z = +4
// dans le repère du palais) : appuis, corniches et frontons triangulaires des grandes baies. Ils avancent de
// 15 à 30 cm : la vitre peinte se lit en retrait et les faces de côté prennent l'ombrage. Mezzanine laissée peinte
// (chambranles, consoles et cadres de mezzanine retirés pour le coût d'image ; l'encadrement peint suffit).
function windowFrames(monde: Monde = 'jour'): Part[] {
  const P: Part[] = [], F = 0xe9e5dd, FO = ombrer(F, ombreLoggia(13.7, monde)), Z = 4;
  // T438 : pointe en haut (elle était tournée d'un quart de tour : on ne voyait qu'un trait en biais), base au nu de la corniche
  const pediment = new THREE.CylinderGeometry(1, 1, 0.3, 3, 1).rotateX(-Math.PI / 2);
  for (let i = 0; i < 13; i++) {
    const x = logX(i);
    const y0 = 8.28, y1 = 13.45, w = 1.85;   // grande baie peinte (la mezzanine reste peinte)
    // T84 : à l'ombre de l'entablement, comme le mur peint qui les porte
    P.push([box(w + 0.6, 0.14, 0.3, x, y0 - 0.08, Z + 0.15), ombrer(F, ombreLoggia(8.2, monde))], [box(w + 0.5, 0.16, 0.24, x, y1 + 0.16, Z + 0.12), FO],
      [pediment.clone().scale((w / 2 + 0.25) / 0.866, 0.42, 1).translate(x, y1 + 0.45, Z + 0.14), FO]);
  }
  // archivoltes des 17 arcades du soubassement (façade à z = +10), clé saillante
  for (let i = 0; i < 17; i++) {
    const x = -48 + (i + 0.5) * 96 / 17;
    P.push([new THREE.TorusGeometry(1.62, 0.1, 2, 8, Math.PI).scale(1, 1, 0.8).translate(x, 4.59, 10.04), 0xe9e5dd], [box(0.36, 0.5, 0.2, x, 6.3, 10.08), 0xe9e5dd]);
  }
  return P;
}


  const glazed = (map: THREE.CanvasTexture, mask: THREE.CanvasTexture, n: number, nc = n, vis: Vis | null = null) => { const m = mask.clone(); m.repeat.x = n; m.needsUpdate = true;
    const t = map.clone(); t.repeat.x = nc; t.needsUpdate = true; lecteurs.get(map)?.push(t); const mat = new THREE.MeshStandardMaterial({ map: t, roughnessMap: m, metalnessMap: m, roughness: 1, metalness: 1 });
    // T38 : le reflet du ciel n'est renforcé que sur les vitres (métal du masque) ; la pierre garde l'éclairage d'ambiance de la scène
    // et la normale des vitres est relevée vers le ciel : vues de loin, à l'horizontale, elles renverraient sinon la bande d'horizon
    // de la carte (façades, arbres) au lieu du bleu ; l'astuce ne coûte qu'une addition par pixel de façade.
    // T438 : les palais nord passent par `vitrages.ts` (même programme ; `vis` nul : ce calcul-ci)
    mat.onBeforeCompile = sh => { vitrageShader(sh, vis, [VITRE_LEVEE, VITRE_REFLET]); hdMurShader(sh, true); fenetreShader(sh); };
    mat.customProgramCacheKey = () => 'vitres'; mat.name = 't38-vitres'; return hdInscrire(mat, 'mur'); };
  const rep = (t: THREE.CanvasTexture, n: number) => { const c = t.clone(); c.repeat.x = n; c.needsUpdate = true; lecteurs.get(t)?.push(c); return c; };

/** Décalage de la suite des variantes de travée pour le palais ouest (T111) : les deux loggias ne montrent pas la même suite. */
const DEC_OUEST = 5;
/** Plan de façade et axe des palais nord (repère du rendu). */
/** Rue Royale (T191) : hauteur où s'arrête, sur les façades de l'est, l'ombre des immeubles de l'ouest (faîte à 28,5 m, 30,5 m plus
 *  à l'ouest, soleil de `SH` : 28,5 − 30,5 / 1,564). La zone la calcule colonne par colonne (tools/map/zones_royale.py). */
export const ROYALE_OMBRE = 9;
const zF = -OSM_REF.north.facadeY, PAL = (OSM_REF.north.eastPalace[0] + OSM_REF.north.eastPalace[1]) / 2;

/** T438 : ce que les vitres ont devant elles (pas des colonnes et recul derrière leur axe, dessous de l'entablement) et derrière (pièces). */
const VIS: Record<'loggia' | 'pavillon', Vis> = {
  loggia: { axe: PAL, centre: 0, col: [5.5, 5], piece: 5.5, plafond: [LOGGIA.plafond, 6.8], flanc: 0 },
  pavillon: { axe: PAL, centre: 41, col: [3.6, 0.9], piece: 14 / 3, plafond: [LOGGIA.plafond, 2.7], flanc: zF - 3.2 },
};

export type PalaisMat = { tex: Record<'arcade' | 'loggia' | 'wall' | 'street', THREE.CanvasTexture>; orm: Record<'loggia' | 'street', THREE.CanvasTexture>; slate: THREE.MeshLambertMaterial };

/** Textures et matériaux des palais créés tôt, à leur rang d'avant T59d (le tri du rendu suit `material.id`). */
export function materiauxPalais(d: Decor): void {
  const tex = { arcade: arcadeTexture(), loggia: loggiaTexture(), wall: pavillonTexture(), street: streetTexture() };
  const orm = { loggia: glassMask(256 * VARIANTES.length, 512, parVariante(() => LOGGIA_GLASS), parVariante(v => VARIANTES[v].mats)), street: glassMask(256, 512, STREET_GLASS) };
  const slate = lam(0x596074);
  // T435 : la pente du comble est ici un front droit, où la neige de `neige.ts` ne tient pas : à Noël l'ardoise elle-même en est à demi couverte
  suivreRenvois(m => { slate.color.setHex(m === 'noel' ? 0xa9b6d0 : 0x596074); });
  d.pal = { tex, orm, slate };
}

/** Palais nord : soubassement à arcades, colonnade, relief proche par paliers (T48), rue Royale. */
/** T260 : hauteur de la tuile des rues (24 m, un étage tous les 82 px sur 512) que les murs lointains de la rue Royale sautent au sud du carrefour. */
export const ROYALE_SAUT = 24 * 82 / 512;

/** Indices de la colonne de `palais` à un pan sur deux : fût (14 pans de 3 étages, `futColonne`), les deux dés entiers, échine (14 pans). Sommets `n`, non partagés. */
export function colonneLegere(n: number): number[] {
  const l: number[] = [], fin = n - 14 * 6, pan = (o: number, pas: number, droite: readonly boolean[]) => { for (let k = 0; k < 14; k += 2) for (let c = 0; c < 6; c++) l.push(o + (droite[c] ? k + 1 : k) * pas + c); };
  for (let v = 0; v < 3; v++) pan(v * 6, 18, [false, false, true, false, true, true]);
  for (let k = 14 * 18; k < fin; k++) l.push(k);
  pan(fin, 6, [false, false, true, false, true, true]); return l;
}
export function palais(d: Decor): void {
  const { add, inst, lods } = d;
  const { tex, orm, slate } = d.pal;
  // --- Palais nord : soubassement à arcades, colonnade, pavillons à fronton, balustrade, comble ---
  const RUE = EDGE.royaleHalf;   // demi-largeur de la rue Royale
  // T84 : l'entablement avance de 1,8 m devant l'axe des colonnes (loggia et portiques des pavillons) : son ombre est cuite sur le
  // haut des fûts (`futColonne`) et sur les chapiteaux. Fût et échine sans disques : les triangles des deux anneaux de la ligne d'ombre
  const colonne = (monde: Monde) => mergeGeometries([futColonne(0xeae7df, LOGGIA.plafond - 7.2, 1.8, monde), colored([[box(1.75, 0.6, 1.75, 0, 0.3, 0), 0xdfdcd3], [box(1.7, 0.7, 1.7, 0, 12.15, 0), ombrer(0xe5e1d9, ombreNue(monde))],
    [new THREE.CylinderGeometry(0.8, 0.62, 0.4, 14, 1, true).translate(0, 11.6, 0), ombrer(0xdfdcd3, ombreNue(monde))]])])!, colGeo = suivreCouleurs(colonne('jour'), colonne);
  // T48 : faces lointaines (une par palais) et proches (les deux palais dans un seul draw call par matériau) des arcades et de la loggia
  const arcM = hdInscrire(lam(0xffffff, { map: rep(tex.arcade, 1) }), 'mur'); arcM.onBeforeCompile = sh => { hdMurShader(sh, false); portesAllumees(sh); }; arcM.customProgramCacheKey = () => CLE_ARCADES;
  const vitM = glazed(tex.loggia, orm.loggia, 1, 1, VIS.loggia), arcLoin: THREE.Mesh[] = [], logLoin: THREE.Mesh[] = [];
  const cols: THREE.Matrix4[] = [];
  // T84 : mur d'un pavillon d'about : la face (trois travées et l'ombre de son portique, u de 0 à 0,75) et les deux flancs (trois fois
  // la travée nue, u de 0,75 à 1) ; ni dos, ni dessus, ni dessous (cachés)
  const pavGeo = (() => { const g = new THREE.BufferGeometry(), p: number[] = [], n: number[] = [], uv: number[] = [];
    const q = (a: number[], b: number[], nn: number[], u0: number, u1: number) => { const c = [b[0], 6.3, b[2]], e = [a[0], 6.3, a[2]];
      p.push(...a, ...b, ...c, ...a, ...c, ...e); for (let k = 0; k < 6; k++) n.push(...nn); uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1); };
    q([-7, -6.3, 10.2], [7, -6.3, 10.2], [0, 0, 1], 0, 0.75);
    for (let k = 0; k < 3; k++) { const z0 = 10.2 - k * 6.8, z1 = z0 - 6.8; q([7, -6.3, z0], [7, -6.3, z1], [1, 0, 0], 0.75, 1); q([-7, -6.3, z1], [-7, -6.3, z0], [-1, 0, 0], 0.75, 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; })();
  const pavM = glazed(tex.wall, orm.loggia, 1, 1, VIS.pavillon);
  for (const sx of [-1, 1]) {
    const cx = sx * PAL;
    arcLoin.push(d.fondre('palais-arcades', add(soubassement(PORTES[sx < 0 ? 'ouest' : 'est']), arcM, cx, 0, zF)));
    // étage noble en retrait : seule la face avant se voit (côtés dans les pavillons d'about, dessus sous le toit) ; un plan au lieu d'une
    // boîte évite de rastériser ses autres faces avec le matériau vitré, plus cher (T7, compense le relief des fenêtres)
    // T111 : un quad par travée, chacun sur sa variante de la texture ; le palais ouest lit la suite décalée de cinq travées
    logLoin.push(d.fondre('palais-loggias', add(loggiaPlan(sx < 0 ? DEC_OUEST : 0, FENETRES[sx < 0 ? 'ouest' : 'est'].loggia), vitM, cx, 0, zF)));
    // T84 : au-dessus des quatre colonnes de chaque pavillon d'about, l'entablement fait ressaut (2,1 m) et porte le fronton : un
    // portique, dont l'ombre tombe sur le mur du pavillon (`pavillonTexture`) ; les frontons sont dans ce maillage (4 draw calls de moins)
    // T159 : fronton debout (`fronton.ts`), posé sur la corniche du portique (21,85 m), tympan dans le plan de la frise (12,9), toit
    // jusqu'à la face du comble (6)
    const entablement = (monde: Monde) => colored([[box(97, 1.9, 21.6, 0, 20.5, 0), 0xe7e4dc], [box(97.6, 0.5, 22.4, 0, 21.6, 0), 0xd9d5cd], [box(96, 0.35, 20.6, 0, 7.15, 0), 0xd5d1c8],
      [corniche(97.6, 21.0).translate(0, 0, 10.8), 0xe7e4dc],
      ...[-41, 41].flatMap((ex): Part[] => [[box(14.4, 1.9, 2.1, ex, 20.5, 11.85), 0xe7e4dc], [box(15, 0.5, 2.5, ex, 21.6, 12.35), 0xd9d5cd], ...frontonParts(ex, 21.85, 12.9, 6, monde)])]), entab = entablement('jour');
    // T123 : horloge du comble de la Marine (palais est), dans le même maillage
    const horloge = (e: THREE.BufferGeometry) => sx > 0 ? mergeGeometries([e, lanternonGeo().translate(LANTERNON.x - cx, LANTERNON.y, LANTERNON.z - zF + 10)])! : e;
    d.fondre('palais-pierre', add(suivreCouleurs(horloge(entab), m => horloge(entablement(m))), vcFlatP, cx, 0, zF - 10));   // T48 : corniche moulurée sur la frise
    d.fondre('palais-toits', add(new THREE.BoxGeometry(90, 4, 14), slate, cx, 23.6, zF - 11));
    for (const ex of [-41, 41]) {
      d.fondre('palais-pavillons', add(poserFenPavillon(pavGeo.clone(), FENETRES[sx < 0 ? 'ouest' : 'est'].pavillons[ex < 0 ? 0 : 1]), pavM, cx + ex, 13.3, zF - 10));
      for (let k = -1.5; k <= 1.5; k++) cols.push(T(cx + ex + k * 3.6, 7.2, zF + 1.1));
    }
    for (let x = -30.25; x <= 30.25; x += 5.5) cols.push(T(cx + x, 7.2, zF - 1.0));
  }
  trierInstances(inst(colGeo, vcSmoothP, cols));   // T391
  // T432 : au-delà de 90 m de la façade, un pan sur deux du fût et de l'échine (7 cm d'écart au plus, un pixel en fait 12 à 17)
  { const n = colGeo.attributes.position.count, tout = Array.from({ length: n }, (_, k) => k), leger = colonneLegere(n); colGeo.setIndex([...tout, ...leger]); colGeo.setDrawRange(0, n); let loin = false;
    lods.push((_px, py) => { const v = OSM_REF.north.facadeY - py; loin = v > 90 + (loin ? -2.5 : 2.5); colGeo.setDrawRange(loin ? n : 0, loin ? leger.length : n); }); }
  // T271 : flanc du palais ouest sur la rue Royale, dos au soleil : la rue ensoleillée d'en face l'éclaire comme les murs qui le
  // prolongent (`ROYALE_RENVOI`). Mêmes faces que l'arcade et le pavillon, reposées 2 cm devant, sur les mêmes programmes. L'entablement
  // et les corniches gardent leur ombre froide : ils sont vus sur le ciel.
  const versRue = (g: THREE.BufferGeometry, x: number, y: number, z: number) => { const s = g.index ? g.toNonIndexed() : g.clone(), n = s.attributes.normal, garde: number[] = [];
    for (let i = 0; i < n.count; i += 3) if (n.getX(i) > 0.9) garde.push(i, i + 1, i + 2);
    s.setIndex(garde); const r = s.toNonIndexed(); r.clearGroups(); return r.translate(x + 0.02, y, z); };
  const flancBas = renvoyer(hdInscrire(lam(0xffffff, { map: rep(tex.arcade, 1) }), 'mur'), [1.12, 1.05, 0.94], ROYALE_RENVOI), flancHaut = renvoyer(glazed(tex.wall, orm.loggia, 1, 1, VIS.pavillon), [1.12, 1.05, 0.94], ROYALE_RENVOI);
  flancHaut.name = 't38-vitres-flanc';
  flancBas.onBeforeCompile = arcM.onBeforeCompile; flancBas.customProgramCacheKey = arcM.customProgramCacheKey;
  add(versRue(soubassement(PORTES.ouest), -PAL, 0, zF), flancBas).name = 'royale-flanc-bas';
  add(versRue(poserFenPavillon(pavGeo.clone(), FENETRES.ouest.pavillons[1]), 0, 0, 0), flancHaut, -PAL + 41, 13.3, zF - 10).name = 'royale-flanc-haut';
  // Encadrements de fenêtres, frontons et archivoltes (T7) : un maillage pour les deux palais, montré seulement quand le joueur est à
  // moins de 45 m du plan de façade ; au-delà, la façade plate d'avant (le relief ne s'y lit plus). 1 draw call de près, 0 de loin.
  // T48 : de près, la boîte des arcades sans sa face avant (ni dessous), remplacée par la face percée et les fonds des arcades ;
  // le mur de la loggia percé et ses vitres en retrait. Un maillage pour les deux palais chacun.
  const ps = [-1, 1].map(sx => sx * PAL);
  const arcPres = add(mergeGeometries(ps.map(cx => { const S = PORTES[cx < 0 ? 'ouest' : 'est']; return mergeGeometries([soubassement(S, false), surAtlas(arcadesMur(), S), portesPres(S)])!.translate(cx, 0, zF); }))!, arcM); arcPres.name = 't48-arcades';
  const logPres = add(mergeGeometries(ps.map(cx => loggiaMur(cx < 0 ? DEC_OUEST : 0, FENETRES[cx < 0 ? 'ouest' : 'est'].loggia).translate(cx, 0, zF)))!, vitM); logPres.name = 't48-loggia';
  // T48 : pierre du relief proche dans le même maillage, rangée par distance de bascule décroissante et coupée par `drawRange` (sans
  // draw call de plus) : encadrements T7, embrasures et fonds des arcades, balcons des pavillons (45 m) | tableaux et chambranles des
  // fenêtres percées (30 m, avec le mur percé de la loggia). Hystérésis de 2,5 m sur chaque bascule : un pas d'avant en arrière ne fait
  // rien clignoter.
  const relief = (monde: Monde) => ps.map(cx => { const r = reliefPierre(LOG_COLS, 34, [-41, 41], monde);
    for (const g of [r.arcades, r.fenetres, r.balustres]) g.translate(cx, 0, zF); return r; });
  const morceaux = (R: ReturnType<typeof relief>, monde: Monde) => [[...ps.map(cx => colored(windowFrames(monde)).translate(cx, 0, zF - 10)), ...R.map(r => r.arcades)], R.map(r => r.fenetres)];
  const rel = relief('jour'), parts = morceaux(rel, 'jour');
  const nA = parts[0].reduce((n, g) => n + g.attributes.position.count, 0), HYST = 2.5; let in45 = false, in30 = false;
  const frames = add(suivreCouleurs(mergeGeometries(parts.flat())!, m => mergeGeometries(morceaux(relief(m), m).flat())!), vcFlatP);
  frames.renderOrder = -1;   // dessinés avant la loggia vitrée : le test de profondeur lui épargne les pixels qu'ils couvrent
  frames.name = 't48-relief'; fenetrer(frames, [nA]);   // T432
  // Balustrades à part : elles montent du sol de la loggia en 3 m de marche (de 25 à 22 m du plan de façade : hauteur × montée dans le
  // vertex shader) au lieu de surgir d'un coup ; à 30 m elles coûtaient 6,6 % d'image sur la vue marine-biais. +1 draw call de près.
  const montee = { value: 0 }, balM = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  balM.onBeforeCompile = sh => { pierreAuSoleil(sh); sh.uniforms.uMontee = montee; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uMontee;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed.y = 7.33 + ( transformed.y - 7.33 ) * uMontee;'); };
  balM.customProgramCacheKey = () => 't48-montee';
  // (sans le calcaire photo T52 : sur des balustres de 12 cm il ne se lit pas à la caméra du jeu et coûtait une lecture par pixel)
  const balMesh = add(mergeGeometries(rel.map(r => r.balustres))!, aoSol(balM));
  balMesh.name = 't48-balustres'; balMesh.renderOrder = -1; balMesh.userData.montee = montee; fenetrer(balMesh, [], 7.33);
  lods.push((_px, py) => { const d = OSM_REF.north.facadeY - py;
    in45 = d < 45 + (in45 ? HYST : 0); in30 = d < 30 + (in30 ? HYST : 0);
    frames.visible = arcPres.visible = in45; for (const m of arcLoin) m.visible = !in45;
    logPres.visible = in30; for (const m of logLoin) m.visible = !in30;
    frames.geometry.setDrawRange(0, in30 ? Infinity : nA);
    montee.value = Math.min(1, Math.max(0, (25 - d) / 3)); balMesh.visible = montee.value > 0; });
  // Relief : piles entre les arcades, modillons sous la corniche, lucarnes et cheminées sur le comble, balustres au faîte
  const piers: THREE.Matrix4[] = [], mods: THREE.Matrix4[] = [], dorm: THREE.Matrix4[] = [], chim: THREE.Matrix4[] = [];
  for (const sx of [-1, 1]) {
    const cx = sx * PAL;
    for (let i = 0; i <= 17; i++) piers.push(T(cx - 48 + i * (96 / 17), 0, zF + 0.18));
    for (let x = -48; x <= 48; x += 1.2) mods.push(T(cx + x, 19.35, zF + 0.95));
    for (let x = -36; x <= 36; x += 8) dorm.push(T(cx + x, 22.2, zF - 3.6));
    for (let x = -40; x <= 40; x += 16) chim.push(T(cx + x, 25.6, zF - 12));
  }
  // T390 : `t255-piles` reste dans la scène, invisible : les lampes de nuit lisent sa surface, et les modèles des zones sa matière instanciée
  d.fondre('palais-pierre', inst(colored([[box(0.9, 6.9, 0.5, 0, 3.45, 0), 0xdfdcd3], [box(1.15, 0.35, 0.62, 0, 5.2, 0), 0xe7e4dc], [box(1.1, 0.5, 0.6, 0, 0.25, 0), 0xcfcbc3]]), vcFlatP, piers), { garde: true }).name = 't255-piles';
  d.fondre('palais-pierre', inst(colored([[box(0.42, 0.34, 0.6), 0xdfdcd3]]), vcFlatP, mods));
  d.fondre('palais-pierre', inst(colored([[box(1.9, 2.0, 1.6, 0, 1.0, 0), 0xe3e0d8], [box(1.1, 1.3, 0.1, 0, 1.0, 0.8), 0x2c3848], [box(2.2, 0.3, 1.9, 0, 2.1, 0), 0x596074]]), vcFlatP, dorm));
  d.fondre('palais-pierre', inst(colored([[box(2.6, 3.2, 1.2, 0, 1.6, 0), 0xd6d2cb], [box(2.8, 0.25, 1.4, 0, 3.3, 0), 0xaea798], [cyl(0.22, 0.25, 0.7, 6, -0.8, 3.75, 0), 0xa8563e], [cyl(0.22, 0.25, 0.7, 6, 0, 3.75, 0), 0xa8563e], [cyl(0.22, 0.25, 0.7, 6, 0.8, 3.75, 0), 0xa8563e]]), vcFlatP, chim));
  const balTex = canvasTex(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#e7e4dc'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 10, w, 10);
    for (let i = 0; i < 4; i++) { const x = i * 16 + 8; g.beginPath(); g.moveTo(x - 2.5, 9); g.quadraticCurveTo(x - 7, 30, x - 3, 44); g.lineTo(x - 2.5, 54); g.lineTo(x + 2.5, 54); g.lineTo(x + 3, 44); g.quadraticCurveTo(x + 7, 30, x + 2.5, 9); g.fill(); } });
  balTex.wrapS = THREE.RepeatWrapping; balTex.repeat.x = 60;
  const balMat = new THREE.MeshLambertMaterial({ map: balTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, forceSinglePass: true });   // T390 : un plan n'a qu'une face à la fois, un seul passage donne la même image
  // même teinte de soleil que la pierre qu'elle couronne (sans elle : une bande pêche le long du toit)
  balMat.onBeforeCompile = sh => pierreAuSoleil(sh);
  for (const sx of [-1, 1]) d.fondre('palais-faite', add(new THREE.PlaneGeometry(97, 1.25), balMat, sx * PAL, 22.45, zF + 1.05));
  // Rue au nord, bordée d'immeubles (toits, temple à colonnes au bout et rues voisines : lointain.ts)
  // T190 : les plans de façade sont ceux du relevé (`ROYALE_MURS`, shared/zones.ts : la rue s'élargit après les palais, s'ouvre au
  // carrefour Saint-Honoré, s'élargit encore jusqu'à la Madeleine), les mêmes que l'aire de jeu de la zone : ces volumes sont ses
  // immeubles, vus de la place comme de la rue. Même pas de travée qu'avant (280 m pour 44 répétitions).
  const troncons: [number, number, number, number][] = [[-zF + 20, ROYALE_MURS[0][0], RUE, RUE], ...ROYALE_MURS];
  // T191 : la zone de la rue cuit ses ombres portées (les immeubles de l'ouest couvrent la chaussée et montent sur ceux de l'est
  // jusqu'à `ROYALE_OMBRE`, avant le carrefour) ; le lointain les porte aussi, pour que rien ne change quand la zone le remplace :
  // un maillage pour tout ce qui est au soleil ou dans son ombre propre, un pour le bas à l'ombre des façades de l'est (même
  // matériau, couleur multipliée par `ombreMur` : même programme). Deux appels de dessin comme avant ; la zone cache les deux.
  // T260 : `dv` décale la lecture de la tuile en hauteur. La rue au sud du carrefour n'a que 16 m sous la corniche (relevé) :
  // la tuile sans son deuxième étage (`ROYALE_SAUT`, coupée entre deux rangées de fenêtres), jusqu'au-dessus de sa dernière rangée.
  const bloc = (sx: number, [y0, y1, xo, xe]: number[], h0: number, h1: number, dv = 0) => {
    const L = y1 - y0, g = texBox(L, h1 - h0, 30), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / 280, (dv + h0 + uv.getY(i) * (h1 - h0)) / 24);
    return g.rotateY(Math.PI / 2).translate(sx * ((sx < 0 ? xo : xe) + 15), (h0 + h1) / 2, -(y0 + y1) / 2);
  };
  const mursOmbre = aoSol(glazed(tex.street, orm.street, 44));
  // autre nom : les zones retrouvent par son nom le matériau des façades vitrées (`materiau`, zones/zones.ts) et doivent tomber sur celui qui n'est pas foncé
  mursOmbre.name = 't38-vitres-ombre';
  // T435 : à Noël, la pierre blonde de la rue prend le bleu du soir, comme les immeubles lointains au-dessus d'elle
  const NOEL_RUE = [0.66, 0.8, 1.1], UN = [1, 1, 1]; renvoyer(mursOmbre, ombreMur(Math.cos(Math.atan(1 / SH.k)) * SH.dx, PIERRE_SOLEIL_JOUR), UN, NOEL_RUE);
  // T255 : toute géométrie du programme `vitres` porte `aFen` (noire ici) ; les fenêtres allumées de la rue sont des quads additifs
  // que `fenetresLoin` pose sur ces deux maillages, retrouvés par le début de leur nom (`LOIN.rue`, decor/fenetres-nuit.ts) et lus
  // face par face avec leurs UV : le découpage à `ROYALE_OMBRE` ne déplace aucune fenêtre
  // T260 : hauteurs du relevé (`ROYALE_HAUT`) : 24 m entre les palais, 16 m jusqu'au carrefour, 20,72 m au-delà. L'ombre portée
  // des palais ne monte plus que sur le flanc est du premier tronçon : à 16 m, les immeubles de l'ouest n'ombrent plus ceux d'en face.
  const [hs, hn] = [ROYALE_HAUT[0][0], ROYALE_HAUT[1][0]], COUPE = 8.5, SAUT = ROYALE_SAUT;
  const pile = (sx: number) => [bloc(sx, troncons[0], sx > 0 ? ROYALE_OMBRE : 0, 24), bloc(sx, troncons[1], 0, COUPE), bloc(sx, troncons[1], COUPE, hs, SAUT), bloc(sx, troncons[2], 0, hn)];
  // T271 : les murs de l'ouest, dos au soleil, ont leur maillage (même programme) : la lumière renvoyée par ceux d'en face y est chaude
  const mursEst = aoSol(glazed(tex.street, orm.street, 44)), mursDos = aoSol(glazed(tex.street, orm.street, 44));
  renvoyer(mursEst, ROYALE_PIERRE.map((v, i) => v * ROYALE_LOIN_EST[i]), UN, NOEL_RUE);
  renvoyer(mursDos, ROYALE_PIERRE.map((v, i) => v * ROYALE_LOIN_DOS[i]), ROYALE_RENVOI, NOEL_RUE);
  mursDos.name = 't38-vitres-dos';
  add(poserFen(mergeGeometries(pile(1))), mursEst).name = 'royale-murs';
  add(poserFen(mergeGeometries(pile(-1))), mursDos).name = 'royale-murs-dos';
  add(poserFen(bloc(1, troncons[0], 0, ROYALE_OMBRE)), mursOmbre).name = 'royale-murs-ombre';
  // T146 : la chaussée part du bord de l'aire de jeu, dans le plan du sol (0). Elle commençait au droit des façades, 3 m plus loin, et
  // 2 cm plus haut : les voitures du trafic (T121) passaient 3 m au-dessus du sol lointain (6 cm plus bas), puis roulaient 2 cm dedans.
  // T190 : la chaussée suit ces largeurs ; nommée, parce que la zone ouverte la cache et pose son sol à la place (`remplace`).
  const ch = (x0: number, x1: number, y0: number, y1: number) => new THREE.PlaneGeometry(x1 - x0, y1 - y0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, -(y0 + y1) / 2);
  const [ra, rb] = ROYALE_MURS;
  // T191, T260 : la chaussée de la rue est à l'ombre de ses immeubles : pavés de la zone × l'ombre unique sur sol sombre, moins la
  // part de soleil que les façades d'en face lui renvoient (`ROYALE_REBOND`, la même que dans la feuille de sol du paquet). Déjà à l'ombre,
  // elle ne reçoit pas celle des nuages (T436).
  const chaussee = lam(0xafab94), so = ombreSurSol(0.3, OMBRE_JOUR, OMBRE_FONCE).map((v, i) => v * (1 - ROYALE_REBOND) + SOL_SOLEIL_JOUR[i] * ROYALE_REBOND);
  // T1124 : de jour, l'ombre de la feuille de sol du paquet (couverture 1 − `ROYALE_REBOND`, un peu fermée par `MASSE_JOUR`) et sa teinte
  const reste = 1 - (1 - ROYALE_REBOND) * (1 + MASSE_JOUR.plein * (1 - ROYALE_REBOND) ** 2), sj = ombreSurSol(0.3, OMBRE_DU_JOUR, OMBRE_FONCE_JOUR).map((v, i) => v * (1 - reste) + SOL_SOLEIL_DU_JOUR[i] * reste);
  renvoyer(chaussee, chaussee.color.toArray().map((v, i) => v * so[i]), sj.map((v, i) => v / so[i]));
  add(mergeGeometries([ch(-RUE, RUE, WORLD.halfH, ra[0]), ch(-ra[2], ra[3], ra[0], ra[1]), ch(-ra[2] - 14, ra[3] + 14, ra[1], rb[0]), ch(-rb[2], rb[3], rb[0], 475)]), chaussee).name = 'royale-chaussee';
}

/** Drapeaux tricolores sur les palais (T16 D-5). */
export function drapeaux(d: Decor): void {
  const { scene } = d;
  // --- Drapeaux tricolores (T16 D-5) : grand drapeau sur mât au toit de l'Hôtel de la Marine (palais est), deux petits sur le
  // Crillon (palais ouest). Un maillage, mâts compris ; houle dans le vertex shader.
  const fl = flags([[PAL, 25.55, zF - 6, 8, 3.6], [-PAL - 7, 22.4, zF + 0.9, 3.2, 1.7], [-PAL + 7, 22.4, zF + 0.9, 3.2, 1.7]]);
  fl.mesh.name = 'd5-drapeaux'; scene.add(fl.mesh);
  d.maj.push(t => fl.update(t));
}

