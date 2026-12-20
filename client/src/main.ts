import * as THREE from 'three';
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R, CAR_OFF, CAR_R, carVsCircle, carVsProps, collideCars, IDLE_INPUT, makeCar, stepCar, type CarState } from '@shared/car';
import { fmtTime, makeLap, stepLap } from '@shared/lap';
import { INTERP_MS, AI_CARS, CAR_SLOTS, CAR_SPAWNS, COINS, pickSpare, spareHidden, HUG_MS, HUG_RANGE, PLAYER_COLORS, SEND_HZ, spawnPoint } from '@shared/proto';
import { collideStatics, makeWalker, sightBlocked, stepWalker, WALKER_R } from '@shared/walker';
import { aiTakeable, makeTraffic, replaceDelay, restoreAi, retireAi, stepTraffic, type Obstacle } from '@shared/traffic';
import { BODY_R, turnTo, knockPed, makeBody, makePeds, stepFlightBody, stepKnocked, stepPeds, type Ped, type PedGo } from '@shared/peds';
import { beginKick, beginPunch, beginTake, canKick, canPunch, canTake, free, lunging, stepLunge, stopActing, tickActor } from '@shared/actor';
import { HUG_GESTURE_S, HUG_TURN_S, hugGoal, hugStep, hugTurn, type HugGoal } from '@shared/hug';
import { A_HUG, A_KICK, A_PUNCH, A_TAKE, M_CHASE, M_HOLD, M_IDLE, M_LATER, makeMind, makeMinds, mindFired, NPC_FIRE, NPC_GO, NPC_NOTHING, NPC_STAND, NPC_STEER, onHugged, onPunched, onTaken, rally, RALLY_RANGE, spontaneous, stepMind, type Cand, type Mind } from '@shared/npc';
import { befriend, F_GO, F_STAND, FOLLOW, friendOf, provokedBy, rescue, stepFriend, unfriend, type Lead } from '@shared/friend';
import { aloft, BAL_PED_CD, BAL_REACH_Z, driftFlight, endFlight, flying, holding, makeBalloons, nearBalloon, pedWantsBalloon, startFlight, stepBalloons, takeBalloon, BALLOON_SPOTS } from '@shared/balloon';
import { buildBalloons } from './balloons';
import { laneLength, LANES } from '@shared/world';
import { buildEffects } from './effects';
import { surfaceAt } from '@shared/world';
import { buildEmotes, initEmoteWheel } from './emotes';
import { emoteAllowed, emoteId, npcEmote, EMOTE_NEAR, EV_HUGGED, EV_PUNCHED, EV_SAW, EV_TAKEN } from '@shared/emote';
import { cleanName, nameFault, PSEUDO_MAX, PSEUDO_MIN, suggestName } from '@shared/names';
import { OSM_ISLAND } from '@shared/map-data';
import { BLOCKS, CLOSURE_BOXES, EDGE, GATE, ISLETS, PLAZA, pushFromProps, START_LINE, STATICS, stepClosures, WORLD } from '@shared/world';
import { buildHeart, buildLabel, blobTex, buildCoins, buildTagMarker, buildScene } from './scene';
import { buildFleet, TRAFFIC_COLORS } from './cars';
import { buildCrepes } from './crepes';
import { inTruck, makeCrepes, seedCrepes, stepCrepes, truckFloor, VENDOR } from '@shared/crepes';
import { makeCrowd, STAGE, nearCrowd, rejoin, specX, specY, SPEC_N, SPEC_R, stepCrowd, type Pusher } from '@shared/concert';
import { buildConcertView } from './concert';
import { CROWD_LOD } from './crowd-data';
import { addAmbient, AMB_N, stepAmbient } from '@shared/ambiance';
import { PARKED } from '@shared/world';
import { buildStreetLife, fleeBonus } from './densite';
import { ACT_CROSS, ACT_FALL, ACT_HIT_CHEST, ACT_HIT_HEAD, ACT_JAB, ACT_KICK, ACT_TAKE, ACT_TAKEN, ACT_DUO_A, ACT_DUO_B, actDuration, buildPeople, type Pose } from './people';
import { applyPunch, countPunch, pickPunchTarget, punchable, PUNCH_IMPACT, PUNCH_REACH, PUNCH_STEP, stepStagger } from '@shared/punch';
import { applyKick, countKick, KICK_IMPACT, KICK_REACH, KICK_STEP, pickKickTarget } from '@shared/kick';
import { pickTakeTarget, shielded, takeable, RISE_RATE, TAKE_CD, TAKE_GRAB, TAKE_IMMUNE, TAKE_REACH, TAKE_RISE, TAKE_SAFE_NET } from '@shared/takedown';
import { chokeOpen, DUO_CTRL, DUO_FREE, DUO_MAX_MS, DUO_SEQ, DUO_SOL, DUO_TURN, duoAim, duoAtkPos, duoAtkRoot, duoEndAt, duoFreeAt, duoTapAt, duoTgtPos, duoTgtRoot, duoTime, PK, propDiscs, type Disc, type DuoAnchor } from '@shared/duo';
import { indicateur, prechauffer, type Chauffe } from './prechauffe';
import { heldKeys, initInput, keyAction, keyBalloon, keyKick, keyPunch, keyTake, look, readCarInput, readStick, releaseAll } from './input';
import { cam, car as carCfg, foot, initTuning } from './tuning';
import { ding, flap, honk, thud, slap, smack, tumble, whoosh, muteAudio, unlockAudio, updateAmbience, updateAudio, updateConcert } from './audio';
import { claim, claimAi, connect, disconnect, net, sampleRemotes, sendBalloon, sendEmote, sendHit, sendHug, sendGuard, sendKick, sendNpc, sendPunch, sendTake, sendChoke, sendProp, sendLap, sendRelease, sendState, sendRaw, type Remote } from './net';

performance.mark('obelisque:debut');   // T11 : jalons du chargement (test/charge.mjs)
const TEST = location.hash === '#test';
// T34 : « #boucle » = les crochets de test (window.__game) avec la vraie boucle d'animation et le vrai démarrage (test/demarrage.mjs)
const BOUCLE = location.hash.startsWith('#boucle'), FIGE = location.hash === '#boucle-fige';   // « -fige » (test) : les constructions différées ne finissent jamais
const DT = 1 / 60;
const TOUCH_MS = 1500;      // durée pendant laquelle je simule une voiture libre que je viens de pousser

const canvas = document.getElementById('gl') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
// Étalonnage (T37) : choisi à l'œil sur planches (ACES, AgX, Neutre) ; voir PROGRESS.md
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.08;
const PR_MAX = Math.min(window.devicePixelRatio || 1, 2), PR_MIN = 0.75;
// Niveaux de finesse, du plus fin au plus grossier (un cran = 0,125). Le calibrage (T34, plus bas) part du niveau retenu à la dernière
// partie (NIVEAU_0) ; si le garde-fou y était descendu en jeu (« d »), il ne cherche pas plus fin que lui (NIVEAU_FIN) cette fois-ci.
const NIVEAUX: number[] = []; for (let r = PR_MAX; r > PR_MIN + 1e-6; r -= 0.125) NIVEAUX.push(r); NIVEAUX.push(PR_MIN);
const FINESSE_CLE = 'obelisque.finesse';
const [NIVEAU_0, NIVEAU_FIN] = ((): [number, number] => {
  if (TEST) return [0, 0];
  try {
    const m = localStorage.getItem(FINESSE_CLE), r = m ? parseFloat(m) : NaN; if (!(r >= PR_MIN)) return [0, 0];
    const i = NIVEAUX.findIndex(v => v <= r + 1e-6);
    return [i, m!.endsWith('d') ? i : 0];
  } catch { return [0, 0]; }
})();
let pixelRatio = NIVEAUX[NIVEAU_0];
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;

const world = buildScene(renderer), scene = world.scene;
performance.mark('obelisque:scene');
const camera = new THREE.PerspectiveCamera(cam.fov, 1, 0.5, 1200);

function resize(): void {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();

const el2 = (id: string) => document.getElementById(id)!;
// --- État de jeu ---
interface CarEntity { s: CarState; px: number; py: number; ph: number; roll: number; pitch: number; yawRate: number; accel: number; remote: boolean; touched: number }
const cars: CarEntity[] = CAR_SLOTS.map(([x, y, h]) => ({ s: makeCar(x, y, h), px: x, py: y, ph: h, roll: 0, pitch: 0, yawRate: 0, accel: 0, remote: false, touched: 0 }));
const carStates = cars.map(c => c.s);
// Circulation automatique (locale à chaque téléphone pour l'instant) et effets de dérapage
const AI_N = AI_CARS, parked = PARKED, ai = makeTraffic(AI_N), fx = buildEffects(scene);
// Rendu de toutes les voitures (joueurs puis circulation) : deux modèles en alternance, instanciés
// (T21 : modèle et teinte modifiables — une place de réserve prend ceux de la voiture automatique prise ; une remplaçante change de teinte)
const aiModel = (k: number) => (k + 1) % 2, aiColor = (k: number, gen: number) => TRAFFIC_COLORS[(k + 3 * gen) % TRAFFIC_COLORS.length];
// T39 : les voitures garées (shared/world.ts PARKED) sont les dernières de la flotte : mêmes maillages et niveaux de détail, aucun appel de dessin de plus
const fleetModels = [...cars.map((_, i) => i % 2), ...ai.map((_, i) => aiModel(i)), ...parked.map(c => c.model)], fleetColors = [...CAR_SLOTS.map(c => c[3]), ...ai.map((_, i) => aiColor(i, 0)), ...parked.map(c => TRAFFIC_COLORS[c.color % TRAFFIC_COLORS.length])];
const fleet = buildFleet(scene, fleetModels, fleetColors, cars.length + AI_N, cars.length);
const carSrc = cars.map(() => -1);   // places de réserve : voiture automatique d'origine (k * 1000 + teinte), -1 sinon (hors ligne ; en ligne, net.carSrc)
const allCarStates = [...carStates, ...ai.map(c => c.st)];
const obstacles: Obstacle[] = [], folk: Obstacle[] = [], aiTmp = makeCar(0, 0, 0);
// Tous les humains passent par le même rendu instancié
// Promeneurs : PED_AMB d'ambiance, puis PROMO_N places de réserve pour les spectateurs du concert qui sortent de la foule le temps
// d'une action (T24) ; puis moi, les autres joueurs, la chanteuse et les spectateurs tout proches de la caméra (concert.ts)
const PED_AMB = 36, PROMO_N = 6, PED_N = PED_AMB + PROMO_N, SLOT_PED = 0, SLOT_ME = PED_N, SLOT_REMOTE = PED_N + 1, SLOT_MAX = PED_N + 14;
const SLOT_SINGER = SLOT_MAX, NEAR_SPEC = 2, SLOT_SPEC = SLOT_MAX + 1;
const people = buildPeople(scene, SLOT_MAX + 1 + NEAR_SPEC, blobTex(), SPEC_N + AMB_N);
performance.mark('obelisque:personnes');
// Trace pour les tests (multi.mjs) : pose du dernier promeneur annoncé (out : envoyé par moi au moment du coup, in : reçu)
const npcTrace: { out: { i: number; x: number; y: number; t: number } | null; in: { i: number; x: number; y: number; t: number } | null } = { out: null, in: null };
// Promeneurs d'ambiance (locaux à chaque téléphone)
const peds = makePeds(PED_N), SHIRTS = [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a, 0xe8e2d2, 0x7a8f4a, 0xb0485a];
const pedSt = peds.map(p => p.st);
// Places de réserve du concert : ni groupe ni zone, rangées hors de la place tant qu'aucun spectateur ne les occupe
const PARK = [-WORLD.halfW + 2, -WORLD.halfH + 2];
for (let i = PED_AMB; i < PED_N; i++) Object.assign(peds[i], { lead: -1, grp: -1, slot: 0, zone: 3 }), Object.assign(peds[i].st, { x: PARK[0], y: PARK[1], vx: 0, vy: 0 });
// Leurs décisions (shared/npc.ts) : réagir aux gestes reçus, rarement en prendre l'initiative ; le mannequin a les mêmes, en dernier dans la liste
const minds = makeMinds(PED_N), dummyMind = makeMind(4242), allMinds: Mind[] = [...minds, dummyMind];
minds.forEach((m, i) => { m.g = peds[i].grp; });                                  // petits groupes (peds.ts) : ils ripostent ensemble
const pedGo: (PedGo | null)[] = new Array(PED_N).fill(null), spontRng = { r: 977, me: 0 }, cands: Cand[] = [];
for (let i = 0; i < PED_N; i++) people.look(SLOT_PED + i, (i * 7 + 3) % 10, SHIRTS[(i * 5) % SHIRTS.length]);
const avoid: { x: number; y: number; fast: boolean }[] = [];
// Camion à crêpes (T26) : file d'attente (shared/crepes.ts, locale comme les promeneurs) et son rendu
const crepes = makeCrepes(PED_AMB), crepeView = buildCrepes(scene);   // la file ne prend que les promeneurs d'ambiance (le joueur : rang PED_AMB)
seedCrepes(crepes, peds, PED_AMB);
// Concert (T24, shared/concert.ts) : 150 spectateurs déterministes, dessinés à part (concert.ts) ; promo[k] : spectateur porté par la
// place de réserve PED_AMB + k (-1 libre). pedOn[i] : le promeneur i est affiché et simulé (les crowdShown premiers et les places occupées).
const crowd = addAmbient(makeCrowd(), world.props), concertView = buildConcertView(people, crowd, people.crowd(crowd.n), SLOT_SINGER, SLOT_SPEC, NEAR_SPEC);
const promo = new Int16Array(PROMO_N).fill(-1), promoCalm = new Float32Array(PROMO_N), pedOn = new Uint8Array(PED_N);
const shown = (i: number) => pedOn[i] === 1;
function refreshPedOn(): void { for (let i = 0; i < PED_N; i++) pedOn[i] = i < PED_AMB ? (i < crowdShown ? 1 : 0) : promo[i - PED_AMB] >= 0 ? 1 : 0; }
const specPos = Array.from({ length: crowd.n }, (_, i) => ({ x: crowd.hx[i], y: crowd.hy[i] }));
let ambShown = crowd.n - SPEC_N;                                  // personnes d'ambiance affichées (T39 ; garde-fou : un tiers)
const vie = buildStreetLife(scene);                   // trottinettes, pigeons (T39)
vie.onTakeoff = d => flap(1 - d / 30);              // bruit d'ailes, éteint à 30 m
let specShown = SPEC_N;                               // spectateurs affichés (garde-fou de fluidité : 60)
const honkAt = new Float64Array(AI_N);
// Défi des pièces d'or : les ramasser toutes le plus vite possible (à pied ou en voiture)
const coins = buildCoins(scene, COINS), coinGot = COINS.map(() => false);
// Ballons cœur (T25) : poteaux, réapparition, vols (règles dans shared/balloon.ts) ; un seul appel de dessin pour tous
const balloons = makeBalloons(), balloonFx = buildBalloons(scene, BALLOON_SPOTS, BALLOON_SPOTS.length + 20);
let nearBal = -1, balHeld = false;
const pedFlyIn = new Map<number, number>();   // promeneur → secondes avant son envol (il rejoint d'abord le poteau, voir net.onBalloon)
let coinCount = 0, coinT0 = 0, coinDoneAt = 0, coinBest: number | null = null;
try { const b = parseFloat(localStorage.getItem('obelisque.coins') ?? ''); if (b > 0) coinBest = b; } catch { /* ignoré */ }
const tagMarker = buildTagMarker(); scene.add(tagMarker);
net.onProp = (i, dx, dy) => world.knockProp(i, dx, dy, nowMs);
el2('horn').addEventListener('pointerdown', () => honk(1, 0.92));
const me = { name: '', color: PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)] };
const [sx0, sy0, sh0] = spawnPoint(0);
const walker = makeWalker(sx0, sy0, sh0);
const wPrev = { x: walker.x, y: walker.y, h: walker.h };
let myProfile = Math.floor(Math.random() * 10);
people.look(SLOT_ME, myProfile, me.color);
const lap = makeLap();
// Corps « renversables » : moi et le mannequin (les autres joueurs se projettent eux-mêmes et diffusent leur pose)
const meBody = makeBody(walker);

let mode: 'foot' | 'car' = 'foot', driving = -1, nearCar = -1, entering = false;
let started = false, acc = 0, last = 0, nowMs = 0, sendAcc = 0, spawnedOnline = false, needReclaim = false;
let camH = 0, camLift = 0, camBal = 0, footYaw = sh0, shake = 0, walkPhase = 0, actionHeld = false, punchHeld = false, takeHeld = false, kickHeld = false;

const body = document.body, el = (id: string) => document.getElementById(id)!;
const fade = el('fade'), exitBtn = el('exit');

function setMode(m: 'foot' | 'car'): void { mode = m; body.classList.toggle('foot', m === 'foot'); body.classList.toggle('car', m === 'car'); releaseAll(); }
function withFade(fn: () => void): void {
  if (TEST) { fn(); return; }
  fade.classList.add('on'); setTimeout(() => { fn(); fade.classList.remove('on'); }, 130);
}
function blocked(x: number, y: number): boolean {
  if (Math.abs(x) > WORLD.halfW - 1 || Math.abs(y) > WORLD.halfH - 1) return true;
  for (const sh of STATICS) {
    if (sh.kind === 'circle' ? Math.hypot(x - sh.x, y - sh.y) < sh.r + WALKER_R : Math.abs(x - sh.x) < sh.hw + WALKER_R && Math.abs(y - sh.y) < sh.hh + WALKER_R) return true;
  }
  return cars.some((c, i) => i !== driving && Math.hypot(x - c.s.x, y - c.s.y) < 2.6);
}
const carFree = (i: number) => !net.online || net.carOwner[i] === -1;
const myState = () => mode === 'car'
  ? { m: 1, x: cars[driving].s.x, y: cars[driving].s.y, h: cars[driving].s.h, steer: cars[driving].s.steer }
  : { m: 0, x: walker.x, y: walker.y, h: walker.h, steer: 0, tl: +meBody.tilt.toFixed(2), z: +meBody.z.toFixed(2), fy: +meBody.fly.alt.toFixed(2), bh: holding(meBody.fly) ? 1 : 0, ...friendPos() };
// Mes amis (T22) et leur position, envoyés avec mes états : le serveur vérifie d'après elle les coups de leur défense (guard)
function friendPos(): { fp?: number[][] } {
  const l: number[][] = [];
  for (let i = 0; i < PED_N && l.length < 3; i++) if (minds[i].fr > 0 && minds[i].fl === K_ME) l.push([i, +pedSt[i].x.toFixed(2), +pedSt[i].y.toFixed(2)]);
  return l.length ? { fp: l } : {};
}

function enterCar(): void {
  if (mode !== 'foot' || nearCar < 0 || entering || lulled() || meBody.down > 0 || meBody.stag > 0 || busy() || flying(meBody.fly)) return;   // pas de voiture en vol (T25)
  if (nearCar >= cars.length) { takeAi(nearCar - cars.length); return; }
  const i = nearCar; entering = true;
  sendState(myState());
  void claim(i).then(ok => {
    entering = false;
    if (!ok || mode !== 'foot') return;
    withFade(() => { driving = i; camH = cars[i].s.h; cars[i].remote = false; setMode('car'); });
  });
}
// T21 : prendre une voiture de la circulation arrêtée. Pas de scène de « vol » : le conducteur s'efface, la voiture devient une
// voiture partagée sur une place de réserve, à la même pose et de même teinte ; une remplaçante reviendra plus tard par la rue Royale.
function adoptAi(j: number, k: number): void {
  const a = ai[k].st, c = cars[j];
  Object.assign(c.s, makeCar(a.x, a.y, a.h)); c.px = a.x; c.py = a.y; c.ph = a.h; c.roll = c.pitch = c.yawRate = c.accel = 0; c.touched = 0;
  carSrc[j] = k * 1000 + ai[k].gen; fleetModels[j] = aiModel(k); fleetColors[j] = aiColor(k, ai[k].gen);
}
function takeAi(k: number): void {
  if (!aiTakeable(ai[k], walker.x, walker.y)) return;
  const drive = (j: number) => withFade(() => { driving = j; camH = cars[j].s.h; cars[j].remote = false; setMode('car'); });
  if (!net.online) {
    const j = pickSpare(cars.map((c, i) => ({ x: c.s.x, y: c.s.y, owner: i === driving ? 0 : -1 })), [walker, ...remotes]);
    if (j < 0) return;
    adoptAi(j, k); retireAi(ai, k, replaceDelay(k, ai[k].gen)); drive(j); return;
  }
  entering = true; sendState(myState());
  void claimAi(k).then(j => {
    entering = false;
    if (j < 0 || mode !== 'foot') return;
    if (ai[k].gone === 0) { adoptAi(j, k); retireAi(ai, k, Infinity); }   // en ligne, la remplaçante viendra du serveur
    drive(j);
  });
}
function knockPropBy(s: CarState, i: number, v: number): void { world.knockProp(i, s.vx, s.vy, nowMs); sendProp(i, s.vx / v, s.vy / v); }
function leaveCarTo(x: number, y: number, h: number): void {
  walker.x = wPrev.x = x; walker.y = wPrev.y = y; walker.h = wPrev.h = h; walker.vx = walker.vy = 0;
  footYaw = h; driving = -1; setMode('foot');
}
function exitCar(): void {
  if (mode !== 'car' || Math.abs(cars[driving].s.vf) > 4) return;
  const c = cars[driving].s, i = driving;
  // Côté conducteur (gauche), sinon à droite, sinon derrière.
  const spots: [number, number][] = [[-Math.sin(c.h) * 1.9, Math.cos(c.h) * 1.9], [Math.sin(c.h) * 1.9, -Math.cos(c.h) * 1.9], [-Math.cos(c.h) * 3.6, -Math.sin(c.h) * 3.6]];
  const spot = spots.find(([dx, dy]) => !blocked(c.x + dx, c.y + dy)) ?? spots[0];
  withFade(() => {
    sendRelease(i, c.x, c.y, c.h); cars[i].touched = nowMs + TOUCH_MS;
    leaveCarTo(c.x + spot[0], c.y + spot[1], c.h);
  });
}
el('enter').addEventListener('click', enterCar);
exitBtn.addEventListener('click', exitCar);

