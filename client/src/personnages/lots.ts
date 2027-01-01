// Lots (T431) : plusieurs maillages instanciés du même matériau dessinés en un seul appel. Les niveaux de détail d'un modèle (foule,
// corps du paquet) et les quatre objets portés avaient chacun leur appel, avec son programme, ses attributs et ses uniformes à reposer,
// pour deux ou trois personnes. Un lot met bout à bout les sommets de ses morceaux dans une géométrie et les dessine par
// multiDrawElementsInstancedWEBGL (WEBGL_multi_draw, iOS 15 et plus) : mêmes triangles, mêmes instances, mêmes nuanceurs de pixels, un seul
// changement d'état. Le GPU reçoit toujours un dessin par morceau : c'est le travail du fil principal et de WebGL qui baisse.
// Chaque morceau commence à l'instance 0 (WebGL n'a pas d'instance de départ) : les valeurs par personne ne peuvent donc pas être
// des attributs d'instance. Elles sont dans une petite texture, une rangée par morceau, et le sommet dit de quel morceau il est.
// Les maillages d'origine restent dans la scène comme fiches (nombre, matrices, teintes) sans jamais être dessinés : calque vide.
// Sans l'extension, ou avec « ?lots=0 » pour comparer sur un téléphone, les morceaux partent un par un, sans rien reposer entre eux.
import * as THREE from 'three';

const UN_PAR_UN = typeof location !== 'undefined' && /[?&]lots=0\b/.test(location.search);
interface MultiDessin { multiDrawElementsInstancedWEBGL(mode: number, nb: Int32Array, o0: number, type: number, debuts: Int32Array, o1: number, inst: Int32Array, o2: number, n: number): void }

