// La partie jouée sur le serveur (T1436), vue par le téléphone : il déplace son soldat tout de suite (mêmes collisions), montre ses
// propres coups sans attendre, dessine les autres environ 120 ms en retard et prend du serveur tout le reste (dégâts, morts, argent,
// manches). Messages : shared/assaut/enligne.ts.
import * as det from '@shared/maths';
import { net, sendAs } from '../../net';
import { ARMES } from '@shared/assaut/armes';
import { manier } from '@shared/assaut/armement';
import { chevauche, HAUT_ACCROUPI, HAUT_DEBOUT, mondeAssaut, piloter } from '@shared/assaut/collision';
import { ASSAUT_PROTO, ecrireEntree, ENVOI, F_ACCROUPI, F_AU_SOL, F_BOT, F_CHARGE, F_RECHARGE, F_VISE, F_VIVANT, lireEtat, lireEvenement, lirePositions, OBJETS, P_ACCROUPI, P_MARCHE, P_UTILISE, P_VISE, RETARD, SIEGES, soldatVide, type Coup, type Demande, type Vu } from '@shared/assaut/enligne';
import { creerInterne, DT, type Jeu } from '@shared/assaut/jeu';
import { occupe } from '@shared/assaut/manches';
import { lecteurAssaut } from '@shared/assaut/trame';
import { commandeVide, type Commande, type EtatPartie, type Evenement, type Niveau, type ObjetId, type Soldat } from '@shared/assaut/types';
import type { SourcePartie } from './source';

export interface SourceEnLigne extends SourcePartie {
  /** La liaison ou la place est perdue : à l'appelant de reprendre la partie seul. */
  readonly perdue: boolean;
  /** Perdue parce que le plafond de trafic du jour est atteint. */
  readonly quota: boolean;
  /** Ma place est prise, mais le bot joue la manche en cours. */
  readonly attente: boolean;
  quitter(): void;
}
export type Refus = 'complet' | 'version' | 'silence' | 'quota';

/** Combien sont en ligne (null : on ne sait pas encore), et si le serveur tient le mode. */
export const salon = { nombre: null as number | null, get ouvert(): boolean { return net.online && net.assaut >= ASSAUT_PROTO; } };
let demande = 0;
// T1463 : l'état en trames binaires, abandonné (JSON) jusqu'au rechargement si une trame arrive fausse
let binaire = true;
/** Redemande le nombre, au plus toutes les trois secondes. */
export function compter(now: number): void {
  if (!salon.ouvert) { salon.nombre = null; return; }
  if (now - demande < 3000) return;
  demande = now;
  net.onAs = m => { if (m.e === 'combien') salon.nombre = Number(m.n) || 0; };
  sendAs({ t: 'as', a: 'combien' });
}

/** Demande une place ; rappelle avec la source, ou la raison du refus. Rend de quoi abandonner la demande. */
export function rejoindre(niveau: Niveau, fait: (s: SourceEnLigne | null, pourquoi?: Refus) => void): () => void {
  let fini = false;
  const fin = (s: SourceEnLigne | null, pourquoi?: Refus): void => { if (fini) return; fini = true; clearTimeout(delai); fait(s, pourquoi); };
  const abandon = (): void => { fini = true; clearTimeout(delai); net.onAs = () => { /* plus personne n'écoute */ }; sendAs({ t: 'as', a: 'sort' }); };
  const delai = setTimeout(() => { abandon(); fait(null, 'silence'); }, 8000);
  net.onAsTrame = () => { /* rien avant la bienvenue */ };
  net.onAs = m => {
    if (m.e === 'non') fin(null, m.why === 'complet' || m.why === 'quota' ? m.why : 'version');
    else if (m.e === 'bienvenue') { const s = partieEnLigne(m); fin(s, s ? undefined : 'version'); }
  };
  sendAs({ t: 'as', a: 'entre', p: ASSAUT_PROTO, niv: niveau, ...(binaire && { b: 1 }) });
  return abandon;
}

