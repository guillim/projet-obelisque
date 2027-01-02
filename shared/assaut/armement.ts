// L'Assaut des Invalides (T1432) : ce qu'un soldat fait de ses objets (achat, prise en main, tir, rechargement, lancer,
// ramassage) et les blessures.
import { ARMES_SOL_MAX, ARMES, ECLAIR, EXPLOSIVE, FUMEE, GRENADES, SECONDAIRES, SORTIE_ARME, ZONE_DEGATS, ARGENT, prixArticle } from './armes';
import { ACHAT, dansRect } from './carte';
import { chevauche, creerImpact, rayon, support } from './collision';
import { lancer, voler } from './grenades';
import { DT, type Jeu, dist2, ennemis } from './jeu';
import { type Touche, apresMinces, cone, direction, disperser, minces, reculCoup, toucher, voit, yeux } from './tir';
import { atan2, cos, exp, sin } from '../maths';
import type { ArmeId, ArmePortee, ArticleId, Commande, GrenadeId, GrenadeVol, ObjetId, Soldat, Vec3, ZoneCorps } from './types';

const estGrenade = (o: ObjetId): o is GrenadeId => o === 'explosive' || o === 'fumigene' || o === 'aveuglante';
export const neuve = (id: ArmeId): ArmePortee => ({ id, chargeur: ARMES[id].chargeur, reserve: ARMES[id].reserve });

/** Arme à feu tenue, ou null (couteau, grenade). */
export function tenue(s: Soldat): ArmePortee | null {
  if (s.principale && s.enMain === s.principale.id) return s.principale;
  if (s.secondaire && s.enMain === s.secondaire.id) return s.secondaire;
  return null;
}
export const meilleure = (s: Soldat): ObjetId => s.principale?.id ?? s.secondaire?.id ?? 'couteau';

function prendreEnMain(jeu: Jeu, s: Soldat, o: ObjetId) {
  if (s.enMain === o) return;
  if (estGrenade(o) ? s.grenades[o] < 1 : o !== 'couteau' && s.principale?.id !== o && s.secondaire?.id !== o) return;
  s.enMain = o; s.recharge = 0; s.vise = false;
  const q = jeu.internes[s.id];
  q.sortie = SORTIE_ARME; q.coups = 0;
}

/** L'article peut-il être acheté maintenant ? (phase, zone, camp, argent, place) */
export function achatPossible(jeu: Jeu, s: Soldat, q: ArticleId): boolean {
  if (jeu.etat.phase !== 'achat' || !s.vivant || !dansRect(ACHAT[s.camp], s.x, s.y) || s.argent < prixArticle(q)) return false;
  if (q === 'armure') return s.armure < 100;
  if (q === 'casque') return !s.casque && s.armure > 0;
  if (q === 'kit') return !s.kit && s.camp === 'defense';
  if (estGrenade(q as ObjetId)) {
    const g = s.grenades;
    return g[q as GrenadeId] < GRENADES[q as GrenadeId].max && g.explosive + g.fumigene + g.aveuglante < 4;
  }
  const id = q as ArmeId, f = ARMES[id];
  return (!f.camp || f.camp === s.camp) && s.principale?.id !== id && s.secondaire?.id !== id;
}

export function acheter(jeu: Jeu, s: Soldat, q: ArticleId): boolean {
  if (!achatPossible(jeu, s, q)) return false;
  s.argent -= prixArticle(q);
  if (q === 'armure') s.armure = 100;
  else if (q === 'casque') s.casque = true;
  else if (q === 'kit') s.kit = true;
  else if (estGrenade(q as ObjetId)) s.grenades[q as GrenadeId]++;
  else {
    const id = q as ArmeId, second = SECONDAIRES.has(id), avant = second ? s.secondaire : s.principale;
    if (avant && !(second && avant.id === 'pistolet')) poser(jeu, s, avant);
    if (second) s.secondaire = neuve(id); else s.principale = neuve(id);
    prendreEnMain(jeu, s, id);
  }
  jeu.evenements.push({ type: 'achat', soldat: s.id, article: q });
  return true;
}

