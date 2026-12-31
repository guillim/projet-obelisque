// Émoticônes (T23) : bulles au-dessus des têtes, réactions des promeneurs, relais réseau.
import { hypot } from '@shared/maths';
import { free } from '@shared/actor';
import { buildEmotes, initEmoteWheel } from '../emotes';
import { emoteAllowed, emoteId, npcEmote, selfieBoitier, selfieEtape, EMOTE_MS, EMOTE_NEAR, EV_HUGGED, EV_SAW, E_SELFIE, SELFIE_BAISSE, SELFIE_LEVE, SELFIE_RANGE } from '@shared/emote';
import type { Pose } from '../people';
import { net, sendEmote } from '../net';
import { camera, cars, meBody, PED_AMB, PED_N, peds, pedSt, people, promo, scene, shown, SLOT_ME, SLOT_PED, walker } from './monde';
import { driving, mode } from './voiture';
import { PEDK, pedOfHug, remoteVisuals } from './calins';
import { nowMs, started } from './etat';
import { marquer } from './emus';
import { epingle } from '@shared/comportements/caracteres/postes';
import { noteEmote, silence } from './caracteres';
import { remotes } from './reseau';

// --- Émoticônes (T23) : un émoji au-dessus de la tête pendant 3 s, jamais de texte. Mêmes règles pour tous : joueurs et
// promeneurs les affichent pareil ; personnes désignées comme pour le câlin (joueur net.id, PEDK(i)). Le serveur vérifie et relaie.
export const emo = buildEmotes(scene), myEmo = { last: -1e9 }, npcEmo = new Map<number, number>(), emoRng = { r: 4242 };
// Geste du corps qui accompagne l'émoticône (T119, B28) : qui montre quoi et depuis quand, pour le joueur, les autres joueurs et les
// promeneurs pareil ; lu par poseEmote à chaque image, le geste lui-même est une couche de pose (personnages/emote.ts).
const gesteDe = new Map<number, { e: number; t: number; coupe: boolean; vu: number; haut: number; hT: number }>();
// Une place de réserve change d'occupant : la bulle (et son geste) de qui l'avait ne passe pas au suivant
const dela = new Map<number, number>();
const occupant = (key: number): number => { const p = pedOfHug(key) - PED_AMB; return p >= 0 ? promo[p] ?? -1 : -1; };
const autreQue = (key: number): boolean => dela.has(key) && dela.get(key) !== occupant(key);
// Les gestes finis sont retirés à chaque nouvelle émoticône : la table ne garde jamais plus que les gestes en cours (joueurs partis compris).
function montre(key: number, e: number): void {
  for (const [k, v] of gesteDe) if (nowMs - v.t >= EMOTE_MS) gesteDe.delete(k);
  dela.set(key, occupant(key)); emo.show(key, e, nowMs); const g = gesteDe.get(key); if (g) { g.e = e; g.t = g.vu = nowMs; g.coupe = false; } else gesteDe.set(key, { e, t: nowMs, coupe: false, vu: nowMs, haut: 0, hT: nowMs });
}
/** Emplacements de rendu dont la main droite tient le téléphone d'un selfie d'émoticône à cette image (T129) : remplie par poseEmote,
 *  lue puis vidée par le rendu, qui la donne à crepes.ts (le boîtier des selfies des promeneurs, même maillage). */