// --- Autres joueurs ---
interface RemoteVisual { slot: number; label: THREE.Sprite; x: number; y: number; phase: number; name: string; color: number }
const freeSlots = Array.from({ length: SLOT_MAX - SLOT_REMOTE }, (_, i) => SLOT_MAX - 1 - i);   // les plus petits numéros d'abord
const remoteVisuals = new Map<number, RemoteVisual>();
let remotes: Remote[] = [];

// --- Câlins : 5 s de léthargie pour la personne câlinée, avec des cœurs au-dessus de sa tête ---
const DUMMY = -99;                                   // mannequin d'entraînement, présent seulement hors ligne
const dummy: Remote = { id: DUMMY, m: 0, x: 22.5, y: -30, h: -0.6, car: -1, steer: 0, tilt: 0, z: 0, fy: 0, bh: 0 };
const dummyBody = makeBody(makeWalker(dummy.x, dummy.y, dummy.h));
const hitAt = new Map<number, number>();
net.onHit = (vx, vy) => { if (mode === 'foot' && !aloft(meBody.fly)) { knockKey(K_ME, vx, vy); thud(1); shake = 1; } };
const hugged = new Map<number, number>();            // identifiant → fin de la léthargie
const posing = new Map<number, number>();            // identifiant → fin du geste de câlin
// Câlin face à face (T33b, shared/hug.ts) : partenaire du couple en cours (les deux sens), qui a pris l'initiative, but figé de chaque corps que ce
// téléphone déplace, et secondes de simulation écoulées (le rapprochement ne dépend pas de l'horloge)
const hugPair = new Map<number, number>(), hugLead = new Set<number>(), hugGoals = new Map<number, HugGoal>(), hugT = new Map<number, number>(), hugRelay = new Set<number>();   // hugRelay : promeneurs d'un autre téléphone
let nearPlayer = -1, hugCd = 0, lullFrom = '', nearSpec = -1;
const SPEC_HUG = -7777;                              // nearPlayer : le plus proche est un spectateur du concert (nearSpec)
// Identifiants de câlin : joueurs (net.id), mannequin (DUMMY), promeneur i (PEDK(i))
const PEDK = (i: number) => -1000 - i, pedOfHug = (id: number) => id <= -1000 ? -1000 - id : -1;
const lulled = () => (hugged.get(net.id) ?? 0) > nowMs;
function onHug(from: number, to: number): void {
  { const k = keyOfHug(to); if (k !== NOBODY && aloft(bodyOf(k).fly)) return; }           // en l'air au ballon : personne ne vous câline (T25)
  if (from === net.id) hugWith.set(to, nowMs); else if (to === net.id) hugWith.set(from, nowMs);
  hugged.set(to, nowMs + HUG_MS); posing.set(from, nowMs + HUG_GESTURE_S * 1000); posing.set(to, nowMs + HUG_GESTURE_S * 1000);
  hugPair.set(from, to); hugPair.set(to, from); hugLead.add(from); hugLead.delete(to); for (const id of [from, to]) { hugGoals.delete(id); hugT.set(id, 0); }
  const fk = keyOfHug(from), tk = keyOfHug(to);
  if (to === net.id) {
    lullFrom = pedOfHug(from) >= 0 ? 'un passant' : net.roster.get(from)?.name ?? 'Mannequin'; releaseAll();
    const pi = pedOfHug(from); if (pi >= 0 && pi < PED_AMB && net.online) { const q = peds[pi].st, g = hugGoal(q, walker.x, walker.y, true); sendNpc(pi, A_HUG, 0, 0, g.x, g.y, Math.atan2(walker.y - g.y, walker.x - g.x)); }   // les autres voient le câlin du promeneur, là où il s'arrête (T33b)
  }
  if (tk >= 0) { peds[tk].lull = HUG_MS / 1000; peds[tk].st.vx = peds[tk].st.vy = 0; }
  if ((tk >= 0 || tk === K_DUMMY) && fk !== NOBODY) npcReact(to, EV_HUGGED);   // émoji : seulement si celui qui câline a un corps ici (comme les coups)
  if (tk >= 0 || tk === K_DUMMY) onHugged(mindOf(tk), fk, tk === K_DUMMY);           // il rendra peut-être le câlin (le mannequin toujours)
  if (fk === K_ME && (tk >= 0 || tk === K_DUMMY)) makeFriend(tk, K_ME);                                          // T22 : il devient mon ami et me suit
}
// --- Amis (T22, shared/friend.ts) : qui est câliné par un joueur le suit 2 min, des cœurs au-dessus de la tête, et le défend ---
// Clé d'un autre joueur comme cible ou personne suivie (les promeneurs : rang ≥ 0, le mannequin K_DUMMY, moi K_ME)
const RK = (id: number) => -100 - id, ridOfKey = (k: number) => k <= -100 ? -100 - k : -1;
// Le vendeur du camion à crêpes (T26) reçoit le câlin comme tout le monde (cœurs, léthargie de 5 s sur place) mais ne devient
// l'ami de personne : il ne quitte pas son comptoir.
function makeFriend(k: number, lead: number): void {
  if (k === VENDOR) return;
  const old = befriend(mindOf(k), allMinds, lead); if (!mindOf(k).fr) return;
  if (lead === K_ME && k >= 0 && k < PED_AMB && net.online) { const q = peds[k].st; sendNpc(k, 5, 0, 0, q.x, q.y, q.h); }    // les autres le voient me suivre, depuis sa pose
  if (old && lead === K_ME && net.online) { const j = minds.indexOf(old); if (j >= 0 && j < PED_AMB) sendNpc(j, 5, 1, 0, 0, 0, 0); }
}
function dropFriend(k: number): void {
  const m = mindOf(k); if (m.fr <= 0) return;
  if (m.fl === K_ME && k >= 0 && k < PED_AMB && net.online) sendNpc(k, 5, 1, 0, 0, 0, 0);
  unfriend(m);
}
// Mes coups qui ont porté (clé locale, ou RK(id) d'un autre joueur) → instant en s : qui j'ai frappé, mes amis ne le frappent pas (revue T22)
const myHits = new Map<number, number>();
const hitByMe = (k: number) => myHits.get(k) ?? -1e9;
const groupOf: number[] = [];
// Je viens d'être frappé ou plaqué par `from` (clé locale, ou RK(id) d'un autre joueur) : mes amis proches viennent me défendre,
// seulement si je suis la victime (je n'ai frappé ni lui ni son groupe dans les FRIEND_PROVOKED s)
function rescueMe(from: number): void {
  if (from === NOBODY) return;
  groupOf.length = 0;
  if (from >= 0 && peds[from].grp >= 0) for (let j = 0; j < PED_N; j++) if (peds[j].grp === peds[from].grp) groupOf.push(j);
  const provoked = provokedBy(hitByMe, from, groupOf, nowMs / 1000);
  rescue(allMinds, K_ME, from, j => keyOfMind(j) !== from && (j < PED_N ? shown(j) : !net.online) && Math.hypot(bodyOf(keyOfMind(j)).st.x - walker.x, bodyOf(keyOfMind(j)).st.y - walker.y) < 14, provoked);
}
const keyOfMind = (j: number) => j < PED_N ? j : K_DUMMY;
// Position de la personne suivie : moi (à pied ou en voiture), ou un autre joueur ; null si elle a disparu. En vol (ballon, T25), on
// suit sa position au sol : l'ami marche sous elle sans s'envoler (il ne prend jamais de ballon) et l'attend là où elle se pose.
const leadTmp: Lead = { x: 0, y: 0, h: 0, v: 0, car: false };
function leadOf(k: number): Lead | null {
  if (k === K_ME) {
    if (mode === 'car') { const c = cars[driving].s; Object.assign(leadTmp, { x: c.x, y: c.y, h: c.h, v: 0, car: true }); }
    else Object.assign(leadTmp, { x: walker.x, y: walker.y, h: walker.h, v: Math.hypot(walker.vx, walker.vy), car: false });
    return leadTmp;
  }
  const id = ridOfKey(k); if (id < 0 || !net.online) return null;
  const r = remotes.find(q => q.id === id); if (!r) return null;
  Object.assign(leadTmp, { x: r.x, y: r.y, h: r.h, v: 0.8, car: r.m === 1 }); return leadTmp;             // vitesse inconnue : il garde un pas de marche
}
net.onHug = onHug;
// --- Câlin face à face (T33b) : rapprochement, cap et fin du geste, pour tout corps que ce téléphone déplace (moi, promeneur, ami, Mannequin) ---
const hugWith = new Map<number, number>();           // partenaire de mon dernier câlin → début du geste (ms) : la séparation reste douce un moment
function endHug(id: number): void { for (const i of [id, hugPair.get(id) ?? id]) { posing.delete(i); hugPair.delete(i); hugLead.delete(i); hugGoals.delete(i); hugT.delete(i); } }
function sweepHugs(): void { for (const [id, until] of posing) if (until <= nowMs) { posing.delete(id); hugPair.delete(id); hugLead.delete(id); hugGoals.delete(id); hugT.delete(id); hugRelay.delete(id); } for (const [id, t0] of hugWith) if (nowMs - t0 > 6000) hugWith.delete(id); }
// Séparation joueur / partenaire de câlin (T33b). Pendant le geste : plancher HUG_FLOOR (on peut être à 0,45 m, pas dedans). Ensuite et pendant 6 s : l'écart
// ne diminue jamais et ne grandit que de 1,2 m/s (sinon le couple « saute » à 0,8 m, ou l'on traverse l'autre en marchant sur lui). `d` : écart actuel (m).
const HUG_FLOOR = 0.4, hugGap = new Map<number, { g: number; n: number }>();
let hugN = 0;
function hugPush(id: number, push: number, d: number): number {
  if (hugWith.get(id) === undefined) return push;
  const gesture = (posing.get(net.id) ?? 0) > nowMs && hugPair.get(net.id) === id, last = hugGap.get(id);
  const prev = last && last.n === hugN - 1 ? last.g : 0.8;                         // écart du pas précédent (sinon : pas de mémoire, séparation normale)
  const p = Math.max(0, Math.min(push, (gesture ? HUG_FLOOR : prev + 1.2 * DT) - d));
  hugGap.set(id, { g: d + p, n: hugN }); return p;
}
// `ahead` (calcul du but seulement) : un autre joueur est vu INTERP_MS en retard ; on le replace là où il est vraiment, sinon deux joueurs qui courent s'enfoncent
function hugPartnerPos(id: number, ahead = false): { x: number; y: number } | null {
  const q = hugPair.get(id); if (q === undefined) return null;
  const pk = keyOfHug(q); if (pk !== NOBODY) { if (pk >= 0 && !shown(pk)) return null; return bodyOf(pk).st; }
  const r = remotes.find(o => o.id === q); if (!(r && r.m === 0 && r.tilt <= 0.3 && r.fy <= BAL_REACH_Z)) return null;
  return ahead && r.vx !== undefined ? { x: r.x + r.vx * INTERP_MS / 1000, y: r.y + (r.vy ?? 0) * INTERP_MS / 1000 } : r;
}
// Cap de rendu d'un joueur distant pendant le câlin : il se tourne vers son partenaire en HUG_TURN_S (son propre téléphone le fait aussi, mais 130 ms plus tard)
function faceHug(id: number, h: number, x: number, y: number): number {
  const until = posing.get(id) ?? 0; if (until <= nowMs) return h;
  const p = hugPartnerPos(id); if (!p) return h;
  const k = Math.min(1, (HUG_GESTURE_S - (until - nowMs) / 1000) / HUG_TURN_S); return lerpAngle(h, Math.atan2(p.y - y, p.x - x), k * k * (3 - 2 * k));
}
// Rien ne se traverse : promeneurs (ils cèdent) et autres joueurs (c'est moi qui suis repoussé), aussi quand je titube ou que je suis projeté (T33b : un coup en plein câlin ne fait plus traverser le partenaire)
function sepFromPeople(): void {
  for (let i = 0; i < PED_N; i++) { const pd = peds[i]; if (!shown(i)) continue; const dx = pd.st.x - walker.x, dy = pd.st.y - walker.y, d = Math.hypot(dx, dy); if (pd.down === 0 && d < 0.8 && d > 0.01) { const o = hugPush(PEDK(i), 0.8 - d, d) / d; pd.st.x += dx * o * 0.7; pd.st.y += dy * o * 0.7; walker.x -= dx * o * 0.3; walker.y -= dy * o * 0.3; } }
  for (const r of remotes) { if (r.m !== 0) continue; const dx = walker.x - r.x, dy = walker.y - r.y, d = Math.hypot(dx, dy); if (d < 0.8 && d > 0.01) { const o = hugPush(r.id, 0.8 - d, d) / d; walker.x += dx * o; walker.y += dy * o; } }
}
function stepHugs(): void {
  sweepHugs(); hugN++;
  for (const id of posing.keys()) {
    const k = keyOfHug(id), q = hugPair.get(id); if (k === NOBODY || q === undefined) continue;   // un autre joueur : son téléphone le déplace
    const b = bodyOf(k), st = b.st, p = hugPartnerPos(id), relayed = hugRelay.has(id);
    // Interrompu (coup, voiture, plaquage, ballon, voiture prise, partenaire parti) : le geste s'arrête là, personne n'est tiré
    if (!p || (k === K_ME && mode !== 'foot') || b.duo !== 0 || b.down > 0 || b.stag > 0 || b.tilt > 0.3 || aloft(b.fly) || (lunging(b) && !relayed)) { endHug(id); continue; }
    if (relayed) continue;                       // promeneur d'un autre téléphone : il glisse vers la pose annoncée (le but de là-bas), rien d'autre à faire ici
    const t = hugT.get(id) ?? 0; hugT.set(id, t + DT);
    let g = hugGoals.get(id); if (!g) { const pa = hugPartnerPos(id, true) ?? p; g = hugGoal(st, pa.x, pa.y, hugLead.has(id)); hugGoals.set(id, g); }
    const v = hugStep(st, g, t, DT, allCarStates); pushFromProps(world.props, st, k === K_ME ? 0.42 : BODY_R); hugTurn(st, p.x, p.y, DT);
    if (k !== K_ME) { b.amp = v; b.phase += v * DT * 4.4; }
  }
}
function hug(): void {
  if (mode !== 'foot' || nearPlayer === -1 || lulled() || nowMs < hugCd || meBody.down > 0 || busy() || flying(meBody.fly)) return;
  if (nearPlayer === SPEC_HUG && promo.indexOf(-1) < 0) return;
  hugCd = nowMs + 8000;
  if (nearPlayer === SPEC_HUG) { const p = promote(nearSpec); if (p < 0) return; nearPlayer = PEDK(p); }   // spectateur du concert : il sort de la foule
  if (nearPlayer === DUMMY || pedOfHug(nearPlayer) >= 0) onHug(net.id, nearPlayer); else sendHug(nearPlayer);   // le mannequin et les promeneurs le rendent eux-mêmes (npc.ts)
}
el('hug').addEventListener('click', hug);
// Ballon cœur (T25) : je l'attrape au poteau ; il me soulève (shared/balloon.ts). Les autres joueurs voient sa disparition.
function grabBalloon(): void {
  if (mode !== 'foot' || nearBal < 0 || !canAct() || flying(meBody.fly)) return;
  const i = nearBal; nearBal = -1;
  takeBalloon(balloons, i); startFlight(meBody.fly); walker.vx = walker.vy = 0; releaseAll(); whoosh(0.4);
  walker.h = Math.atan2(BALLOON_SPOTS[i][1] - walker.y, BALLOON_SPOTS[i][0] - walker.x);
  if (net.online) { sendState(myState()); sendBalloon(i); }                       // le serveur tient les poteaux : il confirme ou refuse
}
// Un promeneur prend un ballon (par jeu, rarement) : hors ligne tout de suite ; en ligne, sur l'accord du serveur, pour tous en même temps
function pedTakeBalloon(i: number, b: number): void {
  const q = peds[i].st;
  if (net.online) { sendBalloon(b, i, q.x, q.y); return; }
  takeBalloon(balloons, b); startFlight(peds[i].fly); q.vx = q.vy = 0;
}
net.onBalloon = (i, w, x, y) => {
  takeBalloon(balloons, i);
  const pi = pedOfHug(w); if (pi < 0 || pi >= PED_AMB) return;                   // un joueur : sa hauteur arrive avec ses états
  balloons.pedCd = BAL_PED_CD;
  // Le promeneur rejoint en 0,3 s l'endroit où il a pris le ballon (glissé ; placé s'il en est loin, simulations divergentes), puis s'envole
  const q = peds[pi], d = Math.hypot(x - q.st.x, y - q.st.y); q.st.vx = q.st.vy = 0; q.wait = Math.max(q.wait, 1);
  if (d < 6 && q.down <= 0) Object.assign(q.lg, { x0: q.st.x, y0: q.st.y, x1: x, y1: y, t: 0, dur: NPC_BLEND, v: d / NPC_BLEND }); else { q.st.x = x; q.st.y = y; }
  pedFlyIn.set(pi, d < 6 && q.down <= 0 ? NPC_BLEND : 0);
};
// Prise refusée (quelqu'un d'autre l'a eue d'abord) : je lâche aussitôt, à peine décollé, et retombe sur mes pieds
net.onBalloonNo = (_i, pi) => { if (pi < 0 && holding(meBody.fly)) meBody.z = Math.max(meBody.z, endFlight(meBody.fly)); };
net.onBalloons = l => l.forEach((v, i) => { if (i < balloons.left.length) balloons.left[i] = v; });
el('balloon').addEventListener('pointerdown', e => { e.preventDefault(); grabBalloon(); });

// --- Gestes entre personnes : coup de poing, coup de pied et plaquage ---
// Règle : tout le monde frappe et reçoit de la même façon (moi, les autres joueurs, les promeneurs, le mannequin). Les règles et les effets
// sont dans shared/punch.ts, shared/kick.ts et shared/takedown.ts et s'appliquent à un corps quelconque (Ped). Ici, un corps local est désigné par une clé :
// rang du promeneur (≥ 0), K_DUMMY le mannequin, K_ME moi. Les autres joueurs se gèrent eux-mêmes : le serveur vérifie et relaie.
const K_DUMMY = -1, K_ME = -2;
const bodyOf = (k: number): Ped => k >= 0 ? peds[k] : k === K_DUMMY ? dummyBody : meBody;
const NOBODY = -9;                                   // attaquant distant ou inconnu (pas de corps local)
const keyOfHug = (id: number) => id <= -1000 ? -1000 - id : id === DUMMY ? K_DUMMY : id === net.id ? K_ME : NOBODY;
const hugOfKey = (k: number) => k >= 0 ? PEDK(k) : k === K_DUMMY ? DUMMY : net.id;
const mindOf = (k: number): Mind => k >= 0 ? minds[k] : dummyMind;
// Visage (T4) : un personnage qui va frapper, plaquer ou donner un coup de pied (riposte, vengeance) fronce les sourcils
const angry = (m: Mind) => (m.act === A_PUNCH || m.act === A_TAKE || m.act === A_KICK) && (m.mode === M_CHASE || m.mode === M_LATER || m.mode === M_HOLD);
// Gestes en cours (clip joué par-dessus l'allure) : joueurs et mannequin par identifiant, promeneurs par rang ; [geste, début en ms]
const acts = new Map<number, [number, number]>(), pedAct = new Int8Array(PED_N).fill(-1), pedActT = new Float64Array(PED_N);
function setAct(k: number, act: number, t0 = nowMs): void { if (k >= 0) { pedAct[k] = act; pedActT[k] = t0; } else acts.set(k === K_DUMMY ? DUMMY : net.id, [act, t0]); }
const actOf = (k: number, t0: number) => nowMs - t0 < actDuration(k) * 1000 ? { act: k, actT: (nowMs - t0) / 1000 } : null;
// Protégé : plaqué ou immunisé (shared), ou engourdi par un câlin ; pour les autres joueurs, d'après les relais du serveur
const safeUntil = new Map<number, number>();         // autres joueurs : fin de leur immunité, d'après les plaquages relayés par le serveur
const hugLulled = (k: number) => k >= 0 ? peds[k].lull > 0 : (hugged.get(k === K_DUMMY ? DUMMY : net.id) ?? 0) > nowMs;
const localShielded = (k: number) => shielded(bodyOf(k)) || hugLulled(k);
const remoteShielded = (id: number) => id === DUMMY ? localShielded(K_DUMMY) : (hugged.get(id) ?? 0) > nowMs || (safeUntil.get(id) ?? 0) > nowMs || !!duoOf(RK(id));
let chokeShown = false;
const hitFx = el2('hitfx'), punchBtn = el2('punch'), takeBtn = el2('take'), kickBtn = el2('kick');
function flashHit(): void { hitFx.classList.add('on'); requestAnimationFrame(() => hitFx.classList.remove('on')); }

