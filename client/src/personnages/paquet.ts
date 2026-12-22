// Paquet facultatif des personnes proches (T74), sous les règles du paquet photo (hd.ts) : même dossier tex/, noms versionnés,
// `.txt` en base64, rien en page locale sans ?hdbase=, ni en économie de données, ni sans ASTC, ni quand le garde-fou a déjà
// dégradé. Le modèle du joueur est demandé derrière l'écran d'accueil, une fois le jeu prêt et le calibrage fini (prochesAvance),
// en priorité basse : le joueur, toujours à l'écran, a son nouveau corps à la première image de jeu. Les autres modèles sont
// demandés au départ de la partie. Les textures passent par la file d'envoi de hd.ts (64 Ko par image dessinée) ; un modèle
// n'entre dans la scène qu'une fois complet, et, la partie lancée, chaque personne ne change de corps que hors du champ de la
// caméra (rendu.ts). Fichier absent, lent ou illisible : les personnes d'aujourd'hui restent.
import { inflateRaw } from '../blob';
import { deBase64, hdAvance, hdEnvoyer, hdLiberer, hdSuite, lireKtx2 } from '../hd';
import type * as THREE from 'three';
import { lireGeo } from './proches';
import type { People } from './rendu';

export const PROCHES_VERSION = 'p1';
// un fichier qui n'arrive pas dans ce délai arrête le paquet (ce qui est déjà posé reste)
const DELAI_MS = 15000;

interface Fichier { octets: number; taille?: number }
interface Modele { nom: string; profils: number[]; joueurs: number[]; fichiers: { geo: Fichier; c: Fichier; n: Fichier; r: Fichier } }
interface Manifeste { version: string; modeles: Modele[] }
export interface EtatProches { etat: 'repos' | 'charge' | 'actif' | 'ignore'; raison: string; modeles: string[]; recus: number; octetsGpu: number; ms: number }
const etat: EtatProches = { etat: 'repos', raison: '', modeles: [], recus: 0, octetsGpu: 0, ms: 0 };
export const prochesEtat = (): EtatProches => etat;
const ignorer = (r: string) => { etat.etat = 'ignore'; etat.raison = r; };

let gens: People | null = null, profilJoueur = (): number => 0;
// parti : la partie est lancée. L'écran d'accueil est retiré d'un coup au toucher (boucle.ts, begin : aucun fondu) : un modèle
// complet avant est posé sur tous d'un coup, un modèle complet après ne l'est que personne par personne, hors champ.
let parti = false, sansBoucle = false, avance: Promise<void> | null = null, manifeste: Promise<Manifeste> | null = null;

const refus = (): string => { const q = new URLSearchParams(location.search);
  return location.protocol === 'file:' && !q.get('hdbase') ? 'page locale' : q.get('proches') === '0' ? '?proches=0'
    : (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData ? 'économie de données' : ''; };
const adresse = (nom: string): string => { const b0 = new URLSearchParams(location.search).get('hdbase') ?? 'tex/'; return new URL(b0.endsWith('/') ? b0 : b0 + '/', document.baseURI).href + nom; };
/** `basse` : demande en priorité basse (avant le départ : rien d'autre de la page ne doit attendre derrière elle). */
async function demander(nom: string, basse: boolean): Promise<ArrayBuffer> {
  const fin = new AbortController(), garde = window.setTimeout(() => fin.abort(), DELAI_MS);
  try {
    const r = await fetch(adresse(nom), { signal: fin.signal, credentials: 'omit', ...(basse ? { priority: 'low' } : {}) } as RequestInit);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.arrayBuffer();
  } finally { clearTimeout(garde); }
}
const lireManifeste = (basse: boolean): Promise<Manifeste> => manifeste ??= demander(`${PROCHES_VERSION}-manifeste.txt`, basse).then(b => {
  const m = JSON.parse(new TextDecoder().decode(b)) as Manifeste; if (m.version !== PROCHES_VERSION) throw new Error('version'); return m; });

/** Demande, envoie au GPU et pose un modèle. Faux sans ASTC. */
async function poser(m: Modele, basse: boolean): Promise<boolean> {
  const lire = async (s: string) => { const buf = await demander(`${PROCHES_VERSION}-${m.nom}-${s}`, basse); etat.recus += buf.byteLength; return deBase64(buf); };
  const [g, c, n, r] = await Promise.all([lire('geo.txt'), lire('c.ktx2.txt'), lire('n.ktx2.txt'), lire('r.ktx2.txt')]);
  const geo = lireGeo(inflateRaw(new Uint8Array(g), m.fichiers.geo.taille ?? 0).buffer as ArrayBuffer), ks = [lireKtx2(c), lireKtx2(n), lireKtx2(r)];
  const envois = ks.map((k, i) => hdEnvoyer(k, i === 0));
  if (envois.some(e => !e)) { for (const e of envois) if (e) hdLiberer(e.t); return false; }
  const tex: THREE.Texture[] = envois.map(e => e!.t);
  // envoyé par morceaux, image après image
  try { await Promise.all(envois.map(e => e!.fin)); } catch (e) { for (const t of tex) hdLiberer(t); throw e; }
  gens!.modele(geo, { c: tex[0], n: tex[1], r: tex[2] }, m.profils, m.joueurs, sansBoucle || !parti);
  etat.modeles.push(m.nom); etat.etat = 'actif';
  etat.octetsGpu += ks.reduce((s, k) => s + k.niveaux.reduce((t, v) => t + v.data.byteLength, 0), 0);
  return true;
}

/** À appeler une fois le jeu prêt à partir, calibrage fini (boucle.ts, partir) : le modèle du joueur, et lui seul, est demandé
 *  derrière l'écran d'accueil. `degrade` : la finesse calibrée est déjà la plus basse (pas de paquet sur cet appareil). */
export function prochesAvance(renderer: THREE.WebGLRenderer, degrade: () => boolean): void {
  if (avance || parti || !gens || refus() || degrade() || !hdAvance(renderer)) return;
  etat.etat = 'charge';
  avance = (async () => {
    const pj = profilJoueur(), m = (await lireManifeste(true)).modeles.find(x => x.joueurs.includes(pj));
    if (m) await poser(m, true);
  })().catch(() => undefined);
}

/** Inscrit le reste du paquet à la suite du départ (hdDemarrer). `joueur` : profil du joueur, dont le modèle passe en premier. */
export function prochesInscrire(people: People, joueur: () => number): void {
  gens = people; profilJoueur = joueur;
  hdSuite(async ({ degrade, instantane }) => {
    parti = true; sansBoucle = instantane;
    const r = refus(); if (r) return ignorer(r);
    // le modèle du joueur encore en route au toucher n'est pas redemandé : on l'attend
    await avance;
    if (degrade()) { if (etat.modeles.length) etat.raison = 'incomplet : garde-fou'; else ignorer('garde-fou'); return; }
    const t0 = performance.now(); if (!etat.modeles.length) etat.etat = 'charge';
    try {
      const pj = joueur(), ordre = [...(await lireManifeste(false)).modeles].sort((a, b) => Number(b.joueurs.includes(pj)) - Number(a.joueurs.includes(pj)));
      for (const m of ordre) {
        if (etat.modeles.includes(m.nom)) continue;
        if (!await poser(m, false)) { if (!etat.modeles.length) ignorer('ASTC absent'); return; }
        etat.ms = Math.round(performance.now() - t0);
        // un modèle (ses tampons de géométrie) par image au plus
        await new Promise(f => setTimeout(f, 0));
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (etat.modeles.length) etat.raison = 'incomplet : ' + msg; else ignorer('réseau : ' + msg);
    }
  });
}
