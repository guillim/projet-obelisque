// Les pièces de la ville lointaine que des lieux remplacent (jardin, Louvre, rue de Rivoli, quai, bas des Champs-Élysées) partent en un seul appel de dessin. Les lieux les
// cachent une à une (`remplace`), elles gardent donc chacune leur maillage nommé, que zones.ts cache et montre comme avant ; mais ces maillages ne sont
// plus dessinés (couche vide) : `lieux-loin`, leur réunion, lit leur état à chaque image et n'envoie que celles qui se voient (fenetre.ts).
import * as THREE from 'three';
import { suivreRenvois } from '../soleil';
import { fenetrer } from './fenetre';

/** `coupe` : premier indice de la fin de la pièce, dessinée seulement quand `pres` le dit (baies du Louvre). `si` : condition de plus
 *  pour la montrer, relue à chaque image (T558 : le musée d'Orsay suit le front de la rive gauche). */
export interface PieceLoin { m: THREE.Mesh; coupe?: number; pres?: () => boolean; si?: () => boolean }

const coller = (l: readonly THREE.BufferAttribute[]): THREE.BufferAttribute => {
  const out = new Float32Array(l.reduce((n, a) => n + a.array.length, 0)); let o = 0;
  for (const a of l) { out.set(a.array, o); o += a.array.length; }
  return new THREE.BufferAttribute(out, l[0].itemSize);
};

/** Réunit des maillages de même matériau, posés à l'origine. */
export function reunirLieux(scene: THREE.Scene, pieces: readonly PieceLoin[]): THREE.Mesh {
  const G = pieces.map(p => p.m.geometry), g = new THREE.BufferGeometry();
  for (const nom of ['position', 'uv']) {
    const a = coller(G.map(q => q.attributes[nom] as THREE.BufferAttribute)); g.setAttribute(nom, a);
    // chaque pièce lit désormais son morceau du tampon commun : aucune copie de plus en mémoire
    let o = 0; for (const q of G) { const n = q.attributes[nom].array.length; q.setAttribute(nom, new THREE.BufferAttribute((a.array as Float32Array).subarray(o, o + n), a.itemSize)); o += n; }
  }
  // T435 : les couleurs de Noël sont recuites pièce par pièce, à la première visite ; inscrit après elles, on colle ce qu'elles viennent de poser
  const couleurs = () => coller(G.map(q => q.attributes.color as THREE.BufferAttribute)), jour = couleurs(); let noel: THREE.BufferAttribute | null = null;
  g.setAttribute('color', jour); suivreRenvois(monde => { g.setAttribute('color', monde === 'noel' ? noel ??= couleurs() : jour); });
  const idx: number[] = [], coupes: number[] = [], parts: [PieceLoin, boolean][] = []; let s = 0;
  pieces.forEach((p, k) => {
    const ix = G[k].index!.array; if (k) coupes.push(idx.length); parts.push([p, false]);
    if (p.coupe !== undefined) { coupes.push(idx.length + p.coupe); parts.push([p, true]); }
    for (let i = 0; i < ix.length; i++) idx.push(ix[i] + s);
    s += G[k].attributes.position.count;
  });
  g.setIndex(idx);
  const loin = new THREE.Mesh(g, pieces[0].m.material); loin.name = 'lieux-loin'; loin.matrixAutoUpdate = false; loin.frustumCulled = false; scene.add(loin);
  // `zc` : raisons pour lesquelles une zone la retire de la couche dessinée (`couche`, zones/zones.ts)
  fenetrer(loin, coupes, Infinity, k => { const [{ m, pres, si }, fin] = parts[k]; return m.visible && !m.userData.zc && (!fin || pres!()) && (!si || si()); });
  const taire = () => { for (const { m } of pieces) m.layers.mask = 0; }, prev = scene.onBeforeRender;
  scene.onBeforeRender = (...a) => { prev.apply(scene, a); taire(); }; taire();
  return loin;
}
