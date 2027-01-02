// L'Assaut des Invalides en ligne (T1436) : ce que le téléphone et le serveur se disent. Le serveur joue la `Partie` (dégâts, morts,
// argent, manches, bots) ; chaque téléphone déplace son soldat, envoie position, visée, coups et demandes, et montre les autres avec
// un léger retard. Déterministe et sans rendu. Tout champ reçu est vérifié ici.
//
// Client → serveur, { t:'as', a, … } :
//   combien                  combien sont en ligne ?
//   entre   { p, niv, b? }   je prends une place (p : ASSAUT_PROTO ; b : l'état en trame binaire)   sort   je m'en vais
//   c       { g, p, r, f, h?, o? }  mon entrée, 15 fois par seconde : époque, position (cm), visée (mrad), posture, coups, demandes
// Serveur → client, { t:'as', e, … } :
//   combien { n, max }       non { why: 'complet' | 'version' }              sorti (muet trop longtemps)
//   bienvenue { s, … }       ma place s et l'état entier (aussi à chaque nouvelle partie)
//   s       { n, m, p, c?, f?, g?, u?, a?, v?, moi }  état du pas n : ce qui n'a pas changé n'est pas redit ; v : événements
//           (en JSON, ou en trame binaire qui redonne les mêmes valeurs : assaut/trame.ts)
import { ARMES_SOL_MAX } from './armes';
import type { ArmeId, ArmePortee, ArticleId, EtatPartie, Evenement, Niveau, Soldat } from './types';

/** Annoncé dans `welcome` (champ `as`) : sans lui (serveur d'avant), la page ne propose que la partie seule. */
export const ASSAUT_PROTO = 1;
export const PAR_EQUIPE = 4, SIEGES = 2 * PAR_EQUIPE, SALLES_MAX = 3;
/** Un envoi tous les ENVOI pas de 1/60 s : 15 par seconde. */
export const ENVOI = 4;
/** Pas de retard sur les autres (≈ 120 ms) ; retard le plus grand qu'un tir peut invoquer (≈ 250 ms). */
export const RETARD = 7, RETARD_TIR_MAX = 15;
export const COUPS_MAX = 6, DEMANDES_MAX = 6;

export const NIVEAUX_ID: readonly Niveau[] = ['facile', 'normal', 'difficile'];
/** Armes, grenades, charge et articles : un seul rang pour tous les noms d'objets qui voyagent. */
export const OBJETS = ['couteau', 'pistolet', 'pistolet_lourd', 'pm', 'pompe', 'assaut', 'carabine', 'precision', 'explosive', 'fumigene', 'aveuglante', 'charge', 'armure', 'casque', 'kit'] as const;
const PHASES = ['achat', 'action', 'posee', 'finManche', 'finPartie'] as const;
const CHARGES = ['absente', 'portee', 'tombee', 'posee', 'desamorcee', 'explosee'] as const;
const VAINQUEURS = [null, 0, 1, 'nul'] as const;

export const F_VIVANT = 1, F_ACCROUPI = 2, F_AU_SOL = 4, F_VISE = 8, F_BOT = 16, F_CHARGE = 32, F_RECHARGE = 64;
/** Posture envoyée par le téléphone. */
export const P_ACCROUPI = 1, P_VISE = 2, P_UTILISE = 4, P_MARCHE = 8;

const fini = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const entier = (v: unknown, lo: number, hi: number): v is number => fini(v, lo, hi) && Number.isInteger(v);
const cm = (v: number): number => Math.round(v * 100), mrad = (v: number): number => Math.round(v * 1000);

// ---- Téléphone → serveur ----

/** Un coup : visée (cap, site en rad) et pas que le tireur voyait. */
export type Coup = [yaw: number, pitch: number, vu: number];
export type Demande = { achat: ArticleId } | { arme: (typeof OBJETS)[number] } | { grenade: 'explosive' | 'fumigene' | 'aveuglante' } | { recharger: true } | { lacher: true };
export interface Entree { g: number; x: number; y: number; z: number; yaw: number; pitch: number; posture: number; coups: Coup[]; demandes: Demande[] }

const GENRES = ['achat', 'arme', 'grenade', 'recharger', 'lacher'] as const;
export function ecrireEntree(e: Entree): object {
  return {
    t: 'as', a: 'c', g: e.g, p: [cm(e.x), cm(e.y), cm(e.z)], r: [mrad(e.yaw), mrad(e.pitch)], f: e.posture,
    ...(e.coups.length && { h: e.coups.map(([y, p, n]) => [mrad(y), mrad(p), Math.round(n)]) }),
    ...(e.demandes.length && {
      o: e.demandes.map(d => 'achat' in d ? [0, OBJETS.indexOf(d.achat)] : 'arme' in d ? [1, OBJETS.indexOf(d.arme)] : 'grenade' in d ? [2, OBJETS.indexOf(d.grenade)] : 'recharger' in d ? [3] : [4]),
    }),
  };
}
const estArticle = (n: string): boolean => n !== 'couteau' && n !== 'charge';
const estGrenade = (n: string): boolean => n === 'explosive' || n === 'fumigene' || n === 'aveuglante';
const estObjet = (n: string): boolean => OBJETS.indexOf(n as 'kit') <= OBJETS.indexOf('aveuglante');

