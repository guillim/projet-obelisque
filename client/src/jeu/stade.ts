// Stade de biathlon des Tuileries, côté jeu (règles : shared/stade.ts ; décor : decor/stade.ts ; tir : biathlon.ts) : menu des épreuves, mes skis en
// relief (pente, bosses, schuss, aspiration, poudreuse), adversaires et public pris parmi les patineurs, chrono, classement, records.
import * as THREE from 'three';
import { ANNEAU, aspiration, avancer, chemin, coureur, DEMI, ecart, EPREUVES, finirTir, grille, hauteur, mettreEnPiste, pente, poserRival, pression, projeter, relief, rival, S_SORTIE, SCHUSS, stepRival, sur, tapis, TIR, TRACES, voler, type Epreuve, type Evt, type Pt, type Rival, type Saut, type Voisin } from '@shared/stade';
import { cap, SKIS } from '@shared/glisse';
import { groundAt } from '@shared/world';
import { hypot } from '@shared/maths';
import { free } from '@shared/actor';
import { flying } from '@shared/balloon';
import { enNoel } from '../decor/noel';
import { LOOP_CLAP } from '../personnages/squelette';
import { coupDeFeu, crisse, ding, grelots, plaque, thud } from '../audio';
import { cris } from '../audio-foire';
import { look, readStick, touchesTenues } from '../input';
import { body, camera, crepes, DT, el, fx, meBody, PED_AMB, peds, shown, walker } from './monde';
import { allerCourse, ballesRestantes, dire, duree, enTir, geler, placer, serie, setPression } from './biathlon';
import { bloquer, chausser, equip, F, setBalises, setTenue } from './noel';
import { footYaw, nowMs, setShake, shake } from './etat';
import { mode } from './voiture';

const moi = coureur(), rivaux: Rival[] = [], voisins: Voisin[] = [], PUBLIC = 14;
let e: Epreuve | null = null, decompte = 0, fini = 0, aspi = 0, schuss = 0, poudre = 0, tenu = false, tenuT = 0, garde = 0, vise = 0, perdu = 0, classe = 1, delta = '', deltaT = 0, sifflet = 0, presse = 0;
/** Rang du promeneur qui prête son corps à l'adversaire k, puis aux spectateurs ; −1 : aucun. */
const corps: number[] = [], role = new Int8Array(PED_AMB).fill(-1);
interface Record_ { t: number; passages: number[]; place?: number }
let records: Record<string, Record_> = {}; try { records = JSON.parse(localStorage.getItem('obelisque.stade') ?? '{}') as typeof records; } catch { /* ignoré */ }

export const enStade = () => e !== null && moi.ph !== 'non';
export const enCourseStade = () => enStade() && moi.ph !== 'fini';
const surStade = () => enNoel() && walker.x > 107;
/** Ce que ma vitesse à skis ouvre du champ de la caméra (degrés). */
export const champSkis = () => (enNoel() && equip === SKIS && mode === 'foot' ? Math.max(0, Math.min(1, (hypot(walker.vx, walker.vy) - 7) / 9)) * 13 + aspi * 3 : 0);
const saut: Saut = { z: 0, vz: 0, air: 0 };
/** Hauteur au-dessus de la neige pendant un saut (m). */
export const enLairSkis = () => (saut.air > 0 ? Math.max(0, saut.z - hauteur(walker.x, walker.y)) : 0);