const etatVide = (): EtatPartie => ({
  pas: 0, phase: 'achat', restant: 0, manche: 1, score: [0, 0], attaquants: 0, vainqueur: null, soldats: Array.from({ length: SIEGES }, (_, i) => soldatVide(i)),
  charge: { etat: 'absente', porteur: null, x: 0, y: 0, z: 0, site: null, restant: 0, progression: 0, duree: 0, desamorceur: null }, grenades: [], fumees: [], armesSol: [],
});

interface Echantillon { n: number; v: Vu }
const NE_PRET = 30;
// événements des autres qui attendent l'instant affiché
const DIFFERES: ReadonlySet<Evenement['type']> = new Set(['tir', 'impact', 'pas', 'atterrissage', 'mort', 'rechargement', 'grenade']);

/** La source faite d'un message `bienvenue` ; null s'il est mal formé. */
export function partieEnLigne(bienvenue: Record<string, unknown>): SourceEnLigne | null {
  const moi = bienvenue.s as number;
  if (!Number.isInteger(moi) || moi < 0 || moi >= SIEGES) return null;
  const etat = etatVide(), s = etat.soldats[moi], monde = mondeAssaut(), liaison = net.liaisons;
  const pistes: Echantillon[][] = etat.soldats.map(() => []);
  const attendus: Evenement[] = [], retardes: { e: Evenement; n: number }[] = [], sortie: Evenement[] = [];
  // de quoi jouer mon arme sans attendre : les règles du serveur, sur mon seul soldat
  const interne = creerInterne();
  const seul: EtatPartie = { ...etatVide(), soldats: [s] };
  const jeu: Jeu = { monde, etat: seul, evenements: [], alea: { a: Date.now() | 0 }, internes: [], num: 1, pertes: [0, 0] };
  jeu.internes[moi] = interne;
  const serveur = { principale: s.principale, secondaire: s.secondaire, enMain: s.enMain as ObjetId };
  let epoque = 0, attente = false, perdue = false, quota = false, dernier = 0, age = 0, h = 0, calme = NE_PRET, muet = 0, mesImpacts = false, envoi = 0, fige = commandeVide();
  const coups: Coup[] = [], demandes: Demande[] = [];

  function recevoir(m: Record<string, unknown>): boolean {
    const vus = lirePositions(m.p), moiS = m.moi, n = m.n;
    if (!vus || !Array.isArray(moiS) || moiS.length !== 3 || !moiS.every(Number.isFinite) || !Number.isInteger(n)) return false;
    // mes armes telles que je les ai jouées, avant que le message les récrive
    const miennes = { principale: s.principale, secondaire: s.secondaire };
    if (!lireEtat(m, etat)) return false;
    if (m.e === 'bienvenue') { pistes.forEach(p => { p.length = 0; }); retardes.length = 0; h = (n as number) - RETARD; epoque = 0; }
    dernier = n as number; age = 0; muet = 0; etat.pas = dernier;
    serveur.principale = s.principale && { ...s.principale }; serveur.secondaire = s.secondaire && { ...s.secondaire };
    // tant que je tire ou recharge, mon compte prime : celui du serveur a un aller-retour de retard
    if (calme < NE_PRET) for (const k of ['principale', 'secondaire'] as const) if (miennes[k] && s[k] && miennes[k]!.id === s[k]!.id) s[k] = miennes[k];
    const avaitAttente = attente;
    attente = !!moiS[1];
    vus.forEach((v, i) => {
      const q = etat.soldats[i], drapeaux = v[5];
      q.camp = q.equipe === etat.attaquants ? 'attaque' : 'defense';
      q.bot = !!(drapeaux & F_BOT); q.porteCharge = !!(drapeaux & F_CHARGE);
      if (i !== moi) { pistes[i].push({ n: dernier, v }); if (pistes[i].length > 30) pistes[i].shift(); q.pv = v[7]; q.enMain = OBJETS[v[6]] as ObjetId ?? 'couteau'; }
    });
    const v = vus[moi];
    serveur.enMain = OBJETS[v[6]] as ObjetId ?? 'couteau';
    s.aveugle = moiS[2] / 100; s.bot = false;
    const vivant = !attente && !!(v[5] & F_VIVANT);
    s.vivant = vivant; s.pv = vivant ? v[7] : 0;
    // le serveur impose ma position (nouvelle manche, place prise, déplacement refusé)
    if (moiS[0] !== epoque || avaitAttente !== attente) {
      epoque = moiS[0]; calme = NE_PRET;
      s.x = v[0]; s.y = v[1]; s.z = v[2]; s.yaw = v[3]; s.pitch = v[4]; s.vx = s.vy = s.vz = 0; s.accroupi = !!(v[5] & F_ACCROUPI); s.hauteur = s.accroupi ? HAUT_ACCROUPI : HAUT_DEBOUT;
      s.recharge = 0; s.auSol = true; coups.length = 0;
    }
    if (Array.isArray(m.v)) for (const l of m.v.slice(0, 400)) {
      const e = lireEvenement(l);
      if (!e) continue;
      // mes coups et mon rechargement sont déjà montrés
      if (e.type === 'tir') { mesImpacts = e.tireur === moi; if (mesImpacts) continue; } else if (e.type === 'impact') { if (mesImpacts) continue; } else mesImpacts = false;
      if (e.type === 'rechargement' && e.soldat === moi) continue;
      const aMoi = (e.type === 'mort' && e.victime === moi) || (e.type === 'atterrissage' && e.soldat === moi) || (e.type === 'pas' && e.soldat === moi);
      if (DIFFERES.has(e.type) && !aMoi) retardes.push({ e, n: dernier }); else attendus.push(e);
      if (attendus.length > 200) attendus.shift();
    }
    return true;
  }
  if (!recevoir(bienvenue)) return null;
  // la manche en cours s'annonce comme en partie seule : regard, achats
  attendus.push({ type: 'debutManche', manche: etat.manche });
  net.onAs = m => {
    if (m.e === 's' || m.e === 'bienvenue') { recevoir(m); if (m.e === 'bienvenue') attendus.push({ type: 'debutManche', manche: etat.manche }); }
    else if (m.e === 'sorti') { perdue = true; quota = m.why === 'quota'; }
  };
  const lit = lecteurAssaut();
  net.onAsTrame = t => {
    if (perdue) return;
    const m = lit(t);
    if (m) recevoir(m as unknown as Record<string, unknown>);
    else { binaire = false; perdue = true; sendAs({ t: 'as', a: 'sort' }); }
  };

  function autres(): void {
    for (let i = 0; i < SIEGES; i++) {
      const l = pistes[i];
      if (i === moi || !l.length) continue;
      while (l.length > 2 && l[1].n <= h) l.shift();
      const a = l[0], b = l[1] ?? a, f = b.n > a.n ? Math.max(0, Math.min(1, (h - a.n) / (b.n - a.n))) : 0;
      const q = etat.soldats[i], va = a.v, vb = b.v, saut = Math.abs(vb[0] - va[0]) + Math.abs(vb[1] - va[1]) > 3, k = saut ? (f < 1 ? 0 : 1) : f;
      const v = k < 1 ? va : vb, tour = Math.atan2(Math.sin(vb[3] - va[3]), Math.cos(vb[3] - va[3]));
      q.x = va[0] + (vb[0] - va[0]) * k; q.y = va[1] + (vb[1] - va[1]) * k; q.z = va[2] + (vb[2] - va[2]) * k;
      q.yaw = va[3] + tour * k; q.pitch = va[4] + (vb[4] - va[4]) * k;
      const vite = !saut && b.n > a.n && f < 1 ? 1 / ((b.n - a.n) * DT) : 0;
      q.vx = (vb[0] - va[0]) * vite; q.vy = (vb[1] - va[1]) * vite; q.vz = (vb[2] - va[2]) * vite;
      q.vivant = !!(v[5] & F_VIVANT); q.accroupi = !!(v[5] & F_ACCROUPI); q.hauteur = q.accroupi ? HAUT_ACCROUPI : HAUT_DEBOUT;
      q.auSol = !!(v[5] & F_AU_SOL); q.vise = !!(v[5] & F_VISE); q.recharge = v[5] & F_RECHARGE ? 1 : 0;
    }
  }

  // deux corps ne se superposent pas : je recule de moi-même, jamais dans une boîte
  function ecarter(q: Soldat): void {
    if (etat.phase === 'achat') return;
    for (const a of etat.soldats) {
      if (a === q || !a.vivant || Math.abs(a.z - q.z) > 1.3) continue;
      const dx = q.x - a.x, dy = q.y - a.y, d = det.hypot(dx, dy);
      if (d >= 0.7 || d < 1e-3) continue;
      const k = Math.min(0.04, (0.7 - d) / 2) / d, ex = (dx - dy * 0.6) * k, ey = (dy + dx * 0.6) * k;
      if (!chevauche(monde, q.x + ex, q.y + ey, q.z, q.hauteur)) { q.x += ex; q.y += ey; }
    }
  }

  function jouer(c: Commande): void {
    const ouvre = occupe({ ...jeu, etat }, s, c);
    s.yaw = c.yaw; s.pitch = Math.max(-1.5, Math.min(1.5, c.pitch));
    if (s.vivant) {
      const arrete = etat.phase === 'achat' || ouvre;
      const allure = s.enMain in ARMES ? ARMES[s.enMain as keyof typeof ARMES].allure : 0.98;
      if (arrete) { s.vx = s.vy = 0; fige.yaw = c.yaw; fige.accroupi = c.accroupi; }
      piloter(monde, s, arrete ? fige : c, DT, allure);
      ecarter(s);
    }
    // l'arme
    seul.phase = etat.phase;
    const avant = interne.cadence;
    jeu.evenements.length = 0;
    if (s.vivant) manier(jeu, s, { ...c, achat: null, grenade: null, lacher: false }, ouvre);
    if (interne.cadence > avant + 1e-9) { calme = 0; coups.push([c.yaw, c.pitch, Math.max(0, Math.round(h))]); }
    else if (s.recharge > 0 || c.arme || c.achat) calme = 0;
    else calme++;
    // au calme, les comptes du serveur reprennent
    if (calme >= NE_PRET) {
      for (const k of ['principale', 'secondaire'] as const) {
        const a = serveur[k], b = s[k];
        if (a?.id !== b?.id || a?.chargeur !== b?.chargeur || a?.reserve !== b?.reserve) s[k] = a && { ...a };
      }
      s.enMain = serveur.enMain;
    }
    if (c.achat) demandes.push({ achat: c.achat });
    if (c.arme) demandes.push({ arme: c.arme });
    if (c.grenade) demandes.push({ grenade: c.grenade });
    if (c.recharger) demandes.push({ recharger: true });
    if (c.lacher) demandes.push({ lacher: true });
    if (c.grenade) calme = 0;
  }

  return {
    etat, moi, evenements: sortie,
    get quota() { return quota; },
    get perdue() { return perdue || !net.online || net.liaisons !== liaison || muet > 300; },
    get attente() { return attente; },
    quitter() { net.onAs = net.onAsTrame = () => { /* partie quittée */ }; sendAs({ t: 'as', a: 'sort' }); },
    pas(c) {
      sortie.length = 0; muet++;
      // l'instant affiché : RETARD pas derrière le serveur, rattrapé en douceur
      const cible = dernier + Math.min(++age, 12) - RETARD;
      h += 1;
      h = Math.abs(cible - h) > 30 ? cible : h + (cible - h) * 0.05;
      autres();
      jouer(c);
      sortie.push(...attendus.splice(0));
      while (retardes.length && retardes[0].n <= h) sortie.push(retardes.shift()!.e);
      sortie.push(...jeu.evenements);
      if (++envoi >= ENVOI) {
        envoi = 0;
        sendAs(ecrireEntree({
          g: epoque, x: s.x, y: s.y, z: s.z, yaw: c.yaw, pitch: s.pitch,
          posture: (c.accroupi ? P_ACCROUPI : 0) | (c.viser ? P_VISE : 0) | (c.utiliser ? P_UTILISE : 0) | (c.marche ? P_MARCHE : 0),
          coups: coups.splice(0).slice(-6), demandes: demandes.splice(0, 6),
        }));
      }
    },
  };
}
