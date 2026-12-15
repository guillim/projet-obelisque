import * as THREE from 'three';
import { collideCars, IDLE_INPUT, makeCar, stepCar, type CarState } from '@shared/car';
import { fmtTime, makeLap, stepLap } from '@shared/lap';
import { makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { START_LINE, STATICS, WORLD } from '@shared/world';
import { buildCar, buildScene, buildWalker, type CarVisual } from './scene';
import { initInput, keyAction, look, readCarInput, readStick, releaseAll } from './input';
import { cam, car as carCfg, foot, initTuning } from './tuning';
import { muteAudio, unlockAudio, updateAudio } from './audio';

const TEST = location.hash === '#test';
const DT = 1 / 60;

const canvas = document.getElementById('gl') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const PR_MAX = Math.min(window.devicePixelRatio || 1, 1.5), PR_MIN = 0.75;
let pixelRatio = PR_MAX;
renderer.setPixelRatio(pixelRatio);

const scene = buildScene(renderer);
const camera = new THREE.PerspectiveCamera(cam.fov, 1, 0.5, 1200);

function resize(): void {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();

// --- État de jeu (objets simples et sérialisables : prêts pour le réseau) ---
interface CarEntity { s: CarState; px: number; py: number; ph: number; v: CarVisual; roll: number; pitch: number; spin: number; yawRate: number; accel: number }
const mkCar = (x: number, y: number, h: number, color: number): CarEntity => {
  const v = buildCar(color); scene.add(v.root);
  return { s: makeCar(x, y, h), px: x, py: y, ph: h, v, roll: 0, pitch: 0, spin: 0, yawRate: 0, accel: 0 };
};
const cars: CarEntity[] = [
  mkCar(START_LINE.x0 + 22, -40, Math.PI / 2, 0xd8583f),
  mkCar(-62, 34, -Math.PI / 2, 0x3f78c9),
  mkCar(24, 84, 0, 0xf0d9a0),
];
const carStates = cars.map(c => c.s);
const walker = makeWalker(cars[0].s.x + 2.7, cars[0].s.y - 1.2, Math.PI);
const wPrev = { x: walker.x, y: walker.y, h: walker.h };
const wv = buildWalker(0xe9b548); scene.add(wv.root);
const lap = makeLap();

let mode: 'foot' | 'car' = 'foot', driving = -1, nearCar = -1;
let started = false, acc = 0, last = 0;
let camH = 0, footYaw = Math.PI - 0.5, shake = 0, walkPhase = 0, actionHeld = false;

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
function enterCar(): void {
  if (mode !== 'foot' || nearCar < 0) return;
  const i = nearCar;
  withFade(() => { driving = i; camH = cars[i].s.h; setMode('car'); wv.root.visible = false; });
}
function exitCar(): void {
  if (mode !== 'car' || Math.abs(cars[driving].s.vf) > 4) return;
  const c = cars[driving].s;
  // Côté conducteur (gauche), sinon à droite, sinon derrière.
  const spots: [number, number][] = [[-Math.sin(c.h) * 1.9, Math.cos(c.h) * 1.9], [Math.sin(c.h) * 1.9, -Math.cos(c.h) * 1.9], [-Math.cos(c.h) * 3.6, -Math.sin(c.h) * 3.6]];
  const spot = spots.find(([dx, dy]) => !blocked(c.x + dx, c.y + dy)) ?? spots[0];
  withFade(() => {
    walker.x = wPrev.x = c.x + spot[0]; walker.y = wPrev.y = c.y + spot[1]; walker.h = wPrev.h = c.h; walker.vx = walker.vy = 0;
    footYaw = c.h; driving = -1; setMode('foot'); wv.root.visible = true;
  });
}
el('enter').addEventListener('click', enterCar);
exitBtn.addEventListener('click', exitCar);

function step(): void {
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i], s = c.s; c.px = s.x; c.py = s.y; c.ph = s.h;
    const vf0 = s.vf;
    stepCar(s, i === driving ? readCarInput() : IDLE_INPUT, carCfg, DT);
    c.yawRate = (s.h - c.ph) / DT; c.accel = (s.vf - vf0) / DT;
  }
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) collideCars(cars[i].s, cars[j].s, carCfg);

  if (mode === 'car') {
    const c = cars[driving];
    if (c.s.hit > 3) shake = Math.min(1, c.s.hit / 14);
    stepLap(lap, c.px, c.py, c.s.x, c.s.y, DT);
  } else {
    wPrev.x = walker.x; wPrev.y = walker.y; wPrev.h = walker.h;
    const st = readStick();
    const fx = Math.cos(footYaw), fy = Math.sin(footYaw);
    stepWalker(walker, fx * st.y + fy * st.x, fy * st.y - fx * st.x, foot, carStates, DT);
    nearCar = -1; let best = 3.8;
    for (let i = 0; i < cars.length; i++) { const d = Math.hypot(cars[i].s.x - walker.x, cars[i].s.y - walker.y); if (d < best) { best = d; nearCar = i; } }
  }
  const a = keyAction(); if (a && !actionHeld) { if (mode === 'foot') enterCar(); else exitCar(); } actionHeld = a;
}

