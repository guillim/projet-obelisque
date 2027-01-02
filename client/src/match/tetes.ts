// T1451 : les têtes détaillées des plans de visage. Chargées après l'entrée au stade, une à la fois et `VIVANTES` au plus, fabriquées par tranches, puis
// montrées à la coupe d'un plan de visage seulement : la tête, le cou et le haut du maillot du corps se retirent le temps du plan. Une tête qui n'est pas prête
// une seconde avant ne sert pas à ce plan. Hors d'un plan de visage : deux comparaisons par image.
import * as THREE from 'three';
import { N_J, PHASE, PSG, campDe, type Match } from '@shared/match-types';
import { vcSmooth } from '../decor/outils';
import { hdEnvoyer, hdLiberer } from '../hd';
import { leMatch } from '../jeu/match-etat';
import { auteurDuBut, VISAGES } from '../jeu/match-visages';
import { camera, people, renderer, scene } from '../jeu/monde';
import { coupeTenue, corpsMotif } from '../personnages/motifs';
import { GENRE_FOULE } from '../personnages/rendu';
import { B, NB } from '../personnages/squelette';
import { OMBRE_CENTRE } from '../soleil';
import { ALLURES, tenueDe } from './allures';
import { habitDe, MODELES, nombres } from './corps';
import { PROGRAMMES_TETES, rendreProgrammes, reprendreProgrammes } from './programmes';
import { cachee, CALE, DIFFUSION, diffusion, fentes, habiller, OS, PAR_BRIN, partCou, paupiere, planter, reliefs } from './tetes-corps';
import { BRINS, FIN, OEIL, PEAU, TETE_U } from './tetes-nuances';
import { charger, Paquet, possible, type Joueur, type Pousse } from './tetes-paquet';
import { cils, combien, pousser, serrerBrins, touffes, type Touffe } from './tetes-pousse';
import { BUTEURS, COMMUN, TABLE } from './tetes-table';

/** Têtes gardées à la fois ; travail par image (ms) ; avance (s) d'une tête sur le plan qui la montre ; part de la coupe que l'ombre portée couvre. */
const VIVANTES = 3, TRANCHE_MS = 4, AVANCE = 1, COQUE = 0.8;
/** Carte d'ombre du jeu resserrée sur la tête : demi-côté et demi-profondeur (m), centre sous la tête (cm). */
const OMBRE = { demi: 0.34, fond: 1, bas: -11, biais: -0.002, normale: 0.003 } as const;
/** Regard : bornes vers l'objectif (rad, côté et hauteur), petits écarts et leur cadence (s). Paupières : cadence et durée d'un clignement (s). */
const VIE = { lacet: 0.24, tangage: 0.12, ecart: 0.055, pas: 0.85, cligne: 2.3, duree: 0.17 } as const;
/** Paupière relevée, en part de sa course : toujours un peu, grand au but, où il rit vers le soleil sans cligner. */
const OUVRE = { repos: 0.08, but: 0.24 } as const;
/** Ton moyen (luminance linéaire) de la peau du corps au gain 1, celui de `nombres` (corps.ts) pour le modèle `court` : mesuré à l'image sur les bras. */
const PEAU_CORPS = 0.36;

/** La carte graphique garde la copie, le fil principal s'en défait. */
function lacher(this: { array: unknown }): void { this.array = null; }
type Tableau = Float32Array | Int16Array | Uint16Array | Int8Array | Uint8Array;
const attribut = (a: Tableau, n: number, normal = false): THREE.BufferAttribute => new THREE.BufferAttribute(a, n, normal).onUpload(lacher as unknown as () => void);
/** Trois nombres de -1 à 1 sur quatre, alignés. */
function serrer<T extends Int8Array | Int16Array>(a: Float32Array, T: new (n: number) => T, garde?: number[]): T {
  const n = garde ? garde.length : a.length / 3, r = new T(n * 4), k = r.BYTES_PER_ELEMENT === 1 ? 127 : 32767;
  for (let i = 0; i < n; i++) { const g = garde ? garde[i] : i; for (let c = 0; c < 3; c++) r[4 * i + c] = Math.round(Math.max(-1, Math.min(1, a[3 * g + c])) * k); }
  return r;
}
const choisir = (a: Float32Array, n: number, garde: number[]): Float32Array => { const r = new Float32Array(garde.length * n); garde.forEach((g, i) => { for (let c = 0; c < n; c++) r[i * n + c] = a[g * n + c]; }); return r; };