export const mainsSelfie: number[] = [];
const SELFIE_ABSENT_MS = 250;
/** La bulle du selfie monte de BULLE_HAUT m pendant que le bras est levé : posée sur la tête, elle cachait la main et le téléphone. */
const BULLE_HAUT = 0.4;
const lisse = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Hauteur ajoutée à la bulle de `k` (m) : nulle sans selfie, montée et descente avec le bras, sans saut quand le geste est coupé. */
export function bulleHaut(k: number): number {
  const g = gesteDe.get(k); if (!g || g.e !== E_SELFIE) return 0;
  const t = (nowMs - g.t) / 1000, cible = g.coupe ? 0 : lisse(SELFIE_LEVE - 0.1, SELFIE_LEVE + 0.4, t) * (1 - lisse(SELFIE_BAISSE, SELFIE_RANGE + 0.15, t));
  const dt = Math.max(0, Math.min(0.1, (nowMs - g.hT) / 1000)); g.hT = nowMs; g.haut += (cible - g.haut) * (1 - Math.exp(-dt * 9));
  return g.haut * BULLE_HAUT;
}
/** Le corps est-il pris par autre chose que le selfie ? Alors le geste s'arrête pour de bon (la bulle reste) : coup donné ou reçu,
 *  chute, ballon, câlin, escalade, batte ou crêpe dans la main droite, boucle du concert, course. */
export function selfiePris(p: Partial<Pose>): boolean {
  return p.act !== undefined || (p.tilt ?? 0) > 0 || (p.hang ?? 0) > 0 || !!p.hug || !!p.lull || !!p.grimpe || !!p.batte || !!p.hold || !!p.huddle
    || p.loop !== undefined || (p.speed ?? 0) > 2.4;
}
/** Ajoute à la pose demandée pour `key` (net.id, PEDK(i), id d'un autre joueur) le geste de son émoticône en cours ; `slot` : son
 *  emplacement de rendu. Le selfie (T129) passe par la pose des selfies des promeneurs (`Pose.selfie`), la même pour tout corps. */
