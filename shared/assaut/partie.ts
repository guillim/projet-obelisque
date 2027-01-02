// L'Assaut des Invalides (T1432) : la partie entière. Un pas de 1/60 s : les bots décident, chacun bouge et agit, puis les manches
// arbitrent. Déterministe : même graine et mêmes commandes, même partie.
import { achatPossible, blesser, grenades, manier } from './armement';
import { ARGENT, ARMES } from './armes';
import { Bots } from './bots';
import { V_COURSE, type Monde, chevauche, matiereSol, mondeAssaut, piloter, support } from './collision';
import { DT, type Jeu, creerInterne, dist2 } from './jeu';
import { arbitrer, campDe, nouvelleManche, occupe, type Regles } from './manches';
import { type ArticleId, type Commande, type EtatPartie, type Evenement, type InterfacePartie, type OptionsPartie, type Soldat, type Vec3, commandeVide } from './types';

const VERSION = 1;

export class Partie implements InterfacePartie {
  private jeu: Jeu;
  private bots: Bots;
  private regles: Regles;
  private occupes: boolean[];
  private immobile = commandeVide();

  constructor(options: OptionsPartie, monde: Monde = mondeAssaut()) {
    const n = options.parEquipe;
    this.regles = { manches: options.manches ?? 7, miTemps: options.miTemps ?? 6 };
    const soldats: Soldat[] = [];
    for (let id = 0; id < 2 * n; id++) {
      const equipe = id < n ? 0 : 1;
      soldats.push({
        id, equipe, camp: equipe === 0 ? 'attaque' : 'defense', bot: !options.humains.includes(id), x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        yaw: 0, pitch: 0, accroupi: false, hauteur: 1.8, auSol: true, vivant: false, pv: 0, armure: 0, casque: false, kit: false, argent: ARGENT.depart,
        enMain: 'couteau', principale: null, secondaire: null, grenades: { explosive: 0, fumigene: 0, aveuglante: 0 }, porteCharge: false, vise: false,
        recharge: 0, aveugle: 0, tues: 0, morts: 0, reculYaw: 0, reculPitch: 0, dispersion: 0,
      });
    }
    const etat: EtatPartie = {
      pas: 0, phase: 'achat', restant: 0, manche: 0, score: [0, 0], attaquants: 0, vainqueur: null, soldats,
      charge: { etat: 'absente', porteur: null, x: 0, y: 0, z: 0, site: null, restant: 0, progression: 0, duree: 0, desamorceur: null },
      grenades: [], fumees: [], armesSol: [],
    };
    this.jeu = { monde, etat, evenements: [], alea: { a: options.graine | 0 }, internes: soldats.map(creerInterne), num: 1, pertes: [0, 0] };
    this.occupes = soldats.map(() => false);
    this.bots = new Bots(this.jeu, options.niveau, this.regles.miTemps);
    nouvelleManche(this.jeu);
  }

  get etat(): EtatPartie { return this.jeu.etat; }
  get evenements(): readonly Evenement[] { return this.jeu.evenements; }

  pas(commandes: ReadonlyMap<number, Commande>): void {
    const jeu = this.jeu, { etat, monde } = jeu;
    jeu.evenements.length = 0;
    if (etat.phase === 'finPartie') return;
    etat.pas++;
    this.bots.preparer();
    for (let i = 0; i < etat.soldats.length; i++) {
      const s = etat.soldats[i], q = jeu.internes[i];
      this.occupes[i] = false;
      q.age++;
      if (!s.vivant) continue;
      let c = commandes.get(i);
      if (s.bot) c = this.bots.decider(s);
      else if (!c) {
        // Humain sans commande : il reste là, regard inchangé.
        c = this.immobile; c.yaw = s.yaw; c.pitch = s.pitch;
      }
      s.aveugle = Math.max(0, s.aveugle - DT);
      const ouvre = occupe(jeu, s, c);
      this.occupes[i] = ouvre;
      if (!q.impose) {
        s.yaw = c.yaw; s.pitch = Math.max(-1.5, Math.min(1.5, c.pitch));
        const fige = etat.phase === 'achat' || ouvre;
        const allure = s.enMain === 'explosive' || s.enMain === 'fumigene' || s.enMain === 'aveuglante' ? 0.98 : ARMES[s.enMain].allure;
        const ax = s.x, ay = s.y;
        const choc = piloter(monde, s, fige ? this.arret(s, c) : c, DT, allure);
        if (choc > 4) jeu.evenements.push({ type: 'atterrissage', soldat: i, x: s.x, y: s.y, z: s.z, vitesse: choc });
        this.foulee(s, Math.sqrt(dist2(ax, ay, s.x, s.y)));
      }
      manier(jeu, s, c, ouvre);
    }
    this.separer();
    grenades(jeu);
    arbitrer(jeu, this.regles, this.occupes);
    this.bots.ecouter();
  }

  private arret(s: Soldat, c: Commande): Commande {
    const q = this.immobile;
    s.vx = s.vy = 0;
    q.yaw = c.yaw; q.pitch = c.pitch; q.accroupi = c.accroupi;
    return q;
  }