export function matiere(S: { s: string; f: string }, u: Record<string, unknown>, o: THREE.ShaderMaterialParameters = {}): THREE.ShaderMaterial {
  const uniforms: Record<string, THREE.IUniform> = { ...TETE_U }; for (const k in u) uniforms[k] = { value: u[k] };
  return new THREE.ShaderMaterial({ vertexShader: S.s, fragmentShader: S.f, uniforms, side: THREE.DoubleSide, ...o });
}
const LARME: THREE.ShaderMaterialParameters = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
function maille(g: THREE.BufferGeometry, m: THREE.Material, ordre = 0): THREE.Mesh {
  // ni tri ni bornes à calculer sur des tableaux déjà partis
  g.boundingSphere ??= new THREE.Sphere(new THREE.Vector3(), 60); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = ordre; o.userData.devant = false; return o;
}
function porteur(g: THREE.BufferGeometry, m: THREE.Material): THREE.InstancedMesh {
  const o = new THREE.InstancedMesh(g, m, 1); o.setMatrixAt(0, new THREE.Matrix4()); o.count = 0; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 60); o.castShadow = true; o.onBeforeShadow = () => { o.count = 1; }; o.onAfterShadow = () => { o.count = 0; }; o.frustumCulled = false; o.matrixAutoUpdate = false; return o;
}
function geometrie(at: Record<string, THREE.BufferAttribute>, ind: Uint16Array): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(attribut(ind, 1)); return g; }
/** Le ruban d'un brin : (place le long du brin, côté). */
function ruban(pas: number, brins: Int16Array, frise: Int16Array | null): THREE.InstancedBufferGeometry {
  const p: number[] = [], i: number[] = []; for (let k = 0; k < pas; k++) { p.push(k / pas, -1, k / pas, 1); i.push(2 * k, 2 * k + 1, 2 * k + 2); if (k < pas - 1) i.push(2 * k + 1, 2 * k + 3, 2 * k + 2); } p.push(1, 0);
  const g = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(brins, PAR_BRIN); b.onUpload(lacher as unknown as () => void);
  g.setAttribute('position', attribut(Float32Array.from(p), 2)); g.setIndex(attribut(Uint16Array.from(i), 1)); [['p0', 3, 0], ['p1', 3, 3], ['p2', 3, 6], ['p3', 3, 9], ['nr', 4, 12], ['d', 4, 16]].forEach(([n, t, o]) => g.setAttribute(n as string, new THREE.InterleavedBufferAttribute(b, t as number, o as number, true)));
  if (frise) g.setAttribute('frise', new THREE.InstancedBufferAttribute(frise, 2, true).onUpload(lacher as unknown as () => void)); g.instanceCount = brins.length / PAR_BRIN; return g;
}

/** Ce que toutes les têtes partagent. */
interface Commun { uv: Float32Array; ind: Uint16Array; /** la peau telle qu'on la dessine, et la coque qui porte ombre : moins de triangles, mêmes sommets */ indL: Uint16Array; indO: Uint16Array; visageL: number; sommet: Uint8Array; visage: number; oeilI: Uint16Array; blanc: THREE.Texture; maille: THREE.Texture; diff: THREE.DataTexture; M: Record<'pos' | 'nor' | 'tan' | 'uv' | 'libre' | 'cuit', Float32Array> & { ind: Uint16Array } }
interface Tete { rang: number; groupe: THREE.Group; /** place dans `uOs` que suit chaque forme qui porte ombre */ ombres: { o: THREE.Mesh; os: number }[]; globes: number[][]; /** à elle seule */ cartes: THREE.Texture[]; /** fichiers de cartes qu'elle tient */ partages: string[]; /** brins par côté de la tête, et leur grosseur */ brins: { o: THREE.Mesh; touffe: Touffe; gros: number }[]; /** s, horloge du téléphone */ depuis: number }