// --- Qui prête son corps ---
function engager(n: number): void {
  liberer(); for (let i = 0; i < PED_AMB && corps.length < n; i++) { const p = peds[i]; if (!shown(i) || !free(p) || flying(p.fly) || p.fly.alt > 0 || crepes.hold[i] > 0 || p.lull > 0) continue; role[i] = corps.length; corps.push(i); }
}
function liberer(): void { corps.length = 0; role.fill(-1); }
const nR = () => (e ? e.coureurs - 1 : 0);
function tenir(k: number, x: number, y: number, h: number, v: number): void { const p = peds[corps[k]]; if (!p) return; p.st.x = x; p.st.y = y; p.st.h = h; p.st.vx = Math.cos(h) * v; p.st.vy = Math.sin(h) * v; }
setTenue({
  tient: i => i < PED_AMB && role[i] >= 0, skieur: i => i < PED_AMB && role[i] >= 0 && role[i] < nR(),
  pose(i, p) {
    if (i < 0) { p.schuss = schuss; p.lift = (p.lift ?? 0) + enLairSkis(); return false; }
    const k = i < PED_AMB ? role[i] : -1; if (k < 0) return false;
    if (k >= nR()) { p.loop = LOOP_CLAP; const t = nowMs / 1900 + k * 0.37; p.loopT = t - Math.floor(t); p.speed = 0; return true; }   // le public applaudit
    const r = rivaux[k]; p.schuss = r.ph === 'ski' && r.v > 5 && pente(r.x, r.y, r.h) < SCHUSS.pente ? 1 : 0; if (r.pose) { p.tilt = r.pose === 1 ? 1 : 0; p.avant = r.pose === 1; p.speed = 0; } return false;
  },
});

// --- Menu, départ, abandon ---
/** Devant l'arche du stade, à pied : les épreuves se proposent. */
export const presArche = () => surStade() && mode === 'foot' && !enTir() && hypot(walker.x - 160, walker.y + 25) < 12;
let menu: HTMLElement | null = null;
export const menuOuvert = () => !!menu?.classList.contains('on');
export const fermerMenu = (): void => { menu?.classList.remove('on'); };
export function ouvrirMenu(): void {
  if (!enNoel() || enTir() || enCourseStade()) return;
  if (!menu) { menu = document.createElement('div'); menu.id = 'epreuves'; document.body.append(menu); menu.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest('button'); if (!b) return; fermerMenu(); const k = Number(b.dataset.k); if (k < 3) lancer(k); else if (k === 3) allerCourse(); }); }
  const rec = (i: number) => { const r = records[EPREUVES[i].id]; return r ? `${r.place ? `${rang(r.place)} · ` : ''}${duree(r.t)}` : 'à battre'; };
  menu.innerHTML = `<h2>BIATHLON DES TUILERIES</h2><div>${EPREUVES.map((q, i) => `<button data-k="${i}"><b>${q.nom}</b><i>${TRACES[q.trace].nom} · ${Math.round(TRACES[q.trace].L)} m</i><span>${q.regle}</span><em>${q.coureurs > 1 ? 'Meilleure place' : 'Record'} : ${rec(i)}</em></button>`).join('')}</div><footer><button data-k="3">Petite course sur la place</button><button data-k="4">Fermer</button></footer>`;
  menu.classList.add('on');
}
export const rang = (n: number) => (n === 1 ? '1er' : `${n}e`);
const Q: Pt = { x: 0, y: 0, h: 0 }, place = { x: 0, y: 0 };
export function lancer(k: number): void {
  if (!enNoel() || mode !== 'foot' || enTir() || !free(meBody)) return; if (equip !== SKIS) chausser(SKIS); fermerMenu();
  e = EPREUVES[k]; const t = TRACES[e.trace], g = e.coureurs > 1 ? grille(1) : { recul: 2, d: 0 }; mettreEnPiste(moi, g.recul); moi.ph = 'decompte'; decompte = 5; fini = 0; delta = ''; perdu = 0; classe = 1; schuss = aspi = poudre = 0;
  sur(t, -g.recul, Q); place.x = Q.x - Math.sin(Q.h) * g.d; place.y = Q.y + Math.cos(Q.h) * g.d; placer(place.x, place.y, Q.h); saut.z = hauteur(walker.x, walker.y); saut.vz = saut.air = 0;
  rivaux.length = 0; for (let i = 0; i < e.coureurs - 1; i++) { const r = rival(i), p = grille(i < 1 ? 0 : i + 1); mettreEnPiste(r, p.recul); r.d = p.d; poserRival(r, e); rivaux.push(r); }
  voisins.length = 0; for (let i = 0; i < e.coureurs; i++) voisins.push({ ph: 'ski', m: 0, d: 0, v: 0 });
  engager(e.coureurs - 1 + PUBLIC); dire(e.nom, 4.6, e.regle); geler(true); bloquer(true); resultat?.classList.remove('on');
}
export function abandonnerStade(): void { if (!e) return; e = null; moi.ph = 'non'; rivaux.length = 0; liberer(); geler(false); schuss = aspi = 0; resultat?.classList.remove('on'); }

