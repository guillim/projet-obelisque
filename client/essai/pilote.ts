/* Page d'essai (T1464) : conduit le vrai match du jeu (même entrée que la carte, même carte de fin, même croix) et le mesure de
   l'extérieur, avec une boucle d'images à elle. */
import { unlockAudio, muteAudio } from '../src/audio';
import { begin, pret } from '../src/jeu/boucle';
import { PARC, porteDe } from '../src/jeu/carte-plan';
import { hoteMatch, quitterMatch } from '../src/jeu/match-entree';
import { enMatch, leMatch } from '../src/jeu/match-etat';
import { VISAGES } from '../src/jeu/match-visages';
import { renderer } from '../src/jeu/monde';
import { HOTE } from '../src/jeu/teleport';
import { messagePanne } from '../src/jeu/teleport-panne';
import { sauter } from '../src/jeu/teleport-plan';
import { hdEtat } from '../src/hd';
import { etatTetes } from '../src/match/tetes';
import { PHASE, type Match } from '../../shared/match-types';
import { bouton, details, dire, montrer, tableau } from './ecran';
import { fautes, noter } from './journal';
import { MOMENTS_NOMS, Mesure, cases } from './mesure';
import { SORTES, traits } from './traits';

declare const __BUILD__: string;
/** La carte de fin reste seule à l'écran tant de ms avant les mesures. */
const CARTE_MS = 2500;
/** Au retour d'une pause (téléphone debout, page cachée), le temps que l'image retrouve sa taille ne se compte pas. */
const REPRISE_MS = 600;
let reprise = 0;
const debout = matchMedia('(orientation:portrait) and (pointer:coarse)');
const ips = document.getElementById('essaiIps')!, saut = document.getElementById('saut')!;

type Etat = 'charge' | 'accueil' | 'entree' | 'match' | 'mesures';
let etat: Etat = 'charge', mesure = new Mesure(), parti = false;
let pretA = 0, touche = 0, afficheA = 0, unePreteA = 0, troisPretesA = 0, carteA = 0, quitte = false;
let compteA = 0, compte = 0, regardeA = 0;
let finesseDebut = 0, finesseBasse = 0, visages = 0, visagesDetailles = 0, vu = -1, aVoir = -1, tetesVues = 0;
const departTraits = traits.slice();
let annules = 0;

// un trait que le téléphone reprend (geste du système, appel) : il ne compte pas, on le dit
document.addEventListener('pointercancel', e => { if (etat === 'match' && (e.target as Element | null)?.id === 'match-traits') annules++; }, true);
renderer.domElement.addEventListener('webglcontextlost', () => noter('affichage coupé par le téléphone'));

function momentDe(m: Match): number { return m.phase === PHASE.entree ? 0 : m.phase === PHASE.but ? 2 : m.phase === PHASE.fin ? 3 : 1; }
function remettre(): void {
  mesure = new Mesure(); carteA = 0; quitte = false; visages = visagesDetailles = annules = 0; vu = aVoir = -1;
  for (let i = 0; i < traits.length; i++) departTraits[i] = traits[i];
  finesseDebut = finesseBasse = renderer.getPixelRatio();
}
/** Entre au match comme le bouton de la carte. La main rendue, `pas()` suit le match. */
async function entrer(): Promise<void> {
  etat = 'entree'; montrer('attente'); dire('Panne', '');
  touche = performance.now(); afficheA = unePreteA = troisPretesA = 0;
  const but = { t: PARC.t, ...porteDe(PARC.signe!)!, porte: true, loin: 4, match: true as const };
  const fin = await sauter(hoteMatch(HOTE, o => { if (o) dire('Recu', `Le match arrive… ${Math.round(o / 1024)} Ko`); }), but);
  if (typeof fin === 'string' && fin === 'ok' && enMatch()) { remettre(); etat = 'match'; return; }
  const raison = typeof fin === 'string' ? 'Le jeu n’est pas prêt, réessaie dans un instant.' : messagePanne(fin);
  noter(typeof fin === 'string' ? `entrée refusée` : `entrée : ${fin.technique}`);
  etat = 'accueil'; dire('Panne', raison); montrer('accueil');
}
/** Dans le geste : le son, et le plein écran là où le téléphone l'accorde. */
function geste(): void {
  unlockAudio();
  try { void document.documentElement.requestFullscreen?.()?.catch(() => { /* refusé */ }); } catch { /* refusé */ }
}
bouton('Jouer').addEventListener('click', () => {
  if (etat !== 'accueil') return;
  geste();
  if (!parti) { parti = true; begin(null); }
  void entrer();
});
bouton('Rejouer').addEventListener('click', () => {
  if (etat !== 'mesures') return;
  geste();
  const b = document.querySelector<HTMLButtonElement>('body.match-carte .cr-boutons .or');
  // la carte de fin est encore là : c'est son « Rejouer », qui garde le stade et les têtes, comme dans le jeu
  if (b && !b.disabled) { b.click(); remettre(); etat = 'match'; montrer(''); return; }
  if (enMatch()) return;
  void entrer();
});