export function poseEmote<T extends Partial<Pose>>(key: number, slot: number, p: T): T {
  const g = gesteDe.get(key); if (!g || nowMs - g.t >= EMOTE_MS || autreQue(key)) return p;
  const t = (nowMs - g.t) / 1000; p.emo = g.e; p.emoT = t;
  // corps pas posé depuis plus d'un quart de seconde (monté en voiture, caché, hors champ) : le selfie ne reprend pas à la sortie
  const absent = nowMs - g.vu > SELFIE_ABSENT_MS; g.vu = nowMs;
  if (g.e === E_SELFIE && !g.coupe && !p.selfie) {
    if (absent || selfiePris(p)) g.coupe = true;
    else { p.selfie = selfieEtape(t); if (selfieBoitier(t)) mainsSelfie.push(slot); }
  }
  return p;
}
const emoRnd = () => { emoRng.r = (emoRng.r * 1664525 + 1013904223) >>> 0; return emoRng.r / 4294967296; };
// qui : l'occupant de la place au moment où c'est dit ; vu : réponse à une émoticône, tue quand un des six parle à côté (T856)
const emoLater: { at: number; key: number; e: number; qui: number; vu: boolean }[] = [];
// Pointe de la bulle : posée sur le haut de la tête de son propriétaire (taille de son profil), plus bas quand la personne est au sol
const headY = (slot: number, z: number, tilt: number) => { const H = people.height(slot); return H + z - Math.min(1, tilt / 1.5) * (H - 0.45); };
function emotePosTete(k: number): [number, number, number] | null {
  if (k === net.id) { if (mode === 'car') { const s = cars[driving].s; return [s.x, s.y, 1.9]; } return [walker.x, walker.y, headY(SLOT_ME, meBody.z + meBody.fly.alt, meBody.tilt)]; }
  const pi = pedOfHug(k); if (pi >= 0) return shown(pi) ? [peds[pi].st.x, peds[pi].st.y, headY(SLOT_PED + pi, peds[pi].z + peds[pi].fly.alt, peds[pi].tilt)] : null;
  const r = remotes.find(q => q.id === k); if (!r) return null;
  return [r.x, r.y, r.m === 1 ? 2.45 : r.fy + (r.tilt > 0.3 ? headY(remoteVisuals.get(k)?.slot ?? SLOT_ME, r.z, r.tilt) : r.z + 2.45)];   // debout : juste au-dessus de son nom
}
// la bulle d'un selfie se pose plus haut, au-dessus de la main levée et du téléphone (T129)
function emotePos(k: number): [number, number, number] | null { if (autreQue(k)) return null; const p = emotePosTete(k); if (p) p[2] += bulleHaut(k); return p; }
// Un personnage non joueur répond après un court délai : toujours à un geste reçu (câlin, coup, plaquage), au plus toutes les 4 s à un émoji vu de près
function npcSay(key: number, e: number, delay: number, seen = false, calin = false): void {
  // T482 : un enfant heurté ne dit rien
  const i = pedOfHug(key); if (i >= 0 && peds[i].enf) return;
  // T856 : les six personnages répondent à leur façon à une émoticône ou à un câlin
  if (i >= 0 && epingle(i) && (seen || calin)) return;
  if (e < 0 || (seen && nowMs - (npcEmo.get(key) ?? -1e9) < 4000)) return;
  npcEmo.set(key, nowMs); if (i >= 0) marquer(i);   // T401 : une bulle écarte d'une bagarre
  emoLater.push({ at: nowMs + delay, key, e, qui: occupant(key), vu: seen });
}
export function npcDit(key: number, e: number): void { npcSay(key, e, 500); }   // T314 : reconnaissance, protestation
export function npcReact(key: number, ev: number): void { npcSay(key, npcEmote(ev, emoRnd), ev === EV_HUGGED ? 700 : 450, false, ev === EV_HUGGED); }
// Un joueur fait un émoji en (x, y) : un ou deux personnages proches répondent peut-être
function npcHear(x: number, y: number, e: number): void {
  let n = 0;
  const near = (px: number, py: number) => hypot(px - x, py - y) < EMOTE_NEAR;
  for (let i = 0; i < PED_N && n < 2; i++) if (shown(i) && near(pedSt[i].x, pedSt[i].y) && free(peds[i])) { const a = npcEmote(EV_SAW, emoRnd, e); if (a >= 0) { npcSay(PEDK(i), a, 600 + emoRnd() * 800, true); n++; } }
}
// Mon émoji : limite d'un par seconde (comme le serveur), affiché tout de suite chez moi
export function emote(e: number): boolean {
  if (emoteId(e) < 0 || !started || !emoteAllowed(myEmo, nowMs)) return false;
  montre(net.id, e); noteEmote(e); if (net.online) sendEmote(e);
  const p = mode === 'car' ? cars[driving].s : walker; npcHear(p.x, p.y, e);
  return true;
}
net.onEmote = (from, e) => {
  if (emoteId(e) < 0 || from === net.id) return;
  montre(from, e);
  const r = remotes.find(q => q.id === from); if (r) npcHear(r.x, r.y, e);
};
export function renderEmotes(): void {
  for (let j = emoLater.length - 1; j >= 0; j--) if (nowMs >= emoLater[j].at) { const l = emoLater[j]; const i = pedOfHug(l.key); if (l.qui === occupant(l.key) && !(l.vu && i >= 0 && silence(pedSt[i].x, pedSt[i].y))) montre(l.key, l.e); emoLater.splice(j, 1); }
  emo.update(nowMs, emotePos, camera);
}
export const emoWheel = initEmoteWheel(emo.atlas, e => { emote(e); }, () => started);
/** Mon selfie d'émoticône en cours, pour sa caméra (B322) : identité du geste (-1 sans selfie), âge (s), interrompu. */
const selfieMien = { geste: -1, t: 0, coupe: false };
/** Mes deux mains sont prises (carabine épaulée) : mon selfie en cours s'arrête pour de bon, le bras redescend. */
export function couperSelfie(): void { const g = gesteDe.get(net.id); if (g && g.e === E_SELFIE) g.coupe = true; }
export function monSelfie(): { geste: number; t: number; coupe: boolean } {
  const g = gesteDe.get(net.id), s = selfieMien;
  s.geste = g && g.e === E_SELFIE && nowMs - g.t < SELFIE_RANGE * 1000 ? g.t : -1;
  s.t = g ? (nowMs - g.t) / 1000 : 0; s.coupe = !!g && g.coupe;
  return s;
}