/** Une entrée reçue, ou null si un seul champ est faux. */
export function lireEntree(m: Record<string, unknown>): Entree | null {
  const p = m.p, r = m.r, h = m.h ?? [], o = m.o ?? [];
  if (!entier(m.g, 0, 1e9) || !entier(m.f, 0, 15) || !Array.isArray(p) || p.length !== 3 || !Array.isArray(r) || r.length !== 2) return null;
  if (!p.every(v => fini(v, -20000, 20000)) || !fini(r[0], -1e6, 1e6) || !fini(r[1], -1600, 1600)) return null;
  if (!Array.isArray(h) || h.length > COUPS_MAX || !Array.isArray(o) || o.length > DEMANDES_MAX) return null;
  const coups: Coup[] = [], demandes: Demande[] = [];
  for (const c of h) {
    if (!Array.isArray(c) || !fini(c[0], -1e6, 1e6) || !fini(c[1], -1600, 1600) || !entier(c[2], 0, 1e9)) return null;
    coups.push([c[0] / 1000, c[1] / 1000, c[2]]);
  }
  for (const d of o) {
    if (!Array.isArray(d) || !entier(d[0], 0, GENRES.length - 1)) return null;
    const genre = GENRES[d[0]];
    if (genre === 'recharger') demandes.push({ recharger: true });
    else if (genre === 'lacher') demandes.push({ lacher: true });
    else {
      if (!entier(d[1], 0, OBJETS.length - 1)) return null;
      const nom = OBJETS[d[1]];
      if (genre === 'achat' && estArticle(nom)) demandes.push({ achat: nom as ArticleId });
      else if (genre === 'arme' && estObjet(nom)) demandes.push({ arme: nom });
      else if (genre === 'grenade' && estGrenade(nom)) demandes.push({ grenade: nom as 'explosive' });
      else return null;
    }
  }
  return { g: m.g, x: p[0] / 100, y: p[1] / 100, z: p[2] / 100, yaw: r[0] / 1000, pitch: r[1] / 1000, posture: m.f, coups, demandes };
}

// ---- Serveur → téléphone : les événements ----

// Un champ : « nom:genre ». i entier, n entier ou null, m longueur (cm), u composante unitaire, b booléen ; sinon une liste de valeurs.
const LISTES = {
  objet: OBJETS, matiere: ['pierre', 'bois', 'metal', 'sable', 'toile', 'bronze'], zone: ['tete', 'torse', 'ventre', 'jambes'], site: ['A', 'B'], source: ['charge', 'grenade'],
  temps: ['lancee', 'rebond', 'eclat', 'dissipee'], camp: ['attaque', 'defense'], raison: ['elimination', 'temps', 'explosion', 'desamorcage'], equipe: [0, 1, 'nul'],
} as const;
const EVENEMENTS: readonly [Evenement['type'], string][] = [
  ['tir', 'tireur:i arme:objet x:m y:m z:m dx:u dy:u dz:u'], ['impact', 'x:m y:m z:m nx:u ny:u nz:u matiere:matiere boite:i'],
  ['touche', 'tireur:i cible:i zone:zone degats:i x:m y:m z:m'], ['mort', 'tueur:n victime:i cause:objet tete:b'], ['achat', 'soldat:i article:objet'],
  ['ramassage', 'soldat:i objet:objet'], ['abandon', 'soldat:i objet:objet x:m y:m z:m'], ['rechargement', 'soldat:i arme:objet'],
  ['pose', 'soldat:i site:site'], ['poseFin', 'soldat:i site:site x:m y:m z:m'], ['desamorcage', 'soldat:i'], ['desamorcageFin', 'soldat:i'],
  ['explosion', 'source:source x:m y:m z:m'], ['grenade', 'phase:temps genre:objet num:i x:m y:m z:m'], ['debutManche', 'manche:i'],
  ['finManche', 'vainqueur:equipe camp:camp raison:raison'], ['miTemps', ''], ['finPartie', 'vainqueur:equipe'],
  ['pas', 'soldat:i x:m y:m z:m matiere:matiere'], ['atterrissage', 'soldat:i x:m y:m z:m vitesse:m'],
];
export const CHAMPS = EVENEMENTS.map(([type, c]) => [type, c.split(' ').filter(Boolean).map(x => x.split(':') as [string, string])] as const);