function carte(p: Paquet, nom: string, srgb: boolean, attente: Promise<void>[], net = 4): THREE.Texture { const e = hdEnvoyer(p.carte(nom), srgb, net); if (!e) throw new Error('tête : cartes refusées'); attente.push(e.fin); return e.t; }
function* preparerCommun(p: Paquet, attente: Promise<void>[]): Generator<void, Commun> {
  const M = { pos: p.lire('mPos'), nor: p.lire('mNor'), tan: p.lire('mTan'), uv: p.lire('mUv'), libre: p.lire('mLibre'), cuit: p.lire('mCuit'), ind: p.brut('mInd') as Uint16Array }; yield;
  const diff = new THREE.DataTexture(yield* diffusion(), DIFFUSION.l, DIFFUSION.h); diff.magFilter = diff.minFilter = THREE.LinearFilter; diff.needsUpdate = true;
  return { uv: p.lire('uv'), ind: p.brut('ind') as Uint16Array, sommet: p.brut('sommet') as Uint8Array, visage: p.doc.visage!, indL: p.brut('indL') as Uint16Array, indO: p.brut('indO') as Uint16Array, visageL: p.doc.visageL!, oeilI: p.brut('oeilI') as Uint16Array, blanc: carte(p, 'blanc', true, attente), maille: carte(p, 'maille', false, attente), diff, M };
}
/** Les brins d'une famille : livrés un à un, ou à faire pousser. */
function* planterFamille(k: string, n: number, pousse: Pousse, p: Paquet, c: Commun, t: { pos: Float32Array; nor: Float32Array; tan: Float32Array; coupe: Float32Array; cuit: Float32Array }, cil: ((x: number, y: number, z: number) => number) | null): Generator<void, { b: Int16Array; frise: Int16Array | null }> {
  if (p.a(k + 'F')) return { b: yield* planter(n, { F: p.brut(k + 'F'), W: p.lire(k + 'W'), P: p.lire(k + 'P'), N: p.lire(k + 'N'), G: p.lire(k + 'G') }, c.ind, t.pos, t.nor, t.tan, k.startsWith('cheveux') ? t.coupe : null, cil), frise: null };
  if (p.a(k + 'R')) return yield* serrerBrins(cils(p.lire(k + 'R'), p.lire(k + 'P'), p.lire(k + 'N'), p.lire(k + 'G')), cil);
  const de = k.replace('2', ''), g = { I: p.brut(de + 'I'), P: p.lire(de + 'P'), D: [p.brut(de + 'D0'), p.a(de + 'D1') ? p.brut(de + 'D1') : null] as const }; yield;
  return yield* serrerBrins(yield* pousser(k, pousse, g, { ind: c.ind, visage: c.visage, uv: c.uv, ...t }), null);
}
/** Fabrique la tête `j` du joueur `rang`, sur le corps de la place `place` ; `cartes` : les siennes, et celles qu'elle partage, par nom. */
function* fabriquer(rang: number, place: number, j: Joueur, p: Paquet, c: Commun, attente: Promise<void>[], cartes: THREE.Texture[], commune: (nom: string) => THREE.Texture, partages: string[]): Generator<void, Tete> {
  const pos = p.lire('pos'), coupe = p.lire('coupe'), D = p.doc, globes = D.globes!, h = habitDe(rang, ALLURES[rang]), corps = people.maillage(place), V = (a: number[]): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]); yield;
  const { nor, tan } = yield* reliefs(pos, c.uv, c.ind, c.sommet, p.brut('retI') as Uint16Array, p.lire('retN')), f = fentes(pos, globes), cil = (x: number, y: number, z: number): number => paupiere(x, y, z, f, globes); yield;
  const groupe = new THREE.Group(), deux = matiere, calques = [0, 1].map(k => { const t = carte(p, 'calque' + k, false, attente); cartes.push(t); return t; }), cuit = p.lire('cuit'), brins: Tete['brins'] = [];
  for (const [k, q] of Object.entries(D.brins!)) {
    const C = j.poils[k.replace('2', '')], gros = C.gros ?? 2.1, { b, frise } = yield* planterFamille(k, q.n ?? 0, q as unknown as Pousse, p, c, { pos, nor, tan, coupe, cuit }, k === 'cils' ? cil : null); yield;
    const m = deux(BRINS, { uLarge: q.large, uTeinte: V(C.teinte), uPointe: V(C.pointe), uBrille: C.brille, uEpais: C.epais, uGros: gros, uRas: C.ras ?? (k === 'barbe' ? 1 : 0), uRacine: C.racine });
    for (const touffe of yield* touffes(b, frise, k.startsWith('cheveux') || k === 'barbe')) { const o = maille(ruban(q.pas, touffe.b, touffe.frise), m, 2); touffe.b = touffe.frise = null!; groupe.add(o); brins.push({ o, touffe, gros }); } yield;
  }
  const o = new THREE.Vector3(), rangs = new Int8Array(NB).fill(-1); OS.forEach((n, k) => { rangs[B[n]] = k; }); people.os(place, B.upperarm_l, new THREE.Matrix4(), o);
  // la coque de la coupe, puis la peau rentre sous le col
  const coque = new Float32Array(pos.length), ic: number[] = []; const cache = new Uint8Array(pos.length / 3); for (let i = 0; i < cache.length; i++) cache[i] = +cachee(pos[3 * i], pos[3 * i + 1]);
  for (let i = 0; i < coque.length; i++) coque[i] = pos[i] + nor[i] * coupe[i / 3 | 0] * COQUE;
  for (let t = 0; t < c.indO.length; t += 3) { const v = 3 * c.indO[t]; if (partCou(pos[v + 1], pos[v + 2]) < 0.5) ic.push(c.indO[t], c.indO[t + 1], c.indO[t + 2]); } yield;
  const H = yield* habiller(corps, rangs, pos, nor, cil, c.M), m = H.maillot; yield;
  const peau = (I: Uint16Array): Uint16Array => { const r: number[] = []; for (let t = 0; t < I.length; t += 3) if (!cache[I[t]] || !cache[I[t + 1]] || !cache[I[t + 2]]) r.push(I[t], I[t + 1], I[t + 2]); return Uint16Array.from(r); };
  const at = { position: attribut(pos, 3), normal: attribut(serrer(nor, Int16Array), 4, true), tangente: attribut(serrer(tan, Int16Array), 4, true), uv: attribut(c.uv.slice(), 2), libre: attribut(serrer(p.lire('libre'), Int8Array), 4, true), cuit: attribut(cuit, 3), plus: attribut(H.peau.plus, 3), os: attribut(H.peau.os, 4), poids: attribut(H.peau.poids, 4, true) }; yield;
  for (const k of [0, 1]) groupe.add(maille(geometrie(at, peau(k ? c.indL.subarray(c.visageL) : c.indL.subarray(0, c.visageL))), deux(PEAU, { uTissu: 0, uCoul: commune('teinte' + k), uRelief: commune('relief' + k), uCalque: calques[k], uGain: V(j.gain), uDiff: c.diff, uDiffus: j.peau.diffus, uHuile: j.peau.huile, uForce: j.peau.force, uHaut: new THREE.Color(...h.haut) }))); yield;
  const tissu = { position: attribut(m.pos, 3), normal: attribut(serrer(m.nor, Int16Array), 4, true), tangente: attribut(serrer(c.M.tan, Int8Array, m.garde), 4, true), uv: attribut(choisir(c.M.uv, 2, m.garde), 2), libre: attribut(serrer(c.M.libre, Int8Array, m.garde), 4, true), cuit: attribut(choisir(c.M.cuit, 3, m.garde), 3), plus: attribut(m.plus, 3), os: attribut(m.os, 4), poids: attribut(m.poids, 4, true) };
  const e = corpsMotif(o), dessous = new Float32Array(m.pos.length); for (let i = 0; i < dessous.length; i++) dessous[i] = m.pos[i] - m.nor[i] * 0.6;
  const drap = deux(PEAU, { uTissu: 1, uRelief: c.maille, uHaut: new THREE.Color(...h.haut), uBas: new THREE.Color(...h.bas), uCode: h.motif, uCoupe: new THREE.Vector3(coupeTenue(MODELES[ALLURES[rang].corps].rang).x, e.x, e.y) }); groupe.add(maille(geometrie(tissu, m.ind), drap)); yield;
  // le blanc de l'œil : celui de la tête quand elle l'apporte (T1459), sinon le commun
  const blanc = p.doc.cartes?.blanc ? carte(p, 'blanc', true, attente) : c.blanc; if (blanc !== c.blanc) cartes.push(blanc);
  groupe.add(maille(geometrie({ position: attribut(p.lire('oeilP'), 3), normal: attribut(serrer(p.lire('oeilN'), Int8Array), 4, true), creux: attribut(p.lire('oeilC'), 2) }, c.oeilI.slice()), deux(OEIL, { uIris: commune('iris'), uBlanc: blanc, uPupille: j.oeil.pupille, uIntensite: j.oeil.intensite }, LARME), 3));
  // portent ombre, et ne se dessinent pas ; la tête d'un bloc, le maillot avec le haut du dos. Par exemplaires et avec la matière de ombres.ts : ses
  // programmes sont déjà liés, un maillage simple en demandait un de plus
  const ombres = [{ o: porteur(geometrie({ position: attribut(coque, 3), normal: at.normal }, Uint16Array.from(ic)), vcSmooth), os: 0 }, { o: porteur(geometrie({ position: attribut(dessous, 3), normal: tissu.normal }, m.ind.slice()), vcSmooth), os: 2 }];
  for (const { o: s } of ombres) groupe.add(s);
  return { rang, groupe, ombres, globes, cartes, partages, brins, depuis: 0 };
}
function liberer(t: Tete): void { for (const o of t.groupe.children) { (o as THREE.Mesh).geometry.dispose(); if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); else ((o as THREE.Mesh).material as THREE.Material).dispose(); } t.cartes.forEach(hdLiberer); t.partages.forEach(rendre); t.groupe.removeFromParent(); }

