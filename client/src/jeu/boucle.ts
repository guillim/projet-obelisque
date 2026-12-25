// Garde-fou de performance, boucle d'images, préchauffage, étalonnage, départ.
import { hypot } from '@shared/maths';
import { render } from './rendu';
import { imageDesZones } from './zones';
import { F1_SLOT, MOTO_SLOT, SEND_HZ } from '@shared/proto';
import { HD_N, hdActif, hdAttendFinesse, hdCouper, hdDemarrer, hdEnvoie, hdEtat, hdFini, hdTick } from '../hd';
import { STAGE } from '@shared/concert';
import { prochesAvance } from '../people';
import { AMB_N } from '@shared/ambiance';
import { indicateur, prechauffer, type Chauffe } from '../prechauffe';
import { avecTrame, inscrire } from '../decor/devant';
import { calibImage, calibrage, FOULE_REDUITE, garde, parier, placesFoule, placesSeconde, seconde, type Calib, type Remontee } from '../finesse';
import { brancherRapport, noterFinesseChange, noterImage, rapportOuvert } from './rapport';
import { net } from '../net';
import { readCarInput } from '../input';
import { updateAmbience, updateAudio, updateConcert } from '../audio';
import { camera, cars, DT, FINESSE_CLE, me, NIVEAU_0, NIVEAUX, pixelRatio, PR_MAX, PR_MIN, refreshPedOn, renderer, resize, scene, setPixelRatio, TEST, walker, world, crowdShown, setCrowdShown, setSpecShown, setAmbShown, startEl, concertView, NEAR_SPEC } from './monde';
import { regimeMonture } from './trottinette';
import { driving, mode } from './voiture';
import { netSend, step } from './pas';
import { fpsEl, hud, setHudTick } from './hud';
import { sonner } from './sons';
import { started, setNowMs, nowMs, setStarted } from './etat';
import { syncNet } from './reseau';
import { concertClock } from './foule';
import { imageCube } from './cube';

let acc = 0;
export function setAcc(v: number): void { acc = v; }
let last = 0;
export function setLast(v: number): void { last = v; }
let sendAcc = 0;
// --- Résolution dynamique : on baisse la finesse plutôt que de perdre en fluidité (décisions dans finesse.ts) ---
export let frames = 0, fpsT = 0, shadowsOn = true;
// Crochets de test : garde-fou de fluidité éteint (__game.garde) ; le garde-fou ne coupe pas le paquet HD (__game.hd.sansGarde, T52)
let gardeOn = true;
/** `lacher` (crochet de test) : les paquets retenus par le pari du départ (T140) partent aussi ; le banc, qui fige le garde-fou, les
 *  laisse retenus : ils arriveraient pendant ses mesures. */
export function setGardeOn(v: boolean, lacher = false): void { gardeOn = v; if (lacher && !v) gardien.attend = false; }
let hdSansGarde = false, hdDemande = false;
export function setHdSansGarde(v: boolean): void { hdSansGarde = v; }
let gardien = garde(PR_MAX);
export const monte = (): Remontee => gardien.monte;
function finesse(r: number, raison: string): void {
  setPixelRatio(r); renderer.setPixelRatio(r); resize(); noterFinesseChange(performance.now(), r, raison);
}
/** La finesse tenue est retenue d'une visite à l'autre : point de départ du prochain calibrage, pas une limite. */
function noterFinesse(): void { if (!TEST) try { localStorage.setItem(FINESSE_CLE, String(pixelRatio)); } catch { /* ignoré */ } }
// T52 : les textures photo et les personnes proches ne sont demandées que partie lancée ; au plus grossier elles attendent que la
// finesse en soit sortie quelques secondes de suite (hd.ts, attendreFinesse : jamais de refus définitif pour un départ au minimum)
// T140 : après un départ à cadence bridée (un pari), ils attendent aussi la première bonne seconde, au départ comme en jeu
function hdAppeler(): void {
  if (hdDemande || gardien.attend) return;
  hdDemande = true;
  void hdDemarrer(renderer, scene, camera, () => !hdSansGarde && pixelRatio <= PR_MIN);
}
/** Tests : fixe la finesse (garde-fou éteint), comme le ferait le garde-fou. */
export function forcerFinesse(r: number): void { finesse(r, 'test'); }
refreshPedOn();
const places = { n: NEAR_SPEC, vues: [] as number[] };
/** Banc : avant de figer le garde-fou, les places prennent tout de suite ce que permet la finesse tenue (une hausse en attente
 *  serait sinon perdue pour toute la course). */
