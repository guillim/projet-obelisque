// Paquet facultatif des personnes proches (T74), sous les règles du paquet photo (hd.ts) : même dossier tex/, noms versionnés,
// `.txt` en base64, rien en page locale sans ?hdbase=, ni en économie de données, ni sans ASTC, ni quand le garde-fou a déjà
// dégradé. Le modèle du joueur, toujours à l'écran, doit être en place à la première image de jeu : ses fichiers sont demandés
// dès l'ouverture de la page (prochesInscrire : le réseau seul, en priorité basse, rien n'est décodé), puis décodés et envoyés
// au GPU derrière l'écran d'accueil une fois le calibrage fini (prochesAvance) ; le départ attend la pose, au plus RETENUE_MS
// (un toucher impatient garde l'indicateur de chargement ce temps-là).
// T298 : les autres modèles n'attendent plus le toucher. Leurs fichiers sont demandés dès l'ouverture, un modèle à la fois, à la
// suite de ceux du joueur (le réseau seul, priorité basse, rien n'est décodé) ; une fois le joueur posé, ils sont décodés et posés
// un par un derrière l'écran d'accueil, sans retenir le départ : tout modèle complet avant le toucher est posé sur tous d'un
// coup, la suite continue en jeu comme avant. Ordre (ordreDe) : le modèle du joueur, puis celui que portent les joueurs de
// l'autre sexe, puis les autres ; tant qu'un modèle manque, ses personnes prennent le corps d'un modèle arrivé (doublures,
// rendu.ts). Les textures passent par la file d'envoi de hd.ts (64 Ko par image dessinée) ; un modèle n'entre dans la scène
// qu'une fois complet, et, la partie lancée, chaque personne ne change de corps que hors du champ de la caméra, au loin ou en
// fondu (rendu.ts). Fichier absent, lent ou illisible : les personnes d'aujourd'hui restent.
import { inflateRaw } from '../blob';
import { deBase64, hdAvance, hdEnvoyer, hdEtat, hdLiberer, hdSuite, lireKtx2 } from '../hd';
import type * as THREE from 'three';
import { lireGeo } from './proches';
import type { People } from './rendu';
import { cacheProches, lireModele, type Lu } from './paquet-cache';
import { EMPREINTES } from './paquet-empreintes';

export const PROCHES_VERSION = 'p4';
// T303 : un modèle inchangé depuis une version d'avant garde ses noms de fichier (`v` du manifeste), donc la copie qu'un téléphone
// en a déjà ; la copie locale garde pour cela son nom de p2, et les fichiers de p3 s'y ajoutent
export const COPIE_VERSION = 'p2';
// un fichier qui n'arrive pas dans ce délai arrête le paquet (ce qui est déjà posé reste)
const DELAI_MS = 15000;
// le départ attend au plus ce temps, après la fin du calibrage, que le modèle du joueur soit posé ; passé ce délai (lien lent) le
// joueur part avec son corps d'aujourd'hui et n'en change que caché (dans une voiture)
const RETENUE_MS = 1200;
const SUFFIXES = ['geo.txt', 'c.ktx2.txt', 'n.ktx2.txt', 'r.ktx2.txt'];

interface Fichier { octets: number; taille?: number }
interface Modele { nom: string; v?: string; joueurs: number[]; cheveux: [string | null, number][]; fichiers: { geo: Fichier; c: Fichier; n: Fichier; r: Fichier } }
interface Manifeste { version: string; modeles: Modele[] }
/** recus : octets venus du réseau ; cache : fichiers pris dans le Cache API (B157), qui ne comptent pas dans recus */
export interface EtatProches { etat: 'repos' | 'attente' | 'charge' | 'actif' | 'ignore'; raison: string; modeles: string[]; recus: number; cache: number; octetsGpu: number; ms: number }
const etat: EtatProches = { etat: 'repos', raison: '', modeles: [], recus: 0, cache: 0, octetsGpu: 0, ms: 0 };
export const prochesEtat = (): EtatProches => etat;
// les fichiers demandés d'avance d'un paquet écarté ne restent pas en mémoire
const ignorer = (r: string) => { etat.etat = 'ignore'; etat.raison = r; demandes.clear(); };

