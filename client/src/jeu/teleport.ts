// T721 (owner, 28 déc.) : téléportation secrète. Carte ouverte, un doigt immobile sur un lieu, puis une confirmation. Aucun indice à
// l'écran. Ici la page et le monde ; les règles, sans eux : teleport-plan.ts.
import { flying } from '@shared/balloon';
import { AUCUN } from '@shared/escalade';
import { lunging } from '@shared/actor';
import { hauteurPente } from '@shared/pentes';
import { makeSit } from '@shared/siege';
import { net, sendRelease } from '../net';
import { allCarStates, cars, el, lap, meBody, minds, sh0, sx0, sy0, TOUCH_MS, walker, wPrev, body } from './monde';
import { driving, enEntree, mode, poserACote } from './voiture';
import { abri, nowMs, setAbri, setCamH, setFootYaw, setSaut, setVerrou } from './etat';
import { enPassage } from './passage';
import { noteCoupe } from './caracteres';
import { enManege } from './foire';
import { busy } from './plaquage';
import { dropFriend, lulled, posing } from './calins';
import { maGrimpe } from './escalade';
import { enVol, reliefDe } from './relief';
import { descente, enTrott } from './trottinette';
import { monSiege } from './siege';
import { apaiser } from './temoins';
import { acts } from './coups';
import { annulerPieces } from './pas';
import { allerZones, lacherCible } from './zones';
import { aRecharger, selonVersion, messagePanne, type Panne } from './teleport-panne';
import { noterSaut } from './rapport';
import { K_ME } from './coups';
import { arcTient } from './arc';
import { quitterArc } from './arc-vue';
import { aLaFermeture, fermerCarte, lacherDoigts, marquer, planSous, touche } from './carte';
import { PARC, versNord } from './carte-plan';
import { hoteMatch } from './match-entree';
import { annulerTour, AppuiLong, arrivee, butSous, entreeSous, motifRefus, sauter, ToucherBref, type But, type Hote } from './teleport-plan';
import { t } from './langue';

const boite = el('carte'), modale = el('tele'), mot = el('tele-mot'), noir = el('saut');
let but: But | null = null, enCours = false, motFin = 0;

declare const __BUILD__: string;
const pasAMoi = (): string => {
  const c = mode === 'car' ? cars[driving] : null;
  return motifRefus({
    passage: enPassage(), manege: enManege() >= 0, abri: abri && !arcTient(),
    chute: meBody.down > 0 || meBody.tilt > 0.28 || meBody.tk > 0, coup: meBody.stag > 0, prise: meBody.duo !== 0,
    // sur un engin, mes mains sont prises (`lock`) sans que rien ne me tienne
    geste: (busy() && !enTrott()) || lunging(meBody), lethargie: lulled(), calin: (posing.get(net.id) ?? 0) > nowMs,
    ballon: flying(meBody.fly), grimpe: maGrimpe.mv !== AUCUN, boucle: !!c?.tour,
    vol: enVol() || !!c && (c.drift.t > 0 || reliefDe(c).air), portiere: enEntree(),
  });
};
// assez long pour lire la raison (T753)
const LIRE_MS = 5000;
function dire(t: string): void {
  mot.textContent = t; mot.classList.add('on'); clearTimeout(motFin); motFin = window.setTimeout(() => mot.classList.remove('on'), LIRE_MS);
}
const direPasMaintenant = (motif: string): void => dire(t('pasMaintenant', { motif }));
/** La version publiée, demandée sans cache, 3 s au plus ; '' dans le doute. */
async function versionPubliee(): Promise<string> {
  const coupe = new AbortController(), fin = setTimeout(() => coupe.abort(), 3000);
  try {
    const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store', signal: coupe.signal });
    return r.ok ? (await r.text()).trim() : '';
  } catch { return ''; } finally { clearTimeout(fin); }
}
async function direPanne(p: Panne, lieu: string): Promise<void> {
  if (p.quoi === 'absent') p = selonVersion(p, await versionPubliee(), typeof __BUILD__ === 'string' ? __BUILD__ : '?');
  noterSaut(`téléportation ratée vers ${lieu} : ${p.quoi}, ${p.technique}`);
  dire(messagePanne(p));
  // T754 : le remède est de recharger : la carte de T752 s'ouvre (#recharge, index.html), rien ne se recharge sans RECHARGER
  if (aRecharger(p)) dispatchEvent(new CustomEvent('obelisque-recharger', { detail: messagePanne(p) }));
}
function annuler(): void { but = null; modale.classList.remove('on'); marquer(null); }
function proposer(sx: number, sy: number): void {
  const q = planSous(sx, sy); if (!q || enCours) return;
  const b = butSous(q, allCarStates, walker.h); if (!b) return;
  lacherDoigts(); appui.oublier();
  const non = pasAMoi(); if (non) { direPasMaintenant(non); return; }
  but = b; marquer(b.match ? PARC.p : versNord(b.x, b.y));
  el('teleNom').textContent = b.t;
  // la carte de confirmation se met du côté opposé à l'épingle
  modale.classList.toggle('gauche', sx > innerWidth / 2); modale.classList.add('on');
}