// --- Le schuss : POUSSER tenu ---
addEventListener('pointerdown', ev => { if (ev.target instanceof Element && ev.target.closest('#pousser')) tenu = true; }, true);
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { tenu = false; }, true);

/** Tirage des adversaires : propre à ce téléphone. */
const tirage = Math.random;
/** Un pas, après ma glisse. */
export function pasStade(): void {
  if (!enNoel()) { if (e) abandonnerStade(); fermerMenu(); return; }
  if (e && (mode !== 'foot' || (enCourseStade() && equip !== SKIS) || (moi.ph === 'fini' && walker.x < 107))) abandonnerStade();
  if (deltaT > 0) deltaT -= DT;
  pasRelief(); if (!e) return;
  if (moi.ph === 'decompte') {
    walker.x = place.x; walker.y = place.y; walker.vx = walker.vy = 0; const n = Math.ceil(decompte); decompte -= DT; if (decompte <= 0) { moi.ph = 'ski'; geler(false); bloquer(false); dire('PARTEZ !', 1.4, 'Tape POUSSER au vert'); ding(true); cris(0.35); } else if (n <= 3) { dire(String(n), 0.3); if (Math.ceil(decompte + DT) !== Math.ceil(decompte + 2 * DT)) ding(); }
  } else if (moi.ph !== 'fini') moi.t += DT; else fini += DT;
  // les autres
  const t = TRACES[e.trace], n = rivaux.length; if (voisins.length) { const v = voisins[n]; v.ph = moi.ph; v.m = chemin(moi, e); v.d = ecart.d; v.v = hypot(walker.vx, walker.vy); }
  for (let k = 0; k < n; k++) { const r = rivaux[k], v = voisins[k]; v.ph = r.ph; v.m = chemin(r, e); v.d = r.d; v.v = r.v; }
  presse = n && moi.ph === 'tir' ? pression(e, moi.tirs, ballesRestantes(), voisins, n) : 0; if (enTir()) setPression(presse);
  if (moi.ph !== 'decompte') for (let k = 0; k < n; k++) { const r = rivaux[k], ev = stepRival(r, e, voisins, k, tirage, DT); if (ev === 'touche' || ev === 'loupe') { const l = 1 / (1 + (hypot(r.x - walker.x, r.y - walker.y) / 12) ** 2); if (l > 0.06) { coupDeFeu(0.3 * l); if (ev === 'touche') plaque(0.25 * l); } } }
  for (let k = 0; k < n; k++) { const r = rivaux[k]; tenir(k, r.x, r.y, r.h, r.ph === 'tir' && r.pose ? 0 : r.v); }
  for (let k = n; k < corps.length; k++) { const j = k - n; tenir(k, (j < 7 ? 147 : 171) + j * 2.6 + 0.6 * Math.sin(k * 7), -31 - 0.8 * (k % 2), Math.PI / 2 + 0.25 * Math.sin(k * 3), 0); }
  if (moi.ph === 'ski' || moi.ph === 'anneau') {
    const an = moi.ph === 'anneau', s1 = an ? projeter(ANNEAU, walker.x, walker.y, moi.a, 1, 5) : projeter(t, walker.x, walker.y, moi.s, 2, 8);
    const loin = an && Math.abs(ecart.d) > 5; arrive(loin ? '' : avancer(moi, e, s1), t);
    // loin de la piste : on y est remis, sans rien gagner
    perdu = !an && Math.abs(ecart.d) > 9 ? perdu + DT : 0; if (perdu > 1.6 || (!an && Math.abs(ecart.d) > 26)) { perdu = 0; sur(t, moi.s, Q); placer(Q.x, Q.y, Q.h); saut.z = hauteur(Q.x, Q.y); saut.vz = saut.air = 0; dire('RETOUR EN PISTE', 1.2); }
  }
  if (n) { classe = 1; const m = chemin(moi, e); for (const r of rivaux) if (moi.ph === 'fini' ? r.ph === 'fini' && r.total < moi.total : r.ph === 'fini' || chemin(r, e) > m) classe++; }
  if (nowMs > sifflet && walker.x > 135 && walker.x < 215 && walker.y < -5 && walker.y > -45) { sifflet = nowMs + 700 + 900 * Math.random(); grelots(0.5); }   // les cloches du public
}
function arrive(ev: Evt, t: (typeof TRACES)[number]): void {
  if (!e || !ev) return; const rec = records[e.id];
  if (ev === 'tir') { const p = e.tirs[moi.tirs]; schuss = 0; serie(p, tapis(TIR.moi), TIR.y0, m => { if (!e) return; finirTir(moi, e, m); saut.air = 0; const suite = moi.tour === e.tours - 1 ? 'Dernier tour !' : `Tour ${moi.tour + 1} sur ${e.tours}`; dire(m ? `${m} MANQUÉE${m > 1 ? 'S' : ''}${e.faute ? `  +${m * e.faute} s` : ''}` : 'SANS-FAUTE !', 2.6, moi.reste ? `${moi.reste} tour${moi.reste > 1 ? 's' : ''} d’anneau : suis les flèches` : suite); });
    if (rivaux.length && moi.tirs === e.tirs.length - 1) { const m = chemin(moi, e), pres = rivaux.filter(r => r.ph !== 'fini').sort((a, b) => Math.abs(chemin(a, e!) - m) - Math.abs(chemin(b, e!) - m))[0]; if (pres && Math.abs(chemin(pres, e) - m) < 60) dire('TIR DÉCISIF', 2.8, `${pres.p.nom} est avec toi : tout se joue là`); }
    return; }
  if (ev === 'anneau') { ding(); dire(`ENCORE ${moi.reste}`, 1.2); return; }
  if (ev === 'sorti') { ding(true); dire('PÉNALITÉ FAITE', 1.4, 'Retour sur la piste'); return; }
  if (e.coureurs === 1 && rec?.passages[moi.tour - 1] !== undefined) { const d = moi.passages[moi.tour - 1] - rec.passages[moi.tour - 1]; delta = `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(1)} s`; deltaT = 5; }
  if (ev === 'fini') { terminer(); return; }
  if (ev === 'cloche') { grelots(1); grelots(1); ding(true); } else ding();
  dire(ev === 'cloche' ? 'DERNIER TOUR' : `TOUR ${moi.tour + 1} / ${e.tours}`, 1.8, moi.tirs < moi.tour && moi.tirs < e.tirs.length ? `Au tir, ${e.tirs[moi.tirs] === 1 ? 'couché' : 'debout'} : à gauche` : `${Math.round(t.L)} m`);
}
function terminer(): void {
  if (!e) return; const rec = records[e.id], groupe = e.coureurs > 1; let place = 1; for (const r of rivaux) if (r.ph === 'fini') place++;
  const mieux = groupe ? !rec || place < (rec.place ?? 9) || (place === rec.place && moi.total < rec.t) : !rec || moi.total < rec.t;
  if (mieux) { records[e.id] = { t: +moi.total.toFixed(2), passages: moi.passages.map(x => +x.toFixed(2)), ...(groupe ? { place } : {}) }; try { localStorage.setItem('obelisque.stade', JSON.stringify(records)); } catch { /* ignoré */ } }
  ding(true); cris(0.5); dire(groupe ? (place === 1 ? 'VICTOIRE !' : place < 4 ? `${rang(place)} : PODIUM !` : rang(place)) : mieux ? 'RECORD !' : 'ARRIVÉE', 5, duree(moi.total)); fini = 0; nouveau = mieux;
}
let nouveau = false;