let gens: People | null = null, profilJoueur = (): number => 0;
// parti : la partie est lancée. L'écran d'accueil est retiré d'un coup au toucher (boucle.ts, begin : aucun fondu) : un modèle
// complet avant est posé sur tous d'un coup, un modèle complet après ne l'est que personne par personne, hors champ.
let parti = false, sansBoucle = false, avance: Promise<void> | null = null, manifeste: Promise<Manifeste> | null = null;
// T298 : la suite des modèles (une seule, lancée derrière l'écran d'accueil ou au départ) ; retenu : la finesse calibrée est au
// minimum ou le départ est un pari, plus rien n'est demandé d'avance (le paquet attend, hd.ts)
let reste: Promise<void> | null = null, retenu = false;
/** Ordre d'arrivée des modèles (T298) : celui du joueur, puis le premier que portent des joueurs de l'autre sexe (un homme et une
 *  femme sont là au plus tôt ; le sexe se lit sur la première lettre du nom, `h1`, `f2` : modeles.json), puis les autres dans
 *  l'ordre du manifeste. */
export function ordreDe<M extends { nom: string; joueurs: number[] }>(modeles: M[], pj: number): M[] {
  const moi = modeles.find(x => x.joueurs.includes(pj)), autre = moi && modeles.find(x => x.joueurs.length > 0 && x.nom[0] !== moi.nom[0]);
  return [...modeles].sort((a, b) => Number(b === moi) * 2 + Number(b === autre) - Number(a === moi) * 2 - Number(a === autre));
}
/** Par rang de modèle, les rangs des corps qui le remplacent tant qu'il manque (T298) : même sexe d'abord, puis les autres. */
export function doubluresDe(modeles: { nom: string }[]): number[][] {
  return modeles.map((m, r) => modeles.map((_, q) => q).filter(q => q !== r).sort((a, b) => Number(modeles[b].nom[0] === m.nom[0]) - Number(modeles[a].nom[0] === m.nom[0])));
}