// Un promeneur en groupe est frappé ou plaqué par quelqu'un d'extérieur au groupe : ses compagnons proches peuvent venir riposter (3 au plus)
function provoked(to: number, from: number): void {
  if (to < 0 || peds[to].grp < 0 || (from >= 0 && peds[from].grp === peds[to].grp)) return;
  const v = peds[to].st; rally(allMinds, to, from, j => shown(j) && npcReady(j) && Math.hypot(pedSt[j].x - v.x, pedSt[j].y - v.y) < RALLY_RANGE);
}
// Coup (de poing, ou de pied si kick) qui porte sur un corps local (venu d'un attaquant local ou relayé par le serveur) : mêmes effets pour tous.
// Le coup de pied pousse plus loin (shared/kick.ts) ; la cible réagit avec le même clip que pour un coup au buste, ou tombe.
function receivePunch(from: number, to: number, k: 1 | 2, dx: number, dy: number, c: number, kick = false): void {
  const byMe = from === K_ME;
  if (byMe) myHits.set(to, nowMs / 1000);
  if ((to >= 0 || to === K_DUMMY) && from !== NOBODY && friendOf(mindOf(to), from)) dropFriend(to);           // frappé par celui qu'il suit : il le quitte
  if ((from >= 0 || from === K_DUMMY) && friendOf(mindOf(from), to)) dropFriend(from);                          // il frappe celui qu'il suivait : plus ami
  if (to === K_ME) rescueMe(from);                                                                             // mes amis me défendent (T22)
  if (kick) applyKick(bodyOf(to), k, dx, dy); else applyPunch(bodyOf(to), k, dx, dy);
  setAct(to, k === 2 ? ACT_FALL : c || kick ? ACT_HIT_CHEST : ACT_HIT_HEAD);
  // il réagit (rend le coup, fuit…, émoji), son groupe aussi ; pas pour un attaquant sans corps ici (NOBODY : c'est le téléphone de l'attaquant qui décide)
  if ((to >= 0 || to === K_DUMMY) && from !== NOBODY) { onPunched(mindOf(to), allMinds, from, dx, dy, k === 2, to === K_DUMMY); provoked(to, from); npcReact(hugOfKey(to), EV_PUNCHED); }
  if (to === K_ME && from >= 0 && from < PED_AMB && net.online) { const q = peds[from].st; sendNpc(from, kick ? A_KICK : A_PUNCH, c, k, q.x, q.y, q.h); npcTrace.out = { i: from, x: q.x, y: q.y, t: nowMs }; }
  if (to === K_ME) { releaseAll(); smack(1); if (kick) thud(0.5); shake = Math.max(shake, k === 2 || kick ? 1 : 0.6); flashHit(); }
  else { smack(byMe ? (k === 2 || kick ? 1 : 0.8) : 0.5); if (byMe) shake = Math.max(shake, k === 2 || kick ? 0.5 : 0.3); }
}
// Coups lancés par un corps local sur un corps local : appliqués quand le poing (ou le pied) arrive, PUNCH_IMPACT (KICK_IMPACT) s après le geste
const impacts: { at: number; from: number; to: number; c: number; kick: boolean }[] = [];
let punchSeq = 0;
// Un corps local frappe un autre corps local : délai, il se tourne vers lui et s'avance si besoin (shared/actor.ts), puis lance le geste
function strike(from: number, to: number, c: number): void {
  const a = bodyOf(from), b = bodyOf(to); beginPunch(a, b.st.x, b.st.y);
  setAct(from, c ? ACT_CROSS : ACT_JAB); impacts.push({ at: nowMs + PUNCH_IMPACT * 1000, from, to, c, kick: false });
}
// Même chose avec un coup de pied : appui sur une jambe, pas vers la cible si elle est un peu loin (shared/actor.ts)
function kickBy(from: number, to: number): void {
  const a = bodyOf(from), b = bodyOf(to); beginKick(a, b.st.x, b.st.y);
  setAct(from, ACT_KICK); impacts.push({ at: nowMs + KICK_IMPACT * 1000, from, to, c: 1, kick: true });
}
function stepImpacts(): void {
  for (let j = impacts.length - 1; j >= 0; j--) {
    const m = impacts[j]; if (nowMs < m.at) continue; impacts.splice(j, 1);
    const a = bodyOf(m.from), b = bodyOf(m.to), d = Math.hypot(b.st.x - a.st.x, b.st.y - a.st.y) || 1;
    if (!punchable(b) || hugLulled(m.to) || (m.to === K_ME && mode !== 'foot') || ((m.to === K_DUMMY || m.from === K_DUMMY) && net.online) || d > (m.kick ? KICK_REACH : PUNCH_REACH) + 0.6) { whoosh(0.8); continue; }
    const dx = (b.st.x - a.st.x) / d, dy = (b.st.y - a.st.y) / d;
    receivePunch(m.from, m.to, m.kick ? countKick(b.pc, b.stag > 0, nowMs / 1000) : countPunch(b.pc, nowMs / 1000), dx, dy, m.c, m.kick);
  }
}
// Mon coup : cible = promeneur ou joueur à pied (le mannequin hors ligne) le plus proche devant moi, à portée en comptant le pas vers elle, non protégé
function punch(): void {
  if (mode !== 'foot' || lulled() || !canPunch(meBody)) return;
  const c = punchSeq++ % 2, R = PUNCH_REACH + PUNCH_STEP;
  promoteFor(pickPunchTarget(walker.x, walker.y, walker.h, specPos, specSkip, R));
  const pi = pickPunchTarget(walker.x, walker.y, walker.h, pedSt, i => !shown(i) || !punchable(peds[i]) || peds[i].lull > 0, R);
  const ri = pickPunchTarget(walker.x, walker.y, walker.h, remotes, i => remotes[i].m !== 0 || remotes[i].tilt > 0.3 || remotes[i].fy > BAL_REACH_Z || remoteShielded(remotes[i].id), R);
  const dp = pi >= 0 ? Math.hypot(pedSt[pi].x - walker.x, pedSt[pi].y - walker.y) : 1e9, dr = ri >= 0 ? Math.hypot(remotes[ri].x - walker.x, remotes[ri].y - walker.y) : 1e9;
  const tx = dp <= dr ? (pi >= 0 ? pedSt[pi] : null) : remotes[ri];
  if (!tx) { beginPunch(meBody); setAct(K_ME, c ? ACT_CROSS : ACT_JAB); whoosh(0.8); if (net.online) sendPunch(-1, c); return; }
  if (dp <= dr) strike(K_ME, pi, c);
  else if (remotes[ri].id === DUMMY) strike(K_ME, K_DUMMY, c);
  else { beginPunch(meBody, tx.x, tx.y); setAct(K_ME, c ? ACT_CROSS : ACT_JAB); sendState(myState()); sendPunch(remotes[ri].id, c); }   // cap à jour d'abord : le serveur vérifie le cône et relaie
}
net.onPunch = (from, to, k, dx, dy, c) => {
  if (from !== net.id) acts.set(from, [c ? ACT_CROSS : ACT_JAB, nowMs]);
  if (to < 0 || k === 0) return;
  if (from === net.id) myHits.set(RK(to), nowMs / 1000);
  if (to === net.id) { if (mode === 'foot' && meBody.down <= 0 && !aloft(meBody.fly)) { receivePunch(NOBODY, K_ME, k === 2 ? 2 : 1, dx, dy, c); rescueMe(RK(from)); } }
  else { acts.set(to, [k === 2 ? ACT_FALL : c ? ACT_HIT_CHEST : ACT_HIT_HEAD, nowMs]); if (from === net.id) { smack(0.8); shake = Math.max(shake, 0.3); } }
};
punchBtn.addEventListener('pointerdown', e => { e.preventDefault(); punch(); });

// Coup de pied (T20) : même cible que le coup de poing (devant soi, debout, non protégée), portée 1,6 m (+ un pas de 0,5 m), délai 1,2 s ;
// la cible recule de 1,8 m, ou tombe si elle titubait déjà. Mêmes règles pour tous (shared/kick.ts) ; entre joueurs, le serveur vérifie et relaie.
function kick(): void {
  if (!canAct() || !canKick(meBody)) return;
  promoteFor(pickKickTarget(walker.x, walker.y, walker.h, specPos, specSkip));
  const pi = pickKickTarget(walker.x, walker.y, walker.h, pedSt, i => !shown(i) || !punchable(peds[i]) || peds[i].lull > 0);
  const ri = pickKickTarget(walker.x, walker.y, walker.h, remotes, i => remotes[i].m !== 0 || remotes[i].tilt > 0.3 || remotes[i].fy > BAL_REACH_Z || remoteShielded(remotes[i].id));
  const dp = pi >= 0 ? Math.hypot(pedSt[pi].x - walker.x, pedSt[pi].y - walker.y) : 1e9, dr = ri >= 0 ? Math.hypot(remotes[ri].x - walker.x, remotes[ri].y - walker.y) : 1e9;
  whoosh(0.9);
  if (pi < 0 && ri < 0) { beginKick(meBody); setAct(K_ME, ACT_KICK); if (net.online) sendKick(-1); return; }
  if (dp <= dr) kickBy(K_ME, pi);
  else if (remotes[ri].id === DUMMY) kickBy(K_ME, K_DUMMY);
  else { beginKick(meBody, remotes[ri].x, remotes[ri].y); setAct(K_ME, ACT_KICK); sendState(myState()); sendKick(remotes[ri].id); }   // cap à jour d'abord : le serveur vérifie et relaie
}
net.onKick = (from, to, k, dx, dy) => {
  if (from !== net.id) acts.set(from, [ACT_KICK, nowMs]);
  if (to < 0 || k === 0) return;
  if (from === net.id) myHits.set(RK(to), nowMs / 1000);
  if (to === net.id) { if (mode === 'foot' && meBody.down <= 0 && !aloft(meBody.fly)) { receivePunch(NOBODY, K_ME, k === 2 ? 2 : 1, dx, dy, 1, true); rescueMe(RK(from)); } }
  else { acts.set(to, [k === 2 ? ACT_FALL : ACT_HIT_CHEST, nowMs]); if (from === net.id) { smack(1); shake = Math.max(shake, 0.5); } }
};
kickBtn.addEventListener('pointerdown', e => { e.preventDefault(); kick(); });

