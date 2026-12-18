import * as THREE from 'three';
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R, carVsCircle, collideCars, IDLE_INPUT, makeCar, stepCar, type CarState } from '@shared/car';
import { duoFits } from '@shared/duo';
import { fmtTime, makeLap, stepLap } from '@shared/lap';
import { AI_CARS, CAR_SPAWNS, COINS, DUO_MAX_MS, HUG_MS, HUG_RANGE, INTERP_MS, PLAYER_COLORS, KICK_CD_MS, KICK_CONE, KICK_EASE_MS, KICK_HIT_MS, KICK_MAX_GAP, KICK_MIN_GAP, KICK_PUNCH_GAP_MS, KICK_LEN_MS, KICK_PUSH, KICK_RANGE, KICK_REACH, KICK_STUN_S, PUNCH_CD_MS, PUNCH_HIT_MS, PUNCH_LOCK_MS, PUNCH_RANGE, PUNCH_REACH, SEND_HZ, STUN_S, TAKE_CD_MS, TAKE_DOWN_S, TAKE_HIT_MS, TAKE_LOCK_MS, TAKE_MISS_CD_MS, TAKE_RANGE, TAKE_REACH, CHOKE_S, CHOKE_WAIT_S, spawnPoint } from '@shared/proto';
import { makeWalker, sightBlocked, stepWalker, WALKER_R, type WalkerState } from '@shared/walker';
import { makeTraffic, stepTraffic, type Obstacle } from '@shared/traffic';
import { GETUP_HOLD, GETUP_RATE, holdPed, knockPed, makeBody, makePeds, staggerPed, stepKnocked, stepPeds, stepStun, takedownPed, type Ped } from '@shared/peds';
import { KNOCK_SPEED, laneLength, LANES } from '@shared/world';
import { buildEffects } from './effects';
import { BLOCKS, ISLAND, PLAZA, START_LINE, STATICS, WORLD } from '@shared/world';
import { buildHeart, buildLabel, blobTex, buildCoins, buildTagMarker, buildScene } from './scene';
import { buildFleet } from './cars';
import { ACT_DOWN, ACT_DUO_A, ACT_DUO_B, ACT_HIT, ACT_KICK, ACT_PUNCH_R, ACT_TAKE, PRISE, buildPeople, type Pose } from './people';
import { initInput, keyAction, keyKick, keyPunch, keyTake, look, readCarInput, readStick, releaseAll, setTouchStick, tapButton } from './input';
import { cam, car as carCfg, foot, initTuning } from './tuning';
import { ding, honk, slap, thud, muteAudio, unlockAudio, updateAmbience, updateAudio } from './audio';
import { claim, connect, net, sampleRemotes, sendHit, sendHug, sendKick, sendProp, sendPunch, sendTake, sendDuo, sendChoke, sendDuoEnd, sendLap, sendRelease, sendState, type Remote } from './net';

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
interface CarEntity { s: CarState; px: number; py: number; ph: number; roll: number; pitch: number; spin: number; yawRate: number; accel: number; remote: boolean; touched: number }
const cars: CarEntity[] = CAR_SPAWNS.map(([x, y, h]) => {
  return { s: makeCar(x, y, h), px: x, py: y, ph: h, roll: 0, pitch: 0, spin: 0, yawRate: 0, accel: 0, remote: false, touched: 0 };
});
const carStates = cars.map(c => c.s);
// Circulation automatique (locale à chaque téléphone pour l'instant) et effets de dérapage
const AI_N = AI_CARS, ai = makeTraffic(AI_N), fx = buildEffects(scene);
const allCarStates = [...carStates, ...ai.map(c => c.st)];
const obstacles: Obstacle[] = [], aiTmp = makeCar(0, 0, 0);
// Tous les humains passent par le même rendu instancié
const PED_N = 36, SLOT_PED = 0, SLOT_ME = PED_N, SLOT_REMOTE = PED_N + 1, SLOT_MAX = PED_N + 14;   // promeneurs d'abord, puis moi, puis les autres
const people = buildPeople(scene, SLOT_MAX, blobTex());
// Promeneurs d'ambiance (locaux à chaque téléphone)
const peds = makePeds(PED_N), SHIRTS = [0xd9d4c8, 0x2b3a55, 0x8c2f2a, 0x3e5c46, 0xc9a24a, 0x6a6f7a, 0x1f2126, 0xa8c0d6, 0x2f7f86, 0x54406a, 0xe8e2d2, 0x7a8f4a, 0xb0485a];
for (let i = 0; i < PED_N; i++) people.look(SLOT_PED + i, (i * 7 + 3) % 10, SHIRTS[(i * 5) % SHIRTS.length]);
const avoid: { x: number; y: number; fast: boolean }[] = [];
const honkAt = new Float64Array(AI_N);
// Les deux modèles de voitures alternent ; la circulation porte des teintes de série.
const AI_PAINT = [0xdfe1e3, 0x1f2226, 0x8b9096, 0x27406b, 0x7d1c22, 0xcfc9b8, 0x39463f, 0x4e535a, 0xb9bdc3, 0x5a6d7c, 0x8a3a24, 0x2e2f33];
const fleet = buildFleet(scene, [...CAR_SPAWNS.map((c, i) => ({ model: i % 2, color: c[3] })), ...ai.map((_, i) => ({ model: (i * 7 + 1) % 3 ? 1 : 0, color: AI_PAINT[i % AI_PAINT.length] }))]);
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
let myProfile = Math.floor(Math.random() * 10);
people.look(SLOT_ME, myProfile, me.color);
const lap = makeLap();
// Corps « renversables » : moi et le mannequin (les autres joueurs se projettent eux-mêmes et diffusent leur pose)
const meBody = makeBody(walker);

