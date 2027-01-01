// Le monde du Grand Prix (T733), propre à ce téléphone : on y arrive par la cabine orange de la ligne de départ (T737b), au volant,
// en queue de grille. Tout le monde roule en monoplace : moi dans celle de la Concorde, les sept concurrents empruntent les
// premières voitures de la circulation, repeintes en F1 le temps de la course (mêmes maillages instanciés) ; le reste de la
// circulation et les voitures partagées sont mis de côté, puis rendus à la sortie. La course va des palais à l'Étoile : ses
// cinq lieux sont chargés et gardés ouverts ; le décompte les attend, un temps borné (T736b, `peutPartir`).
import { enGp, fixerGp } from './gp-etat';
import { collideCars, F1_CAR, stepCar, type CarInput, type CarState } from '@shared/car';
import { agiteDamier, agiteVert, BARRIERES, classement, COULOIR, distanceCouloir, FEUX, feuxAllumes, feuxVerts, grille, LIEUX, nouvelleCourse, peutPartir, stepCourse, texteAttente, TOURS, type Course } from '@shared/gp';
import { piloter, trajectoire } from '@shared/gp-pilote';
import { INDISPONIBLE, nouveauDrs, ouvrirDrs, OUVERT, reglageDrs, stepDrs } from '@shared/drs';
import { COURSE, devantPorte, ARRET, HOTE, TOUTES_CABINES } from '@shared/passage';
import { poserRuban, STATICS } from '@shared/world';
import { desinscrire, inscrire } from '@shared/zones';
import { F1_SLOT } from '@shared/proto';
import { gardeeRatee, gardeesPretes, garderZones, gelerPres, insisterGardees } from '../zones/zones';
import { deblayer } from '../zones/deblai';
import { decorGp, RUBAN, type DecorGp } from '../decor/gp';
import type { PaquetZone } from '../zones/paquet';
import { carteGp, type CarteGp } from './gp-carte';
import { pilotesGp, type PilotesGp } from './gp-pilotes';
import { buildLabel } from '../decor/outils';
import { aPlusieurs, brancherSalon, entrerSalon, nomPilote, pasSalon, session } from './gp-salon';
import { bloc, ordinal, t as texte } from './langue';
import { fmtTime } from '@shared/lap';
import { ai, body, cars, DT, el, fleet, fleetColors, fleetModels, meBody, scene, walker } from './monde';
import { ajouterUsageMonter, auVolant, driving, leaveCarTo, mode } from './voiture';
import { ding } from '../audio';
import { readCarInput } from '../input';
import { reglerF1 } from '../tuning';
import { neuve } from './explosions';
import { pasSigne } from './gp-aspi';
import { arretRecordGp, brancherRecordGp, departRecordGp, montrerArriveeGp, pasRecordGp } from './gp-record';
import { hypot } from '@shared/maths';

// Rien ne s'exécute à l'import (cycle avec la voiture et le réseau) : tout se branche par `brancherGp`, depuis jeu/passage.ts
let decor: DecorGp, hud: HTMLElement, feux: HTMLElement, note: HTMLElement, tour: HTMLElement, rangEl: HTMLElement, temps: HTMLElement, rampe: HTMLElement, carte: CarteGp | null = null, pilotes: PilotesGp;
const RANG_CACHE = -9500, PILOTES_IA = 7;
/** Seul : les teintes des sept concurrents (la mienne garde la sienne, celle de la Concorde). À plusieurs : gp-pilotes.ts. */
const TEINTES = [0x1466c8, 0xf2f2f2, 0x15171b, 0xf07818, 0x1e9e5a, 0xf2c21a, 0x8a2bb8];
/** Le couloir de la piste, dégagé dans chaque lieu avant qu'il se monte : sous les murets, et à moins d'1 m d'eux. */
const degager = (p: PaquetZone): void => deblayer(p, distanceCouloir, 0, 1);
/** `prets` : combien des lieux de la course sont là ; `attente` : depuis quand on les attend (s de jeu, toute la visite) ; `vert` : le
 *  décompte peut courir ; `courue` : le numéro de la course à plusieurs montrée (0 : seul) ; `souci` : le dernier échec d'un lieu, montré à l'écran. */
