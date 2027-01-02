// Décor de la place : tout est généré par code (géométrie et textures), aucun fichier externe.
// Artifices de fluidité : ombres du décor peintes dans le sol, une seule petite ombre dynamique qui suit le joueur,
// texture de détail répétée pour la netteté de près, objets répétés instanciés, lointain en volumes simples et plans peints (lointain.ts).
// Depuis T59d, chaque pièce du décor est une fonction dans `decor/` ; `buildScene` les appelle dans l'ordre de `PIECES`.
import * as THREE from 'three';
import { OSM_REF } from '@shared/map-data';
import { riveLoin } from './decor/rive-loin';
import { vendomeLoin } from './decor/vendome-loin';
import { massifsSud, sudLoin } from './decor/sud-loin';
import { buildLointain, CARTES_MASSIFS, MASSIFS_CHAMPS, MASSIFS_JARDIN, MASSIFS_LOUVRE, MASSIFS_ROND_POINT, MASSIFS_TERRASSES, platanesLoin } from './lointain';
import { massifsJardin, massifsLouvre, massifsOuest } from './decor/arbres-loin';
import { verdureEtMassifs } from './decor/verdure';
import { OMBRE_CENTRE, SH } from './soleil';
import type { Prop } from '@shared/world';
import { SCULPT } from './ornements';
import { Decor, type Piece } from './decor/contexte';
import { ciel, HAZE } from './decor/ciel';
import { materiauxPalais, palais, drapeaux } from './decor/palais';
import { sols } from './decor/sol';
import { solVivant } from './decor/sol-vivant';
import { obelisque, fontaines, guerites, balustrades } from './decor/monuments';
import { reverberes, halos } from './decor/reverberes';
import { renversables, mobilierFixe } from './decor/mobilier';
import { mobilierMetal } from './decor/mobilier-pres';
import { deuxRoues } from './decor/deux-roues';
import { sud } from './decor/sud';
import { bords } from './decor/bords';
import { arbres, herbes } from './decor/arbres';
import { tags } from './decor/tags';
import { cabines } from './decor/cabines';
import { looping } from './decor/looping';
import { mosaique } from './decor/mosaique';
import { nuit } from './decor/nuit';
import { fusion } from './decor/fusion';
import { buildLabel, canvasTex } from './decor/outils';

export { OMBRE_CENTRE, SH };   // définis dans soleil.ts
// défini dans decor/outils.ts : qui n'a besoin que de l'étiquette ne charge pas tout le décor
export { buildLabel };

/** Pièces du décor, dans l'ordre de construction (celui d'avant T59d : maillages et matériaux sont créés dans cet ordre, dont
 *  dépendent le tri du rendu, le préchauffage T34 et les tâches différées). Un nouvel élément de décor : un fichier dans
 *  `decor/`, une ligne ici, et son temps dans le barème de `jeu/chargement.ts` (T444 ; `chargement-jeu.test.ts` le réclame). */
const PIECES: [string, Piece][] = [
  ['ciel', ciel], ['materiaux-palais', materiauxPalais], ['sols', sols], ['obelisque', obelisque], ['fontaines', fontaines], ['guerites', guerites], ['balustrades', balustrades],
  // T321 : `mobilierMetal` ne crée aucun maillage, il confie sa fonte à `reverberes` (d.metal)
  ['mobilier-metal', mobilierMetal], ['reverberes', reverberes], ['renversables', renversables], ['deux-roues', deuxRoues], ['halos', halos], ['mobilier-fixe', mobilierFixe],
  ['palais', palais], ['sud', sud], ['bords', bords], ['arbres', arbres], ['herbes', herbes], ['tags', tags], ['drapeaux', drapeaux],
  // Lointain (T40) : la ville au-delà de la place, en plans successifs voilés par la distance (voir lointain.ts)
  ['lointain', d => { buildLointain(d.scene, SH, HAZE, OSM_REF.south.bankY, OSM_REF.south.farBankY); riveLoin(d.scene); vendomeLoin(d.scene); sudLoin(d.scene); }],
  // T210 : les massifs d'arbres de cette ville lointaine, en images (le matériau est celui des arbres de la place, créé par `arbres`)
  ['massifs', d => { verdureEtMassifs(d.scene, CARTES_MASSIFS, platanesLoin()); massifsSud(d.scene); massifsJardin(d.scene, MASSIFS_JARDIN, MASSIFS_TERRASSES.n); massifsLouvre(d.scene, MASSIFS_LOUVRE); massifsOuest(d.scene, MASSIFS_CHAMPS, MASSIFS_ROND_POINT); }],
  // Passage secret (T64a) : toilettes de chantier au pied du pavillon de Lyon ; ajoutées en dernier, rien n'est déplacé pour elles
  ['cabines', cabines],
  ['looping', looping],
  ['mosaique', mosaique],   // T64e : mosaïque de pixels, premier indice du passage
  // Nuit du passage (T64b) : ne construit rien au chargement ; retient les lumières et anime les lasers une fois de nuit
  ['nuit', nuit],
  ['sol-vivant', solVivant],  // T399 : feuilles, papiers, eau et avaloirs sur le sol ; congères et pas à Noël
  ['fusion', fusion],     // T390 : réunit les pièces immobiles de même matière ; toujours en dernier
];