// Pose une arme au sol, aux pieds (un peu devant si la place est libre).
export function poser(jeu: Jeu, s: Soldat, arme: ArmePortee) {
  let x = s.x + cos(s.yaw) * 0.9, y = s.y + sin(s.yaw) * 0.9;
  if (chevauche(jeu.monde, x, y, s.z + 0.5, 0.5, 0.15)) { x = s.x; y = s.y; }
  const i = support(jeu.monde, s.x, s.y, s.z), z = i < 0 ? 0 : jeu.monde.boites[i].z1;
  jeu.etat.armesSol.push({ num: jeu.num++, arme, x, y, z });
  // la charge n'est pas dans cette liste (`etat.charge`) : elle ne disparaît jamais
  if (jeu.etat.armesSol.length > ARMES_SOL_MAX) jeu.etat.armesSol.shift();
  jeu.evenements.push({ type: 'abandon', soldat: s.id, objet: arme.id, x, y, z });
}

function lacherCharge(jeu: Jeu, s: Soldat) {
  const c = jeu.etat.charge;
  if (c.porteur !== s.id) return;
  s.porteCharge = false;
  const i = support(jeu.monde, s.x, s.y, s.z);
  c.etat = 'tombee'; c.porteur = null; c.progression = 0; c.duree = 0;
  c.x = s.x; c.y = s.y; c.z = i < 0 ? 0 : jeu.monde.boites[i].z1;
  jeu.internes[s.id].sansRamasser = 1.5;
  jeu.evenements.push({ type: 'abandon', soldat: s.id, objet: 'charge', x: c.x, y: c.y, z: c.z });
}

function lacher(jeu: Jeu, s: Soldat) {
  if (s.porteCharge && !tenue(s)) { lacherCharge(jeu, s); return; }
  const a = tenue(s);
  if (!a) { if (s.porteCharge) lacherCharge(jeu, s); return; }
  if (s.principale === a) s.principale = null; else s.secondaire = null;
  jeu.internes[s.id].sansRamasser = 1.5;
  poser(jeu, s, a);
  s.enMain = 'couteau';
  prendreEnMain(jeu, s, meilleure(s));
}

// Ramassage : tout seul si l'emplacement est libre, par « utiliser » pour échanger l'arme principale.
function ramasser(jeu: Jeu, s: Soldat, echange: boolean) {
  const { etat } = jeu, q = jeu.internes[s.id], c = etat.charge;
  if (q.sansRamasser > 0) return;
  if (c.etat === 'tombee' && s.camp === 'attaque' && dist2(c.x, c.y, s.x, s.y) < 1.2 && Math.abs(c.z - s.z) < 1.2) {
    c.etat = 'portee'; c.porteur = s.id; s.porteCharge = true;
    jeu.evenements.push({ type: 'ramassage', soldat: s.id, objet: 'charge' });
  }
  for (let i = 0; i < etat.armesSol.length; i++) {
    const a = etat.armesSol[i];
    if (dist2(a.x, a.y, s.x, s.y) > (echange ? 2.6 : 1) || Math.abs(a.z - s.z) > 1.2) continue;
    const second = SECONDAIRES.has(a.arme.id), avant = second ? s.secondaire : s.principale;
    if (avant && !(echange && !second)) continue;
    etat.armesSol.splice(i, 1);
    if (avant) poser(jeu, s, avant);
    if (second) s.secondaire = a.arme; else s.principale = a.arme;
    jeu.evenements.push({ type: 'ramassage', soldat: s.id, objet: a.arme.id });
    if (!second || !s.principale) prendreEnMain(jeu, s, a.arme.id);
    return;
  }
}

/** Blessure : le gilet puis la santé ; à zéro, mort, armes et charge au sol, prime au tueur. */
export function blesser(jeu: Jeu, cible: Soldat, degats: number, perce: number, zone: ZoneCorps | null, tueur: Soldat | null, cause: ObjetId | 'charge'): number {
  if (!cible.vivant) return 0;
  let d = degats;
  const protege = cible.armure > 0 && zone !== 'jambes' && (zone !== 'tete' || cible.casque);
  if (protege) {
    d = degats * perce;
    cible.armure = Math.max(0, cible.armure - Math.ceil((degats - d) * 0.5));
    if (cible.armure === 0) cible.casque = false;
  }
  d = Math.max(1, Math.round(d));
  cible.pv = Math.max(0, cible.pv - d);
  if (cible.pv > 0) return d;
  cible.vivant = false; cible.morts++; cible.vx = cible.vy = cible.vz = 0; cible.vise = false; cible.recharge = 0; cible.aveugle = 0;
  lacherCharge(jeu, cible);
  const arme = cible.principale ?? cible.secondaire;
  if (arme) poser(jeu, cible, arme);
  cible.principale = null; cible.secondaire = null; cible.armure = 0; cible.casque = false; cible.kit = false;
  cible.grenades.explosive = 0; cible.grenades.fumigene = 0; cible.grenades.aveuglante = 0; cible.enMain = 'couteau';
  if (tueur && tueur !== cible && ennemis(tueur, cible)) {
    tueur.tues++;
    const prime = cause === 'charge' ? 0 : estGrenade(cause) ? 300 : ARMES[cause].prime;
    tueur.argent = Math.min(ARGENT.max, tueur.argent + prime);
  }
  jeu.evenements.push({ type: 'mort', tueur: tueur ? tueur.id : null, victime: cible.id, cause, tete: zone === 'tete' });
  return d;
}