interface Etat { place0: number; coupe: AbortController; racine: THREE.Group; amorces: THREE.Group; images: number; soleil: THREE.DirectionalLight; commun: Commun | null; /** rang dans le match → tête */ table: Record<string, Joueur> | null; /** cartes partagées, et combien de têtes s'en servent */ partages: Map<string, { cartes: Record<string, THREE.Texture>; n: number }>; tetes: Tete[]; /** rang en cours, -1 : rien */ travail: number; refus: Set<number>; recu: number }
/** Une tête de moins sur ce fichier de cartes ; la dernière le rend. */
function rendre(nom: string): void { const e = E, q = e?.partages.get(nom); if (!q || --q.n > 0) return; e!.partages.delete(nom); for (const k in q.cartes) hdLiberer(q.cartes[k]); }
let E: Etat | null = null, montree: Tete | null = null, debut = 0;
const souffler = (): Promise<void> => new Promise(r => { const fin = (): void => { clearTimeout(filet); r(); }, filet = setTimeout(fin, 100); requestAnimationFrame(fin); });
/** Quelques millisecondes par image, rien pendant un plan de visage. */
async function etaler<T>(g: Generator<void, T>, e: Etat): Promise<T> {
  for (;;) {
    e.coupe.signal.throwIfAborted(); const t = performance.now();
    if (!montree) do { const r = g.next(); if (r.done) return r.value; } while (performance.now() - t < TRANCHE_MS);
    await souffler();
  }
}

