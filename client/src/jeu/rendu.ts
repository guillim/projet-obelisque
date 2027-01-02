// Rendu d'une image : cœurs, ballons, joueurs distants, champ, secousse, caméra.
import { braquageGrille } from './gp';
import { enGp } from './gp-etat';
import { hauteurPente, type Assiette } from '@shared/pentes';
import { camPente, enginSur, surPente } from './assiette';
import { enVol, maPente, solDe } from './relief';
import { JAMBE_ENFANT } from '../personnages/enfants';
import { hypot } from '@shared/maths';
import './hud';
import * as THREE from 'three';
import { CHARGE_MAX } from '@shared/drift';
import { CAR_SPAWNS, F1_SLOT, MOTO_SLOT } from '@shared/proto';
import { lunging } from '@shared/actor';
import { flying, holding, BALLOON_SPOTS } from '@shared/balloon';
import { buildHeart, buildLabel } from '../scene';
import { preneur, serviceTendu, truckFloor, VENDOR } from '@shared/crepes';
import { GENRE_JOUEUR, reeling } from '../people';
import { look } from '../input';
import { CAM_PRES, cadreAuto, suivreVite, cadrePied, reculPied, cam, car as carCfg, foot } from '../tuning';
import { net } from '../net';
import { conducteurCirculation, conducteurPartagee } from '../cars-conducteur';
import { COIN_MAX_S, voieDe } from '@shared/traffic';
import { fonduBout } from '../cars-bouts';
import { ai, AI_N, aiColor, aiModel, allCarStates, balloonFx, balloons, camera, cars, carSrc, concertView, crepes, crepeView, fleet, fleetColors, fleetModels, fx, goals, meBody, minds, parked, PED_N, peds, pedSt, people, renderer, scene, shown, SLOT_ME, SLOT_PED, tagMarker, vie, walker, world, wPrev, pedVus, specShown, ambShown, me, myProfile } from './monde';
import { peindreGarees } from './garees';
import { imageVieZone } from './vie-zones';
import { ecarterDuMur, reculCourt } from './camera-mur';
import { voitureContre } from './camera-voiture';
import { BULLES, creerAllure, enGeste, oublierAllure, pasAllure } from './allure-vue';
import { enManege, imageFoire, trierFoire, vueFoire } from './foire';
import { enTrain, imageTrain, preparerTrain, vueTrain } from './train';
import { vueTraineau } from './traineau';
import { imagePatinoire } from './patinoire';
import { partSprint } from './sprint';
import { poseBouscule } from './bousculade';
import { driving, mode } from './voiture';
import { coteVu, vueChute } from '@shared/chute';
import { ranger } from './rang-joueurs';
import { oterNom, poserNom } from './etiquette';
import { faceHug, freeSlots, hugged, hugSlot, lulled, PEDK, posing, remoteVisuals, RK, type RemoteVisual } from './calins';
import { actOf, acts, angry, K_ME, pedAct, pedActT } from './coups';
import { duoCam, duoCamK, duoPose, keyOfRemote } from './plaquage';
import { camBal, camLift } from './pas';
import { cameraCube, presDuCube } from './cube';
import { creerRegard, epaule, murPres, oublierRegard, poserRegard, solSousCamera, tournerRegard, viseeRelief } from './regard';
import { derriereGene } from './voisinage';
import { battue, chocsDe, horsService, renderExplosions } from './explosions';
import { camLooping } from './looping';
import { poseBatte, renderBattes } from './batte';
import { setShake, shake, lerpAngle, setCamH, camH, setFootYaw, footYaw, nowMs } from './etat';
import { remotes } from './reseau';
import { posee } from './poses';
import { eclaircirPromeneurs, concertClock, someoneNear } from './foule';
import { emo, mainsSelfie, poseEmote, renderEmotes } from './emoticones';
import { dessinerVelo, poseCaractere, renderAllures } from './allures';
import { posePolice, renderPolice } from './police';
import { noteCamera, sortie } from './caracteres';
import { cameraSelfie, oublierSelfie } from './selfie';
import { cameraLecture, oublierLecture } from './feuilles';
import { poseActions } from './actions';
import { elanDe, grimpeDistante, grimpeurs, maGrimpe, maVue, penteDe, perche, vueDe } from './escalade';
import { telPed, tels } from './telephone';
import { dedans, passageCam } from './passage';
import { enNoel, majNoel } from '../decor/noel';
import { horsDevant } from '../decor/devant';
import { auPublic } from '@shared/but';
import { BAR } from '@shared/concert';
import { poseGlisse, poseScooter, renderNoel, scooterEnBoucle, vueS } from './noel';
import { imageNeige } from './neige-butte-vue';
import { arcTient } from './arc';
import { champArc, equiperLoin, imageArc, loinArc, poserArc, poserLoin } from './arc-vue';
import { imageDescente } from './descente-vue';
import { imageGuichet } from './levriers-vue';
import { enPigeon, objetsDe, pretee } from './pigeon-etat';
import { imagePigeon } from './pigeon-vue';
import { DEBUT_RUE, distantes, glisses, maTrott, poseMaTrott, poseTrottDe, trotts } from './trottinette';
import { G_CROSS, G_MOTO, G_SCOOTER, GENRES } from '@shared/montures';
import { cadrerZones } from '../zones/zones';
import { M_ROULE, poidsTrott } from '@shared/trottinette';
import { BEQUILLE, buildTrottinettes } from './trottinettes';
import { poseLever } from './vie-zones';
import { poseRasseoir } from './rasseoir';
import { poseReaction, poseSaisi } from './reactions';
import { jeSuisAssis, poseSiegeDe } from './siege';
import { vueTir } from './biathlon';
import { champSkis, enLairSkis } from './stade';
import { groundAt, reliefEn } from '@shared/world';
import { ENFOUI, fonduPersonne, partAuto } from '../zones/recul';
import { viserSujet } from '../decor/efface';
import { emporte, jumeler, regarderDevant } from '../decor/devant';
import { reunirTaches } from '../contact';
import { trierPorteurs } from '../porteurs';
import { suivreInstances } from '../decor/fenetre';

