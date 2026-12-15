// Contrôles : joystick dynamique à gauche, pédales à droite, clavier pour le debug.
import type { CarInput } from '@shared/car';

export const input: CarInput = { steer: 0, throttle: 0, brake: 0, handbrake: false };
const keys = new Set<string>();
const touch = { steer: 0, gas: false, brake: false, hand: false };

const JOY_R = 52;

export function initInput(): void {
  const zone = document.getElementById('joyzone')!, joy = document.getElementById('joy')!;
  const knob = document.getElementById('knob')!, hint = document.getElementById('joyhint')!;
  let id = -1, ox = 0;
  const end = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1; touch.steer = 0; joy.style.display = 'none';
  };
  zone.addEventListener('pointerdown', e => {
    if (id !== -1) return;
    id = e.pointerId; ox = e.clientX; zone.setPointerCapture(id);
    joy.style.display = 'block'; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px';
    knob.style.transform = 'translate(0px,0px)'; hint.style.display = 'none';
    e.preventDefault();
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    let dx = e.clientX - ox;
    // Le centre suit le pouce s'il dépasse : pas de zone morte en bout de course.
    if (dx > JOY_R) { ox += dx - JOY_R; dx = JOY_R; } else if (dx < -JOY_R) { ox += dx + JOY_R; dx = -JOY_R; }
    joy.style.left = ox + 'px';
    knob.style.transform = `translate(${dx}px,0px)`;
    const n = dx / JOY_R;
    touch.steer = Math.sign(n) * Math.pow(Math.abs(n), 1.35);   // plus fin autour du centre
  });
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);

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
  addEventListener('blur', () => { keys.clear(); touch.gas = touch.brake = touch.hand = false; touch.steer = 0; });
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (!(e.target as HTMLElement).closest('#panel')) e.preventDefault(); }, { passive: false });
}

export function readInput(): CarInput {
  const k = (...c: string[]) => c.some(x => keys.has(x));
  const kSteer = (k('ArrowLeft', 'KeyA', 'KeyQ') ? 1 : 0) - (k('ArrowRight', 'KeyD') ? 1 : 0);
  // Simulation : braquage positif = vers la gauche. Joystick vers la droite = négatif.
  input.steer = kSteer !== 0 ? kSteer : -touch.steer;
  input.throttle = touch.gas || k('ArrowUp', 'KeyW', 'KeyZ') ? 1 : 0;
  input.brake = touch.brake || k('ArrowDown', 'KeyS') ? 1 : 0;
  input.handbrake = touch.hand || k('Space');
  return input;
}