/** Ceux qu'on voudra montrer, le plus pressé d'abord : l'entrée dans son ordre, puis qui vient de marquer et qui marquera sans doute. */
export function voulus(m: Match, table: Readonly<Record<string, unknown>>, sortie: number[] = []): number[] {
  const ajouter = (i: number): void => { if (i >= 0 && i < N_J && table[i] && !sortie.includes(i) && sortie.length < VIVANTES) sortie.push(i); };
  for (let k = 0; k < VISAGES.n; k++) ajouter(VISAGES.rangs[k]);
  for (let k = m.nButs - 1; k >= 0; k--) if (m.butsCamp[k] === PSG) { ajouter(auteurDuBut(m, k)); break; }
  for (const i of BUTEURS) if (campDe(i) === PSG) ajouter(i); for (const i of BUTEURS) ajouter(i);
  return sortie;
}
/** Prépare la tête suivante, s'il en manque une. Rappelé à la fin de chaque plan de visage. */
async function avancer(): Promise<void> {
  const e = E, m = leMatch(); if (!e || !m || e.travail >= 0) return; const signal = e.coupe.signal;
  const lire = async (nom: string): Promise<Paquet> => { const f = await charger(nom, signal); e.recu += f.recu; return new Paquet([f]); }, attente: Promise<void>[] = [], cartes: THREE.Texture[] = [], partages: string[] = []; let t: Tete | null = null, i = N_J;
  try {
    if (!e.table) { e.travail = i; e.table = (await lire(TABLE)).doc.joueurs!; signal.throwIfAborted(); }
    const l = voulus(m, e.table), k = l.find(x => !e.refus.has(x) && !e.tetes.some(y => y.rang === x)); if (k === undefined) { e.travail = -1; return; } e.travail = i = k;
    const j = e.table[i]; e.commun ??= await etaler(preparerCommun(await lire(COMMUN), attente), e); const p = await lire('forme-' + j.forme);
    // un fichier à la fois ; les cartes qu'une autre tête tient déjà ne se redemandent pas
    for (const [nom, srgb] of [['teinte-' + j.teinte, true], ['relief-' + j.relief, false], ['iris-' + j.iris, true]] as const) {
      let q = e.partages.get(nom); if (!q) { const f = await lire(nom); signal.throwIfAborted(); e.partages.set(nom, q = { cartes: {}, n: 0 }); partages.push(nom); q.n++; for (const k in f.doc.cartes) q.cartes[k] = carte(f, k, srgb, attente); } else { q.n++; partages.push(nom); }
    }
    while (people.habille(e.place0 + i) < 0) { await souffler(); signal.throwIfAborted(); }
    // la place : la moins voulue s'en va avant que celle-ci prenne de la mémoire
    while (e.tetes.length >= VIVANTES) { while (montree) { await souffler(); signal.throwIfAborted(); } const k = e.tetes.findIndex(x => !l.includes(x.rang)); liberer(e.tetes.splice(Math.max(0, k), 1)[0]); }
    const commune = (nom: string): THREE.Texture => { for (const x of partages) { const q = e.partages.get(x)!.cartes[nom]; if (q) return q; } throw new Error(`tête : carte ${nom} absente`); };
    t = await etaler(fabriquer(i, e.place0 + i, j, p, e.commun, attente, cartes, commune, partages), e); await Promise.all(attente); signal.throwIfAborted();
    // les sommets partent un maillage par image, sans rien dessiner : une matière éteinte envoie sa forme à la carte
    for (const o of t.groupe.children) o.visible = false; e.racine.add(t.groupe);
    for (const o of t.groupe.children) { while (montree) await souffler(); const s = (o as THREE.Mesh).material as THREE.Material, n = renderer.info.render.frame; s.visible = s === vcSmooth; o.visible = true; while (renderer.info.render.frame === n) { await souffler(); signal.throwIfAborted(); } s.visible = true; o.visible = false; }
    t.groupe.visible = false; for (const o of t.groupe.children) o.visible = true;
    t.depuis = performance.now() / 1000; e.tetes.push(t); t = null;
  } catch (x) {
    if (t) liberer(t); else { cartes.forEach(hdLiberer); partages.forEach(rendre); } if (signal.aborted) return; e.refus.add(i); console.warn('tête', i, x);
    // sans table ni commun, aucune tête ne viendra : on ne redemande rien
    if (!e.table || !e.commun) { e.travail = N_J; return; }
  }
  e.travail = -1; void avancer();
}