let walkPhase = 0;
const tmp = new THREE.Vector3();
// Cœurs : petite réserve de sprites recyclés.
// low : cœur d'ami (T22), juste au-dessus de la tête (de 1,95 à 2,35 m, plus petit) ; sinon cœur de câlin, qui monte plus haut
const hearts = Array.from({ length: 28 }, () => { const sp = buildHeart(); scene.add(sp); return { sp, t0: -1e9, x: 0, z: 0, ph: 0, low: false }; });
let heartNext = 0, heartTick = 0;
function emitHearts(): void {
  if (nowMs < heartTick) return; heartTick = nowMs + 230;
  for (const [id, until] of hugged) {
    if (until <= nowMs) { hugged.delete(id); continue; }
    let x: number, y: number;
    if (id === net.id) { if (mode !== 'foot') continue; x = walker.x; y = walker.y; }
    else if (id <= -1000) { const q = pedSt[-1000 - id]; if (!q || !shown(-1000 - id)) continue; x = q.x; y = q.y; }
    else { const r = remotes.find(q => q.id === id); if (!r) continue; x = r.x; y = r.y; }
    const hrt = hearts[heartNext++ % hearts.length];
    hrt.t0 = nowMs; hrt.x = x + (Math.random() - 0.5) * 0.5; hrt.z = -y + (Math.random() - 0.5) * 0.5; hrt.ph = Math.random() * 6; hrt.low = false;
  }
}
// Amis (T22) : un cœur toutes les 0,6 s au-dessus de chacun, tant que dure l'amitié
let friendTick = 0;
function emitFriendHearts(): void {
  if (nowMs < friendTick) return; friendTick = nowMs + 600;
  for (let j = 0; j < minds.length; j++) {
    if (minds[j].fr <= 0) continue;
    if (!shown(j)) continue;
    const b = peds[j], hrt = hearts[heartNext++ % hearts.length];
    hrt.t0 = nowMs; hrt.x = b.st.x + (Math.random() - 0.5) * 0.2; hrt.z = -b.st.y + (Math.random() - 0.5) * 0.2; hrt.ph = Math.random() * 6; hrt.low = true;
  }
}
function renderHearts(): void {
  emitHearts(); emitFriendHearts();
  for (const hrt of hearts) {
    const a = (nowMs - hrt.t0) / 1500;
    if (a < 0 || a >= 1) { hrt.sp.visible = false; continue; }
    hrt.sp.visible = true;
    if (hrt.low) { hrt.sp.position.set(hrt.x + Math.sin(hrt.ph + a * 5) * 0.08, 1.95 + a * 0.4, hrt.z); const sc = 0.16 + a * 0.08; hrt.sp.scale.set(sc, sc, 1); }
    else { hrt.sp.position.set(hrt.x + Math.sin(hrt.ph + a * 5) * 0.18, 2.6 + a * 1.5, hrt.z); const sc = 0.28 + a * 0.3; hrt.sp.scale.set(sc, sc, 1); }
    hrt.sp.material.opacity = 1 - a * a;
  }
}

/** T1260 : un cœur encore visible à moins de r m de (x, y) ? */
function coeursPres(x: number, y: number, r: number): boolean {
  for (let i = 0; i < hearts.length; i++) { const h = hearts[i], dx = h.x - x, dy = -h.z - y; if (h.sp.visible && dx * dx + dy * dy < r * r) return true; }
  return false;
}

