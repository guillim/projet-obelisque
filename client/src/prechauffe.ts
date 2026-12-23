// T34 — préchauffage : tout coût de première utilisation est payé avant le début du jeu, derrière l'écran d'accueil.
// Three.js ne compile un programme, n'envoie une texture ou un tampon de géométrie au GPU qu'à la première image où l'objet est
// dessiné : sans cela, tout ce qui est hors champ au départ (voitures, camion à crêpes, scène du concert, niveaux de détail, bulles,
// variantes d'ombre) coûte un à-coup la première fois qu'on le regarde. Ici, une image est rendue avec chaque objet de la scène
// forcé visible et sans tri hors champ (ombre dynamique comprise : les variantes de profondeur sont compilées aussi), puis l'état
// est rendu tel quel. Les lumières ne sont pas touchées : en changer le nombre ferait compiler des programmes jamais utilisés.
import * as THREE from 'three';

export interface Chauffe { programmes: number; textures: number; geometries: number; ms: number }

export function prechauffer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Chauffe {
  const t0 = performance.now(), remettre: (() => void)[] = [], lots: THREE.InstancedMesh[] = [];
  scene.traverse(o => {
    if ((o as THREE.Light).isLight) return;
    const v = o.visible, f = o.frustumCulled; o.visible = true; o.frustumCulled = false; remettre.push(() => { o.visible = v; o.frustumCulled = f; });
    // Un objet « vide » n'émet aucun appel de dessin : le pilote ne prépare alors rien pour lui (sur iPhone, l'état de rendu Metal
    // n'est créé qu'au premier dessin réel). Toutes les formes de vide sont levées le temps de cette image, jamais présentée :
    // maillage instancié sans instance (niveaux de détail pas encore utilisés, ombres), géométrie instanciée sans instance (bulles
    // d'émote), plage de dessin nulle, matériau invisible.
    const im = o as THREE.InstancedMesh; if (im.isInstancedMesh) { const n = im.count; lots.push(im); remettre.push(() => { im.count = n; }); }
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
  scene.onBeforeRender = (...a) => { rappel.apply(scene, a); for (const im of lots) if (im.count === 0) im.count = 1; };
  remettre.push(() => { scene.onBeforeRender = rappel; });
  try { renderer.render(scene, camera); }
  finally { for (const f of remettre) f(); }
  const i = renderer.info;
  return { programmes: i.programs?.length ?? 0, textures: i.memory.textures, geometries: i.memory.geometries, ms: performance.now() - t0 };
}

/** Petit indicateur de chargement (élément à part, au-dessus de l'écran d'accueil, même fond jaune que lui) : affiché si l'on touche « jouer » avant la fin du préchauffage. */
export function indicateur(): { montrer(): void; cacher(): void } {
  let e: HTMLDivElement | null = null;
  return {
    montrer() {
      if (!e) {
        e = document.createElement('div'); e.id = 'charge'; e.setAttribute('role', 'status'); e.setAttribute('aria-live', 'polite');
        e.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:linear-gradient(#f6d7a6,#eab683);color:var(--ink,#2a2233);font:700 18px/1.2 system-ui,-apple-system,sans-serif;letter-spacing:.5px;touch-action:none';
        const rond = document.createElement('div');
        // animation CSS d'une transformation (règle @keyframes) : elle est prise en charge par le compositeur, hors du fil principal,
        // et continue donc de tourner pendant que celui-ci compile (non vérifié sur iPhone)
        const regle = document.createElement('style'); regle.textContent = '@keyframes charge-tour{to{transform:rotate(360deg)}}'; e.appendChild(regle);
        rond.style.cssText = 'width:38px;height:38px;border-radius:50%;border:4px solid rgba(42,34,51,.18);border-top-color:currentColor;will-change:transform;animation:charge-tour .9s linear infinite';
        const txt = document.createElement('div'); txt.textContent = 'Chargement de la place…';
        e.append(rond, txt); document.body.appendChild(e);
      }
      e.style.display = 'flex';
    },
    cacher() { if (e) e.style.display = 'none'; },
  };
}