/** À l'entrée au stade, derrière le noir, Paris caché : place faite, les trois programmes se lient. Rien sans cartes compressées, ni tête dans la table. */
export function ouvrirTetes(place0: number): void {
  if (E || !possible() || !renderer.extensions.has('WEBGL_compressed_texture_astc')) return;
  const soleil = scene.children.find(o => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight | undefined; if (!soleil || rendreProgrammes(renderer, scene) < PROGRAMMES_TETES) { reprendreProgrammes(renderer, camera, scene); return; }
  const racine = new THREE.Group(), amorces = new THREE.Group(); racine.name = 'match-tetes'; racine.userData.corps = true; racine.add(amorces);
  // un triangle sans surface par programme, dessiné derrière le noir : la carte graphique les lie avant le premier plan. Ils restent liés tout le match.
  // La présence des normales fait partie de ce qui distingue deux programmes : les mêmes ici que sur les vraies formes
  for (const [S, o] of [[PEAU, {}], [OEIL, LARME], [BRINS, {}]] as const) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); if (S !== BRINS) g.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(12), 4, true)); amorces.add(maille(g, matiere(S, { uTissu: 0, uCalque: null, uCoul: null, uRelief: null, uDiff: null, uDiffus: 0, uHuile: 1, uForce: 0, uHaut: new THREE.Color(), uBas: new THREE.Color(), uCode: 9, uCoupe: new THREE.Vector3(), uGain: new THREE.Vector3(), uIris: null, uBlanc: null, uPupille: 0, uIntensite: 0, uLarge: 0, uTeinte: new THREE.Color(), uPointe: new THREE.Color(), uBrille: 0, uEpais: 0, uGros: 0, uRas: 0, uRacine: 0 }, o)));
  }
  scene.add(racine); renderer.compile(amorces, camera, scene);
  E = { place0, coupe: new AbortController(), racine, amorces, images: 0, soleil, commun: null, table: null, partages: new Map(), tetes: [], travail: -1, refus: new Set(), recu: 0 };
}
/** À la sortie, avant que Paris revienne. */
export function fermerTetes(): void {
  const e = E; if (!e) return; if (montree) cacher(e); e.coupe.abort(); e.tetes.forEach(liberer); for (const q of e.partages.values()) for (const k in q.cartes) hdLiberer(q.cartes[k]); e.partages.clear(); E = null; e.racine.removeFromParent(); for (const o of e.amorces.children) { (o as THREE.Mesh).geometry.dispose(); ((o as THREE.Mesh).material as THREE.Material).dispose(); }
  if (e.commun) { hdLiberer(e.commun.blanc); hdLiberer(e.commun.maille); e.commun.diff.dispose(); }
  reprendreProgrammes(renderer, camera, scene);
}
/** Essais : têtes prêtes, celle que l'on montre, octets venus du réseau. */
export const etatTetes = () => E && { pretes: E.tetes.map(t => t.rang), travail: E.travail, montree: montree?.rang ?? -1, recu: E.recu, refus: [...E.refus], partages: [...E.partages].map(([k, q]) => [k, q.n] as const) };