let course: Course | null = null, courue = 0, prets = 0, attente = 0, vert = false, souci = '';

// Ce que le monde emprunte et rend : les places des voitures partagées et l'état de la circulation
let autosAvant: { x: number; y: number; h: number }[] = [], circuAvant: { x: number; y: number; h: number; v: number; gone: number }[] = [];
const modelesAvant: number[] = [], teintesAvant: number[] = [];
let maTeinte = 0;
const autos: CarState[] = [], entrees: CarInput[] = Array.from({ length: PILOTES_IA }, () => ({ steer: 0, throttle: 0, brake: 0, handbrake: false }));

// T759 : le DRS de chacun, ses commandes du pas, et l'ouverture dessinée de son volet (0 fermé, 1 ouvert, en VOLET_T secondes)
const VOLET_T = 0.15, gaz = new Float32Array(PILOTES_IA + 1), frein = new Float32Array(PILOTES_IA + 1), volets = new Float32Array(PILOTES_IA + 1);
let drs = nouveauDrs();
// B1160 : « ASPIRATION » au-dessus du DRS ; la page n'est touchée que quand le signe change
const signe = { vu: false, t: 0 };
let aspi: HTMLElement;
function signaler(part: number, court: boolean): void { const avant = signe.vu; if (pasSigne(signe, part, DT, court) !== avant) aspi.hidden = !signe.vu; }
const place = (k: number): number => k === 0 ? F1_SLOT : cars.length + k - 1;
function sansDrs(): void { drs = nouveauDrs(); reglerF1(F1_CAR); signaler(0, false); volets.fill(0); for (let k = 0; k <= PILOTES_IA; k++) fleet.volet(place(k), 0); }
/** T764 : le volet d'une voiture conduite ailleurs s'ouvre là-bas ; sans gaz, il reste fermé ici. */
const ici = (k: number): boolean => session.ou !== 'course' || session.mienne(k);
function pasDrs(c: Course): void {
  const moi = readCarInput(); gaz[0] = moi.throttle; frein[0] = moi.brake;
  for (let k = 1; k <= PILOTES_IA; k++) { gaz[k] = ici(k) ? entrees[k - 1].throttle : 0; frein[k] = entrees[k - 1].brake; }
  stepDrs(drs, c, autos, gaz, frein, DT); reglerF1(reglageDrs(drs, 0));
  signaler(drs.aspi[0], c.ph === 'course' && c.pilotes[0].fini === Infinity);
  for (let k = 0; k <= PILOTES_IA; k++) {
    const but = (ici(k) ? drs.etat[k] === OUVERT : session.volets[k]) ? 1 : 0; if (volets[k] === but) continue;
    volets[k] = but ? Math.min(1, volets[k] + DT / VOLET_T) : Math.max(0, volets[k] - DT / VOLET_T); fleet.volet(place(k), volets[k]);
  }
}
/** Mon DRS, pour son bouton (actions/drs.ts) : son état (shared/drs.ts), −1 quand je ne cours pas. */
export const monDrs = (): number => course && course.pilotes[0].fini === Infinity ? drs.etat[0] : -1;
export function ouvrirMonDrs(): void {
  if (monDrs() <= INDISPONIBLE) return;
  const moi = readCarInput(); if (ouvrirDrs(drs, 0, moi.throttle, moi.brake)) reglerF1(reglageDrs(drs, 0));
}

