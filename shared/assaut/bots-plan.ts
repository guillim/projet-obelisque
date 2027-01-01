// L'Assaut des Invalides (T1432) : plan d'équipe par manche, achats selon la bourse, but de chaque bot.
import { type Alea, entier, entre, tirer } from './alea';
import { achatPossible } from './armement';
import { DUREES } from './armes';
import { DEPARTS, POSES, SITES } from './carte';
import type { Navigation } from './chemins';
import type { Bourse, Cerveau, Connu, Plan, Style } from './bots-cerveau';
import { type Jeu, dist2 } from './jeu';
import { POINTS, type PointTactique } from './points';
import { atan2, cos, sin } from '../maths';
import type { ArticleId, NomSite, Soldat, Vec3 } from './types';

export const centre = (s: NomSite) => ({ x: (SITES[s].x0 + SITES[s].x1) / 2, y: (SITES[s].y0 + SITES[s].y1) / 2 });
const CENTRE = { A: centre('A'), B: centre('B') };
const autre = (s: NomSite): NomSite => s === 'A' ? 'B' : 'A';
const indices = (f: (p: PointTactique) => boolean) => POINTS.map((p, i) => f(p) ? i : -1).filter(i => i >= 0);
const TENUES = { A: indices(p => p.genre === 'tenue' && p.site === 'A'), B: indices(p => p.genre === 'tenue' && p.site === 'B') };
const APPROCHES = { A: indices(p => (p.genre === 'passage' || p.genre === 'couvert') && p.site === 'A'), B: indices(p => (p.genre === 'passage' || p.genre === 'couvert') && p.site === 'B') };
const MILIEUX = indices(p => p.genre === 'passage' && !p.site);

const moyenne = (l: readonly { x: number; y: number }[]) => ({ x: l.reduce((s, p) => s + p.x, 0) / l.length, y: l.reduce((s, p) => s + p.y, 0) / l.length });
const BASES = { attaque: moyenne(DEPARTS.attaque), defense: moyenne(DEPARTS.defense) };

function melanger<T>(r: Alea, l: T[]): T[] {
  for (let i = l.length - 1; i > 0; i--) { const j = entier(r, i + 1), v = l[i]; l[i] = l[j]; l[j] = v; }
  return l;
}

function bourse(jeu: Jeu, equipe: 0 | 1, miTemps: number): Bourse {
  const { etat } = jeu;
  if (etat.manche === 1 || etat.manche === miTemps + 1) return 'pistolet';
  let somme = 0, n = 0;
  for (const s of etat.soldats) if (s.equipe === equipe) { somme += s.argent + (s.principale ? 2700 : 0); n++; }
  const m = somme / n;
  if (m >= 3700) return 'complet';
  // Dernière manche avant le changement de camp, ou manche décisive : on dépense tout.
  if (etat.manche === miTemps || etat.score[equipe === 0 ? 1 : 0] >= 6 || m >= 2300 || (jeu.pertes[equipe] >= 3 && m >= 1800)) return 'force';
  return 'eco';
}

/** Plans des deux équipes au début d'une manche. */
export function planifier(jeu: Jeu, miTemps: number): [Plan, Plan] {
  const r = jeu.alea, n = jeu.etat.soldats.length;
  return ([0, 1] as const).map(equipe => {
    const eux = jeu.etat.soldats.filter(s => s.equipe === equipe);
    const attaque = jeu.etat.attaquants === equipe;
    const site: NomSite = tirer(r) < 0.5 ? 'A' : 'B';
    const t = tirer(r);
    const style: Style = t < 0.3 ? 'rush' : t < 0.65 ? 'lent' : t < 0.85 ? 'separe' : 'milieu';
    const b = bourse(jeu, equipe, miTemps);
    const plan: Plan = {
      site, style, attente: Math.round(60 * (style === 'rush' ? 0 : style === 'lent' ? entre(r, 12, 30) : entre(r, 6, 18))),
      bourse: b, tireur: b === 'complet' && tirer(r) < 0.7 ? eux[entier(r, eux.length)].id : -1,
      poste: new Array<number>(n).fill(-1), approche: new Array<number>(n).fill(-1), rotation: null,
    };
    const tenues = { A: melanger(r, [...TENUES.A]), B: melanger(r, [...TENUES.B]) };
    const ordre = melanger(r, eux.map(s => s.id));
    const approches = melanger(r, [...APPROCHES[site]]);
    const c = CENTRE[site];
    // Passages du milieu, du plus proche du site au plus loin.
    const milieux = [...MILIEUX].sort((i, j) => dist2(POINTS[i].x, POINTS[i].y, c.x, c.y) - dist2(POINTS[j].x, POINTS[j].y, c.x, c.y));
    ordre.forEach((id, k) => {
      if (attaque) {
        plan.poste[id] = tenues[site].length ? tenues[site][k % tenues[site].length] : -1;
        const via = style === 'milieu' && milieux.length ? milieux[k % Math.min(2, milieux.length)]
          : approches.length ? approches[style === 'separe' ? k % approches.length : 0] : -1;
        plan.approche[id] = via;
      } else {
        // 2-1-1 : deux sur le site principal, un sur l'autre, un au milieu.
        const ou = k % 4 === 1 ? autre(site) : site;
        const l = tenues[ou];
        plan.poste[id] = k % 4 === 3 && MILIEUX.length ? MILIEUX[entier(r, MILIEUX.length)] : l.length ? l[(k >> 1) % l.length] : -1;
      }
    });
    return plan;
  }) as [Plan, Plan];
}