// --- Plaquage au sol à deux (T28, venu de main) : l'auteur saisit la cible, l'amène au sol et la contrôle (clips prise_a/prise_b,
// tools/anim/prise.py) ; pendant les 2 s au sol, une seconde pression (ÉTRANGLER) lance l'étranglement : la personne tenue tape trois fois au
// sol et elle est lâchée. Puis chacun se relève ; la cible est ensuite TAKE_IMMUNE s à l'abri. Non violent : personne n'est blessé.
// Mêmes règles pour tous : n'importe quel corps (moi, un promeneur, le mannequin, un autre joueur) peut la faire et la subir. La séquence
// est écrite dans shared/duo.ts (ancrage, place libre, temps, positions) ; ici, chaque téléphone conduit les corps qu'il simule et pose les autres.
// Clés des personnes : celles des gestes (K_ME, K_DUMMY, rang de promeneur), RK(id) pour un autre joueur.
interface Duo extends DuoAnchor { from: number; to: number; t0: number; pe: number; npcPe: number; thud: boolean; taps: number; freed: boolean; camOff: boolean }
const duos: Duo[] = [];
const duoOf = (k: number): Duo | undefined => { for (const d of duos) if (d.from === k || d.to === k) return d; return undefined; };
const duoEl = (d: Duo) => (nowMs - d.t0) / 1000;
const isLocalKey = (k: number) => k > -100;
const keyOfRemote = (id: number) => id === DUMMY ? K_DUMMY : id === net.id ? K_ME : RK(id);
const busy = () => meBody.lock > 0 || meBody.duo > 0;   // bloqué pendant un geste ou une prise au sol (délais et blocage : shared/actor.ts, communs à tous)
const duoDiscs: Disc[] = [];
let duoRng = 777;
const duoRnd = () => { duoRng = (duoRng * 1664525 + 1013904223) >>> 0; return duoRng / 4294967296; };
// Ancrage de la prise : dans l'axe de l'attaque s'il y a la place d'aller au sol (décor, mobilier debout, voitures, bord de carte), sinon en tournant autour de la cible
function duoAnchor(sx: number, sy: number, tx: number, ty: number, th: number): DuoAnchor | null {
  if (inTruck(tx, ty) || inTruck(sx, sy)) return null;                           // dans le camion à crêpes (T26) : pas la place
  return duoAim(sx, sy, tx, ty, th, allCarStates, propDiscs(world.props, duoDiscs));
}
// Départ, pour tous les corps : la cible et l'auteur cessent tout geste ; réactions (amis, riposte, groupe, émoji) comme pour un coup
function duoBegin(from: number, to: number, a: DuoAnchor, t0 = nowMs): Duo {
  const d: Duo = { ...a, from, to, t0, pe: -1, npcPe: -1, thud: false, taps: 0, freed: false, camOff: false };
  duos.push(d);
  for (const k of [from, to]) {
    if (!isLocalKey(k)) continue;
    const b = bodyOf(k); b.duo = k === from ? 1 : 2; stopActing(b); b.stag = 0; b.st.vx = b.st.vy = 0; b.wait = Math.max(b.wait, 1);
    if (k >= 0) pedAct[k] = -1; else acts.delete(k === K_DUMMY ? DUMMY : net.id);
    if (k === K_ME) releaseAll();
    for (let j = impacts.length - 1; j >= 0; j--) if (impacts[j].from === k || impacts[j].to === k) impacts.splice(j, 1);   // coups partis : annulés
  }
  if (isLocalKey(from)) bodyOf(from).tcd = TAKE_CD;
  if (from >= 0 || from === K_DUMMY) { if (duoRnd() < 0.5) d.npcPe = DUO_SOL + 0.3 + duoRnd() * 1.2; }   // un personnage étrangle une fois sur deux
  if (from === K_ME) myHits.set(to, nowMs / 1000);
  if ((to >= 0 || to === K_DUMMY) && isLocalKey(from) && friendOf(mindOf(to), from)) dropFriend(to);
  if ((from >= 0 || from === K_DUMMY) && friendOf(mindOf(from), to)) dropFriend(from);
  if (to === K_ME) { rescueMe(from); flashHit(); }
  if ((to >= 0 || to === K_DUMMY) && isLocalKey(from)) { onTaken(mindOf(to), allMinds, from, a.c, a.s, to === K_DUMMY); provoked(to, from); npcReact(hugOfKey(to), EV_TAKEN); }   // relevé, il se vengera peut-être
  if (to === K_ME && from >= 0 && from < PED_AMB && net.online) { const q = peds[from].st; sendNpc(from, A_TAKE, 0, 0, q.x, q.y, q.h); }
  return d;
}
// Fin de la prise pour un corps simulé ici : l'auteur reprend la main debout ; la cible, lâchée, est allongée et se relève (TAKE_RISE), puis immunisée (TAKE_IMMUNE)
function duoFreeTarget(d: Duo): void {
  d.freed = true; if (!isLocalKey(d.to)) return;
  const b = bodyOf(d.to); b.duo = 0; b.down = 0.001; b.tk = 1; b.tilt = Math.PI / 2; b.spin = d.h + Math.PI; b.st.h = b.spin; b.z = 0; b.vz = 0; b.st.vx = b.st.vy = 0;
}
function duoStop(d: Duo): void {
  const k = duos.indexOf(d); if (k >= 0) duos.splice(k, 1);
  if (!d.freed) duoFreeTarget(d);
  if (isLocalKey(d.from)) { const b = bodyOf(d.from); b.duo = 0; b.lock = 0; }
}
// Une voiture de la circulation lancée qui touche l'un des deux corps : la prise s'arrête, les corps simulés ici sont projetés (même code que tout choc).
// Positions tirées de l'ancrage (identiques sur tous les téléphones, la circulation suit le serveur) : chaque téléphone arrête la prise de son côté.
function duoBreak(d: Duo, vx: number, vy: number): void {
  d.freed = true; duoStop(d);
  for (const k of [d.from, d.to]) if (isLocalKey(k)) { const b = bodyOf(k); b.tk = 0; b.down = 0; knockPed(b, vx, vy); if (k === K_ME) { thud(1); shake = 1; } else thud(0.6); }
}
// Tout choc de voiture sur un corps : s'il est dans une prise, elle s'arrête et les deux sont projetés ; sinon le choc normal
function knockKey(k: number, vx: number, vy: number): void { const d = duoOf(k); if (d) duoBreak(d, vx, vy); else if (isLocalKey(k)) knockPed(bodyOf(k), vx, vy); }
const duoPts: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]];
function duoCarHit(d: Duo, el: number): boolean {
  const [ax, ay] = duoAtkPos(d, el), [bx, by] = duoTgtPos(d, el);
  duoPts[0] = [ax, ay]; duoPts[1] = [bx, by]; duoPts[2] = [bx + d.c * 0.6, by + d.s * 0.6]; duoPts[3] = [bx - d.c * 0.6, by - d.s * 0.6];
  for (const a of ai) {
    if (a.v < 2.5 || Math.abs(a.st.x - bx) > 9 || Math.abs(a.st.y - by) > 9) continue;
    const ch = Math.cos(a.st.h), sh = Math.sin(a.st.h);
    for (const o of [CAR_CIRCLE_OFF, 0, -CAR_CIRCLE_OFF]) {
      const cx = a.st.x + ch * o, cy = a.st.y + sh * o;
      if (duoPts.some(([x, y]) => Math.hypot(x - cx, y - cy) < CAR_CIRCLE_R + 0.3)) { duoBreak(d, a.st.vx, a.st.vy); return true; }
    }
  }
  return false;
}
// Personne ne traverse les corps au sol : les autres sont repoussés de l'auteur et du corps allongé
function shoveFrom(s: { x: number; y: number }, px: number, py: number, r: number): void {
  const dx = s.x - px, dy = s.y - py, d = Math.hypot(dx, dy); if (d < r && d > 1e-3) { s.x = px + dx / d * r; s.y = py + dy / d * r; }
}
function duoShove(d: Duo, el: number): void {
  const [ax, ay] = duoAtkPos(d, el), [bx, by] = duoTgtPos(d, el), lying = el > DUO_SOL - 0.3;
  const push = (s: { x: number; y: number }) => { shoveFrom(s, ax, ay, 0.75); if (lying) for (const u of [-0.6, 0, 0.6]) shoveFrom(s, bx + d.c * u, by + d.s * u, 0.6); else shoveFrom(s, bx, by, 0.75); };
  for (let i = 0; i < crowdShown; i++) { const p = peds[i]; if (p.duo || p.down > 0 || aloft(p.fly)) continue; push(p.st); }
  if (!net.online && !dummyBody.duo && dummyBody.down <= 0) push(dummyBody.st);
  if (mode === 'foot' && !meBody.duo && meBody.down <= 0 && !aloft(meBody.fly)) push(walker);
}
function stepDuos(): void {
  for (let j = duos.length - 1; j >= 0; j--) {
    const d = duos[j], el = duoEl(d);
    if (d.npcPe >= 0 && d.pe < 0 && el >= d.npcPe && chokeOpen(el)) d.pe = el;
    const ct = duoTime(el, d.pe);
    if (el > DUO_MAX_MS / 1000 + 1) { duoStop(d); continue; }
    if (duoCarHit(d, el)) continue;
    if (isLocalKey(d.from)) {
      const b = bodyOf(d.from), [x, y] = duoAtkPos(d, el); b.st.x = x; b.st.y = y; b.st.vx = b.st.vy = 0; b.amp = 0;
      b.st.h = ct < DUO_CTRL ? lerpAngle(b.st.h, d.h, 0.35) : lerpAngle(b.st.h, d.h + DUO_TURN, 0.04);   // au sol, son cap rejoint doucement celui du relevé
    }
    if (isLocalKey(d.to) && !d.freed) {
      const b = bodyOf(d.to), [x, y] = duoTgtPos(d, el); b.st.x = x; b.st.y = y; b.st.vx = b.st.vy = 0; b.amp = 0; b.tilt = 0; b.down = 0; b.z = 0;
      b.st.h = lerpAngle(b.st.h, d.h + Math.PI, 0.3);
    }
    const near = Math.max(0, 1 - Math.hypot(d.ox - walker.x, d.oy - walker.y) / 25);
    if (!d.thud && el >= DUO_SOL - 0.1) { d.thud = true; thud(0.7 * near); tumble(0.6 * near, 0); if (d.to === K_ME || d.from === K_ME) shake = Math.max(shake, 0.5); }
    if (d.pe >= 0 && d.taps < DUO_SEQ.taps.length && ct >= DUO_SEQ.taps[d.taps] * PK && ct < DUO_SEQ.lache * PK) {   // abandon : la main libre frappe le sol (claque, petite bouffée)
      d.taps++; slap((0.75 + 0.12 * d.taps) * near); const [tx, ty] = duoTapAt(d); fx.puff(tx, ty, nowMs);
    }
    duoShove(d, el);
    if (!d.freed && el >= duoFreeAt(d.pe)) duoFreeTarget(d);
    if (el >= duoEndAt(d.pe)) duoStop(d);
  }
}
// Pose d'une personne prise dans la séquence : geste, temps dans le clip et racine imposée (shared/duo.ts : la même sur tous les téléphones)
function duoPose(k: number, p: Pose): Pose {
  const d = duoOf(k); if (!d) return p;
  const el = duoEl(d), ct = duoTime(el, d.pe);
  if (k === d.from) { const [x, y, h] = duoAtkRoot(d, ct, el); p.act = ACT_DUO_A; p.actT = ct; p.ax = x; p.ay = y; p.ah = h; p.tilt = 0; p.speed = 0; }
  else if (ct < DUO_FREE + 0.3) { const [x, y, h] = duoTgtRoot(d, el); p.act = ACT_DUO_B; p.actT = ct; p.ax = x; p.ay = y; p.ah = h; if (!d.freed || !isLocalKey(k)) p.tilt = ct < DUO_FREE ? 0 : p.tilt; p.speed = 0; }
  return p;
}
// --- Caméra de la prise au sol : dès que les deux corps sont à terre elle vient plus près et plus bas, du côté du bras libre de la personne tenue,
// puis revient au relâchement. Fondu en temps réel, sans rendu en plus ; point de vue choisi une fois, libre de tout décor, voiture et passant (sinon
// la caméra ne bouge pas) ; si une voiture vient s'y mettre, elle repart en fondu : jamais de saut. ---
const DUO_CAM_MS = 500, DUO_CAM_ANG = [0.35, -0.3, 1.1, -1.1, Math.PI - 0.5, Math.PI + 0.5], DUO_CAM_DIST = [2.25, 1.8, 1.4];
const duoCam = { on: false, k0: 0, t: -1e9, x: 0, y: 0, mx: 0, my: 0, p: new THREE.Vector3(), look: new THREE.Vector3() };
const smo = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
const duoCamK = (): number => duoCam.k0 + ((duoCam.on ? 1 : 0) - duoCam.k0) * smo((nowMs - duoCam.t) / DUO_CAM_MS);
function duoCamSet(on: boolean): void { if (on === duoCam.on) return; duoCam.k0 = duoCamK(); duoCam.on = on; duoCam.t = nowMs; }
function duoCamFree(x0: number, y0: number, x1: number, y1: number): boolean {
  if (Math.abs(x1) > WORLD.halfW - 0.5 || Math.abs(y1) > WORLD.halfH - 0.5 || sightBlocked(x0, y0, x1, y1)) return false;
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-9;
  for (const c of allCarStates) { if (Math.abs(c.x - x0) > 9 || Math.abs(c.y - y0) > 9) continue; const ch = Math.cos(c.h), sh = Math.sin(c.h);
    for (const o of [CAR_CIRCLE_OFF, 0, -CAR_CIRCLE_OFF]) { const px = c.x + ch * o, py = c.y + sh * o, k = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2)); if (Math.hypot(x0 + dx * k - px, y0 + dy * k - py) < CAR_CIRCLE_R + 0.3) return false; } }
  return true;
}
// Jeu (m) entre un point et le décor plein le plus proche : décor fixe, mobilier debout, voitures, bord de la carte
function solidClear(x: number, y: number): number {
  let m = Math.min(WORLD.halfW - Math.abs(x), WORLD.halfH - Math.abs(y));
  for (const sh of STATICS) m = Math.min(m, sh.kind === 'circle' ? Math.hypot(x - sh.x, y - sh.y) - sh.r : Math.hypot(Math.max(0, Math.abs(x - sh.x) - sh.hw), Math.max(0, Math.abs(y - sh.y) - sh.hh)));
  for (const q of world.props) if (!q.down) m = Math.min(m, Math.hypot(x - q.x, y - q.y) - q.r);
  for (const c of allCarStates) { const ch = Math.cos(c.h), sh = Math.sin(c.h); for (const o of [CAR_CIRCLE_OFF, 0, -CAR_CIRCLE_OFF]) m = Math.min(m, Math.hypot(x - c.x - ch * o, y - c.y - sh * o) - CAR_CIRCLE_R); }
  return m;
}
function duoCamOk(ex: number, ey: number, targets: readonly (readonly [number, number])[], others: readonly (readonly [number, number])[]): boolean {
  if (solidClear(ex, ey) < 0.9) return false;
  for (const [px, py] of others) if (Math.hypot(px - ex, py - ey) < 0.9) return false;
  for (const [tx, ty] of targets) {
    const dx = tx - ex, dy = ty - ey, L = Math.hypot(dx, dy), n = Math.max(2, Math.ceil(L / 0.2)), use = L - 0.4;
    for (let k = 1; k <= n; k++) { const u = k / n * L; if (u > use) break; if (solidClear(ex + dx * u / L, ey + dy * u / L) < 0.3) return false; }
    for (const [px, py] of others) { const u = Math.max(0, Math.min(use, ((px - ex) * dx + (py - ey) * dy) / L)); if (Math.hypot(ex + dx * u / L - px, ey + dy * u / L - py) < 0.5) return false; }
  }
  return true;
}
function duoCamPlace(d: Duo): boolean {
  const mx = d.ox + d.c * 1.2 + d.s * 0.1, my = d.oy + d.s * 1.2 - d.c * 0.1;   // milieu de la prise : la poitrine de la personne tenue
  const w = (X: number, Z: number): [number, number] => [d.ox + d.c * X + d.s * Z, d.oy + d.s * X - d.c * Z];
  const targets = [w(DUO_SEQ.b - 0.4, 0), w(DUO_SEQ.b + 0.4, 0), w(DUO_SEQ.tap[0], DUO_SEQ.tap[1]), w(0.1, 0.7), w(1.0, 0.7)];
  const others: [number, number][] = [];
  for (let i = 0; i < crowdShown; i++) if (i !== d.to && i !== d.from) others.push([peds[i].st.x, peds[i].st.y]);
  if (!net.online && d.to !== K_DUMMY && d.from !== K_DUMMY) others.push([dummyBody.st.x, dummyBody.st.y]);
  for (const r of remotes) { const k = keyOfRemote(r.id); if (k !== d.from && k !== d.to) others.push([r.x, r.y]); }
  const view = footYaw + Math.PI;
  for (const dist of DUO_CAM_DIST) {
    let best = -1, bc = 1e9, bx = 0, by = 0, bwx = 0, bwy = 0;
    for (let i = 0; i < DUO_CAM_ANG.length; i++) {
      const a = DUO_CAM_ANG[i], X = Math.sin(a), Z = -Math.cos(a), wx = d.c * X + d.s * Z, wy = d.s * X - d.c * Z, x = mx + wx * dist, y = my + wy * dist;
      const sw = Math.abs(Math.atan2(Math.sin(Math.atan2(wy, wx) - view), Math.cos(Math.atan2(wy, wx) - view))), cost = (Math.abs(a) <= 1.1 ? 0 : 10) + (sw > Math.PI / 2 ? 3 : 0) + sw;
      if (cost >= bc || !duoCamOk(x, y, targets, others)) continue;
      best = i; bc = cost; bx = x; by = y; bwx = wx; bwy = wy;
    }
    if (best < 0) continue;
    duoCam.x = bx + bwx * 0.5; duoCam.y = by + bwy * 0.5; duoCam.mx = mx; duoCam.my = my; duoCam.p.set(bx, 0.46 * dist, -by); duoCam.look.set(mx, 0.34, -my); return true;
  }
  return false;
}
function duoCamStep(): void {
  const d = duoOf(K_ME); let want = false;
  if (d && !d.camOff) {
    const el = duoEl(d); want = el >= DUO_SOL - 0.25 && duoTime(el, d.pe) < DUO_SEQ.lache * PK;
    if (want && (duoCam.on ? !duoCamFree(duoCam.mx, duoCam.my, duoCam.x, duoCam.y) : !duoCamPlace(d))) { d.camOff = true; want = false; }
  }
  duoCamSet(want);
}
// La seconde pression (ÉTRANGLER) : seulement l'auteur, une fois au sol, pendant l'attente
const chokeMine = () => { const d = duoOf(K_ME); return !!d && d.from === K_ME && d.pe < 0 && chokeOpen(duoEl(d)); };
// Un personnage (promeneur, mannequin) plaque au sol un corps local : mêmes conditions que pour moi ; false s'il n'y a pas la place (geste annulé)
function npcDuo(k: number, to: number): boolean {
  const a = bodyOf(k), b = bodyOf(to);
  if (!canTake(a) || !takeable(b) || b.duo || flying(b.fly) || hugLulled(to) || (to === K_ME && mode !== 'foot') || Math.hypot(b.st.x - a.st.x, b.st.y - a.st.y) > TAKE_REACH + 0.4) return false;
  const an = duoAnchor(a.st.x, a.st.y, b.st.x, b.st.y, b.st.h); if (!an) { a.tcd = 1; return false; }
  duoBegin(k, to, an); whoosh(0.5); return true;
}
// Cible valable devant moi : promeneur ou joueur à pied (le mannequin hors ligne), debout, non protégé ; la plus proche
function findTake(): { ped: number; rid: number; x: number; y: number } | null {
  const si = pickTakeTarget(walker.x, walker.y, walker.h, specPos, specSkip);
  const pi = pickTakeTarget(walker.x, walker.y, walker.h, pedSt, i => !shown(i) || !takeable(peds[i]) || peds[i].lull > 0 || flying(peds[i].fly));
  // un spectateur du concert plus proche que tout autre : il sortira de la foule au moment du geste (ped = -2 - rang du spectateur)
  if (si >= 0) { const ds = Math.hypot(specPos[si].x - walker.x, specPos[si].y - walker.y);
    if (ds < (pi >= 0 ? Math.hypot(pedSt[pi].x - walker.x, pedSt[pi].y - walker.y) : 1e9)) return { ped: -2 - si, rid: 0, x: specPos[si].x, y: specPos[si].y }; }
  const ri = pickTakeTarget(walker.x, walker.y, walker.h, remotes, i => remotes[i].m !== 0 || remotes[i].tilt > 0.3 || remotes[i].fy > 0.05 || remoteShielded(remotes[i].id) || (remotes[i].id === DUMMY && !takeable(dummyBody)));
  const dp = pi >= 0 ? Math.hypot(pedSt[pi].x - walker.x, pedSt[pi].y - walker.y) : 1e9, dr = ri >= 0 ? Math.hypot(remotes[ri].x - walker.x, remotes[ri].y - walker.y) : 1e9;
  if (pi < 0 && ri < 0) return null;
  return dp <= dr ? { ped: pi, rid: 0, x: pedSt[pi].x, y: pedSt[pi].y } : { ped: -1, rid: remotes[ri].id, x: remotes[ri].x, y: remotes[ri].y };
}
const upright = () => mode === 'foot' && meBody.down <= 0 && meBody.stag <= 0 && meBody.tk === 0 && !busy(), canAct = () => upright() && !lulled();
function takedown(): void {
  const md = duoOf(K_ME);
  if (md) { if (chokeMine()) { md.pe = duoEl(md); if (!isLocalKey(md.to)) sendChoke(); } return; }   // au sol : la seconde pression étrangle
  if (!canAct() || !canTake(meBody) || flying(meBody.fly)) return;
  const t = findTake(); if (!t) return;
  if (t.ped <= -2) { t.ped = promote(-2 - t.ped); if (t.ped < 0) return; }
  const to = t.ped >= 0 ? t.ped : t.rid === DUMMY ? K_DUMMY : RK(t.rid);
  const th = isLocalKey(to) ? bodyOf(to).st.h : remotes.find(r => r.id === t.rid)?.h ?? 0;
  const an = duoAnchor(walker.x, walker.y, t.x, t.y, th);
  if (!an) { meBody.tcd = 0.4; whoosh(0.3); return; }                             // pas la place d'aller au sol : refus bref
  whoosh(0.5);
  duoBegin(K_ME, to, an);
  if (!isLocalKey(to)) { sendState(myState()); sendTake(t.rid, an); }             // le serveur vérifie et relaie : la cible et les autres jouent la même séquence
}
// Prise relayée par le serveur : la mienne (déjà commencée ici), une où je suis la cible, ou une entre deux autres joueurs
net.onTake = (from, to, a) => {
  const kf = keyOfRemote(from), kt = keyOfRemote(to);
  if (from === net.id) return;
  const an: DuoAnchor = { ...a, c: Math.cos(a.h), s: Math.sin(a.h) };
  safeUntil.set(to, nowMs + (duoFreeAt(-1) + TAKE_RISE + TAKE_IMMUNE) * 1000);
  if (duoOf(kf) || duoOf(kt)) return;
  if (to === net.id && (mode !== 'foot' || meBody.down > 0 || aloft(meBody.fly) || meBody.duo)) return;   // déjà au sol ou en voiture ici : rien à jouer
  duoBegin(kf, kt, an);
};
net.onTakeNo = () => { const d = duoOf(K_ME); if (d && d.from === K_ME && !isLocalKey(d.to)) { d.freed = true; duoStop(d); meBody.tcd = 0.7; } };
net.onChoke = from => {
  const d = duoOf(keyOfRemote(from)); if (!d || d.pe >= 0 || from === net.id) return;
  d.pe = Math.max(DUO_SOL, duoEl(d)); safeUntil.set(ridOfKey(d.to), d.t0 + (duoFreeAt(d.pe) + TAKE_RISE + TAKE_IMMUNE) * 1000);
};
takeBtn.addEventListener('pointerdown', e => { e.preventDefault(); takedown(); });
// Un promeneur a agi sur un autre joueur (sur son téléphone, qui fait autorité sur son propre corps) : mon promeneur i rejoint la pose
// annoncée et joue le même geste ; la réaction du joueur (recul, chute) arrive par ses instantanés.
net.onNpc = (from, i, k, c, r, x, y, h) => {
  if (i < 0 || i >= PED_AMB || from === net.id) return;                          // places de réserve du concert : locales à chaque téléphone
  if (k === A_PUNCH || k === A_KICK) npcTrace.in = { i, x, y, t: nowMs };
  if (k === 5) {                                                                  // T22 : il suit (ou quitte) ce joueur
    if (c) { if (friendOf(minds[i], RK(from))) unfriend(minds[i]); return; }
    if (i === VENDOR) return;                                                     // le vendeur reste à son comptoir (T26)
    const q = peds[i]; if (Math.hypot(x - q.st.x, y - q.st.y) > 1 && q.down <= 0) { q.st.x = x; q.st.y = y; q.st.h = h; q.st.vx = q.st.vy = 0; }   // là où il a été câliné
    befriend(minds[i], allMinds, RK(from)); return;
  }
  const q = peds[i], m = minds[i], d = Math.hypot(x - q.st.x, y - q.st.y); q.st.h = h; q.st.vx = q.st.vy = 0; q.wait = Math.max(q.wait, 1);
  // Rejoint la pose annoncée en 0,3 s (glissé, pas de téléportation) ; s'il en est très loin (simulations divergentes), il y est placé
  if (d < 6 && q.down <= 0) Object.assign(q.lg, { x0: q.st.x, y0: q.st.y, x1: x, y1: y, t: 0, dur: NPC_BLEND, v: d / NPC_BLEND }); else { q.st.x = x; q.st.y = y; }
  m.act = k; m.n = 0; mindFired(m);                                               // il reste sur place le temps du geste
  if (k === A_PUNCH) { setAct(i, c ? ACT_CROSS : ACT_JAB, nowMs - PUNCH_IMPACT * 1000); acts.set(from, [r === 2 ? ACT_FALL : c ? ACT_HIT_CHEST : ACT_HIT_HEAD, nowMs]); }
  else if (k === A_KICK) { setAct(i, ACT_KICK, nowMs - KICK_IMPACT * 1000); acts.set(from, [r === 2 ? ACT_FALL : ACT_HIT_CHEST, nowMs]); }
  else if (k === A_TAKE) { setAct(i, ACT_TAKE, nowMs - TAKE_GRAB * 1000); acts.set(from, [ACT_TAKEN, nowMs]); safeUntil.set(from, nowMs + TAKE_SAFE_NET * 1000); }
  else if (k === A_HUG) { onHug(PEDK(i), from); hugRelay.add(PEDK(i)); }
};
// T22 : l'ami (promeneur i) du joueur `from` frappe ou plaque le joueur `to` ; validé par le serveur et envoyé à tous.
// La cible s'applique l'effet ; les autres voient le promeneur rejoindre la pose et faire le geste, et la cible réagir.
net.onGuard = (from, i, to, k, c, r, dx, dy, x, y, h) => {
  if (i < 0 || i >= PED_AMB) return;
  const fall = r === 2 ? 2 : 1;
  if (from !== net.id) {                                                          // chez moi, le geste de mon ami est déjà joué
    const q = peds[i], d = Math.hypot(x - q.st.x, y - q.st.y); q.st.h = h; q.st.vx = q.st.vy = 0;
    if (d < 6 && q.down <= 0) Object.assign(q.lg, { x0: q.st.x, y0: q.st.y, x1: x, y1: y, t: 0, dur: NPC_BLEND, v: d / NPC_BLEND }); else { q.st.x = x; q.st.y = y; }
    const m = minds[i]; m.act = k; m.n = 0; mindFired(m);
    setAct(i, k === A_PUNCH ? (c ? ACT_CROSS : ACT_JAB) : k === A_KICK ? ACT_KICK : ACT_TAKE, nowMs - (k === A_PUNCH ? PUNCH_IMPACT : k === A_KICK ? KICK_IMPACT : TAKE_GRAB) * 1000);
  }
  if (to === net.id) {
    // Attaquant NOBODY : ce promeneur appartient au téléphone de `from`, qui a déjà tout annoncé. Chez moi, ni nouveau relais (sendNpc),
    // ni défense de mes amis contre une copie locale qu'ils ne pourraient pas frapper chez les autres (revue T22 : téléphones cohérents)
    if (mode !== 'foot' || meBody.down > 0 || aloft(meBody.fly)) return;
    receivePunch(NOBODY, K_ME, fall, dx, dy, c, k === A_KICK || k === A_TAKE);   // T28 : un ami ne plaque plus un autre joueur (il donne un coup de pied) ; ancien message traité pareil
    return;
  }
  if (k === A_TAKE) { acts.set(to, [ACT_TAKEN, nowMs]); safeUntil.set(to, nowMs + TAKE_SAFE_NET * 1000); }
  else acts.set(to, [fall === 2 ? ACT_FALL : k === A_KICK || c ? ACT_HIT_CHEST : ACT_HIT_HEAD, nowMs]);
  if (from === net.id) smack(0.6);
};
// Tests : le mannequin frappe (poing, pied) ou plaque le joueur, exactement comme le joueur le fait (mêmes fonctions, mêmes effets)
function dummyAct(kind: 'punch' | 'take' | 'kick', c = 0): boolean {
  if (net.online || !punchable(dummyBody) || hugLulled(K_DUMMY)) return false;
  const a = dummyBody.st, d = Math.hypot(walker.x - a.x, walker.y - a.y);
  if (kind === 'punch') { if (d > PUNCH_REACH + PUNCH_STEP || !canPunch(dummyBody)) return false; strike(K_DUMMY, K_ME, c); return true; }
  if (kind === 'kick') { if (d > KICK_REACH + KICK_STEP || !canKick(dummyBody)) return false; kickBy(K_DUMMY, K_ME); return true; }
  if (lulled() || flying(meBody.fly)) return false;
  return npcDuo(K_DUMMY, K_ME);
}

