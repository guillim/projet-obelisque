import * as THREE from 'three';
const T_MODULE = performance.now();   // mesure du temps de démarrage (page → module → écran d'accueil)
import { carVsCircle, collideCars, IDLE_INPUT, makeCar, stepCar, type CarState } from '@shared/car';
import { fmtTime, makeLap, stepLap } from '@shared/lap';
import { AI_CARS, CAR_SPAWNS, COINS, HUG_MS, HUG_RANGE, HUG_STEP_S, PLAYER_COLORS, PUNCH_CD_MS, PUNCH_IMMUNE_S, SEND_HZ, spawnPoint, STAGGER_S, TAKEDOWN_CD_MS, TAKEDOWN_CONE_DEG, TAKEDOWN_IMMUNE_S, TAKEDOWN_RANGE } from '@shared/proto';
import { makeWalker, stepWalker, WALKER_R, type WalkerState } from '@shared/walker';
import { makeTraffic, stepTraffic, type Obstacle } from '@shared/traffic';
import { canBePunched, canBeTaken, canPunch, canTakedown, knockPed, makeBody, makePeds, pickPunchTarget, punchPed, stepBody, stepPeds, strongPunch, takedownPed, takedownSelf, takedownUpS, trackSprint, hugGoal, hugStep } from '@shared/peds';
import { KNOCK_SPEED, laneLength, LANES } from '@shared/world';
import { buildEffects } from './effects';
import { BLOCKS, CLOSURES, EDGE, ISLETS, PLAZA, START_LINE, STATICS, WORLD } from '@shared/world';
import { OSM_ISLAND } from '@shared/map-data';
import { buildCar, buildHeart, buildLabel, blobTex, buildCarLights, buildCoins, buildTagMarker, buildScene, buildTraffic, type CarVisual } from './scene';
import { buildPeople } from './people';
import { buildPhones, pedExtras } from './people-behaviours';
import { initInput, keyAction, keyPunch, keyTake, look, readCarInput, readStick, releaseAll } from './input';
import { cam, car as carCfg, foot, initTuning } from './tuning';
import { ding, honk, thud, muteAudio, tumble, unlockAudio, updateAmbience, updateAudio, whack } from './audio';
import { claim, connect, net, sampleRemotes, sendHit, sendHug, sendProp, sendPunch, sendLap, sendRaw, sendRelease, sendState, sendTake, type Remote } from './net';

const TEST = location.hash === '#test';
const DT = 1 / 60;
const TOUCH_MS = 1500;      // durée pendant laquelle je simule une voiture libre que je viens de pousser

const canvas = document.getElementById('gl') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const PR_MAX = Math.min(window.devicePixelRatio || 1, 2), PR_MIN = 0.75;
let pixelRatio = PR_MAX;
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;

const world = buildScene(renderer), scene = world.scene;
const camera = new THREE.PerspectiveCamera(cam.fov, 1, 0.5, 1200);

function resize(): void {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();

const el2 = (id: string) => document.getElementById(id)!;
// --- État de jeu ---
interface CarEntity { s: CarState; px: number; py: number; ph: number; v: CarVisual; roll: number; pitch: number; spin: number; yawRate: number; accel: number; remote: boolean; touched: number }
const cars: CarEntity[] = CAR_SPAWNS.map(([x, y, h, color], i) => {
  const v = buildCar(color, i % 3); scene.add(v.root);
  return { s: makeCar(x, y, h), px: x, py: y, ph: h, v, roll: 0, pitch: 0, spin: 0, yawRate: 0, accel: 0, remote: false, touched: 0 };
});
const carStates = cars.map(c => c.s);
// Circulation automatique (locale à chaque téléphone pour l'instant) et effets de dérapage
const AI_N = AI_CARS, ai = makeTraffic(AI_N), trafficVis = buildTraffic(scene, AI_N), fx = buildEffects(scene);
const allCarStates = [...carStates, ...ai.map(c => c.st)];
const obstacles: Obstacle[] = [], aiTmp = makeCar(0, 0, 0);
// Tous les humains passent par le même rendu instancié
const PED_N = 40, SLOT_PED = 0, SLOT_ME = PED_N, SLOT_REMOTE = PED_N + 1, SLOT_MAX = PED_N + 14;   // promeneurs d'abord, puis moi, puis les autres
const T_SCENE = performance.now();
let myProfile = Math.floor(Math.random() * 10);
// Hors tests, seul le profil du joueur est décodé tout de suite ; les autres suivent pendant les temps morts (écran d'accueil plus tôt)
const people = buildPeople(scene, SLOT_MAX, blobTex(), TEST ? undefined : myProfile);
const phones = buildPhones(scene, PED_N), phoneSlots: number[] = [];   // téléphones des promeneurs (T21), un appel de dessin
const T_PEOPLE = performance.now(); let T_TEX = 0; people.ready.then(() => { T_TEX = performance.now(); });
// Promeneurs d'ambiance (locaux à chaque téléphone)
const peds = makePeds(PED_N), SHIRTS = [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0xd28a6a, 0x54406a, 0xe8e2d2, 0x7a8f4a, 0xb0485a];
for (let i = 0; i < PED_N; i++) people.look(SLOT_PED + i, (i * 7 + 3) % 10, SHIRTS[(i * 5) % SHIRTS.length]);
const avoid: { x: number; y: number; fast: boolean }[] = [];
const honkAt = new Float64Array(AI_N);
const carLights = buildCarLights(scene, cars.length + AI_N);
// Défi des pièces d'or : les ramasser toutes le plus vite possible (à pied ou en voiture)
const coins = buildCoins(scene, COINS), coinGot = COINS.map(() => false);
let coinCount = 0, coinT0 = 0, coinDoneAt = 0, coinBest: number | null = null;
try { const b = parseFloat(localStorage.getItem('obelisque.coins') ?? ''); if (b > 0) coinBest = b; } catch { /* ignoré */ }
const tagMarker = buildTagMarker(); scene.add(tagMarker);
net.onProp = (i, dx, dy) => world.knockProp(i, dx, dy, nowMs);
el2('horn').addEventListener('pointerdown', () => honk(1, 0.92));
const me = { name: '', color: PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)] };
const [sx0, sy0, sh0] = spawnPoint(0);
const walker = makeWalker(sx0, sy0, sh0);
const wPrev = { x: walker.x, y: walker.y, h: walker.h };
people.look(SLOT_ME, myProfile, me.color);
const lap = makeLap();
// Corps « renversables » : moi et le mannequin (les autres joueurs se projettent eux-mêmes et diffusent leur pose)
const meBody = makeBody(walker);

let mode: 'foot' | 'car' = 'foot', driving = -1, nearCar = -1, entering = false;
let started = false, acc = 0, last = 0, nowMs = 0, sendAcc = 0, spawnedOnline = false, needReclaim = false;
let camH = 0, footYaw = sh0, shake = 0, walkPhase = 0, actionHeld = false;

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
  : { m: 0, x: walker.x, y: walker.y, h: walker.h, steer: 0, tl: +meBody.tilt.toFixed(2), z: +meBody.z.toFixed(2) };

