// L'Assaut des Invalides (T1432) : ce que voit un bot, comment il vise, tire et bouge au contact.
import { type Alea, entre, tirer } from './alea';
import { tenue } from './armement';
import { ARMES, SECONDAIRES } from './armes';
import type { Cerveau, Connu, FicheNiveau } from './bots-cerveau';
import { DT, type Jeu, dist2, ennemis } from './jeu';
import { voit, yeux } from './tir';
import { atan2, cos } from '../maths';
import type { Commande, Soldat, Vec3 } from './types';

export const ecart = (a: number) => { let d = a % 6.283185307179586; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; return d; };
const borne = (v: number, m: number) => v > m ? m : v < -m ? -m : v;
const o: Vec3 = { x: 0, y: 0, z: 0 }, t: Vec3 = { x: 0, y: 0, z: 0 };

/** Regards à 10 Hz, un adversaire à la fois : champ de vision, murs, fumées, éblouissement. Met à jour le savoir de l'équipe. */
export function percevoir(jeu: Jeu, n: FicheNiveau, s: Soldat, b: Cerveau, connus: Connu[]) {
  const { etat, monde } = jeu, pas = etat.pas;
  for (let j = 0; j < etat.soldats.length; j++) {
    const c = etat.soldats[j];
    if (!ennemis(s, c)) continue;
    if (!c.vivant) { b.depuis[j] = -1; b.vuA[j] = -100000; continue; }
    if ((pas + s.id + j) % 6 !== 0) continue;
    let vu = false;
    const dx = c.x - s.x, dy = c.y - s.y, d2 = dx * dx + dy * dy;
    if (s.aveugle < 0.7 && d2 < 85 * 85 && (d2 < 6 || Math.abs(ecart(atan2(dy, dx) - b.yaw)) < n.champ)) {
      yeux(s, o); yeux(c, t);
      vu = voit(monde, etat.fumees, o, t);
      if (!vu) { t.z = c.z + c.hauteur * 0.6; vu = voit(monde, etat.fumees, o, t); }
    }
    if (vu) {
      if (b.depuis[j] < 0) b.depuis[j] = pas - b.vuA[j] < 120 ? pas - Math.round(n.reaction * 36) : pas;
      b.vuA[j] = pas; b.vx[j] = c.x; b.vy[j] = c.y; b.vz[j] = c.z;
      const k = connus[j];
      k.x = c.x; k.y = c.y; k.a = pas;
    } else b.depuis[j] = -1;
  }
}

/** Adversaire en vue le plus proche (l'actuel a la préférence), −1 sinon. */
export function choisirCible(jeu: Jeu, s: Soldat, b: Cerveau): number {
  let mieux = -1, score = Infinity;
  for (let j = 0; j < jeu.etat.soldats.length; j++) {
    const c = jeu.etat.soldats[j];
    if (!c.vivant || !ennemis(s, c) || b.depuis[j] < 0) continue;
    const d = Math.sqrt(dist2(s.x, s.y, c.x, c.y)) - (j === b.cible ? 5 : 0);
    if (d < score) { score = d; mieux = j; }
  }
  return mieux;
}

const posture = (s: Soldat) => s.vx * s.vx + s.vy * s.vy < 1 ? (s.camp === 'defense' ? 0.35 : 0.7) : 1.35;

/** Nouvelle cible : l'erreur de départ dépasse du côté où l'on tourne. */
export function accrocher(alea: Alea, n: FicheNiveau, s: Soldat, b: Cerveau, c: Soldat) {
  const tour = ecart(atan2(c.y - s.y, c.x - s.x) - b.yaw);
  // Qui tient un angle, immobile, est déjà presque en joue (le défenseur surtout, sans quoi l'attaque groupée l'emporte) ; qui court découvre.
  const pose = posture(s);
  b.errY = (tour >= 0 ? 1 : -1) * n.erreur0 * entre(alea, 0.4, 1.2) * pose;
  b.errP = n.erreur0 * entre(alea, -0.5, 0.5) * pose;
  b.tete = tirer(alea) < n.tete;
  b.accroupi = tirer(alea) < 0.4 * n.ruse;
  b.pause = 0;
  b.lenteur = pose;
}

/** Tourne le regard vers (yaw, pitch) avec la nervosité et la vitesse du niveau. */
export function regarder(n: FicheNiveau, b: Cerveau, yaw: number, pitch: number, mou = 1) {
  const k = Math.min(1, n.suivi * mou * DT), m = n.tourne * mou * DT;
  b.yaw = ecart(b.yaw + borne(ecart(yaw - b.yaw) * k, m));
  b.pitch += borne((pitch - b.pitch) * k, m);
}

