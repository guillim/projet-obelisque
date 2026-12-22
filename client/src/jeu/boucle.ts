// Garde-fou de performance, boucle d'images, préchauffage, étalonnage, départ.
import { render } from './rendu';
import { F1_SLOT, SEND_HZ } from '@shared/proto';
import { HD_N, hdActif, hdCouper, hdDemarrer, hdEtat, hdTick } from '../hd';
import { STAGE } from '@shared/concert';
import { prochesAvance } from '../people';
import { AMB_N } from '@shared/ambiance';
import { indicateur, prechauffer, type Chauffe } from '../prechauffe';
import { descendre, remontee, remonter } from '../finesse';
import { readCarInput } from '../input';
import { updateAmbience, updateAudio, updateConcert } from '../audio';
import { camera, cars, DT, FINESSE_CLE, me, NIVEAU_0, NIVEAUX, pixelRatio, PR_MAX, PR_MIN, refreshPedOn, renderer, resize, scene, setPixelRatio, TEST, walker, world, crowdShown, setCrowdShown, setSpecShown, setAmbShown, startEl } from './monde';
import { driving, mode } from './voiture';
import { netSend, step } from './pas';
import { fpsEl, hud, setHudTick } from './hud';
import { started, setNowMs, nowMs, setStarted } from './etat';
import { syncNet } from './reseau';
import { concertClock } from './foule';

let acc = 0;
export function setAcc(v: number): void { acc = v; }
let last = 0;
export function setLast(v: number): void { last = v; }
let sendAcc = 0;
// --- Résolution dynamique : on baisse la finesse plutôt que de perdre en fluidité ---
export let frames = 0, fpsT = 0, lowStreak = 0, shadowsOn = true, descendu = false;
const IPS_CIBLE = 50;
// Crochets de test : garde-fou de fluidité éteint (__game.garde) ; le garde-fou ne coupe pas le paquet HD (__game.hd.sansGarde, T52)
let gardeOn = true;
export function setGardeOn(v: boolean): void { gardeOn = v; }
let hdSansGarde = false;
export function setHdSansGarde(v: boolean): void { hdSansGarde = v; }
export const monte = remontee(PR_MAX);   // finesse.ts : remontée jusqu'à la finesse maximale (le calibrage ne mesure que 8 images du départ)
function finesse(r: number): void { setPixelRatio(r); renderer.setPixelRatio(r); resize(); }
/** La finesse tenue est retenue d'une visite à l'autre : point de départ du prochain calibrage, pas une limite. */
function noterFinesse(): void { if (!TEST) try { localStorage.setItem(FINESSE_CLE, String(pixelRatio)); } catch { /* ignoré */ } }
   // tests : le rendu logiciel est calibré à la finesse minimale, ce qui écarterait toujours les textures photo
   // tests (#boucle) : garde-fou coupé pour mesurer le coût d'image à réglages constants
