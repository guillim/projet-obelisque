// Stade de biathlon des Tuileries, côté jeu (règles : shared/stade.ts ; décor : decor/stade.ts ; tir : biathlon.ts) : menu des épreuves, mes skis en
// relief (pente, bosses, schuss, aspiration, poudreuse), adversaires et public pris parmi les patineurs, chrono, classement, records.
import * as THREE from 'three';
import { ANNEAU, aspiration, avancer, chemin, coureur, DEMI, ecart, EPREUVES, finirTir, grille, hauteur, longer, mettreEnPiste, pente, poserRival, pression, projeter, relief, rival, S_SORTIE, S_TIR, SCHUSS, TIR, sortieAnneau, sortieTir, stepRival, sur, surCouloir, demiDe, traceDe, TRACES, voler, type Epreuve, type Evt, type Pt, type Rival, type Saut, type Trace, type Voisin, lireRecords, type Record_ } from '@shared/stade';
import { chasse, COULOIR, grilleGlace, VITESSE } from '@shared/vitesse';
import { cadence, cap, PATINS, SKIS } from '@shared/glisse';
import { surGlace } from '@shared/noel';
import { VENDOR } from '@shared/camion';
import { epingle } from '@shared/comportements/caracteres/postes';
import { groundAt } from '@shared/world';
import { hypot } from '@shared/maths';
import { free } from '@shared/actor';
import { flying } from '@shared/balloon';
import { enNoel } from '../decor/noel';
import { LOOP_CLAP } from '../personnages/squelette';
import { coupDeFeu, crisse, ding, grelots, plaque, thud } from '../audio';
import { cris } from '../audio-foire';
import { look, readStick, touchesTenues } from '../input';
import { body, camera, crepes, DT, el, fx, meBody, minds, PED_AMB, peds, shown, walker } from './monde';
import { ballesRestantes, dire, duree, enTir, geler, monPouls, placer, sEntrainer, serie, setCourse, setPression } from './biathlon';
import { absolu, noter } from './records';
import { debut as debutTrace, finir as finirTrace, makeTrace, noter as noterTrace, sauter } from '@shared/trace/trace';
import { bloquer, chausser, courseGlace, equip, F, setBalises, setTenue, souffler } from './noel';
import { footYaw, nowMs, setShake, shake } from './etat';
import { mode } from './voiture';
import { LANGUE, bloc, ordinal, t as mot, type Cle } from './langue';

const trace = makeTrace(), moi = coureur(), rivaux: Rival[] = [], /** contre la montre : les autres courent sans être vus, leurs temps se découvrent à l'arrivée (Paul, 26 déc.) */ chronos: Rival[] = [], SEUL: Voisin[] = [], voisins: Voisin[] = [], PUBLIC = 14;
let e: Epreuve | null = null, decompte = 0, fini = 0, aspi = 0, schuss = 0, poudre = 0, tenu = false, tenuT = 0, garde = 0, vise = 0, perdu = 0, classe = 1, delta = '', deltaT = 0, sifflet = 0, trainee = 0, presse = 0;
/** Couloir de sortie du tir ou de l'anneau que je suis, abscisse, temps passé dedans ; où il débouche sur la piste. */
let sortie: Trace | null = null, so = 0, soT = 0, soFin = 0;
/** Rang du promeneur qui prête son corps à l'adversaire k, puis aux spectateurs ; −1 : aucun. */
const corps: number[] = [], role = new Int8Array(PED_AMB).fill(-1);
let records: Record<string, Record_> = {}; try { records = lireRecords(localStorage.getItem('obelisque.stade.2')); } catch { /* ignoré */ }

export const enStade = () => e !== null && moi.ph !== 'non';
export const enCourseStade = () => enStade() && moi.ph !== 'fini';
setCourse(enCourseStade);
const TOUTES = [...EPREUVES, VITESSE];
/** Sur la glace, course de patinage de vitesse ; sinon les pistes de ski du jardin. */
const glace = () => !!e?.piste, aux = () => (glace() ? PATINS : SKIS);
/** À pied sur la patinoire, hors course : le bouton du patinage de vitesse se propose. */
export const surPatinoire = () => enNoel() && mode === 'foot' && !e && surGlace(walker.x, walker.y);
export const lancerVitesse = () => lancer(3);
const surStade = () => enNoel() && walker.x > 107;
/** Ce que ma vitesse à skis ouvre du champ de la caméra (degrés). */
export const champSkis = () => (enNoel() && (equip === SKIS || glace()) && mode === 'foot' ? Math.max(0, Math.min(1, (hypot(walker.vx, walker.vy) - 7) / 9)) * 13 + aspi * 3 : 0);
const saut: Saut = { z: 0, vz: 0, air: 0 };
/** Hauteur au-dessus de la neige pendant un saut (m). */
export const enLairSkis = () => (saut.air > 0 ? Math.max(0, saut.z - hauteur(walker.x, walker.y)) : 0);