const s = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
function conclure(): void {
  etat = 'mesures'; ips.textContent = '';
  // la carte rejouée avant les mesures : le nouveau match n'a pas à courir dessous
  if (enMatch() && !document.body.classList.contains('match-carte')) void quitterMatch();
  if (quitte) muteAudio();
  tableau([
    ['', 'img/s', 'plus basse (1 s)', '> 20 ms', '> 34 ms', 'pire', 'durée'],
    ...MOMENTS_NOMS.map((n, k) => [n, ...cases(mesure.moments[k])]),
    ['tout', ...cases(mesure.total())],
  ]);
  const par = traits.map((n, i) => n - departTraits[i]), total = par.reduce((a, b) => a + b, 0);
  const t = etatTetes(), hd = hdEtat(), toile = renderer.domElement;
  const recu = performance.getEntriesByType('resource').reduce((a, r) => a + (r as PerformanceResourceTiming).encodedBodySize, 0);
  const erreurs = [...fautes, ...(t?.refus ?? []).map(r => `tête ${r}`)];
  if (!renderer.extensions.has('WEBGL_compressed_texture_astc')) erreurs.push('textures ASTC absentes : ni têtes détaillées ni photos');
  const x = (r: number) => `x${+r.toFixed(2)}`;
  details([
    `Traits : ${total} donnés ; ${SORTES.map((n, i) => `${n} ${par[i]}`).filter((_, i) => par[i] || (i >= 1 && i <= 3)).join(', ')} ; sans effet ${par[0]} ; repris par le téléphone ${annules}`,
    `Finesse : ${x(renderer.getPixelRatio())} (au départ ${x(finesseDebut)}, la plus basse ${x(finesseBasse)}) ; écran ${innerWidth}×${innerHeight} à ${+devicePixelRatio.toFixed(2)} ; image ${toile.width}×${toile.height}${hd.etat === 'ignore' ? ` ; photos coupées par le jeu (${hd.raison})` : ''}`,
    `Attente : page prête en ${s(pretA)} ; match à l’image ${s(afficheA)} après « Jouer » ; 1re tête ${unePreteA ? s(unePreteA) : 'jamais'}, 3 têtes ${troisPretesA ? s(troisPretesA) : 'jamais'}`,
    `Visages en gros plan : ${visagesDetailles} détaillés sur ${visages} ; têtes chargées : ${tetesVues} ; paquets reçus : ${(recu / 1048576).toFixed(1).replace('.', ',')} Mo ; version ${__BUILD__}`,
    erreurs.length ? `Absents ou en erreur : ${erreurs.join(' ; ')}` : 'Paquets absents ou en erreur : aucun.',
  ]);
  dire('Titre', quitte ? 'Mesures (match quitté avant la fin)' : 'Mesures du match');
  montrer('mesures');
}
/** Les têtes : quatre fois par seconde au plus, jamais à chaque image. */
const pretes = new Set<number>();
function regarderTetes(): void {
  const t = etatTetes(); if (!t) return;
  for (const r of t.pretes) pretes.add(r);
  tetesVues = pretes.size;
  if (t.pretes.length >= 1 && !unePreteA) unePreteA = performance.now() - touche;
  if (t.pretes.length >= 3 && !troisPretesA) troisPretesA = performance.now() - touche;
}
function pas(t: number): void {
  requestAnimationFrame(pas);
  if (etat === 'charge') {
    if (!pret) return;
    etat = 'accueil'; pretA = performance.now(); montrer('accueil'); document.getElementById('essaiDebout')!.classList.add('pret');
    return;
  }
  bouton('Rejouer').disabled = etat === 'mesures' && (enMatch() ? !document.querySelector('body.match-carte .cr-boutons .or:enabled') : saut.classList.contains('on'));
  if ((etat === 'entree' || etat === 'match') && t - regardeA > 250) { regardeA = t; regarderTetes(); }
  if (etat !== 'match') return;
  const m = leMatch();
  // la croix, ou « Retour à Paris » sur la carte
  if (!m) { quitte = !carteA; conclure(); return; }
  if (saut.classList.contains('on')) { mesure.coupure(); return; }
  if (!afficheA) { afficheA = t - touche; montrer(''); }
  if (debout.matches || document.hidden) reprise = t + REPRISE_MS;
  if (t < reprise) { mesure.coupure(); return; }
  mesure.image(t, momentDe(m));
  const r = renderer.getPixelRatio(); if (r < finesseBasse) finesseBasse = r;
  // un visage : jugé une image après la coupe, quand le dessin a choisi sa tête
  if (aVoir >= 0) { visages++; if (etatTetes()?.montree === aVoir) visagesDetailles++; aVoir = -1; }
  if (VISAGES.vu !== vu) { vu = VISAGES.vu; if (vu >= 0) aVoir = vu; }
  compte++;
  if (t - compteA >= 500) { ips.textContent = `${Math.round(compte * 1000 / (t - compteA))} img/s`; compteA = t; compte = 0; }
  const carte = document.body.classList.contains('match-carte');
  if (carte && !carteA) carteA = t;
  if (carteA && (!carte || t - carteA > CARTE_MS)) conclure();
}
// page cachée : plus aucune image ne vient le dire
document.addEventListener('visibilitychange', () => { reprise = performance.now() + REPRISE_MS; mesure.coupure(); });
requestAnimationFrame(pas);