export function calerPlaces(): void {
  places.vues.length = 0;
  concertView.quota(places.n = placesFoule(pixelRatio, PR_MAX, NEAR_SPEC, places.n));
}
brancherRapport(() => ({ calib: calibFait, chauffe, ombre: shadowsOn }));
function perf(now: number): void {
  frames++;
  if (now - fpsT < 1000) return;
  const fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now;
  const hd = hdEtat();   // T52 : l'état des textures photo se lit sur le téléphone
  fpsEl.textContent = `${Math.round(fps)} i/s · ${renderer.info.render.calls} dc · x${pixelRatio.toFixed(2)}` + (hd.etat === 'actif' ? ` · HD ${hd.poses.length}/${HD_N}` : hd.etat === 'charge' ? ' · HD…' : hd.etat === 'attente' ? ' · HD en attente' : hd.etat === 'ignore' ? ` · sans HD (${hd.raison})` : '');
  // T34 : avant le départ, la finesse est réglée d'un coup par le calibrage (plus bas) ; en jeu, le garde-fou continue à partir de
  // ce niveau ; debut() remet les compteurs à zéro
  if (!started) return;
  hdAppeler();
  if (!gardeOn) { gardien.bas = gardien.lent = gardien.monte.haut = places.vues.length = 0; return; }
  const a = seconde(gardien, fps, { r: pixelRatio, min: PR_MIN, hd: hdActif(), ombre: shadowsOn, foule: crowdShown > FOULE_REDUITE });
  // T89 : les places de personnage complet des foules suivent la finesse (toutes à pleine finesse)
  concertView.quota(placesSeconde(places, a && a.type === 'finesse' ? a.r : pixelRatio, PR_MAX, NEAR_SPEC));
  if (!a) return;
  if (a.type === 'finesse') { finesse(a.r, a.raison); noterFinesse(); }
  else if (a.type === 'hd') hdCouper('garde-fou');
  else if (a.type === 'ombre') { shadowsOn = false; world.setShadows(false); noterFinesseChange(now, pixelRatio, 'ombre dynamique coupée'); }
  // puis une foule plus clairsemée (concert : les 60 spectateurs les plus près de la scène)
  else { setCrowdShown(FOULE_REDUITE); setSpecShown(60); setAmbShown(Math.round(AMB_N / 3)); noterFinesseChange(now, pixelRatio, 'foule réduite'); }
}

export function advance(now: number, dt: number): void {
  setNowMs(now);
  syncNet(now);
  acc += dt; let n = 0;
  while (acc >= DT && n++ < 5) { step(); acc -= DT; }
  if (n > 5) acc = 0;
  sendAcc += dt; if (sendAcc >= 1 / SEND_HZ) { sendAcc %= 1 / SEND_HZ; netSend(); }
}

export function frame(now: number): void {
  requestAnimationFrame(frame);
  if (calib) calibrer(now);
  noterImage(now, started);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000) || 0); last = now;   // jamais négatif (départ donné dans cette image)
  hdTick();
  if (started) {
    // le rapport iPhone couvre tout l'écran : en solo la partie attend derrière lui
    if (!rapportOuvert() || net.online) advance(now, dt); else setNowMs(now);
    if (mode === 'car') { const s = cars[driving].s, pt = cars[driving].patine.k; updateAudio(s.vf + 8.4 * pt, readCarInput().throttle, Math.abs(s.slip) + 6 * pt, true, driving === F1_SLOT ? 1 : driving === MOTO_SLOT ? 2 : 0); } else { const g = regimeMonture(); updateAudio(g[1], g[2], 0, g[0] > 0, g[0]); }
    const fs = mode === 'car' ? cars[driving].s : walker; updateAmbience(Math.min(hypot(fs.x, fs.y - 52), hypot(fs.x, fs.y + 52)));
    imageCube(fs.x, fs.y);   // T64d : techno de la nuit, et la part qu'elle laisse au concert
    updateConcert(hypot(fs.x - STAGE.x, fs.y - STAGE.y), concertClock());
    hud(now);
  }
  // T34 : rien n'est dessiné avant la fin du préchauffage (l'écran d'accueil couvre tout) : les constructions différées ne
  // partagent pas le fil avec des images que personne ne voit, et la toute première image est celle du préchauffage
  if (started) imageDesZones(hdFini(), pixelRatio <= PR_MIN || hdAttendFinesse(), hdEnvoie());   // T190 : une tranche du chantier d'une zone, s'il y en a un
  if (pret || calib) render(started ? acc / DT : 1, dt);
  if (started) sonner(now);
  if (calib && calib.saut > 0) renderer.getContext().finish();   // calibrage : la file du GPU est vidée avant les images comptées
  perf(now);
}

