// Paquet facultatif des personnes proches (T74), sous les règles du paquet photo (hd.ts) : même dossier tex/, noms versionnés,
// `.txt` en base64, rien en page locale sans ?hdbase=, ni en économie de données, ni sans ASTC, ni quand le garde-fou a déjà
// dégradé. Le modèle du joueur, toujours à l'écran, passe le premier : ses fichiers sont demandés dès l'ouverture de la page
// (prochesInscrire : le réseau seul, en priorité basse, rien n'est décodé), puis décodés et envoyés au GPU une fois le jeu monté
// (prochesAvance). T444 : l'écran de chargement attend les huit modèles, 15 s au plus une fois le reste prêt (boucle.ts).
// T298 : les fichiers des autres modèles sont demandés dès l'ouverture, un modèle à la fois, à la
// suite de ceux du joueur (le réseau seul, priorité basse, rien n'est décodé) ; une fois le joueur posé, ils sont décodés et posés
// un par un derrière l'écran de chargement : tout modèle complet avant le toucher est posé sur tous d'un
// coup, la suite continue en jeu comme avant. Ordre (ordreDe) : le modèle du joueur, puis celui que portent les joueurs de
// l'autre sexe, puis les autres ; tant qu'un modèle manque, ses personnes prennent le corps d'un modèle arrivé (doublures,
// rendu.ts). Les textures passent par la file d'envoi de hd.ts (64 Ko par image dessinée en jeu) ; un modèle n'entre dans la scène
// qu'une fois complet, et, la partie lancée, chaque personne ne change de corps que hors du champ de la caméra, au loin ou en
// fondu (rendu.ts). Fichier absent, lent ou illisible : les personnes d'aujourd'hui restent.
import { inflateRaw } from '../blob';
import { deBase64, hdAvance, hdEnvoyer, hdEtat, hdLiberer, hdSuite, hdTableau, lireKtx2, type HdTableau, type Ktx2 } from '../hd';
import type * as THREE from 'three';
import { lireGeo } from './proches';
import { lireTenue, type Tenue3D } from './tenue-fichier';
import { lireTete, type Tetes3D } from './tete-fichier';
import type { GroupeTetes, TetesModele } from './tete-heros';
import type { People } from './rendu';
import { cacheProches, lireModele, type Lu } from './paquet-cache';
import { EMPREINTES } from './paquet-empreintes';

export const PROCHES_VERSION = 'p4';
// T303 : un modèle inchangé depuis une version d'avant garde ses noms de fichier (`v` du manifeste), donc la copie qu'un téléphone
// en a déjà ; la copie locale garde pour cela son nom de p2, et les fichiers de p3 s'y ajoutent
export const COPIE_VERSION = 'p2';
// un fichier qui n'arrive pas dans ce délai arrête le paquet (ce qui est déjà posé reste)
const DELAI_MS = 15000;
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
// parti : la partie est lancée (boucle.ts, begin) : un modèle
// complet avant est posé sur tous d'un coup, un modèle complet après ne l'est que personne par personne, hors champ.
let parti = false, sansBoucle = false, avance: Promise<void> | null = null, manifeste: Promise<Manifeste> | null = null;
// T298 : la suite des modèles (une seule)
let reste: Promise<void> | null = null;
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

