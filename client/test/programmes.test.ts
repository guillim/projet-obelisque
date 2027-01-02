// B388 : un nuanceur qui ne se lie pas (17 attributs pour les 16 que WebGL2 garantit, deux fois le 24 déc.) passait tous les
// contrôles rapides. Ici le jeu entier est chargé sans navigateur (faux-page.ts), avec la nuit, le monde de Noël, les corps du
// paquet de personnes et les variantes photo ; Three.js écrit chaque programme comme pour la carte, et chacun est compté.
import { PROGRAMMES } from './faux-page';
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { inflateRaw } from '../src/blob';
import { fichierPaquet } from './paquet-commite';
import { compter, LIMITES, preparer, type Compte } from './nuanceurs';
// @ts-expect-error module Node, absent des types du client
import { readdirSync, readFileSync } from 'node:fs';
import { tenueDe } from './tenue-commitee';

// chaque matériau du jeu est noté à sa création, avec la ligne qui l'a créé
const CREES = vi.hoisted(() => [] as { m: unknown; pile: string }[]);
vi.mock('three', async original => {
  const T = await original<Record<string, unknown>>(), sorties: Record<string, unknown> = { ...T };
  for (const nom of Object.keys(T)) if (/Material$/.test(nom) && nom !== 'Material' && typeof T[nom] === 'function') {
    const B = T[nom] as new (...a: unknown[]) => object;
    sorties[nom] = class extends B { constructor(...a: unknown[]) { super(...a); CREES.push({ m: this, pile: new Error().stack! }); } };
  }
  return sorties;
});

// L'Assaut (T1435) : sa scène à part, ses soldats et son décor, comme jeu/assaut/mode.ts les charge. Le paquet du décor est lu sur
// le disque ; ses images, qu'aucun nuanceur ne lit ici, sont des toiles vides.
async function construireAssaut(renderer: THREE.WebGLRenderer): Promise<void> {
  const { PAQUET } = await import('../src/assaut/decor/lecture'), texte = readFileSync(new URL('../public/' + PAQUET, import.meta.url), 'utf8') as string;
  vi.stubGlobal('fetch', async () => ({ ok: true, status: 200, text: async () => texte }));
  vi.stubGlobal('createImageBitmap', async () => ({ width: 512, height: 512, close() {} }));
  const decor = await (await import('../src/assaut/decor')).creerDecor(renderer), acteurs = await (await import('../src/assaut/acteurs')).creerActeurs(renderer);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  decor.installer(scene); camera.add(acteurs.enMain); scene.add(camera, acteurs.groupe); renderer.compile(scene, camera);
  vi.unstubAllGlobals();
}

// tous les fichiers de client/src
function fichiers(d: URL): URL[] {
  return (readdirSync(d, { withFileTypes: true }) as { name: string; isDirectory(): boolean }[]).flatMap(e => e.isDirectory() ? fichiers(new URL(e.name + '/', d)) : /\.ts$/.test(e.name) ? [new URL(e.name, d)] : []);
}
const SRC = new URL('../src/', import.meta.url);

// les variantes photo de tous les maillages (hd.ts, poser) : le même code avec HD défini, accordé au monde du moment (NEIGE à Noël)
function variantesPhoto(M: { scene: THREE.Scene; renderer: THREE.WebGLRenderer; camera: THREE.Camera }, accorder: (m: THREE.Material) => void): void {
  const maillages: THREE.Mesh[] = []; M.scene.traverse(o => { if ((o as THREE.Mesh).isMesh && !Array.isArray((o as THREE.Mesh).material)) maillages.push(o as THREE.Mesh); });
  for (const m of maillages) {
    const base = m.material as THREE.Material, v = base.clone(); v.onBeforeCompile = base.onBeforeCompile; const cle = base.customProgramCacheKey();
    v.customProgramCacheKey = () => cle; v.defines = { ...(v.defines ?? {}), HD: 1 }; accorder(v);
    m.material = v; M.renderer.compile(m, M.camera, M.scene); m.material = base;
  }
}