// --- Émoticônes (T23) : un émoji au-dessus de la tête pendant 3 s, jamais de texte. Mêmes règles pour tous : joueurs, mannequin et
// promeneurs les affichent pareil ; personnes désignées comme pour le câlin (joueur net.id, DUMMY, PEDK(i)). Le serveur vérifie et relaie.
const emo = buildEmotes(scene), myEmo = { last: -1e9 }, npcEmo = new Map<number, number>(), emoRng = { r: 4242 };
const emoRnd = () => { emoRng.r = (emoRng.r * 1664525 + 1013904223) >>> 0; return emoRng.r / 4294967296; };
const emoLater: { at: number; key: number; e: number }[] = [];
// Pointe de la bulle : posée sur le haut de la tête de son propriétaire (taille de son profil), plus bas quand la personne est au sol
const headY = (slot: number, z: number, tilt: number) => { const H = people.height(slot); return H + z - Math.min(1, tilt / 1.5) * (H - 0.45); };
function emotePos(k: number): [number, number, number] | null {
  if (k === net.id) { if (mode === 'car') { const s = cars[driving].s; return [s.x, s.y, 1.9]; } return [walker.x, walker.y, headY(SLOT_ME, meBody.z + meBody.fly.alt, meBody.tilt)]; }
  const pi = pedOfHug(k); if (pi >= 0) return shown(pi) ? [peds[pi].st.x, peds[pi].st.y, headY(SLOT_PED + pi, peds[pi].z + peds[pi].fly.alt, peds[pi].tilt)] : null;
  const r = remotes.find(q => q.id === k); if (!r) return null;
  return [r.x, r.y, r.m === 1 ? 2.45 : r.fy + (r.tilt > 0.3 ? headY(remoteVisuals.get(k)?.slot ?? SLOT_ME, r.z, r.tilt) : r.z + 2.45)];   // debout : juste au-dessus de son nom
}
// Un personnage non joueur répond après un court délai : toujours à un geste reçu (câlin, coup, plaquage), au plus toutes les 4 s à un émoji vu de près
function npcSay(key: number, e: number, delay: number, seen = false): void {
  if (e < 0 || (seen && nowMs - (npcEmo.get(key) ?? -1e9) < 4000)) return;
  npcEmo.set(key, nowMs); emoLater.push({ at: nowMs + delay, key, e });
}
function npcReact(key: number, ev: number): void { npcSay(key, npcEmote(ev, emoRnd), ev === EV_HUGGED ? 700 : 450); }
// Un joueur fait un émoji en (x, y) : un ou deux personnages proches répondent peut-être
function npcHear(x: number, y: number, e: number): void {
  let n = 0;
  const near = (px: number, py: number) => Math.hypot(px - x, py - y) < EMOTE_NEAR;
  if (!net.online && near(dummyBody.st.x, dummyBody.st.y) && free(dummyBody)) { const a = npcEmote(EV_SAW, emoRnd, e); if (a >= 0) { npcSay(DUMMY, a, 600 + emoRnd() * 700, true); n++; } }
  for (let i = 0; i < PED_N && n < 2; i++) if (shown(i) && near(pedSt[i].x, pedSt[i].y) && free(peds[i])) { const a = npcEmote(EV_SAW, emoRnd, e); if (a >= 0) { npcSay(PEDK(i), a, 600 + emoRnd() * 800, true); n++; } }
}
// Mon émoji : limite d'un par seconde (comme le serveur), affiché tout de suite chez moi
function emote(e: number): boolean {
  if (emoteId(e) < 0 || !started || !emoteAllowed(myEmo, nowMs)) return false;
  emo.show(net.id, e, nowMs); if (net.online) sendEmote(e);
  const p = mode === 'car' ? cars[driving].s : walker; npcHear(p.x, p.y, e);
  return true;
}
net.onEmote = (from, e) => {
  if (emoteId(e) < 0 || from === net.id) return;
  emo.show(from, e, nowMs);
  const r = remotes.find(q => q.id === from); if (r) npcHear(r.x, r.y, e);
};
function renderEmotes(): void {
  for (let j = emoLater.length - 1; j >= 0; j--) if (nowMs >= emoLater[j].at) { emo.show(emoLater[j].key, emoLater[j].e, nowMs); emoLater.splice(j, 1); }
  emo.update(nowMs, emotePos, camera);
}
const emoWheel = initEmoteWheel(emo.atlas, e => { emote(e); }, () => started);

function syncNet(now: number): void {
  if (!net.online) {
    dummy.x = dummyBody.st.x; dummy.y = dummyBody.st.y; dummy.tilt = dummyBody.tilt; dummy.z = dummyBody.z; dummy.h = dummyBody.st.h;
  }
  remotes = net.online ? sampleRemotes(now) : [dummy];
  if (!net.online) {
    if (!net.roster.has(DUMMY)) net.roster.set(DUMMY, { name: 'Mannequin', color: 0xe07fa5, pf: 2 });
    // Le mannequin rend le câlin : on peut ainsi essayer la léthargie tout seul.
  } else net.roster.delete(DUMMY);
  for (let i = 0; i < cars.length; i++) cars[i].remote = net.online && net.carOwner[i] !== -1 && net.carOwner[i] !== net.id && i !== driving;
  for (const r of remotes) {
    if (r.m === 1 && r.car >= 0 && r.car < cars.length && r.car !== driving) {
      const c = cars[r.car], s = c.s; c.remote = true;
      s.x = c.px = r.x; s.y = c.py = r.y; s.h = c.ph = r.h; s.steer = r.steer; s.vx = s.vy = s.vf = s.slip = 0;
    }
  }
  if (!net.online) return;
  for (let i = CAR_SPAWNS.length; i < cars.length; i++) carSrc[i] = net.carSrc[i];   // places de réserve : teinte d'origine (T21)
  // Voitures libres que je ne suis pas en train de pousser : elles suivent la position du serveur.
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i], p = net.carPos[i];
    if (!p || i === driving || c.remote || net.carOwner[i] !== -1 || c.touched > now) continue;
    const s = c.s, d = Math.hypot(p[0] - s.x, p[1] - s.y), k = d > 15 ? 1 : 0.25;
    s.x += (p[0] - s.x) * k; s.y += (p[1] - s.y) * k; s.h += Math.atan2(Math.sin(p[2] - s.h), Math.cos(p[2] - s.h)) * k;
    s.vx = s.vy = s.vf = s.slip = 0; c.px = s.x; c.py = s.y; c.ph = s.h;
  }
}

const simulated = (i: number) => i === driving || !net.online || (!cars[i].remote && net.carOwner[i] === -1 && cars[i].touched > nowMs);

// Mannequin (hors ligne) : chute, titubement, immunité, au pas fixe de la simulation (indépendant de la fréquence d'affichage)
let dummyGo: PedGo | null = null; const DUMMY_CFG = { speed: 1, accel: 7 };
function stepDummy(): void {
  if (dummyBody.safe > 0) dummyBody.safe = Math.max(0, dummyBody.safe - DT);
  tickActor(dummyBody, DT);
  if (dummyBody.duo) return;                                                      // prise au sol (T28) : stepDuos le conduit
  if (dummyBody.down > 0) stepKnocked(dummyBody, DT); else if (dummyBody.stag > 0) stepStagger(dummyBody, carStates, DT);
  else if (stepLunge(dummyBody, DT)) collideStatics(dummyBody.st);                // son propre geste (pas vers la cible, blocage)
  else {
    if (dummyBody.tilt > 0) dummyBody.tilt = Math.max(0, dummyBody.tilt - RISE_RATE * DT);
    const g = dummyGo; DUMMY_CFG.speed = g ? g.speed : 0;                          // il ne marche que pour rendre un geste (comme un promeneur)
    if (g || Math.hypot(dummyBody.st.vx, dummyBody.st.vy) > 0.01) { const h = dummyBody.st.h; stepWalker(dummyBody.st, g ? g.dx : 0, g ? g.dy : 0, DUMMY_CFG, carStates, DT); if (!g || g.speed <= 0) dummyBody.st.h = h; }
    if (g && g.speed <= 0 && g.fh !== undefined) turnTo(dummyBody.st, g.fh, DT);  // ami (T22) : il regarde la personne qu'il suit
  }
  pushFromProps(world.props, dummyBody.st, BODY_R);                               // le mobilier l'arrête aussi quand il titube ou tombe
}

// --- Personnages non joueurs : mêmes gestes que le joueur, décidés dans shared/npc.ts, exécutés avec les mêmes fonctions ---
const npcReady = (k: number) => free(bodyOf(k)) && !hugLulled(k);
// Peut recevoir un geste, câlin compris : debout, pas déjà engourdi, et pas en l'air au ballon (au-dessus de BAL_REACH_Z).
// Même règle pour moi, un promeneur et le mannequin ; un autre joueur : d'après sa hauteur relayée (et le serveur, low()).
// Pour agir, la règle est free() pour tous (personne n'agit en tenant un ballon, voir hug() et npcReady).
function huggable(k: number): boolean {
  const b = bodyOf(k); return b.duo === 0 && b.down <= 0 && b.stag <= 0 && b.tilt <= 0.3 && b.lock <= 0 && !aloft(b.fly) && !hugLulled(k);
}
// La cible d'un personnage : son corps local si elle est là (moi seulement à pied ; le mannequin seulement hors ligne ; un promeneur affiché)
function npcTarget(m: Mind): { x: number; y: number; ok: boolean } | null {
  const k = m.to;
  if (k <= -100) {                                                                // un autre joueur (un ami me défend contre lui, T22)
    const r = net.online ? remotes.find(q => q.id === ridOfKey(k)) : undefined; if (!r || r.m !== 0) return null;
    return { x: r.x, y: r.y, ok: r.tilt <= 0.3 && !remoteShielded(r.id) };
  }
  if ((k === K_ME && mode !== 'foot') || (k === K_DUMMY && net.online) || (k >= 0 && !shown(k)) || k < K_ME) return null;
  const b = bodyOf(k);
  return { x: b.st.x, y: b.st.y, ok: huggable(k) && (m.act === A_HUG || !shielded(b)) };
}
const NPC_STILL: PedGo = { dx: 0, dy: 0, speed: 0 }, NPC_BLEND = 0.3;   // s pour rejoindre la pose relayée d'un promeneur (multijoueur)
function thinkNpc(k: number, m: Mind): PedGo | null {
  const self = bodyOf(k), r = stepMind(m, allMinds, self, npcReady(k), npcTarget(m), DT);
  // Ami (T22) : il suit quand il n'a pas d'autre geste en cours (son amitié s'écoule dans tous les cas)
  const f = m.fr > 0 ? stepFriend(m, self.st, leadOf(m.fl), r === NPC_NOTHING && m.mode === 0 && npcReady(k), DT) : 0;
  if (r === NPC_NOTHING) {
    if (f === F_GO) return { dx: FOLLOW.dx, dy: FOLLOW.dy, speed: FOLLOW.speed, sep: true, keep: FOLLOW.keep };
    if (f === F_STAND) return { dx: 0, dy: 0, speed: 0, fh: FOLLOW.fh };
  }
  if (r === NPC_STEER) return { dx: NPC_GO.dx, dy: NPC_GO.dy, speed: NPC_GO.speed, sep: m.fr > 0 };   // un ami qui court défendre ne traverse personne
  if (r === NPC_STAND) return NPC_STILL;
  if (r !== NPC_FIRE) return null;
  const to = m.to, act = to <= -100 && m.act === A_TAKE ? A_KICK : m.act;        // T28 : un ami ne met pas un autre joueur au sol (prise non relayée), il donne un coup de pied
  if ((act === A_PUNCH && !canPunch(self)) || (act === A_KICK && !canKick(self)) || (act === A_TAKE && !canTake(self))) return NPC_STILL;   // mêmes délais que le joueur
  mindFired(m);
  if (to <= -100) { guardRemote(k, to, act, m.n & 1); return NPC_STILL; }                                      // T22 : contre un autre joueur
  if (act === A_PUNCH) strike(k, to, m.n & 1);
  else if (act === A_KICK) kickBy(k, to);
  else if (act === A_TAKE) { if (!npcDuo(k, to)) whoosh(0.3); }               // prise au sol (T28) ; pas la place : geste annulé
  else onHug(hugOfKey(k), hugOfKey(to));
  return NPC_STILL;
}
// T22 : mon ami (promeneur k) frappe ou plaque un autre joueur : il fait le geste ici (pas vers la cible, mêmes délais), le serveur vérifie et
// transmet ; la cible s'applique l'effet chez elle (comme pour mes propres coups).
function guardRemote(k: number, to: number, act: number, c: number): void {
  const r = remotes.find(q => q.id === ridOfKey(to)); if (!r || k < 0 || k >= PED_AMB) return;   // spectateur du concert : pas relayé (T24)
  const a = bodyOf(k);
  if (act === A_PUNCH) { beginPunch(a, r.x, r.y); setAct(k, c ? ACT_CROSS : ACT_JAB); }
  else if (act === A_KICK) { beginKick(a, r.x, r.y); setAct(k, ACT_KICK); }
  else { beginTake(a, r.x, r.y); setAct(k, ACT_TAKE); }
  const L = a.lg, x = L.dur > 0 ? L.x1 : a.st.x, y = L.dur > 0 ? L.y1 : a.st.y;   // pose au contact (après le pas vers la cible)
  sendState(myState()); sendGuard(k, r.id, act, c, x, y, a.st.h); whoosh(0.6);   // position de mes amis à jour d'abord : le serveur vérifie d'après elle
}
// --- Concert (T24) : la foule est poussée par tous les corps ; un spectateur visé par un geste sort de la foule le temps d'agir ---
// Même règle pour tous : une fois sorti, c'est un promeneur comme les autres (coups, plaquage, câlin, ami, riposte, voiture).
const specSkip = (i: number) => (i < SPEC_N ? i >= specShown : i - SPEC_N >= ambShown) || crowd.out[i] === 1;
function promote(i: number): number {
  if (i < 0 || i >= crowd.n) return -1;
  let k = promo.indexOf(i); if (k >= 0) return PED_AMB + k;
  k = promo.indexOf(-1); if (k < 0) return -1;                                   // toutes les places prises : il reste dans la foule
  const p = PED_AMB + k, q = peds[p], st = q.st;
  Object.assign(q, makeBody(st), { zone: 3, speed: 1.1 });
  st.x = specX(crowd, i); st.y = specY(crowd, i); st.h = crowd.h[i]; st.vx = st.vy = 0;
  Object.assign(minds[p], makeMind(9001 + i * 31)); pedAct[p] = -1;
  promo[k] = i; promoCalm[k] = 0; crowd.out[i] = 1;
  people.look(SLOT_PED + p, CROWD_LOD.profiles[crowd.pf[i]], crowd.shirt[i]);
  refreshPedOn(); return p;
}
function promoteFor(si: number): void { if (si >= 0) promote(si); }
// Rendu à la foule : à sa place, debout et calme depuis 1,5 s (ou bloqué en chemin depuis 8 s : il reprend sa place de là où il est)
function release(k: number): void {
  const i = promo[k], p = PED_AMB + k, s = peds[p].st;
  rejoin(crowd, i, s.x, s.y); promo[k] = -1; s.x = PARK[0]; s.y = PARK[1]; s.vx = s.vy = 0; pedAct[p] = -1; refreshPedOn();
}
const promoGos: PedGo[] = Array.from({ length: PROMO_N }, () => ({ dx: 0, dy: 0, speed: 0 }));
function promoGo(): void {
  for (let k = 0; k < PROMO_N; k++) {
    const i = promo[k], p = PED_AMB + k; if (i < 0) continue;
    const q = peds[p], m = minds[p], s = q.st, hx = crowd.hx[i], hy = crowd.hy[i], d = Math.hypot(hx - s.x, hy - s.y);
    const calm = pedGo[p] === null && q.down <= 0 && q.stag <= 0 && q.tk === 0 && q.lull <= 0 && q.tilt === 0 && q.lg.dur === 0 && q.lock <= 0 && m.fr <= 0 && m.mode === M_IDLE && !flying(q.fly);
    promoCalm[k] = calm ? promoCalm[k] + DT : 0;
    if (pedGo[p]) continue;
    const g = promoGos[k];
    if (d > 0.2) { g.dx = (hx - s.x) / d; g.dy = (hy - s.y) / d; g.speed = Math.min(1.1, 0.4 + d); g.fh = undefined; } else { g.dx = g.dy = g.speed = 0; g.fh = crowd.h[i]; }
    pedGo[p] = g;
    if ((promoCalm[k] > 1.5 && d < 0.3) || promoCalm[k] > 8) release(k);
  }
}
const pushPool: Pusher[] = Array.from({ length: 192 }, () => ({ x: 0, y: 0, r: 0 })), pushList: Pusher[] = [];
const pushAt = (x: number, y: number, r: number) => { if (pushList.length >= pushPool.length || !nearCrowd(crowd, x, y, r)) return; const q = pushPool[pushList.length]; q.x = x; q.y = y; q.r = r; pushList.push(q); };
const pushCar = (x: number, y: number, h: number) => { if (!nearCrowd(crowd, x, y, CAR_OFF + CAR_R)) return; for (const o of [-CAR_OFF, 0, CAR_OFF]) pushAt(x + Math.cos(h) * o, y + Math.sin(h) * o, CAR_R); };
// Décor fixe et mobilier autour de la foule (retenus une fois) : un spectateur poussé n'y entre pas
const CB = crowd.box, nearBox = (x: number, y: number, m: number) => x > CB[0] - m && x < CB[1] + m && y > CB[2] - m && y < CB[3] + m;
const specStatics = STATICS.filter(q => nearBox(q.x, q.y, 8)), specProps = world.props.filter(q => nearBox(q.x, q.y, 8)), specW = makeWalker(0, 0, 0);
function specCollide(pt: { x: number; y: number }): void {
  const conc = nearBox(pt.x, pt.y, 2);   // hors du concert (foule d'ambiance, T39) : tout le décor et tout le mobilier
  for (const q of conc ? specStatics : STATICS) {
    if (q.kind === 'circle') { const dx = pt.x - q.x, dy = pt.y - q.y, d = Math.hypot(dx, dy), r = q.r + SPEC_R; if (d < r && d > 1e-6) { pt.x = q.x + dx / d * r; pt.y = q.y + dy / d * r; } continue; }
    const ex = q.hw + SPEC_R - Math.abs(pt.x - q.x), ey = q.hh + SPEC_R - Math.abs(pt.y - q.y); if (ex <= 0 || ey <= 0) continue;
    if (ex < ey) pt.x += Math.sign(pt.x - q.x || 1) * ex; else pt.y += Math.sign(pt.y - q.y || 1) * ey;
  }
  specW.x = pt.x; specW.y = pt.y; pushFromProps(conc ? specProps : world.props, specW, SPEC_R); pt.x = specW.x; pt.y = specW.y;
}
// Pigeons (T39) : quelqu'un d'autre que moi se tient-il à moins de r m de (x, y) ? Promeneurs affichés, foule d'ambiance, autres joueurs
// (à pied ou au volant). Avec vite, le rayon de chacun grandit avec sa vitesse (fleeBonus : qui court fait fuir de plus loin) ; les
// marcheurs d'ambiance vont au pas, leur rayon ne change pas.
function someoneNear(x: number, y: number, r: number, vite = false): boolean {
  const R = vite ? r + 6 : r;
  for (let i = 0; i < PED_N; i++) { const q = pedSt[i]; if (shown(i) && Math.abs(q.x - x) < R && Math.hypot(q.x - x, q.y - y) < (vite ? r + fleeBonus(Math.hypot(q.vx, q.vy)) : r)) return true; }
  for (const q of remotes) if ((vite || q.m !== 1) && Math.hypot(q.x - x, q.y - y) < (vite ? r + fleeBonus(Math.hypot(q.vx ?? 0, q.vy ?? 0)) : r)) return true;
  if (nearCrowd(crowd, x, y, r)) for (let i = SPEC_N; i < crowd.n; i++) if (!specSkip(i) && Math.abs(specPos[i].x - x) < r && Math.hypot(specPos[i].x - x, specPos[i].y - y) < r) return true;
  return false;
}
function stepConcert(): void {
  pushList.length = 0;
  if (mode === 'foot' && meBody.z + meBody.fly.alt < 1) pushAt(walker.x, walker.y, WALKER_R);
  for (let i = 0; i < PED_N; i++) if (shown(i) && peds[i].z + peds[i].fly.alt < 1) pushAt(pedSt[i].x, pedSt[i].y, BODY_R);
  for (const r of remotes) { if (r.m === 1) pushCar(r.x, r.y, r.h); else if (r.fy + r.z < 1) pushAt(r.x, r.y, WALKER_R); }
  if (!net.online && dummyBody.z < 1) pushAt(dummyBody.st.x, dummyBody.st.y, WALKER_R);
  for (const c of cars) pushCar(c.s.x, c.s.y, c.s.h);
  for (const a of ai) pushCar(a.st.x, a.st.y, a.st.h);
  // Ma voiture lancée renverse qui elle touche (comme un promeneur : il sort de la foule et tombe), au plus autant que de places de réserve ;
  // les autres sont écartés. Chaque choc la freine un peu.
  if (mode === 'car') {
    const ps = cars[driving].s, sp = Math.hypot(ps.vx, ps.vy);
    if (sp > 1.6 && nearCrowd(crowd, ps.x, ps.y, CAR_OFF + CAR_R)) for (let i = 0; i < crowd.n; i++) {
      if (specSkip(i) || Math.abs(specPos[i].x - ps.x) > 4 || Math.abs(specPos[i].y - ps.y) > 4 || carVsCircle(ps, carCfg, specPos[i].x, specPos[i].y, SPEC_R, false) < 0) continue;
      const p = promote(i); if (p < 0) break;
      knockPed(peds[p], ps.vx, ps.vy); ps.vx *= 0.95; ps.vy *= 0.95; thud(Math.min(1, sp / 14)); shake = Math.max(shake, Math.min(0.7, sp / 25));
    }
  }
  stepAmbient(crowd, DT, pushList);   // les marcheurs voient les mêmes corps que ceux qui les poussent
  stepCrowd(crowd, pushList, DT, specCollide);
  for (let i = 0; i < crowd.n; i++) { specPos[i].x = specX(crowd, i); specPos[i].y = specY(crowd, i); }
}
// Horloge de la musique et des boucles de danse : l'heure du téléphone (les téléphones voient la même chose au même moment) ;
// en mode test, l'horloge du jeu
const concertClock = () => (TEST ? nowMs : Date.now()) / 1000;

