// T34 — préchauffage : tout coût de première utilisation est payé avant le début du jeu, derrière l'écran d'accueil.
// Three.js ne compile un programme, n'envoie une texture ou un tampon de géométrie au GPU qu'à la première image où l'objet est
// dessiné : sans cela, tout ce qui est hors champ au départ (voitures, camion à crêpes, scène du concert, niveaux de détail, bulles,
// variantes d'ombre) coûte un à-coup la première fois qu'on le regarde. Ici, une image est rendue avec chaque objet de la scène
// forcé visible et sans tri hors champ (ombre dynamique comprise : les variantes de profondeur sont compilées aussi), puis l'état
// est rendu tel quel. Les lumières ne sont pas touchées : en changer le nombre ferait compiler des programmes jamais utilisés.
import { FENETRE } from './decor/fenetre';
import * as THREE from 'three';

export interface Chauffe { programmes: number; textures: number; geometries: number; ms: number }

export function prechauffer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Chauffe {
  const t0 = performance.now(), remettre: (() => void)[] = [], lots: THREE.InstancedMesh[] = [], porteurs: THREE.Mesh[] = [];
  scene.traverse(o => {
    if ((o as THREE.Light).isLight) return;
    const v = o.visible, f = o.frustumCulled; o.visible = true; o.frustumCulled = false; remettre.push(() => { o.visible = v; o.frustumCulled = f; });
    // Un objet « vide » n'émet aucun appel de dessin : le pilote ne prépare alors rien pour lui (sur iPhone, l'état de rendu Metal
    // n'est créé qu'au premier dessin réel). Toutes les formes de vide sont levées le temps de cette image, jamais présentée :
    // maillage instancié sans instance (niveaux de détail pas encore utilisés, ombres), géométrie instanciée sans instance (bulles
    // d'émote), plage de dessin nulle, matériau invisible.
    const im = o as THREE.InstancedMesh; if (im.isInstancedMesh) { const n = im.count; lots.push(im); remettre.push(() => { im.count = n; }); }
    // T390 : un porteur d'ombre hors de portée de la carte (porteurs.ts) y est dessiné aussi
    if (o.userData.porteur) porteurs.push(o as THREE.Mesh);
    const m = o as THREE.Mesh, g = m.geometry as THREE.BufferGeometry | undefined;
    if (g?.isBufferGeometry) {
      const ig = g as THREE.InstancedBufferGeometry;
      if (ig.isInstancedBufferGeometry && ig.instanceCount === 0) { ig.instanceCount = 1; remettre.push(() => { ig.instanceCount = 0; }); }
      if (g.drawRange.count === 0) { const d = g.drawRange.start; g.setDrawRange(0, Infinity); remettre.push(() => g.setDrawRange(d, 0)); }
    }
    for (const mat of m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []) if (!mat.visible) { mat.visible = true; remettre.push(() => { mat.visible = false; }); }
  });
  // Les vides se lèvent après le rappel de la scène : la flotte (cars.ts) y recompte ses voitures pour la caméra et remettrait à zéro
  // celles qui sont hors champ (la monoplace, seule à porter certains programmes, arrivait ainsi au premier regard sans état prêt).
  const rappel = scene.onBeforeRender;
  scene.onBeforeRender = (...a) => { rappel.apply(scene, a); for (const im of lots) if (im.count === 0) im.count = 1; for (const m of porteurs) m.castShadow = true; };
  remettre.push(() => { scene.onBeforeRender = rappel; });
  FENETRE.active = false;   // T391 : les grands maillages en entier, quelle que soit la caméra
  try { renderer.render(scene, camera); }
  finally { FENETRE.active = true; for (const f of remettre) f(); }
  const i = renderer.info;
  return { programmes: i.programs?.length ?? 0, textures: i.memory.textures, geometries: i.memory.geometries, ms: performance.now() - t0 };
}

/**
 * Écran de chargement (T94) : l'élément `#charge` est écrit dans la page (index.html) et peint dès ses premiers octets, bien avant ce
 * script. Le même écran sert deux fois : pendant l'arrivée et le montage du jeu, puis si l'on touche « jouer » avant la fin du
 * préchauffage (T34). Son animation est une transformation CSS (@keyframes), prise en charge par le compositeur hors du fil
 * principal : elle continue pendant que celui-ci construit ou compile (non vérifié sur iPhone).
 */
export function indicateur(): { montrer(): void; cacher(): void; fondre(sansFondu: boolean): void } {
  const e = document.getElementById('charge') as HTMLDivElement;
  let retrait = 0;
  e.ontransitionend = ev => { if (ev.target === e && e.className === 'fini') poser(false); };
  const poser = (visible: boolean) => { clearTimeout(retrait); e.className = ''; e.style.display = visible ? '' : 'none'; };
  return {
    montrer() { poser(true); },
    cacher() { poser(false); },
    /** Jeu monté : l'écran d'accueil, dessous sur le même fond, apparaît en fondu et reçoit les touchers tout de suite (`.fini`). */
    fondre(sansFondu) {
      e.dataset.ok = '1';
      if (sansFondu) { poser(false); return; }
      // retrait à la fin du fondu lui-même : il ne part qu'à la première image affichée, parfois bien après cet appel (fil principal
      // occupé), et une minuterie courte le couperait. Celle de 2 s sert quand aucun fondu n'a lieu (animations réduites) : l'écran
      // est alors déjà transparent et laisse passer les touchers
      e.className = 'fini'; clearTimeout(retrait); retrait = window.setTimeout(() => poser(false), 2000);
    },
  };
}