/** Valeurs par personne d'un lot : `texels` de quatre flottants par instance, une rangée par morceau. */
export class Fiches {
  readonly data: Float32Array; readonly tex: THREE.DataTexture;
  private plages: { start: number; count: number }[]; private pas: number;
  constructor(readonly cap: number, readonly texels: number, readonly morceaux: number) {
    this.pas = cap * texels * 4; this.data = new Float32Array(this.pas * morceaux);
    this.tex = new THREE.DataTexture(this.data, cap * texels, morceaux, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    this.plages = Array.from({ length: morceaux }, (_, j) => ({ start: j * this.pas, count: 0 }));
  }
  /** Premier flottant de l'instance k du morceau j. */
  ou(j: number, k: number): number { return j * this.pas + k * this.texels * 4; }
  /** Les trois premières lignes d'une matrice d'instance (tableau `m` de three, par colonnes), dans les trois premiers texels. */
  matrice(o: number, m: ArrayLike<number>, i: number): void { const d = this.data; for (let l = 0; l < 3; l++) for (let c = 0; c < 4; c++) d[o + l * 4 + c] = m[i + c * 4 + l]; }
  /** Les n premières instances du morceau j partent au GPU avec la prochaine image (les mêmes objets à chaque image, sans allocation). */
  envoyer(j: number, n: number): void {
    const p = this.plages[j], l = this.tex.updateRanges; p.start = j * this.pas; p.count = n * this.texels * 4;
    if (!n) return;
    for (let k = 0; k < l.length; k++) if (l[k] === p) { this.tex.needsUpdate = true; return; }
    l.push(p); this.tex.needsUpdate = true;
  }
}

/** Ce qu'un nuanceur lit dans les fiches. `niveau` : expression GLSL du morceau du sommet ; `avant` : ce qui la précède ; `champs` : attributs
 *  remplacés, et leur valeur dans les texels lotT( n ) ; `matrice` : la matrice d'instance est dans les texels 0 à 2 (sinon l'identité). */
export interface Plan { avant?: string; niveau: string; champs: readonly (readonly [nom: string, valeur: string])[]; matrice: boolean }
/** Classe de sommet (0 à 7) et morceau (× 8) dans le même attribut `nom` : aucun attribut de plus. */
export const parClasse = (nom: string): Pick<Plan, 'niveau' | 'champs'> => ({ niveau: `int( ${nom}N + 0.5 ) / 8`, champs: [[nom, `mod( ${nom}N, 8.0 )`]] });
/** Morceau par rang de sommet : à partir de uLotNv, le second. */
export const PAR_RANG: Pick<Plan, 'avant' | 'niveau'> = { avant: 'uniform int uLotNv;', niveau: 'gl_VertexID >= uLotNv ? 1 : 0' };

/** Le texte du nuanceur de sommets, ses attributs d'instance lus dans les fiches. Le nombre de places vient de la taille de la texture, jamais du
 *  texte : le programme est partagé avec les gabarits, dont les fiches n'ont qu'une place. */
export function texteLot(vs: string, plan: Plan, texels: number): string {
  let lu = '';
  for (const [nom, valeur] of plan.champs) {
    const re = new RegExp(`attribute\\s+(float|vec[234])\\s+${nom}\\s*;`), propre = valeur.includes(nom + 'N');
    if (!re.test(vs)) throw new Error('lots : attribut ' + nom);
    vs = vs.replace(re, (_, t: string) => (propre ? `attribute ${t} ${nom}N; ` : '') + `${t} ${nom};`); lu += `${nom} = ${valeur}; `;
  }
  // la ligne des os d'un corps du paquet est son rang d'instance : les morceaux se suivent dans la même texture
  vs = vs.replace(/\bgl_InstanceID\b/g, 'lotLigne');
  const tete = `#define USE_INSTANCING
uniform highp sampler2D uLot; int lotLigne; ivec2 lotOu; ${plan.avant ?? ''} ${plan.matrice ? 'mat4 instanceMatrix;' : 'const mat4 instanceMatrix = mat4( 1.0 );'}
#define lotT( n ) texelFetch( uLot, lotOu + ivec2( n, 0 ), 0 )
`;
  const m = plan.matrice ? 'vec4 lotA = lotT( 0 ), lotB = lotT( 1 ), lotC = lotT( 2 ); instanceMatrix = mat4( lotA.x, lotB.x, lotC.x, 0.0, lotA.y, lotB.y, lotC.y, 0.0, lotA.z, lotB.z, lotC.z, 0.0, lotA.w, lotB.w, lotC.w, 1.0 );' : '';
  return tete + vs.replace('void main() {', `void main() {
	{ int lotJ = ${plan.niveau}; lotLigne = lotJ * ( textureSize( uLot, 0 ).x / ${texels} ) + gl_InstanceID; lotOu = ivec2( gl_InstanceID * ${texels}, lotJ ); ${m} ${lu}}`);
}
/** T1398 : les commentaires et les retraits d'un nuanceur ne partent pas à la carte : ce texte compte dans le plafond du chargement (test/elague.test.ts). */
export const sansNotes = (s: string): string => s.replace(/^[ \t]*\/\/.*\n|[ \t]+\/\/.*$|^[ \t]+/gm, '');
/** Fait lire au matériau (sur place) ses valeurs d'instance dans les fiches `f` ; `rang` : premier sommet du second morceau (PAR_RANG). */
export function lotir<T extends THREE.Material>(mat: T, plan: Plan, f: Fiches, rang = 0): T {
  const avant = mat.onBeforeCompile, cle = mat.customProgramCacheKey, tex = { value: f.tex }, nv = { value: rang };
  mat.onBeforeCompile = (sh, r) => { avant.call(mat, sh, r); sh.uniforms.uLot = tex; if (plan.avant) sh.uniforms.uLotNv = nv; sh.vertexShader = sansNotes(texteLot(sh.vertexShader, plan, f.texels)); sh.fragmentShader = sansNotes(sh.fragmentShader); };
  mat.customProgramCacheKey = () => cle.call(mat) + '-lot';
  return mat;
}

/** Géométries bout à bout (mêmes attributs de sommet, ceux d'instance laissés de côté) ; `classe` : attribut où s'écrit le morceau, rangé sous le nom que lit parClasse.
 *  Rend aussi le premier indice et le nombre d'indices de chaque morceau. */
export function boutABout(gs: readonly THREE.BufferGeometry[], classe: string, rangs: readonly number[]): { g: THREE.InstancedBufferGeometry; debuts: number[]; nombres: number[] } {
  const g = new THREE.InstancedBufferGeometry(), nv = gs.reduce((s, q) => s + q.getAttribute('position').count, 0), ni = gs.reduce((s, q) => s + q.index!.count, 0);
  for (const nom of Object.keys(gs[0].attributes)) {
    const a = gs[0].getAttribute(nom) as THREE.BufferAttribute; if ((a as unknown as { isInstancedBufferAttribute?: boolean }).isInstancedBufferAttribute) continue;
    const t = new (a.array.constructor as new (n: number) => Float32Array)(nv * a.itemSize); let o = 0;
    gs.forEach((q, j) => { const b = q.getAttribute(nom) as THREE.BufferAttribute; t.set(b.array, o); if (nom === classe) for (let i = 0; i < b.array.length; i++) t[o + i] += rangs[j] * 8; o += b.array.length; });
    g.setAttribute(nom === classe ? nom + 'N' : nom, new THREE.BufferAttribute(t, a.itemSize, a.normalized));
  }
  const ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), debuts: number[] = [], nombres: number[] = []; let v = 0, o = 0;
  for (const q of gs) { const s = q.index!.array; for (let i = 0; i < s.length; i++) ix[o + i] = s[i] + v; debuts.push(o); nombres.push(s.length); o += s.length; v += q.getAttribute('position').count; }
  g.setIndex(new THREE.BufferAttribute(ix, 1)); g.instanceCount = 0; return { g, debuts, nombres };
}