const liste: ArticleId[] = [];
/** L'achat que ce bot veut faire maintenant, ou null. */
export function achatBot(jeu: Jeu, s: Soldat, plan: Plan): ArticleId | null {
  const q = plan.bourse, defense = s.camp === 'defense';
  liste.length = 0;
  if (q === 'pistolet') {
    if (s.id % 3 === 0) liste.push('pistolet_lourd'); else liste.push('armure');
    if (defense && s.id % 2 === 0) liste.push('kit');
    liste.push('aveuglante');
  } else if (q === 'eco') {
    if (s.argent > 3500) liste.push('pm', 'armure');
  } else {
    if (!s.principale) {
      if (plan.tireur === s.id && s.argent >= 5400) liste.push('precision');
      if (s.argent >= (defense ? 3550 : 3350)) liste.push(defense ? 'carabine' : 'assaut');
      else if (s.id % 4 === 2) liste.push('pompe');
      liste.push('pm');
    }
    liste.push('armure', 'casque');
    if (defense) liste.push('kit');
    if (q === 'complet') liste.push('fumigene', 'aveuglante', 'explosive');
    else liste.push('aveuglante', 'pistolet_lourd');
  }
  for (let i = 0; i < liste.length; i++) {
    const a = liste[i];
    // Une principale suffit.
    if (s.principale && (a === 'pm' || a === 'pompe' || a === 'assaut' || a === 'carabine' || a === 'precision')) continue;
    if (achatPossible(jeu, s, a)) return a;
  }
  return null;
}

const vec: Vec3 = { x: 0, y: 0, z: 0 };
function aller(b: Cerveau, x: number, y: number, z: number, regard: number, tenir: boolean) {
  b.gx = x; b.gy = y; b.gz = z; b.regard = regard; b.tenir = tenir; b.marche = false;
}
// Autour d'un centre, une place libre propre au soldat.
function autour(nav: Navigation, b: Cerveau, s: Soldat, x: number, y: number, z: number, r: number, regard: number) {
  const a = s.id * 1.7 + 0.4;
  const k = nav.noeud(x + cos(a) * r, y + sin(a) * r, z);
  if (k < 0) { aller(b, x, y, z, regard, true); return; }
  nav.position(k, vec);
  aller(b, vec.x, vec.y, vec.z, regard, true);
}
function poste(b: Cerveau, i: number, site: NomSite) {
  if (i < 0) { const c = CENTRE[site]; aller(b, c.x, c.y, 0, 0, true); return; }
  const p = POINTS[i];
  aller(b, p.x, p.y, p.z, p.yaw, true);
}

const vivantsDe = (jeu: Jeu, equipe: 0 | 1) => { let n = 0; for (const s of jeu.etat.soldats) if (s.equipe === equipe && s.vivant) n++; return n; };

/** Défense : ce que l'équipe sait la fait-elle bouger vers un site ? */
export function tourner(jeu: Jeu, plan: Plan, equipe: 0 | 1, connus: readonly Connu[]) {
  const porteur = jeu.etat.charge.porteur;
  for (const site of ['A', 'B'] as const) {
    let n = 0;
    const c = CENTRE[site];
    for (let i = 0; i < connus.length; i++) {
      const k = connus[i];
      if (jeu.etat.soldats[i].equipe === equipe || !jeu.etat.soldats[i].vivant || jeu.etat.pas - k.a > 420) continue;
      if (dist2(k.x, k.y, c.x, c.y) < 22 * 22) n += i === porteur ? 2 : 1;
    }
    if (n >= 2) plan.rotation = site;
  }
}

// Le plus proche des bots vivants du camp (avec kit de préférence) : il ramasse ou désamorce.
function designe(jeu: Jeu, equipe: 0 | 1, x: number, y: number): number {
  let mieux = -1, score = Infinity;
  for (const s of jeu.etat.soldats) {
    if (s.equipe !== equipe || !s.vivant || !s.bot) continue;
    const d = Math.sqrt(dist2(s.x, s.y, x, y)) - (s.kit ? 30 : 0);
    if (d < score) { score = d; mieux = s.id; }
  }
  return mieux;
}