function enterCar(): void {
  if (mode !== 'foot' || nearCar < 0 || entering || lulled() || meBody.down > 0) return;
  const i = nearCar; entering = true;
  sendState(myState());
  void claim(i).then(ok => {
    entering = false;
    if (!ok || mode !== 'foot') return;
    withFade(() => { driving = i; camH = cars[i].s.h; cars[i].remote = false; setMode('car'); });
  });
}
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
const dummy: Remote = { id: DUMMY, m: 0, x: 22.5, y: -30, h: -0.6, car: -1, steer: 0, tilt: 0, z: 0 };
const dummyBody = makeBody(makeWalker(dummy.x, dummy.y, dummy.h));
const hitAt = new Map<number, number>();
net.onHit = (vx, vy) => { if (mode === 'foot') { knockPed(meBody, vx, vy); thud(1); shake = 1; } };
const hugged = new Map<number, number>();            // identifiant → fin de la léthargie
const posing = new Map<number, number>();            // identifiant → fin du geste de câlin
const hugPair = new Map<number, number>();           // identifiant → partenaire du câlin en cours (les deux sens)
const hugLead = new Set<number>();                   // ceux qui ont pris l'initiative du câlin en cours (ils font la plus grande part du chemin, B20)
const hugGoals = new Map<number, { x: number; y: number }>();   // moi ou le Mannequin → point à rejoindre pendant le rapprochement (figé au premier pas)
let nearPlayer = -1, hugCd = 0, lullFrom = '', dummyRevenge = 0;
const lulled = () => (hugged.get(net.id) ?? 0) > nowMs;
function onHug(from: number, to: number): void {
  hugged.set(to, nowMs + HUG_MS); posing.set(from, nowMs + 900); posing.set(to, nowMs + 900); hugPair.set(from, to); hugPair.set(to, from); hugLead.add(from); hugLead.delete(to);
  if (to === net.id) { lullFrom = net.roster.get(from)?.name ?? 'Mannequin'; releaseAll(); }
}
net.onHug = onHug;
function hug(): void {
  if (mode !== 'foot' || nearPlayer === -1 || lulled() || nowMs < hugCd || meBody.down > 0 || meBody.lunge > 0 || (posing.get(net.id) ?? 0) > nowMs) return;
  hugCd = nowMs + 8000;
  if (nearPlayer === DUMMY) { onHug(net.id, DUMMY); dummyRevenge = nowMs + HUG_MS + 1000; } else sendHug(nearPlayer);
}
el('hug').addEventListener('click', hug);
// Face à face (T16) : pendant le geste, chacun se tourne vers l'autre en ~0,25 s (tour complet au plus). Dérivé des positions sur chaque
// téléphone, sans message : le cap voulu est la direction du partenaire. `turnTo` fait tourner un cap d'un pas de simulation ; `faceHug`
// donne le cap de rendu d'un joueur distant (son propre cap converge dès qu'il reçoit le câlin, mais 130 ms plus tard que nous).
const HUG_TURN = Math.PI / 0.25;                       // rad/s
const hugAge = (id: number): number => (900 - ((posing.get(id) ?? 0) - nowMs)) / 1000;   // secondes depuis le début du geste
// Fin du geste : on oublie le couple (le geste dure 900 ms, la léthargie continue seule)
function sweepHugs(): void { for (const [id, until] of posing) if (until <= nowMs) { posing.delete(id); hugPair.delete(id); hugLead.delete(id); hugGoals.delete(id); } }
// Rapprochement (B20) d'un corps que ce téléphone déplace (moi, ou le Mannequin hors ligne) vers son partenaire q
function approach(id: number, st: WalkerState, q: { x: number; y: number }, dt: number): void {
  let g = hugGoals.get(id); if (!g) { g = hugGoal(st, q.x, q.y, hugLead.has(id)); hugGoals.set(id, g); }
  hugStep(st, g.x, g.y, hugAge(id), dt);
}
// Remise à zéro pour les tests (chaque capture repart d'un état propre)
function resetHug(): void { hugged.clear(); posing.clear(); hugPair.clear(); hugLead.clear(); hugGoals.clear(); hugCd = 0; dummyRevenge = 0; lullFrom = ''; }
const partnerOf = (id: number): { x: number; y: number } | null => {
  if ((posing.get(id) ?? 0) <= nowMs) return null; const q = hugPair.get(id); if (q === undefined) return null;
  if (q === net.id) return walker; const r = remotes.find(o => o.id === q); return r && r.m === 0 ? r : null;
};
function turnTo(h: number, tx: number, ty: number, x: number, y: number, rate: number, dt: number): number {
  if (Math.hypot(tx - x, ty - y) < 0.05) return h;
  let d = Math.atan2(ty - y, tx - x) - h; d = Math.atan2(Math.sin(d), Math.cos(d));
  return h + Math.max(-rate * dt, Math.min(rate * dt, d));
}
function faceHug(id: number, h: number, x: number, y: number): number {
  const q = partnerOf(id); if (!q) return h;
  const k = Math.min(1, (900 - ((posing.get(id) ?? 0) - nowMs)) / 250); return lerpAngle(h, Math.atan2(q.y - y, q.x - x), k * k * (3 - 2 * k));
}