// Ballons : aux poteaux, tenus par qui vole (moi, promeneurs, autres joueurs), et ceux qui s'envolent une fois lâchés
export const balTrack = new Map<number, { held: boolean; x: number; y: number; z: number }>();
function trackBalloon(id: number, held: boolean, x: number, y: number, z: number): void {
  const t = balTrack.get(id);
  if (t && t.held && !held) balloonFx.release(t.x, t.y, t.z, nowMs);               // lâché ou posé : il part tout seul
  if (held) balloonFx.hold(x, y, z, nowMs);
  if (t) { t.held = held; t.x = x; t.y = y; t.z = z; } else balTrack.set(id, { held, x, y, z });
}
function renderBalloons(alpha: number): void {
  balloonFx.begin();
  for (let i = 0; i < BALLOON_SPOTS.length; i++) if (balloons.left[i] <= 0) balloonFx.tied(i, BALLOON_SPOTS[i][0], BALLOON_SPOTS[i][1], nowMs);
  if (mode === 'foot') { const x = wPrev.x + (walker.x - wPrev.x) * alpha, y = wPrev.y + (walker.y - wPrev.y) * alpha; trackBalloon(-1e6, holding(meBody.fly), x, y, meBody.fly.alt); }
  for (let i = 0; i < PED_N; i++) if (shown(i)) trackBalloon(PEDK(i), holding(peds[i].fly), pedSt[i].x, pedSt[i].y, peds[i].fly.alt);
  for (let k = 0; k < remotes.length; k++) { const r = remotes[k]; trackBalloon(r.id, r.m === 0 && r.bh === 1, r.x, r.y, r.fy); }
  balloonFx.end(nowMs);
}
// part de la caméra « en trottinette » (elle recule un peu), suivie sans à-coup
let camTrott = 0;
// T1120 : part de la vue large et centrée, de même, et le regard à pied (épaule, yeux levés ou baissés)
let camLarge = 0;
const allureVue = creerAllure();
const yeux = creerRegard();
const trottVues = horsDevant(scene, s => buildTrottinettes(s));
if (scene.isScene) { reunirTaches(scene); trierPorteurs(scene); suivreInstances(scene); }   // T390 : tout est dans la scène ; après la flotte, qui se range dans le même rappel (un monde d'essai n'a pas de scène)
/** Un deux-roues posé penche sur sa béquille ; une rosalie, un quad, non. */
const bequille = (g: number) => (g === G_MOTO ? -0.17 : g === G_SCOOTER ? 0 : GENRES[g].penche > 0 ? BEQUILLE : 0);
// un scooter ou une moto de la place garde son dessin de deux-roues garé ; celui d'un autre joueur que je n'ai pas sous la main est une moto-cross
function poserTrott(genre: number, k: number, x: number, y: number, h: number, roulis: number, z = 0, tenue?: Assiette): void {
  // un scooter ou une moto de la place se dessine avec les siens ; ceux des zones, et ceux qu'on ne sait pas nommer, ici
  // T594 : sur une pente, l'engin est posé sur la surface et la suit ; en vol, à la hauteur `z`
  const e = enginSur(genre, x, y, h, z, tenue), sol = e?.sol, t = e?.tangage ?? 0; roulis += e?.roulis ?? 0;
  if (genre < G_SCOOTER) trottVues.poser(genre, Math.max(0, k), x, y, h, roulis, sol, t);
  else if (k < DEBUT_RUE) trottVues.poser(genre === G_SCOOTER ? G_SCOOTER : G_CROSS, Math.max(0, k), x, y, h, roulis, sol, t);
  else { world.deuxRoue(k - DEBUT_RUE, x, y, h, roulis, sol, t); trottVues.tache(x, y, h, sol); }
}
const rouleurs = new Set<number>();
// Les trottinettes : posées sur leur béquille, puis celles qu'on roule, sous leur conducteur ((bx, by, bh) : moi, à cette image)
function renderTrotts(bx: number, by: number, bh: number): void {
  trottVues.debut(camera); rouleurs.clear();
  for (const e of distantes.values()) if (e.roule && e.k >= 0) rouleurs.add(e.k);
  for (let i = 0; i < trotts.length; i++) {
    const t = trotts[i];
    if (!t.prise && !t.absente && !t.garee) poserTrott(t.genre, i, t.x + glisses[i].x, t.y + glisses[i].y, t.h, bequille(t.genre));
  }
  const w = poidsTrott(maTrott);
  if (maTrott.e) {
    const g = maTrott.genre, d = Number.isNaN(maTrott.de.x) || (g && maTrott.e === M_ROULE) ? null : maTrott.de;
    // un engin du parc reste où il est pendant qu'on y monte et qu'on en descend
    const k = g && d ? 0 : w, x = d ? d.x + (bx - d.x) * k : bx, y = d ? d.y + (by - d.y) * k : by;
    poserTrott(g, maTrott.k, x, y, d ? lerpAngle(d.h, bh, k) : bh, bequille(g) * (1 - w) - maTrott.roulis * w, maTrott.rel.air ? maTrott.rel.z : 0, d ? undefined : maTrott.tenue);
  }
  for (const e of distantes.values()) {
    if (!e.roule) continue;
    const u = e.u * e.u * (3 - 2 * e.u), d = e.de;
    poserTrott(e.genre, e.k, d ? d.x + (e.x - d.x) * u : e.x, d ? d.y + (e.y - d.y) * u : e.y, d ? lerpAngle(d.h, e.h, u) : e.h, bequille(e.genre) * (1 - u) - e.roulis * u, e.z > 0 ? hauteurPente(e.x, e.y) + e.z : 0);
  }
  dessinerVelo(trottVues);
  trottVues.fin();
}
// les autres joueurs du plus proche au plus loin (rang-joueurs.ts), la même liste d'une image à l'autre
const parDistance: RemoteVisual[] = [];
// B421 : ni fermeture, ni itérateur, ni objet de pose par joueur et par image
let moiX = 0, moiY = 0;
const classer = (rv: RemoteVisual): void => { rv.d = hypot(rv.x - moiX, rv.y - moiY); parDistance.push(rv); };
const retirerAbsent = (rv: RemoteVisual, id: number): void => {
  const info = net.roster.get(id); let la = false;
  for (let k = 0; k < remotes.length && !la; k++) la = remotes[k].id === id;
  if (!la || (info && (info.name !== rv.name || info.color !== rv.color))) { oterNom(rv, scene); people.hide(rv.slot); freeSlots.push(rv.slot); remoteVisuals.delete(id); }
};
function renderRemotes(dt: number): void {
  const moi = mode === 'car' ? cars[driving].s : walker;
  moiX = moi.x; moiY = moi.y; parDistance.length = 0;
  remoteVisuals.forEach(classer);
  ranger(parDistance);
  remoteVisuals.forEach(retirerAbsent);
  for (let k = 0; k < remotes.length; k++) {
    const r = remotes[k];
    let rv = remoteVisuals.get(r.id);
    if (!rv) {
      const info = net.roster.get(r.id); if (!info || !freeSlots.length) continue;
      rv = { slot: freeSlots.pop()!, label: null, x: r.x, y: r.y, phase: 0, name: info.name, color: info.color, chute: vueChute(), arc: loinArc(), d: 1e9, loin: true, nom: false };
      people.look(rv.slot, info.pf, info.color, GENRE_JOUEUR); remoteVisuals.set(r.id, rv);
    }
    const onFoot = r.m === 0;
    if (onFoot) {
      const speed = dt > 0 ? Math.min(9, hypot(r.x - rv.x, r.y - rv.y) / dt) : 0;
      rv.phase += speed * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (speed - 2.2) / 3)));
      const ac = acts.get(r.id), an = ac ? actOf(ac[0], ac[1]) : null; if (ac && !an) acts.delete(r.id);
      const reel = an !== null && reeling(an.act);                             // repoussé par un coup : petits pas en arrière
      const q = posee(rv.slot);
      q.loin = rv.loin; q.sobre = true; q.cle = r.id; q.heure = concertClock(); q.x = r.x; q.y = r.y; q.h = faceHug(r.id, r.h, r.x, r.y); q.phase = rv.phase;
      q.speed = r.tilt > 0 || (r.bh === 1 && r.fy > 0.05) ? 0 : reel ? Math.min(speed, 1.7) : speed; q.lift = r.z + r.fy; q.grimpe = vueDe(grimpeDistante(r.id));
      q.hang = r.bh; q.tilt = r.tilt; q.avant = coteVu(rv.chute, r.x, r.y, r.h, r.tilt, nowMs / 1000) === 1; q.hug = (posing.get(r.id) ?? 0) > nowMs; q.avec = hugSlot(r.id);
      q.lull = (hugged.get(r.id) ?? 0) > nowMs; q.act = an?.act; q.actT = an?.actT;
      if (solDe(r) > 0) surPente(q, r.x, r.y, solDe(r), r.z + r.fy);
      poserLoin(rv.arc, q, r.cp ?? 0, r.fy, nowMs / 1000);
      people.pose(rv.slot, poseEmote(r.id, rv.slot, poseBatte(r.id, poseSaisi(RK(r.id), duoPose(keyOfRemote(r.id), poseTrottDe(r.id, poseSiegeDe(r, q, dt)))))), nowMs / 1000);
      equiperLoin(rv.arc, rv.slot, nowMs / 1000);
    } else people.hide(rv.slot);
    rv.x = r.x; rv.y = r.y;
    poserNom(rv, scene, buildLabel, r.x, onFoot ? 2.25 + r.fy : 2.1, -r.y);
  }
}