refreshPedOn();
function perf(now: number): void {
  frames++;
  if (now - fpsT < 1000) return;
  const fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now;
  const hd = hdEtat();   // T52 : l'état des textures photo se lit sur le téléphone
  fpsEl.textContent = `${Math.round(fps)} i/s · ${renderer.info.render.calls} dc · x${pixelRatio.toFixed(2)}` + (hd.etat === 'actif' ? ` · HD ${hd.poses.length}/${HD_N}` : hd.etat === 'charge' ? ' · HD…' : hd.etat === 'ignore' ? ` · sans HD (${hd.raison})` : '');
  // T34 : avant le départ, la finesse est réglée d'un coup par le calibrage (plus bas), pas cran par cran ; en jeu, le garde-fou
  // continue comme avant, à partir de ce niveau ; debut() remet les compteurs à zéro
  if (!gardeOn || !started) { lowStreak = monte.haut = 0; return; }
  lowStreak = fps < IPS_CIBLE ? lowStreak + 1 : 0;
  const plus = remonter(monte, fps, pixelRatio);
  if (plus !== null) { finesse(plus); noterFinesse(); return; }
  // T52 : les textures photo sont le premier luxe retiré ; sans elles le rendu est celui d'avant, puis le garde-fou continue
  if (lowStreak >= 2 && hdActif()) { hdCouper('garde-fou'); lowStreak = 0; }
  else if (lowStreak >= 2 && pixelRatio > PR_MIN) {
    descendre(monte, pixelRatio);   // depuis un niveau atteint en remontant : un échec de plus pour lui (finesse.ts)
    finesse(Math.max(PR_MIN, pixelRatio - 0.125)); lowStreak = 0; descendu = true; noterFinesse();
  } else if (lowStreak >= 3 && shadowsOn) { shadowsOn = false; world.setShadows(false); lowStreak = 0; }
  else if (lowStreak >= 3 && crowdShown > 12) { setCrowdShown(12); setSpecShown(60); setAmbShown(Math.round(AMB_N / 3)); lowStreak = 0; refreshPedOn(); }   // puis une foule plus clairsemée (concert : les 60 spectateurs les plus près de la scène)   // dernier recours : plus d'ombre dynamique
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
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000) || 0); last = now;   // jamais négatif (départ donné dans cette image)
  hdTick();
  if (started) {
    advance(now, dt);
    if (mode === 'car') { const s = cars[driving].s; updateAudio(s.vf, readCarInput().throttle, s.slip, true, driving === F1_SLOT); } else updateAudio(0, 0, 0, false);
    const fs = mode === 'car' ? cars[driving].s : walker; updateAmbience(Math.min(Math.hypot(fs.x, fs.y - 52), Math.hypot(fs.x, fs.y + 52)));
    updateConcert(Math.hypot(fs.x - STAGE.x, fs.y - STAGE.y), concertClock());
    hud(now);
  }
  // T34 : rien n'est dessiné avant la fin du préchauffage (l'écran d'accueil couvre tout) : les constructions différées ne
  // partagent pas le fil avec des images que personne ne voit, et la toute première image est celle du préchauffage
  if (pret || calib) render(started ? acc / DT : 1, dt);
  if (calib) renderer.getContext().finish();   // calibrage : le coût du GPU est payé dans l'image mesurée, même derrière l'écran d'accueil
  perf(now);
}

