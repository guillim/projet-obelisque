// Garde-fou de performance, boucle d'images, préchauffage, étalonnage, départ.
import { comptage } from './comptage';
import { hypot } from '@shared/maths';
import { render } from './rendu';
import { imageDesZones } from './zones';
import { F1_SLOT, MOTO_SLOT, SEND_HZ } from '@shared/proto';
import { HD_N, hdAccueil, hdActif, hdAttendFinesse, hdCouper, hdDemarrer, hdEnvoie, hdEtat, hdFini, hdMasquer, hdPose, hdRetenirPose, hdTick } from '../hd';
import { STAGE } from '@shared/concert';
import { prochesAvance, prochesPartie } from '../people';
import { AMB_N } from '@shared/ambiance';
import type * as THREE from 'three';
import { aPreparer, chaufferEnLots, envoyerTextures, graphiqueFini, lierProgrammes, type Chauffe } from '../prechauffe';
import { aCote, attendre, ecarterPaquets, etape, fait, faitGraphique, montrer, PLAFOND_RESEAU_MS, prevoirLieu, souffle, termine } from './chargement';
import { avecTrame, inscrire } from '../decor/devant';
import { enNoel } from '../decor/noel';
import { calibImage, calibrage, FOULE_REDUITE, garde, parier, placesFoule, placesSeconde, seconde, type Calib, type Remontee } from '../finesse';
import { depart, IMAGES_DEPART } from './rapport-lignes';
import { brancherRapport, noterFinesseChange, noterImage, rapportOuvert } from './rapport';
import { net } from '../net';
import { readCarInput } from '../input';
import { updateAmbience, updateAudio, updateConcert } from '../audio';
import { camera, cars, DT, FIGE, FINESSE_CLE, me, NIVEAUX, pixelRatio, PR_MAX, PR_MIN, people, refreshPedOn, renderer, resize, scene, setPixelRatio, TEST, walker, world, dessines, crowdShown, setCrowdShown, setSpecShown, setAmbShown, startEl, concertView, NEAR_SPEC } from './monde';
import { regimeMonture } from './trottinette';
import { driving, mode } from './voiture';
import { netSend, step } from './pas';
import { enPassage } from './passage';
import { enAssaut, imageAssaut } from './assaut/mode';
import { fpsEl, hud, setHudTick } from './hud';
import { sonner } from './sons';
import { started, setNowMs, nowMs, setStarted } from './etat';
import { syncNet } from './reseau';
import { concertClock } from './foule';
import { noterLieu, preparerLieu, reprendreLieu } from './souvenir';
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
export function setGardeOn(v: boolean): void { gardeOn = v; }
let hdSansGarde = false, hdDemande = false;
export function setHdSansGarde(v: boolean): void { hdSansGarde = v; }
let gardien = garde(PR_MAX);
export const monte = (): Remontee => gardien.monte;
function finesse(r: number, raison: string): void {
  setPixelRatio(r); renderer.setPixelRatio(r); resize(); noterFinesseChange(performance.now(), r, raison);
}
/** La finesse tenue est retenue d'une visite à l'autre : point de départ du prochain calibrage, pas une limite. */
function noterFinesse(): void { if (!TEST) try { localStorage.setItem(FINESSE_CLE, String(pixelRatio)); } catch { /* ignoré */ } }
// T444 : les paquets sont demandés derrière l'écran de chargement (demanderPaquets) et posés avant le départ. Reste ici le téléphone
// réglé au plus grossier : ils attendent que la finesse en soit sortie quelques secondes de suite (hd.ts, attendreFinesse : jamais de
// refus définitif)
function hdAppeler(): void {
  if (hdDemande) return;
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
  if (a.type === 'finesse') { finesse(a.r, a.raison); noterFinesse(); if (a.photos === false) hdMasquer(); }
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
  envoyer(dt);
}
/** Mon état au serveur, à sa cadence. */
function envoyer(dt: number): void {
  sendAcc += dt; if (sendAcc >= 1 / SEND_HZ) { sendAcc %= 1 / SEND_HZ; netSend(); }
}