function stepNpcs(): void {
  for (let i = 0; i < PED_N; i++) if (!shown(i) && minds[i].fr > 0) dropFriend(i);   // foule réduite (garde-fou de fluidité) : les amis cachés s'en vont
  for (let i = 0; i < PED_N; i++) pedGo[i] = shown(i) ? thinkNpc(i, minds[i]) : i >= PED_AMB ? NPC_STILL : null;
  promoGo();                                                                      // spectateurs sortis de la foule : sans autre consigne, ils rejoignent leur place
  dummyGo = net.online ? null : thinkNpc(K_DUMMY, dummyMind);
  // Rares initiatives spontanées, toujours amicales : un promeneur câline un voisin, ou moi (au plus une fois toutes les 3 min environ)
  cands.length = 0;
  for (let i = 0; i < crowdShown; i++) cands.push({ key: i, x: pedSt[i].x, y: pedSt[i].y, ok: npcReady(i) });
  if (mode === 'foot') cands.push({ key: K_ME, x: walker.x, y: walker.y, ok: npcReady(K_ME) });
  spontaneous(spontRng, allMinds, cands, crowdShown, k => k === K_ME, DT);
  // File du camion à crêpes : prend les promeneurs sans consigne ; moi aussi, à pied et debout
  if (stepCrepes(crepes, peds, crowdShown, pedGo, mode === 'foot' && meBody.down <= 0 && !flying(meBody.fly) ? walker : null, DT, i => minds[i].fr > 0)) ding();   // un ami (T22) suit, il ne fait pas la queue
}

function step(): void {
  if (!net.online) stepDummy();
  obstacles.length = 0; folk.length = 0;
  for (const c of cars) obstacles.push(c.s);
  // T21 : les voitures automatiques freinent pour toute personne sur leur trajectoire (moi, autres joueurs, mannequin, promeneurs ;
  // en ligne, les promeneurs sont propres à chaque téléphone et la circulation suit le serveur : ils n'en font pas partie)
  if (mode === 'foot' && !aloft(meBody.fly)) folk.push(walker);                   // au ballon, en l'air : plus sur la trajectoire (T25)
  for (const r of remotes) if (r.m === 0 && r.fy <= BAL_REACH_Z) folk.push(r);
  if (!net.online) {
    for (let i = 0; i < PED_N; i++) if (shown(i) && !aloft(peds[i].fly)) folk.push(pedSt[i]);
    for (let i = 0; i < AI_N; i++) if (ai[i].gone === Infinity) ai[i].gone = 5;   // de nouveau hors ligne : la remplaçante revient d'elle-même
  }
  stepTraffic(ai, obstacles, DT, folk, !net.online);
  if (net.online && net.aiS) for (let i = 0; i < AI_N && i < net.aiS.length; i++) {
    // Voiture prise (partie) ou remplaçante revenue, d'après le serveur
    if (net.aiS[i] < 0) { if (ai[i].gone === 0) retireAi(ai, i, Infinity); continue; }
    if (ai[i].gone > 0) { restoreAi(ai, i, net.aiS[i], net.aiG?.[i] ?? ai[i].gen + 1); continue; }
    // En ligne, la circulation suit celle du serveur (correction douce de l'abscisse sur la voie)
    const L = laneLength(LANES[ai[i].lane]); let d = (net.aiS[i] - ai[i].s) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
    ai[i].s += Math.abs(d) > 30 ? d : d * 0.06;
  }
  stepClosures(ai, DT);   // barrières levantes de la rue Royale (T33a) : levées par les seules voitures automatiques en circulation
  const meS = mode === 'car' ? cars[driving].s : walker;
  for (let i = 0; i < AI_N; i++) if (ai[i].blocked > 2.2 && nowMs > honkAt[i]) {   // une voiture bloquée s'impatiente
    honkAt[i] = nowMs + 3500 + i * 150; honk(Math.max(0, 1 - Math.hypot(ai[i].st.x - meS.x, ai[i].st.y - meS.y) / 60), 0.9 + (i % 5) * 0.06);
  }
  avoid.length = 0; avoid.push({ x: meS.x, y: meS.y, fast: mode === 'car' && Math.abs(cars[driving].s.vf) > 2 });
  for (const r of remotes) avoid.push({ x: r.x, y: r.y, fast: r.m === 1 });
  stepNpcs();
  stepBalloons(balloons, DT);
  // Par jeu, un promeneur qui passe près d'un ballon le prend parfois (en ligne : demandé au serveur, qui tient les poteaux)
  for (let i = 0; i < crowdShown; i++) {
    const p = peds[i]; if (pedGo[i] || !free(p) || p.lull > 0 || minds[i].fr > 0) continue;   // un ami (T22) ne prend pas de ballon ; les spectateurs non plus
    const b = pedWantsBalloon(balloons, p.st.x, p.st.y, DT); if (b < 0) continue;
    pedTakeBalloon(i, b); break;
  }
  for (const [i, t] of pedFlyIn) {                                                // prise accordée par le serveur : envol une fois au poteau
    if (t > 0) { pedFlyIn.set(i, t - DT); continue; }
    pedFlyIn.delete(i); const p = peds[i]; if (p.down <= 0 && p.stag <= 0 && p.tk === 0 && !flying(p.fly)) { startFlight(p.fly); p.st.vx = p.st.vy = 0; }
  }
  stepPeds(peds, avoid, DT, pedGo, world.props, crowdShown);                                  // bornes, potelets et feux : contournés, ou arrêtent qui titube ou tombe
  for (let i = 0; i < cars.length; i++) {
    if (!simulated(i)) continue;
    const c = cars[i], s = c.s; c.px = s.x; c.py = s.y; c.ph = s.h;
    const vf0 = s.vf;
    stepCar(s, i === driving ? readCarInput() : IDLE_INPUT, carCfg, DT);
    c.yawRate = (s.h - c.ph) / DT; c.accel = (s.vf - vf0) / DT;
  }
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j], si = simulated(i), sj = simulated(j);
    if (!si && !sj) continue;
    const ax = a.s.x, ay = a.s.y, bx = b.s.x, by = b.s.y;
    collideCars(a.s, b.s, carCfg);
    // Une voiture libre que je pousse passe sous mon autorité pendant un court instant.
    if (net.online) {
      if (si && !sj && !b.remote && (b.s.x !== bx || b.s.y !== by)) b.touched = nowMs + TOUCH_MS;
      if (sj && !si && !a.remote && (a.s.x !== ax || a.s.y !== ay)) a.touched = nowMs + TOUCH_MS;
    }
  }
  // Voitures libres (poussées par une autre, ou qui glissent encore) : le mobilier les arrête ou se couche, comme pour la voiture
  // conduite (plus loin) ; rien ne traverse une borne (T21, relecture de D-3)
  for (let i = 0; i < cars.length; i++) if (i !== driving && simulated(i)) {
    const s = cars[i].s; if (s.vx * s.vx + s.vy * s.vy < 0.01) continue;
    carVsProps(s, carCfg, world.props, (k, v) => { knockPropBy(s, k, v); thud(0.5); });
  }

  if (mode === 'car') {
    const c = cars[driving], ps = c.s;
    // Chocs avec la circulation : la voiture automatique ne dévie pas, c'est le joueur qui rebondit
    for (const a of ai) {
      if (Math.abs(a.st.x - ps.x) > 6 || Math.abs(a.st.y - ps.y) > 6) continue;
      aiTmp.x = a.st.x; aiTmp.y = a.st.y; aiTmp.h = a.st.h; aiTmp.vx = a.st.vx; aiTmp.vy = a.st.vy; aiTmp.hit = 0;
      collideCars(ps, aiTmp, carCfg);
      if (aiTmp.hit > 0) { ps.x -= (aiTmp.x - a.st.x); ps.y -= (aiTmp.y - a.st.y); a.v *= 0.6; }
    }
    const speed = Math.hypot(ps.vx, ps.vy);
    // Promeneurs : projetés si la voiture roule, simplement repoussés à très faible allure
    for (let i = 0; i < PED_N; i++) {
      const pd = peds[i]; if (!shown(i) || pd.down > 0 || aloft(pd.fly) || Math.abs(pd.st.x - ps.x) > 4 || Math.abs(pd.st.y - ps.y) > 4) continue;
      if (carVsCircle(ps, carCfg, pd.st.x, pd.st.y, 0.38, false) < 0) continue;
      if (speed > 1.6) { knockKey(i, ps.vx, ps.vy); ps.vx *= 0.95; ps.vy *= 0.95; thud(Math.min(1, speed / 14)); shake = Math.max(shake, Math.min(0.7, speed / 25)); }
      else { const dx = pd.st.x - ps.x, dy = pd.st.y - ps.y, d = Math.hypot(dx, dy) || 1; pd.st.x += dx / d * 0.08; pd.st.y += dy / d * 0.08; }
    }
    // Mobilier : potelets et feux se couchent sous un vrai choc, sinon ils arrêtent la voiture
    if (carVsProps(ps, carCfg, world.props, (i, v) => { knockPropBy(ps, i, v); thud(0.8); shake = Math.max(shake, 0.5); }) > 0 && ps.hit > 1) thud(0.4);
    // Joueurs à pied (et mannequin) : le choc leur est transmis, ils sont projetés
    for (const r of remotes) {
      if (r.m !== 0 || r.tilt > 0.3 || r.fy > BAL_REACH_Z || Math.abs(r.x - ps.x) > 4 || Math.abs(r.y - ps.y) > 4) continue;
      if (carVsCircle(ps, carCfg, r.x, r.y, 0.4, speed <= 1.6) < 0 || speed <= 1.6 || nowMs < (hitAt.get(r.id) ?? 0)) continue;
      hitAt.set(r.id, nowMs + 900); ps.vx *= 0.94; ps.vy *= 0.94; thud(Math.min(1, speed / 14)); shake = Math.max(shake, 0.6);
      if (r.id === DUMMY) knockKey(K_DUMMY, ps.vx, ps.vy); else { sendHit(r.id, ps.vx, ps.vy); knockKey(RK(r.id), ps.vx, ps.vy); }
    }
    if (c.s.hit > 3) shake = Math.min(1, c.s.hit / 14);
    stepLap(lap, c.px, c.py, c.s.x, c.s.y, DT);
    if (lap.justFinished && lap.last !== null) sendLap(lap.last);
  } else {
    wPrev.x = walker.x; wPrev.y = walker.y; wPrev.h = walker.h;
    const st = readStick(), slow = (lulled() ? 0.12 : 1) * (meBody.tilt > 0.28 ? 0 : 1);   // pas de déplacement avant d'être presque debout (relevé, B15)
    const fx = Math.cos(footYaw), fy = Math.sin(footYaw);
    if (meBody.safe > 0) meBody.safe = Math.max(0, meBody.safe - DT);
    tickActor(meBody, DT);
    if (meBody.down > 0 && acts.get(net.id)?.[0] === ACT_TAKE) acts.delete(net.id);   // renversé pendant un plaquage : il s'arrête
    if (meBody.duo) { /* prise au sol (T28) : stepDuos conduit mon corps */ }
    else if (stepFlightBody(meBody, DT)) {                                                 // au ballon (T25) : dérive au joystick, puis redescente seule
      const k = holding(meBody.fly) ? 1 : 0;
      driftFlight(meBody.fly, walker, (fx * st.y + fy * st.x) * k, (fy * st.y - fx * st.x) * k, DT);
      // Encore près du sol (départ, arrivée) : une voiture de la circulation peut percuter, on lâche alors le ballon
      if (!aloft(meBody.fly)) for (const a of ai) { if (a.v < 2.5) continue; const dx = walker.x - a.st.x, dy = walker.y - a.st.y; if (dx * dx + dy * dy < 3.2 && (dx * a.st.vx + dy * a.st.vy) > 0) { knockPed(meBody, a.st.vx, a.st.vy); thud(1); shake = 1; break; } }
    }
    else if (meBody.down > 0) { stepKnocked(meBody, DT); sepFromPeople(); }                                   // renversé : plus de contrôle jusqu'à se relever
    else if (meBody.stag > 0) { stepStagger(meBody, allCarStates, DT); sepFromPeople(); }                 // titube après un coup de poing
    else if (stepLunge(meBody, DT)) {                                                 // pas vers la cible (poing, plaquage) ; après un plaquage, plus de contrôle
      const h = walker.h;
      stepWalker(walker, 0, 0, foot, allCarStates, DT); walker.h = h;                // le décor et les voitures repoussent toujours
    }
    else {
      if (meBody.tilt > 0) meBody.tilt = Math.max(0, meBody.tilt - RISE_RATE * DT);
      const hugging = (posing.get(net.id) ?? 0) > nowMs && hugPair.has(net.id);       // câlin : le stick est gelé, stepHugs me conduit (T33b)
      if (!hugging) stepWalker(walker, (fx * st.y + fy * st.x) * slow, (fy * st.y - fx * st.x) * slow, foot, allCarStates, DT);
      // Rien ne se traverse : promeneurs (ils cèdent), autres joueurs et mobilier (c'est moi qui suis repoussé)
      sepFromPeople();
      // Percuté par une voiture de la circulation : projeté
      for (const a of ai) { if (a.v < 2.5) continue; const dx = walker.x - a.st.x, dy = walker.y - a.st.y; if (dx * dx + dy * dy < 3.2 && (dx * a.st.vx + dy * a.st.vy) > 0) { knockPed(meBody, a.st.vx, a.st.vy); thud(1); shake = 1; break; } }
    }
    pushFromProps(world.props, walker, 0.42);                                     // le mobilier m'arrête dans tous les états (marche, titube, tombe, se fend)
    nearPlayer = -1; let bestP = HUG_RANGE;
    for (const r of remotes) { if (r.m !== 0 || r.fy > BAL_REACH_Z) continue; const d = Math.hypot(r.x - walker.x, r.y - walker.y); if (d < bestP) { bestP = d; nearPlayer = r.id; } }   // en l'air au ballon : pas de câlin
    for (let i = 0; i < PED_N; i++) { if (!shown(i)) continue; const q = pedSt[i], d = Math.hypot(q.x - walker.x, q.y - walker.y); if (d < bestP && huggable(i)) { bestP = d; nearPlayer = PEDK(i); } }   // les promeneurs aussi
    nearSpec = -1;                                                                // et les spectateurs du concert (sortis de la foule au câlin)
    if (nearCrowd(crowd, walker.x, walker.y, bestP)) for (let i = 0; i < crowd.n; i++) { if (specSkip(i) || Math.abs(specPos[i].x - walker.x) > bestP) continue; const d = Math.hypot(specPos[i].x - walker.x, specPos[i].y - walker.y); if (d < bestP) { bestP = d; nearSpec = i; nearPlayer = SPEC_HUG; } }
    nearCar = -1; let best = 3.8;
    for (let i = 0; i < cars.length; i++) {
      if (!carFree(i)) continue;
      const d = Math.hypot(cars[i].s.x - walker.x, cars[i].s.y - walker.y); if (d < best) { best = d; nearCar = i; }
    }
    // T21 : une voiture de la circulation arrêtée à portée de portière se prend comme une voiture garée (indice cars.length + k)
    nearBal = canAct() && !flying(meBody.fly) && !lunging(meBody) ? nearBalloon(balloons, walker.x, walker.y) : -1;
    for (let k = 0; k < AI_N; k++) if (aiTakeable(ai[k], walker.x, walker.y)) { const d = Math.hypot(ai[k].st.x - walker.x, ai[k].st.y - walker.y); if (d < best) { best = d; nearCar = cars.length + k; } }
  }
  stepHugs();                                                                     // câlin face à face de tout corps local (moi, promeneurs, mannequin), T33b
  stepConcert();
  // Pièces d'or
  if (coinDoneAt) { if (nowMs > coinDoneAt + 6000) { coinDoneAt = 0; coinCount = 0; coinGot.fill(false); COINS.forEach((_, i) => coins.show(i, true)); } }
  else if (mode === 'car' || !aloft(meBody.fly)) { const me3 = mode === 'car' ? cars[driving].s : walker, reach = mode === 'car' ? 2.4 : 1.3;
    for (let i = 0; i < COINS.length; i++) { if (coinGot[i] || Math.abs(COINS[i][0] - me3.x) > reach || Math.abs(COINS[i][1] - me3.y) > reach) continue;
      coinGot[i] = true; coins.show(i, false); if (!coinCount++) coinT0 = nowMs;
      if (coinCount === COINS.length) { coinDoneAt = nowMs; const t = (nowMs - coinT0) / 1000; if (coinBest === null || t < coinBest) { coinBest = t; try { localStorage.setItem('obelisque.coins', String(t)); } catch { /* ignoré */ } } ding(true); } else ding(); } }
  const a = keyAction(); if (a && !actionHeld) { if (mode === 'foot') enterCar(); else exitCar(); } actionHeld = a;
  const pk = keyPunch(); if (pk && !punchHeld) punch(); punchHeld = pk;
  const tk = keyTake(); if (tk && !takeHeld) takedown(); takeHeld = tk;
  const kk = keyKick(); if (kk && !kickHeld) kick(); kickHeld = kk;
  const kb = keyBalloon(); if (kb && !balHeld) grabBalloon(); balHeld = kb;
  stepImpacts(); stepDuos(); duoCamStep();
  camLift += ((mode === 'foot' ? meBody.fly.alt : 0) - camLift) * 3 * DT;          // la caméra suit ma hauteur au ballon, lissée (T25)
  camBal += ((mode === 'foot' && holding(meBody.fly) ? 1 : 0) - camBal) * 2 * DT;   // et cadre le ballon tenu sous le chrono (haut de l'écran)
}

function netSend(): void {
  if (!net.online) return;
  const st: Record<string, unknown> = myState();
  const cs: number[][] = [];
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (i !== driving && c.touched > nowMs && net.carOwner[i] === -1) cs.push([i, +c.s.x.toFixed(2), +c.s.y.toFixed(2), +c.s.h.toFixed(2)]);
  }
  if (cs.length) st.cs = cs;
  sendState(st);
}

