// Piétons d'ambiance : promeneurs qui flânent sur le terre-plein, les trottoirs et la demi-place piétonne, et s'écartent des joueurs.
import { makeWalker, stepWalker, type WalkerState } from './walker';
import type { CarState } from './car';
import { PED_ZONES, WORLD } from './world';

// z : hauteur au-dessus du sol ; vz : vitesse verticale ; tilt : 0 debout → π/2 couché ; down : secondes restantes au sol.
// stun : secondes restantes à tituber après un coup de poing (absent ou 0 : rien).
// take : 1 pendant qu'elle est à terre après un plaquage (elle glisse au sol au lieu d'être projetée en l'air).
export interface Ped { hold?: number; stun?: number; take?: number; st: WalkerState; tx: number; ty: number; zone: number; speed: number; wait: number; phase: number; amp: number; z: number; vz: number; tilt: number; down: number; spin: number }

// Durée du relevé (s) : tilt redescend de π/2 à 0 en ce temps (c'est la durée du clip « se relever »). La personne ne se déplace pas tant qu'elle n'est pas
// sur ses pieds : la main est rendue à GETUP_FREE (part du relevé accomplie), soit tant que tilt > GETUP_HOLD ; l'animation fond alors le clip dans la marche.
export const GETUP_S = 1, GETUP_RATE = Math.PI / 2 / GETUP_S, GETUP_FREE = 0.65, GETUP_HOLD = (1 - GETUP_FREE) * Math.PI / 2;