// T34 — préchauffage : le jeu ne part que lorsque tout est déjà au GPU (prechauffe.ts). Si l'on touche avant, un indicateur
// s'affiche, les constructions différées sont finies d'une traite et le jeu part dès que c'est prêt.
export let pret = TEST, attente: (() => void) | null = null, chauffe: Chauffe | null = null, borne = 0, departs = 0;
const charge = indicateur(), ATTENTE_MAX = 10000;   // ms : au-delà, le jeu part quand même
/** T94 : le jeu est monté, l'écran de chargement de la page laisse la place à l'accueil (tout de suite sur une page de test). */
export const monteFini = (): void => charge.fondre(TEST);
/** Préchauffage en trois tâches (la barre de l'écran de chargement et la page respirent entre elles), puis calibrage de la finesse. */
export function chauffer(): void {
  if (pret) return;                                 // départ déjà donné (attente bornée)
  try {
    setNowMs(performance.now()); syncNet(nowMs);
  } catch (e) { console.error(e); }                 // quoi qu'il arrive, le jeu part
  // T122 (B93) : tâche 0, les programmes sont demandés sans rien dessiner ; là où le navigateur sait les lier en parallèle
  // (KHR_parallel_shader_compile), la tâche 1 n'attend plus leur liaison sur le fil principal
  // Attente bornée : sur un contexte perdu, compileAsync ne se résout jamais.
  // T263 : la variante tramée du décor (decor/devant.ts) est demandée d'abord, puis l'ordinaire : aucune n'est liée en jeu
  const lier = () => renderer.compileAsync(scene, camera);
  try { inscrire(scene); } catch (e) { console.error(e); }
  Promise.race([new Promise(ok => ok(avecTrame(true, lier).then(lier))), new Promise(ok => setTimeout(ok, 3000))])
    .catch(e => console.error(e)).then(() => requestAnimationFrame(chauffeImage));
}
function chauffeImage(): void {
  if (pret) return;
  try { render(1, 0); }                             // tâche 1 : la vue du départ (niveaux de détail, poses à jour avant l'image forcée)
  catch (e) { console.error(e); }
  requestAnimationFrame(() => {
    if (pret) return;
    try {
      // tâche 2 : tout le reste, forcé visible ; d'abord avec la variante tramée du décor (T263), jamais présentée non plus
      const trame = avecTrame(true, () => prechauffer(renderer, scene, camera));
      chauffe = prechauffer(renderer, scene, camera); chauffe.ms += trame.ms;
      setHudTick(2); hud(performance.now()); // premier tracé de l'ATH
      render(1, 0);                                   // une image normale par-dessus : l'image forcée n'est jamais présentée
      renderer.getContext().finish();                 // le travail du GPU pour ces images est fini avant de mesurer (et avant le jeu)
    } catch (e) { console.error(e); }
    calib = calibrage(NIVEAUX, NIVEAU_0);
  });
}
// Calibrage du garde-fou (finesse.ts) : derrière l'écran d'accueil (ou l'indicateur), la vraie vue du départ est rendue et la finesse
// posée d'un coup au niveau le plus fin qui tient (4 s au plus). Le jeu ne part qu'ensuite.
export let calib: Calib | null = null;
export let calibFait: { finesse: number; essais: [number, number][]; ms: number; force: boolean; bride: boolean } | null = null;
const noterCalib = (c: Calib, now: number, force: boolean) => { calibFait = { finesse: pixelRatio, essais: c.essais, ms: Math.round(c.depuis ? now - c.depuis : 0), force, bride: c.bride }; };
function calibrer(now: number): void {
  const c = calib!, v = calibImage(c, now);
  if (!v) return;
  if ('poser' in v) { finesse(NIVEAUX[v.poser], 'calibrage'); return; }
  noterCalib(c, now, false); calib = null; noterFinesse();
  if (c.bride && pixelRatio > PR_MIN) parier(gardien);
  partir();
}
/** Le jeu peut partir : départ retenu donné tout de suite. */
function partir(): void {
  if (pret) return;
  // T74 : calibrage fini, le modèle du joueur est posé derrière l'écran d'accueil et le départ l'attend (borné, paquet.ts)
  if (!retenu) { retenu = true; // T140 : sous un pari, le départ n'attend pas le modèle (pas plus qu'au plus grossier)
    const pose = prochesAvance(renderer, () => !hdSansGarde && (pixelRatio <= PR_MIN || gardien.attend)); if (pose) { void pose.then(partir); return; } }
  pret = true; performance.mark('obelisque:pret'); clearTimeout(borne);
  if (attente) { const f = attente; attente = null; charge.cacher(); f(); }
}
let retenu = false;
/** Vrai si le jeu peut partir ; sinon retient le départ (le dernier demandé) et montre l'indicateur. L'attente est bornée. */
function quandPret(f: () => void): boolean {
  if (pret) return true;
  attente = f; charge.montrer();
  // laisse l'indicateur se peindre (deux images), puis finit les constructions différées sans attendre leur rythme de fond
  requestAnimationFrame(() => requestAnimationFrame(() => world.hater()));
  if (!borne) borne = window.setTimeout(() => { if (!pret) { console.warn('Chargement trop long : départ sans attendre la fin du préchauffage.'); if (calib) noterCalib(calib, performance.now(), true); calib = null; partir(); } }, ATTENTE_MAX);
  return false;
}
/** Remise à zéro des mesures au départ : la première seconde jugée par le garde-fou est une seconde de jeu. */
function debut(): void { frames = 0; fpsT = last = performance.now(); gardien.bas = gardien.lent = 0; acc = 0; }

// Début de partie (T35). `name` nul : solo, sans pseudo ni connexion. Sinon le pseudo déjà nettoyé (cleanName), la connexion étant faite par join().
export function begin(name: string | null): void {
  if (!quandPret(() => begin(name))) return;   // T34 : tout départ passe par ici, une seule fois
  debut(); departs++;
  me.name = name ?? '';
  setStarted(true); startEl.style.display = 'none';
  hdAppeler();
}