// T34 — préchauffage : le jeu ne part que lorsque tout est déjà au GPU (prechauffe.ts). Si l'on touche avant, un indicateur
// s'affiche, les constructions différées sont finies d'une traite et le jeu part dès que c'est prêt.
export let pret = TEST, attente: (() => void) | null = null, chauffe: Chauffe | null = null, borne = 0, departs = 0;
const charge = indicateur(), ATTENTE_MAX = 10000;   // ms : au-delà, le jeu part quand même
/** Préchauffage en deux tâches (l'anneau de l'indicateur et la page respirent entre les deux), puis calibrage de la finesse. */
export function chauffer(): void {
  if (pret) return;                                 // départ déjà donné (attente bornée)
  try {
    setNowMs(performance.now()); syncNet(nowMs);
    render(1, 0);                                   // tâche 1 : la vue du départ (niveaux de détail, poses à jour avant l'image forcée)
  } catch (e) { console.error(e); }                 // quoi qu'il arrive, le jeu part
  requestAnimationFrame(() => {
    if (pret) return;
    try {
      chauffe = prechauffer(renderer, scene, camera); // tâche 2 : tout le reste, forcé visible
      setHudTick(2); hud(performance.now()); // premier tracé de l'ATH
      render(1, 0);                                   // une image normale par-dessus : l'image forcée n'est jamais présentée
      renderer.getContext().finish();                 // le travail du GPU pour ces images est fini avant de mesurer (et avant le jeu)
    } catch (e) { console.error(e); }
    calib = { i: NIVEAU_0, rate: -1, tient: NIVEAUX.length, n: 0, t0: 0, prec: 0, dts: [], saut: true, dernier: false, depuis: 0, essais: [] };
  });
}
// Calibrage du garde-fou (relecture T34) : derrière l'écran d'accueil (ou l'indicateur), la vraie vue du départ est rendue et la
// cadence mesurée comme en jeu (images par seconde, même cible), puis la finesse est posée d'un coup au niveau le plus fin qui tient :
// d'abord le niveau retenu à la dernière visite (le plus fin à la première) ; s'il ne tient pas, le plus grossier ; s'il tient, le
// plus fin permis ; puis une recherche par moitiés entre un niveau qui tient et un qui ne tient pas (6 essais au plus, 8 images ou
// 300 ms chacun, 3 s en tout). Le jeu ne part qu'ensuite : la descente ne se fait plus pendant les premières secondes de jeu.
interface Calib { i: number; rate: number; tient: number; n: number; t0: number; prec: number; dts: number[]; saut: boolean; dernier: boolean; depuis: number; essais: [number, number][] }
export let calib: Calib | null = null, calibFait: { finesse: number; essais: [number, number][]; ms: number } | null = null;
const CAL_IMAGES = 8, CAL_MS = 300, CAL_MAX_MS = 3000;
function calibrer(now: number): void {
  const c = calib!, N = NIVEAUX.length, fin = (i: number) => {
    if (NIVEAUX[i] !== pixelRatio) { finesse(NIVEAUX[i]); c.dernier = true; return; }   // l'image suivante paie le changement de taille, pas le jeu
    calib = null; calibFait = { finesse: pixelRatio, essais: c.essais, ms: Math.round(now - c.depuis) }; noterFinesse(); partir();
  }, essai = (i: number) => { c.i = i; c.saut = true; if (NIVEAUX[i] !== pixelRatio) finesse(NIVEAUX[i]); };
  if (c.dernier) { c.dernier = false; fin(NIVEAUX.indexOf(pixelRatio)); return; }
  // image d'après un changement de taille (ou d'après le préchauffage, que le GPU finit d'absorber) : non comptée
  if (c.saut) { c.saut = false; c.n = 0; c.t0 = c.prec = now; c.dts.length = 0; c.depuis ||= now; return; }
  c.n++; c.dts.push(now - c.prec); c.prec = now;
  const ms = now - c.t0;
  if (c.n < 3 || (c.n < CAL_IMAGES && ms < CAL_MS)) return;
  // un à-coup isolé (la plus longue image, quand la deuxième plus longue reste sous 1,5 fois la médiane) n'est pas compté (T55) : un seul
  // envoi au GPU ou ramasse-miettes faisait échouer un niveau qui tient ; des à-coups répétés comptent tous (le niveau ne tient pas)
  const tri = [...c.dts].sort((a, b) => a - b), med = tri[tri.length >> 1], seul = tri.length >= 3 && tri[tri.length - 2] <= 1.5 * med;
  const ips = seul ? (tri.length - 1) * 1000 / (ms - tri[tri.length - 1]) : c.n * 1000 / ms, ok = ips >= IPS_CIBLE; c.essais.push([NIVEAUX[c.i], Math.round(ips * 10) / 10]);
  if (ok) c.tient = c.i; else c.rate = c.i;
  if (now - c.depuis > CAL_MAX_MS) fin(c.tient < N ? c.tient : N - 1);                   // temps écoulé : le plus fin qui a tenu, sinon le plus grossier
  else if (c.tient === N) { if (c.rate < N - 1) essai(N - 1); else fin(N - 1); }         // rien ne tient encore : le plus grossier
  else if (c.rate < 0) { if (c.tient > 0) essai(0); else fin(0); }   // rien n'a échoué : le plus fin
  else if (c.tient - c.rate > 1) essai((c.rate + c.tient) >> 1);
  else fin(c.tient);
}
/** Le jeu peut partir : départ retenu donné tout de suite. */
function partir(): void {
  if (pret) return;
  // T74 : calibrage fini, le modèle du joueur est posé derrière l'écran d'accueil et le départ l'attend (borné, paquet.ts)
  if (!retenu) { retenu = true; const pose = prochesAvance(renderer, () => !hdSansGarde && pixelRatio <= PR_MIN); if (pose) { void pose.then(partir); return; } }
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
  if (!borne) borne = window.setTimeout(() => { if (!pret) { console.warn('Chargement trop long : départ sans attendre la fin du préchauffage.'); calib = null; partir(); } }, ATTENTE_MAX);
  return false;
}
/** Remise à zéro des mesures au départ : la première seconde jugée par le garde-fou est une seconde de jeu. */
function debut(): void { frames = 0; fpsT = last = performance.now(); lowStreak = 0; acc = 0; }

// Début de partie (T35). `name` nul : solo, sans pseudo ni connexion. Sinon le pseudo déjà nettoyé (cleanName), la connexion étant faite par join().
export function begin(name: string | null): void {
  if (!quandPret(() => begin(name))) return;   // T34 : tout départ passe par ici, une seule fois
  debut(); departs++;
  me.name = name ?? '';
  setStarted(true); startEl.style.display = 'none';
  // T52 : les textures photo ne sont demandées qu'ici, partie lancée ; rien si le garde-fou est déjà descendu
  void hdDemarrer(renderer, scene, camera, () => !hdSansGarde && (descendu || !shadowsOn || crowdShown <= 12 || pixelRatio <= PR_MIN));
}