export function frame(now: number): void {
  requestAnimationFrame(frame);
  if (calib) calibrer(now);
  noterImage(now, started);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000) || 0); last = now;   // jamais négatif (départ donné dans cette image)
  // T1435 : dans l'Assaut, ni pas, ni image, ni son de Paris (le mode a les siens) ; aux autres je suis parti
  if (enAssaut() && !enPassage()) {
    setNowMs(now); syncNet(now); envoyer(dt); imageAssaut(now, dt);
    // le garde-fou de Paris repart de zéro au retour
    frames = 0; fpsT = now; return;
  }
  hdTick(); const t0 = performance.now(); let t1 = t0;
  if (started) {
    // le rapport iPhone couvre tout l'écran : en solo la partie attend derrière lui
    if (!rapportOuvert() || net.online) { advance(now, dt); noterLieu(dt); t1 = performance.now(); } else setNowMs(now);
    if (mode === 'car') { const s = cars[driving].s, pt = cars[driving].patine.k; updateAudio(s.vf + 8.4 * pt, readCarInput().throttle, Math.abs(s.slip) + 6 * pt, true, driving === F1_SLOT ? 1 : driving === MOTO_SLOT ? (enNoel() ? 4 : 2) : 0); } else { const g = regimeMonture(); updateAudio(g[1], g[2], 0, g[0] > 0, g[0]); }
    const fs = mode === 'car' ? cars[driving].s : walker; updateAmbience(Math.min(hypot(fs.x, fs.y - 52), hypot(fs.x, fs.y + 52)));
    imageCube(fs.x, fs.y);   // T64d : techno de la nuit, et la part qu'elle laisse au concert
    updateConcert(hypot(fs.x - STAGE.x, fs.y - STAGE.y), concertClock());
    hud(now);
  }
  // T34 : rien n'est dessiné ici avant la fin de la préparation (l'écran de chargement couvre tout), sauf les images du calibrage
  if (started) imageDesZones(hdFini(), pixelRatio <= PR_MIN || hdAttendFinesse(), hdEnvoie());   // T190 : une tranche du chantier d'une zone, s'il y en a un
  if (pret || calib) render(started ? acc / DT : 1, dt);
  if (started) { sonner(now); if (depart.images.length < IMAGES_DEPART) depart.images.push([t1 - t0, performance.now() - t1]); }
  if (calib && calib.saut > 0) renderer.getContext().finish();   // calibrage : la file du GPU est vidée avant les images comptées
  perf(now);
}