const refus = (): string => { const q = new URLSearchParams(location.search);
  return location.protocol === 'file:' && !q.get('hdbase') ? 'page locale' : q.get('proches') === '0' ? '?proches=0'
    : (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData ? 'économie de données' : ''; };
// la finesse tenue à la dernière visite (jeu/monde.ts, FINESSE_CLE) est la plus basse : ce téléphone ne chargera sans doute pas le paquet
const finesseBasse = (): boolean => { try { return parseFloat(localStorage.getItem('obelisque.finesse') ?? '') <= 0.75; } catch { return false; } };
const adresse = (nom: string): string => { const b0 = new URLSearchParams(location.search).get('hdbase') ?? 'tex/'; return new URL(b0.endsWith('/') ? b0 : b0 + '/', document.baseURI).href + nom; };
// Les demandes faites à l'ouverture de la page n'ont pas de délai tant que le jeu se construit : il court de la fin du calibrage
const differes = new Set<() => void>();
let arme = false;
const armer = (): void => { arme = true; for (const a of differes) a(); differes.clear(); };
/** `basse` : demande en priorité basse (avant le départ : rien d'autre de la page ne doit attendre derrière elle) ; `differe` :
 *  le délai DELAI_MS ne court que d'`armer`. */
// Copie locale (B157, paquet-cache.ts) : un fichier n'en est pris que si son contenu a l'empreinte de paquet-empreintes.ts (le
// manifeste n'y est pas : toujours demandé au réseau) ; duCache : fichiers servis par la copie. Un fichier n'y est rangé qu'une
// fois son modèle posé (donc décodé sans erreur). `sansCopie` : le réseau seul (la copie n'a pas pu être décodée).
const copie = cacheProches(COPIE_VERSION), duCache = new Set<string>();
// T298 : la copie locale d'un modèle demandé d'avance, que rien n'attend encore, a ce délai-là au lieu de ATTENTE_MS : pendant le
// chargement le fil principal est pris, et une lecture qui demande cinq allers-retours avec le stockage dépassait 0,4 s (en
// émulation les seize fichiers revenaient alors du réseau à la deuxième visite)
const PATIENCE_MS = 4000;
async function telecharger(nom: string, basse: boolean, differe: boolean, sansCopie: boolean, patient: boolean): Promise<ArrayBuffer> {
  if (!sansCopie) { const c = await copie.lire(adresse(nom), EMPREINTES[nom], patient ? PATIENCE_MS : undefined); if (c) { duCache.add(nom); return c; } }
  const fin = new AbortController(); let garde = 0;
  const a = (): void => { garde = window.setTimeout(() => fin.abort(), DELAI_MS); };
  // déjà armé (la lecture de la copie locale a pu durer jusqu'au départ) : le délai court tout de suite
  if (differe && !arme) differes.add(a); else a();
  try {
    // credentials: 'same-origin' (pas 'omit') : sur l'artefact, tex/ répond HTTP 403 sans le cookie de la page
    const r = await fetch(adresse(nom), { signal: fin.signal, credentials: 'same-origin', ...(basse ? { priority: 'low' } : {}) } as RequestInit);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.arrayBuffer();
  } finally { clearTimeout(garde); differes.delete(a); }
}
/** Un fichier n'est jamais demandé deux fois : la demande faite à l'ouverture de la page sert à la pose, qui le retire d'ici
 *  (sinon son texte base64 resterait en mémoire toute la partie). */
const demandes = new Map<string, Promise<ArrayBuffer>>(), arrives = new Set<string>();
function demander(nom: string, basse: boolean, differe = false, sansCopie = false, patient = false): Promise<ArrayBuffer> {
  let d = demandes.get(nom);
  if (!d) { d = telecharger(nom, basse, differe, sansCopie, patient); d.then(() => arrives.add(nom), () => demandes.delete(nom)); demandes.set(nom, d); }
  return d;
}
const prefixe = (m: Modele): string => m.v ?? PROCHES_VERSION;
const fichiersDe = (m: Modele): string[] => SUFFIXES.map(s => `${prefixe(m)}-${m.nom}-${s}`);
const lireManifeste = (basse: boolean, differe = false): Promise<Manifeste> => manifeste ??= demander(`${PROCHES_VERSION}-manifeste.txt`, basse, differe).then(b => {
  const m = JSON.parse(new TextDecoder().decode(b)) as Manifeste; if (m.version !== PROCHES_VERSION) throw new Error('version');
  void copie.menage(); return m; });

/** Demande, envoie au GPU et pose un modèle. Faux sans ASTC. */
async function poser(man: Manifeste, m: Modele, basse: boolean): Promise<boolean> {
  // une copie locale qui ne se décode pas est effacée et son fichier redemandé au réseau, une fois (lireModele)
  const lire = async (nom: string, sansCopie: boolean): Promise<Lu> => {
    if (sansCopie) { demandes.delete(nom); duCache.delete(nom); }
    const buf = await demander(nom, basse, false, sansCopie); demandes.delete(nom);
    return { nom, buf, copie: duCache.has(nom) }; };
  const { v: { geo, ks }, lus } = await lireModele(fichiersDe(m), lire, ([g, c, n, r]) => ({
    geo: lireGeo(inflateRaw(new Uint8Array(deBase64(g)), m.fichiers.geo.taille ?? 0).buffer as ArrayBuffer), ks: [lireKtx2(deBase64(c)), lireKtx2(deBase64(n)), lireKtx2(deBase64(r))] }),
    nom => void copie.oublier(adresse(nom)));
  for (const x of lus) if (x.copie) etat.cache++; else etat.recus += x.buf.byteLength;
  const envois = ks.map((k, i) => hdEnvoyer(k, i === 0));
  if (envois.some(e => !e)) { for (const e of envois) if (e) hdLiberer(e.t); return false; }
  const tex: THREE.Texture[] = envois.map(e => e!.t);
  // envoyé par morceaux, image après image
  try { await Promise.all(envois.map(e => e!.fin)); } catch (e) { for (const t of tex) hdLiberer(t); throw e; }
  gens!.doublures(doubluresDe(man.modeles));
  gens!.modele(geo, { c: tex[0], n: tex[1], r: tex[2] }, man.modeles.indexOf(m), man.modeles.length, m.joueurs, m.cheveux.map(([h, p]) => [h === null ? null : parseInt(h, 16), p]), sansBoucle || !parti);
  etat.modeles.push(m.nom); etat.etat = 'actif';
  // le modèle est posé : ses fichiers venus du réseau sont rangés pour la prochaine visite (sans attendre, sans erreur possible)
  for (const x of lus) if (!x.copie) void copie.ranger(adresse(x.nom), x.buf, EMPREINTES[x.nom]);
  etat.octetsGpu += ks.reduce((s, k) => s + k.niveaux.reduce((t, v) => t + v.data.byteLength, 0), 0);
  return true;
}

/** Pose les modèles qui manquent, dans l'ordre d'ordreDe, un à la fois (T298 : une seule suite, lancée derrière l'écran d'accueil
 *  dès le joueur posé, ou au départ ; qui l'appelle ensuite attend la même). Un fichier qui manque arrête le paquet : ce qui est
 *  posé reste, doublures comprises. */
const suivre = (): Promise<void> => reste ??= (async () => {
  const t0 = performance.now(); if (!etat.modeles.length) etat.etat = 'charge';
  try {
    const man = await lireManifeste(!parti);
    for (const m of ordreDe(man.modeles, profilJoueur())) {
      if (etat.modeles.includes(m.nom)) continue;
      if (!await poser(man, m, !parti)) { if (!etat.modeles.length) ignorer('ASTC absent'); return; }
      etat.ms = Math.round(performance.now() - t0);
      // un modèle (ses tampons de géométrie) par image au plus
      await new Promise(f => setTimeout(f, 0));
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (etat.modeles.length) etat.raison = 'incomplet : ' + msg; else ignorer('réseau : ' + msg);
  }
})();

/** À appeler une fois le calibrage fini, avant de donner le départ (boucle.ts, partir) : le modèle du joueur, et lui seul, est
 *  décodé, envoyé au GPU et posé derrière l'écran d'accueil. Rend la promesse que le départ attend (pose faite, ou RETENUE_MS
 *  écoulées), ou null s'il n'y a rien à attendre. `degrade` : la finesse calibrée est déjà la plus basse (pas de paquet). */
export function prochesAvance(renderer: THREE.WebGLRenderer, degrade: () => boolean): Promise<void> | null {
  if (avance || parti || !gens || refus()) return null;
  // finesse au minimum : une attente, pas un refus ; les fichiers demandés d'avance sont gardés pour la pose (jamais demandés deux
  // fois), leur délai compte. Sans ASTC : ils ne restent pas en mémoire
  if (degrade()) { retenu = true; armer(); return null; }
  if (!hdAvance(renderer)) { demandes.clear(); return null; }
  etat.etat = 'charge'; performance.mark('obelisque:proches-envoi'); armer();
  avance = (async () => {
    const pj = profilJoueur(), man = await lireManifeste(true), [m, autre] = ordreDe(man.modeles, pj);
    if (!m?.joueurs.includes(pj)) return;
    await poser(man, m, true);
    // T298 : le modèle de l'autre sexe aussi, s'il est déjà là en entier (le départ n'attend jamais le réseau pour lui) : ses
    // doublures ont alors le bon sexe dès la première image. Les bandes d'envoi quatre fois plus larges avant le départ (hd.ts)
    // font que les deux ensemble ne retiennent pas plus le départ que le seul modèle du joueur avant T298
    if (autre && fichiersDe(autre).every(n => arrives.has(n))) await poser(man, autre, true);
  })().catch(() => undefined);
  // T298 : le joueur posé, les autres modèles suivent derrière l'écran d'accueil ; le départ ne les attend pas. Joueur manqué
  // (fichier absent ou abîmé) : rien de plus avant le départ, comme avant
  void avance.then(() => { if (etat.modeles.length && !parti) void suivre(); });
  return Promise.race([avance, new Promise<void>(f => setTimeout(f, RETENUE_MS))]);
}

/** Inscrit le reste du paquet à la suite du départ (hdDemarrer). `joueur` : profil du joueur, dont le modèle passe en premier. */
export function prochesInscrire(people: People, joueur: () => number): void {
  gens = people; profilJoueur = joueur;
  // dès l'ouverture de la page, le réseau seul : le manifeste et les fichiers du modèle du joueur attendent, non décodés, la fin du calibrage
  // T298 : puis ceux des autres modèles, un modèle à la fois, jusqu'au départ (ensuite la suite les demande elle-même) ; un
  // téléphone resté à la finesse minimale à sa dernière visite ne demande d'avance que le modèle du joueur, comme avant
  if (!refus()) lireManifeste(true, true).then(async man => {
    let suivants = false;
    for (const m of ordreDe(man.modeles, joueur())) {
      if (parti || retenu) return;
      await Promise.all(fichiersDe(m).map(n => demander(n, true, true, false, suivants)));
      if (finesseBasse()) return;
      suivants = true;
    } }).catch(() => undefined);
  hdSuite(async ({ stable, instantane }) => {
    parti = true; sansBoucle = instantane; armer();
    const r = refus(); if (r) return ignorer(r);
    // le modèle du joueur encore en route au toucher n'est pas redemandé : on l'attend
    await avance;
    // finesse au minimum : rien n'est chargé tant qu'elle n'en est pas sortie pour de bon (hd.ts, attendreFinesse) ; ensuite le
    // modèle du joueur d'abord, et chacun change de corps hors champ ; paquet coupé pendant l'attente : la partie reste telle quelle
    if (hdEtat().etat === 'attente') { if (!etat.modeles.length) etat.etat = 'attente'; etat.raison = 'finesse au minimum'; }
    if (!await stable) { if (etat.modeles.length) etat.raison = 'incomplet : garde-fou'; else ignorer('garde-fou'); return; }
    // (la suite a pu finir avant le toucher, avec sa propre raison : fichier manquant)
    if (etat.raison === 'finesse au minimum') etat.raison = '';
    await suivre();
  });
}