const oeil: Vec3 = { x: 0, y: 0, z: 0 }, dir: Vec3 = { x: 0, y: 0, z: 0 };
const impact = creerImpact();
const touche: Touche = { distance: 0, zone: 'torse' }, proche: Touche = { distance: 0, zone: 'torse' };
const cumul: number[] = [], zones: ZoneCorps[] = [];
const coup = { yaw: 0, pitch: 0 };
let mincesDe: readonly unknown[] | null = null, boitesMinces: Jeu['monde']['boites'] = [];

function couteau(jeu: Jeu, s: Soldat) {
  const f = ARMES.couteau;
  yeux(s, oeil); direction(s.yaw, s.pitch, dir);
  const mur = rayon(jeu.monde, oeil, dir, f.portee, impact);
  let max = mur < 0 ? f.portee : mur, qui: Soldat | null = null;
  for (const c of jeu.etat.soldats) {
    if (!c.vivant || !ennemis(s, c)) continue;
    // Bras large : trois lignes à ±17°.
    for (let k = -1; k <= 1; k++) {
      direction(s.yaw + k * 0.3, s.pitch, dir);
      if (toucher(jeu.passe?.(s, c) ?? c, oeil, dir, max, touche)) { max = touche.distance; qui = c; proche.zone = touche.zone; }
    }
  }
  if (!qui) return;
  const dos = cos(qui.yaw - s.yaw) > 0.3;
  const d = blesser(jeu, qui, dos ? 130 : f.degats, f.perce, 'torse', s, 'couteau');
  jeu.evenements.push({ type: 'touche', tireur: s.id, cible: qui.id, zone: 'torse', degats: d, x: qui.x, y: qui.y, z: qui.z + 1.1 });
}

function feu(jeu: Jeu, s: Soldat, a: ArmePortee) {
  const f = ARMES[a.id], q = jeu.internes[s.id], { etat, monde } = jeu;
  a.chargeur--;
  q.cadence += f.cadence; q.depuisTir = 0;
  const angle = cone(f, s), yaw = s.yaw + s.reculYaw, pitch = s.pitch + s.reculPitch;
  if (mincesDe !== monde.boites) { mincesDe = monde.boites; boitesMinces = monde.boites.filter(b => b.fine); }
  yeux(s, oeil);
  direction(yaw, pitch, dir);
  jeu.evenements.push({ type: 'tir', tireur: s.id, arme: a.id, x: oeil.x, y: oeil.y, z: oeil.z, dx: dir.x, dy: dir.y, dz: dir.z });
  for (let i = 0; i < etat.soldats.length; i++) cumul[i] = 0;
  for (let p = 0; p < f.plombs; p++) {
    disperser(jeu.alea, yaw, pitch, angle, dir);
    const mur = rayon(monde, oeil, dir, f.portee, impact, false);
    let max = mur < 0 ? f.portee : mur, qui = -1;
    for (let i = 0; i < etat.soldats.length; i++) {
      const c = etat.soldats[i];
      if (c.vivant && ennemis(s, c) && toucher(jeu.passe?.(s, c) ?? c, oeil, dir, max, touche)) { max = touche.distance; qui = i; proche.zone = touche.zone; }
    }
    const reste = apresMinces(minces(boitesMinces, oeil, dir, max));
    if (qui >= 0 && reste > 0) {
      if (cumul[qui] === 0 || proche.zone === 'tete') zones[qui] = proche.zone;
      cumul[qui] += f.degats * ZONE_DEGATS[proche.zone] * exp(-f.chute * max) * reste;
    } else if (mur >= 0 && (p & 1) === 0) {
      jeu.evenements.push({ type: 'impact', x: oeil.x + dir.x * mur, y: oeil.y + dir.y * mur, z: oeil.z + dir.z * mur, nx: impact.nx, ny: impact.ny, nz: impact.nz, matiere: impact.boite < 0 ? 'pierre' : monde.boites[impact.boite].matiere, boite: impact.boite });
    }
  }
  for (let i = 0; i < etat.soldats.length; i++) {
    if (cumul[i] <= 0) continue;
    const c = etat.soldats[i];
    const x = c.x, y = c.y, z = c.z + (zones[i] === 'tete' ? c.hauteur - 0.15 : zones[i] === 'jambes' ? c.hauteur * 0.25 : c.hauteur * 0.65);
    const degats = blesser(jeu, c, cumul[i], f.perce, zones[i], s, a.id);
    jeu.evenements.push({ type: 'touche', tireur: s.id, cible: c.id, zone: zones[i], degats, x, y, z });
  }
  reculCoup(f, q.coups++, coup);
  s.reculPitch = Math.min(0.28, s.reculPitch + coup.pitch);
  s.reculYaw += coup.yaw;
}