export interface World { scene: THREE.Scene; props: Prop[]; knockProp(i: number, dx: number, dy: number, now: number): void; /** Pose le deux-roues i (rang dans DEUX_ROUES) qu'on a pris. */ deuxRoue(i: number, x: number, y: number, h: number, roulis: number, haut?: number, tangage?: number): void; update(t: number, px: number, py: number): void; setShadows(on: boolean): void;
  /** T34 : résolue quand les constructions différées (figures sculptées, niveaux proches) sont finies ; hater() les finit tout de suite. */
  ready: Promise<void>; hater(): void;
  /** T444 : une construction différée ; rend la part faite, 1 quand il n'en reste plus. `enFond` : toutes, au rythme d'une page de test. */
  avancer(): number; enFond(): void }

/** La place d'un bloc (tests, outils), constructions différées en fond. */
export function buildScene(renderer: THREE.WebGLRenderer): World {
  const g = monterScene(renderer); let r = g.next();
  while (!r.done) { if (r.value instanceof Promise) throw new Error('pièce asynchrone : passer par monterScene'); r = g.next(); }
  r.value.enFond(); return r.value;
}
/** T444 : la même, une pièce à la fois ; rend le nom de celle qui commence. `essai` (T472) : éprouve la carte
 *  graphique dès que le ciel et le sol existent. */
export function* monterScene(renderer: THREE.WebGLRenderer, essai?: (scene: THREE.Scene) => Promise<void>): Generator<string | Promise<unknown> | undefined, World, void> {
  const scene = new THREE.Scene();
  const d = new Decor(scene, renderer);
  for (const [nom, p] of PIECES) { yield nom; const g = p(d); if (g) yield* g; if (essai && nom === 'sols') { yield 'essai-carte'; yield essai(scene); } }
  const { props, sun } = d;

  // figures sculptées : une par tâche (quelques dizaines de ms chacune), puis les niveaux proches qui les assemblent
  const jobs: (() => unknown)[] = [SCULPT.triton, SCULPT.nereid, SCULPT.statue, ...d.differe], total = jobs.length;
  let fini!: () => void; const ready = new Promise<void>(r => { fini = r; });
  // une construction qui échoue est notée et n'arrête pas les suivantes : `ready` est toujours résolue (T34)
  const fais = (j: () => unknown) => { try { j(); } catch (e) { console.error(e); } };
  const avancer = () => { const j = jobs.shift(); if (j) fais(j); if (!jobs.length) fini(); return 1 - jobs.length / total; };
  const run = () => { if (avancer() < 1) setTimeout(run, 16); };

  return {
    scene, ready, avancer, enFond() { setTimeout(run, 0); },
    hater() { for (let j = jobs.shift(); j; j = jobs.shift()) fais(j); fini(); },
    // Ombre dynamique coupée sans toucher à la lumière (T34) : changer `castShadow` ferait recompiler tous les programmes éclairés
    // en plein jeu (+35 mesurés). La carte d'ombre n'est plus redessinée et son effet est mis à zéro : aucun programme ne change.
    setShadows(on) { OMBRE_CENTRE.on = on; renderer.shadowMap.autoUpdate = on; renderer.shadowMap.needsUpdate = on; sun.shadow.intensity = on ? 1 : 0; },
    props,
    knockProp: d.knockProp, deuxRoue: d.deuxRoue,
    update(t, px, py) {
      for (const f of d.maj) f(t, px, py);
      for (const f of d.lods) f(px, py);
    },
  };
}

// ---------- Marqueurs ----------

// Marqueur du « chat » : petite couronne flottante au-dessus du joueur.
export function buildTagMarker(): THREE.Sprite {
  const tex = canvasTex(64, 64, g => { g.fillStyle = '#ffd23f'; g.strokeStyle = '#7a4d00'; g.lineWidth = 3; g.beginPath(); g.moveTo(8, 50); g.lineTo(8, 20); g.lineTo(21, 34); g.lineTo(32, 12); g.lineTo(43, 34); g.lineTo(56, 20); g.lineTo(56, 50); g.closePath(); g.fill(); g.stroke(); });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })); sp.scale.set(0.9, 0.9, 1); sp.visible = false; return sp;
}

// ---------- Étiquettes et cœurs ----------

let _heart: THREE.CanvasTexture | null = null;
export function buildHeart(): THREE.Sprite {
  _heart ??= canvasTex(64, 64, g => {
    g.fillStyle = '#ff4f7b'; g.beginPath(); g.moveTo(32, 56); g.bezierCurveTo(4, 36, 4, 12, 20, 10); g.bezierCurveTo(27, 9, 31, 14, 32, 19); g.bezierCurveTo(33, 14, 37, 9, 44, 10); g.bezierCurveTo(60, 12, 60, 36, 32, 56); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(22, 20, 5, 3.5, -0.6, 0, 7); g.fill();
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: _heart, transparent: true, depthWrite: false, fog: false }));
  sp.visible = false; return sp;
}
