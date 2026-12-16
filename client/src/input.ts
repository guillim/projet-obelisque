// Contrôles : joystick dynamique à gauche, zone de regard et boutons à droite, clavier pour le debug.
import type { CarInput } from '@shared/car';

const carInput: CarInput = { steer: 0, throttle: 0, brake: 0, handbrake: false };
const keys = new Set<string>();
const touch = { jx: 0, jy: 0, gas: false, brake: false, hand: false };
export const stick = { x: 0, y: 0 };            // x : droite, y : avant
export const look = { dx: 0, active: false };   // glissement horizontal accumulé (pixels)

const JOY_R = 52;

export function initInput(): void {
  const zone = document.getElementById('joyzone')!, joy = document.getElementById('joy')!;
  const knob = document.getElementById('knob')!, hint = document.getElementById('joyhint')!;
  let id = -1, ox = 0, oy = 0;
  const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; touch.jx = touch.jy = 0; joy.style.display = 'none'; };
  zone.addEventListener('pointerdown', e => {
    if (id !== -1) return;
    id = e.pointerId; ox = e.clientX; oy = e.clientY; zone.setPointerCapture(id);
    joy.style.display = 'block'; joy.style.left = ox + 'px'; joy.style.top = oy + 'px';
    knob.style.transform = 'translate(0px,0px)'; hint.style.display = 'none';
    e.preventDefault();
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const d = Math.hypot(dx, dy);
    // Le centre suit le pouce s'il dépasse : pas de zone morte en bout de course.
    if (d > JOY_R) { const k = (d - JOY_R) / d; ox += dx * k; oy += dy * k; dx -= dx * k; dy -= dy * k; }
    joy.style.left = ox + 'px'; joy.style.top = oy + 'px';
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    touch.jx = dx / JOY_R; touch.jy = -dy / JOY_R;
  });
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);

  const lz = document.getElementById('lookzone')!; let lid = -1, lx = 0;
  const lend = (e: PointerEvent) => { if (e.pointerId === lid) { lid = -1; look.active = false; } };
  lz.addEventListener('pointerdown', e => { if (lid !== -1) return; lid = e.pointerId; lx = e.clientX; lz.setPointerCapture(lid); look.active = true; e.preventDefault(); });
  lz.addEventListener('pointermove', e => { if (e.pointerId !== lid) return; look.dx += e.clientX - lx; lx = e.clientX; });
  lz.addEventListener('pointerup', lend); lz.addEventListener('pointercancel', lend);

  const pedal = (elId: string, key: 'gas' | 'brake' | 'hand') => {
    const el = document.getElementById(elId)!;
    const set = (v: boolean) => { touch[key] = v; el.classList.toggle('on', v); };
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); set(true); e.preventDefault(); });
    el.addEventListener('pointerup', () => set(false));
    el.addEventListener('pointercancel', () => set(false));
    el.addEventListener('contextmenu', e => e.preventDefault());
  };
  pedal('gas', 'gas'); pedal('brake', 'brake'); pedal('hand', 'hand');

  addEventListener('keydown', e => { keys.add(e.code); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', releaseAll);
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (!(e.target as HTMLElement).closest('#panel')) e.preventDefault(); }, { passive: false });
}

export function releaseAll(): void {
  keys.clear(); touch.gas = touch.brake = touch.hand = false;
  for (const id of ['gas', 'brake', 'hand']) document.getElementById(id)!.classList.remove('on');
}

const k = (...c: string[]) => c.some(x => keys.has(x));
export const keyAction = () => k('KeyE', 'Enter');
export const keyPunch = () => k('KeyF');
export const keyTake = () => k('KeyG');
export const keyKick = () => k('KeyH');
// Bouton d'action immédiate : réagit dès que le doigt se pose (un « click » arrive trop tard pour un geste vif).
export function tapButton(id: string, fn: () => void): void {
  const b = document.getElementById(id)!;
  b.addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
  b.addEventListener('contextmenu', e => e.preventDefault());
}

/** Tests : pose le joystick tactile (x : droite, y : avant, norme ≤ 1). */
export function setTouchStick(x: number, y: number): void { touch.jx = x; touch.jy = y; }

export function readStick(): typeof stick {
  const kx = (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA', 'KeyQ') ? 1 : 0);
  const ky = (k('ArrowUp', 'KeyW', 'KeyZ') ? 1 : 0) - (k('ArrowDown', 'KeyS') ? 1 : 0);
  stick.x = kx || touch.jx; stick.y = ky || touch.jy;
  return stick;
}

export function readCarInput(): CarInput {
  const kSteer = (k('ArrowLeft', 'KeyA', 'KeyQ') ? 1 : 0) - (k('ArrowRight', 'KeyD') ? 1 : 0);
  const n = Math.max(-1, Math.min(1, touch.jx));
  // Simulation : braquage positif = vers la gauche. Plus fin autour du centre.
  carInput.steer = kSteer !== 0 ? kSteer : -Math.sign(n) * Math.pow(Math.abs(n), 1.35);
  carInput.throttle = touch.gas || k('ArrowUp', 'KeyW', 'KeyZ') ? 1 : 0;
  carInput.brake = touch.brake || k('ArrowDown', 'KeyS') ? 1 : 0;
  carInput.handbrake = touch.hand || k('Space');
  return carInput;
}
