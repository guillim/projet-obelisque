import * as THREE from 'three';
import { makeCar, stepCar, type CarState } from '@shared/car';
import { fmtTime, makeLap, stepLap } from '@shared/lap';
import { START_LINE } from '@shared/world';
import { buildCar, buildScene } from './scene';
import { initInput, readInput } from './input';
import { cam, car as carCfg, initTuning } from './tuning';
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
const visual = buildCar(0xd8583f);
scene.add(visual.root);

function resize(): void {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); resize();

// --- État de jeu (objets simples et sérialisables : prêts pour le réseau en M2) ---
const state: CarState = makeCar(START_LINE.x0 + 22, -40, Math.PI / 2);
const prev = { x: state.x, y: state.y, h: state.h };
const lap = makeLap();
let started = false, acc = 0, last = 0, yawRate = 0, accelLong = 0, wheelSpin = 0;
let camH = state.h, roll = 0, pitch = 0, shake = 0;

function step(): void {
  prev.x = state.x; prev.y = state.y; prev.h = state.h;
  const vf0 = state.vf;
  stepCar(state, readInput(), carCfg, DT);
  yawRate = (state.h - prev.h) / DT;
  accelLong = (state.vf - vf0) / DT;
  if (state.hit > 3) shake = Math.min(1, state.hit / 14);
  stepLap(lap, prev.x, prev.y, state.x, state.y, DT);
}

const el = (id: string) => document.getElementById(id)!;
const lapBox = el('lap'), lapTime = el('lapTime'), lapBest = el('lapBest'), kmh = el('kmh'), fpsEl = el('fps');
let flashUntil = 0, hudTick = 0;

function hud(now: number): void {
  if (lap.justFinished) { flashUntil = now + 2500; lapBox.classList.add('flash'); }
  if (flashUntil && now > flashUntil) { flashUntil = 0; lapBox.classList.remove('flash'); }
  if (++hudTick % 3) return;
  lapTime.textContent = flashUntil ? fmtTime(lap.last) : lap.running ? fmtTime(lap.time) : '--:--.--';
  if (lap.best !== null) lapBest.textContent = 'Meilleur tour ' + fmtTime(lap.best);
  else if (lap.running) lapBest.textContent = 'Fais le tour de l\'obélisque';
  kmh.textContent = String(Math.round(Math.abs(state.vf) * 3.6));
}

const tmp = new THREE.Vector3();
function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t;
}

function render(alpha: number, dt: number): void {
  const x = prev.x + (state.x - prev.x) * alpha, y = prev.y + (state.y - prev.y) * alpha;
  const h = lerpAngle(prev.h, state.h, alpha);
  visual.root.position.set(x, 0, -y);
  visual.root.rotation.y = h;
  // Effets cosmétiques : roulis en virage, tangage à l'accélération / au freinage
  const k = Math.min(1, dt * 8);
  roll += (THREE.MathUtils.clamp(state.vf * yawRate * 0.006 + state.slip * 0.012, -0.16, 0.16) - roll) * k;
  pitch += (THREE.MathUtils.clamp(accelLong * 0.0045, -0.07, 0.07) - pitch) * k;
  visual.chassis.rotation.x = roll; visual.chassis.rotation.z = pitch;
  for (const p of visual.frontWheels) p.rotation.y = state.steer;
  wheelSpin -= state.vf * dt / 0.36;
  for (const w of visual.wheels) w.rotation.z = wheelSpin;

  // Caméra de poursuite : suit le cap avec un léger retard, regarde devant la voiture
  camH = lerpAngle(camH, h - state.slip * 0.012, Math.min(1, dt * cam.stiffness));
  const sp = Math.min(1, Math.abs(state.vf) / carCfg.maxSpeed);
  const dist = cam.dist + sp * 1.6, cx = Math.cos(camH), cy = Math.sin(camH);
  shake *= Math.max(0, 1 - dt * 6);
  const sx = (Math.random() - 0.5) * shake * 0.5, sy = (Math.random() - 0.5) * shake * 0.4;
  camera.position.set(x - cx * dist + sx, cam.height + sy, -(y - cy * dist));
  tmp.set(x + Math.cos(h) * cam.lookAhead, 1.1, -(y + Math.sin(h) * cam.lookAhead));
  camera.lookAt(tmp);
  const fov = cam.fov + sp * sp * cam.fovBoost;
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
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
    updateAudio(state.vf, readInput().throttle, state.slip);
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
    state, lap, step: (n: number) => { for (let i = 0; i < n; i++) step(); },
    render: () => { camH = state.h; render(1, 1 / 60); hudTick = 2; hud(performance.now()); return renderer.info.render; },
    set: (o: Partial<CarState>) => Object.assign(state, o),
  };
  render(1, 1 / 60);
} else requestAnimationFrame(frame);