// --- Qui prête son corps ---
/** Où était chacun quand il a prêté son corps. */
const avant: { x: number; y: number; h: number }[] = [];
/** La vendeuse reste à sa crêperie, et les amis restent avec moi, sauf s'il manque des adversaires. */
function engager(n: number): void {
  liberer();
  for (const amis of [false, true]) for (let i = 0; i < PED_AMB && corps.length < (amis ? nR() : n); i++) {
    const p = peds[i]; if (i === VENDOR || epingle(i) || role[i] >= 0 || minds[i].fr > 0 !== amis || !shown(i) || !free(p) || flying(p.fly) || p.fly.alt > 0 || crepes.hold[i] > 0 || p.lull > 0) continue;
    role[i] = corps.length; corps.push(i); avant[i] = { x: p.st.x, y: p.st.y, h: p.st.h };
  }
}
/** Chacun est rendu à la place d'où il vient : parti du stade, il buterait contre le mur du jardin. Qui est resté sur la glace y reste, sans saut. */
function liberer(): void {
  if (enNoel()) for (const i of corps) { const p = peds[i], q = avant[i]; if (surGlace(p.st.x, p.st.y)) continue; p.st.x = q.x; p.st.y = q.y; p.st.h = q.h; p.st.vx = p.st.vy = 0; }
  corps.length = 0; role.fill(-1);
}
const nR = () => (e ? e.coureurs - 1 : 0);
function tenir(k: number, x: number, y: number, h: number, v: number): void { const p = peds[corps[k]]; if (!p) return; p.st.x = x; p.st.y = y; p.st.h = h; p.st.vx = Math.cos(h) * v; p.st.vy = Math.sin(h) * v; }
/** Demi-œuf du patineur de vitesse (part de celui du descendeur). */
const OEUF = 0.55;
setTenue({
  tient: i => i < PED_AMB && role[i] >= 0, skieur: i => !glace() && i < PED_AMB && role[i] >= 0 && role[i] < nR(),
  pose(i, p) {
    if (i < 0) { p.schuss = schuss; p.lift = (p.lift ?? 0) + enLairSkis(); return false; }
    const k = i < PED_AMB ? role[i] : -1; if (k < 0) return false;
    if (k >= nR()) { p.loop = LOOP_CLAP; const t = nowMs / 1900 + k * 0.37; p.loopT = t - Math.floor(t); p.speed = 0; return true; }   // le public applaudit
    const r = rivaux[k]; if (glace()) { p.schuss = r.ph === 'ski' ? OEUF : 0; return false; } p.schuss = r.ph === 'ski' && r.v > 5 && pente(r.x, r.y, r.h) < SCHUSS.pente ? 1 : 0; if (r.pose) { p.tilt = r.pose === 1 ? 1 : 0; p.avant = r.pose === 1; p.speed = 0; } return false;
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
  if (!menu) { menu = document.createElement('div'); menu.id = 'epreuves'; document.body.append(menu); menu.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest('button'); if (!b) return; fermerMenu(); const k = Number(b.dataset.k); if (k < 3) lancer(k); else if (k === 3) sEntrainer(); else if (k === 5) lancer(3); }); }
  const rec = (i: number) => { const r = records[EPREUVES[i].id]; return r ? `${r.place ? `${rang(r.place)} · ` : ''}${duree(r.t)}` : mot('aBattre'); };
  const abs = (id: Epreuve['id']) => { const a = absolu(id); return a ? `<em class="abs">${mot('recordAbsoluDe', { t: duree(a.t), nom: propre(a.nom) })}</em>` : ''; };
  menu.innerHTML = `<h2>${mot('titreStade')}</h2><div>${EPREUVES.map((q, i) => `<button data-k="${i}"><b>${nomDe(q)}</b><i>${mot(`${q.id}Piste` as Cle)} · ${bloc(`${Math.round(TRACES[q.trace].L)} m`)}</i><span>${regleDe(q)}</span><em>${q.coureurs > 1 ? mot('meilleurePlace') : mot('tonRecord')}${LANGUE === 'fr' ? ' ' : ''}: ${rec(i)}</em>${abs(q.id)}</button>`).join('')}<button data-k="3"><b>${mot('tirEcole')}</b><i>${mot('auStand')}</i><span>${mot('ecoleRegle')}</span></button></div><footer><button data-k="5">${mot('patinageVitesse')}</button><button data-k="4">${mot('fermer')}</button></footer>`;
  menu.classList.add('on');
}
/** Un pseudo dans du HTML (cleanName n'y laisse déjà ni balise ni guillemet). */
const propre = (t: string) => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const rang = (n: number) => ordinal(n);
/** Une épreuve dans la langue du joueur : son nom et sa règle (les clés suivent son `id`). */
const nomDe = (q: Epreuve): string => mot(q.id as Cle), regleDe = (q: Epreuve): string => mot(`${q.id}Regle` as Cle);
const Q: Pt = { x: 0, y: 0, h: 0 }, place = { x: 0, y: 0 };
export function lancer(k: number): void {
  if (!enNoel() || mode !== 'foot' || enTir() || !free(meBody)) return; fermerMenu();
  e = TOUTES[k]; if (equip !== aux()) chausser(aux()); courseGlace(glace()); const t = traceDe(e), g = glace() ? grilleGlace(0) : e.coureurs > 1 ? grille(1) : { recul: 2, d: 0 }; mettreEnPiste(moi, g.recul); moi.ph = 'decompte'; decompte = 5; fini = 0; delta = ''; perdu = 0; classe = 1; schuss = aspi = poudre = corde = 0;
  sur(t, -g.recul, Q); place.x = Q.x - Math.sin(Q.h) * g.d; place.y = Q.y + Math.cos(Q.h) * g.d; placer(place.x, place.y, Q.h); saut.z = hauteur(walker.x, walker.y); saut.vz = saut.air = 0;
  rivaux.length = 0; for (let i = 0; i < e.coureurs - 1; i++) { const r = rival(i, e.profils), p = glace() ? grilleGlace(i + 1) : grille(i < 1 ? 0 : i + 1); mettreEnPiste(r, p.recul); r.d = p.d; poserRival(r, e); rivaux.push(r); }
  chronos.length = 0; sortie = null; if (e.coureurs === 1) for (let i = 0; i < 7; i++) { const r = rival(i); mettreEnPiste(r, g.recul); poserRival(r, e); chronos.push(r); }
  voisins.length = 0; for (let i = 0; i < e.coureurs; i++) voisins.push({ ph: 'ski', m: 0, d: 0, v: 0 });
  engager(e.coureurs - 1 + (glace() ? 0 : PUBLIC)); dire(nomDe(e), 4.6, regleDe(e)); geler(true); bloquer(true); resultat?.classList.remove('on');
}
export function abandonnerStade(): void { if (!e) return; e = null; courseGlace(false); moi.ph = 'non'; rivaux.length = chronos.length = 0; sortie = null; liberer(); geler(false); schuss = aspi = 0; resultat?.classList.remove('on'); }

