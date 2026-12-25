// Éclairage public (éteint de jour) : colonnes rostrales, réverbères, candélabres, lanternes à console ; halo du soleil.
import { fenetrer } from './fenetre';
import * as THREE from 'three';
import { lampesPont } from './sud';
import { EDGE_LAMPS, groundAt, SCENERY_LAMPS, STATICS } from '@shared/world';
import { OSM_REF } from '@shared/map-data';
import { canvasTex, T } from './outils';
import { candelabra, candelabraFar, consoleLantern, lampA, lampAFar, rostralColumn, rostralFar, vcMetal } from '../ornements';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stageGeo } from '../concert';
import { engins } from './engins';
import type { Decor } from './contexte';

// Candélabres à trois lanternes (famille B) : aux angles de la grille des Tuileries et devant l'hôtel de la Marine ; les autres
// réverbères du pourtour sont de la famille A
const isB = ([x, y]: [number, number]) => (x > 100 && Math.abs(y) < 18) || (y > 167 && x > 15 && x < 70);
/** T251 : [rayon, hauteur] (m) de ce qui s'efface entre la caméra et le joueur (efface.ts) : le socle de la colonne rostrale, le pied
 *  des fûts ; les lanternes, plus larges, sont au-dessus de la ligne de visée. */
export const EFFACE_FUT: Record<'rostrale' | 'reverbere' | 'candelabre', [number, number]> = { rostrale: [0.75, 9.4], reverbere: [0.19, 5.3], candelabre: [0.3, 5.6] };
/** Texture des halos (soleil, projecteurs ; lanternes de la nuit du passage, T64b) : créée par `halos`. */
export let glowTex: THREE.CanvasTexture;
/** Lanternes allumées la nuit du passage secret (T64b) : position du globe (repère du rendu) et rayon de la flaque de lumière
 *  au sol (`bord` : |x| qu'elle ne dépasse pas). Mêmes listes et mêmes hauteurs que les lampes posées ci-dessous (globe au milieu de la lanterne). */
export function lanternes(): { x: number; y: number; z: number; r: number; bord?: number }[] {
  const out: { x: number; y: number; z: number; r: number; bord?: number }[] = [];
  for (const l of STATICS) if (l.tag === 'lamp') out.push({ x: l.x, y: groundAt(l.x, l.y) + 8.05, z: -l.y, r: 11 });
  for (const [x, y] of EDGE_LAMPS.filter(p => !isB(p))) out.push({ x, y: groundAt(x, y) + 4.85, z: -y, r: 7.5 });
  for (const [x, y] of SCENERY_LAMPS) out.push({ x, y: 4.85, z: -y, r: 7.5 });
  for (const [x, y] of EDGE_LAMPS.filter(isB)) { const z = groundAt(x, y), a = Math.abs(y) < 18 ? Math.PI / 2 : 0;
    out.push({ x, y: z + 5, z: -y, r: 9 });
    for (const s of [-1, 1]) out.push({ x: x + s * 0.62 * Math.sin(a), y: z + 4.4, z: -y + s * 0.62 * Math.cos(a), r: 0 }); }
  out.push(...lampesPont());   // T394 : le pont, en dernier, éclairé comme la place
  return out;
}

