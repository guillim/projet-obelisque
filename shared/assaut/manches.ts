// L'Assaut des Invalides (T1432) : phases d'une manche, charge (pose, désamorçage, explosion), argent, mi-temps et fin.
import { blesser, neuve } from './armement';
import { ARGENT, CHARGE, DUREES } from './armes';
import { DEPARTS, SITES, dansRect } from './carte';
import { HAUT_DEBOUT } from './collision';
import { entier } from './alea';
import { DT, type Jeu, dist2 } from './jeu';
import type { Camp, Commande, NomSite, RaisonFin, Soldat } from './types';

export interface Regles { manches: number; miTemps: number }

export const siteDe = (x: number, y: number): NomSite | null => dansRect(SITES.A, x, y) ? 'A' : dansRect(SITES.B, x, y) ? 'B' : null;
export const campDe = (jeu: Jeu, equipe: 0 | 1): Camp => jeu.etat.attaquants === equipe ? 'attaque' : 'defense';

function renaitre(jeu: Jeu, s: Soldat, place: number) {
  const survivant = s.vivant;
  const d = DEPARTS[s.camp][place % DEPARTS[s.camp].length];
  s.x = d.x; s.y = d.y; s.z = 0; s.vx = s.vy = s.vz = 0; s.yaw = d.yaw; s.pitch = 0;
  s.accroupi = false; s.hauteur = HAUT_DEBOUT; s.auSol = true;
  s.vivant = true; s.pv = 100; s.porteCharge = false; s.vise = false; s.recharge = 0; s.aveugle = 0;
  s.reculYaw = s.reculPitch = 0;
  if (!survivant || !s.secondaire) s.secondaire = neuve('pistolet');
  // Les survivants gardent leurs armes, rechargées.
  if (s.principale) s.principale = neuve(s.principale.id);
  s.secondaire = neuve(s.secondaire.id);
  s.enMain = s.principale?.id ?? s.secondaire.id;
  const q = jeu.internes[s.id];
  q.cadence = q.sortie = q.coups = q.foulee = q.sansRamasser = 0; q.depuisTir = 9;
}

export function nouvelleManche(jeu: Jeu) {
  const { etat } = jeu;
  etat.manche++;
  etat.phase = 'achat'; etat.restant = DUREES.achat;
  etat.grenades.length = 0; etat.fumees.length = 0; etat.armesSol.length = 0;
  let a = 0, d = 0;
  for (const s of etat.soldats) {
    s.camp = campDe(jeu, s.equipe);
    renaitre(jeu, s, s.camp === 'attaque' ? a++ : d++);
  }
  const c = etat.charge;
  c.etat = 'absente'; c.porteur = null; c.site = null; c.restant = 0; c.progression = 0; c.duree = 0; c.desamorceur = null;
  let n = 0;
  for (const s of etat.soldats) if (s.camp === 'attaque') n++;
  let k = entier(jeu.alea, n);
  for (const s of etat.soldats) {
    if (s.camp !== 'attaque' || k-- !== 0) continue;
    s.porteCharge = true;
    c.etat = 'portee'; c.porteur = s.id; c.x = s.x; c.y = s.y; c.z = s.z;
  }
  jeu.evenements.push({ type: 'debutManche', manche: etat.manche });
}

function miTemps(jeu: Jeu) {
  const { etat } = jeu;
  etat.attaquants = etat.attaquants === 0 ? 1 : 0;
  jeu.pertes[0] = jeu.pertes[1] = 0;
  for (const s of etat.soldats) {
    s.argent = ARGENT.depart; s.armure = 0; s.casque = false; s.kit = false; s.principale = null; s.secondaire = null;
    s.grenades.explosive = s.grenades.fumigene = s.grenades.aveuglante = 0;
    s.vivant = false;
  }
  jeu.evenements.push({ type: 'miTemps' });
}

function finir(jeu: Jeu, camp: Camp, raison: RaisonFin) {
  const { etat } = jeu;
  const vainqueur = camp === 'attaque' ? etat.attaquants : etat.attaquants === 0 ? 1 : 0, perdant = vainqueur === 0 ? 1 : 0;
  etat.score[vainqueur]++;
  jeu.pertes[vainqueur] = 0;
  const lot = Math.min(ARGENT.defaiteMax, ARGENT.defaite + ARGENT.serie * jeu.pertes[perdant]++);
  for (const s of etat.soldats) s.argent = Math.min(ARGENT.max, s.argent + (s.equipe === vainqueur ? ARGENT.victoire : lot));
  etat.phase = 'finManche'; etat.restant = DUREES.finManche;
  etat.charge.desamorceur = null; etat.charge.duree = 0;
  jeu.evenements.push({ type: 'finManche', vainqueur, camp, raison });
}

const proche = (jeu: Jeu, s: Soldat) => {
  const c = jeu.etat.charge;
  return dist2(s.x, s.y, c.x, c.y) < CHARGE.portee * CHARGE.portee && Math.abs(s.z - c.z) < 1.2 && s.auSol;
};
/** Ce soldat est-il occupé à poser ou désamorcer avec cette commande ? Il ne bouge ni ne tire alors. */
export function occupe(jeu: Jeu, s: Soldat, q: Commande): boolean {
  if (!q.utiliser || !s.vivant) return false;
  const c = jeu.etat.charge, p = jeu.etat.phase;
  if (p === 'action') return c.porteur === s.id && s.auSol && siteDe(s.x, s.y) !== null;
  return p === 'posee' && s.camp === 'defense' && (c.desamorceur === null || c.desamorceur === s.id) && proche(jeu, s);
}