export function ecrireEvenement(e: Evenement): unknown[] {
  const r = CHAMPS.findIndex(c => c[0] === e.type), o = e as unknown as Record<string, unknown>, out: unknown[] = [r];
  for (const [nom, genre] of CHAMPS[r][1]) {
    const v = o[nom];
    out.push(genre === 'i' ? v : genre === 'n' ? v ?? -1 : genre === 'm' ? cm(v as number) : genre === 'u' ? mrad(v as number) : genre === 'b' ? (v ? 1 : 0) : (LISTES[genre as keyof typeof LISTES] as readonly unknown[]).indexOf(v));
  }
  return out;
}
export function lireEvenement(l: unknown): Evenement | null {
  if (!Array.isArray(l) || !entier(l[0], 0, CHAMPS.length - 1)) return null;
  const [type, champs] = CHAMPS[l[0]], o: Record<string, unknown> = { type };
  for (let k = 0; k < champs.length; k++) {
    const [nom, genre] = champs[k], v = l[k + 1];
    if (!fini(v, -1e9, 1e9)) return null;
    if (genre === 'i') o[nom] = v;
    else if (genre === 'n') o[nom] = v < 0 ? null : v;
    else if (genre === 'm') o[nom] = v / 100;
    else if (genre === 'u') o[nom] = v / 1000;
    else if (genre === 'b') o[nom] = v === 1;
    else { const liste = LISTES[genre as keyof typeof LISTES] as readonly unknown[]; if (!entier(v, 0, liste.length - 1)) return null; o[nom] = liste[v]; }
  }
  return o as unknown as Evenement;
}

// ---- Serveur → téléphone : l'état ----

/** Sections du pas : `m`, `p` toujours ; les autres seulement quand elles changent (le serveur compare leur texte). */
export function ecrireEtat(etat: EtatPartie): { m: unknown[]; p: unknown[][]; c: unknown[]; f: unknown[][]; g: unknown[]; u: unknown[]; a: unknown[] } {
  const c = etat.charge;
  const arme = (x: ArmePortee | null): unknown => x ? [OBJETS.indexOf(x.id), x.chargeur, x.reserve] : 0;
  return {
    m: [PHASES.indexOf(etat.phase), Math.ceil(etat.restant * 10), etat.manche, etat.score[0], etat.score[1], etat.attaquants, VAINQUEURS.indexOf(etat.vainqueur)],
    p: etat.soldats.map(s => [cm(s.x), cm(s.y), cm(s.z), mrad(s.yaw), mrad(s.pitch),
      (s.vivant ? F_VIVANT : 0) | (s.accroupi ? F_ACCROUPI : 0) | (s.auSol ? F_AU_SOL : 0) | (s.vise ? F_VISE : 0) | (s.bot ? F_BOT : 0) | (s.porteCharge ? F_CHARGE : 0) | (s.recharge > 0 ? F_RECHARGE : 0),
      OBJETS.indexOf(s.enMain), s.pv]),
    c: [CHARGES.indexOf(c.etat), c.porteur ?? -1, cm(c.x), cm(c.y), cm(c.z), c.site === null ? -1 : c.site === 'A' ? 0 : 1, Math.ceil(c.restant * 10), cm(c.progression), cm(c.duree), c.desamorceur ?? -1],
    f: etat.soldats.map(s => [s.armure, s.casque ? 1 : 0, s.kit ? 1 : 0, s.argent, arme(s.principale), arme(s.secondaire), s.grenades.explosive, s.grenades.fumigene, s.grenades.aveuglante, s.tues, s.morts]),
    g: etat.grenades.map(g => [g.num, OBJETS.indexOf(g.genre), g.lanceur, cm(g.x), cm(g.y), cm(g.z)]),
    u: etat.fumees.map(f => [f.num, cm(f.x), cm(f.y), cm(f.z), cm(f.rayon), Math.ceil(f.restant)]),
    a: etat.armesSol.map(a => [a.num, arme(a.arme), cm(a.x), cm(a.y), cm(a.z)]),
  };
}

/** Un soldat neuf, tel qu'un état reçu le remplit. */
export const soldatVide = (id: number): Soldat => ({
  id, equipe: id < PAR_EQUIPE ? 0 : 1, camp: id < PAR_EQUIPE ? 'attaque' : 'defense', bot: true, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, accroupi: false, hauteur: 1.8, auSol: true,
  vivant: false, pv: 0, armure: 0, casque: false, kit: false, argent: 0, enMain: 'couteau', principale: null, secondaire: null, grenades: { explosive: 0, fumigene: 0, aveuglante: 0 },
  porteCharge: false, vise: false, recharge: 0, aveugle: 0, tues: 0, morts: 0, reculYaw: 0, reculPitch: 0, dispersion: 0,
});