/** Choisit le but du bot (place, regard) d'après la phase, le plan et la charge. */
export function viserBut(jeu: Jeu, nav: Navigation, s: Soldat, b: Cerveau, plan: Plan, connus: readonly Connu[]) {
  const { etat } = jeu, c = etat.charge;
  const base = s.camp === 'attaque' ? BASES.defense : BASES.attaque;
  if (s.camp === 'attaque') {
    if (etat.phase === 'posee') {
      // Désamorçage entendu : on y va.
      if (c.desamorceur !== null && etat.pas - b.ba < 240) { aller(b, c.x, c.y, c.z, atan2(c.y - s.y, c.x - s.x), false); return; }
      const i = c.site ? TENUES[c.site] : [];
      if (i.length) {
        const p = POINTS[i[(s.id * 2 + 1) % i.length]];
        // À distance raisonnable de la charge, sinon autour d'elle.
        if (dist2(p.x, p.y, c.x, c.y) < 18 * 18) { aller(b, p.x, p.y, p.z, atan2(c.y - p.y, c.x - p.x), true); return; }
      }
      autour(nav, b, s, c.x, c.y, c.z, 6, atan2(base.y - c.y, base.x - c.x));
      return;
    }
    if (c.etat === 'tombee') {
      if (designe(jeu, s.equipe, c.x, c.y) === s.id) aller(b, c.x, c.y, c.z, atan2(c.y - s.y, c.x - s.x), false);
      else autour(nav, b, s, c.x, c.y, c.z, 4, atan2(base.y - c.y, base.x - c.x));
      return;
    }
    const t = etat.phase === 'action' ? Math.round((DUREES.manche - etat.restant) * 60) : 0;
    const porteur = c.porteur === null ? null : etat.soldats[c.porteur];
    let site = plan.site;
    if (porteur && !porteur.bot && porteur.id !== s.id && t < 60 * 60) {
      // Porteur humain : on l'accompagne, puis on prend le site dont il s'approche.
      const da = dist2(porteur.x, porteur.y, CENTRE.A.x, CENTRE.A.y), db = dist2(porteur.x, porteur.y, CENTRE.B.x, CENTRE.B.y);
      if (Math.min(da, db) < 28 * 28) site = da < db ? 'A' : 'B';
      else { autour(nav, b, s, porteur.x, porteur.y, porteur.z, 3.5, porteur.yaw); b.tenir = false; return; }
    }
    // Le temps presse : plus d'approche.
    const presse = etat.phase === 'action' && etat.restant < 45;
    if (b.etape === 0) {
      const p = plan.approche[s.id] >= 0 ? POINTS[plan.approche[s.id]] : null;
      if (!p || presse || site !== plan.site) b.etape = 1;
      else if (dist2(s.x, s.y, p.x, p.y) < 9) {
        let arrives = 0;
        for (const v of etat.soldats) {
          const q = v.equipe === s.equipe && v.vivant ? plan.approche[v.id] : -1;
          if (q >= 0 && dist2(v.x, v.y, POINTS[q].x, POINTS[q].y) < 36) arrives++;
        }
        if (plan.style === 'rush' || t >= plan.attente || arrives >= vivantsDe(jeu, s.equipe)) b.etape = 1;
      } else if (t > plan.attente + 25 * 60) b.etape = 1;
      if (b.etape === 0 && p) { aller(b, p.x, p.y, p.z, p.yaw, true); b.marche = plan.style === 'lent' && t > 10 * 60 && dist2(s.x, s.y, p.x, p.y) < 100; return; }
    }
    if (s.porteCharge) {
      const p = POSES[site], x = p.x, y = p.y;
      const k = nav.noeud(x, y, 0);
      if (k >= 0) { nav.position(k, vec); aller(b, vec.x, vec.y, vec.z, atan2(base.y - y, base.x - x), true); return; }
    }
    // Les autres entrent dans le site et en couvrent les accès, face aux défenseurs.
    autour(nav, b, s, CENTRE[site].x, CENTRE[site].y, 0, s.porteCharge ? 0 : 3.5, atan2(base.y - CENTRE[site].y, base.x - CENTRE[site].x));
    return;
  }
  // ——— Défense ———
  if (etat.phase === 'posee') {
    // Seul contre trois : on garde ses armes pour la manche suivante.
    if (c.desamorceur === null && vivantsDe(jeu, s.equipe) === 1 && vivantsDe(jeu, s.equipe === 0 ? 1 : 0) >= 3) { aller(b, BASES.defense.x, BASES.defense.y, 0, atan2(c.y - s.y, c.x - s.x), true); return; }
    const d = designe(jeu, s.equipe, c.x, c.y);
    const besoin = s.kit ? DUREES.desamorcageKit : DUREES.desamorcage;
    if (c.desamorceur === null && c.restant < besoin - 0.2) { aller(b, BASES.defense.x, BASES.defense.y, 0, atan2(c.y - s.y, c.x - s.x), true); return; }
    if (d === s.id) aller(b, c.x, c.y, c.z, atan2(base.y - c.y, base.x - c.x), false);
    else autour(nav, b, s, c.x, c.y, c.z, 5, atan2(base.y - c.y, base.x - c.x));
    return;
  }
  let i = plan.poste[s.id];
  const rot = plan.rotation;
  if (rot && TENUES[rot].length && (i < 0 || POINTS[i].site !== rot)) {
    // Le tenant du milieu et un défenseur de l'autre site viennent en aide ; un reste.
    const reste = i >= 0 && POINTS[i].site === autre(rot) && c.porteur !== null && etat.pas - connus[c.porteur].a > 420;
    if (!reste) i = TENUES[rot][s.id % TENUES[rot].length];
  }
  poste(b, i, plan.site);
}
