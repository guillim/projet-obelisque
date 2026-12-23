// Biathlon du monde de Noël, côté jeu (règles : shared/biathlon.ts) : course à skis d'arche en arche, tir couché puis debout au stand. En joue, la
// vue passe dans l'œilleton ; joystick ou pouce droit déplacent la visée, le pouls la fait bouger. On peut aussi tirer sans courir.
import * as THREE from 'three';
import { arrivee, course, epaule, feu, finTir, flottement, manquees, mire, OEIL, partirCourse, PENALITE, pouls, presDuDepart, presDuPoste, prochain, REPOS, stepCourse, tir, TOURS, viser, type Posture } from '@shared/biathlon';
import { SKIS } from '@shared/glisse';
import { STAND } from '@shared/noel';
import { groundAt } from '@shared/world';
import { cacher, enNoel, montrerPorte } from '../decor/noel';
import { coeur, coupDeFeu, culasse, ding, plaque } from '../audio';
import { look, readStick } from '../input';
import { body, camera, DT, meBody, people, SLOT_ME, walker } from './monde';
import { mode } from './voiture';
import { equip, presGelee, setEpaulee } from './noel';
import { free } from '@shared/actor';

export const T = tir(), C = course();
let b = REPOS, coupure = 0, suivante: Posture = 1, record: number | null = null, msg = '', msgT = 0, battu = 0, tombe = -1;
try { const r = parseFloat(localStorage.getItem('obelisque.biathlon') ?? ''); if (r > 0) record = r; } catch { /* ignoré */ }
export const enTir = () => T.on;
export const pouls_ = () => b;
const debout = () => mode === 'foot' && enNoel() && free(meBody);
export const peutTirer = () => debout() && !T.on && presDuPoste(walker.x, walker.y) && (C.ph === 'non' || C.ph === 'fini');
export const peutPartir = () => debout() && equip === SKIS && presDuDepart(walker.x, walker.y) && (C.ph === 'non' || C.ph === 'fini');
function dire(t: string, s = 2.4): void { msg = t; msgT = s; }
export function partir(): void { if (peutPartir()) { partirCourse(C); dire('PRÊT…', 3); } }
export function abandonner(): void { if (T.on) baisser(); C.ph = 'non'; msgT = 0; montrerPorte(null); }
export function enJoue(): void { if (peutTirer()) { epauler(suivante); suivante = suivante === 1 ? 2 : 1; } }
function epauler(p: Posture): void {
  epaule(T, p); setEpaulee(true); coupure = 0; look.dx = look.dy = 0; tombe = -1; for (let k = 0; k < 5; k++) cacher(k, false);
  walker.x = STAND.x; walker.y = STAND.y0; walker.h = Math.PI / 2; walker.vx = walker.vy = 0; dire(p === 1 ? 'TIR COUCHÉ' : 'TIR DEBOUT', 1.6);
}
function baisser(): void { T.on = false; setEpaulee(false); look.dx = look.dy = 0; }
export function tirer(): void {
  const r = feu(T, b); if (r === -2) return;
  coupDeFeu(); if (T.balles) culasse(); if (r >= 0) { plaque(); cacher(r, true); tombe = r; }
}
export function stepBiathlon(): void {
  if (!enNoel()) { if (T.on || C.ph !== 'non') { abandonner(); } return; }
  if (msgT > 0) msgT -= DT;
  const v = Math.hypot(walker.vx, walker.vy); b = pouls(b, mode === 'foot' && !T.on ? v / 10 : 0, DT);
  if (mode !== 'foot' || (C.ph !== 'non' && C.ph !== 'fini' && equip !== SKIS)) { if (C.ph !== 'non' || T.on) abandonner(); return; }
  if (T.on) {
    if (!free(meBody)) { baisser(); if (C.ph === 'tir') finTir(C, manquees(T)); }
    const s = readStick(), k = 0.030 * DT; viser(T, s.x * Math.abs(s.x) * k + look.dx * 0.00016, s.y * Math.abs(s.y) * k - look.dy * 0.00016, DT); look.dx = look.dy = 0; coupure = Math.min(1, coupure + DT * 3);
    battu += DT * b / 60; if (battu >= 1) { battu -= 1; coeur(0.35 + 0.65 * (b - 60) / 120); }
    if (T.fin > 1.3) { const m = manquees(T); baisser(); dire(m === 0 ? 'SANS-FAUTE !' : m === 1 ? '1 MANQUÉE' : m + ' MANQUÉES'); if (m === 0) ding(true); if (C.ph === 'tir') { if (m) dire(`${m} MANQUÉE${m > 1 ? 'S' : ''}  +${m * PENALITE} s`); finTir(C, m); } }
  }
  const e = stepCourse(C, walker.x, walker.y, DT);
  if (e === 'depart') { dire('PARTEZ !', 1.4); ding(true); } else if (e === 'porte') ding(); else if (e === 'tir') epauler(C.tour === 0 ? 1 : 2);
  if (C.ph === 'decompte') { walker.vx *= 0.8; walker.vy *= 0.8; dire(String(Math.max(1, Math.ceil(-C.t))), 0.3); }
  if (arrivee(C, walker.x, walker.y)) { ding(true); const n = record === null || C.total < record; if (n) { record = C.total; try { localStorage.setItem('obelisque.biathlon', String(record)); } catch { /* ignoré */ } } dire((n ? 'RECORD ! ' : 'ARRIVÉE ') + duree(C.total), 6); }
  const p = prochain(C); montrerPorte(p, p && 'h' in p ? (p as { h: number }).h : Math.PI / 2);
}
export const duree = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

