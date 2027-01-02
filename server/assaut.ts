// L'Assaut des Invalides en ligne (T1436), côté serveur : des salles de huit places. Le serveur joue la `Partie` (dégâts, morts,
// argent, manches, bots) ; chaque téléphone déplace son soldat, vérifié ici sans le simuler (vitesse, saut, murs), et ses coups partent
// de la `Partie` (cadence, munitions, ligne de vue), les cibles remises où le tireur les voyait. Messages : shared/assaut/enligne.ts.
// Sans joueur : aucune salle, aucune horloge. Rien n'est écrit ; seul le nom d'une erreur qui ferme une salle est journalisé.
// Trafic : le mode compte ses propres octets sur 24 h et s'arrête avant de faire couper le relais (`traficAssaut`, garde.ts).
import { ARMES } from '../shared/assaut/armes';
import { navigationParTranches } from '../shared/assaut/chemins';
import { chevauche, HAUT_ACCROUPI, HAUT_DEBOUT, mondeAssaut, V_COURSE, visible } from '../shared/assaut/collision';
import { ASSAUT_PROTO, COUPS_MAX, DEMANDES_MAX, ecrireEtat, ecrireEvenement, ENVOI, lireEntree, NIVEAUX_ID, P_ACCROUPI, P_MARCHE, P_UTILISE, P_VISE, PAR_EQUIPE, RETARD_TIR_MAX, SALLES_MAX, SIEGES, soldatVide, type Coup, type Demande, type Entree } from '../shared/assaut/enligne';
import { Partie } from '../shared/assaut/partie';
import { ecrivainAssaut, trameAssaut, type Corps } from '../shared/assaut/trame';
import { commandeVide, type Commande, type Niveau, type Soldat } from '../shared/assaut/types';

export interface Joueur { ready: boolean; actif: number; cd: Record<string, number> }

const MS_PAS = 1000 / 60;
/** ms : entre deux réveils ; silence qui fait perdre sa place ; partie finie avant la suivante ; âge d'un coup qui ne part pas. */
const REVEIL_MS = 33, MUET_MS = 10_000, REVANCHE_MS = 12_000, COUP_MS = 500;
/** m : marge d'un déplacement annoncé, en plus de ce que la course permet ; s : durée au-delà de laquelle elle ne cumule plus. */
const MARGE_M = 0.8, CUMUL_S = 1;
const HISTOIRE = 32;
const utf8 = new TextEncoder();
/** Octets d'en-tête WebSocket d'un message du serveur de cette taille. */
const enTete = (n: number): number => n < 126 ? 2 : n < 65536 ? 4 : 10;

interface Place<J> {
  j: J;
  /** Pris au début de la manche suivante : le bot joue encore. */
  attente: boolean;
  /** Époque : elle change quand le serveur impose la position (réapparition, prise de place, refus) ; le téléphone la reprend. */
  g: number;
  vu: number;
  /** Dernière entrée valable, pas encore appliquée. */
  entree: Entree | null;
  /** Instant de la dernière position acceptée. */
  bouge: number;
  posture: number;
  coups: { c: Coup; t: number }[];
  demandes: Demande[];
  tirait: boolean;
  /** La page lit l'état en trame binaire (`b: 1` dans `entre`). */
  binaire: boolean;
  /** Son prochain état doit être entier : elle arrive, ou la partie est neuve. */
  entiere: boolean;
}
interface Salle<J> {
  partie: Partie;
  niveau: Niveau;
  places: (Place<J> | null)[];
  commandes: Map<number, Commande>;
  /** Positions des derniers pas : x, y, z, hauteur, accroupi par soldat. */
  histoire: Float32Array;
  evenements: unknown[][];
  /** Texte des sections au dernier envoi. */
  envoye: Record<string, string>;
  ecrivain: ReturnType<typeof ecrivainAssaut>;
  fiches: string[];
  dernierEnvoi: number;
  envoiT: number;
  acc: number;
  fin: number;
}

