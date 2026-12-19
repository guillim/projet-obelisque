// T34 — préchauffage : tout coût de première utilisation est payé avant le début du jeu, derrière l'écran d'accueil.
// Three.js ne compile un programme, n'envoie une texture ou un tampon de géométrie au GPU qu'à la première image où l'objet est
// dessiné : sans cela, tout ce qui est hors champ au départ (voitures, camion à crêpes, scène du concert, niveaux de détail, bulles,
// variantes d'ombre) coûte un à-coup la première fois qu'on le regarde. Ici, une image est rendue avec chaque objet de la scène
// forcé visible et sans tri hors champ (ombre dynamique comprise : les variantes de profondeur sont compilées aussi), puis l'état
// est rendu tel quel. Les lumières ne sont pas touchées : en changer le nombre ferait compiler des programmes jamais utilisés.
import * as THREE from 'three';

export interface Chauffe { programmes: number; textures: number; geometries: number; ms: number }

export function prechauffer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Chauffe {
  const t0 = performance.now(), etat: [THREE.Object3D, boolean, boolean][] = [], vides: THREE.InstancedMesh[] = [];
  scene.traverse(o => {
    if ((o as THREE.Light).isLight) return;
    etat.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false;
    // Un maillage instancié sans instance (niveau de détail pas encore utilisé, bulles, ombres) n'émet aucun appel de dessin :
    // le pilote ne prépare alors rien pour lui (sur iPhone, l'état de rendu Metal n'est créé qu'au premier dessin réel). Une
    // instance le temps de cette image, jamais présentée.
    const im = o as THREE.InstancedMesh; if (im.isInstancedMesh && im.count === 0) { im.count = 1; vides.push(im); }
  });
  try { renderer.render(scene, camera); }
  finally { for (const [o, v, f] of etat) { o.visible = v; o.frustumCulled = f; } for (const im of vides) im.count = 0; }
  const i = renderer.info;
  return { programmes: i.programs?.length ?? 0, textures: i.memory.textures, geometries: i.memory.geometries, ms: performance.now() - t0 };
}

/** Petit indicateur de chargement (élément à part, au-dessus de l'écran d'accueil) : affiché si l'on touche « jouer » avant la fin du préchauffage. */
export function indicateur(): { montrer(): void; cacher(): void } {
  let e: HTMLDivElement | null = null;
  return {
    montrer() {
      if (!e) {
        e = document.createElement('div'); e.id = 'charge'; e.setAttribute('role', 'status'); e.setAttribute('aria-live', 'polite');
        e.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#2a2233;color:#fff;font:700 18px/1.2 system-ui,-apple-system,sans-serif;letter-spacing:.5px;touch-action:none';
        const rond = document.createElement('div');
        rond.style.cssText = 'width:38px;height:38px;border-radius:50%;border:4px solid rgba(255,255,255,.25);border-top-color:#ffd23f;will-change:transform';
        // l'animation tourne sur le fil du compositeur : elle ne s'arrête pas pendant que le fil principal compile
        rond.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 900, iterations: Infinity });
        const txt = document.createElement('div'); txt.textContent = 'Chargement de la place…';
        e.append(rond, txt); document.body.appendChild(e);
      }
      e.style.display = 'flex';
    },
    cacher() { if (e) e.style.display = 'none'; },
  };
}
