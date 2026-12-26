// Biathlon du monde de Noël, côté jeu (règles : shared/biathlon.ts) : course à skis entre les drapeaux, flèches au sol jusqu'au but, tir couché puis
// debout au stand. En joue, la vue passe dans l'œilleton ; joystick ou pouce droit déplacent la visée, le pouls la fait bouger. L'entraînement
// au tir se fait sans courir : posture et souffle au choix, les plaques se relèvent toutes seules.
import * as THREE from 'three';
import { abscisse, arrivee, AVANCE, chemin, chercher, course, epaule, feu, finTir, flottement, manquees, mire, OEIL, partirCourse, PENALITE, PLAQUE_R, plaqueSous, penalites, pouls, presDuDepart, presDuPoste, prochain, RATEE, REPOS, stepCourse, tir, TOURS, viser, type Posture } from '@shared/biathlon';
import { SKIS } from '@shared/glisse';
import { N_PORTES, PORTE_DEMI, PORTES, STAND } from '@shared/noel';
import { hypot } from '@shared/maths';   // et non Math.hypot, qui crée un tableau à chaque appel dans certains moteurs (Node 22)
import { groundAt } from '@shared/world';
import { cacher, choisirStand, enNoel, montrerPorte, petites } from '../decor/noel';
import { coeur, coupDeFeu, culasse, ding, plaque } from '../audio';
import { look, readStick } from '../input';
import { body, camera, DT, meBody, people, SLOT_ME, walker, wPrev } from './monde';
import { couperSelfie } from './emoticones';
import { mode } from './voiture';
import { bloquer, chausser, effortSkis, equip, peutPousser, presGelee, rythme, setBalises, setEpaulee } from './noel';
import { footYaw, nowMs, setFootYaw } from './etat';
import { free } from '@shared/actor';