const texteSaut = noir.querySelector('span')!, CHARGE = texteSaut.textContent ?? '';
// T754 : ce qui est arrivé, pour qu'on voie qu'un réseau lent avance
function recu(octets: number): void {
  const x = octets ? t('chargementLieuKo', { ko: Math.round(octets / 1024) }) : CHARGE;
  if (x !== texteSaut.textContent) texteSaut.textContent = x;
}
const attendre = () => new Promise<void>(r => { const fin = () => { clearTimeout(filet); r(); }; const filet = setTimeout(fin, 100); requestAnimationFrame(fin); });
export const HOTE: Hote = {
  refuse: () => pasAMoi() !== '',
  geler(on) { setSaut(on); setVerrou(on); setAbri(on); body.classList.toggle('saut', on); if (!on) lacherCible(); },
  noir(on) { noir.classList.toggle('on', on); return new Promise(r => setTimeout(r, 220)); },
  ici: () => { const s = mode === 'car' ? cars[driving].s : walker; return { x: s.x, y: s.y, h: s.h }; },
  depart: () => ({ x: sx0, y: sy0, h: sh0 }),
  descendre() {
    if (mode === 'car') {
      const i = driving, c = cars[i].s; c.vx = c.vy = c.vf = c.slip = 0;
      sendRelease(i, c.x, c.y, c.h); cars[i].touched = nowMs + TOUCH_MS; poserACote(c);
    }
    if (enTrott()) descente();
    if (arcTient()) quitterArc();
    Object.assign(monSiege, makeSit());
    meBody.sur = meBody.z = 0; walker.vx = walker.vy = 0; acts.delete(net.id);
  },
  charger: (p, de) => { recu(0); return allerZones(p.x, p.y, de, attendre, recu); },
  arrivee: b => arrivee(b, allCarStates),
  poser(p) {
    noteCoupe();
    const z = hauteurPente(p.x, p.y);
    Object.assign(walker, { x: p.x, y: p.y, h: p.h, z, vx: 0, vy: 0 }); Object.assign(wPrev, { x: p.x, y: p.y, h: p.h });
    setFootYaw(p.h); setCamH(p.h); meBody.safe = Math.max(meBody.safe, 3);
  },
  // records partagés : rien d'une course en cours ne survit au saut ; les amis ne traversent pas la ville, l'amitié s'arrête là
  annuler() {
    annulerTour(lap); annulerPieces(); apaiser();
    for (let k = 0; k < minds.length; k++) if (minds[k].fr > 0 && minds[k].fl === K_ME) dropFriend(k);
  },
};
async function partir(): Promise<void> {
  const b = but; if (!b || enCours) return;
  annuler(); enCours = true;
  try {
    const non = pasAMoi(); if (non) { direPasMaintenant(non); return; }
    fermerCarte(); mot.classList.remove('on');
    const fin = await sauter(b.match ? hoteMatch(HOTE, recu) : HOTE, b);
    if (typeof fin !== 'string') await direPanne(fin, b.t);
  } finally { enCours = false; }
}

const appui = new AppuiLong(proposer);
// T1400 : le Parc des Princes n'est pas un secret, un simple toucher suffit ; ailleurs, rien ne se passe
const bref = new ToucherBref((x, y) => { const q = planSous(x, y); if (q && entreeSous(q.poses, q.x, q.y) === PARC.signe) proposer(x, y); });
boite.addEventListener('pointerdown', ev => { if (ev.button > 0 || (ev.target as Element).closest('button')) return; appui.poser(ev.pointerId, ev.clientX, ev.clientY); bref.poser(ev.pointerId, ev.clientX, ev.clientY); });
boite.addEventListener('pointermove', ev => { appui.bouger(ev.pointerId, ev.clientX, ev.clientY); bref.bouger(ev.pointerId, ev.clientX, ev.clientY); });
const lever = (ev: PointerEvent) => { appui.lever(ev.pointerId); bref.oublier(ev.pointerId); };
boite.addEventListener('pointerup', ev => { bref.lever(ev.pointerId); lever(ev); }); boite.addEventListener('pointercancel', lever); boite.addEventListener('lostpointercapture', lever);
// à la souris ou sur Android, un appui long ouvrirait le menu de la page
boite.addEventListener('contextmenu', ev => ev.preventDefault());
// Toucher à côté de la confirmation annule. Le doigt qui l'a fait paraître est resté sur la carte : le lever ne presse rien.
touche(modale, () => annuler());
for (const e of [el('teleNon'), el('teleOui')]) touche(e, () => { if (e.id === 'teleOui') void partir(); else annuler(); });
el('teleNom').parentElement!.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); });
aLaFermeture.push(() => { appui.oublier(); bref.tout(); annuler(); });

/** Crochets de test. */
export const etatSaut = () => ({ enCours, but: but && { ...but }, mot: mot.classList.contains('on') ? mot.textContent : '' });