export function entrerGp(): void {
  if (enGp()) return; fixerGp(true); course = null; prets = attente = 0; souci = '';
  autosAvant = cars.map(c => ({ x: c.s.x, y: c.s.y, h: c.s.h }));
  circuAvant = ai.map(a => ({ x: a.st.x, y: a.st.y, h: a.st.h, v: a.v, gone: a.gone }));
  cars.forEach((c, i) => poser(c.s, 0, RANG_CACHE - i * 20, 0));
  ai.forEach(a => { a.gone = 0; poser(a.st, 4000, 4000, 0); a.v = 0; });
  STATICS.push(...BARRIERES); inscrire(COULOIR); garderZones(LIEUX, degager); poserRuban(RUBAN);
  maTeinte = fleetColors[F1_SLOT];
  for (let k = 0; k < PILOTES_IA; k++) { modelesAvant[k] = fleetModels[cars.length + k]; teintesAvant[k] = fleetColors[cars.length + k]; fleetModels[cars.length + k] = 2; fleetColors[cars.length + k] = TEINTES[k]; }
  // tracée une fois, écran noir, à la première course : qui n'y vient pas ne la paie pas
  carte ??= carteGp(el('gpCarte') as HTMLCanvasElement, TEINTES);
  // T1303 : les devantures en haute définition partent avant que le soir ne tombe, et ne reviennent qu'avec la lumière de la place
  gelerPres(true); decor.montrer(true); body.classList.add('gp');
}
export function sortirGp(): void {
  if (!enGp()) return; fixerGp(false); course = null; sansDrs(); arretRecordGp(); session.sortir(); pilotes.oter(); fleetColors[F1_SLOT] = maTeinte;
  for (const b of BARRIERES) { const i = STATICS.indexOf(b); if (i >= 0) STATICS.splice(i, 1); }
  // T737b : le lieu de la cabine se remonte avec ses arbres pendant l'écran noir du retour ; jeu/passage.ts le relâche ensuite
  desinscrire(COULOIR.nom); garderZones([HOTE]); poserRuban(0);
  for (let k = 0; k < PILOTES_IA; k++) { fleetModels[cars.length + k] = modelesAvant[k]; fleetColors[cars.length + k] = teintesAvant[k]; }
  cars.forEach((c, i) => { const q = autosAvant[i]; poser(c.s, q.x, q.y, q.h); c.px = q.x; c.py = q.y; c.ph = q.h; });
  ai.forEach((a, i) => { const q = circuAvant[i]; poser(a.st, q.x, q.y, q.h); a.v = q.v; a.gone = q.gone; });
  decor.montrer(false); gelerPres(false); body.classList.remove('gp'); hud.classList.remove('fini', 'depart');
}
/** T1322 : sur la grille, mes roues avant suivent le manche alors que la voiture est tenue (`s.steer` reste nul : le départ ne change pas).
 *  Au vert, cet écart s'efface au rythme où la simulation braque à son tour : manche tenu, la roue ne bouge pas. Ajouté au braquage dessiné. */
let surGrille = 0;
export const braquageGrille = (): number => surGrille;
function braquerGrille(attend: boolean): void { surGrille += ((attend ? readCarInput().steer * F1_CAR.steerMax : 0) - surGrille) * Math.min(1, F1_CAR.steerResponse * DT); }
function poser(s: CarState, x: number, y: number, h: number): void { s.x = x; s.y = y; s.h = h; s.vx = s.vy = s.vf = s.slip = s.steer = s.hit = 0; }

/** La grille et le décompte ; à plusieurs, les places que le serveur a données (T764). */
function partir(): void {
  surGrille = 0; course = session.ou === 'course' ? session.course() : nouvelleCourse(); courue = session.etat?.n ?? 0; vert = false; insisterGardees(true); neuve(F1_SLOT); sansDrs(); hud.classList.remove('fini'); dernier = '';
  pilotes.partir(session.ou === 'course' ? session : null, nomPilote); carte!.peindre(session.ou === 'course' ? pilotes.teintes : null, pilotes.humains);
  course.grille.forEach((rang, k) => {
    const g = grille(rang);
    if (k === 0) { const c = cars[F1_SLOT]; poser(c.s, g.x, g.y, g.h); c.px = g.x; c.py = g.y; c.ph = g.h; }
    else poser(ai[k - 1].st, g.x, g.y, g.h);
  });
  decor.allumer(0);
  // la trajectoire des concurrents se calcule une fois, sous le voile : pas d'à-coup au vert
  trajectoire(0);
  auVolant(F1_SLOT); departRecordGp(cars[F1_SLOT].s);
}