export const T = tir(), C = course();
let b = REPOS, coupure = 0, posture: Posture = 1, record: number | null = null, msg = '', sous = '', msgT = 0, battu = 0, tombe = -1, attente = false, cote: -1 | 1 = 1;   // cote : une série part de la gauche, la suivante de la droite
try { const r = parseFloat(localStorage.getItem('obelisque.biathlon') ?? ''); if (r > 0) record = r; } catch { /* ignoré */ }
export const enTir = () => T.on;
export const pouls_ = () => b;
const debout = () => mode === 'foot' && enNoel() && free(meBody);
export const peutTirer = () => debout() && !T.on && presDuPoste(walker.x, walker.y) && (C.ph === 'non' || C.ph === 'fini');
export const peutPartir = () => debout() && !T.on && presDuDepart(walker.x, walker.y) && (C.ph === 'non' || C.ph === 'fini');
export function dire(t: string, s = 2.4, bas = ''): void { msg = t; msgT = s; sous = bas; }
/** Entraînement au tir : séries sans fin, posture et souffle au choix. */
export const E = { on: false, souffle: false, tirs: 0, touches: 0 };
const impacts: { a: number; e: number; ok: boolean }[] = [];
export const placer = (x: number, y: number, h: number) => { Object.assign(walker, { x, y, h, vx: 0, vy: 0 }); Object.assign(wPrev, { x, y, h }); setFootYaw(h); };
export function partir(): void { if (!peutPartir()) return; if (equip !== SKIS) chausser(SKIS); const p = PORTES[0]; placer(p.x, p.y, p.h); partirCourse(C); }
/** Du menu : tout droit au départ de la course, skis aux pieds. */
export function allerCourse(): void { if (!debout() || T.on || (C.ph !== 'non' && C.ph !== 'fini')) return; placer(PORTES[0].x, PORTES[0].y, PORTES[0].h); partir(); }
/** Du menu, ou devant le pas de tir : l'entraînement commence. */
export function sEntrainer(): void {
  if (!debout() || T.on || (C.ph !== 'non' && C.ph !== 'fini')) return; Object.assign(E, { on: true, tirs: 0, touches: 0 }); epauler(posture); dire('ENTRAÎNEMENT', 5, posture === 1 ? 'Pose le point noir dans l’anneau : vert, tu tires' : 'Glisse un pouce pour viser, puis TIRER');
}
export function changerPosture(): void { if (E.on && T.on) { posture = posture === 1 ? 2 : 1; epauler(posture); } }
export function changerSouffle(): void { if (E.on) { E.souffle = !E.souffle; dire(E.souffle ? 'ESSOUFFLÉ' : 'AU CALME', 1.4); } }
export function abandonner(): void { if (T.on) baisser(); E.on = false; C.ph = 'non'; msgT = 0; montrerPorte(null); bloquer(false); }
export const enJoue = () => { if (peutTirer()) sEntrainer(); };
/** Où l'on tire : sur la place, ou au stade des Tuileries (stade.ts), qui veut savoir combien de plaques restent debout. */
const POSTE = { x: STAND.x, y: STAND.y0 }; let retour: ((manque: number) => void) | null = null;
/** Une série au stand du stade. */
export function serie(p: Posture, x: number, y: number, fin: (manque: number) => void): void { choisirStand(1); POSTE.x = x; POSTE.y = y; retour = fin; epauler(p); pouce = true; }
/** La pression du duel (0 à 1) : le cœur reste haut et la carabine tremble. */
export const setPression = (p: number) => { T.presse = p; };
export const ballesRestantes = () => T.balles;
let pouce = false; const REPOSE = { x: 0, y: 0 };
/** Avant le départ d'une course du stade, les skis attendent. */
let gele = false; export const geler = (on: boolean) => { gele = on; };
function epauler(p: Posture): void {
  if (!retour) { choisirStand(0); POSTE.x = STAND.x; POSTE.y = STAND.y0; }
  cote = cote < 0 ? 1 : -1; epaule(T, p, cote); impacts.length = 0; setEpaulee(true); coupure = 0; attente = false; petites(p === 1); look.dx = look.dy = 0; tombe = -1; for (let k = 0; k < 5; k++) cacher(k, false);
  placer(POSTE.x, POSTE.y, Math.PI / 2); dire(p === 1 ? 'TIR COUCHÉ' : 'TIR DEBOUT', 2.2, p === 1 ? 'Petites cibles : le point noir au centre' : 'Grandes cibles : tout le disque noir');
}
function baisser(): void { T.on = false; retour = null; attente = false; petites(false); setEpaulee(false); look.dx = look.dy = 0; }
export function tirer(): void {
  if (T.on && T.cd > 0) { if (T.cd <= AVANCE) attente = true; return; }   // appui un peu en avance : la balle part dès que la carabine est prête
  attente = false;
  const [a, e] = mire(T, b), r = feu(T, b); if (r === -2) return;
  impacts.push({ a, e, ok: r >= 0 }); if (E.on) { E.tirs++; if (r >= 0) E.touches++; }
  coupDeFeu(); if (T.balles) culasse(); if (r >= 0) { plaque(); cacher(r, true); tombe = r; }
}
export function stepBiathlon(): void {
  if (!enNoel()) { if (T.on || C.ph !== 'non') { abandonner(); } return; }
  if (msgT > 0) msgT -= DT;
  const v = hypot(walker.vx, walker.vy); bloquer(C.ph === 'decompte' || gele);
  if (E.on) b += ((E.souffle ? 165 : 92) - b) * Math.min(1, DT * 1.5); else b = pouls(b, mode !== 'foot' || T.on ? 0 : equip === SKIS ? Math.min(1, v * 0.03 + 0.95 * effortSkis()) : v / 10, DT); if (T.on && T.presse > 0) b = Math.max(b, 100 + 40 * T.presse);
  if (mode !== 'foot' || (C.ph !== 'non' && C.ph !== 'fini' && equip !== SKIS)) { if (C.ph !== 'non' || T.on) abandonner(); return; }
  if (T.on) {
    couperSelfie();
    if (!free(meBody)) { const f = retour; baisser(); f?.(manquees(T)); E.on = false; if (C.ph === 'tir') finTir(C, manquees(T)); }
    const st = readStick(); if (Math.abs(st.x) + Math.abs(st.y) < 0.1) pouce = false;   // arrivé en poussant le stick : il ne vise qu'une fois relâché
    const s = pouce ? REPOSE : st, z = demi() / DEMI[2], k = 0.030 * DT * z, g = 0.00016 * z; viser(T, s.x * Math.abs(s.x) * k + look.dx * g, s.y * Math.abs(s.y) * k - look.dy * g, DT); look.dx = look.dy = 0; coupure = Math.min(1, coupure + DT * 3); if (attente && T.cd <= 0) tirer();
    battu += DT * b / 60; if (battu >= 1) { battu -= 1; coeur(0.35 + 0.65 * (b - 60) / 120); }
    if (T.fin > 1.3 && E.on) { const m = manquees(T); epauler(posture); dire(m ? `${5 - m} / 5` : 'SANS-FAUTE !', 1.8, 'Les plaques se relèvent'); if (!m) ding(true); }
    else if (T.fin > 1.3) { const m = manquees(T), f = retour; baisser(); dire(m === 0 ? 'SANS-FAUTE !' : m === 1 ? '1 MANQUÉE' : m + ' MANQUÉES'); if (m === 0) ding(true); f?.(m); if (C.ph === 'tir') { if (m) dire(`${m} MANQUÉE${m > 1 ? 'S' : ''}  +${m * PENALITE} s`); finTir(C, m); sous = C.tour >= TOURS ? "Suis les flèches jusqu'à l'arrivée" : 'Repars pour le tour 2 : suis les flèches'; msgT = 3; } }
  }
  const e = stepCourse(C, walker.x, walker.y, DT);
  if (e === 'depart') { dire('PARTEZ !', 1.6, 'Tape POUSSER en rythme'); ding(true); } else if (e === 'porte') { ding(); if (C.porte === N_PORTES) dire('AU TIR', 2.4, C.tour === 0 ? 'Tir couché : suis les flèches' : 'Tir debout : suis les flèches'); }
  else if (e === 'ratee') dire('PORTE MANQUÉE', 1.8, `+${RATEE} s : passe entre les deux drapeaux`); 
  else if (e === 'tir') epauler(C.tour === 0 ? 1 : 2);
  if (C.ph === 'decompte') { walker.vx *= 0.8; walker.vy *= 0.8; dire(String(Math.min(5, Math.max(1, Math.ceil(-C.t)))), 0.3); }
  if (arrivee(C, walker.x, walker.y)) { ding(true); const n = record === null || C.total < record; if (n) { record = C.total; try { localStorage.setItem('obelisque.biathlon', String(record)); } catch { /* ignoré */ } } dire((n ? 'RECORD ! ' : 'ARRIVÉE ') + duree(C.total), 9, `${C.pen ? C.pen + ' plaque' + (C.pen > 1 ? 's' : '') + ' manquée' + (C.pen > 1 ? 's' : '') : 'Dix plaques sur dix'} · ${C.ratees ? C.ratees + ' porte' + (C.ratees > 1 ? 's' : '') + ' manquée' + (C.ratees > 1 ? 's' : '') : 'toutes les portes'}`); }
  const p = prochain(C); montrerPorte(p, p && 'h' in p ? (p as { h: number }).h : 0);
}
const DEPART = course(), FLECHE = { x: 0, y: 0, h: 0 };   // réutilisés à chaque image
// Drapeaux de toutes les portes (rouges et bleus ; en course la prochaine en jaune, les franchies en gris) et flèches qui courent au sol jusqu'au but
setBalises((m, M) => {
  const crs = C.ph === 'decompte' || C.ph === 'ski', but = C.ph === 'decompte' ? 1 : crs ? C.porte : 0, der = crs && C.tour >= TOURS;
  for (let k = 1; k < N_PORTES; k++) { const p = PORTES[k]; if (hypot(p.x - camera.position.x, -p.y - camera.position.z) > 95) continue; const t = der || k < but ? 0x8f98a4 : k === but ? 0xffc400 : k % 2 ? 0xd8202c : 0x1f56c8;
    for (let c = -1; c < 2; c += 2) { const x = p.x + Math.sin(p.h) * PORTE_DEMI * c, y = p.y - Math.cos(p.h) * PORTE_DEMI * c; m.poser('drapeau', M.makeRotationY(p.h + (c > 0 ? 0 : Math.PI)).setPosition(x, groundAt(x, y), -y), t); } }
  if (!crs) return; let c = C; if (C.ph === 'decompte') { c = Object.assign(DEPART, C); c.ph = 'ski'; c.porte = 1; }
  const pas = 2.6, av = (nowMs / 1000 * 3.2) % pas, s0 = abscisse(c, walker.x, walker.y);
  for (let i = 0; i < 12; i++) { const q = chemin(c, walker.x, walker.y, 2.2 + i * pas + av, s0, FLECHE); if (q) m.poser('chevron', M.makeRotationY(q.h).setPosition(q.x, groundAt(q.x, q.y) + 0.05, -q.y), 0xffc400); }
});
export const duree = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

