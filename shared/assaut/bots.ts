// L'Assaut des Invalides (T1432) : les bots. Chacun voit, entend et se souvient (pas de triche : ni murs ni fumées traversés),
// suit le plan de son équipe, et rend une `Commande` comme un humain.
import { GRENADES } from './armes';
import { type Cerveau, type Connu, type FicheNiveau, NIVEAUX, type Plan, creerCerveau } from './bots-cerveau';
import { accrocher, choisirCible, combattre, ecart, percevoir, regarder, replier } from './bots-combat';
import { abri, budget, cap, marcher } from './bots-marche';
import { achatBot, centre, planifier, tourner, viserBut } from './bots-plan';
import { entier, entre, tirer } from './alea';
import { tenue } from './armement';
import { type Navigation, creerChemin, navigation } from './chemins';
import { DEPARTS } from './carte';
import { angleLancer } from './grenades';
import { type Jeu, dist2, ennemis } from './jeu';
import { siteDe } from './manches';
import { POINTS } from './points';
import { yeux } from './tir';
import { atan2, cos, sin } from '../maths';
import { type Commande, type Niveau, type Soldat, type Vec3, commandeVide } from './types';

const o: Vec3 = { x: 0, y: 0, z: 0 }, t: Vec3 = { x: 0, y: 0, z: 0 };
const pieds = { x: 0, y: 0 };
/** Portée de l'ouïe (m). */
const OUIE = { tir: 55, pas: 18, atterrissage: 15, rechargement: 9, desamorcage: 35 };

export class Bots {
  private n: FicheNiveau;
  private nav: Navigation;
  private cerveaux: (Cerveau | null)[];
  private plans: Plan[] = [];
  private manche = 0;
  private connus: Connu[][];
  private sorties: Commande[];
  private engage: boolean[];

  constructor(private jeu: Jeu, niveau: Niveau, private miTemps: number) {
    this.n = NIVEAUX[niveau];
    this.nav = navigation();
    // Deux premières recherches faites ici, et non au milieu d'une manche (le moteur JavaScript est alors à froid).
    for (const site of ['A', 'B'] as const) {
      const c = centre(site);
      this.nav.chemin({ ...DEPARTS.attaque[0], z: 0 }, { x: c.x, y: c.y, z: 0 }, creerChemin());
    }
    const l = jeu.etat.soldats;
    this.cerveaux = l.map(() => null);
    this.connus = [0, 1].map(() => l.map(() => ({ x: 0, y: 0, a: -100000 })));
    this.sorties = l.map(() => commandeVide());
    this.engage = l.map(() => false);
  }

  oublier(id: number) { this.cerveaux[id] = null; }
  enRoute(id: number) { const b = this.cerveaux[id]; return !!b && b.veut && !this.engage[id] && this.jeu.etat.soldats[id].vivant; }

  exporter() { return { cerveaux: this.cerveaux, plans: this.plans, manche: this.manche, connus: this.connus }; }
  importer(o: ReturnType<Bots['exporter']>) { this.cerveaux = o.cerveaux; this.plans = o.plans; this.manche = o.manche; this.connus = o.connus; }

  /** Début de pas : plans à chaque nouvelle manche, rotations de la défense. */
  preparer() {
    const { etat } = this.jeu;
    budget.chemins = 1;
    if (this.manche !== etat.manche) {
      this.manche = etat.manche;
      this.plans = planifier(this.jeu, this.miTemps);
      for (let i = 0; i < this.cerveaux.length; i++) this.cerveaux[i] = null;
      for (const l of this.connus) for (const k of l) k.a = -100000;
    }
    if (etat.pas % 30 === 0) {
      const d = etat.attaquants === 0 ? 1 : 0;
      tourner(this.jeu, this.plans[d], d, this.connus[d]);
    }
  }

  /** Fin de pas : ce que les bots ont entendu. */
  ecouter() {
    const { etat, evenements, alea } = this.jeu;
    for (let i = 0; i < evenements.length; i++) {
      const e = evenements[i];
      let source = -1, portee = 0;
      // Un défenseur tombe près d'un site : les autres y vont.
      if (e.type === 'mort') this.alerter(etat.soldats[e.victime]);
      if (e.type === 'tir') { source = e.tireur; portee = OUIE.tir; }
      else if (e.type === 'pas' || e.type === 'atterrissage' || e.type === 'rechargement' || e.type === 'desamorcage') { source = e.soldat; portee = OUIE[e.type]; }
      else if (e.type === 'touche') { source = e.tireur; portee = 200; }
      if (source < 0) continue;
      const s = etat.soldats[source];
      for (let j = 0; j < this.cerveaux.length; j++) {
        const b = this.cerveaux[j], v = etat.soldats[j];
        // Une balle reçue ne renseigne que celui qui la reçoit.
        if (!b || !v.vivant || !ennemis(v, s) || (e.type === 'touche' && e.cible !== j)) continue;
        const d = Math.sqrt(dist2(v.x, v.y, s.x, s.y));
        if (d > portee) continue;
        const flou = d * 0.08;
        b.bx = s.x + entre(alea, -flou, flou); b.by = s.y + entre(alea, -flou, flou); b.ba = etat.pas;
        const k = this.connus[v.equipe][source];
        if (etat.pas - k.a > 30) { k.x = b.bx; k.y = b.by; k.a = etat.pas; }
      }
    }
  }