// T34, T444 — préparation : l'accueil et JOUER n'apparaissent que lorsque tout est au GPU, photos et personnes comprises, et la
// finesse réglée. Un seul écran, de l'ouverture à « prêt » ; toucher JOUER lance la partie dans la même image.
export let pret = TEST, attente: (() => void) | null = null, chauffe: Chauffe | null = null, departs = 0;
/** T94 : page de test, l'écran de chargement s'en va dès le jeu monté ; dans le vrai jeu, il attend `partir`. */
export const monteFini = (): void => { if (TEST) termine(); };
const vus = new Map<THREE.Object3D, string>(), lies = new Set<unknown>(), tramee = <T>(f: () => T): T => avecTrame(true, f), ordinaire = <T>(f: () => T): T => f();
const essaie = async (f: () => unknown): Promise<void> => { try { await f(); } catch (e) { console.error(e); } };   // une étape en échec n'arrête pas les suivantes
/** Envoie au GPU tout ce qui ne l'est pas encore : programmes demandés puis attendus, textures, images forcées. */
async function preparer(suffixe: '' | '-2'): Promise<void> {
  try { inscrire(scene); } catch (e) { console.error(e); }
  const objets = aPreparer(scene, vus);
  // T263 : la variante tramée du décor (decor/devant.ts) est demandée d'abord, puis l'ordinaire : aucune n'est liée en jeu
  await etape('programmes' + suffixe);
  await essaie(() => lierProgrammes(renderer, scene, camera, objets, [tramee, ordinaire], lies, souffle, fait));
  await etape('textures' + suffixe);
  await essaie(() => envoyerTextures(renderer, objets, souffle, fait));
  await etape('lots' + suffixe);
  // la vue du départ d'abord (niveaux de détail, poses à jour avant les images forcées)
  // sans rien dessiner : cette image-là, entière, tenait le fil plusieurs secondes sur une carte lente (T472) ; les lots font son travail
  if (!suffixe) await essaie(() => { scene.visible = false; try { render(1, 0); } finally { scene.visible = true; } });
  await essaie(async () => { const c = await chaufferEnLots(renderer, scene, camera, objets, tramee, souffle, dessines, faitGraphique); chauffe = { ...c, ms: c.ms + (chauffe?.ms ?? 0) }; });
  // les programmes nés avec les images (ombre dynamique) ont le leur
  for (const p of renderer.info.programs ?? []) lies.add(p);
}
/** Les paquets (photos, ciel, personnes) : demandés dès le jeu monté, posés d'un coup derrière l'écran. */
function demanderPaquets(): void {
  if (hdDemande) return;
  hdDemande = true; ecarterPaquets(false); aCote('paquets');
  hdAccueil(true); hdRetenirPose(origine);
  prochesAvance(renderer);
  void hdDemarrer(renderer, scene, camera, () => started && !hdSansGarde && pixelRatio <= PR_MIN).catch(e => console.error(e));
}
let origineFaite!: () => void; const origine = new Promise<void>(f => { origineFaite = f; });
/** Attend les paquets, PLAFOND_RESEAU_MS au plus une fois le reste prêt ; au-delà ils arrivent en jeu, bande par bande et en fondu. */
async function attendrePaquets(): Promise<void> {
  if (!hdDemande) return;
  await etape('paquets-attente'); montrer('paquets'); const t0 = performance.now();
  while (!hdPose() && performance.now() - t0 < PLAFOND_RESEAU_MS) { fait(0); await attendre(50); }
  if (!hdPose()) console.warn('Réseau lent : photos et personnes finiront d\'arriver en jeu.');
  aCote('paquets', true);
}
/** Tout le reste du chargement, une fois le jeu monté : constructions différées, préparation, paquets, calibrage. */
export async function chauffer(): Promise<void> {
  if (pret) return;
  // finesse tenue au minimum à la dernière visite : ce téléphone est réglé d'abord, et ne prend les paquets que s'il en sort
  const basse = PR_MAX > PR_MIN && pixelRatio <= PR_MIN;
  if (basse) ecarterPaquets(true); else demanderPaquets();
  await etape('differes');
  await essaie(async () => { for (let f = 0; f < 1;) { f = FIGE ? 0 : world.avancer(); fait(f); await (FIGE ? new Promise(() => {}) : souffle()); } });
  await etape('visages'); await essaie(() => people.ready);
  await essaie(() => { setNowMs(performance.now()); syncNet(nowMs); });
  await preparer(''); origineFaite();
  if (basse) { await calibrerTout('reglage-1'); if (pixelRatio > PR_MIN) demanderPaquets(); }
  await attendrePaquets();
  await preparer('-2');
  await etape('reglage');
  await essaie(() => { setHudTick(2); hud(performance.now()); });                      // premier tracé de l'ATH
  await essaie(() => { render(1, 0); });                                             // l'image forcée n'est jamais présentée
  await essaie(() => graphiqueFini(renderer));
  await calibrerTout('reglage');
  // T481 : la zone du lieu retenu s'ouvre derrière l'écran, après le calibrage (fait sur la vue du départ)
  await etape('lieu');
  await essaie(() => preparerLieu(hdFini, () => pixelRatio <= PR_MIN || hdAttendFinesse(), async (l, debit) => { prevoirLieu(l, debit); render(1, 0); fait(0); await attendre(16); }));
  partir();
}
// Calibrage du garde-fou (finesse.ts) : derrière l'écran de chargement, la vraie vue du départ est rendue et la finesse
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
  regle?.(); regle = null;
}
let regle: (() => void) | null = null;
async function calibrerTout(nom: string): Promise<void> {
  if (nom !== 'reglage') await etape(nom);
  await new Promise<void>(f => { regle = f; calib = calibrage(NIVEAUX, Math.max(0, NIVEAUX.findIndex(v => v <= pixelRatio + 1e-6))); });
}
/** Tout est prêt : l'accueil apparaît ; un départ demandé avant (page de test) est donné tout de suite. */
function partir(): void {
  if (pret) return;
  pret = true; performance.mark('obelisque:pret'); termine();
  if (attente) { const f = attente; attente = null; f(); }
}
/** Vrai si le jeu peut partir ; sinon retient le départ (le dernier demandé). L'accueil n'étant montré qu'une fois tout prêt, seuls
 *  les crochets de test peuvent demander plus tôt. */
function quandPret(f: () => void): boolean { if (!pret) attente = f; return pret; }
/** Remise à zéro des mesures au départ : la première seconde jugée par le garde-fou est une seconde de jeu. */
function debut(): void { frames = 0; fpsT = last = performance.now(); gardien.bas = gardien.lent = 0; acc = 0; }

// Début de partie (T35). `name` nul : solo, sans pseudo ni connexion. Sinon le pseudo déjà nettoyé (cleanName), la connexion étant faite par join().
export function begin(name: string | null): void {
  if (!quandPret(() => begin(name))) return;   // T34 : tout départ passe par ici, une seule fois
  debut(); departs++;
  me.name = name ?? '';
  comptage.partie(name === null ? 'solo' : 'multi');
  if (name === null) reprendreLieu();
  setStarted(true); startEl.style.display = 'none';
  hdAccueil(false); prochesPartie();
  hdAppeler();
}