// --- Vue de tir ---
const MIRE: [number, number] = [0, 0], dir = new THREE.Vector3(), DEMI = { 1: 1.95 * Math.PI / 180, 2: 2.75 * Math.PI / 180 } as const;   // demi-champ : couché, l'œil est plus près de l'œilleton
const demi = () => DEMI[T.p];
/** La caméra passe à l'œil du tireur, derrière sa carabine. */
export function vueTir(): void {
  majAnneau(); if (!T.on) return;
  const [a, e] = mire(T, b, MIRE), z = groundAt(POSTE.x, POSTE.y) + OEIL[T.p]; people.hide(SLOT_ME);
  camera.position.set(POSTE.x, z, -POSTE.y + 0.02); dir.set(Math.tan(a), Math.tan(e), -1).add(camera.position); camera.lookAt(dir);
  const D = Math.tan(demi()), f = 2 * Math.atan(D / Math.min(1, camera.aspect)) * 180 / Math.PI; camera.fov = f + (1 - coupure) ** 2 * 26; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  hudE?.classList.toggle('pret', T.p === 1 && T.cd <= 0 && T.balles > 0 && plaqueSous(T, a, e, PLAQUE_R[1] * 0.92) >= 0);   // couché : l'anneau passe au vert quand la balle toucherait
  if (hudE) points.forEach((x, i) => { const q = impacts[i]; x.style.display = q ? 'block' : 'none'; if (q) { x.style.transform = `translate(-50%,-50%) translate(${(50 * Math.tan(q.a - a) / D).toFixed(2)}vmin,${(-50 * Math.tan(q.e - e) / D).toFixed(2)}vmin)`; x.classList.toggle('ok', q.ok); } });
}
let points: HTMLElement[] = [], arc: SVGCircleElement | null = null, anneau: HTMLElement | null = null;
/** Anneau autour de POUSSER : il se remplit pendant la glisse ; dans l'arc vert, c'est le moment de taper. */
function majAnneau(): void {
  if (!anneau || !arc) return; const on = peutPousser(); anneau.classList.toggle('on', on); if (!on) return;
  const r = rythme(); arc.style.strokeDashoffset = String(100 * (1 - r.s)); anneau.classList.toggle('juste', r.s >= r.juste); anneau.classList.toggle('bien', r.q === 1); anneau.classList.toggle('tot', r.q >= 0 && r.q < 1);
  const t = r.q < 0 ? '' : r.q === 1 ? (r.serie > 2 ? `PARFAIT ×${r.serie}` : 'PARFAIT') : 'TROP TÔT', l = anneau.lastElementChild as HTMLElement; if (l.textContent !== t) l.textContent = t;
}