// --- Mes skis en relief ---
/** En course, le stick vers l'avant suit la piste, et ses côtés décalent la trajectoire : au pouce, un virage à 50 km/h ne tiendrait pas autrement. Écrit la direction voulue dans `d`, rend faux si rien ne change. */
export function guider(d: { x: number; y: number }): boolean {
  if (!e || (moi.ph !== 'ski' && moi.ph !== 'anneau') || equip !== SKIS) return false; const st = readStick(); if (st.y <= 0.2) return false;
  const an = moi.ph === 'anneau', v = hypot(walker.vx, walker.vy); sur(an ? ANNEAU : TRACES[e.trace], (an ? moi.a : moi.s) + 2.5 + v * 0.35, Q);
  const a = Math.atan2(Q.y - walker.y, Q.x - walker.x), m = Math.min(1, hypot(st.x, st.y)), b = a - Math.max(-1, Math.min(1, st.x)) * (an ? 0.4 : 0.75); vise = cap(a - walker.h); d.x = Math.cos(b) * m; d.y = Math.sin(b) * m; return true;
}
function pasRelief(): void {
  if (!surStade() || equip !== SKIS || mode !== 'foot' || flying(meBody.fly) || enTir() || !free(meBody)) { schuss = Math.max(0, schuss - DT * 5); aspi = 0; saut.air = 0; saut.vz = 0; return; }
  const v = hypot(walker.vx, walker.vy), z = hauteur(walker.x, walker.y), h = walker.h, p = pente(walker.x, walker.y, h);
  const t = voler(saut, z, (hauteur(walker.x + walker.vx * DT, walker.y + walker.vy * DT) - z) / DT, DT); if (t > 0.22) { crisse(Math.min(1, t * 1.6)); thud(Math.min(9, 4 + t * 8)); setShake(Math.max(shake, Math.min(0.45, t * 0.5))); fx.puff(walker.x, walker.y, nowMs); fx.puff(walker.x - Math.cos(h) * 0.7, walker.y - Math.sin(h) * 0.7, nowMs); }
  const enVol = saut.air > 0.06;
  tenuT = (tenu || touchesTenues(['Space'])) && v > 4 ? tenuT + DT : 0; if (tenuT === 0) garde = F.serie; const veut = tenuT > 0.24; schuss += ((veut ? 1 : 0) - schuss) * Math.min(1, DT * 7); if (veut) { F.force *= 1 - DT * 6; F.attente = Math.min(F.attente, 0.25); F.serie = garde; }   // la série de poussées parfaites attend la fin du schuss
  aspi = 0; poudre = 0;
  if (e && moi.ph === 'ski') {
    const m = chemin(moi, e), d = ecart.d; for (const r of rivaux) if (r.ph === 'ski') aspi = Math.max(aspi, aspiration(chemin(r, e) - m, r.d - d) * Math.min(1, r.v / 6));
    const plat = walker.x > 172 && walker.x < 216 && walker.y < -12 && walker.y > -50; if (!plat) poudre = Math.max(0, Math.min(1, (Math.abs(d) - DEMI) / 1.2));
  }
  if (enVol) return;
  const a = relief(v, p, schuss, aspi, poudre) * DT, c = Math.cos(walker.h), s = Math.sin(walker.h), vf = walker.vx * c + walker.vy * s, d = Math.max(-Math.max(0, vf), a);
  // à l'arrêt dans une petite pente, les carres tiennent
  if (v > 0.6 || Math.abs(p) > 0.09) { walker.vx += c * d; walker.vy += s * d; }
  if (poudre > 0.4 && v > 3 && Math.random() < 0.2) fx.puff(walker.x, walker.y, nowMs);
}