// --- Coup de poing (T13) : portée courte, un coup par seconde ; la cible encaisse et recule d'un pas (ou tombe si je frappe en plein sprint
// depuis 0,4 s), puis se reprend ; elle ne peut pas être refrappée pendant PUNCH_IMMUNE_S (pas d'enchaînement sans fin à deux).
// Comme le choc de voiture : chaque téléphone déplace son propre corps ; le serveur valide portée, cadence et immunité, décide seul
// de la force du coup d'après la vitesse qu'il connaît du frappeur, et relaie à tous le geste.
const punchers = new Map<number, number>();         // identifiant → fin du drapeau « frappe » (le clip part sur le front montant)
const punched = new Map<number, number>();           // identifiant → fin du drapeau « encaisse »
const immuneUntil = new Map<number, number>();       // joueur → fin de son immunité (miroir local de la règle du serveur, pour viser)
const staggerUntil = new Map<number, number>();     // joueur → fin de son recul (miroir local : l'enchaînement d'une prise est permis sur quelqu'un qui recule)
let punchCd = 0, punchHeld = false, fastSince = 0;  // fastSince : depuis quand je sprinte sans interruption (ms), 0 sinon
const punchBtn = el('punch');
function onPunch(from: number, to: number, dx: number, dy: number, strong: boolean): void {
  punchers.set(from, nowMs + 250); immuneUntil.set(to, nowMs + PUNCH_IMMUNE_S * 1000); if (!strong) staggerUntil.set(to, nowMs + STAGGER_S * 1000);
  if (to === net.id) {                                                          // c'est moi : le serveur a validé, mon corps suit
    if (mode !== 'foot' || meBody.down > 0) return;
    meBody.immune = 0; punchPed(meBody, dx, dy, strong); if (!strong) punched.set(to, nowMs + 250); whack(1); shake = Math.max(shake, strong ? 0.8 : 0.35);
  } else if (to === DUMMY) { if (punchPed(dummyBody, dx, dy, strong)) { if (!strong) punched.set(to, nowMs + 250); whack(0.8); } }
  else {
    if (!strong) punched.set(to, nowMs + 250);
    if (from === net.id) { whack(1); shake = Math.max(shake, 0.25); }         // mon coup sur un autre joueur, confirmé par le serveur
    else { const r = remotes.find(q => q.id === from); if (r) whack(Math.max(0, 1 - Math.hypot(r.x - walker.x, r.y - walker.y) / 30)); }
  }
}
net.onPunch = onPunch;
function punch(): void {
  if (mode !== 'foot' || lulled() || nowMs < punchCd || !canPunch(meBody)) return;
  punchCd = nowMs + PUNCH_CD_MS; punchers.set(net.id, nowMs + 250);
  const strong = strongPunch(fastSince, nowMs);                                 // décision locale pour les promeneurs et le mannequin ; en ligne, c'est le serveur
  // Cible : promeneur ou joueur debout, pas en train d'encaisser, ni immunisé, ni en léthargie (personne au sol ou câlinée ne se fait frapper),
  // à portée, devant moi ; les promeneurs d'abord (ils sont locaux), puis les joueurs
  const tg = [...peds.map(pd => ({ x: pd.st.x, y: pd.st.y, up: canBePunched(pd) })), ...remotes.map(r => ({ x: r.x, y: r.y, up: r.m === 0 && r.tilt < 0.3 && (immuneUntil.get(r.id) ?? 0) <= nowMs && (hugged.get(r.id) ?? 0) <= nowMs }))];
  const k = pickPunchTarget(walker.x, walker.y, walker.h, tg);
  if (k < 0) { whack(0.25); return; }                                            // dans le vide : juste le geste
  const dx = tg[k].x - walker.x, dy = tg[k].y - walker.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  walker.h = wPrev.h = Math.atan2(uy, ux);                                     // je fais face à la cible
  if (k < peds.length) { punchPed(peds[k], ux, uy, strong); if (!strong) punched.set(-1000 - k, nowMs + 250); whack(1); shake = Math.max(shake, 0.25); }
  else { const id = remotes[k - peds.length].id; if (id === DUMMY) onPunch(net.id, DUMMY, ux, uy, strong); else sendPunch(id, ux, uy); }
}
punchBtn.addEventListener('click', punch);

// --- Prise (T14) : balayage sportif de très près (1,3 m, cône de ±50°), une prise toutes les 3 s. La cible tombe sur le dos et reste 3 s au sol ;
// celui qui balaie glisse au sol avec elle et se relève après 1,2 s ; la cible est ensuite immunisée 4 s aux coups et aux prises. Une prise sur
// quelqu'un qui recule d'un coup passe (enchaînement), pas sur quelqu'un au sol ni immunisé. Même relais que le coup : le serveur valide et diffuse,
// chaque téléphone couche son propre corps ; promeneurs et Mannequin sont locaux. Dans le vide : rien que le bouton (pas de glissade pour rien).
const takers = new Map<number, number>();           // identifiant → fin du drapeau « balaie » (le clip part sur le front montant)
let takeCd = 0, takeHeld = false;
const takeBtn = el('take');
function onTake(from: number, to: number, dx: number, dy: number): void {
  takers.set(from, nowMs + 250); immuneUntil.set(to, nowMs + (takedownUpS() + TAKEDOWN_IMMUNE_S) * 1000 + 200);   // même fenêtre que le serveur
  const vol = (id: number) => { const r = remotes.find(q => q.id === id); return r ? Math.max(0, 1 - Math.hypot(r.x - walker.x, r.y - walker.y) / 30) : 0.8; };
  if (from === net.id) { if (mode !== 'foot' || meBody.down > 0) return; takedownSelf(meBody, dx, dy); walker.h = wPrev.h = meBody.st.h; tumble(1); shake = Math.max(shake, 0.4); }
  if (to === net.id) { if (mode !== 'foot' || meBody.down > 0) return; meBody.immune = 0; takedownPed(meBody, dx, dy); tumble(1); shake = Math.max(shake, 0.7); }
  else if (to === DUMMY) { if (takedownPed(dummyBody, dx, dy) && from !== net.id) tumble(0.8); }
  else if (from !== net.id) tumble(vol(from));
}
net.onTake = onTake;
function takedown(): void {
  if (mode !== 'foot' || lulled() || nowMs < takeCd || !canTakedown(meBody)) return;
  takeCd = nowMs + TAKEDOWN_CD_MS;
  const tg = [...peds.map(pd => ({ x: pd.st.x, y: pd.st.y, up: canBeTaken(pd) })), ...remotes.map(r => ({ x: r.x, y: r.y, up: r.m === 0 && r.tilt < 0.3 && (hugged.get(r.id) ?? 0) <= nowMs && ((staggerUntil.get(r.id) ?? 0) > nowMs || (immuneUntil.get(r.id) ?? 0) <= nowMs) }))];
  const k = pickPunchTarget(walker.x, walker.y, walker.h, tg, TAKEDOWN_RANGE, TAKEDOWN_CONE_DEG);
  if (k < 0) { whack(0.2); takeCd = nowMs + 600; return; }
  const dx = tg[k].x - walker.x, dy = tg[k].y - walker.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  if (k < peds.length) { takedownPed(peds[k], ux, uy); onTake(net.id, -1000 - k, ux, uy); }
  else { const id = remotes[k - peds.length].id; if (id === DUMMY) onTake(net.id, DUMMY, ux, uy); else sendTake(id, ux, uy); }
}
takeBtn.addEventListener('click', takedown);