// ce que le soleil et les autres porteurs d'ombre étaient avant le plan
const AVANT = { cadree: false, gauche: 0, droite: 0, bas: 0, haut: 0, pres: 0, loin: 0, biais: 0, normale: 0, on: false, porteurs: [] as THREE.Object3D[] };
/** La boîte du match (ombres.ts) se resserre sur la tête, puis revient telle quelle. */
function serrerOmbre(s: THREE.DirectionalLightShadow): void {
  const c = s.camera, A = AVANT, d = OMBRE.demi; A.cadree = true; A.gauche = c.left; A.droite = c.right; A.bas = c.bottom; A.haut = c.top; A.pres = c.near; A.loin = c.far; A.biais = s.bias; A.normale = s.normalBias;
  c.left = c.bottom = -d; c.right = c.top = d; c.near = 80 - OMBRE.fond; c.far = 80 + OMBRE.fond; c.updateProjectionMatrix(); s.bias = OMBRE.biais; s.normalBias = OMBRE.normale;
}
function rendreOmbre(s: THREE.DirectionalLightShadow): void {
  const c = s.camera, A = AVANT; if (!A.cadree) return; A.cadree = false;
  c.left = A.gauche; c.right = A.droite; c.bottom = A.bas; c.top = A.haut; c.near = A.pres; c.far = A.loin; c.updateProjectionMatrix(); s.bias = A.biais; s.normalBias = A.normale;
}
/** La peau du corps (bras, mains, jambes) au ton de la tête le temps du plan ; `ton` nul : le sien. */
function teindre(e: Etat, i: number, ton: number[] | null): void {
  const a = ALLURES[i], m = MODELES[a.corps], t = nombres(i, a); if (ton) t[9] = (0.2126 * ton[0] + 0.7152 * ton[1] + 0.0722 * ton[2]) / PEAU_CORPS * m.peau;
  people.look(e.place0 + i, m.profil, tenueDe(i).haut, GENRE_FOULE, { rang: m.rang, t, o: 0 });
}
function montrer(e: Etat, t: Tete): void {
  const A = AVANT; montree = t; debut = -1; t.groupe.visible = true; people.sansTete(e.place0 + t.rang); teindre(e, t.rang, e.table![t.rang].ton); A.on = OMBRE_CENTRE.on;
  // la carte ne sert plus qu'à ce visage : les autres retrouvent leur ombre couchée au sol, celle d'un téléphone lent
  for (const o of scene.children) if (o !== e.racine && o.visible) o.traverse(x => { if (x.castShadow && (x as THREE.Mesh).isMesh) { x.castShadow = false; A.porteurs.push(x); } });
  OMBRE_CENTRE.on = false; t.globes.forEach((g, k) => TETE_U.uGlobe.value[k].fromArray(g)); TETE_U.uOmbM.value = e.soleil.shadow.matrix;
}
function cacher(e: Etat): void {
  const A = AVANT; rendreOmbre(e.soleil.shadow); montree!.groupe.visible = false; teindre(e, montree!.rang, null); montree = null; people.sansTete(-1); for (const o of A.porteurs) o.castShadow = true; A.porteurs.length = 0; OMBRE_CENTRE.on = A.on && renderer.shadowMap.autoUpdate;
}