/** Colonnes rostrales, réverbères, candélabres, lanternes à console et scène du concert (fusionnés). */
export function reverberes(d: Decor): void {
  const { add, lodSet } = d;
  // --- Colonnes rostrales (T16 D-4) : socle gris à panneaux de marbre vert, fût cannelé vert-de-gris, proues, acanthes, globe et ancres dorés, lanterne Durenne ---
  const lamps = STATICS.filter(s => s.tag === 'lamp').map(l => T(l.x, groundAt(l.x, l.y), -l.y, Math.atan2(-l.y, -l.x)));   // pieds posés sur le dallage surélevé (revue D-2)
  lodSet(rostralColumn(), rostralFar(), lamps, 26, undefined, EFFACE_FUT.rostrale);   // proche ≤ 26 m (revue T7 : la vue du quai est dépassait 350k triangles)

  // --- Réverbères du pourtour et des trottoirs (positions réelles, T16 D-4) ---
  // Famille A : fût cannelé vert-brun très sombre, bagues laiton, lanterne carrée R4 ; deux niveaux de détail (proche ≤ 26 m depuis la revue T7, ~450 triangles ; lointain ~50),
  // réaffectés quand le joueur s'est déplacé de plus de 4 m. Famille B (candélabre à trois lanternes) aux angles de la grille des Tuileries et devant
  // l'hôtel de la Marine, fusionnée avec les lanternes à console des arcades nord. Ceux du jardin, derrière la grille ouest, sont du décor sans collision.
  const postXY = [...EDGE_LAMPS.filter(p => !isB(p)).map(([x, y]) => [x, y, groundAt(x, y)]), ...SCENERY_LAMPS.map(([x, y]) => [x, y, 0])];
  const posts = postXY.map(([x, y, z]) => T(x, z, -y, x * 0.37 + y));
  lodSet(lampA(), lampAFar(), posts, 26, undefined, EFFACE_FUT.reverbere);
  const candXY = EDGE_LAMPS.filter(isB), cands: THREE.Matrix4[] = [];
  const ornGeo: THREE.BufferGeometry[] = [];
  for (const [x, y] of candXY) { const z = groundAt(x, y), a = Math.abs(y) < 18 ? Math.PI / 2 : 0;   // bras parallèles à la grille ou à la façade
    cands.push(T(x, z, -y, a)); }
  lodSet(candelabra(), candelabraFar(), cands, 26, undefined, EFFACE_FUT.candelabre);
  // Lanternes à console en fer forgé sous les arcades des deux palais nord, une pile sur deux
  { const fz = -OSM_REF.north.facadeY + 0.43, pal = (OSM_REF.north.eastPalace[0] + OSM_REF.north.eastPalace[1]) / 2;
    for (const sx of [-1, 1]) for (let i = 1; i < 17; i += 2) { const x = sx * pal - 48 + i * (96 / 17);
      ornGeo.push(consoleLantern().translate(x, 0, fz)); } }
  // Scène du concert (T24, client/src/concert.ts) : fusionnée ici, aucun appel de dessin en plus ; ses projecteurs rejoignent les lueurs
  const stage = stageGeo(); ornGeo.push(stage.geo);
  // T297 : le métal de l'obélisque (un appel de dessin de moins) et les véhicules fixes rejoignent ce maillage ; la plage dessinée
  // choisit le niveau de détail des engins (decor/engins.ts)
  // T390 : les niveaux lointains (statues des guérites, colonnes, réverbères, candélabres) aussi : quatre appels de moins
  const eng = engins(mergeGeometries([...ornGeo, ...d.metal, ...d.loins.map(l => l.geo)])!);
  const orn = add(eng.geo, vcMetal), { pellesPres: a, avenueLoin: b, reste: c, pellesLoin: e } = eng.parts; orn.name = 'ornements'; eng.geo.computeBoundingSphere();
  fenetrer(orn, [a, a + b, a + b + c, a + b + c + e]);   // T391 : avant que les niveaux lointains s'effacent
  let o = eng.parts.pellesPres + eng.parts.avenueLoin + eng.parts.reste; for (const l of d.loins.reverse()) l.rejoindre(eng.geo, o -= l.geo.attributes.position.count);
  d.lods.push(eng.suivre);
  d.stage = stage;
}

/** Halo du soleil et lueurs des projecteurs de la scène. */
export function halos(d: Decor): void {
  const { scene, sunDir } = d;
  const { stage } = d;
  // --- Halos : soleil (sprite additif) et lanternes (un seul nuage de points) ---
  glowTex = canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,240,210,0.55)'); gr.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0dc, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  halo.position.copy(sunDir).multiplyScalar(820); halo.scale.set(330, 330, 1); halo.name = 'halo-soleil'; scene.add(halo);
  // Lueurs : en plein jour (T36) les candélabres, lanternes et colonnes rostrales sont éteints ; seuls les projecteurs de la
  // scène du concert gardent leur halo
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(stage.glows.flat()), 3)); lg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(stage.tints.flat()), 3));
  scene.add(new THREE.Points(lg, new THREE.PointsMaterial({ map: glowTex, color: 0xffcf8a, vertexColors: true, size: 3.0, sizeAttenuation: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })));
}