function syncNet(now: number): void {
  sweepHugs();
  if (!net.online) {
    stepBody(dummyBody, 1 / 60);
    dummy.x = dummyBody.st.x; dummy.y = dummyBody.st.y; dummy.tilt = dummyBody.tilt; dummy.z = dummyBody.z;
    // Cap du Mannequin (T16) : au sol, en recul ou balayé, celui de la simulation ; debout, il se tourne vers moi (vite pendant le câlin,
    // sinon posément si je suis à moins de 8 m), et la simulation reprend ce cap pour le prochain choc.
    if (dummyBody.down > 0 || dummyBody.stagger > 0 || dummyBody.lunge > 0) dummy.h = dummyBody.st.h;
    else { const q = partnerOf(DUMMY); if (q) { approach(DUMMY, dummyBody.st, q, 1 / 60); dummy.x = dummyBody.st.x; dummy.y = dummyBody.st.y; dummy.h = turnTo(dummy.h, q.x, q.y, dummy.x, dummy.y, HUG_TURN, 1 / 60); } else if (mode === 'foot' && Math.hypot(walker.x - dummy.x, walker.y - dummy.y) < 8) dummy.h = turnTo(dummy.h, walker.x, walker.y, dummy.x, dummy.y, 2, 1 / 60); dummyBody.st.h = dummy.h; }
  }
  remotes = net.online ? sampleRemotes(now) : [dummy];
  if (!net.online) {
    if (!net.roster.has(DUMMY)) net.roster.set(DUMMY, { name: 'Mannequin', color: 0xe07fa5, pf: 2 });
    // Le mannequin rend le câlin : on peut ainsi essayer la léthargie tout seul.
    if (dummyRevenge && now > dummyRevenge) { dummyRevenge = 0; if (mode === 'foot' && Math.hypot(walker.x - dummy.x, walker.y - dummy.y) < 3.5) onHug(DUMMY, net.id); }
  } else net.roster.delete(DUMMY);
  for (let i = 0; i < cars.length; i++) cars[i].remote = net.online && net.carOwner[i] !== -1 && net.carOwner[i] !== net.id && i !== driving;
  for (const r of remotes) {
    if (r.m === 1 && r.car >= 0 && r.car < cars.length && r.car !== driving) {
      const c = cars[r.car], s = c.s; c.remote = true;
      c.spin -= Math.hypot(r.x - s.x, r.y - s.y) / c.v.wheelR;
      s.x = c.px = r.x; s.y = c.py = r.y; s.h = c.ph = r.h; s.steer = r.steer; s.vx = s.vy = s.vf = s.slip = 0;
    }
  }
  if (!net.online) return;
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

function step(): void {
  obstacles.length = 0;
  for (const c of cars) obstacles.push(c.s);
  if (mode === 'foot') obstacles.push(walker);
  for (const r of remotes) if (r.m === 0) obstacles.push(r);
  stepTraffic(ai, obstacles, DT);
  if (net.online && net.aiS) for (let i = 0; i < AI_N && i < net.aiS.length; i++) {
    // En ligne, la circulation suit celle du serveur (correction douce de l'abscisse sur la voie)
    const L = laneLength(LANES[ai[i].lane]); let d = (net.aiS[i] - ai[i].s) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
    ai[i].s += Math.abs(d) > 30 ? d : d * 0.06;
  }
  const meS = mode === 'car' ? cars[driving].s : walker;
  for (let i = 0; i < AI_N; i++) if (ai[i].blocked > 2.2 && nowMs > honkAt[i]) {   // une voiture bloquée s'impatiente
    honkAt[i] = nowMs + 3500 + i * 150; honk(Math.max(0, 1 - Math.hypot(ai[i].st.x - meS.x, ai[i].st.y - meS.y) / 60), 0.9 + (i % 5) * 0.06);
  }
  avoid.length = 0; avoid.push({ x: meS.x, y: meS.y, fast: mode === 'car' && Math.abs(cars[driving].s.vf) > 2 });
  for (const r of remotes) avoid.push({ x: r.x, y: r.y, fast: r.m === 1 });
  stepPeds(peds, avoid, DT);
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
    for (const pd of peds) {
      if (pd.down > 0 || Math.abs(pd.st.x - ps.x) > 4 || Math.abs(pd.st.y - ps.y) > 4) continue;
      if (carVsCircle(ps, carCfg, pd.st.x, pd.st.y, 0.38, false) < 0) continue;
      if (speed > 1.6) { knockPed(pd, ps.vx, ps.vy); ps.vx *= 0.95; ps.vy *= 0.95; thud(Math.min(1, speed / 14)); shake = Math.max(shake, Math.min(0.7, speed / 25)); }
      else { const dx = pd.st.x - ps.x, dy = pd.st.y - ps.y, d = Math.hypot(dx, dy) || 1; pd.st.x += dx / d * 0.08; pd.st.y += dy / d * 0.08; }
    }
    // Mobilier : potelets et feux se couchent sous un vrai choc, sinon ils arrêtent la voiture
    for (let i = 0; i < world.props.length; i++) {
      const q = world.props[i]; if (q.down || Math.abs(q.x - ps.x) > 4 || Math.abs(q.y - ps.y) > 4) continue;
      const imp = carVsCircle(ps, carCfg, q.x, q.y, q.r, false); if (imp < 0) continue;
      if (speed > KNOCK_SPEED) { world.knockProp(i, ps.vx, ps.vy, nowMs); sendProp(i, ps.vx / speed, ps.vy / speed); const k = q.kind === 0 ? 0.93 : 0.86; ps.vx *= k; ps.vy *= k; thud(0.8); shake = Math.max(shake, 0.5); }
      else { carVsCircle(ps, carCfg, q.x, q.y, q.r, true); if (ps.hit > 1) thud(0.4); }
    }
    // Joueurs à pied (et mannequin) : le choc leur est transmis, ils sont projetés
    for (const r of remotes) {
      if (r.m !== 0 || r.tilt > 0.3 || Math.abs(r.x - ps.x) > 4 || Math.abs(r.y - ps.y) > 4) continue;
      if (carVsCircle(ps, carCfg, r.x, r.y, 0.4, speed <= 1.6) < 0 || speed <= 1.6 || nowMs < (hitAt.get(r.id) ?? 0)) continue;
      hitAt.set(r.id, nowMs + 900); ps.vx *= 0.94; ps.vy *= 0.94; thud(Math.min(1, speed / 14)); shake = Math.max(shake, 0.6);
      if (r.id === DUMMY) knockPed(dummyBody, ps.vx, ps.vy); else sendHit(r.id, ps.vx, ps.vy);
    }
    const slipping = Math.abs(ps.slip) > 3.2 || (readCarInput().handbrake && Math.abs(ps.vf) > 5);
    if (slipping) fx.skid(ps.x, ps.y, ps.h, Math.min(1, Math.abs(ps.slip) / 9 + 0.3), nowMs, c.v.axle, c.v.track);
    if (c.s.hit > 3) shake = Math.min(1, c.s.hit / 14);
    stepLap(lap, c.px, c.py, c.s.x, c.s.y, DT);
    if (lap.justFinished && lap.last !== null) sendLap(lap.last);
  } else {
    wPrev.x = walker.x; wPrev.y = walker.y; wPrev.h = walker.h;
    const st = readStick(), slow = lulled() ? 0.12 : 1;
    const fx = Math.cos(footYaw), fy = Math.sin(footYaw);
    if (stepBody(meBody, DT)) fastSince = 0;                                       // renversé, encaisse un coup ou balaie : plus de contrôle le temps de se reprendre
    else {
      // Câlin (T16, B20) : le stick ne compte plus pendant le geste ; les 0,3 premières secondes, je marche vers l'autre (plus loin si c'est moi
      // qui câline), puis je reste là ; et je me tourne vers lui
      const hp = partnerOf(net.id);
      if (hp && hugAge(net.id) < HUG_STEP_S) approach(net.id, walker, hp, DT);
      else stepWalker(walker, hp ? 0 : (fx * st.y + fy * st.x) * slow, hp ? 0 : (fy * st.y - fx * st.x) * slow, foot, allCarStates, DT);
      fastSince = trackSprint(fastSince, Math.hypot(walker.vx, walker.vy), nowMs);
      if (hp) walker.h = turnTo(walker.h, hp.x, hp.y, walker.x, walker.y, HUG_TURN, DT);
      // Rien ne se traverse : promeneurs (ils cèdent), autres joueurs et mobilier (c'est moi qui suis repoussé)
      for (const pd of peds) { const dx = pd.st.x - walker.x, dy = pd.st.y - walker.y, d = Math.hypot(dx, dy); if (pd.down === 0 && pd.sit < 2 && d < 0.8 && d > 0.01) { const o = (0.8 - d) / d; pd.st.x += dx * o * 0.7; pd.st.y += dy * o * 0.7; walker.x -= dx * o * 0.3; walker.y -= dy * o * 0.3; } }
      for (const r of remotes) { if (r.m !== 0 || (hp && r.id === hugPair.get(net.id))) continue; const dx = walker.x - r.x, dy = walker.y - r.y, d = Math.hypot(dx, dy); if (d < 0.8 && d > 0.01) { walker.x += dx * (0.8 - d) / d; walker.y += dy * (0.8 - d) / d; } }
      for (const q of world.props) { if (q.down) continue; const dx = walker.x - q.x, dy = walker.y - q.y, rr = 0.42 + q.r, d = Math.hypot(dx, dy); if (d < rr && d > 0.01) { walker.x += dx * (rr - d) / d; walker.y += dy * (rr - d) / d; } }
      // Percuté par une voiture de la circulation : projeté
      for (const a of ai) { if (a.v < 2.5) continue; const dx = walker.x - a.st.x, dy = walker.y - a.st.y; if (dx * dx + dy * dy < 3.2 && (dx * a.st.vx + dy * a.st.vy) > 0) { knockPed(meBody, a.st.vx, a.st.vy); thud(1); shake = 1; break; } }
    }
    nearPlayer = -1; let bestP = HUG_RANGE;
    for (const r of remotes) { if (r.m !== 0) continue; const d = Math.hypot(r.x - walker.x, r.y - walker.y); if (d < bestP) { bestP = d; nearPlayer = r.id; } }
    nearCar = -1; let best = 3.8;
    for (let i = 0; i < cars.length; i++) {
      if (!carFree(i)) continue;
      const d = Math.hypot(cars[i].s.x - walker.x, cars[i].s.y - walker.y); if (d < best) { best = d; nearCar = i; }
    }
  }
  // Pièces d'or
  if (coinDoneAt) { if (nowMs > coinDoneAt + 6000) { coinDoneAt = 0; coinCount = 0; coinGot.fill(false); COINS.forEach((_, i) => coins.show(i, true)); } }
  else { const me3 = mode === 'car' ? cars[driving].s : walker, reach = mode === 'car' ? 2.4 : 1.3;
    for (let i = 0; i < COINS.length; i++) { if (coinGot[i] || Math.abs(COINS[i][0] - me3.x) > reach || Math.abs(COINS[i][1] - me3.y) > reach) continue;
      coinGot[i] = true; coins.show(i, false); if (!coinCount++) coinT0 = nowMs;
      if (coinCount === COINS.length) { coinDoneAt = nowMs; const t = (nowMs - coinT0) / 1000; if (coinBest === null || t < coinBest) { coinBest = t; try { localStorage.setItem('obelisque.coins', String(t)); } catch { /* ignoré */ } } ding(true); } else ding(); } }
  const a = keyAction(); if (a && !actionHeld) { if (mode === 'foot') enterCar(); else exitCar(); } actionHeld = a;
  const pk = keyPunch(); if (pk && !punchHeld) punch(); punchHeld = pk;
  const tk = keyTake(); if (tk && !takeHeld) takedown(); takeHeld = tk;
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
// Fond statique (sol, terre-plein réel, fossés, refuges, esplanade, trottoirs, fermetures, fontaines, départ) dessiné une seule
// fois dans un canvas hors écran ; à chaque rafraîchissement, on ne redessine que la couche mobile (pièces, voitures, joueurs).
const mapCv = el('map') as HTMLCanvasElement, mc = mapCv.getContext('2d')!;
const mapK = mapCv.width / (WORLD.halfW * 2), mapX = (x: number) => (x + WORLD.halfW) * mapK, mapY = (y: number) => (WORLD.halfH - y) * mapK;
let mapBg: HTMLCanvasElement | null = null;
function mapPoly(c: CanvasRenderingContext2D, poly: readonly (readonly [number, number])[]): void {
  c.beginPath(); poly.forEach(([x, y], i) => i ? c.lineTo(mapX(x), mapY(y)) : c.moveTo(mapX(x), mapY(y))); c.closePath();
}
function buildMapBg(): HTMLCanvasElement {
  const W = mapCv.width, H = mapCv.height, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!, X = mapX, Y = mapY;
  c.fillStyle = 'rgba(42,34,51,0.8)'; c.beginPath(); c.roundRect(0, 0, W, H, 16); c.fill();
  c.save(); c.beginPath(); c.roundRect(0, 0, W, H, 16); c.clip();
  // Trottoirs du pourtour (au-delà des bordures relevées : promenade sud large, bande est le long des Tuileries) ; les quatre
  // ouvertures y sont découpées
  const hw = WORLD.halfW, hh = WORLD.halfH, o = 4 / mapK;   // o : déborde du cadre pour couvrir les coins arrondis
  c.fillStyle = 'rgba(236,220,186,0.18)';
  c.fillRect(X(-hw - o), Y(hh + o), (2 * hw + 2 * o) * mapK, (hh + o - EDGE.north) * mapK);
  c.fillRect(X(-hw - o), Y(EDGE.south), (2 * hw + 2 * o) * mapK, (EDGE.south + hh + o) * mapK);
  c.fillRect(X(EDGE.east), Y(hh + o), (hw + o - EDGE.east) * mapK, (2 * hh + 2 * o) * mapK);
  c.fillRect(X(-hw - o), Y(hh + o), (EDGE.west + hw + o) * mapK, (2 * hh + 2 * o) * mapK);
  c.fillStyle = 'rgba(42,34,51,0.8)';   // ouvertures : chaussée jusqu'à la fermeture
  c.fillRect(X(-EDGE.royaleHalf), Y(hh + o), 2 * EDGE.royaleHalf * mapK, (hh + o - EDGE.north) * mapK);
  c.fillRect(X(-EDGE.bridgeHalf), Y(EDGE.south), 2 * EDGE.bridgeHalf * mapK, (EDGE.south + hh + o) * mapK);
  c.fillRect(X(EDGE.east), Y(EDGE.gateHalf), (hw + o - EDGE.east) * mapK, 2 * EDGE.gateHalf * mapK);
  c.fillRect(X(-hw - o), Y(EDGE.avenueHalf), (EDGE.west + hw + o) * mapK, 2 * EDGE.avenueHalf * mapK);
  // Esplanade piétonne est (ton plus clair que la chaussée, plus sombre que les trottoirs), anciens fossés, refuges relevés
  c.fillStyle = 'rgba(236,220,186,0.28)'; mapPoly(c, PLAZA); c.fill();
  c.fillStyle = 'rgba(236,220,186,0.42)'; for (const b of BLOCKS) { mapPoly(c, b); c.fill(); }
  c.fillStyle = 'rgba(236,220,186,0.42)'; for (const b of ISLETS) { mapPoly(c, b); c.fill(); }
  // Terre-plein central : contour réel relevé
  c.fillStyle = 'rgba(236,220,186,0.85)'; mapPoly(c, OSM_ISLAND); c.fill();
  // Fermetures : bande fermée hachurée (de `from` au bord du monde) et trait de l'obstacle sur `line`
  const strips: [number, number, number, number, number, number, number, number][] = [   // [x0, y0, x1, y1 de la bande, puis trait lx0, ly0, lx1, ly1]
    [-EDGE.royaleHalf, CLOSURES.north.from, EDGE.royaleHalf, hh + o, -EDGE.royaleHalf, CLOSURES.north.line, EDGE.royaleHalf, CLOSURES.north.line],
    [-EDGE.bridgeHalf, -hh - o, EDGE.bridgeHalf, CLOSURES.south.from, -EDGE.bridgeHalf, CLOSURES.south.line, EDGE.bridgeHalf, CLOSURES.south.line],
    [CLOSURES.east.from, -EDGE.gateHalf, hw + o, EDGE.gateHalf, CLOSURES.east.line, -EDGE.gateHalf, CLOSURES.east.line, EDGE.gateHalf],
    [-hw - o, -EDGE.avenueHalf, CLOSURES.west.from, EDGE.avenueHalf, CLOSURES.west.line, -EDGE.avenueHalf, CLOSURES.west.line, EDGE.avenueHalf],
  ];
  for (const [x0, y0, x1, y1, lx0, ly0, lx1, ly1] of strips) {
    const px = Math.min(X(x0), X(x1)), py = Math.min(Y(y0), Y(y1)), pw = Math.abs(X(x1) - X(x0)), ph = Math.abs(Y(y1) - Y(y0));
    c.save(); c.beginPath(); c.rect(px, py, pw, ph); c.clip();
    c.fillStyle = 'rgba(255,196,60,0.22)'; c.fillRect(px, py, pw, ph);
    c.strokeStyle = 'rgba(255,196,60,0.75)'; c.lineWidth = 1.2; c.beginPath();
    for (let d = -ph; d < pw + ph; d += 5) { c.moveTo(px + d, py); c.lineTo(px + d + ph, py + ph); }
    c.stroke(); c.restore();
    c.strokeStyle = '#ffd23f'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(lx0), Y(ly0)); c.lineTo(X(lx1), Y(ly1)); c.stroke();
  }
  c.fillStyle = '#7fc4dc'; for (const s of STATICS) if (s.kind === 'circle' && s.tag === 'fountain') { c.beginPath(); c.arc(X(s.x), Y(s.y), Math.max(5, s.r * mapK), 0, 7); c.fill(); }
  c.fillStyle = '#f0bf4a'; c.fillRect(X(0) - 3.5, Y(0) - 3.5, 7, 7);
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(X(START_LINE.x0), Y(0)); c.lineTo(X(START_LINE.x1), Y(0)); c.stroke(); c.setLineDash([]);
  c.restore();
  return cv;
}
function mapCrown(x: number, y: number): void {   // couronne du chat au-dessus du marqueur
  mc.fillStyle = '#ffd23f'; mc.strokeStyle = '#2a2233'; mc.lineWidth = 1;
  mc.beginPath(); mc.moveTo(x - 5, y - 6); mc.lineTo(x - 5, y - 12); mc.lineTo(x - 2, y - 9); mc.lineTo(x, y - 13); mc.lineTo(x + 2, y - 9); mc.lineTo(x + 5, y - 12); mc.lineTo(x + 5, y - 6); mc.closePath(); mc.fill(); mc.stroke();
}
function drawMap(): void {
  const W = mapCv.width, H = mapCv.height, X = mapX, Y = mapY;
  mc.clearRect(0, 0, W, H);
  mc.drawImage(mapBg ??= buildMapBg(), 0, 0);
  mc.fillStyle = '#ffd23f'; COINS.forEach(([x, y], i) => { if (!coinGot[i]) { mc.beginPath(); mc.arc(X(x), Y(y), 3, 0, 7); mc.fill(); } });
  mc.fillStyle = 'rgba(210,214,222,0.8)'; for (const a of ai) mc.fillRect(X(a.st.x) - 2, Y(a.st.y) - 2, 4, 4);
  cars.forEach((c, i) => { if (i === driving) return; mc.fillStyle = '#' + CAR_SPAWNS[i][3].toString(16).padStart(6, '0'); mc.fillRect(X(c.s.x) - 4, Y(c.s.y) - 4, 8, 8); });
  for (const r of remotes) { mc.fillStyle = r.id === DUMMY ? '#ff9fbd' : '#7be08a'; mc.beginPath(); mc.arc(X(r.x), Y(r.y), 4.5, 0, 7); mc.fill(); if (net.it !== -1 && r.id === net.it) mapCrown(X(r.x), Y(r.y)); }
  const me2 = mode === 'car' ? cars[driving].s : walker, h = mode === 'car' ? me2.h : footYaw;
  mc.save(); mc.translate(X(me2.x), Y(me2.y)); mc.rotate(-h); mc.fillStyle = '#fff'; mc.strokeStyle = '#2a2233'; mc.lineWidth = 2;
  mc.beginPath(); mc.moveTo(10, 0); mc.lineTo(-7, 6.5); mc.lineTo(-3, 0); mc.lineTo(-7, -6.5); mc.closePath(); mc.fill(); mc.stroke(); mc.restore();
  if (net.it !== -1 && net.it === net.id) mapCrown(X(me2.x), Y(me2.y));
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
  body.classList.toggle('near', mode === 'foot' && nearCar >= 0 && !lulled());
  body.classList.toggle('canhug', mode === 'foot' && nearPlayer !== -1 && !lulled() && now >= hugCd && (hugged.get(nearPlayer) ?? 0) < now);
  body.classList.toggle('canpunch', mode === 'foot' && !lulled() && meBody.down === 0); punchBtn.classList.toggle('cd', now < punchCd || !canPunch(meBody)); takeBtn.classList.toggle('cd', now < takeCd || !canTakedown(meBody));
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
const hearts = Array.from({ length: 28 }, () => { const sp = buildHeart(); scene.add(sp); return { sp, t0: -1e9, x: 0, z: 0, ph: 0 }; });
let heartNext = 0, heartTick = 0;
function emitHearts(): void {
  if (nowMs < heartTick) return; heartTick = nowMs + 230;
  for (const [id, until] of hugged) {
    if (until <= nowMs) { hugged.delete(id); continue; }
    let x: number, y: number;
    if (id === net.id) { if (mode !== 'foot') continue; x = walker.x; y = walker.y; }
    else { const r = remotes.find(q => q.id === id); if (!r) continue; x = r.x; y = r.y; }
    const hrt = hearts[heartNext++ % hearts.length];
    hrt.t0 = nowMs; hrt.x = x + (Math.random() - 0.5) * 0.5; hrt.z = -y + (Math.random() - 0.5) * 0.5; hrt.ph = Math.random() * 6;
  }
}
function renderHearts(): void {
  emitHearts();
  for (const hrt of hearts) {
    const a = (nowMs - hrt.t0) / 1500;
    if (a < 0 || a >= 1) { hrt.sp.visible = false; continue; }
    hrt.sp.visible = true; hrt.sp.position.set(hrt.x + Math.sin(hrt.ph + a * 5) * 0.18, 2.6 + a * 1.5, hrt.z);
    const sc = 0.28 + a * 0.3; hrt.sp.scale.set(sc, sc, 1); hrt.sp.material.opacity = 1 - a * a;
  }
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
      const v = dt > 0 ? Math.hypot(r.x - rv.x, r.y - rv.y) / dt : 0, speed = v > 9 ? 0 : v;   // plus vite qu'un sprint : un saut (apparition, remise en place), pas une foulée
      rv.phase += speed * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (speed - 2.2) / 3)));
      people.pose(rv.slot, { x: r.x, y: r.y, h: faceHug(r.id, r.h, r.x, r.y), phase: rv.phase, speed: r.tilt > 0 ? 0 : speed, lift: r.z, tilt: r.tilt, hug: (posing.get(r.id) ?? 0) > nowMs, lull: (hugged.get(r.id) ?? 0) > nowMs, punch: (punchers.get(r.id) ?? 0) > nowMs, hit: (punched.get(r.id) ?? 0) > nowMs, take: (takers.get(r.id) ?? 0) > nowMs }, nowMs / 1000);
    } else people.hide(rv.slot);
    rv.x = r.x; rv.y = r.y;
    rv.label.position.set(r.x, onFoot ? 2.25 : 2.1, -r.y);
  }
}