// Pose et désamorçage ; `occupes` : ids qui tiennent « utiliser » au bon endroit.
function ouvrage(jeu: Jeu, occupes: readonly boolean[]) {
  const { etat } = jeu, c = etat.charge;
  if (etat.phase === 'action') {
    const s = c.porteur === null ? null : etat.soldats[c.porteur];
    if (!s) return;
    c.x = s.x; c.y = s.y; c.z = s.z;
    const site = siteDe(s.x, s.y);
    if (!occupes[s.id] || !site) { c.progression = 0; c.duree = 0; return; }
    if (c.duree === 0) { c.duree = DUREES.pose; c.progression = 0; jeu.evenements.push({ type: 'pose', soldat: s.id, site }); }
    c.progression += DT;
    if (c.progression < c.duree - 1e-9) return;
    c.etat = 'posee'; c.site = site; c.porteur = null; c.progression = 0; c.duree = 0; c.restant = DUREES.charge;
    s.porteCharge = false; s.argent = Math.min(ARGENT.max, s.argent + ARGENT.pose);
    etat.phase = 'posee'; etat.restant = DUREES.charge;
    jeu.evenements.push({ type: 'poseFin', soldat: s.id, site, x: c.x, y: c.y, z: c.z });
  } else if (etat.phase === 'posee') {
    let s = c.desamorceur === null ? null : etat.soldats[c.desamorceur];
    if (s && !occupes[s.id]) { c.desamorceur = null; c.progression = 0; c.duree = 0; s = null; }
    if (!s) {
      for (const v of etat.soldats) if (occupes[v.id] && v.camp === 'defense') { s = v; break; }
      if (!s) return;
      c.desamorceur = s.id; c.progression = 0; c.duree = s.kit ? DUREES.desamorcageKit : DUREES.desamorcage;
      jeu.evenements.push({ type: 'desamorcage', soldat: s.id });
    }
    c.progression += DT;
    if (c.progression < c.duree - 1e-9) return;
    c.etat = 'desamorcee';
    jeu.evenements.push({ type: 'desamorcageFin', soldat: s.id });
    finir(jeu, 'defense', 'desamorcage');
  }
}

function sauter(jeu: Jeu) {
  const { etat } = jeu, c = etat.charge;
  c.etat = 'explosee'; c.restant = 0;
  jeu.evenements.push({ type: 'explosion', source: 'charge', x: c.x, y: c.y, z: c.z });
  finir(jeu, 'attaque', 'explosion');
  for (const s of etat.soldats) {
    const d = Math.sqrt(dist2(s.x, s.y, c.x, c.y) + (s.z - c.z) * (s.z - c.z));
    if (s.vivant && d < CHARGE.rayon) blesser(jeu, s, CHARGE.degats * (1 - d / CHARGE.rayon), 0.6, 'torse', null, 'charge');
  }
}

/** Horloge et fins de manche pour un pas, après les gestes des soldats. */
export function arbitrer(jeu: Jeu, regles: Regles, occupes: readonly boolean[]) {
  const { etat } = jeu, c = etat.charge;
  if (etat.phase === 'finPartie') return;
  etat.restant = Math.max(0, etat.restant - DT);
  if (etat.phase === 'achat') {
    if (etat.restant <= 1e-9) { etat.phase = 'action'; etat.restant = DUREES.manche; }
    return;
  }
  if (etat.phase === 'finManche') {
    if (etat.restant > 1e-9) return;
    const [x, y] = etat.score;
    if (x >= regles.manches || y >= regles.manches || etat.manche >= 2 * regles.miTemps) {
      etat.vainqueur = x > y ? 0 : y > x ? 1 : 'nul';
      etat.phase = 'finPartie'; etat.restant = 0;
      jeu.evenements.push({ type: 'finPartie', vainqueur: etat.vainqueur });
      return;
    }
    if (etat.manche === regles.miTemps) miTemps(jeu);
    nouvelleManche(jeu);
    return;
  }
  ouvrage(jeu, occupes);
  // La phase a pu changer pendant l'ouvrage.
  const phase = etat.phase as string;
  if (phase === 'finManche') return;
  let attaque = 0, defense = 0;
  for (const s of etat.soldats) if (s.vivant) { if (s.camp === 'attaque') attaque++; else defense++; }
  if (phase === 'posee') {
    c.restant = Math.max(0, c.restant - DT); etat.restant = c.restant;
    if (c.restant <= 1e-9) sauter(jeu);
    else if (defense === 0) finir(jeu, 'attaque', 'elimination');
    return;
  }
  if (attaque === 0) finir(jeu, 'defense', 'elimination');
  else if (defense === 0) finir(jeu, 'attaque', 'elimination');
  else if (etat.restant <= 1e-9) finir(jeu, 'defense', 'temps');
}