// T49 — champ de vision selon la vitesse : même loi qu'avant (carré de la vitesse × `fovBoost` : le cadrage ne change pas),
// mais lissée (0,3 s) pour qu'il s'ouvre à l'accélération et se referme en douceur après un choc ou en descendant de voiture.
let fovNow = cam.fov;
const monPilote = { pen: 0, cou: 0, rel: 0 };   // attitude montrée du pilote de la moto
let camRoulis = 0, camVite = 0, camAuto = -1;
export function setFovNow(v: number): void { fovNow = v; }
const gTaille = new Int8Array(PED_N), gRang = new Int8Array(PED_N);
export function fovCible(): number {
  if (mode !== 'car') return cam.fov;
  const sp = Math.min(1, Math.abs(cars[driving].s.vf) / carCfg.maxSpeed);
  return cam.fov + sp * sp * cam.fovBoost;
}
function champ(cible: number, dt: number): void {
  fovNow += (cible - fovNow) * (1 - Math.exp(-dt * 3.4)); if (Math.abs(cible - fovNow) < 0.02) fovNow = cible;
  if (Math.abs(camera.fov - fovNow) > 0.01) { camera.fov = fovNow; camera.updateProjectionMatrix(); }
}
// T49 — secousse des chocs : `shake` (0 à 1, posé par les impacts) décroît en ligne droite et s'éteint en 0,45 s au plus ;
// l'écart suit deux ondes lentes (4 et 6 Hz) au lieu d'un tirage par image ; l'onde repart de son sommet à chaque nouveau choc
// (un petit coup, trop bref pour une période, se sent quand même). Amplitude en `shake` puissance `loi` (< 1 : un petit choc
// garde une part sensible du grand). Renvoie l'amplitude en mètres ; skX, skY, skR : écarts latéral, vertical et roulis.
let skX = 0, skY = 0, skR = 0, skT0 = 0, skPrev = 0;
function secousse(dt: number, amp: number, loi: number): number {
  setShake(Math.min(1, shake));
  if (shake > skPrev + 0.05) skT0 = nowMs;
  setShake(Math.max(0, shake - dt * 2.2)); skPrev = shake;
  if (shake <= 0) { skX = skY = skR = 0; return 0; }
  const t = (nowMs - skT0) / 1000;
  skX = 0.62 * Math.cos(t * 25) + 0.38 * Math.cos(t * 37 + 1.3); skY = 0.62 * Math.cos(t * 28 + 1.0) + 0.38 * Math.cos(t * 40 + 0.4); skR = Math.cos(t * 23 + 0.8);
  return Math.pow(shake, loi) * amp;
}

// T60 : le banc de mesure impose sa caméra après celle du jeu (null le reste du temps)
let vueImposee: (() => void) | null = null;
export function imposerVue(f: (() => void) | null): void { vueImposee = f; }

// T128, T177 : ce que `conducteurPartagee` lit, réécrit pour chaque voiture (rien d'alloué par image) ; `modeles` est la table vivante
// du rendu des personnes : le buste prend la tête du modèle du paquet à l'image où ce modèle arrive, même si quelqu'un conduit déjà
const volant = { mode: 'foot' as 'foot' | 'car', driving: -1, moi: { couleur: 0, pf: 0 }, distant: false, autre: undefined as { color: number; pf: number } | undefined, chocs: 0, modeles: people.modelesJoueurs() };