/** Vise la cible, presse la détente et choisit les pas de côté ; écrit dans `q` (la marche en repère monde dans `q.avant/cote` après). */
export function combattre(jeu: Jeu, n: FicheNiveau, s: Soldat, b: Cerveau, c: Soldat, q: Commande, marche: { x: number; y: number }) {
  const r = jeu.alea, pas = jeu.etat.pas;
  const dx = c.x - s.x, dy = c.y - s.y, d = Math.sqrt(dx * dx + dy * dy);
  const vise = c.z + (b.tete ? c.hauteur - 0.16 : c.hauteur * 0.66);
  const yaw = atan2(dy, dx), pitch = atan2(vise - (s.z + s.hauteur - 0.15), Math.max(0.1, d));
  // L'erreur se corrige, avec un tremblement renouvelé quatre fois par seconde.
  const k = 1 - Math.min(0.5, n.corrige * DT);
  b.errY *= k; b.errP *= k;
  if ((pas + s.id * 7) % 15 === 0) {
    const gene = 1 + (s.aveugle > 0 ? 6 : 0) + (c.vx * c.vx + c.vy * c.vy > 4 ? 0.5 : 0);
    b.errY += n.erreur * gene * entre(r, -1.4, 1.4); b.errP += n.erreur * gene * entre(r, -0.9, 0.9);
  }
  regarder(n, b, yaw + b.errY, pitch + b.errP);
  // Main sur la meilleure arme chargée.
  const p = s.principale, sec = s.secondaire;
  const voulu = p && (p.chargeur > 0 || (p.reserve > 0 && d > 20)) ? p.id : sec && (sec.chargeur > 0 || sec.reserve > 0) ? sec.id : p && p.reserve > 0 ? p.id : 'couteau';
  if (s.enMain !== voulu) q.arme = voulu;
  const a = tenue(s), id = a?.id;
  const f = ARMES[id ?? 'couteau'];
  const pret = pas - b.depuis[c.id] >= n.reaction * 60 * b.lenteur;
  b.pause -= DT;
  const tol = Math.max(n.erreur * 1.7, (id === 'pompe' ? 0.6 : 0.35) / Math.max(1, d));
  const pointe = Math.abs(ecart(yaw - b.yaw)) < tol && Math.abs(pitch - b.pitch) < tol * 1.5;
  const coups = jeu.internes[s.id].coups;
  let tire = false;
  if (pret && pointe && d < f.portee) {
    if (!a) tire = true;
    else if (f.auto) {
      const longueur = d < 10 ? 25 : d < 24 ? n.rafale : Math.max(2, n.rafale - 3);
      if (b.gachette && coups >= longueur) b.pause = n.pause * entre(r, 0.7, 1.3);
      tire = b.pause <= 0;
    } else if (b.pause <= 0 && !b.gachette) {
      tire = true;
      b.pause = f.cadence * n.semi * entre(r, 0.9, 1.3) * (d > 20 && id !== 'precision' ? 1.3 : 1);
    }
  }
  b.gachette = tire;
  q.tir = tire;
  q.viser = !!a && d > 15 && (id === 'precision' || n.ruse > 0.8);
  // Lunette : pas de coup avant d'avoir visé.
  if (id === 'precision' && !s.vise) q.tir = b.gachette = false;
  // Le recul se compense en tirant vers le bas.
  q.yaw = b.yaw - s.reculYaw * n.compense;
  q.pitch = b.pitch - s.reculPitch * n.compense;

  // Les pieds : immobile pour être précis de loin, pas de côté entre les rafales et de près.
  b.coteT -= DT;
  if (b.coteT <= 0) { b.cote = b.cote > 0 ? -1 : 1; b.coteT = entre(r, 0.25, 0.7); }
  const court = id === 'pompe' || id === 'pm';
  marche.x = marche.y = 0;
  if (!a || (court && d > (id === 'pompe' ? 8 : 16))) { marche.x = dx / Math.max(0.1, d); marche.y = dy / Math.max(0.1, d); }
  else if (n.ruse > 0 && (d < 9 || (pret && b.pause > 0.12 && id !== 'precision'))) {
    const s1 = b.cote * n.ruse;
    marche.x = -dy / Math.max(0.1, d) * s1; marche.y = dx / Math.max(0.1, d) * s1;
  }
  q.accroupi = b.accroupi && d > 9 && d < 32 && pret;
}

/** Faut-il se mettre à l'abri ? (chargeur vide, ou blessé) */
export function replier(n: FicheNiveau, s: Soldat): boolean {
  if (n.ruse === 0) return false;
  const a = tenue(s);
  const vide = !!a && a.chargeur === 0 && !(SECONDAIRES.has(a.id) ? false : s.secondaire && s.secondaire.chargeur > 0);
  return vide || s.recharge > 0.6 || (s.pv < 30 && cos(s.id + s.morts) > 0);
}