let mode: 'foot' | 'car' = 'foot', driving = -1, nearCar = -1, entering = false;
let started = false, acc = 0, last = 0, nowMs = 0, sendAcc = 0, spawnedOnline = false, needReclaim = false;
let camH = 0, footYaw = sh0, shake = 0, walkPhase = 0, actionHeld = false, punchHeld = false, takeHeld = false, kickHeld = false;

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
  if (duo || lunge) return;
  if (mode !== 'foot' || nearCar < 0 || entering || lulled() || meBody.down > 0 || meBody.stun || nowMs < punchUntil) return;
  const i = nearCar; entering = true;
  sendState(myState());
  void claim(i).then(ok => {
    entering = false;
    if (!ok || mode !== 'foot') return;
    if (meBody.down > 0) { sendRelease(i, cars[i].s.x, cars[i].s.y, cars[i].s.h); return; }   // renversé ou plaqué entre-temps : je ne monte pas, la voiture est rendue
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
let nearPlayer = -1, streetOn = false, hugCd = 0, lullFrom = '', dummyRevenge = 0;
// Pendant le geste (HUG_POSE_MS), les deux se tournent l'un vers l'autre et l'auteur fait un pas jusqu'à portée de bras : hugWith = l'autre, hugLead = c'est moi qui câline
const STREET_IN = 1.45, STREET_OUT = 1.75;   // distance d'apparition et de disparition des boutons d'actions de rue (le poing porte à 1,3 m, le plaquage à 1,5 m, le câlin à 2,3 m)
const HUG_POSE_MS = 900, HUG_TURN_MS = 250, HUG_REACH = 0.85;   // les bras ne s'ouvrent qu'après HUG_TURN_MS, une fois les corps tournés
const hugging = (id: number) => { const end = posing.get(id) ?? 0; return end > nowMs && nowMs > end - HUG_POSE_MS; };
let hugWith = -1, hugUntil = 0, hugLead = false, dummyHug = 0;
const lulled = () => (hugged.get(net.id) ?? 0) > nowMs;
function onHug(from: number, to: number): void {
  if (to === NOBODY) { posing.set(from, nowMs + HUG_TURN_MS + HUG_POSE_MS); return; }   // câlin à un promeneur d'un autre téléphone : on ne voit que le geste
  if (to <= PED_CODE) { const p = peds[PED_CODE - to]; if (p && !holdPed(p, from === net.id ? walker.x : (remotes.find(r => r.id === from)?.x ?? p.st.x), from === net.id ? walker.y : (remotes.find(r => r.id === from)?.y ?? p.st.y), (HUG_MS + 300) / 1000)) return; }
  hugged.set(to, nowMs + HUG_MS); posing.set(from, nowMs + HUG_TURN_MS + HUG_POSE_MS); posing.set(to, nowMs + HUG_TURN_MS + HUG_POSE_MS);
  if (from === net.id || to === net.id) { hugWith = from === net.id ? to : from; hugLead = from === net.id; hugUntil = nowMs + HUG_TURN_MS + HUG_POSE_MS - 200; }
  if (from === DUMMY || to === DUMMY) dummyHug = nowMs + HUG_TURN_MS + HUG_POSE_MS;
  if (to === net.id) { lullFrom = net.roster.get(from)?.name ?? 'Mannequin'; releaseAll(); }
}
net.onHug = onHug;
function hug(): void {
  if (duo || lunge) return;
  if (mode !== 'foot' || lulled() || nowMs < hugCd || meBody.down > 0 || meBody.stun || nowMs < punchUntil) return;
  const to = aim(HUG_RANGE, true, false);   // n'importe qui debout à portée, de tous côtés, sans obstacle entre nous (pas de câlin à quelqu'un à terre ni déjà câliné)
  if (to === NOBODY) return;
  hugCd = nowMs + 8000;
  if (to === DUMMY) { onHug(net.id, DUMMY); dummyRevenge = nowMs + HUG_MS + 1000; }
  else if (to <= PED_CODE) { hugWithPed(to); } else sendHug(to);
}
// Promeneur : simulé sur ce téléphone (chaque téléphone a sa foule). Il s'arrête, me serre en retour, puis repart ; les autres joueurs ne voient que mon geste.
function hugWithPed(code: number): void { onHug(net.id, code); if (net.online) sendHug(NOBODY); }
el('hug').addEventListener('click', hug);

// --- Coup de poing : un geste bref, la cible titube d'un pas et se remet (personne n'est blessé ni ne tombe) ---
// Cibles : un autre joueur (son identifiant), le mannequin, ou un promeneur (PED_CODE - son rang). Chaque téléphone joue les gestes ;
// seule la personne touchée se déplace elle-même (promeneurs et mannequin sont locaux, un joueur diffuse sa position).
const NOBODY = -1, PED_CODE = -1000;
const acts = new Map<number, { kind: number; t0: number }>();   // joueur ou mannequin → geste en cours (ACT_*) et instant de départ
const pedHitAt = new Float64Array(PED_N).fill(-1e9);            // promeneurs : instant du dernier coup encaissé
const pedAct = new Uint8Array(PED_N).fill(ACT_HIT);              // promeneurs : ce qu'ils ont encaissé (ACT_HIT ou ACT_DOWN)
const blows: { at: number; from: number; to: number; take?: boolean; kick?: boolean }[] = [];   // coups et plaquages partis, en attente de l'instant du contact
// punchUntil, punchAt, punchTo, reach : le geste en cours, coup de poing ou plaquage (fin du blocage, instant du contact, cible, distance de contact)
let punchCd = 0, punchUntil = 0, punchAt = 0, punchTo = NOBODY, punchSide = 0, reach = PUNCH_REACH, dummyPunch = 0, dummyKick = false, dummyLunge = 0, dummyReach = PUNCH_REACH;
// Coup de pied : kickCd (délai), kickUntil (fin du geste), kickEase (fin du recalage à KICK_REACH ; ensuite l'auteur ne bouge plus : la jambe d'appui est plantée)
let kickCd = 0, kickUntil = 0, kickEase = 0;
const actOf = (id: number) => acts.get(id)?.kind ?? 0, actT = (id: number) => (nowMs - (acts.get(id)?.t0 ?? 0)) / 1000;
// Où se tient une personne (moi, un autre joueur à pied, le mannequin ou un promeneur) ; undefined si elle n'est pas debout à pied
function standing(code: number): { x: number; y: number; h: number; vx?: number; vy?: number } | undefined {
  if (duoFor(code)) return undefined;   // les deux personnes d'une prise au sol, la mienne ou celle d'autres joueurs, sont intouchables (poing, pied, plaquage, riposte du mannequin)
  if (code === net.id) return mode === 'foot' && meBody.down === 0 ? walker : undefined;
  if (code <= PED_CODE) { const p = peds[PED_CODE - code]; return p && p.down === 0 && p.tilt === 0 ? p.st : undefined; }
  const r = remotes.find(q => q.id === code); return r && r.m === 0 && r.tilt < 0.3 ? r : undefined;
}
// Repousse un corps hors d'un cercle (centre, distance minimale)
function pushOut(s: { x: number; y: number }, cx: number, cy: number, rr: number): void { const dx = s.x - cx, dy = s.y - cy, d = Math.hypot(dx, dy); if (d < rr && d > 0.01) { s.x += dx * (rr - d) / d; s.y += dy * (rr - d) / d; } }
// Mobilier encore debout (potelets, feux) : solide pour toute personne à pied
function clearProps(s: { x: number; y: number }): void { for (const q of world.props) if (!q.down) pushOut(s, q.x, q.y, 0.42 + q.r); }
// Pas vers la cible pendant l'armé : la personne se tourne vers elle et s'en approche jusqu'à portée de main pour l'instant du contact.
// Le déplacement passe par stepWalker (décor et voitures l'arrêtent) ; t.vx, t.vy : vitesse de la cible si elle est connue (promeneur), pour viser où elle sera.
function stepIn(s: WalkerState, t: { x: number; y: number; vx?: number; vy?: number }, until: number, dt: number, to: number): void {
  const left = Math.max(dt, (until - nowMs) / 1000), dx = t.x + (t.vx ?? 0) * left - s.x, dy = t.y + (t.vy ?? 0) * left - s.y, d = Math.hypot(dx, dy) || 1, gap = d - to;
  const v = gap > 0.02 ? Math.min(foot.speed, gap / left) : 0;
  s.vx = dx / d * v; s.vy = dy / d * v; stepWalker(s, s.vx / foot.speed, s.vy / foot.speed, foot, allCarStates, dt);
  s.h = lerpAngle(s.h, Math.atan2(t.y - s.y, t.x - s.x), Math.min(1, 22 * dt));
}
// Coup de pied : recalage à KICK_REACH sur l'axe vers la cible, en avant comme en arrière (6 m/s au plus, sur KICK_EASE_MS). Le déplacement passe par stepWalker
// (décor, voitures et bord de la carte l'arrêtent) mais la vitesse est remise à zéro à chaque pas : pas de glissade après le recalage, et le regard reste sur la cible
// (stepWalker tournerait le corps vers sa vitesse, donc dos à la cible quand on recule). ease faux : l'auteur ne bouge plus (jambe d'appui plantée), il suit juste la cible du regard.
const KICK_EASE_V = 6;
function kickStep(s: WalkerState, t: { x: number; y: number; vx?: number; vy?: number }, left: number, dt: number, ease: boolean): void {
  const h0 = s.h; left = Math.max(dt, left);
  if (ease) {
    const dx = t.x + (t.vx ?? 0) * left - s.x, dy = t.y + (t.vy ?? 0) * left - s.y, d = Math.hypot(dx, dy) || 1, v = Math.max(-KICK_EASE_V, Math.min(KICK_EASE_V, (d - KICK_REACH) / left));
    s.vx = dx / d * v; s.vy = dy / d * v; stepWalker(s, s.vx / foot.speed, s.vy / foot.speed, foot, allCarStates, dt);
  } else stepWalker(s, 0, 0, foot, allCarStates, dt);
  s.vx = 0; s.vy = 0; s.h = lerpAngle(h0, Math.atan2(t.y - s.y, t.x - s.x), Math.min(1, 30 * dt));
}
// Le recalage est-il possible ? Répété à blanc sur une copie : adossé à un mur ou à une voiture on ne peut pas reculer, un obstacle peut aussi arrêter l'avance.
function kickFeasible(t: { x: number; y: number; vx?: number; vy?: number }): boolean {
  const s = makeWalker(walker.x, walker.y, walker.h);
  for (let left = KICK_EASE_MS / 1000; left > 1e-6; left -= DT) kickStep(s, t, left, DT, true);
  const g = Math.hypot(t.x - s.x, t.y - s.y); return g >= KICK_MIN_GAP && g <= KICK_MAX_GAP;
}
// Ligne de vue : ni décor fixe, ni voiture entre deux personnes
function inSight(x0: number, y0: number, x1: number, y1: number): boolean {
  if (sightBlocked(x0, y0, x1, y1)) return false;
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-9;
  for (const c of allCarStates) { if (Math.abs(c.x - x0) > 6 || Math.abs(c.y - y0) > 6) continue; const ch = Math.cos(c.h), sh = Math.sin(c.h);
    for (const o of [CAR_CIRCLE_OFF, 0, -CAR_CIRCLE_OFF]) { const px = c.x + ch * o, py = c.y + sh * o, k = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2)); if (Math.hypot(x0 + dx * k - px, y0 + dy * k - py) < CAR_CIRCLE_R - 0.25) return false; } }
  return true;
}
// Cible d'un geste : la personne debout la plus proche à moins de `range`, devant moi (ou tout contre moi) si front, sans obstacle entre nous.
// awake : sans les joueurs en léthargie (on ne plaque pas quelqu'un qu'on vient de câliner) ; un promeneur câliné est toujours écarté.
// Sans allocation (appelée à chaque image pour les boutons) ; aimD : distance de la cible trouvée.
let aimBest = 0, aimTo = NOBODY, aimD = 0, aimCx = 0, aimCy = 0, aimFront = true;
function aimSee(x: number, y: number, code: number): void {
  const dx = x - walker.x, dy = y - walker.y, d = Math.hypot(dx, dy);
  if (d < aimBest && (!aimFront || d < 0.95 || dx * aimCx + dy * aimCy > d * 0.3) && inSight(walker.x, walker.y, x, y)) { aimBest = d; aimTo = code; }
}
function aim(range: number, awake = false, front = true): number {
  aimBest = range; aimTo = NOBODY; aimFront = front; aimCx = Math.cos(walker.h); aimCy = Math.sin(walker.h);
  for (let i = 0; i < remotes.length; i++) { const r = remotes[i]; if (r.m === 0 && r.tilt < 0.3 && !duoFor(r.id) && !(awake && (hugged.get(r.id) ?? 0) > nowMs)) aimSee(r.x, r.y, r.id); }
  for (let i = 0; i < crowdShown; i++) { const p = peds[i]; if (p.down === 0 && p.tilt === 0 && !p.stun && !((p.hold ?? 0) > 0)) aimSee(p.st.x, p.st.y, PED_CODE - i); }
  aimD = aimBest; return aimTo;
}
function punch(): void {
  if (duo || lunge || mode !== 'foot' || entering || lulled() || nowMs < punchCd || meBody.down > 0 || meBody.stun) return;
  const to = aim(PUNCH_RANGE);
  punchCd = nowMs + PUNCH_CD_MS; punchUntil = nowMs + PUNCH_LOCK_MS; punchAt = nowMs + PUNCH_HIT_MS; punchTo = to; reach = PUNCH_REACH; punchSide ^= 1;
  acts.set(net.id, { kind: ACT_PUNCH_R + punchSide, t0: nowMs });
  // Un autre joueur : le serveur valide le coup et le relaie à tous. Promeneur ou mannequin : c'est local, les autres ne voient que le geste.
  const player = net.online && to >= 0;
  if (net.online) sendPunch(player ? to : NOBODY, punchSide);
  if (!player && to !== NOBODY) blows.push({ at: punchAt, from: net.id, to });
}
net.onPunch = (from, to, k) => {
  // Les autres joueurs sont affichés avec INTERP_MS de retard : leur geste aussi, pour qu'il tombe juste avec leur pas en avant.
  if (from !== net.id) acts.set(from, { kind: ACT_PUNCH_R + (k ? 1 : 0), t0: nowMs + INTERP_MS });
  if (to !== NOBODY) blows.push({ at: from === net.id ? Math.max(nowMs, punchAt) : nowMs + INTERP_MS + PUNCH_HIT_MS, from, to });
};
// --- Plaquage : je me fends et pousse la cible des deux mains ; elle part à la renverse, reste TAKE_DOWN_S au sol puis se relève (personne n'est blessé) ---
// Même relais et mêmes cibles que le coup de poing. Le Mannequin, hors ligne, plaque en retour une fois relevé.
let takeCd = 0, dummyTake = 0;
function takedown(): void {
  if (duo) {   // au sol : la seconde pression lance l'étranglement (seul l'attaquant) ; trop tôt (avant 0,8 s), elle est gardée et prend effet à la pose de contrôle, hors ligne
    if (duo.from !== net.id) return;
    if (net.online) { if (chokeOpen(duo)) { duo.asked = true; sendChoke(); } return; }   // en ligne : le serveur relaie, la prise de chacun (la mienne aussi) démarre à l'heure relayée
    if (duo.press < 0 && (nowMs - duo.t0) / 1000 < DUO_CTRL + CHOKE_WAIT_S) duo.press = nowMs; return;
  }
  if (mode !== 'foot' || entering || lulled() || nowMs < takeCd || nowMs < punchUntil || meBody.down > 0 || meBody.stun) return;
  const to = aim(TAKE_RANGE, true);
  // Hors ligne, sur le Mannequin ou un promeneur : prise au sol à deux (T18) ; refusée (délai court) s'il n'y a pas la place d'aller au sol
  if (!net.online) {
    if (to === NOBODY) { takeCd = nowMs + 400; return; }   // personne à saisir : rien à voir, le bouton se grise un instant
    const ok = duoStart(to); takeCd = nowMs + (ok ? TAKE_CD_MS : 400); if (ok) { punchUntil = 0; punchTo = NOBODY; } return;   // pas la place d'aller au sol : refus bref, comme le coup de pied
  }
  // En ligne, sur un autre joueur : prise au sol à deux, demandée au serveur ; rien ne se joue avant sa réponse (refus : « duono », le bouton se grise 0,4 s)
  if (net.online && to >= 0) { takeCd = nowMs + 1500; if (!duoRequest(to)) takeCd = nowMs + 400; return; }
  // Promeneur ou geste dans le vide en ligne : la poussée d'avant (chaque téléphone simule sa foule)
  takeCd = nowMs + (to === NOBODY ? TAKE_MISS_CD_MS : TAKE_CD_MS); punchCd = Math.max(punchCd, nowMs + TAKE_LOCK_MS);
  punchUntil = nowMs + TAKE_LOCK_MS; punchAt = nowMs + TAKE_HIT_MS; punchTo = to; reach = TAKE_REACH;
  acts.set(net.id, { kind: ACT_TAKE, t0: nowMs });
  if (net.online) sendTake();
  if (to !== NOBODY) blows.push({ at: punchAt, from: net.id, to, take: true });
}
net.onTake = (from) => { if (from !== net.id) acts.set(from, { kind: ACT_TAKE, t0: nowMs + INTERP_MS }); };   // geste d'un autre joueur (promeneur ou vide) : les autres téléphones ne voient que le geste
net.onDuoNo = () => { takeCd = Math.min(takeCd, nowMs + 400); lungeFail(); };
// Coupure ou nouvelle connexion (le serveur a pu redémarrer : identifiants réattribués) : toute séquence en cours se termine proprement, chacun debout
net.onReset = () => { duosAll.length = 0; duo = null; lungeDone(); punchUntil = 0; meBody.down = 0; meBody.stun = 0; takeCd = Math.max(takeCd, nowMs + 1000); };
// Direction de la chute : à l'opposé de l'auteur ; s'il n'y a pas la place de s'allonger par là (mur, voiture, mobilier), le côté libre le plus proche,
// jamais vers l'auteur. Troisième valeur : false s'il n'y a de place nulle part (elle tombe alors sur place).
const FALL_TRY = [0, 0.8, -0.8, 1.6, -1.6];
function fallDir(x: number, y: number, fromX: number, fromY: number): [number, number, boolean] {
  const a0 = Math.atan2(y - fromY, x - fromX);
  for (const da of FALL_TRY) {
    const c = Math.cos(a0 + da), s = Math.sin(a0 + da), ex = x + c * 2.2, ey = y + s * 2.2;
    if (Math.abs(ex) > WORLD.halfW - 0.5 || Math.abs(ey) > WORLD.halfH - 0.5 || !inSight(x, y, ex, ey)) continue;
    if (world.props.some(q => !q.down && Math.hypot(q.x - (x + c * 1.1), q.y - (y + s * 1.1)) < 1.1 + q.r && Math.abs((q.x - x) * s - (q.y - y) * c) < 0.4 + q.r && (q.x - x) * c + (q.y - y) * s > 0)) continue;
    return [c, s, true];
  }
  return [Math.cos(a0), Math.sin(a0), false];
}
// Une personne à terre est solide : trois cercles le long du corps allongé (tête derrière le repère, jambes devant) repoussent qui marche dessus
function clearLying(s: { x: number; y: number }, x: number, y: number, h: number): void { const c = Math.cos(h), sn = Math.sin(h); for (const o of [-0.75, -0.15, 0.45]) pushOut(s, x + c * o, y + sn * o, 0.5); }
// --- Prise au sol (T18), hors ligne, sur le Mannequin ou un promeneur : amenée au sol où je tombe avec la cible, contrôle au sol, puis, si le bouton
// (devenu « ÉTRANGLER ») est pressé dans les CHOKE_WAIT_S secondes, étranglement de CHOKE_S secondes : la personne tenue tape au sol, je la lâche
// aussitôt, nous nous relevons. Rien de violent, personne n'est blessé. Les deux corps jouent des clips écrits pour aller ensemble
// (tools/anim/prise.py), chacun autour d'une racine fixe placée dans un repère commun : origine = la cible au départ, axe = sens de l'attaque. ---
// from : l'auteur (moi ou un autre joueur) ; to : la personne tenue (joueur, promeneur ou mannequin) ; t0 : départ (horloge de ce téléphone) ; arr : arrivée du message (le fondu d'entrée de 150 ms part de là) ;
// asked : étranglement demandé, en attente du relais ; mx, my : ma position à l'arrivée si je suis la personne tenue ; fa, fb : écart entre ce qu'on voyait de l'auteur et de la cible et leur ancrage, résorbé en 150 ms
interface Duo { from: number; to: number; t0: number; arr: number; press: number; asked: boolean; c: number; s: number; h: number; ox: number; oy: number; sx: number; sy: number; thud: boolean; taps: number; dh: number; camOff: boolean; mx: number; my: number; fa: [number, number]; fb: [number, number]; hitSent: boolean; cap: number; kd: number; wox: number; woy: number; pox: number; poy: number; poh: number; dct: number; bl: boolean; e0: number }
let duo: Duo | null = null;               // la prise où je suis (auteur ou personne tenue)
let lunge: Duo | null = null;             // en ligne, l'élan de l'auteur joué aussitôt à l'appui, avant la réponse du serveur (même formules que la prise, temps borné à LUNGE_CAP_S) ; null : pas d'élan
let lungeMiss = 0;                        // heure à laquelle l'élan a été déclaré manqué (le geste s'efface en LUNGE_FADE_MS, puis la main revient)
const LUNGE_CAP_S = 0.35, LUNGE_WAIT_MS = 600, LUNGE_FADE_MS = 250, DUO_BLEND_MS = 200;
const DUO_PIV = PRISE.ra - PRISE.a0;       // pendant l'amenée le corps de l'auteur se tient à cette distance derrière la racine de son clip : c'est autour de ce point que tourne la racine quand le serveur corrige le cap de l'élan
const duosAll: Duo[] = [];                // toutes les prises de la salle, la mienne comprise (au plus six, une par paire)
const duoFor = (code: number): Duo | undefined => { for (let i = 0; i < duosAll.length; i++) { const d = duosAll[i]; if (d.from === code || d.to === code) return d; } return undefined; };
function mkDuo(from: number, to: number, ox: number, oy: number, h: number, sx: number, sy: number, dh: number, t0: number): Duo {
  return { from, to, t0, arr: nowMs, press: -1, asked: false, c: Math.cos(h), s: Math.sin(h), h, ox, oy, sx, sy, thud: false, taps: 0, dh, camOff: false, mx: ox, my: oy, fa: [0, 0], fb: [0, 0], hitSent: false, cap: 1e9, kd: 250, wox: 0, woy: 0, pox: 0, poy: 0, poh: 0, dct: 0, bl: false, e0: 0 };
}
const PK = 1 / PRISE.fps, DUO_SOL = PRISE.sol * PK, DUO_CTRL = PRISE.ctrl * PK, DUO_END = PRISE.fin * PK, DUO_FREE = PRISE.libre * PK, DUO_IN = (PRISE.serre - PRISE.ctrl) * PK, DUO_TURN = PRISE.a1[2] * Math.PI / 180;
// Place nécessaire : l'empreinte réelle des deux corps pendant toute la séquence contre tout le décor, le mobilier debout et les voitures (@shared/duo)
const DUO_DIMS = { a0: PRISE.a0, a1x: PRISE.a1[0], a1z: PRISE.a1[1], b: PRISE.b };
const sm = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
// Temps dans les clips (s) : amenée et contrôle au rythme réel ; puis attente sur la pose de contrôle ; sans seconde pression, relevé (à partir du repère
// « lache ») ; avec, serrage, tenue de CHOKE_S secondes écrite en entier dans les clips (elle vit, puis trois frappes au sol dont la dernière la clôt), relâchement et relevé.
const duoEl = (d: Duo): number => Math.min((nowMs - d.t0) / 1000, d.cap);
function duoTime(d: Duo): number {
  const el = duoEl(d);
  if (el < DUO_CTRL) return el;
  if (d.press < 0) return el < DUO_CTRL + CHOKE_WAIT_S ? DUO_CTRL : PRISE.lache * PK + (el - DUO_CTRL - CHOKE_WAIT_S);
  let ph = el - Math.max(DUO_CTRL, (d.press - d.t0) / 1000);
  if (ph < DUO_IN) return DUO_CTRL + ph;
  ph -= DUO_IN;
  if (ph < CHOKE_S) return PRISE.serre * PK + ph / CHOKE_S * (PRISE.tape - PRISE.serre) * PK;
  return PRISE.tape * PK + (ph - CHOKE_S);
}
const duoBody = (code: number): Ped | undefined => code === net.id ? meBody : code === DUMMY ? dummyBody : code <= PED_CODE ? peds[PED_CODE - code] : undefined;   // undefined : un autre joueur (son corps est chez lui)
// L'étranglement est proposé à l'auteur seul, une fois au sol, tant que l'attente n'est pas écoulée et qu'il n'a pas déjà été demandé
const chokeOpen = (d: Duo): boolean => { const el = (nowMs - d.t0) / 1000; return d.from === net.id && !d.asked && d.press < 0 && el >= DUO_SOL && el < DUO_CTRL + CHOKE_WAIT_S; };
const duoProps: { x: number; y: number; r: number }[] = [];
function duoFree(x: number, y: number, c: number, s: number): boolean {
  duoProps.length = 0; for (const q of world.props) if (!q.down) duoProps.push(q);
  return duoFits(x, y, c, s, walker.x, walker.y, DUO_DIMS, allCarStates, duoProps);
}
// Ancrage : dans l'axe de l'attaque s'il y a la place d'aller au sol, sinon en tournant autour de la cible (jusqu'à 1 rad) ; null s'il n'y a de place nulle part
function duoAim(to: number): { t: { x: number; y: number }; h: number; c: number; s: number; dh: number } | null {
  const t = standing(to); if (!t) return null;
  const a0 = Math.atan2(t.y - walker.y, t.x - walker.x);
  for (const da of [0, 0.5, -0.5, 1, -1]) {
    const c = Math.cos(a0 + da), s = Math.sin(a0 + da); if (!duoFree(t.x, t.y, c, s)) continue;
    const dh = t.h - (a0 + da + Math.PI);   // cible prise de dos ou de côté : elle se retourne sur place en DUO_FACE_S, pas d'un coup
    return { t, h: a0 + da, c, s, dh: Math.atan2(Math.sin(dh), Math.cos(dh)) };
  }
  return null;
}
// Hors ligne : départ aussitôt ; refusé s'il n'y a de place nulle part
function duoStart(to: number): boolean {
  const a = duoAim(to); if (!a) return false;
  takedownPed(duoBody(to)!, a.c, a.s, 2, false);
  // Les deux sont intouchables : la riposte en attente du mannequin et les coups partis sont annulés (pas repoussés à plus tard)
  blows.length = 0; dummyPunch = 0; dummyTake = 0; dummyLunge = 0; acts.delete(DUMMY); punchUntil = 0; kickUntil = 0;
  duo = mkDuo(net.id, to, a.t.x, a.t.y, a.h, walker.x, walker.y, a.dh, nowMs); duosAll.push(duo);
  return true;
}
// En ligne : demande au serveur, avec l'ancrage calculé ici (mêmes racines et même cap pour tous les téléphones) ; le départ vient du relais
function duoRequest(to: number): boolean {
  const a = duoAim(to); if (!a) return false;
  const r2 = (v: number) => +v.toFixed(2);
  sendDuo({ to, ox: r2(a.t.x), oy: r2(a.t.y), h: +a.h.toFixed(3), sx: r2(walker.x), sy: r2(walker.y), dh: +a.dh.toFixed(3) });
  // Retour immédiat : l'élan (début du clip d'amenée) part à l'appui, le stick est ignoré ; la réponse du serveur le fond dans la vraie séquence, un refus ou 600 ms sans réponse le termine en geste manqué
  blows.length = 0; punchUntil = 0; kickUntil = 0; acts.delete(net.id);
  lunge = mkDuo(net.id, to, a.t.x, a.t.y, a.h, walker.x, walker.y, a.dh, nowMs); lunge.cap = LUNGE_CAP_S; lungeMiss = 0;
  return true;
}
// Départ relayé par le serveur, pour tous les téléphones : même ancrage, départ à l'heure du serveur (le clip commence là où il en est si le message a mis du temps)
net.onDuo = m => {
  if (duosAll.some(q => q.from === m.from || q.to === m.to || q.to === m.from || q.from === m.to)) return;
  // L'horloge du jeu n'avance qu'à chaque image : un message arrivé avant la première image d'un téléphone qui vient de se connecter la trouverait à 0, d'où l'horloge réelle ici
  const now = testClock ?? performance.now();
  const d = mkDuo(m.from, m.to, m.ox, m.oy, m.h, m.sx, m.sy, m.dh, m.L !== undefined ? now - m.L : Math.min(now, net.local(m.T)));   // arrivée en cours de prise : l'âge donné par le serveur, sinon son heure convertie
  d.arr = now;
  if (m.P !== undefined) { d.press = Math.max(d.t0, m.LP !== undefined ? now - m.LP : Math.min(now, net.local(m.P))); d.asked = true; }
  const ra = remotes.find(r => r.id === m.from), rb = remotes.find(r => r.id === m.to);
  if (ra) d.fa = [ra.x - m.sx, ra.y - m.sy];
  if (rb) d.fb = [rb.x - m.ox, rb.y - m.oy];
  if (m.to !== net.id) d.kd = Math.max(250, Math.min(800, Math.hypot(d.fb[0], d.fb[1]) / 3.5 * 1000));
  if (m.from === net.id || m.to === net.id) {
    if (mode !== 'foot') { sendDuoEnd(0, 0, false); return; }   // monté en voiture entre-temps : la prise ne peut pas être jouée, le serveur la libère pour tous
    blows.length = 0; punchUntil = 0; kickUntil = 0; acts.delete(net.id); releaseAll(); hugUntil = 0;
    if (m.to === net.id) { d.mx = walker.x; d.my = walker.y; takedownPed(meBody, 0, 0, 2, false); d.kd = Math.max(250, Math.min(800, Math.hypot(d.mx - d.ox, d.my - d.oy) / 3.5 * 1000)); d.e0 = sm((now - d.t0) / 500); }   // personne tenue : je m'allonge là où l'auteur m'a ancré ; la glissade vers la racine est bornée à environ 3,5 m/s en pointe
    else {
      takeCd = nowMs + TAKE_CD_MS;
      if (lunge) {   // l'élan déjà joué ici devient la vraie séquence : écarts de corps, de racine (position ET cap) et de temps de clip résorbés en DUO_BLEND_MS
        // Le serveur corrige le cap quand la cible a bougé (jusqu'à plus de 1,2 rad pour une cible qui court en travers). Le cap de la racine se fond donc lui aussi, et l'écart de
        // position est pris au point où se tient le corps (DUO_PIV derrière la racine), pas à la racine : sans cela le corps, à 1 m de sa racine, sautait de 0,9 à 1,1 m en une image.
        const l = lunge, ct = duoTime(d), el = duoEl(d), [wx, wy] = atkWalker(d, el), [rx, ry, rh] = atkRoot(d, ct, el), [lx, ly, lh] = atkRoot(l, duoTime(l), duoEl(l));
        d.poh = Math.atan2(Math.sin(lh - rh), Math.cos(lh - rh));
        d.pox = lx - rx - (Math.cos(lh) - Math.cos(rh)) * DUO_PIV; d.poy = ly - ry - (Math.sin(lh) - Math.sin(rh)) * DUO_PIV;
        d.wox = walker.x - wx; d.woy = walker.y - wy; d.dct = duoTime(l) - ct; d.bl = true;
      }
    }
    lungeDone(); duo = d;
  }
  duosAll.push(d);
};
net.onChoke = (from, T) => { const d = duosAll.find(q => q.from === from); if (d && d.press < 0) { d.press = Math.max(d.t0, Math.min(testClock ?? performance.now(), net.local(T))); d.asked = true; } };
net.onDuoEnd = (from, to, why, vx, vy) => { const d = duosAll.find(q => q.from === from && q.to === to); if (d) duoEnd(d, why === 'hit' ? [vx, vy] : null); };
// Fin d'une prise (terminée, interrompue, ou projetée par une voiture) : je reprends la main si j'en étais ; les deux projetés, en cas de choc, par le code normal des chocs
function duoEnd(d: Duo, hit: [number, number] | null = null): void {
  const k = duosAll.indexOf(d); if (k >= 0) duosAll.splice(k, 1);
  if (d !== duo) return;
  duo = null; punchUntil = 0; punchCd = nowMs + 300; takeCd = Math.max(takeCd, nowMs + 1500);
  if (hit && mode === 'foot') { knockPed(meBody, hit[0], hit[1]); thud(1); shake = 1; }
}
// Un pas de simulation pendant la prise : ni joystick ni collisions pour nous deux (la place a été vérifiée au départ), les autres sont repoussés
// Une voiture de la circulation qui touche mon corps (ou, hors ligne, celui de la cible) : la séquence s'arrête et les deux sont projetés par le code normal des chocs.
// En ligne, c'est le serveur qui arrête la prise pour tous (chaque téléphone ne juge que son propre corps).
function duoCarHit(d: Duo): boolean {
  const tb = duoBody(d.to), ts = tb === meBody ? walker : tb?.st, hc = ts ? Math.cos(ts.h) : 0, hs = ts ? Math.sin(ts.h) : 0, iA = d.from === net.id;
  for (const a of ai) {
    if (a.v < 2.5 || Math.abs(a.st.x - walker.x) > 8 || Math.abs(a.st.y - walker.y) > 8) continue;
    const ch = Math.cos(a.st.h), sh = Math.sin(a.st.h);
    for (const o of [CAR_CIRCLE_OFF, 0, -CAR_CIRCLE_OFF]) {
      const cx = a.st.x + ch * o, cy = a.st.y + sh * o, rr = CAR_CIRCLE_R + 0.3;
      if ((iA && Math.hypot(walker.x - cx, walker.y - cy) < rr) || (ts && [-0.75, -0.15, 0.45].some(k => Math.hypot(ts.x + hc * k - cx, ts.y + hs * k - cy) < rr))) {
        if (net.online) { if (!d.hitSent) { d.hitSent = true; sendDuoEnd(a.st.vx, a.st.vy, true); } return false; }
        if (tb && tb !== meBody) knockPed(tb, a.st.vx, a.st.vy);
        if (d.to === DUMMY) dummyTake = 0;
        duoEnd(d, [a.st.vx, a.st.vy]); return true;
      }
    }
  }
  return false;
}
// Abandon : à chaque frappe de la main libre, une claque et une petite bouffée au ras du sol, là où la main tombe (volume réduit si la prise est à distance)
function duoTaps(d: Duo, ct: number, vol: number): void {
  if (d.press >= 0 && d.taps < PRISE.taps.length && ct >= PRISE.taps[d.taps] * PK && ct < PRISE.lache * PK) { d.taps++; slap((0.75 + 0.12 * d.taps) * vol); fx.puff(d.ox + d.c * PRISE.tap[0] + d.s * PRISE.tap[1], d.oy + d.s * PRISE.tap[0] - d.c * PRISE.tap[1], nowMs); }
}
// Personne ne traverse les corps au sol : les promeneurs sont repoussés de la cible allongée et de l'auteur
function duoClearPeds(skip: Ped | undefined, bx: number, by: number, bh: number, ax: number, ay: number): void {
  for (let i = 0; i < crowdShown; i++) { const pd = peds[i]; if (pd === skip || pd.down > 0) continue; clearLying(pd.st, bx, by, bh); pushOut(pd.st, ax, ay, 0.8); }
}
// Position de l'auteur (repère de simulation) et racine du corps pendant l'amenée, communes à la prise et à l'élan
function atkWalker(d: Duo, el: number): [number, number] {
  const x0 = d.ox + d.c * PRISE.a0, y0 = d.oy + d.s * PRISE.a0, x1 = d.ox + d.c * PRISE.a1[0] + d.s * PRISE.a1[1], y1 = d.oy + d.s * PRISE.a1[0] - d.c * PRISE.a1[1];
  const u = sm(el / 0.25), v = sm((el - 0.25) / (DUO_CTRL - 0.25));
  return [d.sx + (x0 - d.sx) * u + (x1 - x0) * v, d.sy + (y0 - d.sy) * u + (y1 - y0) * v];
}
function atkRoot(d: Duo, ct: number, el: number): [number, number, number] {
  if (ct < DUO_CTRL) { const u = sm(el / 0.25), k = PRISE.ra - PRISE.a0;   // la racine du clip d'amenée est en avant de mon point de départ
    return [d.sx + (d.ox + d.c * PRISE.a0 - d.sx) * u + d.c * k, d.sy + (d.oy + d.s * PRISE.a0 - d.sy) * u + d.s * k, d.h]; }
  return [d.ox + d.c * PRISE.a1[0] + d.s * PRISE.a1[1], d.oy + d.s * PRISE.a1[0] - d.c * PRISE.a1[1], d.h + DUO_TURN];
}
const lungeDone = (): void => { lunge = null; lungeMiss = 0; };
// Élan manqué (refus du serveur ou pas de réponse en 600 ms) : le geste s'efface en 250 ms sur place, bouton grisé un instant, puis le stick revient
function lungeFail(): void { if (lunge && !lungeMiss) { lungeMiss = nowMs; takeCd = Math.max(takeCd, nowMs + 700); } }
function lungeStep(l: Duo): void {
  if (!lungeMiss && nowMs - l.t0 > LUNGE_WAIT_MS) lungeFail();
  if (lungeMiss && nowMs - lungeMiss > LUNGE_FADE_MS) { lungeDone(); return; }
  const [x, y] = atkWalker(l, duoEl(l)); walker.x = x; walker.y = y; walker.vx = walker.vy = 0; walker.h = lerpAngle(walker.h, l.h, 0.35);
}
function duoStep(d: Duo): void {
  if (duoCarHit(d)) return;
  const el = (nowMs - d.t0) / 1000, ct = duoTime(d), kk = 1 - sm((nowMs - d.arr) / d.kd), kb = 1 - sm((nowMs - d.arr) / DUO_BLEND_MS);
  if (d.to === net.id) {
    // Je suis la personne tenue : tenue à terre, mon repère glisse vers l'endroit où je m'allonge (fondu depuis là où j'étais à l'arrivée du message) ; je me relève une seconde après avoir été lâchée
    if (meBody.down > 0) stepKnocked(meBody, DT, []);
    else meBody.tilt = Math.max(0, meBody.tilt - GETUP_RATE * DT);
    const e = sm(el / 0.5) - d.e0 * kk; walker.x = d.ox + d.c * PRISE.b * e + (d.mx - d.ox) * kk; walker.y = d.oy + d.s * PRISE.b * e + (d.my - d.oy) * kk; walker.vx = walker.vy = 0; walker.h = lerpAngle(walker.h, d.h + Math.PI, 0.3);   // e0 : part de la glissade déjà écoulée à l'arrivée tardive du message, reprise sur d.kd (sans elle, le corps sautait de b·e0)
    if (ct < DUO_FREE) meBody.down = Math.max(meBody.down, 1);
    if (!d.thud && el >= DUO_SOL - 0.1) { d.thud = true; thud(0.7); }
    duoTaps(d, ct, 1);
    duoClearPeds(undefined, walker.x, walker.y, walker.h, d.ox + d.c * PRISE.a1[0] + d.s * PRISE.a1[1], d.oy + d.s * PRISE.a1[0] - d.c * PRISE.a1[1]);
    if (ct >= DUO_END) duoEnd(d);
    return;
  }
  const b = duoBody(d.to), ts = b?.st, bx = d.ox + d.c * PRISE.b, by = d.oy + d.s * PRISE.b;
  // La cible (promeneur ou mannequin, simulée ici) : tenue à terre, son repère glisse vers l'endroit où elle s'allonge ; elle se relève une seconde après avoir été lâchée
  if (b && ts) {
    const e = sm(el / 0.5); ts.x = d.ox + d.c * PRISE.b * e; ts.y = d.oy + d.s * PRISE.b * e; ts.vx = ts.vy = 0; ts.h = lerpAngle(ts.h, d.h + Math.PI, 0.3);
    if (ct < DUO_FREE) b.down = Math.max(b.down, 1);
  }
  // Moi : un pas d'élan jusqu'à portée de bras, puis mon repère glisse vers l'endroit où je finirai debout, à côté d'elle
  const [wx, wy] = atkWalker(d, el); walker.x = wx + d.wox * kb; walker.y = wy + d.woy * kb; walker.vx = walker.vy = 0;   // l'écart avec l'élan joué sur ce téléphone se résorbe en DUO_BLEND_MS
  walker.h = ct < DUO_CTRL ? lerpAngle(walker.h, d.h, 0.35) : lerpAngle(walker.h, d.h + DUO_TURN, 0.04);   // au sol, mon cap rejoint doucement celui du relevé
  if (!d.thud && el >= DUO_SOL - 0.1) { d.thud = true; thud(0.7); }
  duoTaps(d, ct, 1);
  duoClearPeds(b, ts ? ts.x : bx, ts ? ts.y : by, ts ? ts.h : d.h + Math.PI, walker.x, walker.y);
  if (d.to !== DUMMY && !net.online && dummyBody.down === 0 && ts) { clearLying(dummyBody.st, ts.x, ts.y, ts.h); pushOut(dummyBody.st, walker.x, walker.y, 0.8); }
  if (ct >= DUO_END) {   // debout : je reprends la main ; le Mannequin, comme avant, plaque une fois en retour (ancienne poussée debout)
    duoEnd(d);
    if (d.to === DUMMY) dummyTake = nowMs + 3200;
  }
}
// Prise d'autres joueurs, vue d'ici : leurs corps sont joués par duoPose ; ici seulement le bruit de leurs frappes, les promeneurs de ma foule qui ne les traversent pas, la fin
function duoWatch(d: Duo): void {
  const ct = duoTime(d), el = (nowMs - d.t0) / 1000, ax = d.ox + d.c * PRISE.a1[0] + d.s * PRISE.a1[1], ay = d.oy + d.s * PRISE.a1[0] - d.c * PRISE.a1[1];
  duoTaps(d, ct, Math.max(0, 1 - Math.hypot(d.ox - walker.x, d.oy - walker.y) / 25));
  if (!d.thud && el >= DUO_SOL - 0.1) { d.thud = true; thud(Math.max(0, 0.5 - Math.hypot(d.ox - walker.x, d.oy - walker.y) / 40)); }
  duoClearPeds(undefined, d.ox + d.c * PRISE.b, d.oy + d.s * PRISE.b, d.h + Math.PI, ax, ay);
  if (ct >= DUO_END || el > DUO_MAX_MS / 1000 + 1) duoEnd(d);
}
// Pose d'une personne prise dans la séquence : geste, temps dans le clip et racine imposée
function duoPose(code: number, p: Pose): Pose {
  const d = duoFor(code) ?? (code === net.id ? lunge : undefined); if (!d) return p;
  const kb = d === lunge ? 0 : 1 - sm((nowMs - d.arr) / DUO_BLEND_MS), ct = Math.max(0, duoTime(d) + (code === d.from ? d.dct * kb : 0)), kk = 1 - sm((nowMs - d.arr) / d.kd);   // fondu d'entrée : un corps vu en retard (autre joueur) rejoint sa racine sans à-coup
  if (code === d.from) {
    p.act = ACT_DUO_A; p.actT = ct;
    const [rx, ry, rh] = atkRoot(d, ct, duoEl(d)), hb = rh + d.poh * kb;   // cap fondu depuis celui de l'élan ; la racine tourne autour du corps (DUO_PIV derrière elle), qui ne balaie donc pas un arc
    p.ax = rx + d.pox * kb + (Math.cos(hb) - Math.cos(rh)) * DUO_PIV; p.ay = ry + d.poy * kb + (Math.sin(hb) - Math.sin(rh)) * DUO_PIV; p.ah = hb;
    if (d === lunge && lungeMiss) p.aw = 1 - sm((nowMs - lungeMiss) / LUNGE_FADE_MS);   // élan manqué : le geste s'efface
    if (code !== net.id) { p.ax = (p.ax ?? 0) + d.fa[0] * kk; p.ay = (p.ay ?? 0) + d.fa[1] * kk; }
  } else if (code === d.to && ct < DUO_FREE + 0.3) {   // la racine tourne autour de l'endroit où la cible se tenait, le temps qu'elle fasse face
    const a = d.h + d.dh * (1 - sm((nowMs - d.t0) / (DUO_FACE_S * 1000)));
    p.act = ACT_DUO_B; p.actT = ct; p.ax = d.ox + Math.cos(a) * PRISE.b; p.ay = d.oy + Math.sin(a) * PRISE.b; p.ah = a + Math.PI;
    if (code === net.id) { p.ax = (p.ax ?? 0) + (d.mx - d.ox) * kk; p.ay = (p.ay ?? 0) + (d.my - d.oy) * kk; } else if (code > 0) { p.ax = (p.ax ?? 0) + d.fb[0] * kk; p.ay = (p.ay ?? 0) + d.fb[1] * kk; } }
  if (d !== lunge && (!d.bl || code !== d.from) && d.arr - d.t0 > 30) p.aw = Math.min(p.aw ?? 1, sm((nowMs - d.arr) / DUO_BLEND_MS));   // message arrivé en retard : une partie de l'entrée en scène du clip (0,12 s) est déjà écoulée, elle est reprise sur DUO_BLEND_MS pour que le corps ne saute pas vers sa racine
  return p;
}
// --- Caméra de la prise au sol : dès que les deux corps sont à terre elle vient plus près et plus bas, du côté du bras libre de la personne tenue (celui
// qui tape), pour que la prise occupe environ un tiers de la largeur ; elle revient à la caméra normale au relâchement. Fondu en temps réel, sans rendu en
// plus. Le point de vue est choisi une fois, libre de tout décor, voiture et bord de carte (autre angle, plus près, puis l'autre côté ; sinon la caméra ne
// bouge pas) ; si une voiture vient s'y mettre ou si la prise est interrompue, elle repart en fondu de là où elle est : jamais de saut. ---
const DUO_FACE_S = 0.3, DUO_CAM_MS = 500;
const DUO_CAM_ANG = [0.35, -0.3, 1.1, -1.1, Math.PI - 0.5, Math.PI + 0.5], DUO_CAM_DIST = [2.25, 1.8, 1.4];   // angle autour de la prise (0 = côté de la main qui tape, + vers la tête) et distances essayées dans l'ordre
const duoCam = { on: false, k0: 0, t: -1e9, x: 0, y: 0, mx: 0, my: 0, p: new THREE.Vector3(), look: new THREE.Vector3() };
const duoCamK = (): number => duoCam.k0 + ((duoCam.on ? 1 : 0) - duoCam.k0) * sm((nowMs - duoCam.t) / DUO_CAM_MS);
function duoCamSet(on: boolean): void { if (on === duoCam.on) return; duoCam.k0 = duoCamK(); duoCam.on = on; duoCam.t = nowMs; }
// Rien entre la prise et le point de vue (et un peu au-delà) : ni décor, ni voiture à moins de 0,3 m, ni bord de carte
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
const DUO_EYE_CLEAR = 0.9, DUO_SIGHT_CLEAR = 0.3, DUO_PED_CLEAR = 0.5;
// Un point de vue est valable si l'œil garde 0,9 m de tout décor plein et de tout passant, et si le couloir de vue vers la tête et le bassin des deux corps et vers la main qui tape
// reste à 0,3 m du décor et à 0,5 m des passants (choisi une fois, au moment du choix)
function duoCamOk(ex: number, ey: number, targets: readonly (readonly [number, number])[], others: readonly (readonly [number, number])[]): boolean {
  if (solidClear(ex, ey) < DUO_EYE_CLEAR) return false;
  for (const [px, py] of others) if (Math.hypot(px - ex, py - ey) < DUO_EYE_CLEAR) return false;
  for (const [tx, ty] of targets) {
    const dx = tx - ex, dy = ty - ey, L = Math.hypot(dx, dy), n = Math.max(2, Math.ceil(L / 0.2)), use = L - 0.4;   // les derniers 0,4 m sont ceux du corps lui-même
    for (let k = 1; k <= n; k++) { const u = k / n * L; if (u > use) break; if (solidClear(ex + dx * u / L, ey + dy * u / L) < DUO_SIGHT_CLEAR) return false; }
    for (const [px, py] of others) { const u = Math.max(0, Math.min(use, ((px - ex) * dx + (py - ey) * dy) / L)); if (Math.hypot(ex + dx * u / L - px, ey + dy * u / L - py) < DUO_PED_CLEAR) return false; }
  }
  return true;
}
// Distance, puis angle : du côté de la main qui tape d'abord, puis par plus petit écart avec la vue actuelle (de préférence à moins de 90°) ; aucun point valable : la caméra ne bouge pas
function duoCamPlace(d: Duo): boolean {
  const mx = d.ox + d.c * 1.2 + d.s * 0.1, my = d.oy + d.s * 1.2 - d.c * 0.1;   // milieu de la prise : la poitrine de la personne tenue
  const w = (X: number, Z: number): [number, number] => [d.ox + d.c * X + d.s * Z, d.oy + d.s * X - d.c * Z];
  const targets = [w(PRISE.b - 0.4, 0), w(PRISE.b + 0.4, 0), w(PRISE.tap[0], PRISE.tap[1]), w(0.1, 0.7), w(1.0, 0.7)];   // tête et bassin de la cible, sa main, ma tête et mon bassin
  const others: [number, number][] = [];
  for (let i = 0; i < crowdShown; i++) if (PED_CODE - i !== d.to) others.push([peds[i].st.x, peds[i].st.y]);
  if (d.to !== DUMMY) others.push([dummyBody.st.x, dummyBody.st.y]);
  for (const r of remotes) if (r.id !== d.from && r.id !== d.to) others.push([r.x, r.y]);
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
// À chaque pas : la vue rapprochée dure de l'arrivée au sol jusqu'au relâchement (le relevé se voit de la caméra normale)
function duoCamStep(): void {
  const d = duo; let want = false;
  if (d && !d.camOff) {
    want = (nowMs - d.t0) / 1000 >= DUO_SOL - 0.25 && duoTime(d) < PRISE.lache * PK;
    if (want && (duoCam.on ? !duoCamFree(duoCam.mx, duoCam.my, duoCam.x, duoCam.y) : !duoCamPlace(d))) { d.camOff = true; want = false; }
  }
  duoCamSet(want);
}
// Instant du contact : la cible encaisse (si elle est encore debout et à portée). Coup de poing : elle recule d'un pas, dos à l'auteur du coup. Plaquage : elle tombe.
function land(from: number, to: number, take = false, kick = false): void {
  const a = from === net.id ? walker : remotes.find(r => r.id === from), t = standing(to);
  if (!a || !t || Math.hypot(t.x - a.x, t.y - a.y) > (take ? TAKE_RANGE : kick ? KICK_RANGE : PUNCH_RANGE) + 1.2) return;
  if (take) {
    // Seul le téléphone qui simule la cible la fait tomber (moi, le mannequin, un promeneur) ; les autres jouent sa chute sur la position qu'elle diffuse
    const mine = to === net.id || to === DUMMY || to <= PED_CODE, [dx, dy, room] = mine ? fallDir(t.x, t.y, a.x, a.y) : [0, 0, false];
    if (to <= PED_CODE) { const i = PED_CODE - to; takedownPed(peds[i], dx, dy, TAKE_DOWN_S, room); pedAct[i] = ACT_DOWN; pedHitAt[i] = nowMs; }
    else {
      acts.set(to, { kind: ACT_DOWN, t0: nowMs });
      if (to === net.id) { takedownPed(meBody, dx, dy, TAKE_DOWN_S, room); punchUntil = 0; shake = Math.max(shake, 0.7); releaseAll(); }
      else if (to === DUMMY) { takedownPed(dummyBody, dx, dy, TAKE_DOWN_S, room); dummyTake = nowMs + TAKE_DOWN_S * 1000 + 2400; }
    }
    thud(Math.max(0, 0.8 - Math.hypot(t.x - walker.x, t.y - walker.y) / 30)); return;
  }
  // Coup de pied : même réaction que le poing mais la cible est repoussée de KICK_PUSH (environ 0,9 m, par la collision normale : décor, voitures et mobilier l'arrêtent), sans tomber
  const sp = kick ? KICK_PUSH : undefined, sec = kick ? KICK_STUN_S : STUN_S;
  if (kick && from === net.id) {   // mon coup de pied : il n'atteint que si la cible est vraiment à portée de jambe et devant moi (elle a pu s'éloigner depuis le départ), sinon il part dans le vide
    const dd = Math.hypot(t.x - a.x, t.y - a.y), ang = Math.abs(Math.atan2(Math.sin(Math.atan2(t.y - a.y, t.x - a.x) - a.h), Math.cos(Math.atan2(t.y - a.y, t.x - a.x) - a.h)));
    if (dd < KICK_MIN_GAP - 0.1 || dd > KICK_MAX_GAP || ang > KICK_CONE) return;
  }
  if (to <= PED_CODE) { staggerPed(peds[PED_CODE - to], a.x, a.y, sec, sp); pedAct[PED_CODE - to] = ACT_HIT; pedHitAt[PED_CODE - to] = nowMs; }
  else {
    acts.set(to, { kind: ACT_HIT, t0: nowMs });
    if (to === net.id) { staggerPed(meBody, a.x, a.y, sec, sp); punchUntil = 0; shake = Math.max(shake, 0.45); }
    else if (to === DUMMY) { staggerPed(dummyBody, a.x, a.y, sec, sp); dummyPunch = nowMs + 1500; dummyKick = kick; }
  }
  thud(Math.max(0, 0.55 - Math.hypot(t.x - walker.x, t.y - walker.y) / 30));
}
function stepPunch(): void {
  for (let i = blows.length - 1; i >= 0; i--) if (blows[i].at <= nowMs) { const b = blows[i]; blows.splice(i, 1); land(b.from, b.to, b.take, b.kick); }
  for (const [id, a] of acts) if (nowMs > a.t0 + (a.kind === ACT_DOWN ? 2000 : 1500)) acts.delete(id);
  // Le mannequin rend le coup (une fois), si l'on est resté à sa portée : on peut ainsi essayer d'encaisser tout seul.
  if (dummyPunch && nowMs > dummyPunch) {
    dummyPunch = 0; const dx = walker.x - dummy.x, dy = walker.y - dummy.y;
    if (dummyKick) {   // coup de pied encaissé : il revient d'un pas (il a été repoussé hors de portée) puis rend un coup de pied, une fois
      dummyKick = false;
      if (!net.online && mode === 'foot' && meBody.down === 0 && dummyBody.down === 0 && dummyBody.tilt === 0 && Math.hypot(dx, dy) < KICK_RANGE + 1 && inSight(dummy.x, dummy.y, walker.x, walker.y)) {
        dummyLunge = nowMs + 300; dummyReach = KICK_REACH; acts.set(DUMMY, { kind: ACT_KICK, t0: dummyLunge }); blows.push({ at: dummyLunge + KICK_HIT_MS, from: DUMMY, to: net.id, kick: true });
      }
    } else if (!net.online && mode === 'foot' && meBody.down === 0 && dummyBody.down === 0 && dummyBody.tilt === 0 && Math.hypot(dx, dy) < PUNCH_RANGE && inSight(dummy.x, dummy.y, walker.x, walker.y)) {
      dummyLunge = nowMs + PUNCH_HIT_MS; dummyReach = PUNCH_REACH; acts.set(DUMMY, { kind: ACT_PUNCH_R, t0: nowMs }); blows.push({ at: dummyLunge, from: DUMMY, to: net.id });
    }
  }
  // De même, une fois relevé, il plaque en retour (une fois) si l'on est resté près de lui : on peut ainsi essayer d'être plaqué tout seul.
  if (dummyTake && nowMs > dummyTake) {
    dummyTake = 0; if (duo) return; const dx = walker.x - dummy.x, dy = walker.y - dummy.y;
    if (!net.online && mode === 'foot' && !lulled() && meBody.down === 0 && dummyBody.down === 0 && dummyBody.tilt === 0 && Math.hypot(dx, dy) < TAKE_RANGE + 1 && inSight(dummy.x, dummy.y, walker.x, walker.y)) {
      dummyLunge = nowMs + TAKE_HIT_MS; dummyReach = TAKE_REACH; acts.set(DUMMY, { kind: ACT_TAKE, t0: nowMs }); blows.push({ at: dummyLunge, from: DUMMY, to: net.id, take: true });
    }
  }
}
// --- Coup de pied de face : même relais, mêmes cibles et même protection que le poing ; la cible est repoussée d'environ 0,9 m et se remet, sans tomber ---
// L'auteur se cale à KICK_REACH de la cible dans les KICK_EASE_MS premières ms (il recule si elle est trop près, avance si elle est plus loin, jusqu'à KICK_RANGE),
// puis ne bouge plus jusqu'à la fin du geste : le pied d'appui du clip est planté.
function kick(): void {
  if (duo || lunge || mode !== 'foot' || entering || lulled() || nowMs < kickCd || nowMs < punchUntil || nowMs < punchCd || meBody.down > 0 || meBody.stun) return;
  const to = aim(KICK_RANGE, false, false), tt = to === NOBODY ? undefined : standing(to);   // comme le bouton : toute personne en vue à portée, même sur le côté ou derrière (le regard se tourne vers elle)
  if (tt && !kickFeasible(tt)) { kickCd = nowMs + 400; return; }   // adossé à un obstacle (impossible de reculer jusqu'à 1,25 m) ou obstacle sur l'avance : pas de coup de pied à travers le corps, le bouton se grise un instant
  kickCd = nowMs + KICK_CD_MS; kickUntil = nowMs + KICK_LEN_MS; kickEase = nowMs + KICK_EASE_MS;
  punchUntil = nowMs + KICK_LEN_MS; punchAt = nowMs + KICK_HIT_MS; punchTo = to; reach = KICK_REACH; punchCd = Math.max(punchCd, nowMs + KICK_PUNCH_GAP_MS);
  acts.set(net.id, { kind: ACT_KICK, t0: nowMs });
  const player = net.online && to >= 0;
  if (net.online) sendKick(player ? to : NOBODY);
  if (!player && to !== NOBODY) blows.push({ at: punchAt, from: net.id, to, kick: true });
}
net.onKick = (from, to) => {
  if (from !== net.id) acts.set(from, { kind: ACT_KICK, t0: nowMs + INTERP_MS });
  else if (to === NOBODY && punchTo >= 0) kickCd = Math.min(kickCd, nowMs + 600);   // le serveur a refusé la cible : on peut réessayer vite
  if (to !== NOBODY) blows.push({ at: from === net.id ? Math.max(nowMs, punchAt) : nowMs + INTERP_MS + KICK_HIT_MS, from, to, kick: true });
};
tapButton('punch', punch); tapButton('take', takedown); tapButton('kick', kick);

let dummyT = -1;
function syncNet(now: number): void {
  if (!net.online && now !== dummyT) {   // un pas du mannequin par instant : un second appel au même instant (captures des tests) ne l'avance pas deux fois
    dummyT = now;
    if (dummyBody.down > 0) { stepKnocked(dummyBody, 1 / 60, allCarStates); if (dummyBody.take) clearProps(dummyBody.st); } else if (dummyBody.stun) { stepStun(dummyBody, allCarStates, 1 / 60); clearProps(dummyBody.st); if (mode === 'foot') pushOut(dummyBody.st, walker.x, walker.y, 0.8); dummy.h = dummyBody.st.h; }
    else if (now < dummyLunge) { stepIn(dummyBody.st, walker, dummyLunge, 1 / 60, dummyReach); clearProps(dummyBody.st); dummy.h = dummyBody.st.h;   // le mannequin rend le coup : un pas vers moi
    } else if (dummyBody.tilt > 0) dummyBody.tilt = Math.max(0, dummyBody.tilt - GETUP_RATE / 60);
    else if (now < dummyHug && mode === 'foot') dummyBody.st.h = lerpAngle(dummyBody.st.h, Math.atan2(walker.y - dummy.y, walker.x - dummy.x), 0.2);   // câlin : il se tourne vers moi
    dummy.x = dummyBody.st.x; dummy.y = dummyBody.st.y; dummy.tilt = dummyBody.tilt; dummy.z = dummyBody.z; dummy.h = dummyBody.st.h;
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
      c.spin -= Math.hypot(r.x - s.x, r.y - s.y) / 0.36;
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
  for (let i = duosAll.length - 1; i >= 0; i--) if (duosAll[i] !== duo) duoWatch(duosAll[i]);   // prises d'autres joueurs : bruit, foule, fin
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
  for (let i = 0; i < cars.length; i++) if (i !== driving) avoid.push({ x: cars[i].s.x, y: cars[i].s.y, fast: false });   // les promeneurs contournent les voitures à l'arrêt
  stepPeds(peds, avoid, DT, carStates);
  // Un promeneur qui titube ne traverse rien non plus : mobilier debout et joueurs à pied le repoussent (les voitures l'arrêtent dans stepPeds)
  for (const pd of peds) { if (!pd.stun && !pd.take) continue; clearProps(pd.st); for (const r of remotes) if (r.m === 0) pushOut(pd.st, r.x, r.y, 0.8); if (mode === 'foot') pushOut(pd.st, walker.x, walker.y, 0.8); }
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
    const slipping = Math.abs(ps.slip) > 3.2;        // dérapage visible : glissement latéral seul (plus de frein à main au tactile)
    if (slipping) fx.skid(ps.x, ps.y, ps.h, Math.min(1, Math.abs(ps.slip) / 9 + 0.3), nowMs);
    if (c.s.hit > 3) shake = Math.min(1, c.s.hit / 14);
    stepLap(lap, c.px, c.py, c.s.x, c.s.y, DT);
    if (lap.justFinished && lap.last !== null) sendLap(lap.last);
  } else {
    wPrev.x = walker.x; wPrev.y = walker.y; wPrev.h = walker.h;
    const st = readStick(), slow = lulled() ? 0.12 : 1;
    const fx = Math.cos(footYaw), fy = Math.sin(footYaw);
    duoCamStep();
    if (duo) duoStep(duo);
    else if (lunge) lungeStep(lunge);
    else if (meBody.down > 0) { stepKnocked(meBody, DT, allCarStates); if (meBody.take) clearProps(walker); }   // renversé ou plaqué : plus de contrôle jusqu'à se relever
    else {
      if (meBody.tilt > 0) meBody.tilt = Math.max(0, meBody.tilt - GETUP_RATE * DT);
      const rising = meBody.tilt > GETUP_HOLD;   // se relève : pas de déplacement avant d'être sur ses pieds, puis le joystick reprend la main (le clip se fond dans la marche)
      const pal = nowMs < hugUntil ? (hugWith <= PED_CODE ? peds[PED_CODE - hugWith].st : remotes.find(r => r.id === hugWith && r.m === 0)) : undefined;
      if (meBody.stun) stepStun(meBody, allCarStates, DT);                          // coup de poing encaissé : un pas à l'opposé du coup, sans contrôle
      else if (nowMs < punchUntil) {                                                // coup de poing en cours : pas de joystick ; pendant l'armé, un pas vers la cible
        const kt = nowMs < kickUntil && nowMs < punchAt ? standing(punchTo) : undefined, t = nowMs < punchAt ? standing(punchTo) : undefined;
        if (nowMs < kickUntil) { if (kt) kickStep(walker, kt, (kickEase - nowMs) / 1000, DT, nowMs < kickEase); else stepWalker(walker, 0, 0, foot, allCarStates, DT); }
        else if (t && nowMs < punchAt) stepIn(walker, t, punchAt, DT, reach); else stepWalker(walker, 0, 0, foot, allCarStates, DT);
      } else if (rising) stepWalker(walker, 0, 0, foot, allCarStates, DT);
      else if (pal) {                                                               // câlin : face à l'autre ; celui qui câline s'approche à portée de bras
        if (hugLead) stepIn(walker, pal, hugUntil - 500, DT, HUG_REACH);
        else { stepWalker(walker, 0, 0, foot, allCarStates, DT); walker.h = lerpAngle(walker.h, Math.atan2(pal.y - walker.y, pal.x - walker.x), Math.min(1, 12 * DT)); }
      } else stepWalker(walker, (fx * st.y + fy * st.x) * slow, (fy * st.y - fx * st.x) * slow, foot, allCarStates, DT);
      // Rien ne se traverse : promeneurs (ils cèdent), autres joueurs et mobilier (c'est moi qui suis repoussé)
      for (const pd of peds) { const dx = pd.st.x - walker.x, dy = pd.st.y - walker.y, d = Math.hypot(dx, dy); if (pd.down === 0 && d < 0.8 && d > 0.01) { const o = (0.8 - d) / d; pd.st.x += dx * o * 0.7; pd.st.y += dy * o * 0.7; walker.x -= dx * o * 0.3; walker.y -= dy * o * 0.3; } }
      for (const r of remotes) { if (r.m !== 0) continue; const dx = walker.x - r.x, dy = walker.y - r.y, d = Math.hypot(dx, dy); if (d < 0.8 && d > 0.01) { walker.x += dx * (0.8 - d) / d; walker.y += dy * (0.8 - d) / d; } if (r.tilt > 1 && r.z < 0.3) clearLying(walker, r.x, r.y, r.h); }
      for (let i = 0; i < crowdShown; i++) { const pd = peds[i]; if (pd.down > 0 && pd.tilt > 1 && pd.z < 0.3) clearLying(walker, pd.st.x, pd.st.y, pd.st.h); }
      clearProps(walker);
      // Percuté par une voiture de la circulation : projeté
      for (const a of ai) { if (a.v < 2.5) continue; const dx = walker.x - a.st.x, dy = walker.y - a.st.y; if (dx * dx + dy * dy < 3.2 && (dx * a.st.vx + dy * a.st.vy) > 0) { knockPed(meBody, a.st.vx, a.st.vy); thud(1); shake = 1; break; } }
    }
    // Actions de rue (câlin, poing, plaquer) : proposées seulement s'il y a quelqu'un debout à portée, en vue ; hystérésis pour ne pas clignoter à la limite
    const tgt = duo || meBody.down > 0 || meBody.stun || lulled() ? NOBODY : aim(STREET_OUT, true, false);
    streetOn = tgt !== NOBODY && aimD < (streetOn ? STREET_OUT : STREET_IN); nearPlayer = streetOn ? tgt : -1;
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
  stepPunch();
  const a = keyAction(); if (a && !actionHeld) { if (mode === 'foot') enterCar(); else exitCar(); } actionHeld = a;
  const pk = keyPunch(); if (pk && !punchHeld) punch(); punchHeld = pk;
  const tk = keyTake(); if (tk && !takeHeld) takedown(); takeHeld = tk;
  const kk = keyKick(); if (kk && !kickHeld) kick(); kickHeld = kk;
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
function drawMap(): void {
  const W = mapCv.width, H = mapCv.height, k = W / (WORLD.halfW * 2), X = (x: number) => (x + WORLD.halfW) * k, Y = (y: number) => (WORLD.halfH - y) * k;
  mc.clearRect(0, 0, W, H);
  mc.fillStyle = 'rgba(42,34,51,0.8)'; mc.beginPath(); mc.roundRect(0, 0, W, H, 16); mc.fill();
  // Demi-place piétonne (teinte claire) et les deux boucles de circulation (traits fins)
  mc.fillStyle = 'rgba(236,220,186,0.16)'; mc.beginPath(); PLAZA.forEach(([x, y], i) => i ? mc.lineTo(X(x), Y(y)) : mc.moveTo(X(x), Y(y))); mc.fill();
  mc.strokeStyle = 'rgba(210,214,222,0.28)'; mc.lineWidth = 2; for (const l of LANES) { mc.beginPath(); for (let i = 0; i < l.n; i += 8) mc.lineTo(X(l.x[i]), Y(l.y[i])); mc.closePath(); mc.stroke(); }
  mc.fillStyle = 'rgba(236,220,186,0.42)'; for (const b of BLOCKS) { mc.beginPath(); b.forEach(([x, y], i) => i ? mc.lineTo(X(x), Y(y)) : mc.moveTo(X(x), Y(y))); mc.fill(); }
  mc.fillStyle = 'rgba(236,220,186,0.85)'; mc.beginPath(); mc.roundRect(X(-ISLAND.hw), Y(ISLAND.hh), ISLAND.hw * 2 * k, ISLAND.hh * 2 * k, ISLAND.radius * k); mc.fill();
  mc.fillStyle = '#7fc4dc'; for (const s of STATICS) if (s.kind === 'circle' && s.tag === 'fountain') { mc.beginPath(); mc.arc(X(s.x), Y(s.y), Math.max(5, s.r * k), 0, 7); mc.fill(); }
  mc.fillStyle = '#f0bf4a'; mc.fillRect(X(0) - 3.5, Y(0) - 3.5, 7, 7);
  mc.strokeStyle = '#fff'; mc.lineWidth = 2; mc.setLineDash([4, 3]); mc.beginPath(); mc.moveTo(X(START_LINE.x0), Y(0)); mc.lineTo(X(START_LINE.x1), Y(0)); mc.stroke(); mc.setLineDash([]);
  mc.fillStyle = '#ffd23f'; COINS.forEach(([x, y], i) => { if (!coinGot[i]) { mc.beginPath(); mc.arc(X(x), Y(y), 3, 0, 7); mc.fill(); } });
  mc.fillStyle = 'rgba(210,214,222,0.8)'; for (const a of ai) mc.fillRect(X(a.st.x) - 2, Y(a.st.y) - 2, 4, 4);
  cars.forEach((c, i) => { if (i === driving) return; mc.fillStyle = '#' + CAR_SPAWNS[i][3].toString(16).padStart(6, '0'); mc.fillRect(X(c.s.x) - 4, Y(c.s.y) - 4, 8, 8); });
  for (const r of remotes) { mc.fillStyle = r.id === DUMMY ? '#ff9fbd' : '#7be08a'; mc.beginPath(); mc.arc(X(r.x), Y(r.y), 4.5, 0, 7); mc.fill(); }
  const me2 = mode === 'car' ? cars[driving].s : walker, h = mode === 'car' ? me2.h : footYaw;
  mc.save(); mc.translate(X(me2.x), Y(me2.y)); mc.rotate(-h); mc.fillStyle = '#fff'; mc.strokeStyle = '#2a2233'; mc.lineWidth = 2;
  mc.beginPath(); mc.moveTo(10, 0); mc.lineTo(-7, 6.5); mc.lineTo(-3, 0); mc.lineTo(-7, -6.5); mc.closePath(); mc.fill(); mc.stroke(); mc.restore();
}

const lapBox = el('lap'), lapTime = el('lapTime'), lapBest = el('lapBest'), kmh = el('kmh'), fpsEl = el('fps');
let chokeShown = false;
const hugEl = el('hug'), punchEl = el('punch'), takeEl = el('take'), kickEl = el('kick'), lullEl = el('lull'), coinsEl = el('coins'), tagEl = el('tag');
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
  body.classList.toggle('near', mode === 'foot' && nearCar >= 0 && !lulled() && !duo);
  body.classList.toggle('street', mode === 'foot' && streetOn && !lulled()); hugEl.classList.toggle('wait', now < hugCd);
  punchEl.classList.toggle('wait', now < punchCd || meBody.down > 0 || !!meBody.stun);
  const choke = !!duo && chokeOpen(duo); body.classList.toggle('duo', choke);
  kickEl.classList.toggle('wait', !!duo || now < kickCd || now < punchUntil || now < punchCd || meBody.down > 0 || !!meBody.stun);
  if (choke !== chokeShown) { chokeShown = choke; takeEl.lastChild!.textContent = choke ? 'ÉTRANGLER' : 'PLAQUER'; }
  takeEl.classList.toggle('wait', duo ? !choke : now < takeCd || now < punchUntil || meBody.down > 0 || !!meBody.stun);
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
    else if (id <= PED_CODE) { const p = peds[PED_CODE - id]; if (!p || p.down > 0) continue; x = p.st.x; y = p.st.y; }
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
      const speed = dt > 0 ? Math.min(9, Math.hypot(r.x - rv.x, r.y - rv.y) / dt) : 0;
      rv.phase += speed * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (speed - 2.2) / 3)));
      people.pose(rv.slot, duoPose(r.id, { x: r.x, y: r.y, h: r.h, phase: rv.phase, speed: r.tilt > GETUP_HOLD ? 0 : speed, lift: r.z, tilt: r.tilt, hug: hugging(r.id), lull: (hugged.get(r.id) ?? 0) > nowMs, act: actOf(r.id), actT: actT(r.id) }), nowMs / 1000);
    } else people.hide(rv.slot);
    rv.x = r.x; rv.y = r.y;
    rv.label.position.set(r.x, onFoot ? 2.25 : 2.1, -r.y);
  }
}