const reglage = (k: number) => reglageDrs(drs, k), voletOuvert = (k: number): boolean => drs.etat[k] === OUVERT;
/** La course seule : les sept concurrents conduits ici. */
function pasSeul(c: Course): void {
  if (c.ph !== 'feux') for (let k = 1; k <= PILOTES_IA; k++) { const f1 = reglage(k); stepCar(autos[k], piloter(c, autos, k, f1, DT, entrees[k - 1]), f1, DT); }
  // mêmes chocs de carrosserie pour tous ; ni dégâts ni explosion en course
  for (let a = 0; a < autos.length; a++) for (let b = a + 1; b < autos.length; b++) collideCars(autos[a], autos[b], F1_CAR);
  stepCourse(c, autos, DT, vert);
}

/** Un pas, après les voitures : attend la fin du passage (`libre`), puis fait courir. */
export function stepGp(): void {
  if (!enGp()) return;
  // on ne part qu'une fois la séquence de la cabine finie
  if (!course) { if (!body.classList.contains('passage')) { partir(); if (aPlusieurs()) entrerSalon(); } return; }
  pasSalon(hud); if (session.ou === 'course' && courue !== session.etat!.n) partir();
  if (mode !== 'car' || driving !== F1_SLOT) auVolant(F1_SLOT);
  const c = course, moi = cars[F1_SLOT].s;
  autos.length = 0; autos.push(moi); for (let k = 0; k < PILOTES_IA; k++) autos.push(ai[k].st);
  braquerGrille(c.ph === 'feux');
  if (c.ph === 'feux') {
    const g = grille(c.grille[0]); poser(moi, g.x, g.y, g.h);
    if (!vert) {
      prets = gardeesPretes(); attente += DT; souci = gardeeRatee() || souci; vert = peutPartir(prets, attente);
      // un lieu manquant ne se redemande plus que de loin en loin une fois en course
      if (vert) insisterGardees(false);
    }
    // T764 : dans la salle d'attente, ma voiture est sur la grille, les lieux se chargent, rien d'autre ne court
    if (session.ou === 'salon') return;
  }
  if (session.ou === 'course') session.pas(c, autos, entrees, reglage, voletOuvert, vert, DT); else pasSeul(c);
  for (let k = 1; k <= PILOTES_IA; k++) ai[k - 1].v = hypot(autos[k].vx, autos[k].vy);
  pasDrs(c); pasRecordGp(c, moi, DT);
  if (feuxVerts(c)) decor.allumer(FEUX, true); else decor.allumer(feuxAllumes(c));
  decor.agiter(DT, agiteVert(c), agiteDamier(c)); carte!.suivre(autos); pilotes.suivre(autos);
  afficher(c);
}