/** `cadence` : celle du serveur (garde.ts), reçue pour que les essais chargent ce fichier sans les types de Node. */
export function ouvrirAssaut<J extends Joueur>(envoyer: (j: J, message: string | Uint8Array) => void, cadence: (cd: Record<string, number>, cle: string, now: number, n: number, ms: number) => boolean,
  /** 0 : libre ; 1 : plus personne n'entre ni ne rejoue ; 2 : les salles ferment. Reçoit les octets du mode sur 24 h. */
  trafic: (octets: number) => number = () => 0): {
  message(j: J, m: Record<string, unknown>, now: number): void; quitte(j: J): void; arreter(): void;
  /** Pour les essais. */
  etat(): { salles: number; horloge: boolean; parties: Partie[]; octets: number };
} {
  const salles = new Set<Salle<J>>(), ou = new Map<J, { s: Salle<J>; i: number }>();
  let horloge: ReturnType<typeof setInterval> | undefined, dernier = 0;
  const heures = new Map<number, number>();
  const octets = (): number => {
    const h = Math.floor(Date.now() / 3_600_000);
    let n = 0;
    for (const [k, v] of heures) if (k > h - 24) n += v; else heures.delete(k);
    return n;
  };
  // les octets tels qu'ils partent sur Render, qui retire la compression ; les textes sont en ASCII
  const emettre = (j: J, message: string | Uint8Array): void => {
    const h = Math.floor(Date.now() / 3_600_000);
    // les octets réels : un nom accentué pèse plus que sa longueur en caractères
    const n = typeof message === 'string' ? utf8.encode(message).length : message.length;
    heures.set(h, (heures.get(h) ?? 0) + n + enTete(n));
    envoyer(j, message);
  };
  const dire = (j: J, o: object): void => emettre(j, JSON.stringify(o));

  // Le parcours des bots et le compilateur à la volée sont chauffés une fois, par petites tranches : les premières recherches d'un
  // processus froid ont coûté 100 ms, qui arrêteraient tout le relais.
  let chaud = false, chauffe: Promise<void> | null = null;
  function* travail(): Generator<void> {
    yield* navigationParTranches();
    const p = new Partie({ graine: 1, niveau: 'difficile', parEquipe: PAR_EQUIPE, humains: [] }), rien = new Map<number, Commande>();
    for (let i = 0; i < 2400 && p.etat.phase !== 'finPartie'; i++) { p.pas(rien); if (i % 20 === 19) yield; }
  }
  function chauffer(): Promise<void> {
    return chauffe ??= new Promise(ok => {
      const g = travail();
      const tranche = (): void => { if (g.next().done) { chaud = true; ok(); } else setTimeout(tranche, 2); };
      tranche();
    });
  }

  const humains = (s: Salle<J>): number => s.places.reduce((n, p) => n + (p ? 1 : 0), 0);
  const total = (): number => [...salles].reduce((n, s) => n + humains(s), 0);

  function partieNeuve(s: Salle<J>): void {
    const pris = s.places.flatMap((p, i) => p ? [i] : []);
    s.partie = new Partie({ graine: Date.now() | 0, niveau: s.niveau, parEquipe: PAR_EQUIPE, humains: pris });
    s.histoire.fill(0); s.evenements.length = 0; s.envoye = {}; s.ecrivain = ecrivainAssaut(); s.fiches = []; s.dernierEnvoi = 0; s.envoiT = 0; s.fin = 0;
    s.partie.compenser(passe(s));
    noter(s);
    for (const p of s.places) if (p) { p.attente = false; p.entiere = true; p.g++; p.coups.length = 0; p.demandes.length = 0; p.entree = null; }
  }

  // le soldat visé, où le tireur le voyait
  function passe(s: Salle<J>): (tireur: Soldat, cible: Soldat) => Soldat {
    const ombre = soldatVide(0);
    return (tireur, cible) => {
      const coup = s.places[tireur.id]?.coups[0];
      if (!coup) return cible;
      const maintenant = s.partie.etat.pas, vu = Math.max(maintenant - RETARD_TIR_MAX, Math.min(maintenant - 1, coup.c[2]));
      const k = (((vu % HISTOIRE) + HISTOIRE) % HISTOIRE) * SIEGES * 5 + cible.id * 5, h = s.histoire;
      // pas encore d'histoire à ce pas (début de partie) : tel qu'il est
      if (!h[k + 3]) return cible;
      ombre.x = h[k]; ombre.y = h[k + 1]; ombre.z = h[k + 2]; ombre.hauteur = h[k + 3]; ombre.accroupi = !!h[k + 4];
      return ombre;
    };
  }
  function noter(s: Salle<J>): void {
    const e = s.partie.etat, debut = (e.pas % HISTOIRE) * SIEGES * 5;
    for (const q of e.soldats) s.histoire.set([q.x, q.y, q.z, q.hauteur, q.accroupi ? 1 : 0], debut + q.id * 5);
  }

  /** La position annoncée est-elle atteignable depuis celle que la partie tient ? */
  function admise(s: Soldat, e: Entree, dt: number): boolean {
    const m = mondeAssaut(), h = e.posture & P_ACCROUPI ? HAUT_ACCROUPI : HAUT_DEBOUT;
    const dx = e.x - s.x, dy = e.y - s.y;
    if (dx * dx + dy * dy > (V_COURSE * 1.2 * dt + MARGE_M) ** 2) return false;
    // ni sous le sol, ni plus haut qu'un saut depuis là où il était
    if (e.z < -0.1 || e.z > 7 || e.z - s.z > 1.7) return false;
    if (chevauche(m, e.x, e.y, e.z + 0.05, h - 0.1, 0.15)) return false;
    // pas au travers d'une boîte : à hauteur de poitrine, depuis la position tenue
    return visible(m, { x: s.x, y: s.y, z: Math.max(s.z, e.z) + 1 }, { x: e.x, y: e.y, z: Math.max(s.z, e.z) + 1 });
  }

  function commander(s: Salle<J>, p: Place<J>, i: number, now: number): void {
    const q = s.partie.etat.soldats[i], c = s.commandes.get(i) ?? commandeVide();
    s.commandes.set(i, c);
    const e = p.entree;
    p.entree = null;
    if (e) {
      p.posture = e.posture;
      c.yaw = e.yaw; c.pitch = e.pitch;
      const phase = s.partie.etat.phase;
      if (!q.vivant || phase === 'achat') { s.partie.imposer(i, q, e.yaw, e.pitch, !!(e.posture & P_ACCROUPI)); p.bouge = now; }
      else if (admise(q, e, Math.min(CUMUL_S, (now - p.bouge) / 1000))) { s.partie.imposer(i, e, e.yaw, e.pitch, !!(e.posture & P_ACCROUPI)); p.bouge = now; }
      else { p.g++; p.bouge = now; }
    }
    c.accroupi = !!(p.posture & P_ACCROUPI); c.viser = !!(p.posture & P_VISE); c.utiliser = !!(p.posture & P_UTILISE); c.marche = !!(p.posture & P_MARCHE);
    c.achat = null; c.arme = null; c.grenade = null; c.recharger = false; c.lacher = false;
    const d = p.demandes.shift();
    if (d) {
      if ('achat' in d) c.achat = d.achat;
      else if ('arme' in d) c.arme = d.arme as Commande['arme'];
      else if ('grenade' in d) c.grenade = d.grenade;
      else if ('recharger' in d) c.recharger = true;
      else c.lacher = true;
    }
    while (p.coups.length && now - p.coups[0].t > COUP_MS) p.coups.shift();
    const coup = p.coups[0];
    // au coup par coup, la détente doit être relâchée entre deux coups
    const auto = q.enMain in ARMES && ARMES[q.enMain as keyof typeof ARMES].auto;
    c.tir = !!coup && (auto || !p.tirait);
    if (coup) {
      c.yaw = coup.c[0]; c.pitch = coup.c[1];
      q.yaw = c.yaw; q.pitch = Math.max(-1.5, Math.min(1.5, c.pitch));
    }
    p.tirait = c.tir;
  }

  function pas(s: Salle<J>, now: number): void {
    const partie = s.partie;
    const avant: number[] = [];
    s.places.forEach((p, i) => { if (p && !p.attente) { commander(s, p, i, now); avant[i] = partie.cadenceDe(i); } });
    partie.pas(s.commandes);
    s.places.forEach((p, i) => { if (p && !p.attente && p.coups.length && partie.cadenceDe(i) > avant[i]) p.coups.shift(); });
    noter(s);
    let debut = false;
    for (const e of partie.evenements) { s.evenements.push(ecrireEvenement(e)); if (e.type === 'debutManche') debut = true; }
    if (debut) for (let i = 0; i < SIEGES; i++) {
      const p = s.places[i];
      if (!p) continue;
      if (p.attente) { p.attente = false; partie.prendre(i); s.commandes.delete(i); }
      p.g++; p.bouge = now; p.coups.length = 0; p.demandes.length = 0; p.entree = null;
    }
  }

  /** L'état à envoyer ; `entier` : tout, pour qui arrive ; sinon ce qui a changé depuis le dernier envoi. */
  function corps(s: Salle<J>, entier: boolean): Corps {
    const o = ecrireEtat(s.partie.etat);
    const sortie: Record<string, unknown> = { n: s.partie.etat.pas, m: o.m, p: o.p };
    for (const k of ['c', 'g', 'u', 'a'] as const) {
      const t = JSON.stringify(o[k]);
      if (entier || s.envoye[k] !== t) sortie[k] = o[k];
      if (!entier) s.envoye[k] = t;
    }
    const f: unknown[] = [];
    o.f.forEach((l, i) => {
      const t = JSON.stringify(l);
      if (entier || s.fiches[i] !== t) f.push([i, ...l]);
      if (!entier) s.fiches[i] = t;
    });
    if (f.length) sortie.f = f;
    if (!entier && s.evenements.length) { sortie.v = s.evenements; }
    // la liste des événements part avec le message, la salle en reprend une neuve
    if (!entier) s.evenements = [];
    return sortie as unknown as Corps;
  }
  const moi = (s: Salle<J>, i: number): [number, number, number] => [s.places[i]!.g, s.places[i]!.attente ? 1 : 0, Math.round(s.partie.etat.soldats[i].aveugle * 100)];
  const dit = (c: Corps): string => JSON.stringify(c).slice(1);
  const bienvenue = (s: Salle<J>, i: number): void => emettre(s.places[i]!.j, `{"t":"as","e":"bienvenue","s":${i},"moi":[${moi(s, i)}],${dit(corps(s, true))}`);
  /** Le même état pour toute la salle, écrit une fois par forme ; seul `moi` est propre à chaque téléphone. */
  function diffuser(s: Salle<J>): void {
    const c = corps(s, false), suite = s.ecrivain.suite(c);
    let texte: string | undefined, entier: Uint8Array | undefined;
    s.dernierEnvoi = s.partie.etat.pas; s.envoiT = Date.now();
    s.places.forEach((p, i) => {
      if (!p) return;
      const [g, attente, aveugle] = moi(s, i);
      if (!p.binaire) emettre(p.j, `{"t":"as","e":"s","moi":[${g},${attente},${aveugle}],${texte ??= dit(c)}`);
      else emettre(p.j, trameAssaut(p.entiere, g, !!attente, aveugle, p.entiere ? entier ??= s.ecrivain.entier(c.v) : suite));
      p.entiere = false;
    });
  }

  function libere(s: Salle<J>, i: number): void {
    const p = s.places[i];
    if (!p) return;
    ou.delete(p.j); s.places[i] = null; s.commandes.delete(i);
    if (!p.attente) s.partie.rendre(i);
    if (!humains(s)) salles.delete(s);
    arretSiVide();
  }
  function arretSiVide(): void {
    if (!salles.size) { clearInterval(horloge); horloge = undefined; }
  }
  /** Toute la salle dehors, sans toucher à sa partie : chaque téléphone reprend seul. */
  function fermer(s: Salle<J>, why?: 'quota'): void {
    for (const p of s.places) if (p) { ou.delete(p.j); dire(p.j, { t: 'as', e: 'sorti', why }); }
    salles.delete(s);
    arretSiVide();
  }

  function tour(): void {
    const now = Date.now(), ecoule = now - dernier, plein = trafic(octets());
    dernier = now;
    for (const s of [...salles]) {
      // une salle en faute ferme seule : le relais et les autres salles continuent
      try {
        if (plein >= 2) fermer(s, 'quota'); else animer(s, now, ecoule, plein);
      } catch (e) {
        console.error('assaut : salle fermée,', (e as Error).name);
        fermer(s);
      }
    }
  }

  function animer(s: Salle<J>, now: number, ecoule: number, plein: number): void {
    for (let i = 0; i < SIEGES; i++) {
      const p = s.places[i];
      if (p && now - p.vu > MUET_MS) { dire(p.j, { t: 'as', e: 'sorti' }); libere(s, i); }
    }
    if (!salles.has(s)) return;
    if (s.partie.etat.phase === 'finPartie') {
      s.fin ||= now;
      // le dernier état (le vainqueur) part, puis une fois par seconde : le téléphone sait que la salle vit
      if (s.evenements.length || now - s.envoiT >= 1000) diffuser(s);
      if (now - s.fin < REVANCHE_MS) return;
      // plafond atteint : la partie est finie, aucune autre ne repart
      if (plein) { fermer(s, 'quota'); return; }
      partieNeuve(s);
      for (let i = 0; i < SIEGES; i++) if (s.places[i]) bienvenue(s, i);
      return;
    }
    // en retard (machine chargée), le temps perdu est abandonné plutôt que rattrapé d'un coup
    s.acc = Math.min(s.acc + ecoule, 10 * MS_PAS);
    while (s.acc >= MS_PAS) { s.acc -= MS_PAS; pas(s, now); }
    if (s.partie.etat.pas - s.dernierEnvoi >= ENVOI) diffuser(s);
  }

  function entrer(j: J, niveau: Niveau, binaire: boolean, now: number): void {
    if (ou.has(j)) return;
    if (trafic(octets())) { dire(j, { t: 'as', e: 'non', why: 'quota' }); return; }
    // la salle la plus remplie qui a encore une place
    let s = [...salles].filter(x => humains(x) < SIEGES).sort((a, b) => humains(b) - humains(a))[0];
    if (!s) {
      if (salles.size >= SALLES_MAX) { dire(j, { t: 'as', e: 'non', why: 'complet' }); return; }
      s = { partie: undefined as unknown as Partie, niveau, places: Array(SIEGES).fill(null), commandes: new Map(), histoire: new Float32Array(HISTOIRE * SIEGES * 5), evenements: [], envoye: {}, ecrivain: ecrivainAssaut(), fiches: [], dernierEnvoi: 0, envoiT: 0, acc: 0, fin: 0 };
      partieNeuve(s);
      salles.add(s);
    }
    // l'équipe qui a le moins de monde, sa première place libre
    const n = [0, 1].map(e => s.places.slice(e * PAR_EQUIPE, (e + 1) * PAR_EQUIPE).filter(Boolean).length);
    const equipe = n[1] < n[0] ? 1 : 0;
    const i = equipe * PAR_EQUIPE + s.places.slice(equipe * PAR_EQUIPE, (equipe + 1) * PAR_EQUIPE).indexOf(null);
    const attente = s.partie.etat.phase !== 'achat' && s.partie.etat.phase !== 'finPartie';
    s.places[i] = { j, attente, g: 1, vu: now, entree: null, bouge: now, posture: 0, coups: [], demandes: [], tirait: false, binaire, entiere: true };
    if (!attente) s.partie.prendre(i);
    ou.set(j, { s, i });
    if (!horloge) { dernier = now; horloge = setInterval(tour, REVEIL_MS); }
    bienvenue(s, i);
  }

  return {
    message(j, m, now) {
      if (!j.ready) return;
      const q = ou.get(j);
      switch (m.a) {
        case 'c': {
          const p = q && q.s.places[q.i];
          if (!p || !cadence(j.cd, 'asC', now, 12, 50)) return;
          const e = lireEntree(m);
          if (!e) return;
          p.vu = now;
          // une entrée d'avant la dernière position imposée ne compte plus
          if (p.attente || e.g !== p.g) return;
          const moiS = q.s.partie.etat.soldats[q.i];
          if (e.coups.length || e.demandes.length || Math.abs(e.x - moiS.x) + Math.abs(e.y - moiS.y) > 0.05 || Math.abs(e.yaw - moiS.yaw) > 0.01) j.actif = now;
          p.entree = e;
          for (const c of e.coups) if (p.coups.length < COUPS_MAX) p.coups.push({ c, t: now });
          for (const d of e.demandes) if (p.demandes.length < DEMANDES_MAX) p.demandes.push(d);
          break;
        }
        case 'combien': if (cadence(j.cd, 'asN', now, 4, 1000)) { dire(j, { t: 'as', e: 'combien', n: total(), max: SALLES_MAX * SIEGES }); void chauffer(); } break;
        case 'entre': {
          if (!cadence(j.cd, 'asEntre', now, 4, 2000)) return;
          if (m.p !== ASSAUT_PROTO) { dire(j, { t: 'as', e: 'non', why: 'version' }); return; }
          const niveau = NIVEAUX_ID.includes(m.niv as Niveau) ? m.niv as Niveau : 'normal';
          const binaire = m.b === 1;
          j.actif = now; j.cd.asVeut = 1;
          if (chaud) { delete j.cd.asVeut; entrer(j, niveau, binaire, now); }
          // parti ou ravisé pendant la chauffe : personne n'entre
          else void chauffer().then(() => { if (j.cd.asVeut) { delete j.cd.asVeut; entrer(j, niveau, binaire, Date.now()); } });
          break;
        }
        case 'sort': delete j.cd.asVeut; if (q) libere(q.s, q.i); break;
      }
    },
    quitte(j) { delete j.cd.asVeut; const q = ou.get(j); if (q) libere(q.s, q.i); },
    arreter() { clearInterval(horloge); horloge = undefined; salles.clear(); ou.clear(); },
    etat: () => ({ salles: salles.size, horloge: horloge !== undefined, parties: [...salles].map(s => s.partie), octets: octets() }),
  };
}