// --- Vue de tir ---
const dir = new THREE.Vector3(), DEMI = 2.75 * Math.PI / 180;
/** La caméra passe à l'œil du tireur, derrière sa carabine. */
export function vueTir(): void {
  if (!T.on) return;
  const [a, e] = mire(T, b), z = groundAt(STAND.x, STAND.y0) + OEIL[T.p]; people.hide(SLOT_ME);
  camera.position.set(STAND.x, z, -STAND.y0 + 0.02); dir.set(Math.tan(a), Math.tan(e), -1).add(camera.position); camera.lookAt(dir);
  const f = 2 * Math.atan(Math.tan(DEMI) / Math.min(1, camera.aspect)) * 180 / Math.PI; camera.fov = f + (1 - coupure) ** 2 * 26; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

// --- Affichage ---
let hudE: HTMLElement | null = null;
const el = (c: string) => hudE!.querySelector(c) as HTMLElement;
export function hudBiathlon(): void {
  const actif = enNoel(); if (!actif && !hudE) return;
  if (!hudE) {
    const st = document.createElement('style'); st.textContent = `#biathlon{position:fixed;inset:0;pointer-events:none;z-index:2;display:none;color:#fff;font-weight:800;text-align:center;text-shadow:0 1px 6px rgba(6,16,44,.75)}#biathlon.on{display:block}
#biathlon .oeil{position:absolute;inset:0;display:none;background:radial-gradient(circle at 50% 50%,rgba(0,0,0,0) 0,rgba(0,0,0,0) 33vmin,rgba(4,8,18,.55) 36vmin,rgba(4,8,18,.94) 43vmin,#04080f 52vmin)}#biathlon.vise .oeil{display:block}
#biathlon .oeil i{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:50%;border:1.1vmin solid rgba(8,11,18,.92);width:16vmin;height:16vmin;box-shadow:0 0 0 .25vmin rgba(255,255,255,.18),inset 0 0 0 .2vmin rgba(255,255,255,.2)}#biathlon .oeil i+i{width:66vmin;height:66vmin;border:1.6vmin solid #060a12;box-shadow:none}
#biathlon .oeil u{position:absolute;left:50%;top:58vmin;width:1.2vmin;height:40vmin;margin-left:-.6vmin;background:#060a12;top:calc(50% + 8.6vmin)}
#biathlon .plaques{position:absolute;left:50%;top:calc(50% - 44vmin);transform:translate(-50%,-50%);display:none;gap:1.6vmin}#biathlon.vise .plaques{display:flex}#biathlon .plaques b{width:5.4vmin;height:5.4vmin;border-radius:50%;background:#0b0f17;border:.5vmin solid #f4f7fb;transition:background .15s}#biathlon .plaques b.ok{background:#f4f7fb}
#biathlon .bas{position:absolute;left:50%;top:calc(50% + 44vmin);transform:translate(-50%,-50%);display:none;font-size:15px;gap:14px;align-items:center;white-space:nowrap}#biathlon.vise .bas{display:flex}#biathlon .bas em{font-style:normal;color:#ff5a66}#biathlon .bas s{text-decoration:none;letter-spacing:3px}
#biathlon .msg{position:absolute;left:0;right:0;top:27%;font-size:clamp(24px,8vmin,50px);letter-spacing:.06em;opacity:0;transition:opacity .2s}#biathlon .msg.on{opacity:1}#biathlon.vise .msg{top:14%;font-size:22px}
#biathlon .chrono{position:absolute;left:50%;top:calc(58px + env(safe-area-inset-top));transform:translateX(-50%);font-size:15px;background:rgba(10,24,58,.62);padding:6px 14px;border-radius:99px;display:none;white-space:nowrap}#biathlon.course .chrono{display:block}
#tirer,#abandon{z-index:4}#gelee{position:fixed;left:50%;bottom:calc(122px + var(--sb));transform:translateX(-50%);font-size:13px;font-style:italic;color:rgba(255,255,255,.94);text-shadow:0 1px 5px rgba(0,0,0,.6);opacity:0;transition:opacity .35s;pointer-events:none;white-space:nowrap}#gelee.on{opacity:1}
body.vise #crosshair,body.vise #punch,body.vise #kick,body.vise #take,body.vise #enter,body.vise #emote,body.vise #hug,body.vise #balloon,body.vise #batte,body.vise #glisser,body.vise #patins,body.vise #skis,body.vise #joyhint{display:none!important}`;
    document.head.append(st); hudE = document.createElement('div'); hudE.id = 'biathlon'; hudE.innerHTML = '<div class="oeil"><i></i><i></i><u></u></div><div class="plaques"><b></b><b></b><b></b><b></b><b></b></div><div class="bas"><em></em><s></s></div><div class="chrono"></div><div class="msg"></div><div id="gelee">Prise dans la glace : elle ne démarrera pas.</div>'; document.body.append(hudE);
  }
  const crs = actif && C.ph !== 'non' && C.ph !== 'fini'; hudE.classList.toggle('on', actif); hudE.classList.toggle('vise', T.on); hudE.classList.toggle('course', crs && !T.on); body.classList.toggle('vise', T.on);
  if (!actif) return;
  if (T.on) { hudE.querySelectorAll('.plaques b').forEach((x, k) => x.classList.toggle('ok', T.touche[k])); el('.bas em').textContent = `♥ ${Math.round(b)}`; el('.bas s').textContent = '●'.repeat(T.balles) + '○'.repeat(5 - T.balles); }
  if (crs) el('.chrono').textContent = `${duree(Math.max(0, C.t))}${C.pen ? ` +${C.pen * PENALITE} s` : ''} · ${C.tour >= TOURS ? 'ARRIVÉE' : `TOUR ${C.tour + 1}/${TOURS}`} · ♥ ${Math.round(b)}`;
  el('#gelee').classList.toggle('on', !T.on && mode === 'foot' && presGelee());
  const m = el('.msg'); m.classList.toggle('on', msgT > 0); if (msgT > 0) m.textContent = msg;
}
export const etatBiathlon = () => ({ tir: { ...T, touche: [...T.touche], mire: mire(T, b), flot: flottement(T.t, b, T.p) }, course: { ...C }, but: prochain(C), pouls: b, record, suivante, tombe });