  private alerter(mort: Soldat) {
    if (mort.camp !== 'defense') return;
    for (const site of ['A', 'B'] as const) {
      const c = centre(site);
      if (dist2(mort.x, mort.y, c.x, c.y) < 20 * 20) this.plans[mort.equipe].rotation = site;
    }
  }

  decider(s: Soldat): Commande {
    const jeu = this.jeu, { etat } = jeu, n = this.n, q = this.sorties[s.id], nav = this.nav;
    let b = this.cerveaux[s.id];
    if (!b) b = this.cerveaux[s.id] = creerCerveau(etat.soldats.length, s.yaw, s.x, s.y);
    const plan = this.plans[s.equipe], connus = this.connus[s.equipe], pas = etat.pas;
    q.avant = q.cote = 0; q.saut = q.accroupi = q.marche = q.tir = q.viser = q.recharger = q.utiliser = false;
    q.arme = null; q.achat = null; q.grenade = null;
    q.yaw = b.yaw; q.pitch = b.pitch;
    this.engage[s.id] = false;
    if (etat.phase === 'achat') {
      if ((pas + s.id * 5) % 12 === 0) q.achat = achatBot(jeu, s, plan);
      return q;
    }
    percevoir(jeu, n, s, b, connus);
    const avant = b.cible;
    b.cible = choisirCible(jeu, s, b);
    if (b.cible >= 0 && b.cible !== avant) accrocher(jeu.alea, n, s, b, etat.soldats[b.cible]);
    if ((pas + s.id * 4) % 15 === 0 || pas - b.calcul > 100000) viserBut(jeu, nav, s, b, plan, connus);

    const c = etat.charge;
    const surBombe = s.camp === 'defense' && etat.phase === 'posee' && (c.desamorceur === null || c.desamorceur === s.id)
      && dist2(s.x, s.y, c.x, c.y) < 1.96 && Math.abs(s.z - c.z) < 1.2;
    const cible = b.cible >= 0 ? etat.soldats[b.cible] : null;
    const ecarte = cible ? Math.sqrt(dist2(s.x, s.y, cible.x, cible.y)) : Infinity;
    // Poser ou désamorcer : on s'y tient, sauf menace proche et temps devant soi.
    const poser = s.porteCharge && etat.phase === 'action' && !!siteDe(s.x, s.y) && (!cible || c.progression > 1.8 || (etat.restant < 8 && ecarte > 6)) && dist2(s.x, s.y, b.gx, b.gy) < 16;
    const oter = surBombe && (!cible || c.restant < DESESPOIR(s) || (c.duree > 0 && c.duree - c.progression < 1.5));
    if (poser || oter) {
      q.utiliser = true; b.veut = false;
      q.accroupi = n.ruse > 0;
      regarder(n, b, b.regard, 0, 0.4);
      q.yaw = b.yaw; q.pitch = b.pitch;
      return q;
    }

    if (cible) {
      this.engage[s.id] = true;
      combattre(jeu, n, s, b, cible, q, pieds);
      b.veut = false;
      if (replier(n, s)) {
        yeux(cible, o);
        if (pas > b.abriA) b.abriA = abri(jeu.monde, nav, etat.fumees, s, b, o) ? pas + 100 : pas - 1;
        if (b.abriA > pas) this.vers(s, b.ax, b.ay);
      }
      // Rush : on avance en tirant de près.
      else if (pas - b.depuis[b.cible] < n.reaction * 60 && plan.style === 'rush' && s.camp === 'attaque' && marcher(jeu.alea, nav, s, b, pas)) { pieds.x = cap.x; pieds.y = cap.y; }
    } else {
      pieds.x = pieds.y = 0;
      if (b.abriA > pas && s.recharge > 0) this.vers(s, b.ax, b.ay);
      else this.calme(s, b, q, plan);
    }
    // Direction du monde vers le repère du regard.
    const cy = cos(q.yaw), sy = sin(q.yaw);
    q.avant = pieds.x * cy + pieds.y * sy;
    q.cote = pieds.x * sy - pieds.y * cy;
    return q;
  }

  private vers(s: Soldat, x: number, y: number) {
    const dx = x - s.x, dy = y - s.y, d = Math.sqrt(dx * dx + dy * dy);
    pieds.x = d > 0.3 ? dx / d : 0; pieds.y = d > 0.3 ? dy / d : 0;
  }