// Projette un promeneur : vitesse horizontale héritée du choc, petit saut, chute puis quelques secondes au sol.
// Il part à la renverse : son dos se tourne vers là où il est projeté (cap visé = face à ce qui l'a heurté), à vitesse bornée, voir stepKnocked.
export function knockPed(p: Ped, vx: number, vy: number): void {
  const sp = Math.hypot(vx, vy);
  p.st.vx = vx * 1.05; p.st.vy = vy * 1.05; p.vz = Math.min(6.5, 1.5 + sp * 0.32); p.z = Math.max(p.z, 0.05); p.down = 3.2 + Math.min(2, sp * 0.1);
  p.spin = (sp > 0.1 ? Math.atan2(-vy, -vx) : p.st.h); p.wait = 0; p.stun = 0; p.take = 0; p.hold = 0;
}
// Coup de poing reçu depuis (fromX, fromY) : la personne fait un pas court (environ 0,27 m en 0,3 s) à l'opposé du coup, sans tomber.
// Frappée de face ou de côté elle recule en faisant face au coup ; frappée de dos elle trébuche vers l'avant, sans se retourner.
export function staggerPed(p: Ped, fromX: number, fromY: number, secs: number, speed = 1.8): void {
  const dx = p.st.x - fromX, dy = p.st.y - fromY, d = Math.hypot(dx, dy) || 1, back = Math.cos(p.st.h) * dx + Math.sin(p.st.h) * dy > 0.3 * d;
  p.st.vx = dx / d * speed; p.st.vy = dy / d * speed; p.spin = back ? Math.atan2(dy, dx) : Math.atan2(-dy, -dx); p.stun = secs; p.wait = 0;
}
// Plaquage reçu : la personne part à la renverse dans la direction (dirX, dirY) (vecteur unité), face à l'opposé, glisse environ 1,1 m
// et reste `secs` secondes à terre. Pas de vol : elle garde le contact du sol, décor et voitures l'arrêtent (voir stepKnocked).
// slide = false : pas la place de reculer, elle tombe sur place.
export function takedownPed(p: Ped, dirX: number, dirY: number, secs: number, slide = true): void {
  const v = slide ? 4.6 : 0; p.st.vx = dirX * v; p.st.vy = dirY * v; p.spin = Math.atan2(-dirY, -dirX); p.down = secs; p.take = 1; p.stun = 0; p.wait = 0; p.z = 0; p.vz = 0;
}
// Câlin reçu : la personne s'arrête et se tourne vers (fromX, fromY) pendant `secs` secondes, puis reprend sa route (voir stepPeds). Sans effet si elle est à terre ou titube.
export function holdPed(p: Ped, fromX: number, fromY: number, secs: number): boolean {
  if (p.down > 0 || p.tilt > 0 || p.stun || (p.hold ?? 0) > 0) return false;
  p.hold = secs; p.spin = Math.atan2(fromY - p.st.y, fromX - p.st.x); p.wait = 0; return true;
}
const STUN_CFG = { speed: 0, accel: 6 }, TAKE_CFG = { speed: 0, accel: 9.5 };
// Fait avancer une personne qui titube : elle freine sur sa lancée (décor et voitures l'arrêtent). Renvoie false quand elle a repris ses esprits.
export function stepStun(p: Ped, cars: readonly CarState[], dt: number): boolean {
  const s = p.st, h = s.h; stepWalker(s, 0, 0, STUN_CFG, cars, dt);                    // le cap ne suit pas la vitesse : il va vers p.spin
  const d = p.spin - h; s.h = h + Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, 12 * dt);
  p.amp = Math.hypot(s.vx, s.vy); p.stun = Math.max(0, (p.stun ?? 0) - dt);
  return p.stun > 0;
}
// Zones de promenade : voir PED_ZONES. Un promeneur garde sa zone ; la liste ci-dessous donne la zone de chacun, dans l'ordre.
// Sur 36 : 16 sur la demi-place piétonne de l'est (zones 13 à 17), 6 sur le terre-plein, 14 dans les anciens fossés et sur les
// trottoirs. Les 12 premiers (seuls affichés quand le garde-fou de performance réduit la foule) gardent ce mélange.
const ZONES = PED_ZONES;
const WEIGHTS = [13, 0, 14, 3, 13, 15, 0, 4, 16, 1, 13, 9, 17, 0, 14, 2, 13, 15, 5, 11, 13, 0, 6, 10, 14, 4, 16, 0, 13, 7, 3, 15, 17, 12, 0, 8];
const CFG = { speed: 1, accel: 7 }, NO_CARS: never[] = [];
function rnd(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function makePeds(n: number, seed = 77): Ped[] {
  const r = rnd(seed), out: Ped[] = [];
  for (let i = 0; i < n; i++) {
    const zone = WEIGHTS[i % WEIGHTS.length], z = ZONES[zone];
    const p: Ped = { st: makeWalker(z[0] + r() * (z[1] - z[0]), z[2] + r() * (z[3] - z[2]), r() * 6), tx: 0, ty: 0, zone, speed: 1.1 + r() * 0.6, wait: r() * 3, phase: r() * 6, amp: 0, z: 0, vz: 0, tilt: 0, down: 0, spin: 0 };
    p.tx = z[0] + r() * (z[1] - z[0]); p.ty = z[2] + r() * (z[3] - z[2]); out.push(p);
  }
  return out;
}

// Fait avancer un corps renversé : vol balistique, glissade, temps au sol. Renvoie false quand il peut se relever.
// cars : voitures qui arrêtent une personne plaquée (un corps projeté par une voiture, lui, vole librement).
export function stepKnocked(p: Ped, dt: number, cars: readonly CarState[] = NO_CARS): boolean {
  const s = p.st;
  if (p.take) {   // plaquée : elle glisse en freinant, se tourne face à la poussée et se couche ; le compte à rebours court dès le contact
    const h = s.h; stepWalker(s, 0, 0, TAKE_CFG, cars, dt);
    // Poussée de dos ou de côté : elle ne pivote pas debout ; elle se retourne en tombant, à vitesse bornée, une fois le corps en train de basculer
    const d = Math.atan2(Math.sin(p.spin - h), Math.cos(p.spin - h)), turn = p.tilt > 0.25 ? 7.5 * dt : 0; s.h = h + Math.max(-turn, Math.min(turn, d));
    p.tilt = Math.min(Math.PI / 2, p.tilt + 2.6 * dt); p.amp = 0; p.down -= dt;
    if (p.down <= 0) { p.down = 0; p.take = 0; s.vx = s.vy = 0; return false; }
    return true;
  }
  p.vz -= 16 * dt; p.z += p.vz * dt; s.x += s.vx * dt; s.y += s.vy * dt;
  if (p.z <= 0) { p.z = 0; if (p.vz < -3) p.vz = -p.vz * 0.25; else p.vz = 0; const f = Math.max(0, 1 - 6 * dt); s.vx *= f; s.vy *= f; }
  s.x = Math.max(-WORLD.halfW + 1, Math.min(WORLD.halfW - 1, s.x)); s.y = Math.max(-WORLD.halfH + 1, Math.min(WORLD.halfH - 1, s.y));
  const d = Math.atan2(Math.sin(p.spin - s.h), Math.cos(p.spin - s.h)), turn = 9 * dt; s.h += Math.max(-turn, Math.min(turn, d));   // heurté de dos ou de côté : il vrille en l'air
  p.tilt = Math.min(Math.PI / 2, p.tilt + 9 * dt); p.amp = 0;
  if (p.z === 0 && Math.hypot(s.vx, s.vy) < 0.3) p.down -= dt;
  if (p.down <= 0) { p.down = 0; s.vx = s.vy = 0; return false; }
  return true;
}
export function makeBody(st: WalkerState): Ped { return { st, tx: 0, ty: 0, zone: 0, speed: 0, wait: 0, phase: 0, amp: 0, z: 0, vz: 0, tilt: 0, down: 0, spin: 0 }; }

let seedCounter = 1;
// cars : voitures qui arrêtent un promeneur qui titube (en marche normale, les promeneurs restent dans leur zone, à l'écart des voitures).
export function stepPeds(peds: Ped[], avoid: readonly { x: number; y: number; fast: boolean }[], dt: number, cars: readonly CarState[] = NO_CARS): void {
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i], s = p.st, z = ZONES[p.zone];
    if (p.down > 0) {
      if (!stepKnocked(p, dt, cars)) { p.tx = Math.max(z[0], Math.min(z[1], s.x)); p.ty = Math.max(z[2], Math.min(z[3], s.y)); p.wait = 0.3; }
      continue;
    }
    if (p.hold) {                                                                    // câlin : immobile, face à qui la serre, puis elle repart
      stepWalker(s, 0, 0, STUN_CFG, NO_CARS, dt); const d = Math.atan2(Math.sin(p.spin - s.h), Math.cos(p.spin - s.h)); s.h += d * Math.min(1, 12 * dt);
      p.amp = 0; p.hold = Math.max(0, p.hold - dt); if (p.hold === 0) { p.wait = 0.6; p.tx = Math.max(z[0], Math.min(z[1], s.x)); p.ty = Math.max(z[2], Math.min(z[3], s.y)); }
      continue;
    }
    if (p.stun) { if (!stepStun(p, cars, dt)) p.wait = 0.5; continue; }           // titube après un coup de poing
    if (p.tilt > 0) { p.tilt = Math.max(0, p.tilt - GETUP_RATE * dt); if (p.tilt > GETUP_HOLD) { CFG.speed = 0; stepWalker(s, 0, 0, CFG, NO_CARS, dt); p.amp = 0; continue; } }   // se relève, sans se déplacer avant d'être sur ses pieds
    const outside = s.x < z[0] - 0.5 || s.x > z[1] + 0.5 || s.y < z[2] - 0.5 || s.y > z[3] + 0.5;   // projeté sur la chaussée : il regagne sa zone
    let dx = p.tx - s.x, dy = p.ty - s.y; const d = Math.hypot(dx, dy);
    let speed = p.speed;
    if (p.wait > 0) { p.wait -= dt; dx = dy = 0; }
    else if (d < 0.8) {
      // Arrivé : petite pause, puis nouvelle destination dans la même zone
      seedCounter = (seedCounter * 1103515245 + 12345 + i) >>> 0; const a = (seedCounter & 0xffff) / 65536, b = ((seedCounter >>> 16) & 0xffff) / 65536;
      p.tx = z[0] + a * (z[1] - z[0]); p.ty = z[2] + b * (z[3] - z[2]); p.wait = a * 2.5; dx = dy = 0;
    } else { dx /= d; dy /= d; }
    // S'écarte des joueurs ; presse le pas devant une voiture
    for (let k = 0; k < avoid.length; k++) {
      const ax = s.x - avoid[k].x, ay = s.y - avoid[k].y, ad = Math.hypot(ax, ay), reach = avoid[k].fast ? 9 : 2.2;
      if (ad < reach && ad > 0.01) { const w = (1 - ad / reach) * (avoid[k].fast ? 3 : 1.6); dx += ax / ad * w; dy += ay / ad * w; if (avoid[k].fast) speed = 3.6; p.wait = 0; }
    }
    const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
    CFG.speed = speed;
    stepWalker(s, dx, dy, CFG, NO_CARS, dt);
    // Reste dans sa zone (ne descend pas sur la chaussée ouverte aux voitures)
    if (!outside) { if (s.x < z[0]) s.x = z[0]; if (s.x > z[1]) s.x = z[1]; if (s.y < z[2]) s.y = z[2]; if (s.y > z[3]) s.y = z[3]; }
    const v = Math.hypot(s.vx, s.vy); p.phase += v * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (v - 2.2) / 3))); p.amp = v;   // amp = vitesse (m/s), lue par l'animation
  }
}
