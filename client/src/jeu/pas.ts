// Pas de simulation (1/60 s) et envoi réseau.
import { hypot } from '@shared/maths';
import { huggable, stepNpcs } from './pnj';
import { pasCaracteres } from './caracteres-pas';
import { barrieres, fouleDort, stepZones } from './zones';
import { partPermise, surBarriere } from '@shared/portes';
import { zoneOccupee } from './zones-mobiles';
import { carVsCircle, carVsProps, collideCars, ecartV, HAUT_AUTO, heurt, IDLE_INPUT, makeCar, rayonV, stepCar } from '@shared/car';
import { stepLap } from '@shared/lap';
import { guidonLibre, stepCabre, versAngle } from '@shared/cabre';
import { FAUCHE_V, heurteAuto, pousse } from '@shared/contacts';
import { stepContacts } from './contacts';
import { charge, stepPatine, stepRoule } from '@shared/drift';
import { guide } from '@shared/looping';
import { hauteurPente } from '@shared/pentes';
import { maPente, pasEnVol, pasPied, reliefDe, solDe, suivreRelief } from './relief';
import { memeHauteur } from './assiette';
import { enLAir, entreLooping, looping } from './looping';
import { COINS, HUG_RANGE, MIN_LAP_S } from '@shared/proto';
import type { Resultat } from './carte-resultat';
import { noter } from './records';
import { debut as debutTrace, finir as finirTrace, makeTrace, noter as noterTrace, suivreTour } from '@shared/trace/trace';
import { piecesCachees } from './partage';
import { annoncerGrimpe, escalader, grimpeurs, majEntour, niveauDistant } from './escalade';
import { memeNiveau } from '@shared/punch';
import { VOIES } from '@shared/proto';
import { aiTakeable, choisirVoies, restoreAi, retireAi, stepTraffic, followAi } from '@shared/traffic';
import { pontOuvert } from '@shared/demi-tour';
import { knockPed, stepPeds, type Autre } from '@shared/peds';
import { stepPied, type Pied } from '@shared/escalade';
import { FY_ASSIS } from '@shared/siege';
import { jeSuisAssis, pasMonSiege } from './siege';
import { enTrott, maTrott, pasMaTrott, pasTrotts } from './trottinette';
import { contourner } from '@shared/contourne';
import { GENRES } from '@shared/montures';
import { M_DESCEND, M_MONTE, poidsTrott } from '@shared/trottinette';
import { free, lunging, tickActor } from '@shared/actor';
import { aloft, BAL_REACH_Z, driftFlight, flying, holding, nearBalloon, pedWantsBalloon, startFlight, stepBalloons } from '@shared/balloon';
import { stepClosures } from '@shared/world';
import { nearCrowd } from '@shared/concert';
import { ACT_TAKE } from '../people';
import { readCarInput, readStick } from '../input';
import { car as carCfg, carOf } from '../tuning';
import { ding, honk, thud } from '../audio';
import { net, sendHit, sendLap, sendState } from '../net';
import { ai, AI_N, allCarStates, avoid, balloons, cars, coinGot, coins, crowd, DT, folk, honkAt, lap, meBody, minds, obstacles, PED_N, pedCars, pedFlyIn, pedGo, peds, pedSt, shown, specPos, TOUCH_MS, TOUR_CLE, walker, world, wPrev, pedVus } from './monde';
import { etatAbsent, stepGp } from './gp';
import { enGp } from './gp-etat';
import { enMatch } from './match-etat';
import { pasDuMatch } from './match-vue';
import { carFree, driving, knockPropBy, mode, myState } from './voiture';
import { hitAt, hugPair, lulled, PEDK, pedTakeBalloon, posing, RK, sepFromPeople, sepVolBas, SPEC_HUG, stepHugs, tenirEtreintes } from './calins';
import { acts, stepImpacts } from './coups';
import { canAct, duoCamStep, knockKey, stepDuos } from './plaquage';
import { crash, derive, enVrille, horsService, obstacle, parkedHit, reglages, stepEpaves, tonneau, vrille } from './explosions';
import { FIXE, MOBILIER } from '@shared/dommages';
import { propNearest } from '@shared/world';
import { arcTient, etapeReseau } from './arc';
import { setNearPlayer, setNearSpec, setNearCar, setNearBal, nowMs, setShake, shake, footYaw, enSaut, parisFige } from './etat';
import { remotes, simulated } from './reseau';
import { specSkipEnf, stepConcert } from './foule';
import { pasVieZone, vieLa } from './vie-zones';
import { placeProche, stepGarees } from './garees';
import { touchesActions, pasActions } from './actions';
import { stepPassage } from './passage';
import { skiTient } from './descente';
import { courir } from './sprint';
import { devie, oublierBouscule } from './bousculade';
import { enManege } from './foire';
import { surMesJambes } from './jambes';
import { enNoel } from '../decor/noel';
import { placerElephants, stepElephants } from './elephants';
import { garerCirculation, gelee, marche, pasGlisse, patiner, retenir } from './noel';
import { enTir, stepBiathlon } from './biathlon';
import { guider, pasStade } from './stade';
import { figePolice, pasPoliceJeu } from './police';