async function toutConstruire(): Promise<void> {
  await import('../src/jeu/crochets');
  const M = await import('../src/jeu/monde'), { renderer, scene, camera, world, people } = M;
  const compiler = () => { renderer.compile(scene, camera); };
  world.hater();
  // les corps du paquet de personnes proches, arrivés après le départ dans le jeu
  const { lireGeo, cartesAttente } = await import('../src/personnages/proches');
  const man = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; joueurs: number[]; fichiers: { geo: { taille: number } } }[] };
  man.modeles.forEach((m, k) => {
    const octets = Uint8Array.from(atob(fichierPaquet(m.nom + '-geo').trim()), c => c.charCodeAt(0));
    // le paquet est compressé : mêmes octets que le jeu après sa décompression
    people.modele(lireGeo(inflateRaw(octets, m.fichiers.geo.taille).buffer as ArrayBuffer), cartesAttente(), k, man.modeles.length, m.joueurs, [[null, 1]], true, tenueDe(m.nom));
  });
  // créés à la demande : nom d'un autre joueur
  const { buildLabel } = await import('../src/scene'); scene.add(buildLabel('Alice'));
  // la foire des Tuileries et la rame voie 2 de Saint-Lazare, montées avec leur zone
  { const { monterFoire } = await import('../src/decor/foire'), pas = monterFoire(); let r = pas.next(); while (!r.done) r = pas.next(); scene.add(...r.value.mailles); }
  { const { monterRame } = await import('../src/decor/train'), pas = monterRame(); let r = pas.next(); while (!r.done) r = pas.next(); scene.add(...r.value.mailles); }
  // le cynodrome de l'esplanade, monté avec elle
  { const { monterCynodrome } = await import('../src/decor/levriers'), pas = monterCynodrome(); let r = pas.next(); while (!r.done) r = pas.next(); scene.add(...r.value.mailles); }
  // les policiers de la Butte, faits au premier départ à skis
  (await import('../src/jeu/police-habits')).preparerHabits();
  // les chevrons du guide du Grand Prix (T1440), faits quand on accepte l'offre
  (await import('../src/jeu/guide')).chevrons();
  compiler();
  // la nuit, puis le monde de Noël avec ses variantes enneigées, puis retour à Paris
  const nuit = await import('../src/decor/nuit'), noel = await import('../src/decor/noel'), { accorder } = await import('../src/neige');
  nuit.basculerNuit(scene, renderer, true); compiler(); nuit.basculerNuit(scene, renderer, false);
  noel.preparerNoel(scene, Infinity, [renderer, camera]);
  noel.basculerNoel(scene, renderer, true); compiler(); variantesPhoto(M, accorder); noel.basculerNoel(scene, renderer, false);
}

describe('B388 : le compte lui-même', () => {
  const trop = (n: number) => Array.from({ length: n }, (_, i) => `attribute float a${i};`).join(' ') + '\nvoid main() { float s = ' + Array.from({ length: n }, (_, i) => 'a' + i).join(' + ') + '; }';
  it('préprocesseur, matrices, attributs inutiles et paramètres de fonction', () => {
    const vs = '#define USE_X\n#define attribute in\nattribute mat4 m; attribute vec3 p; in float inutile;\n#ifdef USE_X\n  attribute vec2 x;\n#else\n  attribute vec2 y;\n#endif\n#if defined( USE_Y ) || NB > 0\n attribute float z; // attribute float commente;\n#endif\nvoid f( in vec3 q ) {}\nvoid main() { m; p; x; y; z; f( p ); }';
    expect(compter(vs, '').attributs).toBe(4 + 1 + 1);
    expect(compter(trop(17), '').attributs).toBe(17);
    expect(preparer('#define N 2\n#if N == 2\nA\n#elif N == 3\nB\n#else\nC\n#endif').code).toBe('A');
  });
  it('varyings rangés en lignes de quatre, textures de chaque étage', () => {
    const vs = 'out vec3 a; out float b; out vec2 c; out vec2 d; out vec4 e[ 2 ]; out float perdu; uniform sampler2D t; uniform highp sampler2DArray u[ 3 ];\nvoid main() { a; b; c; d; e; t; u; }';
    const c = compter(vs, 'in vec3 a; in float b; in vec2 c; in vec2 d; in vec4 e[ 2 ]; uniform sampler2D s;\nvoid main() { a; b; c; d; e; s; }');
    expect(c.varyings).toBe(4);
    expect(c.texturesSommet).toBe(4); expect(c.texturesFragment).toBe(1);
  });
});