// --- Le schuss : POUSSER tenu ---
addEventListener('pointerdown', ev => { if (ev.target instanceof Element && ev.target.closest('#pousser')) tenu = true; }, true);
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { tenu = false; }, true);

/** Tirage des adversaires : propre à ce téléphone. */
const tirage = Math.random;
/** Un pas, après ma glisse. */
export function pasStade(): void {
  if (!enNoel()) { if (e) abandonnerStade(); fermerMenu(); return; }
  if (e && (mode !== 'foot' || (enCourseStade() && equip !== aux()) || (moi.ph === 'fini' && (glace() ? Math.abs(walker.x) > 27 || Math.abs(walker.y) > 38 : walker.x < 107)))) abandonnerStade();
  if (deltaT > 0) deltaT -= DT;
  if (glace()) pasGlace(); else pasRelief(); if (!e) return;
  if (moi.ph === 'decompte') {
    walker.x = place.x; walker.y = place.y; walker.vx = walker.vy = 0; const n = Math.ceil(decompte); decompte -= DT; if (decompte <= 0) { moi.ph = 'ski'; debutTrace(trace, walker.x, walker.y); geler(false); bloquer(false); dire(mot('partez'), 1.4, glace() ? mot('departGlace') : mot('departNeige')); ding(true); cris(0.35); } else if (n <= 3) { dire(String(n), 0.3); if (Math.ceil(decompte + DT) !== Math.ceil(decompte + 2 * DT)) ding(); }
  } else if (moi.ph !== 'fini') moi.t += DT; else fini += DT;
  // les autres
  const t = traceDe(e), n = rivaux.length; if (voisins.length) { const v = voisins[n]; v.ph = moi.ph; v.m = chemin(moi, e); v.d = ecart.d; v.v = hypot(walker.vx, walker.vy); }
  for (let k = 0; k < n; k++) { const r = rivaux[k], v = voisins[k]; v.ph = r.ph; v.m = chemin(r, e); v.d = r.d; v.v = r.v; }
  presse = n && moi.ph === 'tir' ? pression(e, moi.tirs, ballesRestantes(), voisins, n) : 0; if (enTir()) setPression(presse);
  if (moi.ph !== 'decompte') for (let k = 0; k < n; k++) { const r = rivaux[k], ev = stepRival(r, e, voisins, k, tirage, DT); if (ev === 'touche' || ev === 'loupe') { const l = 1 / (1 + (hypot(r.x - walker.x, r.y - walker.y) / 12) ** 2); if (l > 0.06) { coupDeFeu(0.3 * l); if (ev === 'touche') plaque(0.25 * l); } } }
  if (moi.ph !== 'decompte') courirChronos(2);
  for (let k = 0; k < n; k++) { const r = rivaux[k]; tenir(k, r.x, r.y, r.h, r.ph === 'tir' && r.pose ? 0 : r.v); }
  for (let k = n; k < corps.length; k++) { const j = k - n; tenir(k, (j < 7 ? 147 : 171) + j * 2.6 + 0.6 * Math.sin(k * 7), -31 - 0.8 * (k % 2), Math.PI / 2 + 0.25 * Math.sin(k * 3), 0); }
  if (sortie) suivreSortie(t);
  else if (moi.ph === 'ski' || moi.ph === 'anneau') {
    const an = moi.ph === 'anneau', s1 = an ? projeter(ANNEAU, walker.x, walker.y, moi.a, 1, 5) : projeter(t, walker.x, walker.y, moi.s, 2, 8);
    const loin = an && Math.abs(ecart.d) > 5; arrive(loin ? '' : avancer(moi, e, s1), t);
    // loin de la piste : on y est remis, sans rien gagner
    perdu = Math.abs(ecart.d) > (an || glace() ? 5 : 9) ? perdu + DT : 0; if (perdu > 1.6 || Math.abs(ecart.d) > 26) { perdu = 0; sur(an ? ANNEAU : t, an ? moi.a : moi.s, Q); sauter(trace); placer(Q.x, Q.y, Q.h); saut.z = hauteur(Q.x, Q.y); saut.vz = saut.air = 0; dire(mot(glace() ? 'retourCouloir' : 'retourPiste'), 1.2); }
  }
  if (n) { classe = 1; const m = chemin(moi, e); for (const r of rivaux) if (moi.ph === 'fini' ? r.ph === 'fini' && r.total < moi.total : r.ph === 'fini' || chemin(r, e) > m) classe++; }
  // T706 : la trace de ma course, jusqu'à l'arrivée (`terminer` l'envoie)
  if (moi.ph === 'ski' || moi.ph === 'tir' || moi.ph === 'anneau') noterTrace(trace, moi.t, walker.x, walker.y);
  if (nowMs > sifflet && walker.x > 135 && walker.x < 215 && walker.y < -5 && walker.y > -45) { sifflet = nowMs + 700 + 900 * Math.random(); grelots(0.5); }   // les cloches du public
}
/** Les absents du contre-la-montre : `n` pas chacun, plus vite que le temps, pour être rentrés avant moi. */
function courirChronos(n: number): void { if (e) for (const r of chronos) for (let i = 0; i < n && r.ph !== 'fini'; i++) stepRival(r, e, SEUL, -1, tirage, DT); }
/** Je me relève du tapis (ou je sors de l'anneau) déjà tourné vers la suite, avec de l'élan ; le couloir me mène à la piste. */
function partir(c: Trace, v: number, fin: number): void { sortie = c; so = soT = 0; soFin = fin; if (v) { surCouloir(c, 0, Q); sauter(trace); placer(Q.x, Q.y, Q.h); walker.vx = Math.cos(Q.h) * v; walker.vy = Math.sin(Q.h) * v; saut.z = hauteur(Q.x, Q.y); saut.vz = saut.air = 0; } }
function suivreSortie(t: Trace): void {
  const c = sortie!; so = longer(c, walker.x, walker.y, so); soT += DT; const v = hypot(walker.vx, walker.vy), an = moi.ph === 'anneau';
  if (!an) moi.s = Math.max(moi.s, S_TIR + (soFin - S_TIR) * so / c.L);
  if (v < 6.2 && readStick().y > -0.3) { walker.vx += Math.cos(walker.h) * 5 * DT; walker.vy += Math.sin(walker.h) * 5 * DT; }   // les premiers pas partent seuls
  if (so < c.L - 1.5 && Math.abs(ecart.d) < 6 && soT < 9) return;
  sortie = null; if (an) moi.a = Math.max(0, projeter(ANNEAU, walker.x, walker.y, 0, 1, 5)); else if (so >= c.L - 1.5) moi.s = projeter(t, walker.x, walker.y, soFin, 6, 6);
}
function arrive(ev: Evt, t: (typeof TRACES)[number]): void {
  if (!e || !ev) return; const rec = records[e.id];
  if (ev === 'tir') { const p = e.tirs[moi.tirs]; schuss = 0; sauter(trace); serie(p, m => { if (!e) return; finirTir(moi, e, m); { const an = moi.ph === 'anneau'; partir(sortieTir(e, TIR.x, an), 3.5, TIR.x - 160 + 16); } const suite = moi.tour === e.tours - 1 ? mot('dernierTourCri') : mot('tourSur', { n: moi.tour + 1, tours: e.tours }); dire(!m ? mot('sansFaute') : e.faute ? mot(m > 1 ? 'manqueesPlusTemps' : 'unePlusTemps', { m, s: m * e.faute }) : mot(m > 1 ? 'manquees' : 'uneManquee', { n: m }), 2.6, moi.reste ? mot(moi.reste > 1 ? 'toursAnneau' : 'unTourAnneau', { n: moi.reste }) : suite); });
    if (rivaux.length && moi.tirs === e.tirs.length - 1) { const m = chemin(moi, e), pres = rivaux.filter(r => r.ph !== 'fini').sort((a, b) => Math.abs(chemin(a, e!) - m) - Math.abs(chemin(b, e!) - m))[0]; if (pres && Math.abs(chemin(pres, e) - m) < 60) dire(mot('tirDecisif'), 2.8, mot('toutSeJoue', { nom: pres.p.nom })); }
    return; }
  if (ev === 'anneau') { ding(); dire(mot('encore', { n: moi.reste }), 1.2); return; }
  if (ev === 'sorti') { partir(sortieAnneau(e), 0, S_SORTIE + 13); ding(true); dire(mot('penaliteFaite'), 1.4, mot('retourSurPiste')); return; }
  if (e.coureurs === 1 && rec?.passages[moi.tour - 1] !== undefined) { const d = moi.passages[moi.tour - 1] - rec.passages[moi.tour - 1]; delta = `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(1)} s`; deltaT = 5; }
  if (ev === 'fini') { terminer(); return; }
  if (ev === 'cloche') { grelots(1); grelots(1); ding(true); } else ding();
  if (glace() && ev === 'cloche') cris(0.4);
  dire(ev === 'cloche' ? mot('dernierTour') : mot('tourBarre', { a: moi.tour + 1, b: e.tours }), 1.8, moi.tirs < moi.tour && moi.tirs < e.tirs.length ? mot(e.tirs[moi.tirs] === 1 ? 'auTirCouche' : 'auTirDebout') : `${Math.round(t.L)} m`);
}
function terminer(): void {
  if (!e) return; courirChronos(60 * 900); if (chronos.length) { classe = 1; for (const r of chronos) if (r.total < moi.total) classe++; } const rec = records[e.id], groupe = e.coureurs > 1; let place = 1; for (const r of rivaux) if (r.ph === 'fini') place++;
  const mieux = groupe ? !rec || place < (rec.place ?? 9) || (place === rec.place && moi.total < rec.t) : !rec || moi.total < rec.t;
  if (mieux) { records[e.id] = { t: +moi.total.toFixed(2), passages: moi.passages.map(x => +x.toFixed(2)), ...(groupe ? { place } : {}) }; try { localStorage.setItem('obelisque.stade.2', JSON.stringify(records)); } catch { /* ignoré */ } }
  battuAbsolu = noter(e.id, +moi.total.toFixed(2), finirTrace(trace, moi.t, walker.x, walker.y));
  ding(true); cris(0.5); dire(groupe ? (place === 1 ? mot('victoire') : place < 4 ? mot('podium', { rang: rang(place) }) : rang(place)) : mot('arrivee'), groupe ? 5 : 2.4, groupe ? duree(moi.total) : mot('classementArrive', { t: duree(moi.total) })); fini = 0; nouveau = mieux;
}
let nouveau = false, battuAbsolu = false;