/** Tour ou collecte qui vient de finir, et les records d'avant ; l'interface le prend et en fait la carte. */
export interface Fin { jeu: 'tour' | 'etoiles'; score: number; perso: number | null; absolu: Resultat['absolu'] }
let fin: Fin | null = null;
export function prendreFin(): Fin | null { const f = fin; fin = null; return f; }
export let coinCount = 0;
export let coinT0 = 0;
const traceTour = makeTrace(), traceEtoiles = makeTrace();
export let coinDoneAt = 0;
export let coinBest: number | null = null;
export let camLift = 0;
export let camBal = 0;
try { const b = parseFloat(localStorage.getItem('obelisque.coins') ?? ''); if (b > 0) { coinBest = b; } } catch { /* ignoré */ }
// B421 : les personnes à éviter de chaque pas, un objet par rang gardé d'un pas à l'autre (stepPeds les lit sans les garder)
const aEviter: Autre[] = [];
function eviter(x: number, y: number, fast: boolean, gisant: boolean, vx: number, vy: number): void {
  const a = aEviter[avoid.length] ??= { x: 0, y: 0, fast: false, gisant: false, vx: 0, vy: 0 };
  a.x = x; a.y = y; a.fast = fast; a.gisant = gisant; a.vx = vx; a.vy = vy; avoid.push(a);
}
const detour = { x: 0, y: 0 };
/** T721 : une téléportation annule la chasse aux pièces en cours (jamais terminée ni améliorée par un saut). */
export function annulerPieces(): void {
  if (coinDoneAt || !coinCount) return;
  coinCount = 0; coinGot.fill(false); COINS.forEach((_, i) => coins.show(i, !piecesCachees.has(i)));
}
/** T1399 : le temps passé au match ne compte pas dans la chasse aux pièces en cours. */
export function decalerPieces(ms: number): void { if (coinCount && !coinDoneAt) coinT0 += ms; }
export function step(): void {
  if (enMatch()) { pasDuMatch(); return; }
  if (parisFige) return;
  obstacles.length = 0; folk.length = 0;
  // c.s.z : la hauteur dans le looping, pour que personne au sol ne soit poussé d'en haut (B221)
  for (const c of cars) { c.s.z = c.pose.z; obstacles.push(c.s); }
  // T21 : les voitures automatiques freinent pour toute personne sur leur trajectoire (moi, autres joueurs, promeneurs ;
  // en ligne, les promeneurs sont propres à chaque téléphone et la circulation suit le serveur : ils n'en font pas partie)
  if (mode === 'foot' && !aloft(meBody.fly)) folk.push(walker);                   // au ballon, en l'air : plus sur la trajectoire (T25)
  for (let k = 0; k < remotes.length; k++) { const r = remotes[k]; if (r.m === 0 && r.fy <= BAL_REACH_Z) folk.push(r); }
  if (!net.online) {
    for (let i = 0; i < PED_N; i++) if (shown(i) && !aloft(peds[i].fly)) folk.push(pedSt[i]);
    for (let i = 0; i < AI_N; i++) if (ai[i].gone === Infinity) ai[i].gone = 5;   // de nouveau hors ligne : la remplaçante revient d'elle-même
  }
  choisirVoies(ai, net.online ? net.voies : VOIES);   // T194 : les voies et les règles que le serveur joint connaît
  if (!enGp()) stepTraffic(ai, obstacles, DT, folk, !net.online, pontOuvert());   // T788 : demi-tour sur le pont quand on y marche
  if (net.online && net.aiS && !enGp()) for (let i = 0; i < AI_N && i < net.aiS.length; i++) {
    // Voiture prise (partie) ou remplaçante revenue, d'après le serveur
    if (net.aiS[i] < 0) { if (ai[i].gone === 0) retireAi(ai, i, Infinity); continue; }
    if (ai[i].gone > 0) { restoreAi(ai, i, net.aiS[i], net.aiG?.[i] ?? ai[i].gen + 1); continue; }
    // En ligne, la circulation suit celle du serveur
    followAi(ai[i], net.aiS[i]);
  }
  garerCirculation();   // monde de Noël : personne ne roule
  stepZones(mode === 'car' ? cars[driving].s : walker, nowMs / 1000, zoneOccupee, mode === 'car', surMesJambes());   // T190 : cycle des zones (avant les lisses : il tient leur levée)
  stepClosures(ai, DT);   // barrières levantes de la rue Royale (T33a) : levées par les seules voitures automatiques en circulation
  stepGarees(driving);
  const meS = mode === 'car' ? cars[driving].s : walker;
  pasTrotts(meS);
  stepEpaves();
  for (let i = 0; i < AI_N; i++) if (ai[i].blocked > 2.2 && nowMs > honkAt[i]) {   // une voiture bloquée s'impatiente
    honkAt[i] = nowMs + 3500 + i * 150; honk(Math.max(0, 1 - hypot(ai[i].st.x - meS.x, ai[i].st.y - meS.y) / 60), 0.9 + (i % 5) * 0.06);
  }
  avoid.length = 0; eviter(meS.x, meS.y, mode === 'car' && Math.abs(cars[driving].s.vf) > 2, mode === 'foot' && (meBody.down > 0 || aloft(meBody.fly)), meS.vx, meS.vy);
  for (let k = 0; k < remotes.length; k++) { const r = remotes[k]; eviter(r.x, r.y, r.m === 1, r.m === 0 && (r.tilt > 0.3 || r.fy > BAL_REACH_Z), r.vx ?? 0, r.vy ?? 0); }
  placerElephants();
  majEntour(mode === 'foot');
  stepNpcs(); pasCaracteres(); patiner();
  stepBalloons(balloons, DT);
  // Par jeu, un promeneur qui passe près d'un ballon le prend parfois (en ligne : demandé au serveur, qui tient les poteaux)
  for (let i = 0; i < pedVus; i++) {
    const p = peds[i]; if (pedGo[i] || !free(p) || p.sur > 0 || p.lull > 0 || minds[i].fr > 0) continue;   // un ami (T22) ne prend pas de ballon ; les spectateurs non plus
    const b = pedWantsBalloon(balloons, p.st.x, p.st.y, DT); if (b < 0) continue;
    pedTakeBalloon(i, b); break;
  }
  for (const [i, t] of pedFlyIn) {                                                // prise accordée par le serveur : envol une fois au poteau
    if (t > 0) { pedFlyIn.set(i, t - DT); continue; }
    pedFlyIn.delete(i); const p = peds[i]; if (p.down <= 0 && p.stag <= 0 && p.tk === 0 && !flying(p.fly)) { startFlight(p.fly); p.st.vx = p.st.vy = 0; }
  }
  pedCars.length = 0; for (const c of cars) pedCars.push(c.s); for (const a of ai) pedCars.push(a.st);
  tenirEtreintes();
  stepPeds(peds, avoid, DT, pedGo, world.props, pedVus, pedCars, grimpeurs);   // une voiture, arrêtée ou non, ne se traverse pas (T51)                                  // bornes, potelets et feux : contournés, ou arrêtent qui titube ou tombe
  for (let i = 0; i < cars.length; i++) {
    if (!simulated(i)) continue;
    const c = cars[i], s = c.s; c.px = s.x; c.py = s.y; c.ph = s.h;
    const vf0 = s.vf;
    if (s.fin && c.cabre.a !== 0 && (i !== driving || c.tour || reliefDe(c).air || c.drift.t > 0)) versAngle(c.cabre, 0, DT);   // plus personne aux gaz : elle retombe sur ses roues
    if (i !== driving && c.patine.k) { c.patine.on = false; c.patine.k = c.patine.w = 0; }   // plus personne aux gaz
    if (looping(i, DT)) { c.yawRate = 0; c.accel = 0; continue; }   // dans la boucle : la piste conduit
    // T550 : devant une barrière de chargement encore fermée, elle est freinée d'avance
    if (i === driving) { const f = partPermise(s.x, s.y, s.vx, s.vy, ecartV(s) + rayonV(s), barrieres(), DT); if (f < 1) { s.vx *= f; s.vy *= f; } }
    vrille(i, s);   // lacet d'un choc (T67) ; stepCar la sort ensuite de tout obstacle fixe
    if (pasEnVol(c, i)) { /* T594 : en l'air, sur son élan */ }
    else if (stepRoule(c.drift, s, carOf(i), DT)) { /* en tonneau (shared/drift.ts) : personne ne la conduit */ }
    else if (i === driving) { const c0 = reglages(i); Object.assign(volant, readCarInput()); volant.steer = Math.max(-1, Math.min(1, volant.steer + derive(i, s.vf))); if (s.fin) { const v = stepCabre(c.cabre, s, volant, c0, DT); volant.steer *= guidonLibre(c.cabre); if (v > 1) { thud(Math.min(0.3, v * 0.12)); setShake(Math.max(shake, Math.min(0.16, v * 0.05))); } } guide(s, DT); if (!stepPatine(c.patine, s, volant, c0, DT)) stepCar(s, volant, c0, DT); entreLooping(i); if (!c.tour && !c.patine.on && charge(c.drift, s, volant, c0, DT)) tonneau(i); }   // voiture abîmée : elle tire d'un côté, va moins vite
    else stepCar(s, IDLE_INPUT, carOf(i), DT);
    if (s.hit > 0) { const p = parkedHit(s); if (p >= 0) crash(i, p, s.hit); else if (!surBarriere(heurt.x, heurt.y, barrieres())) obstacle(i, heurt.x, heurt.y, heurt.nx, heurt.ny, s.hit, FIXE); }   // voiture garée (fixe) : le choc vient du décor
    c.yawRate = (s.h - c.ph) / DT; c.accel = (s.vf - vf0) / DT;
    suivreRelief(c, i === driving, i === driving && (volant.throttle > 0 || volant.brake > 0));
  }
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j], si = simulated(i), sj = simulated(j);
    if ((!si && !sj) || Math.abs((a.s.z ?? 0) - (b.s.z ?? 0)) > HAUT_AUTO) continue;   // l'une en l'air ou dans le looping, l'autre dessous
    const ax = a.s.x, ay = a.s.y, bx = b.s.x, by = b.s.y;
    const ha = a.s.hit, hb = b.s.hit; a.s.hit = b.s.hit = 0;
    // Voiture tenue par un autre joueur : immobile pour ma simulation, mais le choc se dose avec sa vraie vitesse (portée par ses
    // instantanés), mesurée sur des copies, avant que collideCars n'écarte les deux voitures.
    const lui = a.remote || b.remote, vr = lui ? rapproche(a, b) : 0;
    collideCars(a.s, b.s, carCfg);
    const v = a.s.hit; a.s.hit = Math.max(ha, v); b.s.hit = Math.max(hb, v);
    // Une voiture libre que je pousse passe sous mon autorité pendant un court instant.
    if (net.online) {
      if (si && !sj && !b.remote && (b.s.x !== bx || b.s.y !== by)) b.touched = nowMs + TOUCH_MS;
      if (sj && !si && !a.remote && (a.s.x !== ax || a.s.y !== ay)) a.touched = nowMs + TOUCH_MS;
    }
    // le choc après la prise d'autorité : la voiture libre que je viens de heurter reçoit de moi son lacet et sa poussée d'épave
    if (lui ? vr > 0 : v > 0) crash(i, j, lui ? vr : v, lui ? v : -1);
  }
  // Voitures libres (poussées par une autre, ou qui glissent encore) : le mobilier les arrête ou se couche, comme pour la voiture
  // conduite (plus loin) ; rien ne traverse une borne (T21, relecture de D-3)
  for (let i = 0; i < cars.length; i++) if (i !== driving && simulated(i)) {
    const s = cars[i].s; if (s.vx * s.vx + s.vy * s.vy < 0.01 && !enVrille(i)) continue;
    carVsProps(s, carCfg, world.props, (k, v) => { knockPropBy(s, k, v); thud(0.5); couche(i, k, v); });
  }

  stepGp();   // T733 : la course (sans effet hors de son monde)
  if (mode === 'car' || skiTient() || arcTient()) oublierBouscule();
  if (mode === 'car') {
    stepPassage();   // le passage ne survit pas hors du mode à pied
    const c = cars[driving], ps = c.s, sol = !enLAir(driving);   // sol : pas en l'air dans le looping
    // Chocs avec la circulation : la voiture automatique ne dévie pas, c'est le joueur qui rebondit
    for (let k = 0; k < AI_N && sol && !enGp(); k++) {
      const a = ai[k], v = heurteAuto(ps, a.st, carCfg);
      if (v > 0) { a.v *= 0.6; crash(driving, cars.length + k, v); }
    }
    const speed = hypot(ps.vx, ps.vy);
    // Promeneurs : projetés si la voiture roule, simplement repoussés à très faible allure
    for (let i = 0; i < PED_N && sol; i++) {
      const pd = peds[i]; if (!shown(i) || pd.down > 0 || pousse(pd, ps) || aloft(pd.fly) || Math.abs(pd.st.x - ps.x) > 4 || Math.abs(pd.st.y - ps.y) > 4) continue;
      if (carVsCircle(ps, carCfg, pd.st.x, pd.st.y, 0.38, false) < 0) continue;
      if (speed > FAUCHE_V) { knockKey(i, ps.vx, ps.vy); ps.vx *= 0.95; ps.vy *= 0.95; thud(Math.min(1, speed / 14)); setShake(Math.max(shake, Math.min(0.7, speed / 25))); }
      else { const dx = pd.st.x - ps.x, dy = pd.st.y - ps.y, d = hypot(dx, dy) || 1; pd.st.x += dx / d * 0.08; pd.st.y += dy / d * 0.08; }
    }
    // Mobilier : potelets et feux se couchent sous un vrai choc, sinon ils arrêtent la voiture
    if (sol && carVsProps(ps, carCfg, world.props, (i, v) => { knockPropBy(ps, i, v); thud(0.8); setShake(Math.max(shake, 0.5)); couche(driving, i, v); }) > 0 && ps.hit > 1) thud(0.4);
    // Joueurs à pied : le choc leur est transmis, ils sont projetés
    for (let k = 0; k < remotes.length; k++) {
      const r = remotes[k];
      if (Math.abs(solDe(r) - c.pose.z) > HAUT_AUTO || r.m !== 0 || r.tilt > 0.3 || r.fy > BAL_REACH_Z || Math.abs(r.x - ps.x) > 4 || Math.abs(r.y - ps.y) > 4) continue;
      if (carVsCircle(ps, carCfg, r.x, r.y, 0.4, speed <= 1.6) < 0 || speed <= 1.6 || nowMs < (hitAt.get(r.id) ?? 0)) continue;
      hitAt.set(r.id, nowMs + 900); ps.vx *= 0.94; ps.vy *= 0.94; thud(Math.min(1, speed / 14)); setShake(Math.max(shake, 0.6));
      sendHit(r.id, ps.vx, ps.vy); knockKey(RK(r.id), ps.vx, ps.vy);
    }
    if (c.s.hit > 3) setShake(Math.min(1, c.s.hit / 14));
    const persoTour = lap.best; stepLap(lap, c.px, c.py, c.s.x, c.s.y, DT);
    const trTour = suivreTour(traceTour, lap, c.s.x, c.s.y);
    if (lap.justFinished && lap.last !== null) { sendLap(lap.last); fin = { jeu: 'tour', score: lap.last, perso: persoTour, absolu: noter('tour', lap.last, trTour, true) }; if (lap.last === lap.best && lap.best >= MIN_LAP_S) try { localStorage.setItem(TOUR_CLE, String(lap.best)); } catch { /* ignoré */ } }
  } else {
    wPrev.x = walker.x; wPrev.y = walker.y; wPrev.h = walker.h;
    const manege = enManege() >= 0 || skiTient() || arcTient(), st = readStick(), slow = (enTir() || manege || figePolice() ? 0 : lulled() ? 0.12 : 1) * (meBody.tilt > 0.28 ? 0 : 1);   // pas de déplacement avant d'être presque debout (relevé, B15)
    const fx = Math.cos(footYaw), fy = Math.sin(footYaw);
    if (meBody.safe > 0) meBody.safe = Math.max(0, meBody.safe - DT);
    tickActor(meBody, DT);
    if (meBody.down > 0 && acts.get(net.id)?.[0] === ACT_TAKE) acts.delete(net.id);   // renversé pendant un plaquage : il s'arrête
    const conduit = stepPassage() || enSaut, etreint = (posing.get(net.id) ?? 0) > nowMs && hugPair.has(net.id);
    // T56a : passer un obstacle, marcher dessus ; le joystick poussé contre lui suffit
    // B247 : câliné ou engourdi là-haut, j'y reste (le stick freiné par slow ne fait ni grimper ni descendre)
    if (etreint) st.x = st.y = 0;
    // T301 : vers un siège ou assis, c'est la règle du siège qui conduit (le stick la fait seulement se lever)
    const siege = pasMonSiege(hypot(st.x, st.y), !!conduit || etreint || enTir() || manege);
    const mx = siege.actif ? siege.mx : (fx * st.y + fy * st.x) * slow, my = siege.actif ? siege.my : (fy * st.y - fx * st.x) * slow;
    // T326 : sur une trottinette, c'est elle qui conduit ; les gens et la circulation agissent comme à pied
    const roule = pasMaTrott(mx, my, !!conduit || etreint || siege.actif || manege);
    const evite = !conduit && !siege.actif && !roule && !etreint && meBody.sur <= 0 && !flying(meBody.fly) && !enNoel() && contourner(walker.x, walker.y, mx, my, hypot(walker.vx, walker.vy), detour);
    const guide = !conduit && !siege.actif && !roule && guider(detour);
    const dx = evite || guide ? detour.x : mx, dy = evite || guide ? detour.y : my;   // un réverbère, un tronc : on passe à côté
    const grimpe = escalader(mx, my, !!conduit || enTir() || manege || siege.actif || roule, lulled() || etreint);
    pied.conduit = !!conduit || siege.tient || roule || manege; pied.gele = etreint;
    const x0 = walker.x, y0 = walker.y;
    // T1253 : à skis, c'est la descente qui me pose (jeu/descente-vue.ts), sans les collisions du marcheur ; T1284 : sur l'Arc aussi (jeu/arc-vue.ts)
    if (!skiTient() && !arcTient()) {
    const allure = courir(marche(), dx, dy, !conduit && !etreint && !siege.actif && !roule && !grimpe && slow === 1 && !enNoel() && !flying(meBody.fly));
    stepPied(meBody, grimpe, devie.x, devie.y, allure, allCarStates, world.props, pied, DT);
    if (siege.tient || roule) pied.percute();
    if (roule && maTrott.e !== M_MONTE && !(maTrott.genre && maTrott.e === M_DESCEND)) pied.repousse();
    pasPied(x0, y0, roule ? maTrott.rel : null);
    }
    setNearPlayer(-1); let bestP = HUG_RANGE;
    for (let k = 0; k < remotes.length; k++) { const r = remotes[k]; if (r.m !== 0 || r.fy > BAL_REACH_Z || !niveauDistant(meBody, r)) continue; const d = hypot(r.x - walker.x, r.y - walker.y); if (d < bestP) { bestP = d; setNearPlayer(r.id); } }   // en l'air au ballon : pas de câlin
    for (let i = 0; i < PED_N; i++) { if (!shown(i)) continue; const q = pedSt[i], d = hypot(q.x - walker.x, q.y - walker.y); if (d < bestP && huggable(i) && memeNiveau(meBody, peds[i])) { bestP = d; setNearPlayer(PEDK(i)); } }   // les promeneurs aussi
    setNearSpec(-1);                                                                // et les spectateurs du concert (sortis de la foule au câlin)
    if (meBody.sur <= 0 && nearCrowd(crowd, walker.x, walker.y, bestP)) for (let i = 0; i < crowd.n; i++) { if (specSkipEnf(i) || Math.abs(specPos[i].x - walker.x) > bestP) continue; const d = hypot(specPos[i].x - walker.x, specPos[i].y - walker.y); if (d < bestP) { bestP = d; setNearSpec(i); setNearPlayer(SPEC_HUG); } }
    setNearCar(-1); let best = 3.8;
    for (let i = 0; i < cars.length; i++) {
      if (!carFree(i) || horsService(i) || gelee(i) || !memeHauteur(cars[i].s.z ?? 0, cars[i].s.x, cars[i].s.y, walker.z ?? 0, walker.x, walker.y)) continue;
      const d = hypot(cars[i].s.x - walker.x, cars[i].s.y - walker.y); if (d < best) { best = d; setNearCar(i); }
    }
    // T21 : une voiture de la circulation arrêtée à portée de portière se prend comme une voiture garée (indice cars.length + k)
    setNearBal(canAct() && !grimpe && !flying(meBody.fly) && !lunging(meBody) ? nearBalloon(balloons, walker.x, walker.y) : -1);
    for (let k = 0; k < AI_N; k++) if (aiTakeable(ai[k], walker.x, walker.y) && !horsService(cars.length + k)) { const d = hypot(ai[k].st.x - walker.x, ai[k].st.y - walker.y); if (d < best) { best = d; setNearCar(cars.length + k); } }
    // T300 : une voiture garée, comme les autres : la plus proche gagne
    const g = placeProche(walker.x, walker.y, best); if (g.k >= 0) setNearCar(cars.length + AI_N + g.k);
    // en plein geste ou là-haut : pas de portière ; un câlin seulement debout là-haut, avec qui y est aussi (B247)
    if (grimpe) { setNearCar(-1); if (meBody.sur <= 0) { setNearPlayer(-1); setNearSpec(-1); } }
    if (arcTient()) { setNearCar(-1); setNearPlayer(-1); setNearSpec(-1); setNearBal(-1); annulerPieces(); }
  }
  annoncerGrimpe();
  stepElephants(); retenir(); pasGlisse(); stepBiathlon(); pasStade(); pasPoliceJeu(DT);
  stepContacts();
  stepHugs();                                                                     // câlin face à face de tout corps local (moi, promeneurs), T33b
  pasVieZone();
  const dort = fouleDort(); if (!dort || vieLa()) stepConcert(!dort);   // T193 : au fond d'une zone, personne de la place n'est plus à portée de vue
  // Pièces d'or
  if (coinDoneAt) { if (nowMs > coinDoneAt + 6000) { coinDoneAt = 0; coinCount = 0; coinGot.fill(false); COINS.forEach((_, i) => coins.show(i, !piecesCachees.has(i))); } }
  // T706 : la trace des étoiles suit, à chaque pas, la course commencée à la première
  else if (coinCount) { const q = mode === 'car' ? cars[driving].s : walker; noterTrace(traceEtoiles, (nowMs - coinT0) / 1000, q.x, q.y); }
  if (!coinDoneAt && (mode === 'car' || !aloft(meBody.fly))) { const me3 = mode === 'car' ? cars[driving].s : walker, reach = mode === 'car' ? 2.4 : 1.3;
    for (let i = 0; i < COINS.length; i++) { if (coinGot[i] || piecesCachees.has(i) || Math.abs(COINS[i][0] - me3.x) > reach || Math.abs(COINS[i][1] - me3.y) > reach) continue;
      coinGot[i] = true; coins.show(i, false); if (!coinCount++) { coinT0 = nowMs; debutTrace(traceEtoiles, me3.x, me3.y); } else noterTrace(traceEtoiles, (nowMs - coinT0) / 1000, me3.x, me3.y, true);
      if (coinCount === COINS.length) { coinDoneAt = nowMs; const t = (nowMs - coinT0) / 1000; fin = { jeu: 'etoiles', score: t, perso: coinBest, absolu: noter('etoiles', t, finirTrace(traceEtoiles, t, me3.x, me3.y), true) }; if (coinBest === null || t < coinBest) { coinBest = t; try { localStorage.setItem('obelisque.coins', String(t)); } catch { /* ignoré */ } } ding(true); } else ding(); } }
  // pas propre à chaque action, puis ses touches (jeu/actions/)
  pasActions(); touchesActions();
  stepImpacts(); stepDuos(); duoCamStep();
  // T64d : dans une chute (saut du cube) elle suit plus vite, sinon je sors du cadre par le bas ; de 3 à 7 par seconde, sans seuil
  const cible = mode === 'foot' && !arcTient() ? meBody.fly.alt : 0;
  // (jamais plus de 0,25 m par pas : la caméra ne saute pas, même après une téléportation)
  camLift += Math.max(-0.25, Math.min(0.25, (cible - camLift) * (mode === 'foot' && walker.z ? 8 : 3 + 4 * Math.min(1, Math.max(0, (camLift - cible - 0.6) / 1.2))) * DT));          // la caméra suit ma hauteur au ballon, lissée (T25)
  camBal += ((mode === 'foot' && holding(meBody.fly) ? 1 : 0) - camBal) * 2 * DT;   // et cadre le ballon tenu sous le chrono (haut de l'écran)
}