/** Le maillage dessiné d'un lot. three pose l'état (programme, attributs, uniformes) puis ne dessine rien (aucune instance) ; les
 *  morceaux partent juste après, dans cet état. Invisible quand personne n'y est : alors même l'état n'est pas posé. */
export class Lot extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material> {
  private debuts!: Int32Array; private nombres!: Int32Array; private inst!: Int32Array; private actif!: { d: Int32Array; n: Int32Array; i: Int32Array };
  constructor(nom: string, g: THREE.InstancedBufferGeometry, mat: THREE.Material, debuts: readonly number[], nombres: readonly number[], ordre: number) {
    super(g, mat); this.name = nom; this.renderOrder = ordre; this.frustumCulled = false; this.castShadow = false; this.receiveShadow = false; this.visible = false;
    this.morceaux(debuts, nombres);
  }
  /** Premier indice et nombre d'indices de chaque morceau, dans l'ordre où ils sont dessinés. */
  morceaux(debuts: readonly number[], nombres: readonly number[]): void {
    const n = debuts.length, avant = this.inst; this.debuts = Int32Array.from(debuts); this.nombres = Int32Array.from(nombres); this.inst = new Int32Array(n); if (avant?.length === n) this.inst.set(avant);
    this.actif = { d: new Int32Array(n), n: new Int32Array(n), i: new Int32Array(n) };
  }
  /** n personnes dans le morceau j ; un morceau sans triangle n'en a jamais. */
  compter(j: number, n: number): void { this.inst[j] = this.nombres[j] ? n : 0; let s = 0; for (let k = 0; k < this.inst.length; k++) s += this.inst[k]; this.visible = s > 0; }
  /** Personnes de chaque morceau (tests, mesures). */
  get personnes(): readonly number[] { return Array.from(this.inst); }
  override onAfterRender = (renderer: THREE.WebGLRenderer, _s: THREE.Scene, _c: THREE.Camera, geo: THREE.BufferGeometry): void => {
    const gl = renderer.getContext() as WebGL2RenderingContext, ix = geo.index!.array, type = ix.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, a = this.actif; let n = 0, tri = 0;
    for (let k = 0; k < this.inst.length; k++) if (this.inst[k]) { a.d[n] = this.debuts[k] * ix.BYTES_PER_ELEMENT; a.n[n] = this.nombres[k]; a.i[n++] = this.inst[k]; tri += this.nombres[k] * this.inst[k]; }
    if (!n) return;
    const ext = UN_PAR_UN || !renderer.extensions.has('WEBGL_multi_draw') ? null : renderer.extensions.get('WEBGL_multi_draw') as MultiDessin;
    if (n > 1 && ext) { ext.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, a.n, 0, type, a.d, 0, a.i, 0, n); renderer.info.update(tri, gl.TRIANGLES, 1); return; }
    for (let k = 0; k < n; k++) { gl.drawElementsInstanced(gl.TRIANGLES, a.n[k], type, a.d[k], a.i[k]); renderer.info.update(a.n[k], gl.TRIANGLES, a.i[k]); }
  };
}
/** Un maillage devient la fiche d'un lot : compté et rempli comme avant, jamais dessiné ni envoyé au GPU. Calque vide pour l'image, aucun
 *  matériau pour la compilation d'avant le départ (renderer.compile ignore les calques et ajoutait trois programmes). */
export function fiche(im: THREE.InstancedMesh): void { im.layers.disableAll(); im.material = []; }
