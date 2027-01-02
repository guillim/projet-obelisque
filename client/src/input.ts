// Contrôles : joystick dynamique à gauche (marche à pied et conduite), zone de regard et boutons (dont le frein à main) à droite, clavier pour le debug.
import type { CarInput } from '@shared/car';

const carInput: CarInput = { steer: 0, throttle: 0, brake: 0, handbrake: false };
const keys = new Set<string>();
const touch = { jx: 0, jy: 0, frein: false };
const CAR_DEAD = 0.15;                         // zone morte verticale : tourner pouce au repos ne fait pas avancer
export const stick = { x: 0, y: 0 };            // x : droite, y : avant
export const look = { dx: 0, dy: 0, active: false, tapes: 0, vu: 0 };   // glissement accumulé (pixels) ; tapes : touches brèves sans glisser, à consommer ; vu : tout le glissement depuis le départ (T1440)

const JOY_R = 52;
// Un toucher qui commence sur un bouton (⚙, MONTER, POING…) n'est jamais pris par le joystick ni par le regard (T27).
const onButton = (e: PointerEvent) => document.elementsFromPoint(e.clientX, e.clientY).some(x => x.closest('button'));

// Indice de conduite (B23) : ◀ ▶ ▲ ▼ à la première prise du volant, une seule fois par partie. Ôté à la descente ; après
// INDICE_MIN_MS seulement, au toucher du joystick ou dès que le pouce pousse ou tire (sinon un pouce déjà posé en montant
// l'ôtait avant qu'on le voie) ; sinon il s'efface seul (index.html). Joystick tenu : les flèches sans l'anneau (.tenu).
const INDICE_MIN_MS = 2000;
let conduiteVue = false, conduiteT = 0;
const encoreDu = (h: HTMLElement) => h.classList.contains('conduite') && performance.now() - conduiteT < INDICE_MIN_MS;
export function indiceConduite(auVolant: boolean): void {
  const h = document.getElementById('joyhint')!;
  if (auVolant && !conduiteVue) {
    conduiteVue = true; conduiteT = performance.now(); h.classList.add('conduite'); h.style.display = '';
    if (document.getElementById('joy')!.style.display === 'block') h.classList.add('tenu');
  }
  else if (h.classList.contains('conduite')) h.style.display = 'none';
}

export function initInput(): void {
  const zone = document.getElementById('joyzone')!, joy = document.getElementById('joy')!;
  const knob = document.getElementById('knob')!, hint = document.getElementById('joyhint')!;
  let id = -1, ox = 0, oy = 0;
  const end = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; touch.jx = touch.jy = 0; joy.style.display = 'none'; };
  zone.addEventListener('pointerdown', e => {
    if (id !== -1 || onButton(e)) return;
    id = e.pointerId; ox = e.clientX; oy = e.clientY; zone.setPointerCapture(id);
    joy.style.display = 'block'; joy.style.left = ox + 'px'; joy.style.top = oy + 'px';
    knob.style.transform = 'translate(0px,0px)';
    if (encoreDu(hint)) hint.classList.add('tenu'); else hint.style.display = 'none';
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
    if (hint.classList.contains('conduite') && !encoreDu(hint) && Math.abs(touch.jy) > CAR_DEAD) hint.style.display = 'none';
  });
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);

  const lz = document.getElementById('lookzone')!; let lid = -1, lx = 0, ly = 0, lt = 0, lm = 0;
  const lend = (e: PointerEvent) => { if (e.pointerId === lid) { lid = -1; look.active = false; if (e.type === 'pointerup' && e.timeStamp - lt < 220 && lm < 14 && !surCoin()) look.tapes++; } };
  // T752 : un appui dans le coin du rechargement ne commande rien (poussée à skis, vue des manèges)
  const surCoin = () => { const r = document.getElementById('coin')?.getBoundingClientRect(); return !!r && lx >= r.left && ly < r.bottom; };
  lz.addEventListener('pointerdown', e => { if (lid !== -1 || onButton(e)) return; lid = e.pointerId; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; lm = 0; lz.setPointerCapture(lid); look.active = true; e.preventDefault(); });
  lz.addEventListener('pointermove', e => { if (e.pointerId !== lid) return; look.dx += e.clientX - lx; look.dy += e.clientY - ly; look.vu += Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly); lm += Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly); lx = e.clientX; ly = e.clientY; });
  lz.addEventListener('pointerup', lend); lz.addEventListener('pointercancel', lend);

  // Une touche tapée dans un champ de saisie (pseudo, réglages) appartient au champ : ni annulée, ni comptée comme touche du jeu.
  const editable = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  addEventListener('keydown', e => { if (editable(e.target)) return; keys.add(e.code); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', releaseAll);
  // Zoom : voir le script « zoom » d'index.html (T450). Page restée agrandie (.loupe) : deux doigts peuvent la réduire.
  document.addEventListener('touchmove', e => { if (e.touches.length < 2 || !document.documentElement.classList.contains('loupe')) e.preventDefault(); }, { passive: false });
}

export function releaseAll(): void {
  keys.clear(); touch.jx = touch.jy = 0; touch.frein = false;
}
/** Bouton FREIN À MAIN tenu ou lâché (jeu/actions/frein.ts). */
export const tenirFrein = (oui: boolean) => { touch.frein = oui; };
export const freinTenu = () => touch.frein || k('Space');

export const heldKeys = () => [...keys];   // crochet de test
const k = (...c: string[]) => c.some(x => keys.has(x));
// Une des touches tenue (codes KeyboardEvent.code) : touches des actions (jeu/actions.ts)
export const touchesTenues = (c: string[]) => c.some(x => keys.has(x));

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
  // Un seul pouce : avant = gaz proportionnel, arrière = frein puis marche arrière (géré par la sim).
  const v = Math.max(-1, Math.min(1, touch.jy));
  const a = Math.abs(v) > CAR_DEAD ? (Math.abs(v) - CAR_DEAD) / (1 - CAR_DEAD) : 0;
  carInput.throttle = k('ArrowUp', 'KeyW', 'KeyZ') ? 1 : v > 0 ? a : 0;
  carInput.brake = k('ArrowDown', 'KeyS') ? 1 : v < 0 ? a : 0;
  carInput.handbrake = freinTenu();                // bouton tenu du pouce droit, ou barre d'espace
  return carInput;
}
