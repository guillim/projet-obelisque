// T1397 : l'intérieur du stade du match, téléchargé à part (client/public/match/, cuit par tools/parc/parc.py) et monté par tranches.
// Trois matières prêtées par le décor (`PRETES`) : aucun programme de plus. Le jour est cuit dans les couleurs de sommets ; seules la
// pelouse et ses lignes sont au soleil du jeu. Rien n'est créé au chargement de la page, et le stade ne porte aucune ombre.
import * as THREE from 'three';
import { SITE } from '@shared/match-types';
import type { ChargerParc, MonterParc, PaquetParc, Parc } from '../match/types';
import { deBase64, decompresser, entrelacer } from '../zones/paquet';
import { preter } from './outils';
import { Brins, donnerBrins, Filets, HERBE, peindreHerbe, tondre } from './parc-pelouse';
import { Public } from './parc-public';

/** Version du paquet, dans son nom ; `MAX` : octets au-dessus desquels il est refusé. `gains` : clarté donnée à chaque matière. */
export const PARC = { FICHIER: 'parc-v1.txt', MAX: 1_200_000, gains: { public: 1.7, planche: 1.3, herbe: 1.45, ligne: 1.45, filet: 0.8 } };
type Zone = [debut: number, n: number];
interface DocTex { nom: string; l: number; h: number; pal?: Zone; px: Zone }
export interface DocMaille { nom: string; mat: keyof typeof PARC.gains; n: number; tri: number; pas: number; du: number; p: Zone; u: Zone; c?: Zone; nor?: Zone; i: Zone }
interface Doc { places: number; reliefs: number; tex: DocTex[]; mailles: DocMaille[] }
interface Paquet extends PaquetParc { doc: Doc; corps: Uint8Array }

/** Le contenu du fichier : « PRC1 », longueur du JSON, JSON, tableaux. */
export async function lireParc(texte: string): Promise<Paquet> {
  const b = await decompresser(deBase64(texte)), v = new DataView(b.buffer, b.byteOffset), n = v.getUint32(4, true);
  if (String.fromCharCode(...b.subarray(0, 4)) !== 'PRC1') throw new Error('paquet du stade illisible');
  return { octets: texte.length, doc: JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + n))) as Doc, corps: b.slice(8 + n) };
}

const CACHE = 'obelisque-match-';
export const chargerParc: ChargerParc = async (signal, avance) => {
  const q = new URLSearchParams(location.search).get('zonebase');
  if (q === null && location.protocol === 'file:') throw new Error('stade absent d’une page ouverte en fichier');
  const url = new URL('../match/' + PARC.FICHIER, new URL(q ?? 'zones/', document.baseURI)).href, nom = CACHE + PARC.FICHIER;
  try {
    for (const k of await caches.keys()) if (k !== nom && k.startsWith(CACHE)) await caches.delete(k);
    const r = await (await caches.open(nom)).match(url);
    if (r) { const t = await r.text(); signal.throwIfAborted(); avance(t.length); try { return await lireParc(t); } catch { await caches.delete(nom); } }
  } catch { /* pas de cache ici (cadre isolé) */ }
  signal.throwIfAborted();
  const r = await fetch(url, { signal, credentials: 'same-origin' }); if (!r.ok) throw new Error(`paquet absent (${r.status})`);
  let texte = '';
  if (!r.body?.getReader) { texte = await r.text(); avance(texte.length); }
  else for (const flux = r.body.getReader(), d = new TextDecoder(); ;) {
    const { done, value } = await flux.read(); if (done) break;
    texte += d.decode(value, { stream: true }); avance(texte.length);
    if (texte.length > PARC.MAX) { void flux.cancel(); throw new Error('paquet du stade au-dessus du budget'); }
  }
  const p = await lireParc(texte); signal.throwIfAborted();
  // rangé après coup : une écriture lente ne retient pas l'entrée
  void (async () => { try { await (await caches.open(nom)).put(url, new Response(texte, { headers: { 'Content-Type': 'text/plain' } })); } catch { /* quota, cadre isolé */ } })();
  return p;
};