// Ce que stepPied demande au jeu (un seul objet : rien n'est alloué par pas)
const pied: Pied = {
  conduit: false, gele: false,
  vol() {                                                                         // au ballon (T25) : dérive au joystick, puis redescente seule
    const st = readStick(), k = holding(meBody.fly) ? 1 : 0, fx = Math.cos(footYaw), fy = Math.sin(footYaw);
    driftFlight(meBody.fly, walker, (fx * st.y + fy * st.x) * k, (fy * st.y - fx * st.x) * k, DT);
    if (!aloft(meBody.fly)) sepVolBas();
    // Encore près du sol (départ, arrivée) : une voiture de la circulation peut percuter, on lâche alors le ballon
    if (!aloft(meBody.fly)) pied.percute();
  },
  repousse() { sepFromPeople(); },
  percute() {                                                                     // percuté par une voiture de la circulation : projeté
    for (const a of ai) { if (a.v < 2.5) continue; const dx = walker.x - a.st.x, dy = walker.y - a.st.y; if (dx * dx + dy * dy < 3.2 && (dx * a.st.vx + dy * a.st.vy) > 0) { knockPed(meBody, a.st.vx, a.st.vy); thud(1); setShake(1); break; } }
  },
};

const ta = makeCar(0, 0, 0), tb = makeCar(0, 0, 0);
type Voit = (typeof cars)[number];
/** Vitesse de rapprochement (m/s) de deux voitures en contact dont l'une est tenue par un autre joueur, sa vraie vitesse comprise ; 0 sans contact. */
function rapproche(a: Voit, b: Voit): number {
  Object.assign(ta, a.s); Object.assign(tb, b.s); ta.hit = tb.hit = 0;
  if (a.remote) { ta.vx = a.rvx; ta.vy = a.rvy; }
  if (b.remote) { tb.vx = b.rvx; tb.vy = b.rvy; }
  collideCars(ta, tb, carCfg); return ta.hit;
}
// Voiture i qui vient de coucher l'objet k du mobilier : il l'abîme aussi, moins qu'un mur
const pq = { x: 0, y: 0 }, volant = { ...IDLE_INPUT };
function couche(i: number, k: number, v: number): void {
  const s = cars[i].s; propNearest(world.props[k], s.x, s.y, pq); const dx = s.x - pq.x, dy = s.y - pq.y, d = hypot(dx, dy) || 1;
  // au contact de la carrosserie, côté objet
  obstacle(i, s.x - dx / d * Math.min(d, 2.2), s.y - dy / d * Math.min(d, 2.2), dx / d, dy / d, v, MOBILIER);
}
export function netSend(): void {
  if (!net.online) return;
  const st: Record<string, unknown> = enGp() || enMatch() ? etatAbsent() : myState();
  const cs: number[][] = [];
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (!enGp() && !enMatch() && i !== driving && c.touched > nowMs && net.carOwner[i] === -1) cs.push([i, +c.s.x.toFixed(2), +c.s.y.toFixed(2), +c.s.h.toFixed(2)]);
  }
  if (cs.length) st.cs = cs;
  if (mode === 'foot' && jeSuisAssis()) st.fy = FY_ASSIS;
  // T594 : sur une pente, ni hauteur ni geste ne partent : chaque téléphone lit la hauteur sous ma position (et le serveur accepte les coups)
  if (mode === 'foot' && maPente() > 0) { st.fy = 0; st.z = maTrott.rel.air ? Math.min(8, maTrott.rel.z - hauteurPente(walker.x, walker.y)) : 0; }
  if (mode === 'foot' && enTrott() && (maTrott.genre && maTrott.e === M_DESCEND ? Number.isNaN(maTrott.de.x) : poidsTrott(maTrott) > 0.3)) st.fy = GENRES[maTrott.genre].fy;
  // T1284 : sur l'Arc, l'étape et la hauteur des pieds
  if (mode === 'foot' && arcTient()) { st.ar = etapeReseau(); st.fy = +meBody.fly.alt.toFixed(2); st.z = 0; }
  sendState(st);
}