// --- Flèches au sol : la suite de la piste, le tapis ou l'anneau ; vertes où le schuss paie. Carabines des tireurs. ---
const E3 = new THREE.Euler();
setBalises((m, M) => {
  if (!e) return;
  for (const r of rivaux) if (r.pose) m.poser('carabine', (r.pose === 1 ? M.makeRotationY(Math.PI / 2) : M.makeRotationFromEuler(E3.set(0, Math.PI / 2, 0))).setPosition(r.x + 0.08, groundAt(r.x, r.y) + (r.pose === 1 ? 0.32 : 1.42), -(r.y + (r.pose === 1 ? 0.55 : 0.3))));
  if (enTir() || moi.ph === 'fini' || moi.ph === 'non') return;
  const an = moi.ph === 'anneau', t = an ? ANNEAU : TRACES[e.trace], s0 = an ? moi.a : Math.max(moi.s, moi.tirs === moi.tour && moi.tour > 0 && moi.s < S_SORTIE && walker.y > -20 ? S_SORTIE : moi.s), av = (nowMs / 1000 * 4) % 3;
  for (let i = 0; i < 12; i++) { const d = 2 + i * 3 + av, q = sur(t, s0 + d, Q), k = Math.exp(-d / 7), o = projeterMoi(t, s0), x = q.x + (walker.x - o.x) * k, y = q.y + (walker.y - o.y) * k; m.poser('chevron', M.makeRotationFromEuler(E3.set(0, q.h, Math.atan(pente(x, y, q.h)), 'YZX')).setPosition(x, hauteur(x, y) + 0.09, -y), pente(x, y, q.h) < -0.05 ? 0x35f08a : 0xffc400); }
});
const O: Pt = { x: 0, y: 0, h: 0 }; const projeterMoi = (t: (typeof TRACES)[number], s: number): Pt => sur(t, s, O);

