// T1451 : les programmes de la carte graphique pendant le match. Le plafond (127, test/elague.test.ts) est plein à Paris : ceux des têtes détaillées
// (tetes.ts) prennent la place de programmes qui ne servent qu'à Paris caché. On les rend à l'entrée, derrière le noir, AVANT de lier les têtes ;
// au retour on libère les têtes d'abord, puis on relie ceux-ci dans leurs deux variantes (decor/devant.ts), derrière le noir de sortie.
import type * as THREE from 'three';
import { avecTrame } from '../decor/devant';

/** Objets de Paris dont la matière n'est portée par rien d'autre : marbres de Marly, Seine, pierre des fontaines, balustrades, massifs. */
export const PRETES = ['t230-marly', 't230-marly-loin', 't230-ailes', 't230-ailes-loin', 't38-seine', 'fontaines-pierre', 'd5-balustres', 'd5-balpierre', 't48-balustres', 'd5-herbes'] as const;
/** Ce que les têtes demandent. */
export const PROGRAMMES_TETES = 3;

let rendus: THREE.Mesh[] = [];
/** À l'entrée au stade, Paris caché. Rend le nombre de programmes libérés ; sous `PROGRAMMES_TETES`, pas de tête détaillée. */
export function rendreProgrammes(renderer: THREE.WebGLRenderer, scene: THREE.Scene): number {
  if (rendus.length) return 0;
  const avant = renderer.info.programs?.length ?? 0, noms = PRETES as readonly string[], l: THREE.Mesh[] = [], ailleurs = new Set<unknown>();
  scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; if (noms.includes(o.name) && !Array.isArray(m.material)) l.push(m); else ailleurs.add(m.material); });
  rendus = l.filter(m => !ailleurs.has(m.material)); for (const m of rendus) (m.material as THREE.Material).dispose();
  return avant - (renderer.info.programs?.length ?? 0);
}
/** Au retour à Paris, les têtes déjà libérées. Sans effet si rien n'a été rendu. */
export function reprendreProgrammes(renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene): void {
  const l = rendus; rendus = [];
  for (const on of [true, false]) avecTrame(on, () => { for (const m of l) renderer.compile(m, camera, scene); });
}