// --- Mes skis en relief ---
/** En course, le stick vers l'avant suit la piste, et ses côtés décalent la trajectoire : au pouce, un virage à 50 km/h ne tiendrait pas autrement. Écrit la direction voulue dans `d`, rend faux si rien ne change. */
export function guider(d: { x: number; y: number }): boolean {
  if (!e || (moi.ph !== 'ski' && moi.ph !== 'anneau') || equip !== aux()) return false; const st = readStick(); if (sortie ? st.y < -0.3 : st.y <= 0.2) return false;
  const an = moi.ph === 'anneau', v = hypot(walker.vx, walker.vy); if (sortie) surCouloir(sortie, so + 2.2 + v * 0.3, Q); else sur(an ? ANNEAU : traceDe(e), (an ? moi.a : moi.s) + (glace() ? 1.6 + v * 0.22 : 2.5 + v * 0.35), Q);
  if (glace()) { const d = ligne(st.x); Q.x -= Math.sin(Q.h) * d; Q.y += Math.cos(Q.h) * d; }
  const a = Math.atan2(Q.y - walker.y, Q.x - walker.x), m = Math.max(sortie ? 0.7 : 0, Math.min(1, hypot(st.x, st.y))), b = a - Math.max(-1, Math.min(1, st.x)) * (glace() ? 0 : an ? 0.4 : 0.75); vise = cap(a - walker.h); d.x = Math.cos(b) * m; d.y = Math.sin(b) * m; return true;
}
/** Ma ligne dans le couloir (m, positif vers la corde) : le stick de côté la déplace, elle reste où on la laisse. */
let corde = 0; const ligne = (sx: number): number => { corde = Math.max(-COULOIR.demi + 0.35, Math.min(COULOIR.demi - 0.35, corde - (Math.abs(sx) > 0.15 ? sx : 0) * 2.6 * DT)); return corde; };
/** La course sur glace : aspiration, courbe qui déporte quand on arrive trop vite, glace râpée hors du couloir. */
function pasGlace(): void {
  souffler(0); saut.air = 0; F.cadence = 1; aspi = poudre = 0; if (!e || mode !== 'foot' || !free(meBody) || equip !== PATINS) { schuss = 0; return; }
  const v = hypot(walker.vx, walker.vy), court = moi.ph === 'ski'; schuss += ((court || moi.ph === 'decompte' ? OEUF : 0) - schuss) * Math.min(1, DT * 5); if (!court) return;
  const t = traceDe(e), d = ecart.d, m = chemin(moi, e); for (const r of rivaux) if (r.ph === 'ski') aspi = Math.max(aspi, aspiration(chemin(r, e) - m, r.d - d) * Math.min(1, r.v / 6));
  const h0 = sur(t, moi.s, Q).h, courbe = Math.abs(cap(sur(t, moi.s + 4, Q).h - h0)) / 4, c = Math.cos(walker.h), s = Math.sin(walker.h);
  const dehors = chasse(v, courbe, Math.max(0, d / COULOIR.demi)); if (dehors > 0) { walker.x += Math.sin(h0) * dehors * DT; walker.y -= Math.cos(h0) * dehors * DT; corde = Math.max(-COULOIR.demi, corde - dehors * DT); if (dehors > 0.6 && nowMs > trainee) { trainee = nowMs + 140; crisse(Math.min(1, dehors)); fx.puff(walker.x, walker.y, nowMs); } }
  poudre = Math.max(0, Math.min(1, (Math.abs(d) - demiDe(e) - 0.25) / 0.8)) * 0.35;
  const vf = walker.vx * c + walker.vy * s, a = Math.max(-Math.max(0, vf), relief(v, 0, 0, aspi, poudre) * DT); walker.vx += c * a; walker.vy += s * a;
}
function pasRelief(): void {
  if (!surStade() || equip !== SKIS || mode !== 'foot' || flying(meBody.fly) || enTir() || !free(meBody)) { schuss = Math.max(0, schuss - DT * 5); souffler(0); F.cadence = 1; aspi = 0; saut.air = 0; saut.vz = 0; return; }
  const v = hypot(walker.vx, walker.vy), z = hauteur(walker.x, walker.y), h = walker.h, p = pente(walker.x, walker.y, h);
  const t = voler(saut, z, (hauteur(walker.x + walker.vx * DT, walker.y + walker.vy * DT) - z) / DT, DT); if (t > 0.22) { crisse(Math.min(1, t * 1.6)); thud(Math.min(9, 4 + t * 8)); setShake(Math.max(shake, Math.min(0.45, t * 0.5))); fx.puff(walker.x, walker.y, nowMs); fx.puff(walker.x - Math.cos(h) * 0.7, walker.y - Math.sin(h) * 0.7, nowMs); }
  const enVol = saut.air > 0.06; F.cadence = enVol ? 1 : cadence(p);   // en côte raide, des pas courts et rapides
  tenuT = (tenu || touchesTenues(['Space'])) && v > 4 ? tenuT + DT : 0; if (tenuT === 0) garde = F.serie; const veut = tenuT > 0.24; schuss += ((veut ? 1 : 0) - schuss) * Math.min(1, DT * 7); if (veut) { F.force *= 1 - DT * 6; F.attente = Math.min(F.attente, 0.25); F.serie = garde; } souffler(schuss);   // la série de poussées parfaites attend la fin du schuss
  aspi = 0; poudre = 0;
  if (e && moi.ph === 'ski') {
    const m = chemin(moi, e), d = ecart.d; for (const r of rivaux) if (r.ph === 'ski') aspi = Math.max(aspi, aspiration(chemin(r, e) - m, r.d - d) * Math.min(1, r.v / 6));
    const plat = walker.x > 172 && walker.x < 216 && walker.y < -12 && walker.y > -50; if (!plat) poudre = Math.max(0, Math.min(1, (Math.abs(d) - DEMI) / 1.2));
  }
  if (enVol) return;
  const a = relief(v, p, schuss, aspi, poudre) * DT, c = Math.cos(walker.h), s = Math.sin(walker.h), vf = walker.vx * c + walker.vy * s, d = Math.max(-Math.max(0, vf), a);
  // à l'arrêt dans une petite pente, les carres tiennent
  if (v > 0.6 || Math.abs(p) > 0.09) { walker.vx += c * d; walker.vy += s * d; }
  if (schuss > 0.8 && v > 8 && nowMs > trainee) { trainee = nowMs + 90; const l = trainee % 180 < 90 ? 0.18 : -0.18; fx.puff(walker.x - c * 0.9 - s * l, walker.y - s * 0.9 + c * l, nowMs); }   // la neige fume derrière les skis
  if (poudre > 0.4 && v > 3 && Math.random() < 0.2) fx.puff(walker.x, walker.y, nowMs);
}