/** Pourquoi ne rien télécharger de facultatif ici : page ouverte en fichier, économie de données ; '' sinon. */
export const refusReseau = (): string => location.protocol === 'file:' && !new URLSearchParams(location.search).get('hdbase') ? 'page locale'
    : (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData ? 'économie de données' : '';
const refus = (): string => refusReseau() || (new URLSearchParams(location.search).get('proches') === '0' ? '?proches=0' : '');
// la finesse tenue à la dernière visite (jeu/monde.ts, FINESSE_CLE) est la plus basse : ce téléphone ne chargera sans doute pas le paquet
const finesseBasse = (): boolean => { try { return parseFloat(localStorage.getItem('obelisque.finesse') ?? '') <= 0.75; } catch { return false; } };
export const adresse = (nom: string): string => { const b0 = new URLSearchParams(location.search).get('hdbase') ?? 'tex/'; return new URL(b0.endsWith('/') ? b0 : b0 + '/', document.baseURI).href + nom; };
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
/** T1161 : le tissu de la tenue des joueurs, pour les modèles qu'ils portent (tools/humans/tenue/) ; facultatif : sans lui la tenue reste peinte. */
export const TENUE_VERSION = 't1';
const fichierTenue = (m: Modele): string[] => m.joueurs.length ? [`${TENUE_VERSION}-${m.nom}-tenue.txt`] : [];
/** T1230, T1231 : têtes sculptées (tools/humans/tete/), facultatives : sans elles, celle du corps reste. Le héros a la sienne (maillage, couleur, relief) ; les visages des
 *  passants et de la joueuse partagent un maillage et un relief (`gens-tete`), chacun avec sa carte de couleur. */
export const TETE_HEROS = 'v1', TETES_GENS = 'v4';
/** T1357 : la forme (maillage, expressions, brins) a sa propre version : la changer ne fait pas retélécharger les cartes. */
export const TETE_HEROS_FORME = 'v2', TETES_GENS_FORME = 'v4';
const HEROS = 'h1', GEO_GENS = `${TETES_GENS_FORME}-gens-tete.txt`, carteTete = (nom: string, s: 'c' | 'n'): string => `${nom}-tete-${s}.ktx2.txt`, RELIEF_GENS = carteTete(`${TETES_GENS}-gens`, 'n');
/** Déjà lus quand le premier corps est posé (`gensTete`) : ne plus les demander d'avance. */
const COMMUNS = [GEO_GENS, RELIEF_GENS];
/** Fichiers des têtes d'un modèle, demandés d'avance avec les siens. */
export const fichiersTetes = (m: { nom: string; joueurs: number[] }): string[] => [...m.nom === HEROS && m.joueurs.length ? [`${TETE_HEROS_FORME}-${m.nom}-tete.txt`, carteTete(`${TETE_HEROS}-${m.nom}`, 'c'), carteTete(`${TETE_HEROS}-${m.nom}`, 'n')] : [], GEO_GENS, RELIEF_GENS, carteTete(`${TETES_GENS}-${m.nom === HEROS ? 'p1' : m.nom}`, 'c')];
/** Un corps attend sa tête, pour ne pas en changer à l'écran, mais pas plus longtemps que ça (ms) : passé ce délai il garde pour la partie celle du paquet. */
export const TETE_ATTENTE = 8000;
/** Un fichier dont on peut se passer : lu, puis rangé pour la prochaine visite ; `undefined` s'il manque ou ne se lit pas. */
async function facultatif<T>(nom: string | undefined, basse: boolean, lire: (b: ArrayBuffer) => T): Promise<T | undefined> {
  if (!nom) return undefined;
  try {
    const buf = await demander(nom, basse), t = lire(buf);
    if (duCache.has(nom)) etat.cache++; else { etat.recus += buf.byteLength; void copie.ranger(adresse(nom), buf, EMPREINTES[nom]); }
    return t;
  } catch { void copie.oublier(adresse(nom)); return undefined; } finally { demandes.delete(nom); }
}
/** « taille:base64 » : la taille décompressée est en tête, le manifeste ne connaît pas ces fichiers. */
const deplier = (buf: ArrayBuffer): ArrayBuffer => { const o = new Uint8Array(buf), k = o.indexOf(58); return inflateRaw(new Uint8Array(deBase64(buf.slice(k + 1))), parseInt(new TextDecoder().decode(o.subarray(0, k)))).buffer as ArrayBuffer; };
const chercherTenue = (m: Modele, basse: boolean): Promise<Tenue3D | undefined> => facultatif(fichierTenue(m)[0], basse, b => lireTenue(deplier(b)));
const octetsDe = (k: Ktx2): number => k.niveaux.reduce((s, v) => s + v.data.byteLength, 0), lireCarte = (b: ArrayBuffer): Ktx2 => lireKtx2(deBase64(b));
type Groupe = GroupeTetes & { tc: HdTableau };
const corpsDuGroupe = (man: Manifeste, corps: string[]): number[] => corps.map(k => Math.max(0, man.modeles.findIndex(m => m.nom === k)));
/** Un groupe prêt : forme, relief envoyé (une couche), tableau des couleurs (une couche par visage) encore vide. `undefined` si une carte ne se lit pas ici. */
async function groupe(t: Tetes3D, c: Ktx2, n: Ktx2, rangs: number[]): Promise<Groupe | undefined> {
  const tc = hdTableau(c, rangs.length, true), tn = hdTableau(n, 1, false); if (!tc || !tn) return undefined;
  await tn.envoyer(n, 0); etat.octetsGpu += t.forme.byteLength + t.brin.byteLength + octetsDe(n); return { t, c: tc.t, n: tn.t, rangs, tc };
}
/** La couleur d'un visage à sa couche du groupe ; `undefined` si elle manque : une tête sans sa carte n'est pas posée. */
async function couche(g: Groupe | undefined, c: Ktx2 | undefined, visage: number): Promise<{ g: GroupeTetes; visage: number } | undefined> {
  if (!g || !c) return undefined; try { await g.tc.envoyer(c, visage); } catch { return undefined; }
  etat.octetsGpu += octetsDe(c); return { g, visage };
}
let gensTete: Promise<[Tetes3D | undefined, Ktx2 | undefined]> | null = null, groupeGens: Promise<Groupe | undefined> | null = null;
/** Les têtes d'un modèle : celle du héros si ses joueurs la portent, celle de ses passants (et de sa joueuse) dans le groupe commun. */
async function chercherTetes(man: Manifeste, m: Modele, basse: boolean): Promise<TetesModele> {
  const carte = (nom: string, s: 'c' | 'n') => facultatif(carteTete(nom, s), basse, lireCarte), heros = m.nom === HEROS && m.joueurs.length > 0, nomH = `${TETE_HEROS}-${m.nom}`;
  const duHeros = heros ? Promise.all([facultatif(`${TETE_HEROS_FORME}-${m.nom}-tete.txt`, basse, b => lireTete(deplier(b))), carte(nomH, 'c'), carte(nomH, 'n')]).then(async ([t, c, n]) => couche(t && c && n && await groupe(t, c, n, corpsDuGroupe(man, [m.nom])), c, 0)) : undefined;
  gensTete ??= Promise.all([facultatif(GEO_GENS, basse, b => lireTete(deplier(b))), facultatif(RELIEF_GENS, basse, lireCarte)]);
  const [t, n] = await gensTete, v = t ? t.visages.findIndex(x => x.corps === m.nom) : -1, c = t && n && v >= 0 ? await carte(`${TETES_GENS}-${t.visages[v].nom}`, 'c') : undefined;
  const passant = c ? await couche(await (groupeGens ??= groupe(t!, c, n!, corpsDuGroupe(man, t!.visages.map(x => x.corps!)))), c, v) : undefined;
  return { joueur: heros ? await duHeros : m.joueurs.length ? passant : undefined, passant };
}
/** `p`, ou `undefined` si rien n'est venu au bout de `ms`. */
export const auPlus = <T>(p: Promise<T>, ms: number): Promise<T | undefined> => new Promise(fait => { const t = setTimeout(() => fait(undefined), ms); void p.then(v => { clearTimeout(t); fait(v); }, () => { clearTimeout(t); fait(undefined); }); });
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
  // demandées avec le reste du modèle, sans jamais le retenir par un échec
  const enTissu = chercherTenue(m, basse), tetes = chercherTetes(man, m, basse);
  const { v: { geo, ks }, lus } = await lireModele(fichiersDe(m), lire, ([g, c, n, r]) => ({
    geo: lireGeo(inflateRaw(new Uint8Array(deBase64(g)), m.fichiers.geo.taille ?? 0).buffer as ArrayBuffer), ks: [lireKtx2(deBase64(c)), lireKtx2(deBase64(n)), lireKtx2(deBase64(r))] }),
    nom => void copie.oublier(adresse(nom)));
  for (const x of lus) if (x.copie) etat.cache++; else etat.recus += x.buf.byteLength;
  const envois = ks.map((k, i) => hdEnvoyer(k, i === 0));
  if (envois.some(e => !e)) { for (const e of envois) if (e) hdLiberer(e.t); return false; }
  const tex: THREE.Texture[] = envois.map(e => e!.t);
  // envoyé par morceaux, image après image
  try { await Promise.all(envois.map(e => e!.fin)); } catch (e) { for (const t of tex) hdLiberer(t); throw e; }
  const tenue = await enTissu;
  gens!.doublures(doubluresDe(man.modeles));
  gens!.modele(geo, { c: tex[0], n: tex[1], r: tex[2] }, man.modeles.indexOf(m), man.modeles.length, m.joueurs, m.cheveux.map(([h, p]) => [h === null ? null : parseInt(h, 16), p]), sansBoucle || !parti, tenue, await auPlus(tetes, TETE_ATTENTE));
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

/** À appeler une fois le jeu monté, derrière l'écran de chargement (boucle.ts, demanderPaquets) : le modèle du joueur est décodé,
 *  envoyé au GPU et posé le premier ; les autres suivent (hdSuite, plus bas). Rien sans ASTC ou si le paquet est écarté. */
export function prochesAvance(renderer: THREE.WebGLRenderer): void {
  if (avance || parti || !gens || refus()) return;
  if (!hdAvance(renderer)) { demandes.clear(); return; }
  etat.etat = 'charge'; performance.mark('obelisque:proches-envoi'); armer();
  avance = (async () => {
    const pj = profilJoueur(), man = await lireManifeste(true), [m] = ordreDe(man.modeles, pj);
    if (m?.joueurs.includes(pj)) await poser(man, m, true);
  })().catch(() => undefined);
}
/** La partie commence (boucle.ts, begin) : un modèle arrivé ensuite n'est plus posé que personne par personne, hors champ. */
export function prochesPartie(): void { parti = true; }

/** Inscrit le reste du paquet à la suite du départ (hdDemarrer). `joueur` : profil du joueur, dont le modèle passe en premier. */
export function prochesInscrire(people: People, joueur: () => number): void {
  gens = people; profilJoueur = joueur;
  // dès l'ouverture de la page, le réseau seul : le manifeste et les fichiers du modèle du joueur attendent, non décodés, la fin du calibrage
  // T298 : puis ceux des autres modèles, un modèle à la fois, jusqu'au départ (ensuite la suite les demande elle-même) ; un
  // téléphone resté à la finesse minimale à sa dernière visite ne demande d'avance que le modèle du joueur, comme avant
  if (!refus()) lireManifeste(true, true).then(async man => {
    let suivants = false;
    for (const m of ordreDe(man.modeles, joueur())) {
      if (parti) return;
      const demande = (n: string): Promise<ArrayBuffer> => demander(n, true, true, false, suivants);
      await Promise.all([...fichiersDe(m).map(demande), ...[...fichierTenue(m), ...fichiersTetes(m).filter(n => !gensTete || !COMMUNS.includes(n))].map(n => demande(n).catch(() => undefined))]);
      if (finesseBasse()) return;
      suivants = true;
    } }).catch(() => undefined);
  hdSuite(async ({ stable, instantane }) => {
    sansBoucle = instantane; armer();
    const r = refus(); if (r) return ignorer(r);
    // le modèle du joueur encore en route n'est pas redemandé : on l'attend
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