// --- Mini-carte ---
const mapCv = el('map') as HTMLCanvasElement, mc = mapCv.getContext('2d')!;
// Fond statique (sol, trottoirs du pourtour, esplanade, fossés, refuges, contour réel du terre-plein, fermetures hachurées,
// fontaines, départ) dessiné une fois dans un canvas hors écran ; refait si la taille du canvas change. À chaque rafraîchissement,
// seule la couche mobile (pièces, voitures, joueurs) est redessinée.
let mapBg: HTMLCanvasElement | null = null;
const mapK = (): number => mapCv.width / (WORLD.halfW * 2);
function mapPoly(c: CanvasRenderingContext2D, poly: readonly (readonly [number, number])[], X: (x: number) => number, Y: (y: number) => number): void {
  c.beginPath(); poly.forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.closePath();
}
function buildMapBg(): HTMLCanvasElement {
  const W = mapCv.width, H = mapCv.height, k = mapK(), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!, X = (x: number) => (x + WORLD.halfW) * k, Y = (y: number) => (WORLD.halfH - y) * k;
  c.fillStyle = 'rgba(42,34,51,0.8)'; c.beginPath(); c.roundRect(0, 0, W, H, 16); c.fill();
  c.save(); c.beginPath(); c.roundRect(0, 0, W, H, 16); c.clip();
  // Trottoirs du pourtour (au-delà des bordures), les quatre ouvertures y sont découpées jusqu'aux fermetures
  const hw = WORLD.halfW, hh = WORLD.halfH, o = 4 / k;   // o : déborde du cadre pour couvrir les coins arrondis
  c.fillStyle = 'rgba(236,220,186,0.18)';
  c.fillRect(X(-hw - o), Y(hh + o), (2 * hw + 2 * o) * k, (hh + o - EDGE.north) * k);
  c.fillRect(X(-hw - o), Y(EDGE.south), (2 * hw + 2 * o) * k, (EDGE.south + hh + o) * k);
  c.fillRect(X(EDGE.east), Y(hh + o), (hw + o - EDGE.east) * k, (2 * hh + 2 * o) * k);
  c.fillRect(X(-hw - o), Y(hh + o), (EDGE.west + hw + o) * k, (2 * hh + 2 * o) * k);
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';   // ouvertures : on retire le trottoir puis on repeint exactement la chaussée
  c.fillRect(X(-EDGE.royaleHalf), Y(hh + o), 2 * EDGE.royaleHalf * k, (hh + o - EDGE.north) * k);
  c.fillRect(X(-EDGE.bridgeHalf), Y(EDGE.south), 2 * EDGE.bridgeHalf * k, (EDGE.south + hh + o) * k);
  c.fillRect(X(EDGE.east), Y(EDGE.gateHalf), (hw + o - EDGE.east) * k, 2 * EDGE.gateHalf * k);
  c.fillRect(X(-hw - o), Y(EDGE.avenueHalf), (EDGE.west + hw + o) * k, 2 * EDGE.avenueHalf * k);
  c.globalCompositeOperation = 'source-over';
  c.fillStyle = 'rgba(42,34,51,0.8)';
  c.fillRect(X(-EDGE.royaleHalf), Y(hh + o), 2 * EDGE.royaleHalf * k, (hh + o - EDGE.north) * k);
  c.fillRect(X(-EDGE.bridgeHalf), Y(EDGE.south), 2 * EDGE.bridgeHalf * k, (EDGE.south + hh + o) * k);
  c.fillRect(X(EDGE.east), Y(EDGE.gateHalf), (hw + o - EDGE.east) * k, 2 * EDGE.gateHalf * k);
  c.fillRect(X(-hw - o), Y(EDGE.avenueHalf), (EDGE.west + hw + o) * k, 2 * EDGE.avenueHalf * k);
  c.fillStyle = 'rgba(196,200,206,0.30)'; mapPoly(c, PLAZA, X, Y); c.fill();   // demi-place piétonne
  c.fillStyle = 'rgba(236,220,186,0.42)'; for (const b of BLOCKS) { mapPoly(c, b, X, Y); c.fill(); }
  for (const b of ISLETS) { mapPoly(c, b, X, Y); c.fill(); }
  c.fillStyle = 'rgba(236,220,186,0.85)'; mapPoly(c, OSM_ISLAND, X, Y); c.fill();   // terre-plein : contour réel
  // Fermetures (T33a) : chaque obstacle plein des ouvertures (CLOSURE_BOXES) et les deux lisses de la rue Royale (GATE, état baissé),
  // en orange-rouge (distinct des pièces) ; la carte s'affiche à ~70 px CSS, donc épaisseur minimale 1,5 px CSS, sans hachures
  const minT = 1.5 * W / 70, bar = (x0: number, y0: number, x1: number, y1: number): void => {   // coins en unités du monde
    const px0 = X(x0), px1 = X(x1), py0 = Y(y1), py1 = Y(y0), cx = (px0 + px1) / 2, cy = (py0 + py1) / 2;
    const w = Math.max(minT, px1 - px0), h = Math.max(minT, py1 - py0);
    c.fillStyle = '#e4572e'; c.fillRect(cx - w / 2, cy - h / 2, w, h);
  };
  for (const [x, y, bw, bh] of CLOSURE_BOXES) bar(x - bw, y - bh, x + bw, y + bh);
  for (const sg of [-1, 1]) bar(Math.min(sg * GATE.x0, sg * GATE.x1), GATE.y, Math.max(sg * GATE.x0, sg * GATE.x1), GATE.y);
  c.fillStyle = '#7fc4dc'; for (const s of STATICS) if (s.kind === 'circle' && s.tag === 'fountain') { c.beginPath(); c.arc(X(s.x), Y(s.y), Math.max(5, s.r * k), 0, 7); c.fill(); }
  c.fillStyle = '#f0bf4a'; c.fillRect(X(0) - 3.5, Y(0) - 3.5, 7, 7);
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(X(START_LINE.x0), Y(0)); c.lineTo(X(START_LINE.x1), Y(0)); c.stroke(); c.setLineDash([]);
  c.restore();
  return cv;
}
function mapCrown(x: number, y: number): void {   // couronne du chat au-dessus du marqueur, gardée dans le cadre
  x = Math.min(mapCv.width - 7, Math.max(7, x)); y = Math.max(15, y);
  mc.fillStyle = '#ffd23f'; mc.strokeStyle = '#2a2233'; mc.lineWidth = 1;
  mc.beginPath(); mc.moveTo(x - 5, y - 6); mc.lineTo(x - 5, y - 12); mc.lineTo(x - 2, y - 9); mc.lineTo(x, y - 13); mc.lineTo(x + 2, y - 9); mc.lineTo(x + 5, y - 12); mc.lineTo(x + 5, y - 6); mc.closePath(); mc.fill(); mc.stroke();
}
function drawMap(): void {
  const W = mapCv.width, H = mapCv.height, k = mapK(), X = (x: number) => (x + WORLD.halfW) * k, Y = (y: number) => (WORLD.halfH - y) * k;
  if (!mapBg || mapBg.width !== W || mapBg.height !== H) mapBg = buildMapBg();
  mc.clearRect(0, 0, W, H);
  mc.drawImage(mapBg, 0, 0);
  mc.fillStyle = '#ffd23f'; COINS.forEach(([x, y], i) => { if (!coinGot[i]) { mc.beginPath(); mc.arc(X(x), Y(y), 3, 0, 7); mc.fill(); } });
  mc.fillStyle = 'rgba(210,214,222,0.8)'; for (const a of ai) if (a.gone === 0) mc.fillRect(X(a.st.x) - 2, Y(a.st.y) - 2, 4, 4);
  cars.forEach((c, i) => { if (i === driving || spareHidden(c.s.y)) return; mc.fillStyle = '#' + fleetColors[i].toString(16).padStart(6, '0'); mc.fillRect(X(c.s.x) - 4, Y(c.s.y) - 4, 8, 8); });
  for (const r of remotes) { mc.fillStyle = r.id === DUMMY ? '#ff9fbd' : '#7be08a'; mc.beginPath(); mc.arc(X(r.x), Y(r.y), 4.5, 0, 7); mc.fill();  }
  const me2 = mode === 'car' ? cars[driving].s : walker, h = mode === 'car' ? me2.h : footYaw;
  mc.save(); mc.translate(X(me2.x), Y(me2.y)); mc.rotate(-h); mc.fillStyle = '#fff'; mc.strokeStyle = '#2a2233'; mc.lineWidth = 2;
  mc.beginPath(); mc.moveTo(10, 0); mc.lineTo(-7, 6.5); mc.lineTo(-3, 0); mc.lineTo(-7, -6.5); mc.closePath(); mc.fill(); mc.stroke(); mc.restore();
  const crowned = net.it === net.id ? me2 : remotes.find(r => r.id === net.it);   // couronnes en dernier : au-dessus de tous les marqueurs
  if (net.it !== -1 && crowned) mapCrown(X(crowned.x), Y(crowned.y));
}

const lapBox = el('lap'), lapTime = el('lapTime'), lapBest = el('lapBest'), kmh = el('kmh'), fpsEl = el('fps');
const lullEl = el('lull'), coinsEl = el('coins'), tagEl = el('tag');
const netBox = el('netbox'), netState = el('netState'), boardEl = el('board');
let flashUntil = 0, hudTick = 0;
function hud(now: number): void {
  if (lap.justFinished) { flashUntil = now + 2500; lapBox.classList.add('flash'); }
  if (flashUntil && now > flashUntil) { flashUntil = 0; lapBox.classList.remove('flash'); }
  if (++hudTick % 3) return;
  if (hudTick % 6 === 0) drawMap();
  coinsEl.classList.toggle('done', !!coinDoneAt);
  coinsEl.textContent = coinDoneAt ? `★ ${fmtTime((coinDoneAt - coinT0) / 1000)}${coinBest !== null ? ' · record ' + fmtTime(coinBest) : ''}` : `★ ${coinCount}/${COINS.length}` + (coinCount ? '  ' + fmtTime((now - coinT0) / 1000) : coinBest !== null ? '  record ' + fmtTime(coinBest) : '');
  tagEl.classList.toggle('on', net.it !== -1); tagEl.classList.toggle('me', net.it === net.id);
  if (net.it !== -1) tagEl.textContent = net.it === net.id ? 'Tu es le chat : touche quelqu\'un !' : `${net.roster.get(net.it)?.name ?? '…'} est le chat`;
  body.classList.toggle('near', mode === 'foot' && nearCar >= 0 && !lulled() && !flying(meBody.fly));
  body.classList.toggle('canballoon', mode === 'foot' && nearBal >= 0); body.classList.toggle('fly', mode === 'foot' && flying(meBody.fly));
  body.classList.toggle('canhug', mode === 'foot' && nearPlayer !== -1 && !lulled() && now >= hugCd && (hugged.get(nearPlayer) ?? 0) < now);
  punchBtn.classList.toggle('cd', !canPunch(meBody) || lulled());
  kickBtn.classList.toggle('cd', !canKick(meBody) || lulled());
  const choke = chokeMine(), canTake = choke || (upright() && findTake() !== null); body.classList.toggle('cantake', canTake); takeBtn.classList.toggle('cd', !choke && canTake && (meBody.tcd > 0 || lulled()));
  if (choke !== chokeShown) { chokeShown = choke; takeBtn.lastChild!.textContent = choke ? 'ÉTRANGLER' : 'PLAQUER'; takeBtn.classList.toggle('choke', choke); }   // T28 : au sol, la seconde pression étrangle
  const lu = lulled(); lullEl.classList.toggle('on', lu);
  if (lu) lullEl.textContent = `♥ Câlin de ${lullFrom}… ${Math.ceil(((hugged.get(net.id) ?? 0) - now) / 1000)}`;
  exitBtn.classList.toggle('ok', mode === 'car' && Math.abs(cars[driving].s.vf) <= 4);
  lapTime.textContent = flashUntil ? fmtTime(lap.last) : lap.running ? fmtTime(lap.time) : '--:--.--';
  if (lap.best !== null) lapBest.textContent = 'Meilleur tour ' + fmtTime(lap.best);
  else if (lap.running) lapBest.textContent = 'Fais le tour de l\'obélisque';
  else lapBest.textContent = mode === 'foot' ? 'Monte dans une voiture' : 'Franchis la ligne à damier';
  if (mode === 'car') kmh.textContent = String(Math.round(Math.abs(cars[driving].s.vf) * 3.6));
}

net.onChange = () => {
  netBox.classList.toggle('on', net.online);
  const n = net.roster.size;
  netState.textContent = net.online ? (n > 1 ? `${n} joueurs` : 'en ligne, seul pour l\'instant') : 'solo';
  boardEl.replaceChildren(...net.board.map(([name, t], i) => { const d = document.createElement('div'); d.textContent = `${i + 1}. ${name}  ${fmtTime(t)}`; return d; }));
  if (!net.online) { needReclaim = mode === 'car'; return; }
  if (!spawnedOnline) {
    spawnedOnline = true;
    if (mode === 'foot' && Math.hypot(walker.x - sx0, walker.y - sy0) < 1) { const [x, y, h] = spawnPoint(net.id); leaveCarTo(x, y, h); }
  }
  // Après une coupure : je reprends ma voiture si elle est encore libre, sinon je me retrouve à pied.
  if (needReclaim && mode === 'car') {
    needReclaim = false; const i = driving, s = cars[i].s;
    sendState({ m: 0, x: s.x, y: s.y, h: s.h, steer: 0 });
    void claim(i, true).then(ok => { if (!ok && mode === 'car' && driving === i) leaveCarTo(s.x - Math.sin(s.h) * 1.9, s.y + Math.cos(s.h) * 1.9, s.h); });
  }
};

const tmp = new THREE.Vector3();
function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t;
}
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
  for (let j = 0; j < allMinds.length; j++) {
    if (allMinds[j].fr <= 0) continue;
    const k = keyOfMind(j); if ((k >= 0 && !shown(k)) || (k === K_DUMMY && net.online)) continue;
    const b = bodyOf(k), hrt = hearts[heartNext++ % hearts.length];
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

// Ballons : aux poteaux, tenus par qui vole (moi, promeneurs, autres joueurs), et ceux qui s'envolent une fois lâchés
const balTrack = new Map<number, { held: boolean; x: number; y: number; z: number }>();
function trackBalloon(id: number, held: boolean, x: number, y: number, z: number): void {
  const t = balTrack.get(id);
  if (t && t.held && !held) balloonFx.release(t.x, t.y, t.z, nowMs);               // lâché ou posé : il part tout seul
  if (held) balloonFx.hold(x, y, z, nowMs); balTrack.set(id, { held, x, y, z });
}
function renderBalloons(alpha: number): void {
  balloonFx.begin();
  for (let i = 0; i < BALLOON_SPOTS.length; i++) if (balloons.left[i] <= 0) balloonFx.tied(i, BALLOON_SPOTS[i][0], BALLOON_SPOTS[i][1], nowMs);
  if (mode === 'foot') { const x = wPrev.x + (walker.x - wPrev.x) * alpha, y = wPrev.y + (walker.y - wPrev.y) * alpha; trackBalloon(-1e6, holding(meBody.fly), x, y, meBody.fly.alt); }
  for (let i = 0; i < PED_N; i++) if (shown(i)) trackBalloon(PEDK(i), holding(peds[i].fly), pedSt[i].x, pedSt[i].y, peds[i].fly.alt);
  for (const r of remotes) if (r.id !== DUMMY) trackBalloon(r.id, r.m === 0 && r.bh === 1, r.x, r.y, r.fy);
  balloonFx.end(nowMs);
}
function renderRemotes(dt: number): void {
  for (const [id, rv] of remoteVisuals) {
    const info = net.roster.get(id);
    if (!remotes.some(r => r.id === id) || (info && (info.name !== rv.name || info.color !== rv.color))) { scene.remove(rv.label); people.hide(rv.slot); freeSlots.push(rv.slot); remoteVisuals.delete(id); }
  }
  for (const r of remotes) {
    let rv = remoteVisuals.get(r.id);
    if (!rv) {
      const info = net.roster.get(r.id); if (!info || !freeSlots.length) continue;
      rv = { slot: freeSlots.pop()!, label: buildLabel(info.name), x: r.x, y: r.y, phase: 0, name: info.name, color: info.color };
      people.look(rv.slot, info.pf, info.color); scene.add(rv.label); remoteVisuals.set(r.id, rv);
    }
    const onFoot = r.m === 0;
    if (onFoot) {
      const speed = dt > 0 ? Math.min(9, Math.hypot(r.x - rv.x, r.y - rv.y) / dt) : 0;
      rv.phase += speed * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (speed - 2.2) / 3)));
      const ac = acts.get(r.id), an = ac ? actOf(ac[0], ac[1]) : null; if (ac && !an) acts.delete(r.id);
      const reel = an !== null && an.act >= ACT_HIT_HEAD;                             // repoussé par un coup : petits pas en arrière
      people.pose(rv.slot, duoPose(keyOfRemote(r.id), { x: r.x, y: r.y, h: faceHug(r.id, r.h, r.x, r.y), phase: rv.phase, speed: r.tilt > 0 || r.fy > 0.05 ? 0 : reel ? Math.min(speed, 1.7) : speed, lift: r.z + r.fy, hang: r.bh, tilt: r.tilt, hug: (posing.get(r.id) ?? 0) > nowMs, lull: (hugged.get(r.id) ?? 0) > nowMs, act: an?.act, actT: an?.actT, angry: r.id === DUMMY && angry(dummyMind), smile: r.id === DUMMY && dummyMind.fr > 0 && !angry(dummyMind) }), nowMs / 1000);
    } else people.hide(rv.slot);
    rv.x = r.x; rv.y = r.y;
    rv.label.position.set(r.x, onFoot ? 2.25 + r.fy : 2.1, -r.y);
  }
}

// T49 — champ de vision selon la vitesse : même loi qu'avant (carré de la vitesse × `fovBoost` : le cadrage ne change pas),
// mais lissée (0,3 s) pour qu'il s'ouvre à l'accélération et se referme en douceur après un choc ou en descendant de voiture.
let fovNow = cam.fov;
function fovCible(): number {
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
  shake = Math.min(1, shake);
  if (shake > skPrev + 0.05) skT0 = nowMs;
  shake = Math.max(0, shake - dt * 2.2); skPrev = shake;
  if (shake <= 0) { skX = skY = skR = 0; return 0; }
  const t = (nowMs - skT0) / 1000;
  skX = 0.62 * Math.cos(t * 25) + 0.38 * Math.cos(t * 37 + 1.3); skY = 0.62 * Math.cos(t * 28 + 1.0) + 0.38 * Math.cos(t * 40 + 0.4); skR = Math.cos(t * 23 + 0.8);
  return Math.pow(shake, loi) * amp;
}

function render(alpha: number, dt: number): void {
  const k = Math.min(1, dt * 8);
  cars.forEach((c, i) => {
    const s = c.s, x = c.px + (s.x - c.px) * alpha, y = c.py + (s.y - c.py) * alpha;
    // Effets cosmétiques : roulis en virage, tangage à l'accélération / au freinage
    c.roll += (THREE.MathUtils.clamp(s.vf * c.yawRate * 0.006 + s.slip * 0.012, -0.16, 0.16) - c.roll) * k;
    c.pitch += (THREE.MathUtils.clamp(c.accel * 0.0045, -0.07, 0.07) - c.pitch) * k;
    fleet.set(i, x, y, lerpAngle(c.ph, s.h, alpha), s.steer, c.roll, c.pitch);
  });
  for (let i = 0; i < parked.length; i++) fleet.set(cars.length + AI_N + i, parked[i].x, parked[i].y, parked[i].h, 0);
  for (let i = 0; i < AI_N; i++) { fleet.set(cars.length + i, ai[i].st.x, ai[i].st.y, ai[i].st.h); fleetColors[cars.length + i] = aiColor(i, ai[i].gen); }
  for (let j = CAR_SPAWNS.length; j < cars.length; j++) if (carSrc[j] >= 0) { const k = Math.floor(carSrc[j] / 1000); fleetModels[j] = aiModel(k); fleetColors[j] = aiColor(k, carSrc[j] % 1000); }
  // T49 — fumée et poussière : mêmes règles pour toutes les voitures (la mienne, les libres, celles des autres, les automatiques)
  for (let i = 0; i < allCarStates.length; i++) fx.car(i, allCarStates[i], dt, nowMs);
  fleet.commit(dt); fx.update(nowMs);
  for (let i = 0; i < PED_N; i++) {
    const p = peds[i]; if (!shown(i)) { people.hide(SLOT_PED + i); continue; }
    const an = pedAct[i] >= 0 ? actOf(pedAct[i], pedActT[i]) : null; if (!an) pedAct[i] = -1;
    // file du camion (T26) : ceux qui attendent et le vendeur forment un groupe dont seuls les plus proches sont détaillés (people.ts, CROWD_NEAR)
    const queued = i === VENDOR || (crepes.arr[i] >= 0 && crepes.line.includes(i));
    people.pose(SLOT_PED + i, duoPose(i, { x: p.st.x, y: p.st.y, h: p.st.h, phase: p.phase, speed: p.stag > 0 ? Math.min(p.amp, 1.7) : p.amp, lift: p.z + p.fly.alt, floor: truckFloor(p.st.x, p.st.y), hang: holding(p.fly) ? 1 : 0, tilt: p.tilt, hug: (posing.get(PEDK(i)) ?? 0) > nowMs, lull: p.lull > 0, act: an?.act, actT: an?.actT, angry: angry(minds[i]), smile: minds[i].fr > 0 && !angry(minds[i]), crowd: queued, hold: crepes.hold[i] > 0 }), nowMs / 1000);
  }
  if (mode === 'car') people.hide(SLOT_ME);
  renderRemotes(dt); renderHearts(); renderBalloons(alpha); coins.update(nowMs / 1000);
  // Couronne du chat au-dessus du joueur concerné
  tagMarker.visible = net.it !== -1;
  if (tagMarker.visible) { const r = net.it === net.id ? (mode === 'car' ? cars[driving].s : walker) : remotes.find(q => q.id === net.it);
    if (r) tagMarker.position.set(r.x, 2.9 + Math.sin(nowMs / 300) * 0.08, -r.y); else tagMarker.visible = false; }
  const foc = mode === 'car' ? cars[driving].s : walker; world.update(nowMs / 1000, foc.x, foc.y);

  if (mode === 'car') {
    const c = cars[driving], s = c.s;
    const x = c.px + (s.x - c.px) * alpha, y = c.py + (s.y - c.py) * alpha, h = lerpAngle(c.ph, s.h, alpha);
    // Caméra de poursuite : suit le cap avec un léger retard, regarde devant la voiture
    camH = lerpAngle(camH, h - s.slip * 0.012, Math.min(1, dt * cam.stiffness));
    const sp = Math.min(1, Math.abs(s.vf) / carCfg.maxSpeed);
    const dist = cam.dist + sp * 1.6, cx = Math.cos(camH), cy = Math.sin(camH);
    const sk = secousse(dt, 0.11, 0.5);
    camera.position.set(x - cx * dist + skX * sk * cy, cam.height + skY * sk, -(y - cy * dist) + skX * sk * cx);
    tmp.set(x + Math.cos(h) * cam.lookAhead, 1.1, -(y + Math.sin(h) * cam.lookAhead));
    camera.lookAt(tmp); camera.rotateZ(skR * sk * 0.16);
    champ(fovCible(), dt);
  } else {
    const x = wPrev.x + (walker.x - wPrev.x) * alpha, y = wPrev.y + (walker.y - wPrev.y) * alpha;
    const speed = flying(meBody.fly) ? 0 : lunging(meBody) ? meBody.lg.v : Math.hypot(walker.vx, walker.vy);   // en vol, les jambes pendent           // pas vers la cible : les jambes marchent
    walkPhase += speed * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (speed - 2.2) / 3)));
    const ac = acts.get(net.id), an = ac ? actOf(ac[0], ac[1]) : null; if (ac && !an) acts.delete(net.id);
    people.pose(SLOT_ME, duoPose(K_ME, { near: true, x, y, h: lerpAngle(wPrev.h, walker.h, alpha), phase: walkPhase, speed: meBody.down > 0 ? 0 : meBody.stag > 0 ? Math.min(speed, 1.7) : speed, lift: meBody.z + meBody.fly.alt, floor: truckFloor(x, y), hang: holding(meBody.fly) ? 1 : 0, tilt: meBody.tilt, hug: (posing.get(net.id) ?? 0) > nowMs, lull: lulled(), act: an?.act, actT: an?.actT, hold: crepes.hold[crepes.n] > 0 }), nowMs / 1000);
    // Caméra : le pouce droit la fait tourner ; sinon elle se replace doucement derrière la marche
    footYaw -= look.dx * foot.lookSens; look.dx = 0;
    const drift = flying(meBody.fly) ? Math.hypot(walker.vx, walker.vy) : 0;
    if (!look.active && (speed > 1.5 || drift > 0.6)) {
      let d = walker.h - footYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < 2.4) footYaw += d * Math.min(1, dt * foot.autoTurn);
    }
    const cx = Math.cos(footYaw), cy = Math.sin(footYaw);
    const sk = secousse(dt, 0.07, 0.7);
    // Au ballon : la caméra monte avec moi (lissée), recule un peu et plonge vers le sol pour qu'on voie la place d'en haut (T25)
    const back = foot.camDist + camLift * 0.5 + camBal * 1.2;
    camera.position.set(x - cx * back + skX * sk * cy, foot.camHeight + camLift * 1.05 + camBal * 0.5 + skY * sk, -(y - cy * back) + skX * sk * cx);
    tmp.set(x + cx * 2, 1.5 + camLift * 0.92 + camBal * 1.6, -(y + cy * 2));
    const dk = duoCamK(); if (dk > 0.001) { camera.position.lerp(duoCam.p, dk); tmp.lerp(duoCam.look, dk); }   // prise au sol (T28) : vue rapprochée, en fondu
    camera.lookAt(tmp); camera.rotateZ(skR * sk * 0.16);
    champ(cam.fov, dt);
  }
  let top = SLOT_ME; for (const rv of remoteVisuals.values()) if (rv.slot > top) top = rv.slot;
  crepeView.update(nowMs / 1000, camera, crepes, people, crowdShown, SLOT_PED, mode === 'foot' ? SLOT_ME : -1);
  concertView.update(concertClock(), camera, specShown, nowMs / 1000, ambShown); vie.update(nowMs / 1000, camera, mode === 'car' ? cars[driving].s : walker, ai, someoneNear, mode === 'car');
  void top; renderEmotes(); people.commit(camera.position.x, camera.position.z, camera);   // bulles placées avec la caméra de cette image
  renderer.render(scene, camera);
}