function render(alpha: number, dt: number): void {
  const k = Math.min(1, dt * 8);
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i], s = c.s, x = c.px + (s.x - c.px) * alpha, y = c.py + (s.y - c.py) * alpha;
    // Effets cosmétiques : roulis en virage, tangage à l'accélération / au freinage
    c.roll += (THREE.MathUtils.clamp(s.vf * c.yawRate * 0.006 + s.slip * 0.012, -0.16, 0.16) - c.roll) * k;
    c.pitch += (THREE.MathUtils.clamp(c.accel * 0.0045, -0.07, 0.07) - c.pitch) * k;
    c.spin -= s.vf * dt / fleet.wheelR(i);
    // Feux stop. Au volant : frein tenu en marche avant ou à l'arrêt, accélérateur tenu en marche arrière (il freine alors), frein à
    // main ; pas en accélération arrière (la touche de frein sert aussi de marche arrière). Autres voitures : forte décélération.
    const inp = mode === 'car' && i === driving ? readCarInput() : null;
    const braking = inp ? inp.handbrake || (inp.brake > 0 && s.vf > -0.3) || (inp.throttle > 0 && s.vf < -0.3) : Math.abs(s.vf) > 0.3 && c.accel * Math.sign(s.vf) < -4;
    fleet.set(i, x, y, lerpAngle(c.ph, s.h, alpha), c.roll, c.pitch, s.steer, c.spin, braking ? 1 : 0);
  }
  for (let i = 0; i < AI_N; i++) fleet.auto(cars.length + i, ai[i].st.x, ai[i].st.y, ai[i].st.h, ai[i].st.vf, dt);
  fx.update(nowMs);
  for (let i = 0; i < PED_N; i++) { const p = peds[i]; if (i >= crowdShown && !(duo && duo.to === PED_CODE - i)) { people.hide(SLOT_PED + i); continue; } people.pose(SLOT_PED + i, duoPose(PED_CODE - i, { x: p.st.x, y: p.st.y, h: p.st.h, phase: p.phase, speed: p.amp, lift: p.z, tilt: p.tilt, hug: hugging(PED_CODE - i), lull: (hugged.get(PED_CODE - i) ?? 0) > nowMs, act: pedAct[i], actT: (nowMs - pedHitAt[i]) / 1000 }), nowMs / 1000); }
  if (mode === 'car') people.hide(SLOT_ME);
  renderRemotes(dt); renderHearts(); coins.update(nowMs / 1000);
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
    people.pose(SLOT_ME, duoPose(net.id, { x, y, h: lerpAngle(wPrev.h, walker.h, alpha), phase: walkPhase, speed: meBody.down > 0 ? 0 : speed, lift: meBody.z, tilt: meBody.tilt, hug: hugging(net.id), lull: lulled(), act: actOf(net.id), actT: actT(net.id) }), nowMs / 1000);
    // Caméra : le pouce droit la fait tourner ; sinon elle se replace doucement derrière la marche
    footYaw -= look.dx * foot.lookSens; look.dx = 0;
    if (!look.active && speed > 1.5) {
      let d = walker.h - footYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < 2.4) footYaw += d * Math.min(1, dt * foot.autoTurn);
    }
    const cx = Math.cos(footYaw), cy = Math.sin(footYaw);
    camera.position.set(x - cx * foot.camDist, foot.camHeight, -(y - cy * foot.camDist));
    tmp.set(x + cx * 2, 1.5, -(y + cy * 2));
    const dk = duoCamK(); if (dk > 0.001) { camera.position.lerp(duoCam.p, dk); tmp.lerp(duoCam.look, dk); }   // prise au sol : vue rapprochée, en fondu
    camera.lookAt(tmp);
    if (Math.abs(camera.fov - cam.fov) > 0.05) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  }
  let top = SLOT_ME; for (const rv of remoteVisuals.values()) if (rv.slot > top) top = rv.slot;
  void top; people.commit(camera.position.x, camera.position.z, SLOT_ME);
  camera.updateMatrixWorld(); fleet.commit(camera, foc.x, foc.y);
  if (!noDraw) renderer.render(scene, camera);
}