// des écarts sur seize bits, qui débordent comme à l'écriture
const cumul = (a: Int16Array, t: number, pas: number): Float32Array => {
  const n = a.length / t, r = new Float32Array(a.length);
  for (let k = 0; k < t; k++) for (let i = 0, s = 0; i < n; i++) { s = ((s + a[k * n + i]) << 16) >> 16; r[i * t + k] = s * pas; }
  return r;
};
function* monter({ doc, corps }: Paquet): Generator<void, Parc> {
  const u8 = ([o, n]: Zone) => corps.subarray(o, o + n), i16 = ([o, n]: Zone) => new Int16Array(corps.buffer, o, n);
  const textures: THREE.Texture[] = [], matieres: THREE.Material[] = [], images: Record<string, THREE.Texture> = {};
  const image = (nom: string, l: number, h: number, px: Uint8Array, aniso: number): void => {
    const t = new THREE.DataTexture(px, l, h); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; images[nom] = t; textures.push(t);
  };
  for (const t of doc.tex) {
    const px = u8(t.px);
    if (!t.pal) image(t.nom, t.l, t.h, entrelacer(px, 4), 4);
    else {
      const pal = u8(t.pal), r = new Uint8Array(px.length * 4);
      for (let i = 0; i < px.length; i++) { const k = px[i] * 3, j = i * 4; r[j] = pal[k]; r[j + 1] = pal[k + 1]; r[j + 2] = pal[k + 2]; r[j + 3] = 255; if ((i & 65535) === 65535) yield; }
      image(t.nom, t.l, t.h, r, t.nom === 'public' ? 2 : 4);
    }
    yield;
  }
  const herbe = yield* peindreHerbe(); image('herbe', HERBE.cote, HERBE.haut, herbe.px, 8); images.herbe.wrapS = THREE.ClampToEdgeWrapping; image('ligne', HERBE.trait, HERBE.ligne, herbe.ligne, 8); yield;
  const matiere = (nom: DocMaille['mat'], map: THREE.Texture): THREE.Material => {
    const genre = nom === 'herbe' || nom === 'ligne' ? 'carte' : nom === 'filet' ? 'grille' : 'plat', m = preter(genre, map) as THREE.MeshBasicMaterial;
    m.color.setScalar(PARC.gains[nom]); matieres.push(m);
    if (genre === 'grille') { m.alphaTest = 0.02; m.depthWrite = false; }
    // posées à un centimètre ou deux de l'herbe : sans ce décalage elles clignoteraient avec elle au loin
    if (nom === 'ligne') { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; }
    return m;
  };
  const communes = new Map<string, THREE.Material>(), groupe = new THREE.Group(); groupe.name = 'parc'; groupe.position.set(SITE.x, 0, -SITE.y); groupe.userData.devant = false;
  const foule = new Public(); let filets: Filets | null = null, brins: Brins | null = null;
  for (const d of doc.mailles) {
    const g = new THREE.BufferGeometry(); g.name = d.nom;
    g.setAttribute('position', new THREE.BufferAttribute(cumul(i16(d.p), 3, d.pas), 3)); g.setAttribute('uv', new THREE.BufferAttribute(cumul(i16(d.u), 2, d.du), 2));
    // sur quatre octets, la quatrième composante inutilisée : un pas de trois n'est pas aligné pour la carte graphique
    const serre = (z: Zone, T: Uint8ArrayConstructor | Int8ArrayConstructor) => { const s = u8(z), n = s.length / 3, a = new T(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) a[i * 4 + k] = s[k * n + i]; return new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(a, 4), 3, 0, true); };
    if (d.c) g.setAttribute('color', serre(d.c, Uint8Array)); if (d.nor) g.setAttribute('normal', serre(d.nor, Int8Array));
    const ecarts = i16(d.i), idx = new Uint16Array(ecarts.length); for (let i = 0, s = 0; i < idx.length; i++) idx[i] = s += ecarts[i];
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
    let m = communes.get(d.mat);
    // un temps par famille de gradins : la même image, décalée (une seule copie sur la carte graphique)
    if (d.mat === 'public') { const t = images.public.clone(); t.needsUpdate = true; textures.push(t); m = matiere('public', t); } else if (!m) communes.set(d.mat, m = matiere(d.mat, images[d.mat]));
    const o = new THREE.Mesh(g, m); o.name = 'parc-' + d.nom; o.userData.devant = false; o.matrixAutoUpdate = false; o.receiveShadow = d.mat === 'herbe' || d.mat === 'ligne'; groupe.add(o);
    if (o.receiveShadow) tondre(o);
    if (/^(gradin|bustes)/.test(d.nom)) foule.ajouter(o); else if (d.nom === 'filets') filets = new Filets(o); else if (d.nom === 'pelouse') brins = new Brins(o);
    yield;
  }
  groupe.add(brins!.maille); donnerBrins(brins);
  return {
    groupe, ambiance: k => foule.viser(k), filet: (c, x, y, z) => filets!.choc(c, x, y, z), image(t, dt) { foule.image(t, dt); filets!.image(dt); },
    liberer() { donnerBrins(null); brins!.maille.dispose(); groupe.removeFromParent(); for (const o of groupe.children) (o as THREE.Mesh).geometry.dispose(); for (const t of textures) t.dispose(); for (const m of matieres) m.dispose(); groupe.clear(); },
  };
}
const enCours = new WeakMap<PaquetParc, Generator<void, Parc>>();
/** Une tranche de montage de `ms` millisecondes ; null tant que le stade n'est pas complet. */
export const monterParc: MonterParc = (p, ms) => {
  let g = enCours.get(p); if (!g) enCours.set(p, g = monter(p as Paquet));
  const fin = performance.now() + ms;
  do { const r = g.next(); if (r.done) { enCours.delete(p); return r.value; } } while (performance.now() < fin);
  return null;
};