describe('B388 : tous les nuanceurs du jeu tiennent dans ce que WebGL2 garantit', () => {
  it('jeu chargé, nuit, Noël, corps du paquet et variantes photo', async () => {
    await toutConstruire();
    const { renderer, scene, camera } = await import('../src/jeu/monde');
    await construireAssaut(renderer);
    variantesPhoto({ scene, renderer, camera }, (await import('../src/neige')).accorder);
    // les ombres portées ont leur propre programme
    const vide = new THREE.Scene(), profondeur = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || !m.castShadow) return; const base = m.material; m.material = m.customDepthMaterial ?? profondeur; renderer.compile(m, camera, vide); m.material = base; });

    // un matériau posé sur aucun maillage à cet instant (la copie qui se fond, mise en place pendant le changement de corps) est
    // compté aussi, sur un maillage instancié (le cas le plus lourd : quatre attributs pour la matrice)
    const sonde = new THREE.InstancedMesh(new THREE.BoxGeometry(), profondeur, 1), seuls = CREES.filter(c => /\/client\/src\//.test(c.pile) && !(renderer.properties.get(c.m) as { programs?: unknown }).programs);
    for (const c of seuls) { (sonde as THREE.Mesh).material = c.m as THREE.Material; renderer.compile(sonde, camera, scene); }

    // aucun matériau du jeu n'échappe au compte : chaque « new …Material( » de client/src a été exécuté
    // (`pellicule.ts` : expérience éteinte sans `?pellicule`, T1441 ; ses passes ne naissent jamais ici, `t1441-pellicule.test.ts` les construit)
    const absents = fichiers(SRC).filter(f => !f.href.endsWith('/src/pellicule.ts')).flatMap(f => readFileSync(f, 'utf8').split('\n').flatMap((l: string, i: number) => {
      const code = l.replace(/^\s*(\/\/|\*|\/\*\*).*/, ''), nom = f.href.slice(SRC.href.length);
      return /new\s+(THREE\.)?\w*Material\s*\(/.test(code) && !CREES.some(c => c.pile.includes(`/src/${nom}:${i + 1}:`)) ? [`${nom}:${i + 1}`] : [];
    }));
    expect(absents).toEqual([]);
    expect(PROGRAMMES.length).toBeGreaterThan(80);
    const pires: Compte = { attributs: 0, varyings: 0, texturesSommet: 0, texturesFragment: 0 }, fautes: string[] = [];
    for (const p of PROGRAMMES) {
      const c = compter(p.vs, p.fs);
      for (const k of Object.keys(LIMITES) as (keyof Compte)[]) {
        pires[k] = Math.max(pires[k], c[k]);
        if (c[k] > LIMITES[k]) fautes.push(`${/#define SHADER_TYPE (\w+)/.exec(p.vs)?.[1]} ${/#define SHADER_NAME (\S*)/.exec(p.vs)?.[1] ?? ''} : ${k} ${c[k]} pour ${LIMITES[k]} (${[...preparer(p.vs).code.matchAll(/\b(?:attribute|in)\s+\w+\s+(a[A-Z]\w*)/g)].map(m => m[1]).join(' ')})`);
      }
    }
    if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.B388_MESURE) console.log(PROGRAMMES.length, 'programmes', JSON.stringify(pires));
    expect([...new Set(fautes)]).toEqual([]);
    // T456 : dans aucun monde un programme n'emploie un mot ou une fonction retirés des textes de Three.js (son rendu serait faux sans erreur)
    const { JAMAIS, INUTILES } = await import('../src/elague'), appel = new RegExp(`\\b(?:${INUTILES.join('|')})\\s*\\(`), retires = new Set<string>();
    for (const p of PROGRAMMES) for (const s of [p.vs, p.fs]) { const { code, defines } = preparer(s); for (const d of defines.keys()) if (JAMAIS.has(d)) retires.add(d); const m = appel.exec(code); if (m) retires.add(m[0]); }
    expect([...retires]).toEqual([]);
    // témoins : les variantes photo sous la neige sont là ; le compte voit bien les programmes chargés du jeu (le corps proche qui se fond touche la limite)
    expect(PROGRAMMES.filter(p => /#define HD\b/.test(p.fs) && /#define NEIGE\b/.test(p.fs)).length).toBeGreaterThan(20);
    expect(pires.attributs).toBeGreaterThanOrEqual(14);
  });
});
