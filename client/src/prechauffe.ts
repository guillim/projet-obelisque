// T34 — préchauffage : tout coût de première utilisation est payé avant le début du jeu, derrière l'écran d'accueil.
// Three.js ne compile un programme, n'envoie une texture ou un tampon de géométrie au GPU qu'à la première image où l'objet est
// dessiné : sans cela, tout ce qui est hors champ au départ (voitures, camion à crêpes, scène du concert, niveaux de détail, bulles,
// variantes d'ombre) coûte un à-coup la première fois qu'on le regarde. Ici, une image est rendue avec chaque objet de la scène
// forcé visible et sans tri hors champ (ombre dynamique comprise : les variantes de profondeur sont compilées aussi), puis l'état
// est rendu tel quel. Les lumières ne sont pas touchées : en changer le nombre ferait compiler des programmes jamais utilisés.
import { FENETRE } from './decor/fenetre';
import * as THREE from 'three';

export interface Chauffe { programmes: number; textures: number; geometries: number; ms: number }

/** `lot` (T444) : ne dessine que ces objets-là, tous si absent ; plusieurs lots font ensemble ce que fait l'image entière. */
export function prechauffer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, lot?: ReadonlySet<THREE.Object3D>): Chauffe {
  const t0 = performance.now(), remettre: (() => void)[] = [], lots: THREE.InstancedMesh[] = [], porteurs: THREE.Mesh[] = [];
  scene.traverse(o => {
    if ((o as THREE.Light).isLight) return;
    // hors du lot : le masque de calques écarte l'objet de l'image et de la carte d'ombre, sans écarter ses enfants
    if (lot && !lot.has(o)) { const q = o.layers.mask; o.layers.mask = 0; remettre.push(() => { o.layers.mask = q; }); }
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

// T444 : le même travail, en tranches qui rendent la main (`pause`) et disent où elles en sont (`fait`, de 0 à 1).
type Pause = () => Promise<void>;
export type Fait = (part: number) => void;
type Dessinable = THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>;
const matieres = (o: Dessinable): THREE.Material[] => (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean);
/** Ce qui se dessine et n'a pas encore été préparé sous cette forme (géométrie et matières) ; `vus` retient ce qui l'a été. Un second
 *  passage après l'arrivée des paquets ne reprend ainsi que ce qu'ils ont apporté. */
export function aPreparer(scene: THREE.Object3D, vus: Map<THREE.Object3D, string>): Dessinable[] {
  const l: Dessinable[] = [];
  scene.traverse(x => { const o = x as Dessinable, d = o as unknown as { isMesh?: boolean; isPoints?: boolean; isLine?: boolean; isSprite?: boolean };
    if (!(d.isMesh || d.isPoints || d.isLine || d.isSprite) || !o.material || o.layers.mask === 0) return;
    const cle = [o.geometry?.uuid, ...matieres(o).map(m => m.uuid)].join();
    if (vus.get(o) !== cle) { vus.set(o, cle); l.push(o); } });
  return l;
}
const TRANCHE_MS = 24;
// Part du temps d'un programme passée à écrire et confier son texte ; le reste est au compilateur (émulation : 0,55 s sur 1,95)
const PART_TEXTE = 0.3;
/** Le journal d'un programme que la carte graphique a refusé, sinon null. À n'appeler que sur un programme fini : sinon l'appel attend. */
function refus(renderer: THREE.WebGLRenderer, p: { name?: string; program?: WebGLProgram }): string | null {
  const gl = renderer.getContext(); if (!p.program || gl.isContextLost() || gl.getProgramParameter(p.program, gl.LINK_STATUS)) return null;
  return `programme refusé (${p.name || 'sans nom'}) : ${gl.getProgramInfoLog(p.program) || 'sans détail'}`;
}
/** Tous les programmes refusés, ceux nés en jeu compris (rapport iPhone). */
export const programmesEnEchec = (renderer: THREE.WebGLRenderer): string[] => ((renderer.info.programs ?? []) as { name?: string; program?: WebGLProgram }[]).map(p => refus(renderer, p)).filter(x => x !== null);
/** Demande les programmes de `objets` dans chaque variante du décor, puis les attend, sans rien dessiner. Là où le compilateur travaille
 *  à côté du fil principal (KHR_parallel_shader_compile), ils se lient ensemble et on ne fait que regarder ; ailleurs chaque tranche
 *  attend les siens : tous demandés d'abord, le premier regard attendrait les cent autres d'un bloc. `faits` : ceux déjà attendus.
 *  Rien de fini pendant `patience` ms : on n'attend plus, le premier dessin attendra. */
export async function lierProgrammes(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, objets: Dessinable[], variantes: ((f: () => void) => void)[], faits: Set<unknown>, pause: Pause, fait: Fait, patience = 20000): Promise<void> {
  type Prog = { isReady(): boolean; getUniforms(): unknown; name?: string; program?: WebGLProgram };
  const n0 = faits.size, attendus = () => ((renderer.info.programs ?? []) as unknown as Prog[]).filter(p => !faits.has(p));
  let demande = 0; const total = Math.max(1, objets.length * variantes.length);
  /** Prend ce qui est lié, `TRANCHE_MS` au plus ; rend ce qui reste. */
  const prendre = (): number => {
    const t0 = performance.now(); let reste = 0;
    for (const p of attendus()) if (performance.now() - t0 < TRANCHE_MS && p.isReady()) { const r = refus(renderer, p); if (r) console.error(r); p.getUniforms(); faits.add(p); } else reste++;
    const lies = faits.size - n0; fait(demande / total * (PART_TEXTE + (1 - PART_TEXTE) * (lies + reste ? lies / (lies + reste) : 1)));
    return reste;
  };
  // le lot est donné à `compile` comme un faux parent : ses objets ne quittent pas la scène, dont les lumières et la brume servent
  const lot: Dessinable[] = [], parent = { traverse: (f: (o: THREE.Object3D) => void) => lot.forEach(f), traverseVisible: () => {} } as unknown as THREE.Object3D;
  for (const variante of variantes) for (let i = 0; i < objets.length;) {
    const t0 = performance.now(), i0 = i;
    variante(() => { do { lot.length = 0; lot.push(...objets.slice(i, i += 4)); renderer.compile(parent, camera, scene); } while (i < objets.length && performance.now() - t0 < TRANCHE_MS); });
    demande += Math.min(i, objets.length) - i0; await pause();
    prendre(); await pause();
  }
  for (let reste = prendre(), dernier = performance.now(); reste;) {
    const avant = reste; reste = prendre();
    if (reste < avant) { dernier = performance.now(); await pause(); }
    else if (performance.now() - dernier > patience) { console.warn('programmes : le compilateur ne répond plus'); return; }
    else await new Promise(f => setTimeout(f, 20));
  }
}
/** Envoie les textures des matières de `objets` (celles que portent leurs shaders partent avec les lots). */
export async function envoyerTextures(renderer: THREE.WebGLRenderer, objets: Dessinable[], pause: Pause, fait: Fait): Promise<void> {
  const l = new Set<THREE.Texture>();
  for (const o of objets) for (const m of matieres(o)) for (const v of Object.values(m)) { const x = v as THREE.Texture; if (x?.isTexture && x.version > 0 && x.image && !(x as THREE.ExternalTexture).isExternalTexture && !x.isRenderTargetTexture) l.add(x); }
  let k = 0, t0 = performance.now();
  for (const x of l) { renderer.initTexture(x); fait(++k / l.size); if (performance.now() - t0 > TRANCHE_MS) { await pause(); t0 = performance.now(); } }
}
const LOT_OCTETS = 1.5e6, LOT_OBJETS = 24, LOT_TEXTE = 150;
/** Coupe `objets` en lots d'un poids voisin (tampons encore à envoyer) ; `texte` (T472) : milliers de caractères des programmes qu'un objet
 *  est le premier à dessiner (sur une carte lente, 11 programmes d'un coup tenaient le fil 2,8 s, sans nouvelle de l'avancement). */
export function enLots(objets: Dessinable[], texte: (o: Dessinable) => number = () => 0): Set<THREE.Object3D>[] {
  const lots: Set<THREE.Object3D>[] = [], geos = new Set<THREE.BufferGeometry>(); let lot = new Set<THREE.Object3D>(), poids = 0, lu = 0;
  for (const o of objets) {
    const g = o.geometry, n = texte(o); let p = 0;
    if (g?.attributes && !geos.has(g)) { geos.add(g); for (const a of Object.values(g.attributes)) p += (a as THREE.BufferAttribute).array?.byteLength ?? 0; p += g.index?.array.byteLength ?? 0; }
    if (lot.size && (poids + p > LOT_OCTETS || lot.size >= LOT_OBJETS || (n > 0 && lu + n > LOT_TEXTE))) { lots.push(lot); lot = new Set(); poids = lu = 0; }
    lot.add(o); poids += p; lu += n;
  }
  if (lot.size) lots.push(lot);
  return lots;
}
/** Attend que la carte graphique ait fini ce qui lui a été donné, sans bloquer le fil (5 s au plus). Rend le temps qu'elle y a mis, au
 *  milieu des deux derniers regards ; null si elle n'a pas répondu. */
export async function graphiqueFini(renderer: THREE.WebGLRenderer, patience = 5000): Promise<number | null> {
  const gl = renderer.getContext() as WebGL2RenderingContext, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); if (!s) return null;
  gl.flush(); let avant = t0, fini: number | null = null;
  for (;;) {
    const etat = gl.clientWaitSync(s, 0, 0), t = performance.now();
    if (etat !== gl.TIMEOUT_EXPIRED) { fini = (avant + t) / 2 - t0; break; }
    if (t - t0 >= patience) break;
    avant = t; await new Promise(f => setTimeout(f, 4));
  }
  gl.deleteSync(s); return fini;
}
/** Les programmes liés des matières de `objets` (variantes du décor comprises), et leur poids. La carte prépare chacun à son premier
 *  dessin ; le temps qu'elle y met suit la longueur du texte (en milliers de caractères : 96 % des écarts entre lots en rendu logiciel). */
const textes = new WeakMap<object, number>();
function programmesDe(renderer: THREE.WebGLRenderer, objets: Iterable<THREE.Object3D>): Map<unknown, number> {
  const gl = renderer.getContext(), l = new Map<unknown, number>();
  for (const o of objets) for (const m of matieres(o as Dessinable)) for (const x of (renderer.properties.get(m) as { programs?: Map<string, unknown> }).programs?.values() ?? []) {
    const p = x as { vertexShader: WebGLShader; fragmentShader: WebGLShader };
    if (!textes.has(p)) textes.set(p, [p.vertexShader, p.fragmentShader].reduce<number>((s, y) => s + (gl.getShaderSource(y)?.length ?? 0) / 1000, 0));
    l.set(p, textes.get(p)!);
  }
  return l;
}
const somme = (l: Map<unknown, number>): number => { let s = 0; for (const x of l.values()) s += x; return s; };
/** L'image forcée de `prechauffer`, lot par lot, dans les deux variantes du décor. `dessines` : programmes déjà dessinés une fois.
 *  `fait` (T472) : part des objets passés, part du poids des programmes neufs dessinée, et ce poids. */
export async function chaufferEnLots(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, objets: Dessinable[], trame: <T>(f: () => T) => T, pause: Pause, dessines: Set<unknown>, fait: (objets: number, programmes: number, poids: number) => void): Promise<Chauffe> {
  const t0 = performance.now(), neufs = programmesDe(renderer, objets), pris = new Set<unknown>(dessines); let c: Chauffe = { programmes: 0, textures: 0, geometries: 0, ms: 0 }, vus = 0;
  for (const p of dessines) neufs.delete(p);
  const poids = somme(neufs); fait(0, 0, poids);
  const lots = enLots(objets, o => { let s = 0; for (const [p, n] of programmesDe(renderer, [o])) if (!pris.has(p)) { pris.add(p); s += n; } return s; });
  for (const lot of lots) {
    trame(() => prechauffer(renderer, scene, camera, lot)); await pause();
    c = prechauffer(renderer, scene, camera, lot); await graphiqueFini(renderer);
    vus += lot.size; for (const p of programmesDe(renderer, lot).keys()) { neufs.delete(p); dessines.add(p); }
    fait(vus / objets.length, poids ? 1 - somme(neufs) / poids : 1, poids); await pause();
  }
  return { ...c, ms: performance.now() - t0 };
}

/** T472 : la carte graphique essayée tôt, sur les premiers objets du décor (leur préparation n'est plus à faire ensuite). `poids` : des
 *  programmes dessinés ; `filMs` : temps pris au fil principal par ces dessins ; `carteMs` : temps de la carte ensuite. */
export interface Essai { programmes: number; poids: number; lienMs: number; filMs: number; carteMs: number }
/** Le montage attend l'essai TOT_MS au plus après l'envoi des dessins (`tot`, que l'appelant appelle aussi à la fin) : une carte rapide est jugée sans qu'il gêne la mesure, une
 *  carte lente finit pendant qu'il continue. Null : rien à mesurer, ou pas de réponse. */
const TOT_MS = 150;
export async function essayerGraphique(renderer: THREE.WebGLRenderer, scene: THREE.Scene, dessines: Set<unknown>, tot: () => void, patience = 15000): Promise<Essai | null> {
  const objets = aPreparer(scene, new Map()), cam = new THREE.PerspectiveCamera(60, 2, 0.5, 1600), tour = () => new Promise(f => setTimeout(f, 0));
  let garde = setTimeout(tot, TOT_MS);
  try {
    // ce que la carte avait déjà à faire (reflets du ciel) n'est pas compté
    await graphiqueFini(renderer, patience);
    const t0 = performance.now(); renderer.compile({ traverse: (f: (o: THREE.Object3D) => void) => objets.forEach(f), traverseVisible: () => {} } as unknown as THREE.Object3D, cam, scene);
    const l = programmesDe(renderer, objets);
    while ([...l.keys()].some(p => !(p as { isReady(): boolean }).isReady())) { if (performance.now() - t0 > patience) return null; await tour(); }
    const t1 = performance.now(); prechauffer(renderer, scene, cam, new Set<THREE.Object3D>(objets)); const t2 = performance.now();
    clearTimeout(garde); garde = setTimeout(tot, TOT_MS);
    const carteMs = await graphiqueFini(renderer, patience);
    for (const p of l.keys()) dessines.add(p);
    return l.size && carteMs !== null ? { programmes: l.size, poids: somme(l), lienMs: t1 - t0, filMs: t2 - t1, carteMs } : null;
  } finally { clearTimeout(garde); }
}

/**
 * Écran de chargement (T94) : l'élément `#charge` est écrit dans la page (index.html) et peint dès ses premiers octets, bien avant ce
 * script, et reste jusqu'à ce que tout soit prêt (T444) : l'accueil et JOUER n'apparaissent qu'ensuite. Son animation est une transformation CSS (@keyframes), prise en charge par le compositeur hors du fil
 * principal : elle continue pendant que celui-ci construit ou compile (non vérifié sur iPhone).
 */
export function indicateur(): { fondre(sansFondu: boolean): void } {
  const e = document.getElementById('charge') as HTMLDivElement;
  let retrait = 0;
  e.ontransitionend = ev => { if (ev.target === e && e.className === 'fini') retirer(); };
  const retirer = () => { clearTimeout(retrait); e.className = ''; e.style.display = 'none'; };
  return {
    /** Tout est prêt : l'écran d'accueil, dessous sur le même fond, apparaît en fondu et reçoit les touchers tout de suite (`.fini`). */
    fondre(sansFondu) {
      e.dataset.ok = '1';
      if (sansFondu) { retirer(); return; }
      // retrait à la fin du fondu lui-même : il ne part qu'à la première image affichée, parfois bien après cet appel (fil principal
      // occupé), et une minuterie courte le couperait. Celle de 2 s sert quand aucun fondu n'a lieu (animations réduites) : l'écran
      // est alors déjà transparent et laisse passer les touchers
      e.className = 'fini'; clearTimeout(retrait); retrait = window.setTimeout(retirer, 2000);
    },
  };
}