const lapBox = el('lap'), lapTime = el('lapTime'), lapBest = el('lapBest'), kmh = el('kmh'), fpsEl = el('fps');
let flashUntil = 0, hudTick = 0;
function hud(now: number): void {
  if (lap.justFinished) { flashUntil = now + 2500; lapBox.classList.add('flash'); }
  if (flashUntil && now > flashUntil) { flashUntil = 0; lapBox.classList.remove('flash'); }
  if (++hudTick % 3) return;
  body.classList.toggle('near', mode === 'foot' && nearCar >= 0);
  exitBtn.classList.toggle('ok', mode === 'car' && Math.abs(cars[driving].s.vf) <= 4);
  lapTime.textContent = flashUntil ? fmtTime(lap.last) : lap.running ? fmtTime(lap.time) : '--:--.--';
  if (lap.best !== null) lapBest.textContent = 'Meilleur tour ' + fmtTime(lap.best);
  else if (lap.running) lapBest.textContent = 'Fais le tour de l\'obélisque';
  else lapBest.textContent = mode === 'foot' ? 'Monte dans une voiture' : 'Franchis la ligne à damier';
  if (mode === 'car') kmh.textContent = String(Math.round(Math.abs(cars[driving].s.vf) * 3.6));
}

const tmp = new THREE.Vector3();
function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t;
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
    c.spin -= s.vf * dt / 0.36; for (const w of c.v.wheels) w.rotation.z = c.spin;
  }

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
    wv.root.position.set(x, 0, -y); wv.root.rotation.y = lerpAngle(wPrev.h, walker.h, alpha);
    // Marche animée par code : balancement des jambes et des bras proportionnel à la vitesse
    walkPhase += speed * dt * 2.4;
    const amp = Math.min(1, speed / 5) * 0.85, sw = Math.sin(walkPhase) * amp;
    wv.legL.rotation.z = sw; wv.legR.rotation.z = -sw; wv.armL.rotation.z = -sw * 0.8; wv.armR.rotation.z = sw * 0.8;
    wv.body.position.y = Math.abs(Math.cos(walkPhase)) * 0.06 * amp;
    wv.body.rotation.z = -Math.min(1, speed / foot.speed) * 0.12;
    // Caméra : le pouce droit la fait tourner ; sinon elle se replace doucement derrière la marche
    footYaw -= look.dx * foot.lookSens; look.dx = 0;
    if (!look.active && speed > 1.5) {
      let d = walker.h - footYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) < 2.4) footYaw += d * Math.min(1, dt * foot.autoTurn);
    }
    const cx = Math.cos(footYaw), cy = Math.sin(footYaw);
    camera.position.set(x - cx * foot.camDist, foot.camHeight, -(y - cy * foot.camDist));
    tmp.set(x + cx * 2, 1.5, -(y + cy * 2)); camera.lookAt(tmp);
    if (Math.abs(camera.fov - cam.fov) > 0.05) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  }
  renderer.render(scene, camera);
}

// --- Résolution dynamique : on baisse la finesse plutôt que de perdre en fluidité ---
let frames = 0, fpsT = 0, lowStreak = 0;
function perf(now: number): void {
  frames++;
  if (now - fpsT < 1000) return;
  const fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now;
  fpsEl.textContent = `${Math.round(fps)} i/s · ${renderer.info.render.calls} dc · x${pixelRatio.toFixed(2)}`;
  lowStreak = fps < 50 ? lowStreak + 1 : 0;
  if (lowStreak >= 2 && pixelRatio > PR_MIN) {
    pixelRatio = Math.max(PR_MIN, pixelRatio - 0.125); renderer.setPixelRatio(pixelRatio); resize(); lowStreak = 0;
  }
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (started) {
    acc += dt; let n = 0;
    while (acc >= DT && n++ < 5) { step(); acc -= DT; }
    if (n > 5) acc = 0;
    if (mode === 'car') { const s = cars[driving].s; updateAudio(s.vf, readCarInput().throttle, s.slip); } else updateAudio(0, 0, 0, false);
    hud(now);
  }
  render(started ? acc / DT : 1, dt);
  perf(now);
}

initInput(); initTuning();
const startEl = el('start');
startEl.addEventListener('click', () => { unlockAudio(); started = true; startEl.style.display = 'none'; });
document.addEventListener('visibilitychange', () => { if (document.hidden) muteAudio(); else last = performance.now(); });
canvas.addEventListener('webglcontextlost', e => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => location.reload());

if (TEST) {
  // Mode test : pas de boucle ; les tests pilotent la simulation et demandent des images.
  startEl.style.display = 'none'; started = true;
  (window as unknown as Record<string, unknown>).__game = {
    cars: carStates, walker, lap, mode: () => mode, near: () => nearCar,
    step: (n: number) => { for (let i = 0; i < n; i++) step(); },
    render: () => { if (mode === 'car') camH = cars[driving].s.h; render(1, 1 / 60); hudTick = 2; hud(performance.now()); return renderer.info.render; },
    setCar: (i: number, o: Partial<CarState>) => Object.assign(cars[i].s, o),
    setWalker: (o: object, yaw?: number) => { Object.assign(walker, o); Object.assign(wPrev, { x: walker.x, y: walker.y, h: walker.h }); if (yaw !== undefined) footYaw = yaw; },
    enter: enterCar, exit: exitCar,
  };
  render(1, 1 / 60);
} else requestAnimationFrame(frame);