  // Un pas audible tous les 2,2 m courus ; rien en marche lente ni accroupi.
  private foulee(s: Soldat, d: number) {
    const q = this.jeu.internes[s.id];
    if (!s.auSol || s.vx * s.vx + s.vy * s.vy < (V_COURSE * 0.6) ** 2) return;
    q.foulee += d;
    if (q.foulee < 2.2) return;
    q.foulee -= 2.2;
    this.jeu.evenements.push({ type: 'pas', soldat: s.id, x: s.x, y: s.y, z: s.z, matiere: matiereSol(this.jeu.monde, s.x, s.y, s.z) });
  }

  // Deux corps ne se superposent pas : chacun recule de moitié, jamais dans une boîte.
  private separer() {
    const { etat, monde, internes } = this.jeu, l = etat.soldats;
    if (etat.phase === 'achat') return;
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j];
      if (!a.vivant || !b.vivant || Math.abs(a.z - b.z) > 1.3) continue;
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d >= 0.7) continue;
      if (d < 1e-3) { dx = 1; dy = 0; d = 1; }
      // Un peu de biais, pour que deux soldats face à face se contournent.
      const k = Math.min(0.04, (0.7 - d) / 2) / d, ex = (dx + dy * 0.6) * k, ey = (dy - dx * 0.6) * k;
      if (!internes[i].impose && !chevauche(monde, a.x - ex, a.y - ey, a.z, a.hauteur)) { a.x -= ex; a.y -= ey; }
      if (!internes[j].impose && !chevauche(monde, b.x + ex, b.y + ey, b.z, b.hauteur)) { b.x += ex; b.y += ey; }
    }
  }

  /** En ligne : positions passées des cibles, pour juger un tir comme le tireur l'a vu. */
  compenser(passe: Jeu['passe']): void { this.jeu.passe = passe; }

  /** Attente avant le prochain coup (s) : elle remonte quand un coup part (balle, couteau, lancer). */
  cadenceDe(id: number): number { return this.jeu.internes[id].cadence; }

  achatPossible(id: number, article: ArticleId): boolean { return achatPossible(this.jeu, this.etat.soldats[id], article); }

  /** En ligne : la position d'un humain vient de son téléphone, la partie garde les dégâts. Ignorée mort ou pendant l'achat. */
  imposer(id: number, pos: Vec3, yaw: number, pitch: number, accroupi: boolean): void {
    const s = this.etat.soldats[id], q = this.jeu.internes[id];
    const suivi = q.impose, age = Math.max(1, q.age);
    q.impose = true; q.age = 0;
    s.yaw = yaw; s.pitch = Math.max(-1.5, Math.min(1.5, pitch));
    if (!s.vivant || this.etat.phase === 'achat') return;
    const d = Math.sqrt(dist2(s.x, s.y, pos.x, pos.y));
    const vite = suivi && d < 4 ? 1 / (age * DT) : 0;
    s.vx = (pos.x - s.x) * vite; s.vy = (pos.y - s.y) * vite; s.vz = (pos.z - s.z) * vite;
    s.x = pos.x; s.y = pos.y; s.z = pos.z;
    s.accroupi = accroupi; s.hauteur = accroupi ? 1.3 : 1.8;
    const i = support(this.jeu.monde, s.x, s.y, s.z);
    s.auSol = s.z - (i < 0 ? 0 : this.jeu.monde.boites[i].z1) < 0.06;
    this.foulee(s, d < 4 ? d : 0);
  }

  /** Un humain prend la place d'un bot, à tout moment. */
  prendre(id: number): void {
    const s = this.etat.soldats[id];
    s.bot = false;
    this.bots.oublier(id);
  }

  /** L'humain s'en va : un bot reprend son soldat. */
  rendre(id: number): void {
    const s = this.etat.soldats[id];
    s.bot = true;
    this.jeu.internes[id].impose = false;
    this.bots.oublier(id);
  }

  /** Retire une vie (soldat qui quitte en pleine manche, outils d'essai). */
  eliminer(id: number): void { blesser(this.jeu, this.etat.soldats[id], 1000, 1, null, null, 'couteau'); }

  /** Bot en route vers un but, sans combat (pour les essais). */
  enRoute(id: number): boolean { return this.bots.enRoute(id); }

  /** Équipe qui tient ce camp à présent. */
  campDe(equipe: 0 | 1) { return campDe(this.jeu, equipe); }

  /** Tout l'état en texte : la partie importée continue à l'identique. */
  exporter(): string {
    const { etat, alea, internes, num, pertes } = this.jeu;
    return JSON.stringify({ v: VERSION, etat, a: alea.a, internes, num, pertes, regles: this.regles, bots: this.bots.exporter() });
  }

  importer(texte: string): void {
    const o = JSON.parse(texte);
    if (o.v !== VERSION) throw new Error('partie d\'une autre version');
    // Même objet `etat` : qui le tient déjà le voit à jour.
    Object.assign(this.jeu.etat, o.etat);
    this.jeu.alea.a = o.a; this.jeu.internes = o.internes; this.jeu.num = o.num; this.jeu.pertes = o.pertes; this.regles = o.regles;
    this.jeu.evenements.length = 0;
    this.occupes = this.jeu.etat.soldats.map(() => false);
    this.bots.importer(o.bots);
  }
}