  // Personne en vue : marcher vers le but, surveiller, recharger, préparer une grenade.
  private calme(s: Soldat, b: Cerveau, q: Commande, plan: Plan) {
    const jeu = this.jeu, { etat, alea } = jeu, n = this.n, pas = etat.pas;
    let dernier = -1;
    for (let j = 0; j < b.vuA.length; j++) if (etat.soldats[j].vivant && pas - b.vuA[j] < 210 && (dernier < 0 || b.vuA[j] > b.vuA[dernier])) dernier = j;
    const a = tenue(s);
    if (a && a.chargeur < (dernier < 0 ? 0.7 : 0.25) * (s.principale?.id === a.id ? 25 : 8) && a.reserve > 0) q.recharger = true;
    else if (s.principale && s.enMain !== s.principale.id && s.principale.chargeur + s.principale.reserve > 0) q.arme = s.principale.id;
    else if (!s.principale && s.secondaire && s.enMain !== s.secondaire.id) q.arme = s.secondaire.id;

    const marche = marcher(alea, this.nav, s, b, pas);
    if (marche) { pieds.x = cap.x; pieds.y = cap.y; }
    q.marche = b.marche && marche;

    if (b.lancer) {
      regarder(n, b, b.ly0, b.lp0);
      q.yaw = b.yaw; q.pitch = b.pitch;
      if (Math.abs(ecart(b.ly0 - b.yaw)) < 0.08 && Math.abs(b.lp0 - b.pitch) < 0.08) { q.grenade = b.lancer; q.yaw = b.ly0; q.pitch = b.lp0; b.lancer = null; b.lances++; }
      else if (pas > b.lA) b.lancer = null;
      return;
    }
    if ((pas + s.id * 11) % 40 === 0 && b.lances < 2 && etat.phase !== 'finManche') this.preparerLancer(s, b, plan, dernier);

    // Où regarder : le dernier adversaire vu, le bruit, le chemin, sinon sa zone.
    let yaw = b.regard, pitch = 0, mou = 0.6;
    if (dernier >= 0) {
      const d = Math.sqrt(dist2(s.x, s.y, b.vx[dernier], b.vy[dernier]));
      yaw = atan2(b.vy[dernier] - s.y, b.vx[dernier] - s.x); pitch = atan2(b.vz[dernier] - s.z - 0.5, Math.max(1, d)); mou = 1;
    } else if (pas - b.ba < 150) {
      yaw = atan2(b.by - s.y, b.bx - s.x); mou = 0.8;
    } else if (marche) {
      yaw = atan2(cap.y, cap.x);
      // En approchant du but, on regarde déjà ce qu'on va tenir.
      if (b.tenir && dist2(s.x, s.y, b.gx, b.gy) < 36) yaw = b.regard;
      else if (n.ruse > 0) yaw += sin((pas + s.id * 97) * 0.025) * 0.5;
    } else yaw = b.regard + sin((pas + s.id * 97) * 0.017) * 0.35;
    regarder(n, b, yaw, pitch, mou);
    q.yaw = b.yaw; q.pitch = b.pitch;
    q.accroupi = !marche && b.tenir && n.ruse > 0.8 && (s.id + etat.manche) % 3 === 0;
  }

  // Fumigène ou aveuglante avant d'entrer ; explosive ou aveuglante sur un adversaire qui vient de se cacher.
  private preparerLancer(s: Soldat, b: Cerveau, plan: Plan, dernier: number) {
    const { etat, alea, monde } = this.jeu, g = s.grenades;
    let genre: keyof typeof GRENADES | null = null;
    if (dernier >= 0 && etat.pas - b.vuA[dernier] > 25) {
      genre = g.explosive ? 'explosive' : g.aveuglante ? 'aveuglante' : null;
      t.x = b.vx[dernier]; t.y = b.vy[dernier]; t.z = b.vz[dernier];
    } else if (s.camp === 'attaque' && etat.phase === 'action' && b.etape === 1) {
      const c = centre(plan.site), d2 = dist2(s.x, s.y, c.x, c.y);
      if (d2 > 30 * 30) return;
      genre = g.fumigene ? 'fumigene' : g.aveuglante ? 'aveuglante' : g.explosive ? 'explosive' : null;
      // Un poste de défenseur du site, tiré au sort.
      let k = entier(alea, POINTS.length);
      for (let i = 0; i < POINTS.length && POINTS[k].site !== plan.site; i++) k = (k + 1) % POINTS.length;
      t.x = POINTS[k].x; t.y = POINTS[k].y; t.z = POINTS[k].z;
    }
    if (!genre) return;
    const d2 = dist2(s.x, s.y, t.x, t.y);
    if (d2 < 10 * 10 || d2 > 24 * 24 || tirer(alea) > 0.8) return;
    // Pas d'explosive dans les pieds d'un coéquipier.
    if (genre === 'explosive') for (const v of etat.soldats) if (v.vivant && v.equipe === s.equipe && dist2(v.x, v.y, t.x, t.y) < 64) return;
    yeux(s, o);
    const site = angleLancer(monde, o, t);
    if (site === null) return;
    b.lancer = genre; b.ly0 = atan2(t.y - s.y, t.x - s.x); b.lp0 = site; b.lA = etat.pas + 90;
  }
}

// Temps en deçà duquel on désamorce sous le feu : il n'y aura pas d'autre occasion.
const DESESPOIR = (s: Soldat) => (s.kit ? 5 : 10) + 4;