/** Du repère de la tête au corps au repos (tetes-corps.ts). */
const POSE = new THREE.Matrix4().set(0, 0, 0.01, CALE.x, 0, 0.01, 0, CALE.y, -0.01, 0, 0, 0, 0, 0, 0, 1);
const INV = new THREE.Matrix4(), RE = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), OU = new THREE.Vector3(), HAUT = new THREE.Vector3(0, 1, 0);
const RANGS = OS.map(n => B[n]);
const alea = (n: number): number => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const doux = (v: number): number => { const t = v < 0 ? 0 : v > 1 ? 1 : v; return t * t * (3 - 2 * t); };
const borne = (v: number, m: number): number => v > m ? m : v < -m ? -m : v;
/** La pose, le regard, les paupières et la carte d'ombre de cette image. */
function animer(e: Etat, T: Tete, t: number): void {
  const U = TETE_U, O = U.uOs.value, place = e.place0 + T.rang; if (debut < 0) debut = t;
  for (let k = 0; k < RANGS.length; k++) if (people.os(place, RANGS[k], INV, RE)) O[k].multiplyMatrices(INV, POSE);
  const M = O[0]; for (let k = 0; k < T.ombres.length; k++) { const s = T.ombres[k]; s.o.matrix.copy(O[s.os]); s.o.matrixWorldNeedsUpdate = true; }
  M.extractBasis(X, Y, Z); X.normalize(); Y.normalize(); Z.normalize(); U.uTourne.value.set(X.x, Y.x, Z.x, X.y, Y.y, Z.y, X.z, Y.z, Z.z);
  U.uCamL.value.copy(camera.position).applyMatrix4(INV.copy(M).invert()); U.uPixel.value = 2 / (camera.projectionMatrix.elements[5] * renderer.domElement.height);
  // de loin la nuance n'écarte que des brins trop fins, et l'autre côté du crâne ne se voit pas : ni les uns ni l'autre ne partent à la carte
  const C0 = U.uCamL.value, loin = Math.sqrt(C0.x * C0.x + C0.y * C0.y + C0.z * C0.z), fin = U.uPixel.value * Math.max(1, loin - 12) * FIN;
  for (let k = 0; k < T.brins.length; k++) { const b = T.brins[k], n = combien(b.touffe, C0.x / loin, C0.y / loin, C0.z / loin, b.touffe.rayon * b.gros / fin + 0.02); (b.o.geometry as THREE.InstancedBufferGeometry).instanceCount = n; b.o.visible = n > 0; }
  // le regard va vers l'objectif, sans tourner l'œil plus qu'à l'aise, et se pose un peu à côté, par sauts
  const u = t - debut + T.rang * 0.37, n = Math.floor(u / VIE.pas), k = doux((u / VIE.pas - n) * VIE.pas / 0.05), a = VIE.ecart, dx = (alea(n - 1) * (1 - k) + alea(n) * k - 0.5) * 2 * a, dy = (alea(n + 40) * (1 - k) + alea(n + 41) * k - 0.5) * a;
  for (let g = 0; g < 2; g++) {
    const G = U.uGlobe.value[g], C = U.uCamL.value, x = C.x - G.x, y = C.y - G.y, z = Math.max(1, C.z - G.z), lacet = borne(Math.atan2(x, z), VIE.lacet) + dx, tangage = borne(Math.atan2(y, Math.sqrt(x * x + z * z)), VIE.tangage) + dy;
    Z.set(Math.sin(lacet) * Math.cos(tangage), Math.sin(tangage), Math.cos(lacet) * Math.cos(tangage)); X.crossVectors(HAUT, Z).normalize(); Y.crossVectors(Z, X); U.uRegard.value[g].set(X.x, Y.x, Z.x, X.y, Y.y, Z.y, X.z, Y.z, Z.z);
  }
  const but = leMatch()?.phase === PHASE.but, c = Math.floor(u / VIE.cligne), v = (u - c * VIE.cligne - 0.5 - 1.2 * alea(c + 7)) / VIE.duree; const ferme = but || v <= 0 || v >= 1 ? 0 : v < 0.4 ? doux(v / 0.4) : doux((1 - v) / 0.6), leve = but ? OUVRE.but : OUVRE.repos; U.uClin.value = ferme * (1 + leve) - leve;
  // la carte d'ombre suit la tête
  const s = e.soleil, map = s.shadow.map; if (!AVANT.cadree) serrerOmbre(s.shadow); OU.set(0, OMBRE.bas, 2).applyMatrix4(M); s.target.position.copy(OU); s.position.copy(OU).addScaledVector(U.uSunDir.value, 80); s.target.updateMatrixWorld(); s.updateMatrixWorld();
  U.uOmb.value = map ? map.depthTexture : null; U.uOmbK.value.set(map && renderer.shadowMap.autoUpdate ? s.shadow.intensity : 0, 1 / (200 * OMBRE.demi));
}
// à part : une fermeture sur `i` dans `coupeTetes` lui ferait créer un contexte à chaque image, même sans plan neuf (T1454)
const teteDe = (e: Etat, rang: number): Tete | undefined => e.tetes.find(x => x.rang === rang);
/** À chaque image du match, les corps posés, avant leurs ombres. `i` : le visage montré, -1 sinon ; `coupe` : un plan commence. */
export function coupeTetes(i: number, coupe: boolean): void {
  const e = E; if (!e) return;
  if (e.images < 3 && ++e.images === 3) { e.amorces.visible = false; void avancer(); }
  if (!coupe) return;
  if (montree) cacher(e);
  const T = i < 0 ? undefined : teteDe(e, i); if (T && performance.now() / 1000 - T.depuis >= AVANCE && people.habille(e.place0 + i) >= 0) montrer(e, T);
  if (i < 0) void avancer();
}
/** Juste avant le dessin : la caméra placée, la carte d'ombre du match cadrée. */
export function imageTetes(t: number): void { if (E && montree) animer(E, montree, t); }
