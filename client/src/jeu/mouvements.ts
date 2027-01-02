// Essai T1471 : une personne de plus joue devant le joueur 20 s de mouvements capturés (départ, marche, arrêt, virage à 90°, trois côtés
// d'un carré), puis attend 4 s debout et recommence. Éteint sans drapeau : rien n'est demandé, personne n'est ajouté.
//   ?mouvements         les captures (quatre clips de tex/m2-mouvements.txt, paquet facultatif)
//   ?mouvements=actuel  le même trajet aux mêmes instants, avec l'allure d'aujourd'hui (pour comparer)
// Solo seulement : la personne prend une place de joueur en ligne. Elle traverse les obstacles, la simulation ne la connaît pas.
import { B } from '../personnages/squelette';
import { adresse } from '../personnages/paquet';
import { lireBanque, poserSequence, sequence } from '../personnages/mouvements';
import { GENRE_JOUEUR } from '../people';
import { net } from '../net';
import { freeSlots } from './calins';
import { people, walker } from './monde';
import { nowMs, started } from './etat';
import { posee } from './poses';
import { imposerVue } from './rendu';

const ATTENTE = 4, CORPS = 0, CHEMISE = 0x7a8a99;
// départ à `devant` m du joueur et `gauche` m à sa gauche : il passe d'abord de profil, puis s'éloigne, puis revient vers la gauche
const PLACE = { devant: 4.5, gauche: 3.2 };

async function demarrer(actuel: boolean): Promise<void> {
  const r = await fetch(adresse('m2-mouvements.txt'), { credentials: 'same-origin' }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const S = sequence(lireBanque(await r.text())), { T, fin } = S;
  let place = -1, t0 = -1, x0 = 0, y0 = 0, h0 = 0, hanche = 1, mesurer = true;
  imposerVue(() => {
    // en ligne, la place revient aux joueurs
    if (net.online) { if (place >= 0) { people.hide(place); freeSlots.push(place); place = -1; } return; }
    if (place < 0) {
      if (!started || !freeSlots.length) return; place = freeSlots.pop()!; people.look(place, CORPS, CHEMISE, GENRE_JOUEUR); t0 = nowMs / 1000 + 1; mesurer = true;
      const c = Math.cos(walker.h), s = Math.sin(walker.h); h0 = walker.h - Math.PI / 2; x0 = walker.x + c * PLACE.devant - s * PLACE.gauche; y0 = walker.y + s * PLACE.devant + c * PLACE.gauche;
    }
    let t = nowMs / 1000 - t0; const q = posee(place);
    if (t > T + ATTENTE) { const c = Math.cos(h0), s = Math.sin(h0); x0 += (fin.x * c - fin.y * s) * hanche; y0 += (fin.x * s + fin.y * c) * hanche; h0 += fin.h; t0 += T + ATTENTE; t -= T + ATTENTE; mesurer = true; }
    // la taille du corps affiché (il change quand le paquet arrive) est prise une fois par départ : en route, le trajet sauterait
    if (mesurer && t >= 0) { const g = people.gabarit(place); hanche = g ? g.R[B.pelvis * 3 + 1] * g.ech[0] : 0.93; mesurer = false; }
    poserSequence(S, t, hanche, actuel, q);
    const c = Math.cos(h0), s = Math.sin(h0), x = q.x, y = q.y; q.x = x0 + x * c - y * s; q.y = y0 + x * s + y * c; q.h += h0;
    people.pose(place, q, nowMs / 1000);
  });
}

const choix = new URLSearchParams(location.search).get('mouvements');
if (choix !== null && choix !== '0') demarrer(choix === 'actuel').catch(e => console.warn('mouvements :', e));