// --- Affichage : feux (la rampe de l'écran répète celle du portique, T756), tour, place, meilleur tour, résultats ---
let dernier = '';
const RIEN = ['', ''] as const, AUTRES = ['', texte('gpAutres')] as const;
function afficher(c: Course): void {
  const moi = c.pilotes[0], ordre = c.enLigne && session.etat?.cl ? session.etat.cl.map(p => session.rangLocal(p)) : classement(c), pos = ordre.indexOf(0) + 1;
  const [titre, sous] = vert ? session.ou === 'course' && session.temps() === null ? AUTRES : RIEN : texteAttente(prets, attente, souci, texte), feu = titre ? titre : moi.fini !== Infinity && c.ph !== 'fini' ? ordinal(pos) : '';
  const n = Math.min(TOURS, moi.tour + 1), chrono = moi.fini !== Infinity ? moi.fini : Math.max(0, c.t), rouges = feuxAllumes(c), verts = feuxVerts(c);
  const cle = `${feu}|${n}|${pos}|${c.ph}|${Math.floor(chrono * 10)}|${rouges}|${sous}|${verts}`;
  if (cle === dernier) return;
  // un bip par feu qui s'allume, un autre au vert
  const avant = dernier.split('|');
  if (rouges > Number(avant[5] ?? 0)) ding(false); else if (verts && avant[7] !== 'true') ding(true); else if (feu !== avant[0] && feu && vert) ding(false);
  dernier = cle;
  hud.classList.toggle('depart', vert && (c.ph === 'feux' || verts)); rampe.className = verts ? 'vert' : `f${rouges}`;
  feux.textContent = feu; note.textContent = sous; tour.textContent = texte('tourCompte', { a: n, b: TOURS }); rangEl.textContent = bloc(`${ordinal(pos)} / ${c.pilotes.length}`);
  temps.textContent = moi.meilleur !== Infinity ? texte('gpMeilleur', { t: fmtTime(chrono), m: fmtTime(moi.meilleur) }) : fmtTime(chrono);
  if (c.ph === 'fini' && !hud.classList.contains('fini')) {
    hud.classList.add('fini');
    montrerArriveeGp(ordre.map((k, i) => { const p = c.pilotes[k], arrive = p.fini !== Infinity;
      return { rang: i + 1, nom: nomPilote(k), valeur: arrive ? fmtTime(p.fini) : texte('gpAuTour', { n: Math.min(TOURS, p.tour + 1) }), moi: k === 0, enCours: !arrive }; }),
    [{ texte: texte('rejouerSki'), principal: true, fait: encore }, { texte: texte('quitter'), fait: () => quitter() }]);
  }
}

let quitter: () => void = () => {};
/** REJOUER : à plusieurs, on se retrouve dans la salle d'attente. */
function encore(): void { if (!enGp() || !course) return; if (aPlusieurs()) entrerSalon(); else session.sortir(); partir(); }
/** Au chargement : le décor (caché), l'écran et ses boutons. « Quitter » pose le joueur à pied devant la cabine, d'où le
 *  passage le ramène (`rentrer`, fourni par jeu/passage.ts). MONTER ne sert à rien en course. */
export function brancherGp(rentrer: () => void): void {
  decor = decorGp(scene); brancherRecordGp();
  pilotes = pilotesGp(scene, buildLabel, () => [maTeinte, ...TEINTES], (k, t) => { fleetColors[place(k)] = t; });
  hud = el('gp'); feux = el('gpFeux'); note = el('gpNote'); tour = el('gpTour'); rangEl = el('gpPlace'); temps = el('gpTemps'); rampe = el('gpRampe'); aspi = el('gpAspi'); aspi.textContent = texte('aspiration');
  quitter = (): void => {
    if (!enGp() || !course) return;
    const cab = TOUTES_CABINES[COURSE], p = devantPorte(cab, ARRET);
    leaveCarTo(p.x, p.y, cab.h + Math.PI); meBody.down = meBody.stag = 0; walker.vx = walker.vy = 0; course = null; sansDrs(); arretRecordGp(); session.sortir(); pasSalon(hud); pilotes.oter();
    body.classList.remove('gp'); hud.classList.remove('fini', 'depart'); rentrer();
  };
  brancherSalon(hud, quitter, t => session.trame(t, courue && session.ou === 'course' ? course : null, autos));
  el('gpQuitter').onclick = quitter;
  ajouterUsageMonter({ pret: () => false, prend: () => enGp() && course !== null, libelle: () => texte('monter'), aria: () => texte('monterAria'), icone: 'monter' });
}
/** Ce que les autres joueurs voient de moi pendant la course : debout devant la cabine. */
export const etatAbsent = () => ({ m: 0, x: walker.x, y: walker.y, h: walker.h, steer: 0, tl: 0, z: 0, fy: 0, bh: 0 });