export function render(alpha: number, dt: number): void {
  preparerTrain(alpha);
  const k = Math.min(1, dt * 8);
  cars.forEach((c, i) => {
    const s = c.s, x = c.px + (s.x - c.px) * alpha, y = c.py + (s.y - c.py) * alpha;
    // T128 : qui se voit au volant (règle entière dans cars-conducteur.ts) : moi dans ma voiture, un autre joueur dans la sienne
    volant.mode = mode; volant.driving = driving; volant.moi.couleur = me.color; volant.moi.pf = myProfile; volant.distant = c.remote; volant.autre = net.roster.get(net.carOwner[i]); volant.chocs = i === MOTO_SLOT && !horsService(i) ? 0 : chocsDe(i);   // sur une moto qui fume mais roule, le pilote reste en selle
    const qui = conducteurPartagee(i, volant);
    fleet.conduit(i, qui);
    // Effets cosmétiques : roulis en virage, tangage à l'accélération / au freinage
    if (i === MOTO_SLOT) {
      // la moto se penche dans le virage (d'après son braquage : vaut aussi pour celle d'un autre joueur) ; sans pilote, sur sa béquille
      const monte = qui > 0, v = c.remote ? hypot(c.rvx, c.rvy) : s.vf;
      // plus on tourne vite, plus elle se couche, jusqu'à 60° ; le pilote se déhanche avec, se couche en vitesse, se relève au freinage
      const lat = v * v / 1.45 * Math.tan(s.steer), acc = c.remote ? 0 : c.accel, a = c.cabre.a, pil = monPilote;
      c.roll += ((monte ? -1.05 * Math.tanh(lat * 0.036) - 0.13 * c.patine.w : -0.17) * (c.pose.p ? 0 : 1) - c.roll) * k; fleet.cabre(i, a);
      if (monte) {
        const kp = Math.min(1, dt * 7), pen = THREE.MathUtils.clamp(c.roll / 0.8, -1, 1), rel = Math.max(THREE.MathUtils.clamp(-a / 0.35, 0, 1), acc < -9 ? 0.8 : 0) * (1 - Math.abs(pen));
        pil.pen += (pen - pil.pen) * kp; pil.rel += (rel - pil.rel) * kp; pil.cou += (THREE.MathUtils.smoothstep(Math.abs(v), 14, 36) * (1 - rel) * (1 - Math.abs(pen)) - pil.cou) * kp;
        fleet.pilote(pil.pen, pil.cou, pil.rel);
      }
    } else c.roll += (THREE.MathUtils.clamp(s.vf * c.yawRate * 0.006 + s.slip * 0.012, -0.16, 0.16) + c.drift.sg * c.drift.q / CHARGE_MAX * 0.3 - c.roll) * k;   // trop serré : elle se lève avant de partir en tonneau
    c.pitch += (THREE.MathUtils.clamp(c.accel * 0.0045, -0.07, 0.07) - c.pitch) * k;
    if (i === MOTO_SLOT && enNoel()) { vueS.x = x; vueS.y = y; vueS.h = lerpAngle(c.ph, s.h, alpha); fleet.conduit(i, 0); fleet.set(i, 4000, 4000, 0); const o = c.pose, z0 = o.z0 ?? o.z, p0 = o.p0 ?? o.p; vueS.tour = false; if (c.tour) scooterEnBoucle(z0 + (o.z - z0) * alpha, p0 + (o.p - p0) * alpha, o.l); return; }   // à sa place, le scooter des neiges (noel.ts)
    fleet.set(i, x, y, lerpAngle(c.ph, s.h, alpha), i === F1_SLOT && enGp() ? s.steer + braquageGrille() : s.steer, c.roll, c.pitch); fleet.fond(i, partAuto(x, y)); fleet.patine(i, c.patine.k * 26);
    const o = c.pose, z0 = o.z0 ?? o.z, p0 = o.p0 ?? o.p; fleet.tour(i, z0 + (o.z - z0) * alpha, p0 + (o.p - p0) * alpha, o.l, o.r ?? 0);
  });
  for (let i = 0; i < parked.length; i++) { const k = cars.length + AI_N + i; fleet.set(k, parked[i].x, parked[i].y, parked[i].h, 0); fleet.fond(k, partAuto(parked[i].x, parked[i].y)); if (parked[i].vide) fleet.fond(k, 0); }
  for (let i = 0; i < AI_N; i++) { fleet.set(cars.length + i, ai[i].st.x, ai[i].st.y, ai[i].st.h, enGp() ? ai[i].st.steer : undefined); fleet.fond(cars.length + i, fonduBout(ai[i].lane, ai[i].s, ai[i].wait < COIN_MAX_S ? ai[i].v : Infinity, voieDe(ai[i])) * partAuto(ai[i].st.x, ai[i].st.y)); if (enGp()) fleet.fond(cars.length + i, 1); fleetColors[cars.length + i] = aiColor(i, ai[i].gen);
    fleet.conduit(cars.length + i, conducteurCirculation(i, ai[i], chocsDe(cars.length + i), battue(cars.length + i))); }
  for (let j = CAR_SPAWNS.length; j < cars.length; j++) if (carSrc[j] >= 0) { const k = Math.floor(carSrc[j] / 1000); fleetModels[j] = aiModel(k); fleetColors[j] = aiColor(k, carSrc[j] % 1000); }
  peindreGarees();
  // T49 — fumée et poussière : mêmes règles pour toutes les voitures (la mienne, les libres, celles des autres, les automatiques)
  for (let i = 0; i < allCarStates.length; i++) if (!cars[i]?.pose.p) fx.car(i, allCarStates[i], dt, nowMs, cars[i]?.patine.k);
  renderExplosions();
  fleet.suivie(mode === 'car' ? driving : -1); fleet.commit(dt); fx.update(nowMs);
  // T73 : taille de chaque petit groupe (rangée à l'indice de son meneur) et rang de chacun dans le sien, comptés sur les promeneurs eux-mêmes
  gTaille.fill(0); for (let i = 0; i < PED_N; i++) if (peds[i].grp >= 0) gRang[i] = gTaille[peds[i].grp]++;
  // B313 : le client au comptoir tend la main vers la crêpe qu'on lui offre
  const pren = preneur(crepes, peds, mode === 'foot' ? walker : null);
  eclaircirPromeneurs(dt);
  for (let i = 0; i < PED_N; i++) {
    // T1323 : ces places dessinent les passants du jeu du pigeon (pigeon-vue.ts)
    if (pretee(i)) continue;
    // T193 : vu d'une zone, le promeneur trop loin pour être lu s'enfonce puis n'est plus dessiné (zones/recul.ts)
    const p = peds[i], kl = shown(i) ? fonduPersonne(hypot(p.st.x - camera.position.x, p.st.y + camera.position.z)) * sortie(i) : 0; if (kl <= 0 || (truckFloor(p.st.x, p.st.y) > 0 && emporte(p.st.x, p.st.y, truckFloor(p.st.x, p.st.y)))) { people.hide(SLOT_PED + i); continue; }
    const an = pedAct[i] >= 0 ? actOf(pedAct[i], pedActT[i]) : null; if (!an) pedAct[i] = -1;
    // file du camion (T26) : ceux qui attendent et le vendeur forment un groupe dont seuls les plus proches sont détaillés (people.ts, CROWD_NEAR)
    const queued = i === VENDOR || (crepes.arr[i] >= 0 && crepes.line.includes(i));
    const sf = i < goals.n ? goals.sf[i] : 0, hd = i < goals.n ? goals.hd[i] : 0;   // selfie (T43) : les spectateurs promus (rangs ≥ PED_AMB) n'ont pas de but
    // T73 : petit groupe arrêté qui bavarde (comportements/groupe.ts) : chacun parle à son tour, mains qui bougent ; les autres écoutent dans leur maintien
    const L = p.grp >= 0 ? peds[p.grp] : null, parle = !!L && L.wait > 0 && L.amp < 0.05 && p.amp < 0.05 && Math.floor(nowMs / 4200 + p.grp) % gTaille[p.grp] === gRang[i];
    // T311 : arrivé dans le public, il danse comme les autres (l'une des trois boucles, sur l'horloge de la musique)
    const danse = !enNoel() && i < goals.n && auPublic(goals, i) && !an && p.amp < 0.05 && !((posing.get(PEDK(i)) ?? 0) > nowMs);
    const tel = enNoel() ? undefined : telPed(i, !!an || parle || danse, nowMs);
    const q = posee(SLOT_PED + i), g = grimpeurs.g[i];
    q.tel = tel; q.x = p.st.x; q.y = p.st.y; q.h = p.st.h; q.phase = p.phase; q.speed = (p.stag > 0 ? Math.min(p.amp, 1.7) : p.amp) / (p.enf ? JAMBE_ENFANT : 1); q.lift = p.z + p.fly.alt - perche(g, p.fly);
    q.floor = truckFloor(p.st.x, p.st.y) + perche(g, p.fly) - (1 - kl) * ENFOUI; q.grimpe = vueDe(g); q.pente = penteDe(g, p.fly, p.st.x, p.st.y); q.elan = elanDe(g);
    q.hang = holding(p.fly) ? 1 : 0; q.tilt = p.tilt; q.avant = p.av === 1; q.hug = (posing.get(PEDK(i)) ?? 0) > nowMs; q.avec = hugSlot(PEDK(i)); q.lull = p.lull > 0; q.act = an?.act; q.actT = an?.actT;
    q.angry = angry(minds[i]); q.smile = (minds[i].fr > 0 || sf === 2 || hd !== 0) && !angry(minds[i]); q.crowd = queued; q.hold = crepes.hold[i] > 0;
    q.sert = i === pren || (i === VENDOR && serviceTendu(crepes) > 0); q.selfie = sf; q.huddle = hd; q.parle = parle;
    if (danse) { const t = concertClock() / BAR + (i % 3 === 0 ? i * 0.37 : i % 3 === 1 ? (i % 4) / 4 : (i % 2) / 2); q.loop = i % 3; q.loopT = t - Math.floor(t); }
    poseCaractere(i, q); posePolice(i, q);
    // T1495 : ses mouvements capturés (personnages/choix.ts) ; contre moi, son corps est là où la simulation le tient
    if (!p.enf) q.choix = THREE.MathUtils.smoothstep(hypot(p.st.x - walker.x, p.st.y - walker.y), 0.8, 2.2);
    people.pose(SLOT_PED + i, poseReaction(i, poseRasseoir(i, poseLever(i, poseEmote(PEDK(i), SLOT_PED + i, poseGlisse(i, duoPose(i, poseBouscule(q, peds[i].bo))))))), nowMs / 1000);
  }
  if (mode === 'car') { if (enNoel()) poseScooter(vueS.x, vueS.y, vueS.h, cars[driving].roll); else people.hide(SLOT_ME); }
  renderRemotes(dt); renderHearts(); renderBalloons(alpha);
  // Couronne du chat au-dessus du joueur concerné
  tagMarker.visible = net.it !== -1;
  if (tagMarker.visible) { const r = net.it === net.id ? (mode === 'car' ? cars[driving].s : walker) : remotes.find(q => q.id === net.it);
    if (r) tagMarker.position.set(r.x, 2.9 + Math.sin(nowMs / 300) * 0.08, -r.y); else tagMarker.visible = false; }
  const foc = mode === 'car' ? cars[driving].s : walker; world.update(nowMs / 1000, foc.x, foc.y);

  if (mode === 'car') {
    const c = cars[driving], s = c.s;
    const x = c.px + (s.x - c.px) * alpha, y = c.py + (s.y - c.py) * alpha, h = lerpAngle(c.ph, s.h, alpha);
    // Caméra de poursuite : suit le cap avec un léger retard, regarde devant la voiture
    // en plein dérapage, elle regarde où va la voiture plutôt que son nez : on la voit en travers
    const g = Math.max(0, Math.min(1, (Math.abs(s.slip) - 4.5) / 3)), biais = Math.max(-1.1, Math.min(1.1, Math.atan2(s.slip, Math.max(4, s.vf)))) * 0.95 * g;
    setCamH(lerpAngle(camH, h - s.slip * 0.012 * (1 - g) + biais, Math.min(1, dt * cam.stiffness * (1 - 0.88 * c.patine.k))));   // drift sur place : la caméra tourne à peine, on voit la voiture tourner
    // montée à bord : le recul part de la vitesse de cette voiture-ci, pas de la dernière conduite (B1128)
    const vite = Math.min(1, Math.abs(s.vf) / carCfg.maxSpeed), sp = camVite = camAuto === driving ? suivreVite(camVite, vite, dt) : vite;
    camAuto = driving;
    // T1120 : ce que le pouce glisse au volant ne tourne pas la vue à la descente
    look.dx = look.dy = 0; oublierRegard(yeux); oublierAllure(allureVue);
    // la moto est petite : caméra plus près et plus basse, qui penche un peu avec elle
    const moto = driving === MOTO_SLOT, { recul: dist, haut, vise } = cadreAuto(sp, moto), cx = Math.cos(camH), cy = Math.sin(camH);
    const sk = secousse(dt, 0.11, 0.5);
    fleet.centre(x, y, dist);
    camera.position.set(x - cx * dist + skX * sk * cy, haut + skY * sk, -(y - cy * dist) + skX * sk * cx);
    const dev = cam.lookAhead * c.patine.k; tmp.set(x + Math.cos(h) * (cam.lookAhead - dev) + cx * dev, vise, -(y + Math.sin(h) * (cam.lookAhead - dev) + cy * dev));
    camLooping(driving, dt, camera.position, tmp, x, y, c.pose.z); camPente(camera.position, tmp, c.tour ? 0 : c.pose.z, dt, x, y, 4.5);
    // T251 : ce qui se dresse entre la caméra et la voiture s'efface (decor/efface.ts)
    viserSujet(x, c.pose.z, -y, moto ? 0.4 : 0.95, moto ? 1.1 : 2.3);
      oublierSelfie(); oublierLecture();
    camRoulis += ((moto && !c.tour ? c.roll * 0.13 : 0) - camRoulis) * Math.min(1, dt * 6);
    camera.lookAt(tmp); camera.rotateZ(skR * sk * 0.16 - camRoulis);
    champ(fovCible(), dt);
  } else {
    camAuto = -1;
    const x = wPrev.x + (walker.x - wPrev.x) * alpha, y = wPrev.y + (walker.y - wPrev.y) * alpha;
    const speed = flying(meBody.fly) ? 0 : lunging(meBody) ? meBody.lg.v : hypot(walker.vx, walker.vy);   // en vol, les jambes pendent           // pas vers la cible : les jambes marchent
    walkPhase += speed * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (speed - 2.2) / 3)));
    const ac = acts.get(net.id), an = ac ? actOf(ac[0], ac[1]) : null; if (ac && !an) acts.delete(net.id);
    const q = posee(SLOT_ME);
    q.near = true; q.sobre = true; q.cle = net.online ? net.id : undefined; q.heure = net.online ? concertClock() : undefined; q.x = x; q.y = y; q.h = lerpAngle(wPrev.h, walker.h, alpha); q.phase = walkPhase;
    q.speed = meBody.down > 0 ? 0 : meBody.stag > 0 ? Math.min(speed, 1.7) : speed; q.lift = meBody.z + meBody.fly.alt - perche(maGrimpe, meBody.fly); q.floor = truckFloor(x, y) + perche(maGrimpe, meBody.fly);
    // T594 : sur une pente, à la hauteur de la surface sous l'image (entre deux pas), ou en l'air avec l'engin
    if (maPente() > 0) { q.floor = truckFloor(x, y); surPente(q, x, y, enVol() ? maPente() : hauteurPente(x, y), meBody.z); }
    q.grimpe = maVue(alpha); q.pente = penteDe(maGrimpe, meBody.fly, x, y) ?? q.pente; q.elan = elanDe(maGrimpe); q.hang = holding(meBody.fly) ? 1 : 0; q.tilt = meBody.tilt; q.avant = meBody.av === 1;
    q.hug = (posing.get(net.id) ?? 0) > nowMs; q.avec = hugSlot(net.id); q.lull = lulled(); q.act = an?.act; q.actT = an?.actT; q.hold = crepes.hold[crepes.n] > 0; q.sert = pren === crepes.n;
    people.pose(SLOT_ME, poserArc(poseMaTrott(poseEmote(net.id, SLOT_ME, poseBatte(-1, poseGlisse(-1, poseSaisi(K_ME, poseActions(duoPose(K_ME, poseBouscule(q)))))))), alpha), nowMs / 1000);
    // T64a : dans la cabine du passage, porte fermée, on ne me dessine pas
    if (dedans()) people.hide(SLOT_ME);
    // Caméra : le pouce droit la fait tourner ; sinon elle se replace doucement derrière la marche
    setFootYaw(footYaw - look.dx * foot.lookSens); look.dx = 0;
    // T1120 : il lève et baisse aussi les yeux ; en marche ils reviennent à l'horizon. Vue large et regard droit là où la caméra a son propre cadre
    const seul = enManege() < 0 && !enTrain() && !enNoel() && passageCam() === null && !presDuCube(x, y) && !arcTient();
    // T64a : pendant le passage, la caméra regarde la porte
    const pc = passageCam(); if (pc !== null) setFootYaw(lerpAngle(footYaw, pc, Math.min(1, dt * 3)));
    const drift = flying(meBody.fly) ? hypot(walker.vx, walker.vy) : 0;
    if (!look.active && (speed > 1.5 || drift > 0.6)) {
      let d = walker.h - footYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < 2.4) setFootYaw(footYaw + d * Math.min(1, dt * foot.autoTurn * (1 + 0.5 * camTrott)));
    }
    const engin = poidsTrott(maTrott);
    const ordinaire = seul && engin === 0 && camBal < 0.05 && duoCamK() <= 0.001;
    // T1284 : sur l'Arc, le pouce vertical est à sa caméra (jeu/arc-vue.ts)
    if (tournerRegard(yeux, arcTient() ? 0 : look.dy, look.active, speed > 1.5 || drift > 0.6, ordinaire, dt) && !arcTient()) look.dy = 0;
    // T1260 : plus près à l'arrêt, debout au sol, sans geste, bulle ni cœur ; un peu plus loin au sprint
    const cx = Math.cos(footYaw), cy = Math.sin(footYaw), gene = reculCourt(x, y) || allureVue.arret > 0 && !allureVue.bloque && voitureContre(x - cx * CAM_PRES.dist + cy * CAM_PRES.cote * yeux.cote, y - cy * CAM_PRES.dist - cx * CAM_PRES.cote * yeux.cote);
    const rb = allureVue.repos > 0 ? BULLES.sort : BULLES.entre, pose = !enGeste(q) && !emo.pres(x, y, rb) && !coeursPres(x, y, rb) && meBody.down <= 0 && meBody.stag <= 0 && !jeSuisAssis() && maPente() === 0 && meBody.fly.alt + meBody.z + truckFloor(x, y) < 0.05;
    const al = pasAllure(allureVue, x, y, speed, partSprint(), ordinaire, pose, gene, dt);
    camLarge += ((seul ? engin : 1) - camLarge) * Math.min(1, dt * 3);
    const sk = secousse(dt, 0.07, 0.7);
    // Au ballon : la caméra monte avec moi (lissée), recule un peu et plonge vers le sol pour qu'on voie la place d'en haut (T25)
    camTrott += (poidsTrott(maTrott) * (0.5 + 0.5 * Math.min(1, maTrott.v / GENRES[maTrott.genre].v)) - camTrott) * Math.min(1, dt * 3);
    const { recul: back, haut, cote, vise } = cadrePied(camLift, camBal, camTrott, GENRES[maTrott.genre].recul, camLarge, al);
    fleet.centre(x, y, back);
    // T1120 : à son épaule droite, ou à l'autre contre un mur ; le point visé glisse d'autant, la direction du regard reste `footYaw`
    const ep = epaule(yeux, x, y, cx, cy, back, cote, murPres, dt);
    camera.position.set(x - cx * back + (skX * sk + ep) * cy, haut + skY * sk, -(y - cy * back) + (skX * sk + ep) * cx);
    // stade d'hiver des Tuileries : la caméra monte et descend avec la neige, sans jamais passer dessous
    const relief = reliefEn(x, y) + enLairSkis() * 0.6; if (relief > 0) camera.position.y = Math.max(camera.position.y + relief, solSousCamera(x, y, camera.position.x, -camera.position.z) + 1.1);
    cameraCube(camera.position, x, y, meBody.fly.alt + meBody.z, dt); camPente(camera.position, tmp, 0, dt, x, y);   // T64d : le cube ne cache pas le joueur (la caméra peut y entrer : on voit à travers de l'intérieur)
    tmp.set(x + cx * 2 + ep * cy, vise + camLift * 0.92 + camBal * 1.6 + (relief > 0 ? relief * 0.4 + 0.6 * viseeRelief(relief, reliefEn(x + cx * 2, y + cy * 2)) : 0), -(y + cy * 2) + ep * cx);
    const tenue = ecarterDuMur(camera.position, tmp, x, y, cx, cy, dt, vise, reculPied(al)), kx = camera.position.x, ky = -camera.position.z;
    poserRegard(yeux, camera.position, tmp, x, y, Math.max(groundAt(kx, ky), hauteurPente(kx, ky), meBody.fly.alt + meBody.z + truckFloor(x, y) + reliefEn(x, y)), yeux.a > 0 && (tenue || derriereGene(x, y, kx, ky)), dt);
    viserSujet(x, meBody.fly.alt + meBody.z + relief, -y, 0.3, 0.3);   // T251 : ce qui se dresse entre la caméra et moi s'efface
    const dk = duoCamK(); if (dk > 0.001) { camera.position.lerp(duoCam.p, dk); tmp.lerp(duoCam.look, dk); }   // prise au sol (T28) : vue rapprochée, en fondu
    // B322 : pendant mon selfie, la caméra passe devant mon visage ; T775 : « Regarder » l'amène à la feuille de records, au dos d'une cabine
    cameraSelfie(camera.position, tmp, x, y, lerpAngle(wPrev.h, walker.h, alpha), dt); if (passageCam() === null && cameraLecture(camera.position, tmp, x, y, dt)) people.hide(SLOT_ME);
    camera.lookAt(tmp); camera.rotateZ(skR * sk * 0.16);
    champ(cam.fov + 7 * partSprint() + champSkis() + champArc() + (GENRES[maTrott.genre].moteur && maTrott.e ? 9 * maTrott.v / 17 : 0), dt);
  }
  vueTir(); imageFoire(nowMs / 1000); imageTrain(); if (vueFoire(dt) || vueTraineau(dt) || vueTrain(dt)) people.hide(SLOT_ME);
  if (enPigeon()) imagePigeon(alpha, dt);   // T1323 : avant la vue imposée du banc de mesure
  vueImposee?.();
  let top = SLOT_ME; for (const rv of remoteVisuals.values()) if (rv.slot > top) top = rv.slot;
  crepeView.update(nowMs / 1000, camera, crepes, people, objetsDe(pedVus), SLOT_PED, mode === 'foot' ? SLOT_ME : -1, tels, mainsSelfie);
  imageVieZone(camera, dt);
  { const a = mode === 'foot' ? alpha : 1; renderTrotts(wPrev.x + (walker.x - wPrev.x) * a, wPrev.y + (walker.y - wPrev.y) * a, lerpAngle(wPrev.h, walker.h, a)); }
  concertView.update(concertClock(), camera, specShown, nowMs / 1000, ambShown); vie.update(nowMs / 1000, camera, mode === 'car' ? cars[driving].s : walker, ai, someoneNear, mode === 'car');
  renderAllures(dt); renderBattes(); renderNoel(mode === 'car'); imageDescente(); imageGuichet(); imageArc(nowMs / 1000, dt); imageNeige(); mainsSelfie.length = 0; void top; renderEmotes(); people.commit(camera.position.x, camera.position.z, camera);   // bulles placées avec la caméra de cette image
  renderPolice(nowMs / 1000);
  if (enNoel()) { imagePatinoire(nowMs / 1000); majNoel(nowMs / 1000, camera); }
  trierFoire(camera);
  noteCamera(camera.matrixWorld.elements);
  // T263 : rien ne cache le joueur (decor/devant.ts) ; caméra posée et tournée, juste avant le tracé
  regarderDevant(camera, dt, renderer.domElement.width, renderer.domElement.height); cadrerZones();   // T706, T1055 : la caméra posée, la trame décidée, avant le tracé
  jumeler(renderer, camera, scene);
  renderer.render(scene, camera);
}