// --- Flèches au sol : la suite de la piste, le tapis ou l'anneau ; vertes où le schuss paie. Carabines des tireurs. ---
const E3 = new THREE.Euler(), PETIT = new THREE.Vector3(0.6, 1, 0.6);
setBalises((m, M) => {
  if (!e) return;
  for (const r of rivaux) if (r.pose) m.poser('carabine', (r.pose === 1 ? M.makeRotationY(Math.PI / 2) : M.makeRotationFromEuler(E3.set(0, Math.PI / 2, 0))).setPosition(r.x + 0.08, groundAt(r.x, r.y) + (r.pose === 1 ? 0.32 : 1.42), -(r.y + (r.pose === 1 ? 0.55 : 0.3))));
  if (enTir() || moi.ph === 'fini' || moi.ph === 'non') return;
  if (glace()) { const t = traceDe(e), av = (nowMs / 1000 * 4) % 3; for (let i = 0; i < 10; i++) { const d = 2.5 + i * 3 + av, q = sur(t, moi.s + d, Q), x = q.x - Math.sin(q.h) * corde, y = q.y + Math.cos(q.h) * corde; m.poser('chevron', M.makeRotationY(q.h).scale(PETIT).setPosition(x, groundAt(x, y) + 0.05, -y), aspi > 0.25 ? 0x4aa8ff : 0xffc400); } return; }
  if (sortie) {   // le couloir, puis la piste ou l'anneau
    const c = sortie, av = (nowMs / 1000 * 4) % 3, suite = moi.ph === 'anneau' ? ANNEAU : traceDe(e), deb = moi.ph === 'anneau' ? 0 : soFin;
    for (let i = 0; i < 12; i++) { const s = so + 2 + i * 3 + av, q = s < c.L ? surCouloir(c, s, Q) : sur(suite, deb + s - c.L, Q); m.poser('chevron', M.makeRotationY(q.h).setPosition(q.x, hauteur(q.x, q.y) + 0.09, -q.y), 0xffc400); }
    return;
  }
  const an = moi.ph === 'anneau', t = an ? ANNEAU : traceDe(e), s0 = an ? moi.a : moi.s, av = (nowMs / 1000 * 4) % 3;
  for (let i = 0; i < 12; i++) { const d = 2 + i * 3 + av, q = sur(t, s0 + d, Q), k = Math.exp(-d / 7), o = projeterMoi(t, s0), x = q.x + (walker.x - o.x) * k, y = q.y + (walker.y - o.y) * k; m.poser('chevron', M.makeRotationFromEuler(E3.set(0, q.h, Math.atan(pente(x, y, q.h)), 'YZX')).setPosition(x, hauteur(x, y) + 0.09, -y), pente(x, y, q.h) < -0.05 ? 0x35f08a : 0xffc400); }
});
const O: Pt = { x: 0, y: 0, h: 0 }; const projeterMoi = (t: (typeof TRACES)[number], s: number): Pt => sur(t, s, O);