function jeter(jeu: Jeu, s: Soldat, genre: GrenadeId) {
  if (s.grenades[genre] < 1) return;
  s.grenades[genre]--;
  yeux(s, oeil); direction(s.yaw, s.pitch, dir);
  const g: GrenadeVol = { num: jeu.num++, genre, lanceur: s.id, x: oeil.x, y: oeil.y, z: oeil.z, vx: 0, vy: 0, vz: 0, meche: GRENADES[genre].meche };
  lancer(s.yaw, s.pitch, g, cos, sin);
  jeu.etat.grenades.push(g);
  jeu.evenements.push({ type: 'grenade', phase: 'lancee', genre, num: g.num, x: g.x, y: g.y, z: g.z });
  jeu.internes[s.id].cadence = 0.6;
  if (s.enMain === genre && s.grenades[genre] === 0) prendreEnMain(jeu, s, meilleure(s));
}

/** Gestion des objets d'un soldat vivant pour un pas ; `fige` : pose ou désamorçage en cours, on ne tire pas. */
export function manier(jeu: Jeu, s: Soldat, c: Commande, fige: boolean) {
  const q = jeu.internes[s.id], libre = jeu.etat.phase !== 'achat' && !fige;
  const frontTir = c.tir && !q.tir, frontR = c.recharger && !q.recharger, frontU = c.utiliser && !q.utiliser, frontL = !!c.lacher && !q.lacher;
  q.tir = c.tir; q.recharger = c.recharger; q.utiliser = c.utiliser; q.lacher = !!c.lacher;
  q.cadence = Math.max(q.cadence - DT, -DT);
  q.sortie = Math.max(0, q.sortie - DT);
  q.depuisTir += DT;
  q.sansRamasser = Math.max(0, q.sansRamasser - DT);
  if (c.achat) acheter(jeu, s, c.achat);
  if (c.arme) prendreEnMain(jeu, s, c.arme);
  if (frontL) lacher(jeu, s);
  ramasser(jeu, s, frontU);
  const a = tenue(s);
  s.vise = c.viser && s.enMain !== 'couteau' && !!a && s.recharge === 0;
  if (a) {
    const f = ARMES[a.id];
    if (s.recharge > 0) {
      s.recharge = Math.max(0, s.recharge - DT);
      if (s.recharge === 0) { const n = Math.min(f.chargeur - a.chargeur, a.reserve); a.chargeur += n; a.reserve -= n; q.coups = 0; }
    } else if (a.chargeur < f.chargeur && a.reserve > 0 && (frontR || (a.chargeur === 0 && q.sortie === 0))) {
      s.recharge = f.recharge; s.vise = false;
      jeu.evenements.push({ type: 'rechargement', soldat: s.id, arme: a.id });
    }
    if (libre && c.tir && (f.auto || frontTir) && s.recharge === 0 && a.chargeur > 0 && q.sortie === 0 && q.cadence <= 0) feu(jeu, s, a);
  } else if (libre && q.sortie === 0 && q.cadence <= 0) {
    if (s.enMain === 'couteau' && c.tir) { q.cadence = ARMES.couteau.cadence; couteau(jeu, s); }
    else if (estGrenade(s.enMain) && frontTir) jeter(jeu, s, s.enMain);
  }
  if (libre && c.grenade && q.cadence <= 0) jeter(jeu, s, c.grenade);
  // Recul qui retombe dès que la rafale s'arrête.
  const pause = q.depuisTir > (a ? ARMES[a.id].cadence : 0) + 0.06;
  if (pause) {
    s.reculPitch *= 0.86; s.reculYaw *= 0.86;
    if (s.reculPitch < 1e-4 && s.reculPitch > -1e-4) s.reculPitch = 0;
    if (s.reculYaw < 1e-4 && s.reculYaw > -1e-4) s.reculYaw = 0;
    if (q.depuisTir > 0.35) q.coups = 0;
  }
  s.dispersion = a ? cone(ARMES[a.id], s) : 0;
}