// --- Affichage ---
let hudE: HTMLElement | null = null, resultat: HTMLElement | null = null, pousserB: HTMLElement | null = null, libelle = '', page = '';
const q = (c: string) => hudE!.querySelector(c) as HTMLElement, mettre = (x: HTMLElement, t: string) => { if (x.textContent !== t) x.textContent = t; };
export function hudStade(): void {
  const on = enNoel(); if (!on && !hudE?.classList.contains('on')) return;
  if (!hudE) {
    const st = document.createElement('style'); st.textContent = `#stade{position:fixed;inset:0;pointer-events:none;z-index:2;display:none;color:#fff;font-weight:800;text-shadow:0 1px 5px rgba(6,16,44,.75)}#stade.on{display:block}
#stade .tab{position:absolute;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);background:rgba(10,24,58,.66);padding:7px 15px;border-radius:15px;text-align:center;white-space:nowrap;font-size:14px}#stade .tab b{font-size:21px;font-variant-numeric:tabular-nums;margin-right:9px}#stade .tab i{font-style:normal;color:#ffd23a}#stade .tab .d{margin-left:9px}#stade .tab .d.moins{color:#6dffab}#stade .tab .d.plus{color:#ff9a8c}
#stade ol{position:absolute;right:calc(12px + var(--sr));top:calc(12px + env(safe-area-inset-top));margin:0;padding:7px 12px;list-style:none;background:rgba(10,24,58,.6);border-radius:13px;font-size:12.5px;line-height:1.5;font-weight:700}#stade ol:empty{display:none}#stade li.moi{color:#ffd23a}#stade li u{text-decoration:none;opacity:.75;margin-left:7px;font-weight:600}
#stade .bon{position:absolute;left:50%;bottom:calc(26px + var(--sb));transform:translateX(-50%);display:flex;gap:9px}#stade .bon span{padding:6px 13px;border-radius:99px;font-size:14px;background:rgba(26,142,92,.92);display:none}#stade .bon span.on{display:block}#stade .bon .a{background:rgba(40,110,220,.94)}
#stade .bon .p{background:rgba(206,32,48,.95)}body.vise #stade .bon{bottom:calc(58px + var(--sb))}#stade .duel{position:absolute;inset:0;opacity:0;transition:opacity .3s;box-shadow:inset 0 0 22vmin rgba(214,20,40,.75)}
#stade .vent{position:absolute;inset:0;opacity:0;transition:opacity .25s;background:repeating-conic-gradient(from 0deg at 50% 46%,rgba(255,255,255,0) 0 5deg,rgba(255,255,255,.2) 5.4deg 5.9deg,rgba(255,255,255,0) 6.4deg 13deg);-webkit-mask:radial-gradient(circle at 50% 46%,transparent 34%,#000 78%);mask:radial-gradient(circle at 50% 46%,transparent 34%,#000 78%)}
body.stade #biathlon .msg{top:calc(84px + env(safe-area-inset-top));font-size:clamp(22px,7vmin,42px)}body.stade #tag,body.stade #coins{display:none}
#epreuves,#resultat{position:fixed;inset:0;z-index:30;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(6,14,36,.66);color:#fff;padding:calc(10px + env(safe-area-inset-top)) 14px calc(10px + var(--sb));box-sizing:border-box}#epreuves.on,#resultat.on{display:flex}#epreuves h2,#resultat h2{margin:0;font-size:20px;letter-spacing:.04em}
#epreuves div{display:flex;gap:10px;width:100%;max-width:800px}#epreuves div button{flex:1;display:flex;flex-direction:column;gap:5px;text-align:left;padding:13px;border:0;border-radius:16px;background:linear-gradient(160deg,#2a4f9e,#17305f);color:#fff;font:inherit;font-size:13px}#epreuves div button:nth-child(2){background:linear-gradient(160deg,#a43a4a,#5f1c2b)}#epreuves div button:nth-child(3){background:linear-gradient(160deg,#c07a1c,#6b3c0c)}#epreuves b{font-size:18px}#epreuves i{font-style:normal;opacity:.85;font-size:12px}#epreuves em{font-style:normal;font-weight:800;color:#ffe08a;margin-top:auto}
#epreuves footer,#resultat footer{display:flex;gap:10px}#epreuves footer button,#resultat footer button{border:0;border-radius:99px;padding:10px 18px;min-height:44px;background:rgba(255,255,255,.17);color:#fff;font:inherit;font-weight:700;font-size:14px}#resultat footer button:first-child{background:#1a8e5c}
#resultat{inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:18px;background:rgba(8,18,46,.88);padding:16px 22px;min-width:270px;max-height:94vh}#resultat table{font-size:14px;border-spacing:9px 1px}#resultat td:nth-child(3){font-variant-numeric:tabular-nums;text-align:right}#resultat tr.moi{color:#ffd23a;font-weight:800}
@media (orientation:portrait){#epreuves div{flex-direction:column;max-width:360px}#stade ol{top:calc(74px + env(safe-area-inset-top))}}`;
    document.head.append(st); hudE = document.createElement('div'); hudE.id = 'stade'; hudE.innerHTML = '<div class="vent"></div><div class="duel"></div><div class="tab"><b></b><i></i><span class="d"></span></div><ol></ol><div class="bon"><span class="s">SCHUSS</span><span class="a">ASPIRATION</span><span class="p">PRESSION</span></div>'; document.body.append(hudE);
    resultat = document.createElement('div'); resultat.id = 'resultat'; document.body.append(resultat); resultat.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest('button'); if (!b || !e) return; const k = EPREUVES.indexOf(e); abandonnerStade(); if (b.dataset.k === '0') lancer(k); else if (b.dataset.k === '1') ouvrirMenu(); });
    pousserB = el('pousser').querySelector('b');
  }
  const crs = enCourseStade(), tir = enTir(); hudE.classList.toggle('on', on); body.classList.toggle('stade', enStade()); if (!on) return;
  const v = hypot(walker.vx, walker.vy); (q('.vent')).style.opacity = tir || equip !== SKIS || mode !== 'foot' ? '0' : String(Math.max(0, Math.min(0.9, (v - 11) / 6 + aspi * 0.3)).toFixed(2));
  q('.bon .s').classList.toggle('on', schuss > 0.5 && !tir); q('.bon .a').classList.toggle('on', aspi > 0.25 && !tir);
  q('.bon .p').classList.toggle('on', tir && presse > 0.25); q('.duel').style.opacity = tir ? (presse * (0.75 + 0.25 * Math.sin(nowMs / 130))).toFixed(2) : '0';
  const descend = surStade() && equip === SKIS && v > 4 && pente(walker.x, walker.y, walker.h) < -0.05, l = descend ? 'TIENS :\nSCHUSS' : 'POUSSER'; if (pousserB && l !== libelle) { libelle = l; pousserB.innerHTML = l.replace('\n', '<br>'); }
  q('.tab').style.display = crs && !tir ? '' : 'none'; const liste = q('ol');
  if (!e || !crs) { if (liste.childElementCount) liste.textContent = ''; }
  if (e && crs) {
    mettre(q('.tab b'), duree(moi.t + moi.plus)); mettre(q('.tab i'), `${e.coureurs > 1 ? `${rang(classe)} / ${e.coureurs} · ` : ''}${moi.ph === 'anneau' ? `ANNEAU, encore ${moi.reste}` : `TOUR ${Math.min(e.tours, moi.tour + 1)}/${e.tours}`} · ${Math.round(v * 3.6)} km/h`);
    const d = q('.tab .d'); mettre(d, deltaT > 0 ? delta : ''); d.classList.toggle('moins', delta[0] === '−'); d.classList.toggle('plus', delta[0] === '+');
    if (rivaux.length) { const m0 = chemin(moi, e), l2 = rivaux.map(r => ({ n: r.p.nom, m: r.ph === 'fini' ? 1e6 - r.total : chemin(r, e!), a: r.ph === 'tir' ? 'au tir' : r.ph === 'anneau' ? 'anneau' : '' })).concat({ n: 'Toi', m: m0, a: '' }).sort((a, b) => b.m - a.m), p = l2.map((x, i) => `<li${x.n === 'Toi' ? ' class="moi"' : ''}>${i + 1} ${x.n}<u>${x.a || (x.n === 'Toi' || x.m > 1e5 ? '' : `${x.m > m0 ? '+' : '−'}${Math.abs(Math.round(x.m - m0))} m`)}</u></li>`).join(''); if (p !== page) { page = p; liste.innerHTML = p; } }
  }
  if (e && moi.ph === 'fini' && fini > 2.2 && resultat) {
    const L = [...rivaux.filter(r => r.ph === 'fini').map(r => ({ n: r.p.nom, t: r.total, f: r.fautes })), { n: 'Toi', t: moi.total, f: moi.fautes }].sort((a, b) => a.t - b.t), reste = rivaux.filter(r => r.ph !== 'fini').sort((a, b) => chemin(b, e!) - chemin(a, e!)), rec = records[e.id];
    const h = `<h2>${e.nom}${nouveau ? ' · RECORD' : ''}</h2><table>${L.map((x, i) => `<tr${x.n === 'Toi' ? ' class="moi"' : ''}><td>${rivaux.length ? i + 1 : ''}</td><td>${rivaux.length ? x.n : 'Ton temps'}</td><td>${i && rivaux.length ? `+${(x.t - L[0].t).toFixed(1)}` : duree(x.t)}</td><td>${x.f ? `${x.f} faute${x.f > 1 ? 's' : ''}` : 'sans faute'}</td></tr>`).join('')}${reste.map(r => `<tr><td></td><td>${r.p.nom}</td><td>en piste</td><td></td></tr>`).join('')}${!rivaux.length && !nouveau && rec ? `<tr><td></td><td>Record</td><td>${duree(rec.t)}</td><td></td></tr>` : ''}</table><footer><button data-k="0">Recommencer</button><button data-k="1">Autre épreuve</button><button data-k="2">Fermer</button></footer>`;
    if (h !== resultat.dataset.h) { resultat.dataset.h = h; resultat.innerHTML = h; } resultat.classList.add('on');
  }
}
export const etatStade = () => ({ epreuve: e?.id ?? null, moi: { ...moi, passages: [...moi.passages] }, rivaux: rivaux.map(r => ({ nom: r.p.nom, ph: r.ph, x: r.x, y: r.y, v: r.v, tour: r.tour, s: r.s, pose: r.pose, total: r.total, fautes: r.fautes })), schuss, aspi, presse, poudre, vise, v: hypot(walker.vx, walker.vy), pente: pente(walker.x, walker.y, walker.h), descend: pente(walker.x, walker.y, walker.h) < -0.05, air: enLairSkis(), classe, ecart: ecart.d, corps: corps.length, records, cap: footYaw, look: look.active, camera: camera.position.y });