// --- Affichage ---
let hudE: HTMLElement | null = null, resultat: HTMLElement | null = null, pousserB: HTMLElement | null = null, libelle = '', page = '';
/** Les nœuds de l'affichage, cherchés une seule fois. */
const noeuds: Record<string, HTMLElement> = {}, q = (c: string) => noeuds[c] ??= hudE!.querySelector(c) as HTMLElement, mettre = (x: HTMLElement, t: string) => { if (x.textContent !== t) x.textContent = t; };
/** Un voile plein écran : hors de la page tant qu'il ne se voit pas, sinon le téléphone le compose pour rien par-dessus le jeu. */
function voir(x: HTMLElement, o: number): void { const t = o < 0.02 ? 'none' : 'block'; if (x.style.display !== t) x.style.display = t; if (t === 'block') x.style.opacity = o.toFixed(2); }
/** Les traits du vent, peints une fois dans une petite image : un masque CSS plein écran était recalculé à chaque image, et la finesse du jeu en faisait les frais. */
function peindreVent(c: HTMLCanvasElement): void {
  const g = c.getContext('2d'); if (!g) return; const x = 160, y = 83, R = 200, d = g.createRadialGradient(x, y, 62, x, y, 150); d.addColorStop(0, 'rgba(255,255,255,0)'); d.addColorStop(1, 'rgba(255,255,255,.3)'); g.fillStyle = d;
  for (let i = 0; i < 28; i++) { const a = i * 2 * Math.PI / 28, e = 0.011 + 0.006 * (i % 3); g.beginPath(); g.moveTo(x, y); g.lineTo(x + R * Math.cos(a - e), y + R * Math.sin(a - e)); g.lineTo(x + R * Math.cos(a + e), y + R * Math.sin(a + e)); g.fill(); }
}
/** Mon nom dans les classements. */
const toi = mot('toi');
/** Le classement et le tableau d'arrivée ne sont recomposés que quatre fois par seconde. */
let listeA = 0;
export function hudStade(): void {
  const on = enNoel(); if (!on && !hudE?.classList.contains('on')) return;
  if (!hudE) {
    const st = document.createElement('style'); st.textContent = `#stade{position:fixed;inset:0;pointer-events:none;z-index:2;display:none;color:#fff;font-weight:800;text-shadow:0 1px 5px rgba(6,16,44,.75)}#stade.on{display:block}
#stade .tab{position:absolute;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);background:rgba(10,24,58,.66);padding:7px 15px;border-radius:15px;text-align:center;white-space:nowrap;font-size:14px}#stade .tab b{font-size:21px;font-variant-numeric:tabular-nums;margin-right:9px}#stade .tab i{font-style:normal;color:#ffd23a}#stade .tab .d,#stade .tab .c{margin-left:9px}#stade .tab .c{color:#ff9a8c;font-variant-numeric:tabular-nums}#stade .tab .c.bas{color:#6dffab}#stade .tab .d.moins{color:#6dffab}#stade .tab .d.plus{color:#ff9a8c}
#stade ol{position:absolute;right:calc(12px + var(--sr));top:calc(12px + env(safe-area-inset-top));margin:0;padding:7px 12px;list-style:none;background:rgba(10,24,58,.6);border-radius:13px;font-size:12.5px;line-height:1.5;font-weight:700}#stade ol:empty{display:none}#stade li.moi{color:#ffd23a}#stade li u{text-decoration:none;opacity:.75;margin-left:7px;font-weight:600}
#stade .bon{position:absolute;left:50%;bottom:calc(26px + var(--sb));transform:translateX(-50%);display:flex;gap:9px}#stade .bon span{padding:6px 13px;border-radius:99px;font-size:14px;background:rgba(26,142,92,.92);display:none}#stade .bon span.on{display:block}#stade .bon .a{background:rgba(40,110,220,.94)}#stade .bon .m{background:rgba(214,130,20,.95)}
#stade .bon .p{background:rgba(206,32,48,.95)}body.vise #stade .bon{bottom:calc(58px + var(--sb))}#stade .duel{position:absolute;inset:0;display:none;box-shadow:inset 0 0 22vmin rgba(214,20,40,.75)}
#stade .vent{position:absolute;inset:0;width:100%;height:100%;display:none}
body.stade #biathlon .msg{top:calc(84px + env(safe-area-inset-top));font-size:clamp(22px,7vmin,42px)}body.stade #tag,body.stade #coins{display:none}
#epreuves,#resultat{position:fixed;inset:0;z-index:30;display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(6,14,36,.66);color:#fff;padding:calc(10px + env(safe-area-inset-top)) 14px calc(10px + var(--sb));box-sizing:border-box}#epreuves.on,#resultat.on{display:flex}#epreuves h2,#resultat h2{margin:0;font-size:20px;letter-spacing:.04em}
#epreuves div{display:flex;gap:10px;width:100%;max-width:940px}#epreuves div button{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px;text-align:start;padding:13px;border:0;border-radius:16px;background:linear-gradient(160deg,#2a4f9e,#17305f);color:#fff;font:inherit;font-size:13px}#epreuves div button:nth-child(2){background:linear-gradient(160deg,#a43a4a,#5f1c2b)}#epreuves div button:nth-child(3){background:linear-gradient(160deg,#c07a1c,#6b3c0c)}#epreuves b{font-size:clamp(14px,2.25vw,17px)}#epreuves i{font-style:normal;opacity:.85;font-size:12px}#epreuves em{font-style:normal;font-weight:800;color:#ffe08a;margin-top:auto}
#epreuves div button:nth-child(4){background:linear-gradient(160deg,#1f8a63,#0d4633)}#epreuves em+em{margin-top:0;color:#fff}#epreuves footer,#resultat footer{display:flex;gap:10px}#epreuves footer button,#resultat footer button{border:0;border-radius:99px;padding:10px 18px;min-height:44px;background:rgba(255,255,255,.17);color:#fff;font:inherit;font-weight:700;font-size:14px}#resultat footer button:first-child{background:#1a8e5c}
#resultat{inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:18px;background:rgba(8,18,46,.88);padding:16px 22px;min-width:270px;max-height:94vh}#resultat table{font-size:14px;border-spacing:9px 1px}#resultat td:nth-child(3){font-variant-numeric:tabular-nums;text-align:right}#resultat tr.moi{color:#ffd23a;font-weight:800}#resultat p{margin:0;font-size:13px;opacity:.85}#resultat .voile{opacity:0;animation:devoile .4s ease-out forwards}@keyframes devoile{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media (orientation:portrait){#epreuves div{flex-direction:column;max-width:360px}#stade ol{top:calc(74px + env(safe-area-inset-top))}}`;
    document.head.append(st); hudE = document.createElement('div'); hudE.id = 'stade'; hudE.innerHTML = '<canvas class="vent" width="320" height="180"></canvas><div class="duel"></div><div class="tab"><b></b><i></i><span class="c"></span><span class="d"></span></div><ol></ol><div class="bon"><span class="s">' + mot('schuss') + '</span><span class="m">' + mot('cote') + '</span><span class="a">' + mot('aspiration') + '</span><span class="p">' + mot('pression') + '</span></div>'; document.body.append(hudE);
    resultat = document.createElement('div'); resultat.id = 'resultat'; document.body.append(resultat); resultat.addEventListener('click', ev => { const b = (ev.target as HTMLElement).closest('button'); if (!b || !e) return; const k = TOUTES.indexOf(e); abandonnerStade(); if (b.dataset.k === '0') lancer(k); else if (b.dataset.k === '1') ouvrirMenu(); });
    peindreVent(hudE.querySelector('canvas')!);
    pousserB = el('pousser').querySelector('b');
  }
  const crs = enCourseStade(), tir = enTir(), due = nowMs >= listeA || nowMs < listeA - 250; if (due) listeA = nowMs + 250; hudE.classList.toggle('on', on); body.classList.toggle('stade', enStade()); if (!on) return;
  const v = hypot(walker.vx, walker.vy); voir(q('.vent'), tir || (equip !== SKIS && !glace()) || mode !== 'foot' ? 0 : Math.max(0, Math.min(0.9, (v - 11) / 6 + aspi * 0.3)));
  q('.bon .s').classList.toggle('on', schuss > 0.5 && !tir && !glace()); q('.bon .a').classList.toggle('on', aspi > 0.25 && !tir);
  const cote = !tir && equip === SKIS && mode === 'foot' && surStade() && v > 1.5 && F.cadence < 0.8; q('.bon .m').classList.toggle('on', cote);
  q('.bon .p').classList.toggle('on', tir && presse > 0.25); voir(q('.duel'), tir ? presse * (0.75 + 0.25 * Math.sin(nowMs / 130)) : 0);
  const descend = surStade() && equip === SKIS && v > 4 && pente(walker.x, walker.y, walker.h) < -0.05, l = descend ? mot('tiensSchuss') : cote ? mot('plusVite') : mot('pousser'); if (pousserB && l !== libelle) { libelle = l; pousserB.innerHTML = l.replace('\n', '<br>'); }
  q('.tab').style.display = crs && !tir ? '' : 'none'; const liste = q('ol');
  if (!e || !crs) { if (liste.childElementCount) liste.textContent = ''; }
  if (e && crs) {
    mettre(q('.tab b'), duree(moi.t + moi.plus)); mettre(q('.tab i'), `${e.coureurs > 1 ? `${bloc(`${rang(classe)} / ${e.coureurs}`)} · ` : ''}${moi.ph === 'anneau' ? mot('anneauEncore', { n: moi.reste }) : mot('tourCompte', { a: Math.min(e.tours, moi.tour + 1), b: e.tours })} · ${bloc(`${Math.round(v * 3.6)} km/h`)}`);
    { const c = q('.tab .c'); mettre(c, `♥ ${Math.round(monPouls())}`); c.classList.toggle('bas', schuss > 0.5 && !glace()); }
    const d = q('.tab .d'); mettre(d, deltaT > 0 ? delta : ''); d.classList.toggle('moins', delta[0] === '−'); d.classList.toggle('plus', delta[0] === '+');
    if (due && rivaux.length) { const m0 = chemin(moi, e), l2 = rivaux.map(r => ({ n: r.p.nom, m: r.ph === 'fini' ? 1e6 - r.total : chemin(r, e!), a: r.ph === 'tir' ? mot('auTir') : r.ph === 'anneau' ? mot('anneau') : '' })).concat({ n: toi, m: m0, a: '' }).sort((a, b) => b.m - a.m), p = l2.map((x, i) => `<li${x.n === toi ? ' class="moi"' : ''}>${i + 1} ${x.n}<u>${x.a || (x.n === toi || x.m > 1e5 ? '' : `${x.m > m0 ? '+' : '−'}${Math.abs(Math.round(x.m - m0))} m`)}</u></li>`).join(''); if (p !== page) { page = p; liste.innerHTML = p; } }
  }
  if (due && e && moi.ph === 'fini' && fini > 2.2 && resultat) {
    const clm = chronos.length > 0, tous = clm ? chronos : rivaux, L = [...tous.filter(r => r.ph === 'fini').map(r => ({ n: r.p.nom, t: r.total, f: r.fautes })), { n: toi, t: moi.total, f: moi.fautes }].sort((a, b) => a.t - b.t), reste = tous.filter(r => r.ph !== 'fini').sort((a, b) => chemin(b, e!) - chemin(a, e!)), rec = records[e.id], a = absolu(e.id);
    // contre la montre, le classement se dévoile du dernier au premier, puis ma place
    const h = `<h2${clm ? ` class="voile" style="animation-delay:${0.3 + L.length * 0.38}s"` : ''}>${clm ? mot('surN', { rang: rang(classe), n: L.length }) : nomDe(e)}${battuAbsolu ? mot('titreRecordAbsolu') : nouveau ? mot('titreRecord') : ''}</h2><table>${L.map((x, i) => `<tr class="${x.n === toi ? 'moi ' : ''}${clm ? 'voile' : ''}"${clm ? ` style="animation-delay:${((L.length - 1 - i) * 0.38).toFixed(2)}s"` : ''}><td>${i + 1}</td><td>${x.n}</td><td>${i ? `+${(x.t - L[0].t).toFixed(1)}` : duree(x.t)}</td><td>${glace() ? '' : x.f ? (x.f > 1 ? mot('fautes', { n: x.f }) : mot('uneFaute')) : mot('zeroFaute')}</td></tr>`).join('')}${reste.map(r => `<tr><td></td><td>${r.p.nom}</td><td>${mot('enPiste')}</td><td></td></tr>`).join('')}</table>${clm ? `<p>${nomDe(e)} · ${mot('tonTemps', { t: duree(moi.total) })}${rec && !nouveau ? ` · ${mot('record')} ${duree(rec.t)}` : ''}</p>` : ''}${a ? `<p>${mot('recordAbsoluDe', { t: duree(a.t), nom: propre(a.nom) })}</p>` : ''}<footer><button data-k="0">${mot('recommencer')}</button><button data-k="1">${mot('autreEpreuve')}</button><button data-k="2">${mot('fermer')}</button></footer>`;
    if (h !== resultat.dataset.h) { resultat.dataset.h = h; resultat.innerHTML = h; } resultat.classList.add('on');
  }
}
export const etatStade = () => ({ epreuve: e?.id ?? null, moi: { ...moi, passages: [...moi.passages] }, rivaux: rivaux.map(r => ({ nom: r.p.nom, ph: r.ph, x: r.x, y: r.y, v: r.v, tour: r.tour, s: r.s, pose: r.pose, total: r.total, fautes: r.fautes })), chronos: chronos.map(r => ({ nom: r.p.nom, ph: r.ph, total: r.total, fautes: r.fautes })), sortie: !!sortie, pouls: monPouls(), cadence: F.cadence, schuss, aspi, presse, poudre, vise, v: hypot(walker.vx, walker.vy), pente: pente(walker.x, walker.y, walker.h), descend: pente(walker.x, walker.y, walker.h) < -0.05, air: enLairSkis(), classe, ecart: ecart.d, corps: corps.length, records, cap: footYaw, look: look.active, camera: camera.position.y });