function render(alpha: number, dt: number): void {
  const k = Math.min(1, dt * 8);
  for (const c of cars) {
    const s = c.s, x = c.px + (s.x - c.px) * alpha, y = c.py + (s.y - c.py) * alpha;
    c.v.root.position.set(x, 0, -y); c.v.root.rotation.y = lerpAngle(c.ph, s.h, alpha);
    // Effets cosmétiques : roulis en virage, tangage à l'accélération / au freinage
    c.roll += (THREE.MathUtils.clamp(s.vf * c.yawRate * 0.006 + s.slip * 0.012, -0.16, 0.16) - c.roll) * k;
    c.pitch += (THREE.MathUtils.clamp(c.accel * 0.0045, -0.07, 0.07) - c.pitch) * k;
    c.v.chassis.rotation.x = c.roll; c.v.chassis.rotation.z = c.pitch;
    for (const p of c.v.frontWheels) p.rotation.y = s.steer;
    c.spin -= s.vf * dt / c.v.wheelR; for (const w of c.v.wheels) w.rotation.z = c.spin;
  }
  fx.update(nowMs);
  cars.forEach((c, i) => carLights.set(i, c.v.root.position.x, -c.v.root.position.z, c.v.root.rotation.y));
  for (let i = 0; i < AI_N; i++) carLights.set(cars.length + i, ai[i].st.x, ai[i].st.y, ai[i].st.h);
  carLights.commit();
  phoneSlots.length = 0;
  for (let i = 0; i < PED_N; i++) { const p = peds[i]; if (i >= crowdShown) { people.hide(SLOT_PED + i); continue; } people.pose(SLOT_PED + i, { x: p.st.x, y: p.st.y, h: p.st.h, phase: p.phase, speed: p.amp, lift: p.z, tilt: p.tilt, hit: (punched.get(-1000 - i) ?? 0) > nowMs, ...pedExtras(p) }, nowMs / 1000);
    if (p.phone && p.sit === 0 && p.amp < 0.3 && p.down === 0 && p.stagger === 0 && p.talk === 0) phoneSlots.push(SLOT_PED + i); }
  if (mode === 'car') people.hide(SLOT_ME);
  renderRemotes(dt); renderHearts(); coins.update(nowMs / 1000);
  // Couronne du chat au-dessus du joueur concerné
  tagMarker.visible = net.it !== -1;
  if (tagMarker.visible) { const r = net.it === net.id ? (mode === 'car' ? cars[driving].s : walker) : remotes.find(q => q.id === net.it);
    if (r) tagMarker.position.set(r.x, 2.9 + Math.sin(nowMs / 300) * 0.08, -r.y); else tagMarker.visible = false; }
  const foc = mode === 'car' ? cars[driving].s : walker; world.update(nowMs / 1000, foc.x, foc.y);
  // La flotte est validée après le braquage, la rotation des roues et le recentrage du niveau de détail : une seule image suffit
  for (let i = 0; i < AI_N; i++) trafficVis.set(i, ai[i].st.x, ai[i].st.y, ai[i].st.h);
  trafficVis.commit();

  if (mode === 'car') {
    const c = cars[driving], s = c.s;
    const x = c.px + (s.x - c.px) * alpha, y = c.py + (s.y - c.py) * alpha, h = lerpAngle(c.ph, s.h, alpha);
    // Caméra de poursuite : suit le cap avec un léger retard, regarde devant la voiture
    camH = lerpAngle(camH, h - s.slip * 0.012, Math.min(1, dt * cam.stiffness));
    const sp = Math.min(1, Math.abs(s.vf) / carCfg.maxSpeed);
    const dist = cam.dist + sp * 1.6, cx = Math.cos(camH), cy = Math.sin(camH);
    shake *= Math.max(0, 1 - dt * 6);
    const sx = (Math.random() - 0.5) * shake * 0.5, sy = (Math.random() - 0.5) * shake * 0.4;
    camera.position.set(x - cx * dist + sx, cam.height + sy, -(y - cy * dist));
    tmp.set(x + Math.cos(h) * cam.lookAhead, 1.1, -(y + Math.sin(h) * cam.lookAhead));
    camera.lookAt(tmp);
    const fov = cam.fov + sp * sp * cam.fovBoost;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  } else {
    const x = wPrev.x + (walker.x - wPrev.x) * alpha, y = wPrev.y + (walker.y - wPrev.y) * alpha;
    const speed = Math.hypot(walker.vx, walker.vy);
    walkPhase += speed * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (speed - 2.2) / 3)));
    people.pose(SLOT_ME, { x, y, h: lerpAngle(wPrev.h, walker.h, alpha), phase: walkPhase, speed: meBody.down > 0 || meBody.lunge > 0 ? 0 : meBody.stagger > 0 ? meBody.amp : speed, lift: meBody.z, tilt: meBody.tilt, hug: (posing.get(net.id) ?? 0) > nowMs, lull: lulled(), punch: (punchers.get(net.id) ?? 0) > nowMs, hit: (punched.get(net.id) ?? 0) > nowMs, take: (takers.get(net.id) ?? 0) > nowMs }, nowMs / 1000);
    // Caméra : le pouce droit la fait tourner ; sinon elle se replace doucement derrière la marche
    footYaw -= look.dx * foot.lookSens; look.dx = 0;
    if (!look.active && speed > 1.5 && (posing.get(net.id) ?? 0) <= nowMs) {   // (pas pendant le câlin : le demi-tour ne secoue pas la caméra)
      let d = walker.h - footYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < 2.4) footYaw += d * Math.min(1, dt * foot.autoTurn);
    }
    const cx = Math.cos(footYaw), cy = Math.sin(footYaw);
    camera.position.set(x - cx * foot.camDist, foot.camHeight, -(y - cy * foot.camDist));
    tmp.set(x + cx * 2, 1.5, -(y + cy * 2)); camera.lookAt(tmp);
    if (Math.abs(camera.fov - cam.fov) > 0.05) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  }
  let top = SLOT_ME; for (const rv of remoteVisuals.values()) if (rv.slot > top) top = rv.slot;
  void top; people.commit(camera); phones.update(people, phoneSlots);
  renderer.render(scene, camera);
}