// --- Affichage ---
let hudE: HTMLElement | null = null;
const el = (c: string) => hudE!.querySelector(c) as HTMLElement;
export function hudBiathlon(): void {
  const actif = enNoel(); if (!actif && !(hudE?.classList.contains('on') || body.classList.contains('vise'))) return;   // une fois sorti de Noël : un dernier passage, qui efface tout
  if (!hudE) {
    const st = document.createElement('style'); st.textContent = `#biathlon{position:fixed;inset:0;pointer-events:none;z-index:2;display:none;color:#fff;font-weight:800;text-align:center;text-shadow:0 1px 6px rgba(6,16,44,.75)}#biathlon.on{display:block}
#biathlon .oeil{position:absolute;inset:0;display:none;background:radial-gradient(circle at 50% 50%,rgba(0,0,0,0) 0,rgba(0,0,0,0) 33vmin,rgba(4,8,18,.55) 36vmin,rgba(4,8,18,.94) 43vmin,#04080f 52vmin)}#biathlon.vise .oeil{display:block}#biathlon .oeil::after{position:absolute;left:50%;top:50%;border:2.6vmin solid transparent}#biathlon.versd .oeil::after{content:'';border-left-color:#ffd23a;margin:-2.6vmin 0 0 11vmin}#biathlon.versg .oeil::after{content:'';border-right-color:#ffd23a;margin:-2.6vmin 0 0 -16.2vmin}
#biathlon .oeil i{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:50%;border:1.1vmin solid rgba(8,11,18,.92);width:16vmin;height:16vmin;box-shadow:0 0 0 .25vmin rgba(255,255,255,.18),inset 0 0 0 .2vmin rgba(255,255,255,.2)}#biathlon .oeil i+i{width:66vmin;height:66vmin;border:1.6vmin solid #060a12;box-shadow:none}
#biathlon.couche .oeil i:first-child{width:14vmin;height:14vmin}#biathlon.pret .oeil i:first-child{border-color:#1fae5c}
#biathlon .oeil u{position:absolute;left:50%;top:58vmin;width:1.2vmin;height:40vmin;margin-left:-.6vmin;background:#060a12;top:calc(50% + 8.6vmin)}
#biathlon .plaques{position:absolute;left:50%;top:calc(50% - 44vmin);transform:translate(-50%,-50%);display:none;gap:1.6vmin}#biathlon.vise .plaques{display:flex}#biathlon .plaques b{width:5.4vmin;height:5.4vmin;border-radius:50%;background:#0b0f17;border:.5vmin solid #f4f7fb;transition:background .15s}#biathlon.couche .plaques b{background:radial-gradient(circle,#0b0f17 36%,#f4f7fb 40%)}#biathlon .plaques b.ok,#biathlon.couche .plaques b.ok{background:#35d07a}
#biathlon .bas{position:absolute;left:50%;top:calc(50% + 44vmin);transform:translate(-50%,-50%);display:none;font-size:15px;gap:14px;align-items:center;white-space:nowrap}#biathlon.vise .bas{display:flex}#biathlon .bas em{font-style:normal;color:#ff5a66}#biathlon .bas s{text-decoration:none;letter-spacing:3px}
#biathlon .msg{position:absolute;left:0;right:0;top:27%;font-size:clamp(24px,8vmin,50px);letter-spacing:.06em;opacity:0;transition:opacity .2s}#biathlon .msg.on{opacity:1}#biathlon.vise .msg{top:14%;font-size:22px}#biathlon .msg small{display:block;font-size:15px;letter-spacing:.01em;margin-top:4px}
#biathlon .regles{position:absolute;left:50%;bottom:calc(24px + var(--sb));transform:translateX(-50%);display:none;text-align:left;font-size:15px;line-height:1.55;background:rgba(10,24,58,.78);padding:12px 18px;border-radius:16px;width:max-content;max-width:86vw;box-sizing:border-box}#biathlon.regle .regles{display:block}#biathlon .regles b{color:#ffd23a}
#biathlon .fleche{position:absolute;left:50%;top:calc(94px + env(safe-area-inset-top));transform:translateX(-50%);display:none;align-items:center;gap:8px;font-size:17px}#biathlon.course .fleche{display:flex}#biathlon.regle .fleche{display:none}#biathlon .fleche svg{width:34px;height:34px;filter:drop-shadow(0 1px 3px rgba(6,16,44,.7))}
#biathlon:not(.vise) .impacts{display:none}#biathlon .impacts u{all:unset;position:absolute;left:50%;top:50%;width:1.7vmin;height:1.7vmin;border-radius:50%;background:#ff4a3a;border:.3vmin solid #fff;display:none}#biathlon .impacts u.ok{background:#35d07a}
#anneau{position:fixed;right:calc(10px + var(--sr));bottom:calc(22px + var(--sb));width:120px;height:120px;pointer-events:none;z-index:5;display:none;color:#fff;font-weight:800}#anneau.on{display:block}#anneau svg{width:100%;height:100%;transform:rotate(-90deg)}#anneau circle{fill:none;stroke-width:5}#anneau .f{stroke:rgba(10,24,58,.5)}#anneau .z{stroke:rgba(53,208,122,.55);stroke-width:9}#anneau .p{stroke:#fff}#anneau.juste .p,#anneau.bien .p{stroke:#35f08a}#anneau.tot .p{stroke:#ff5a4a}#anneau b{position:absolute;left:50%;top:-20px;transform:translateX(-50%);white-space:nowrap;font-size:14px;text-shadow:0 1px 4px rgba(6,16,44,.8)}#anneau.bien b{color:#6dffab}#anneau.tot b{color:#ff9a8c}
#biathlon .chrono{position:absolute;left:50%;top:calc(58px + env(safe-area-inset-top));transform:translateX(-50%);font-size:15px;background:rgba(10,24,58,.62);padding:6px 14px;border-radius:99px;display:none;white-space:nowrap}#biathlon.course .chrono{display:block}
#tirer,#abandon,#posture,#souffle,#pousser{z-index:4}#biathlon.course .msg{top:calc(140px + env(safe-area-inset-top));font-size:clamp(22px,7vmin,42px)}#biathlon.regle .msg{top:24%;font-size:18vmin}#gelee{position:fixed;left:50%;bottom:calc(122px + var(--sb));transform:translateX(-50%);font-size:13px;font-style:italic;color:rgba(255,255,255,.94);text-shadow:0 1px 5px rgba(0,0,0,.6);opacity:0;transition:opacity .35s;pointer-events:none;white-space:nowrap}#gelee.on{opacity:1}
body.vise #crosshair,body.vise #punch,body.vise #kick,body.vise #take,body.vise #enter,body.vise #emote,body.vise #hug,body.vise #balloon,body.vise #batte,body.vise #glisser,body.vise #patins,body.vise #skis,body.vise #joyhint,body.vise #pousser{display:none!important}`;
    document.head.append(st); hudE = document.createElement('div'); hudE.id = 'biathlon'; hudE.innerHTML = '<div class="oeil"><i></i><i></i><u></u></div><div class="plaques"><b></b><b></b><b></b><b></b><b></b></div><div class="bas"><em></em><s></s></div><div class="impacts"><u></u><u></u><u></u><u></u><u></u></div><div class="chrono"></div><div class="fleche"><svg viewBox="0 0 24 24"><path d="M12 2 21 20 12 15.5 3 20Z" fill="#ffc400" stroke="#1a2036" stroke-width="1.2"/></svg><span></span></div><div class="msg"></div><div class="regles">Suis les <b>flèches jaunes</b> et passe entre les drapeaux (+5 s sinon).<br>Tape <b>POUSSER</b>, ou l’écran à droite, quand l’anneau passe au <b>vert</b>.<br>Au stand : 5 balles, <b>+10 s</b> par plaque manquée. 2 tours.</div><div id="gelee">Prise dans la glace : elle ne démarrera pas.</div>'; document.body.append(hudE); points = Array.from(hudE.querySelectorAll<HTMLElement>('.impacts u'));
    anneau = document.createElement('div'); anneau.id = 'anneau'; anneau.innerHTML = '<svg viewBox="0 0 120 120"><circle class="f" cx="60" cy="60" r="53"/><circle class="z" cx="60" cy="60" r="53" pathLength="100" stroke-dasharray="0 70 30 0"/><circle class="p" cx="60" cy="60" r="53" pathLength="100" stroke-dasharray="100"/></svg><b></b>'; document.body.append(anneau); arc = anneau.querySelector('.p');
  }
  const crs = actif && C.ph !== 'non' && C.ph !== 'fini'; hudE.classList.toggle('on', actif); hudE.classList.toggle('vise', T.on); hudE.classList.toggle('couche', T.on && T.p === 1); hudE.classList.toggle('course', crs && !T.on); body.classList.toggle('vise', T.on); body.classList.toggle('ecole', E.on); hudE.classList.toggle('regle', C.ph === 'decompte');
  if (!actif) return;
  const ou = T.on ? chercher(T) : 0; hudE.classList.toggle('versd', ou > 0); hudE.classList.toggle('versg', ou < 0);   // une flèche vers ses propres plaques
  if (T.on) { hudE.querySelectorAll('.plaques b').forEach((x, k) => x.classList.toggle('ok', T.touche[k])); el('.bas em').textContent = `♥ ${Math.round(b)}`; el('.bas s').textContent = '●'.repeat(T.balles) + '○'.repeat(5 - T.balles) + (E.on ? `  ${E.touches}/${E.tirs}` : ''); }
  if (crs) el('.chrono').textContent = `${duree(Math.max(0, C.t))}${penalites(C) ? ` +${penalites(C)} s` : ''} · ${C.tour >= TOURS ? 'ARRIVÉE' : `TOUR ${C.tour + 1}/${TOURS} · ${C.porte < N_PORTES ? `PORTE ${Math.max(1, C.porte)}/${N_PORTES - 1}` : 'AU TIR'}`} · ♥ ${Math.round(b)}`;
  const p = prochain(C); if (p) { (el('.fleche svg') as HTMLElement).style.transform = `rotate(${(footYaw - Math.atan2(p.y - walker.y, p.x - walker.x)).toFixed(3)}rad)`; el('.fleche span').textContent = Math.round(hypot(p.x - walker.x, p.y - walker.y)) + ' m'; }
  el('#gelee').classList.toggle('on', !T.on && mode === 'foot' && presGelee());
  const m = el('.msg'); m.classList.toggle('on', msgT > 0); if (msgT > 0 && m.dataset.t !== msg + sous) { m.dataset.t = msg + sous; m.textContent = msg; if (sous) { const d = document.createElement('small'); d.textContent = sous; m.append(d); } }
}
export const etatBiathlon = () => ({ tir: { ...T, touche: [...T.touche], mire: mire(T, b), flot: flottement(T.t, b, T.p) }, course: { ...C }, but: prochain(C), pouls: b, record, ecole: { ...E }, posture, tombe });
