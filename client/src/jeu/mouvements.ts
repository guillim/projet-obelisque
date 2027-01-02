// Essai T1471 : une personne de plus joue devant le joueur 20 s de mouvements capturés (départ, marche, arrêt, virage à 90°, trois côtés
// d'un carré), puis attend 4 s debout et recommence. Éteint sans drapeau : rien n'est demandé, personne n'est ajouté.
//   ?mouvements         les captures (tex/m1-h1-mouvements.txt, paquet facultatif)
//   ?mouvements=actuel  le même trajet aux mêmes instants, avec l'allure d'aujourd'hui (pour comparer)
// Solo seulement : la personne prend une place de joueur en ligne. Elle traverse les obstacles, la simulation ne la connaît pas.
import { B, FS } from '../personnages/squelette';
import { adresse } from '../personnages/paquet';
import { PAS, enchainer, lireBanque, suivre, type Bout, type Trace } from '../personnages/mouvements';
import { GENRE_JOUEUR } from '../people';
import { net } from '../net';
import { freeSlots } from './calins';
import { people, walker } from './monde';
import { nowMs, started } from './etat';
import { posee } from './poses';
import { imposerVue } from './rendu';

const MARCHES = 3, COTES = 3, ATTENTE = 4, CORPS = 0, CHEMISE = 0x7a8a99;
// départ à `devant` m du joueur et `gauche` m à sa gauche : il passe d'abord de profil, puis s'éloigne, puis revient vers la gauche
const PLACE = { devant: 4.5, gauche: 3.2 };
// allure d'aujourd'hui : accélération du joueur et cap qui rejoint sa cible (shared/walker.ts)
const ACC = 4, CAP = 14;

/** L'allure d'aujourd'hui sur le trajet de la capture : mêmes côtés, mêmes instants de départ et de virage ; il arrive un peu avant, puis attend. */
function commeAujourdhui(suite: Bout[], bout: Trace, t: number, hanche: number, out: Trace): number {
  let dep = suite[0]; for (const b of suite) if (b.m.nom === 'depart' && t >= b.t0) dep = b;
  const i = suite.indexOf(dep), { data, n, dur } = suite[i + 1].m, virage = suite[i + 3], tourne = virage ? virage.t0 : Infinity, arrivee = virage ?? bout;
  const vit = (data[(n - 1) * PAS + FS] - data[FS]) / dur * hanche;
  const D = Math.hypot(arrivee.x - dep.x, arrivee.y - dep.y) * hanche, ta = vit / ACC, tv = (D - vit * ta) / vit, u = Math.max(0, t - dep.t0);
  const s = u < ta ? ACC * u * u / 2 : u < ta + tv ? vit * ta / 2 + vit * (u - ta) : D - ACC * Math.max(0, 2 * ta + tv - u) ** 2 / 2;
  out.x = dep.x * hanche + s * Math.cos(dep.h); out.y = dep.y * hanche + s * Math.sin(dep.h); out.h = dep.h + (t > tourne ? Math.PI / 2 * (1 - Math.exp(-CAP * (t - tourne))) : 0);
  return u < ta ? ACC * u : u < ta + tv ? vit : Math.max(0, ACC * (2 * ta + tv - u));
}

async function demarrer(actuel: boolean): Promise<void> {
  const r = await fetch(adresse('m1-h1-mouvements.txt'), { credentials: 'same-origin' }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const b = lireBanque(await r.text()), suite = enchainer(Array.from({ length: COTES }, (_, k): [typeof b.depart, number][] => [[b.depart, 1], [b.marche, MARCHES], [b.arret, 1], ...k < COTES - 1 ? [[b.virage, 1] as [typeof b.virage, number]] : []]).flat());
  const der = suite[suite.length - 1], T = der.t1, bout = suivre(suite, T, 1, { m: b.depart, t: 0, x: 0, y: 0, h: 0 }), tr: Trace = { m: b.depart, t: 0, x: 0, y: 0, h: 0 };
  let place = -1, t0 = -1, x0 = 0, y0 = 0, h0 = 0, hanche = 0;
  imposerVue(() => {
    // en ligne, la place revient aux joueurs
    if (net.online) { if (place >= 0) { people.hide(place); freeSlots.push(place); place = -1; } return; }
    if (place < 0) {
      if (!started || !freeSlots.length) return; place = freeSlots.pop()!; people.look(place, CORPS, CHEMISE, GENRE_JOUEUR); t0 = nowMs / 1000 + 1;
      const c = Math.cos(walker.h), s = Math.sin(walker.h); h0 = walker.h - Math.PI / 2; x0 = walker.x + c * PLACE.devant - s * PLACE.gauche; y0 = walker.y + s * PLACE.devant + c * PLACE.gauche;
    }
    let t = nowMs / 1000 - t0; const g = people.gabarit(place), q = posee(place); q.near = true; q.sobre = true;
    // la taille du corps affiché (il change quand le paquet arrive) est prise à chaque départ : en route, le trajet sauterait
    if (!hanche || t < 0) hanche = g ? g.R[B.pelvis * 3 + 1] * g.ech[0] : 0.93;
    if (t > T + ATTENTE) { const c = Math.cos(h0), s = Math.sin(h0); x0 += (bout.x * c - bout.y * s) * hanche; y0 += (bout.x * s + bout.y * c) * hanche; h0 += bout.h; t0 += T + ATTENTE; t -= T + ATTENTE; if (g) hanche = g.R[B.pelvis * 3 + 1] * g.ech[0]; }
    const joue = t >= 0 && t < T, vit = actuel ? commeAujourdhui(suite, bout, t, hanche, tr) : 0; if (!actuel) suivre(suite, t, hanche, tr);
    const c = Math.cos(h0), s = Math.sin(h0);
    q.x = x0 + tr.x * c - tr.y * s; q.y = y0 + tr.x * s + tr.y * c; q.h = h0 + tr.h; q.phase = 0;
    q.speed = actuel ? vit : !joue ? 0 : tr.m === b.marche ? 1.4 : tr.m === b.virage ? 0 : 0.7;
    if (joue && !actuel) { q.mvt = tr.m; q.mvtT = tr.t; }
    people.pose(place, q, nowMs / 1000);
  });
}

const choix = new URLSearchParams(location.search).get('mouvements');
if (choix !== null && choix !== '0') demarrer(choix === 'actuel').catch(e => console.warn('mouvements :', e));