// --- Résolution dynamique : on baisse la finesse plutôt que de perdre en fluidité ---
let frames = 0, fpsT = 0, lowStreak = 0, shadowsOn = true, groundRich = true, crowdShown = PED_N;
function perf(now: number): void {
  frames++;
  if (now - fpsT < 1000) return;
  const fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now;
  fpsEl.textContent = `${Math.round(fps)} i/s · ${renderer.info.render.calls} dc · x${pixelRatio.toFixed(2)}`;
  lowStreak = fps < 50 ? lowStreak + 1 : 0;
  if (lowStreak >= 2 && pixelRatio > PR_MIN) {
    pixelRatio = Math.max(PR_MIN, pixelRatio - 0.125); renderer.setPixelRatio(pixelRatio); resize(); lowStreak = 0;
  } else if (lowStreak >= 3 && shadowsOn) { shadowsOn = false; world.setShadows(false); lowStreak = 0; }                 // puis plus d'ombre dynamique
  else if (lowStreak >= 3 && groundRich) { groundRich = false; world.setGroundDetail(false); lowStreak = 0; }          // puis le sol sans relief (3 lectures par pixel au lieu de 6)
  else if (lowStreak >= 3 && crowdShown > 12) { crowdShown = 12; lowStreak = 0; }                                    // dernier recours : une foule plus clairsemée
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
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (started) {
    advance(now, dt);
    if (mode === 'car') { const s = cars[driving].s; updateAudio(s.vf, readCarInput().throttle, s.slip); } else updateAudio(0, 0, 0, false);
    const fs = mode === 'car' ? cars[driving].s : walker; updateAmbience(Math.min(Math.hypot(fs.x, fs.y - 52), Math.hypot(fs.x, fs.y + 52)));
    hud(now);
  }
  render(started ? acc / DT : 1, dt);
  perf(now);
}