const lignes = (v: unknown, max: number, n: number): number[][] | null => Array.isArray(v) && v.length <= max && v.every(l => Array.isArray(l) && l.length === n) ? v as number[][] : null;
const nombres = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every(x => fini(x, -1e9, 1e9));
const armeLue = (v: unknown): ArmePortee | null => nombres(v, 3) && entier(v[0], 0, OBJETS.indexOf('precision')) ? { id: OBJETS[v[0]] as ArmeId, chargeur: v[1], reserve: v[2] } : null;
const objet = (r: number): (typeof OBJETS)[number] => OBJETS[r] ?? 'couteau';

/** Une ligne de la section `p` : [x, y, z (m), cap, site (rad), drapeaux, objet en main, santé]. */
export type Vu = [number, number, number, number, number, number, number, number];
export function lirePositions(v: unknown): Vu[] | null {
  if (!Array.isArray(v) || v.length !== SIEGES || !v.every(l => nombres(l, 8))) return null;
  return (v as number[][]).map(l => [l[0] / 100, l[1] / 100, l[2] / 100, l[3] / 1000, l[4] / 1000, l[5], l[6], l[7]]);
}

/** Écrit dans `etat` tout ce que le message porte, sauf les positions (`lirePositions`) ; faux si une section est mal formée. */
export function lireEtat(msg: Record<string, unknown>, etat: EtatPartie): boolean {
  const m = msg.m;
  if (!nombres(m, 7) || !entier(m[0], 0, PHASES.length - 1) || !entier(m[5], 0, 1) || !entier(m[6], 0, VAINQUEURS.length - 1)) return false;
  etat.phase = PHASES[m[0]]; etat.restant = m[1] / 10; etat.manche = m[2]; etat.score[0] = m[3]; etat.score[1] = m[4]; etat.attaquants = m[5] as 0 | 1; etat.vainqueur = VAINQUEURS[m[6]];
  const c = msg.c;
  if (c !== undefined) {
    if (!nombres(c, 10) || !entier(c[0], 0, CHARGES.length - 1)) return false;
    Object.assign(etat.charge, { etat: CHARGES[c[0]], porteur: c[1] < 0 ? null : c[1], x: c[2] / 100, y: c[3] / 100, z: c[4] / 100, site: c[5] < 0 ? null : c[5] ? 'B' : 'A', restant: c[6] / 10, progression: c[7] / 100, duree: c[8] / 100, desamorceur: c[9] < 0 ? null : c[9] });
  }
  if (msg.f !== undefined) {
    const f = msg.f;
    if (!Array.isArray(f)) return false;
    for (const l of f) {
      // [place, armure, casque, kit, argent, principale, secondaire, explosive, fumigène, aveuglante, tués, morts]
      if (!Array.isArray(l) || l.length !== 12 || !entier(l[0], 0, SIEGES - 1)) return false;
      const s = etat.soldats[l[0]], [, armure, casque, kit, argent, a1, a2, ge, gf, ga, tues, morts] = l as number[];
      if (![armure, casque, kit, argent, ge, gf, ga, tues, morts].every(v => fini(v, 0, 1e6))) return false;
      s.armure = armure; s.casque = !!casque; s.kit = !!kit; s.argent = argent; s.principale = armeLue(a1); s.secondaire = armeLue(a2);
      s.grenades.explosive = ge; s.grenades.fumigene = gf; s.grenades.aveuglante = ga; s.tues = tues; s.morts = morts;
    }
  }
  if (msg.g !== undefined) {
    const g = lignes(msg.g, 32, 6);
    if (!g) return false;
    etat.grenades.length = 0;
    for (const [num, genre, lanceur, x, y, z] of g) etat.grenades.push({ num, genre: objet(genre) as 'explosive', lanceur, x: x / 100, y: y / 100, z: z / 100, vx: 0, vy: 0, vz: 0, meche: 1 });
  }
  if (msg.u !== undefined) {
    const u = lignes(msg.u, 32, 6);
    if (!u) return false;
    etat.fumees.length = 0;
    for (const [num, x, y, z, rayon, restant] of u) etat.fumees.push({ num, x: x / 100, y: y / 100, z: z / 100, rayon: rayon / 100, restant });
  }
  if (msg.a !== undefined) {
    const a = lignes(msg.a, ARMES_SOL_MAX, 5);
    if (!a) return false;
    etat.armesSol.length = 0;
    for (const [num, arme, x, y, z] of a) { const lue = armeLue(arme); if (lue) etat.armesSol.push({ num, arme: lue, x: x / 100, y: y / 100, z: z / 100 }); }
  }
  return true;
}