// --- Résolution dynamique : on baisse la finesse plutôt que de perdre en fluidité ---
let frames = 0, fpsT = 0, lowStreak = 0, shadowsOn = true, crowdShown = PED_N;
function perf(now: number): void {
  frames++;
  if (now - fpsT < 1000) return;
  const fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now;
  fpsEl.textContent = `${Math.round(fps)} i/s · ${renderer.info.render.calls} dc · x${pixelRatio.toFixed(2)}`;
  lowStreak = fps < 50 ? lowStreak + 1 : 0;
  if (lowStreak >= 2 && pixelRatio > PR_MIN) {
    pixelRatio = Math.max(PR_MIN, pixelRatio - 0.125); renderer.setPixelRatio(pixelRatio); resize(); lowStreak = 0;
  } else if (lowStreak >= 3 && shadowsOn) { shadowsOn = false; world.setShadows(false); lowStreak = 0; }
  else if (lowStreak >= 3 && crowdShown > 12) { crowdShown = 12; lowStreak = 0; }   // puis une foule plus clairsemée   // dernier recours : plus d'ombre dynamique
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
let noDraw = false;   // tests : calcule les poses (people.commit) sans dessiner, pour mesurer le corps dessiné sans le coût de swiftshader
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
    // Un instant sans rendu : l'horloge des tests et le pas du Mannequin avancent quand même (planches à pas longs, le rendu logiciel est lent)
    tick: () => { nowMs = testClock ?? performance.now(); syncNet(nowMs); },
    render: (draw = true) => { nowMs = testClock ?? performance.now(); syncNet(nowMs); if (mode === 'car') camH = cars[driving].s.h; noDraw = !draw; render(1, 1 / 60); noDraw = false; hudTick = 2; hud(nowMs); drawMap(); return renderer.info.render; },
    ai, fx, peds, world, meBody, dummyBody, statics: STATICS, setCrowd: (n: number) => { crowdShown = n; }, pedShown: (i: number) => people.shown(SLOT_PED + i),
    shot: (px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov = 35) => { camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.updateMatrixWorld(); world.update(nowMs / 1000, tx, -tz); fleet.commit(camera, tx, -tz); renderer.render(scene, camera); return renderer.info.render; },
    setCar: (i: number, o: Partial<CarState>) => Object.assign(cars[i].s, o),
    setWalker: (o: object, yaw?: number) => { Object.assign(walker, o); Object.assign(wPrev, { x: walker.x, y: walker.y, h: walker.h }); if (yaw !== undefined) footYaw = yaw; },
    enter: enterCar, exit: exitCar, send: netSend, hug, onHug, nearPlayer: () => nearPlayer, lulled, hugged, hugging, posing,
    punch, kick, acts, sendPunch, sendKick, sendHug, pedHitAt, takedown, sendTake, stick: setTouchStick, slotMe: SLOT_ME, slotOf: (code: number) => code === net.id ? SLOT_ME : remoteVisuals.get(code)?.slot ?? -1,
    duo: () => duo && { t: +duoTime(duo).toFixed(3), press: duo.press >= 0, choke: chokeOpen(duo), taps: duo.taps, turn: +duo.poh.toFixed(3) }, duoRoot: (code: number) => { const r = remotes.find(q => q.id === code), p = duoPose(code, { x: code === net.id ? walker.x : r?.x ?? 0, y: code === net.id ? walker.y : r?.y ?? 0, h: 0, phase: 0, speed: 0, lift: 0, tilt: 0 } as Pose); return p.ax === undefined ? null : { x: p.ax, y: p.ay, h: p.ah, act: p.act, t: p.actT, w: p.aw }; }, duoAll: () => duosAll.map(d => ({ from: d.from, to: d.to, ox: d.ox, oy: d.oy, h: d.h, t: +duoTime(d).toFixed(3), press: d.press >= 0, taps: d.taps })), sendDuo, sendChoke, sendDuoEnd, duoRequest, duoCam: () => ({ k: +duoCamK().toFixed(4), x: duoCam.p.x, y: -duoCam.p.z, z: duoCam.p.y }),
  };
  el('start').style.display = 'none'; started = true;
  render(1, 1 / 60);
} else requestAnimationFrame(frame);