function begin(name: string): void {
  me.name = name.trim().slice(0, 14) || `Pilote-${Math.floor(100 + Math.random() * 900)}`;
  try { localStorage.setItem('obelisque.name', me.name); } catch { /* ignoré */ }
  started = true; el('start').style.display = 'none';
  connect(() => ({ name: me.name, color: me.color, pf: myProfile }));
}

initInput(); initTuning();
const nameEl = el('name') as HTMLInputElement;
try { nameEl.value = localStorage.getItem('obelisque.name') ?? ''; } catch { /* ignoré */ }
el('go').addEventListener('click', () => { unlockAudio(); nameEl.blur(); begin(nameEl.value); });
document.addEventListener('visibilitychange', () => { if (document.hidden) muteAudio(); else last = performance.now(); });
canvas.addEventListener('webglcontextlost', e => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => location.reload());

let testClock: number | null = null;
const T_READY = performance.now();
(window as unknown as Record<string, unknown>).__timing = () => ({ module: T_MODULE, scene: T_SCENE, people: T_PEOPLE, ready: T_READY, textures: T_TEX });   // mesure du démarrage (test/shots.mjs)
if (TEST) {
  // Mode test : pas de boucle ; les tests pilotent la simulation et demandent des images.
  (window as unknown as Record<string, unknown>).__game = {
    cars: carStates, walker, lap, net, mode: () => mode, near: () => nearCar, driving: () => driving, remotes: () => remotes,
    begin: (name: string, color?: number) => { if (color !== undefined) { me.color = color; people.look(SLOT_ME, myProfile, color); } begin(name); },
    setProfile: (pf: number) => { myProfile = pf; people.look(SLOT_ME, pf, me.color); }, people,
    // Avance le jeu de n pas de simulation, réseau compris.
    run: (n: number) => { for (let i = 0; i < n; i++) { acc = 0; advance(performance.now(), DT); } },
    step: (n: number) => { for (let i = 0; i < n; i++) step(); },
    // Horloge des tests : une fois fixée (ms), les états pilotés par le temps réel (geste du câlin, relevé, léthargie) se capturent de façon reproductible ; null rend l'horloge réelle.
    clock: (ms: number | null) => { testClock = ms; },
    render: () => { nowMs = testClock ?? performance.now(); syncNet(nowMs); if (mode === 'car') camH = cars[driving].s.h; render(1, 1 / 60); hudTick = 2; hud(nowMs); drawMap(); return renderer.info.render; },
    ai, fx, peds, world, meBody, dummyBody, dummy, scene,
    // Sol léger (repli de fluidité) : sans cartes de normales, pour capturer les deux chemins du shader
    groundDetail: (rich: boolean) => { groundRich = rich; world.setGroundDetail(rich); },
    shot: (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov = 35) => { camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); world.update(nowMs / 1000, tx, -tz); people.commit(camera); renderer.render(scene, camera); },
    setCar: (i: number, o: Partial<CarState>) => Object.assign(cars[i].s, o),
    setWalker: (o: object, yaw?: number) => { Object.assign(walker, o); Object.assign(wPrev, { x: walker.x, y: walker.y, h: walker.h }); if (yaw !== undefined) footYaw = yaw; },
    enter: enterCar, exit: exitCar, send: netSend, raw: sendRaw, hug, onHug, resetHug, nearPlayer: () => nearPlayer, lulled, hugged, punch, onPunch, punchers, punched, takedown, onTake, takers,
  };
  el('start').style.display = 'none'; started = true;
  render(1, 1 / 60);
} else requestAnimationFrame(frame);