const p: Vec3 = { x: 0, y: 0, z: 0 }, t: Vec3 = { x: 0, y: 0, z: 0 };
function eclater(jeu: Jeu, g: GrenadeVol) {
  const { etat, monde } = jeu, lanceur = etat.soldats[g.lanceur];
  jeu.evenements.push({ type: 'grenade', phase: 'eclat', genre: g.genre, num: g.num, x: g.x, y: g.y, z: g.z });
  p.x = g.x; p.y = g.y; p.z = g.z + 0.25;
  if (g.genre === 'fumigene') {
    etat.fumees.push({ num: g.num, x: g.x, y: g.y, z: g.z + 1.2, rayon: FUMEE.rayon, restant: FUMEE.duree });
    return;
  }
  if (g.genre === 'explosive') jeu.evenements.push({ type: 'explosion', source: 'grenade', x: g.x, y: g.y, z: g.z });
  for (const s of etat.soldats) {
    if (!s.vivant) continue;
    if (g.genre === 'explosive') {
      // Ni les coéquipiers : le tir ami ne blesse pas ; le lanceur, si.
      if (s.id !== g.lanceur && !ennemis(s, lanceur)) continue;
      t.x = s.x; t.y = s.y; t.z = s.z + s.hauteur * 0.6;
      const d = Math.sqrt(dist2(p.x, p.y, t.x, t.y) + (p.z - t.z) * (p.z - t.z));
      if (d >= EXPLOSIVE.rayon) continue;
      if (!voit(monde, [], p, t)) { t.z = s.z + s.hauteur - 0.1; if (!voit(monde, [], p, t)) continue; }
      const n = blesser(jeu, s, EXPLOSIVE.degats * (1 - d / EXPLOSIVE.rayon), EXPLOSIVE.perce, 'torse', lanceur, 'explosive');
      jeu.evenements.push({ type: 'touche', tireur: lanceur.id, cible: s.id, zone: 'torse', degats: n, x: t.x, y: t.y, z: t.z });
    } else {
      yeux(s, t);
      const dx = p.x - t.x, dy = p.y - t.y, d = Math.sqrt(dx * dx + dy * dy + (p.z - t.z) * (p.z - t.z));
      if (d >= ECLAIR.portee || !voit(monde, etat.fumees, t, p)) continue;
      // Plein effet de face, la moitié de côté, un quart dos tourné.
      const face = d < 0.5 ? 1 : cos(atan2(dy, dx) - s.yaw);
      const f = face > 0.5 ? 1 : face > -0.34 ? 0.5 : 0.25;
      s.aveugle = Math.max(s.aveugle, ECLAIR.duree * f * Math.min(1, (ECLAIR.portee - d) / 25));
    }
  }
}

/** Grenades en vol et fumées, pour un pas. */
export function grenades(jeu: Jeu) {
  const { etat, monde } = jeu;
  for (let i = etat.grenades.length - 1; i >= 0; i--) {
    const g = etat.grenades[i];
    if (voler(monde, g, DT)) jeu.evenements.push({ type: 'grenade', phase: 'rebond', genre: g.genre, num: g.num, x: g.x, y: g.y, z: g.z });
    g.meche -= DT;
    if (g.meche <= 0) { etat.grenades.splice(i, 1); eclater(jeu, g); }
  }
  for (let i = etat.fumees.length - 1; i >= 0; i--) {
    const f = etat.fumees[i];
    f.restant -= DT;
    if (f.restant <= 0) { etat.fumees.splice(i, 1); jeu.evenements.push({ type: 'grenade', phase: 'dissipee', genre: 'fumigene', num: f.num, x: f.x, y: f.y, z: f.z }); }
  }
}