// --- Résolution dynamique : on baisse la finesse plutôt que de perdre en fluidité ---
let frames = 0, fpsT = 0, lowStreak = 0, shadowsOn = true, crowdShown = PED_AMB, descendu = false;
const IPS_CIBLE = 50;
function finesse(r: number): void { pixelRatio = r; renderer.setPixelRatio(r); resize(); }
/** La finesse tenue est retenue d'une visite à l'autre (« d » : le garde-fou y est descendu en jeu). */
function noterFinesse(): void { if (!TEST) try { localStorage.setItem(FINESSE_CLE, pixelRatio + (descendu ? 'd' : '')); } catch { /* ignoré */ } }
let gardeOn = true;   // tests (#boucle) : garde-fou coupé pour mesurer le coût d'image à réglages constants
refreshPedOn();
function perf(now: number): void {
  frames++;
  if (now - fpsT < 1000) return;
  const fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now;
  fpsEl.textContent = `${Math.round(fps)} i/s · ${renderer.info.render.calls} dc · x${pixelRatio.toFixed(2)}`;
  // T34 : avant le départ, la finesse est réglée d'un coup par le calibrage (plus bas), pas cran par cran ; en jeu, le garde-fou
  // continue comme avant, à partir de ce niveau ; debut() remet les compteurs à zéro
  if (!gardeOn || !started) { lowStreak = 0; return; }
  lowStreak = fps < IPS_CIBLE ? lowStreak + 1 : 0;
  if (lowStreak >= 2 && pixelRatio > PR_MIN) {
    finesse(Math.max(PR_MIN, pixelRatio - 0.125)); lowStreak = 0; descendu = true; noterFinesse();
  } else if (lowStreak >= 3 && shadowsOn) { shadowsOn = false; world.setShadows(false); lowStreak = 0; }
  else if (lowStreak >= 3 && crowdShown > 12) { crowdShown = 12; specShown = 60; ambShown = Math.round(AMB_N / 3); lowStreak = 0; refreshPedOn(); }   // puis une foule plus clairsemée (concert : les 60 spectateurs les plus près de la scène)   // dernier recours : plus d'ombre dynamique
}

function advance(now: number, dt: number): void {
  nowMs = now;
  syncNet(now);
  acc += dt; let n = 0;
  while (acc >= DT && n++ < 5) { step(); acc -= DT; }
  if (n > 5) acc = 0;
  sendAcc += dt; if (sendAcc >= 1 / SEND_HZ) { sendAcc %= 1 / SEND_HZ; netSend(); }
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  if (calib) calibrer(now);
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000) || 0); last = now;   // jamais négatif (départ donné dans cette image)
  if (started) {
    advance(now, dt);
    if (mode === 'car') { const s = cars[driving].s; updateAudio(s.vf, readCarInput().throttle, s.slip); } else updateAudio(0, 0, 0, false);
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
let pret = TEST, attente: (() => void) | null = null, chauffe: Chauffe | null = null, borne = 0, departs = 0;
const charge = indicateur(), ATTENTE_MAX = 10000;   // ms : au-delà, le jeu part quand même
/** Préchauffage en deux tâches (l'anneau de l'indicateur et la page respirent entre les deux), puis calibrage de la finesse. */
function chauffer(): void {
  if (pret) return;                                 // départ déjà donné (attente bornée)
  try {
    nowMs = performance.now(); syncNet(nowMs);      // hors ligne : le Mannequin existe déjà (son étiquette de nom part au GPU avec le reste)
    render(1, 0);                                   // tâche 1 : la vue du départ (niveaux de détail, poses à jour avant l'image forcée)
  } catch (e) { console.error(e); }                 // quoi qu'il arrive, le jeu part
  requestAnimationFrame(() => {
    if (pret) return;
    try {
      chauffe = prechauffer(renderer, scene, camera); // tâche 2 : tout le reste, forcé visible
      hudTick = 2; hud(performance.now()); drawMap(); // premier tracé de l'ATH et de la carte
      render(1, 0);                                   // une image normale par-dessus : l'image forcée n'est jamais présentée
      renderer.getContext().finish();                 // le travail du GPU pour ces images est fini avant de mesurer (et avant le jeu)
    } catch (e) { console.error(e); }
    calib = { i: NIVEAU_0, rate: NIVEAU_FIN - 1, tient: NIVEAUX.length, n: 0, t0: 0, saut: true, dernier: false, depuis: 0, essais: [] };
  });
}
// Calibrage du garde-fou (relecture T34) : derrière l'écran d'accueil (ou l'indicateur), la vraie vue du départ est rendue et la
// cadence mesurée comme en jeu (images par seconde, même cible), puis la finesse est posée d'un coup au niveau le plus fin qui tient :
// d'abord le niveau retenu à la dernière visite (le plus fin à la première) ; s'il ne tient pas, le plus grossier ; s'il tient, le
// plus fin permis ; puis une recherche par moitiés entre un niveau qui tient et un qui ne tient pas (6 essais au plus, 8 images ou
// 300 ms chacun, 3 s en tout). Le jeu ne part qu'ensuite : la descente ne se fait plus pendant les premières secondes de jeu.
interface Calib { i: number; rate: number; tient: number; n: number; t0: number; saut: boolean; dernier: boolean; depuis: number; essais: [number, number][] }
let calib: Calib | null = null, calibFait: { finesse: number; essais: [number, number][]; ms: number } | null = null;
const CAL_IMAGES = 8, CAL_MS = 300, CAL_MAX_MS = 3000;
function calibrer(now: number): void {
  const c = calib!, N = NIVEAUX.length, fin = (i: number) => {
    if (NIVEAUX[i] !== pixelRatio) { finesse(NIVEAUX[i]); c.dernier = true; return; }   // l'image suivante paie le changement de taille, pas le jeu
    calib = null; calibFait = { finesse: pixelRatio, essais: c.essais, ms: Math.round(now - c.depuis) }; noterFinesse(); partir();
  }, essai = (i: number) => { c.i = i; c.saut = true; if (NIVEAUX[i] !== pixelRatio) finesse(NIVEAUX[i]); };
  if (c.dernier) { c.dernier = false; fin(NIVEAUX.indexOf(pixelRatio)); return; }
  // image d'après un changement de taille (ou d'après le préchauffage, que le GPU finit d'absorber) : non comptée
  if (c.saut) { c.saut = false; c.n = 0; c.t0 = now; c.depuis ||= now; return; }
  c.n++;
  const ms = now - c.t0;
  if (c.n < 2 || (c.n < CAL_IMAGES && ms < CAL_MS)) return;
  const ips = c.n * 1000 / ms, ok = ips >= IPS_CIBLE; c.essais.push([NIVEAUX[c.i], Math.round(ips * 10) / 10]);
  if (ok) c.tient = c.i; else c.rate = c.i;
  if (now - c.depuis > CAL_MAX_MS) fin(c.tient < N ? c.tient : N - 1);                   // temps écoulé : le plus fin qui a tenu, sinon le plus grossier
  else if (c.tient === N) { if (c.rate < N - 1) essai(N - 1); else fin(N - 1); }         // rien ne tient encore : le plus grossier
  else if (c.rate < NIVEAU_FIN) { if (c.tient > NIVEAU_FIN) essai(NIVEAU_FIN); else fin(NIVEAU_FIN); }   // rien n'a échoué : le plus fin permis
  else if (c.tient - c.rate > 1) essai((c.rate + c.tient) >> 1);
  else fin(c.tient);
}
/** Le jeu peut partir : départ retenu donné tout de suite. */
function partir(): void {
  if (pret) return;
  pret = true; performance.mark('obelisque:pret'); clearTimeout(borne);
  if (attente) { const f = attente; attente = null; charge.cacher(); f(); }
}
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
function begin(name: string | null): void {
  if (!quandPret(() => begin(name))) return;   // T34 : tout départ passe par ici, une seule fois
  debut(); departs++;
  me.name = name ?? '';
  started = true; startEl.style.display = 'none';
}
const startEl = el('start'), pseudoEl = el('pseudo') as HTMLInputElement, pseudoMsg = el('pseudoMsg'), lienMsg = el('lienMsg');
const helloMsg = () => ({ name: me.name, color: me.color, pf: myProfile });
const JOIN_WAIT = 5000;                  // ms : sans réponse d'un serveur au bout de ce délai, on le dit et on propose le solo
let joinPoll = 0, joinTo = 0;
function setStep(s: 'accueil' | 'pseudo' | 'lien'): void { startEl.dataset.step = s; startEl.classList.remove('echec'); if (s !== 'pseudo') pseudoEl.blur(); fitStart(); }
function joinStop(): void { clearInterval(joinPoll); clearTimeout(joinTo); joinPoll = joinTo = 0; }
// SE CONNECTER, pseudo validé : on attend la réponse du serveur sur l'écran d'accueil ; la partie ne commence qu'une fois accueilli.
function join(name: string): void {
  joinStop(); me.name = name;
  try { localStorage.setItem('obelisque.name', name); } catch { /* ignoré */ }
  setStep('lien'); lienMsg.textContent = 'Connexion…';
  const failed = () => {
    if (!joinPoll) return;
    joinStop(); disconnect(); startEl.classList.add('echec');
    lienMsg.textContent = 'Aucun serveur ne répond : le jeu à plusieurs n\'est pas disponible ici pour le moment. Tu peux jouer en solo.';
  };
  joinPoll = window.setInterval(() => { if (net.online) { joinStop(); begin(name); } }, 50);
  joinTo = window.setTimeout(failed, JOIN_WAIT);
  connect(helloMsg, failed);
}
// Clavier d'iOS en paysage : il couvre à peu près la moitié basse de l'écran. L'étape du pseudo est toujours posée en haut de l'écran (CSS), que le
// navigateur signale le clavier ou non (dans le cadre d'un artefact, visualViewport peut ne pas le suivre) : rien ne bouge à la prise de main.
// Si visualViewport signale un décalage (page poussée vers le haut par le clavier), le contenu est redescendu d'autant.
function fitStart(): void {
  const vv = window.visualViewport, kb = !!vv && startEl.dataset.step === 'pseudo' && vv.height < window.innerHeight - 60;
  startEl.style.paddingTop = kb ? vv!.offsetTop + 4 + 'px' : '';
}
// Le champ vide vaut la suggestion affichée en filigrane (placeholder) : on peut toujours taper, sans rien avoir à effacer ni à sélectionner.
let suggestion = '';
function suggest(): void { suggestion = suggestName(Math.random, suggestion); pseudoEl.placeholder = suggestion; }
const FAULT = {
  court: `Il faut au moins ${PSEUDO_MIN} caractères.`,
  long: `Trop long : ${PSEUDO_MAX} caractères au plus.`,
  signes: `Pseudo refusé : seulement des lettres, chiffres, espaces, tirets et apostrophes.`,
};
function submitPseudo(): void {
  const typed = pseudoEl.value.trim() === '' ? suggestion : pseudoEl.value, fault = nameFault(typed), name = cleanName(typed);
  if (fault !== null || name === null) { pseudoMsg.textContent = FAULT[fault ?? 'signes']; return; }
  pseudoMsg.textContent = ''; pseudoEl.value = name; unlockAudio(); join(name);
}

initInput(); initTuning();
// Écran d'accueil (T35) : JOUER (solo, tout de suite) ou SE CONNECTER (pseudo tapé ; champ vide avec une suggestion en filigrane, ou le dernier
// pseudo validé)
{
  let saved: string | null = null; try { saved = cleanName(localStorage.getItem('obelisque.name')); } catch { /* ignoré */ }
  pseudoEl.value = saved ?? ''; suggest();
}
el('go').addEventListener('click', () => { unlockAudio(); begin(null); });
el('connect').addEventListener('click', () => { pseudoMsg.textContent = ''; setStep('pseudo'); });
el('retour').addEventListener('click', () => setStep('accueil'));
el('reroll').addEventListener('pointerdown', e => e.preventDefault());   // le champ garde la main (le clavier reste ouvert)
el('reroll').addEventListener('click', () => { pseudoEl.value = ''; suggest(); pseudoMsg.textContent = ''; });
el('pseudoForm').addEventListener('submit', e => { e.preventDefault(); submitPseudo(); });
// La limite se dit pendant la frappe : le champ ne bloque jamais une touche en silence (maxlength large, règle dans nameFault).
pseudoEl.addEventListener('input', () => { pseudoMsg.textContent = nameFault(pseudoEl.value) === 'long' ? FAULT.long : ''; });
el('solo').addEventListener('click', () => { joinStop(); disconnect(); unlockAudio(); begin(null); });
el('annuler').addEventListener('click', () => { joinStop(); disconnect(); setStep('pseudo'); });
window.visualViewport?.addEventListener('resize', fitStart); window.visualViewport?.addEventListener('scroll', fitStart);
document.addEventListener('visibilitychange', () => { if (document.hidden) muteAudio(); else { last = performance.now(); if (calib) { calib.saut = true; calib.depuis = 0; } } });   // calibrage : l'essai en cours est repris
canvas.addEventListener('webglcontextlost', e => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => location.reload());

performance.mark('obelisque:fin');
let testClock: number | null = null;
if (TEST || BOUCLE) {
  // Mode test : pas de boucle ; les tests pilotent la simulation et demandent des images.
  (window as unknown as Record<string, unknown>).__game = {
    cars: carStates, walker, lap, net, npcTrace, keys: heldKeys, renderer, scene, started: () => started, perfEtat: () => ({ pixelRatio, shadowsOn, crowdShown, specShown, ambShown, calib: calibFait, departs }), pret: () => pret, chauffe: () => chauffe, garde: (on: boolean) => { gardeOn = on; }, mode: () => mode, near: () => nearCar, driving: () => driving, remotes: () => remotes,
    // sans nom : solo ; avec un nom : connexion directe (sans passer par l'écran d'accueil)
    begin: (name?: string, color?: number) => { if (color !== undefined) { me.color = color; people.look(SLOT_ME, myProfile, color); } const n = name === undefined ? null : cleanName(name); begin(n); if (n !== null) connect(helloMsg); },
    setColor: (color: number) => { me.color = color; people.look(SLOT_ME, myProfile, color); },
    setProfile: (pf: number) => { myProfile = pf; people.look(SLOT_ME, pf, me.color); }, people,
    // Avance le jeu de n pas de simulation, réseau compris.
    run: (n: number) => { for (let i = 0; i < n; i++) { acc = 0; advance(performance.now(), DT); } },
    step: (n: number) => { for (let i = 0; i < n; i++) step(); },
    // Horloge des tests : une fois fixée (ms), les états pilotés par le temps réel (geste du câlin, relevé, léthargie) se capturent de façon reproductible ; null rend l'horloge réelle.
    clock: (ms: number | null) => { testClock = ms; },
    render: (libre = false) => { nowMs = testClock ?? performance.now(); syncNet(nowMs); if (!libre) { if (mode === 'car') camH = cars[driving].s.h; fovNow = fovCible(); } render(1, 1 / 60); hudTick = 2; hud(nowMs); drawMap(); return renderer.info.render; },
    ai, fx, peds, world, meBody, dummyBody, drawMap, closures: CLOSURE_BOXES,
    shot: (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov = 35) => { camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); world.update(nowMs / 1000, px, -pz);
      concertView.update(concertClock(), camera, specShown, nowMs / 1000, ambShown); vie.update(nowMs / 1000, camera, mode === 'car' ? cars[driving].s : walker, ai, someoneNear, mode === 'car');
      // niveaux de détail du décor choisis autour de la caméra, comme pour un joueur qui s'y tiendrait (revue T7) ; niveau de détail
      // et tri hors champ des personnes refaits pour cette caméra (sinon elles restent triées pour la caméra du jeu)
      camera.updateMatrixWorld(); people.commit(px, pz, camera); renderer.render(scene, camera); return people.drawn(); },
    setCar: (i: number, o: Partial<CarState>) => Object.assign(cars[i].s, o),
    // T49 : état de la caméra (champ, secousse en cours, roulis) et choc posé à la main
    camEtat: () => ({ fov: camera.fov, shake, x: camera.position.x, y: camera.position.y, z: camera.position.z, roulis: Math.asin(camera.matrixWorld.elements[1]) }), choc: (k: number) => { shake = Math.max(shake, k); }, sol: surfaceAt,
    setWalker: (o: object, yaw?: number) => { Object.assign(walker, o); Object.assign(wPrev, { x: walker.x, y: walker.y, h: walker.h }); if (yaw !== undefined) footYaw = yaw; },
    sync: () => { nowMs = testClock ?? performance.now(); if (!net.online) syncNet(nowMs); }, hugPair, posing, endHug, enter: enterCar, exit: exitCar, send: netSend, hug, onHug, nearPlayer: () => nearPlayer, lulled, hugged,
    punch, acts, pedAct, punchReady: () => meBody.pcd <= 0,
    kick, kickReady: () => meBody.kcd <= 0, dummyKick: () => dummyAct('kick'),
    minds, dummyMind, crowd: () => crowdShown, A_PUNCH, A_TAKE, A_HUG, A_KICK,
    // T22 : amis (rang de l'esprit : promeneur, puis le mannequin en dernier), fin d'amitié en s ; clé d'un autre joueur comme cible
    friends: () => allMinds.map((m, j) => m.fr > 0 ? { j, fl: m.fl, fr: m.fr, fw: m.fw } : null).filter(Boolean), RK, K_ME, foot, wire: sendRaw,
    // Force un personnage (promeneur i, ou -1 le mannequin) à aller faire un geste à une cible (clé : promeneur ≥ 0, -1 mannequin, -2 moi)
    npcAct: (i: number, act: number, to: number) => { const m = mindOf(i); Object.assign(m, { mode: 1, act, to, t: 5, n: 1, cd: 0, speed: act === A_HUG ? 1.4 : 2.6 }); },
    crepes,
    // Concert (T24) : foule, places de réserve (spectateur porté, -1), sortie forcée d'un spectateur, spectateurs affichés (garde-fou)
    concertCrowd: crowd, pedSt, promo, promote, concertView, specShown: (n?: number) => { if (n !== undefined) specShown = n; return specShown; }, ambShown: (n?: number) => { if (n !== undefined) ambShown = n; return ambShown; }, AMB0: SPEC_N, AMB_N, PARKED, vie, specPos, PED_AMB, SLOT_SINGER, SLOT_SPEC,
    npcCalm: (on: boolean) => { for (const m of allMinds) { m.calm = on; if (on) Object.assign(m, { mode: 0, act: 0, cd: 0 }); } },
    balloons, grabBalloon, nearBal: () => nearBal, balloonFx, pedFly: pedTakeBalloon,
    emote, emo, emoWheel, camera, emotes: () => emo.live(nowMs), takedown, findTake, takeReady: () => meBody.tcd <= 0, busy, chokeMine,
    duo: () => { const d = duoOf(K_ME); if (!d) return null; const el = duoEl(d); return { from: d.from === K_ME, to: d.to, t: +duoTime(el, d.pe).toFixed(3), el: +el.toFixed(3), choke: d.pe >= 0, taps: d.taps, freed: d.freed }; },
    duoAll: () => duos.map(d => ({ from: d.from, to: d.to, ox: d.ox, oy: d.oy, h: d.h, el: +duoEl(d).toFixed(3), t: +duoTime(duoEl(d), d.pe).toFixed(3), choke: d.pe >= 0, taps: d.taps, freed: d.freed })),
    duoCam: () => +duoCamK().toFixed(4), pedDuo: (i: number) => peds[i].duo, meDuo: () => meBody.duo, dummyDuo: () => dummyBody.duo, npcDuo, canTake: () => body.classList.contains('cantake'), safeUntil, dummyPunch: (c = 0) => dummyAct('punch', c), dummyTakedown: () => dummyAct('take'),
  };
}
if (TEST) {
  el('start').style.display = 'none'; started = true;
  render(1, 1 / 60);
} else {
  requestAnimationFrame(frame);
  // une construction différée ou une texture en échec n'empêche pas le départ (erreur notée, préchauffage fait avec ce qui existe)
  void (FIGE ? new Promise<void>(() => {}) : Promise.all([world.ready, people.ready]).catch(e => console.error(e))).then(chauffer);
}
