// Émoticônes (T23) : bulles au-dessus des têtes, réactions des promeneurs, relais réseau.
import { free } from '@shared/actor';
import { buildEmotes, initEmoteWheel } from '../emotes';
import { emoteAllowed, emoteId, npcEmote, EMOTE_MS, EMOTE_NEAR, EV_HUGGED, EV_SAW } from '@shared/emote';
import { net, sendEmote } from '../net';
import { camera, cars, meBody, PED_N, peds, pedSt, people, scene, shown, SLOT_ME, SLOT_PED, walker } from './monde';
import { driving, mode } from './voiture';
import { PEDK, pedOfHug, remoteVisuals } from './calins';
import { nowMs, started } from './etat';
import { remotes } from './reseau';

// --- Émoticônes (T23) : un émoji au-dessus de la tête pendant 3 s, jamais de texte. Mêmes règles pour tous : joueurs et
// promeneurs les affichent pareil ; personnes désignées comme pour le câlin (joueur net.id, PEDK(i)). Le serveur vérifie et relaie.
export const emo = buildEmotes(scene), myEmo = { last: -1e9 }, npcEmo = new Map<number, number>(), emoRng = { r: 4242 };
// Geste du corps qui accompagne l'émoticône (T119, B28) : qui montre quoi et depuis quand, pour le joueur, les autres joueurs et les
// promeneurs pareil ; lu par poseEmote à chaque image, le geste lui-même est une couche de pose (personnages/emote.ts).
const gesteDe = new Map<number, { e: number; t: number }>();
// Les gestes finis sont retirés à chaque nouvelle émoticône : la table ne garde jamais plus que les gestes en cours (joueurs partis compris).
function montre(key: number, e: number): void {
  for (const [k, v] of gesteDe) if (nowMs - v.t >= EMOTE_MS) gesteDe.delete(k);
  emo.show(key, e, nowMs); const g = gesteDe.get(key); if (g) { g.e = e; g.t = nowMs; } else gesteDe.set(key, { e, t: nowMs });
}
/** Ajoute à la pose demandée pour `key` (net.id, PEDK(i), id d'un autre joueur) le geste de son émoticône en cours. */
export function poseEmote<T extends { emo?: number; emoT?: number }>(key: number, p: T): T {
  const g = gesteDe.get(key); if (g && nowMs - g.t < EMOTE_MS) { p.emo = g.e; p.emoT = (nowMs - g.t) / 1000; }
  return p;
}
const emoRnd = () => { emoRng.r = (emoRng.r * 1664525 + 1013904223) >>> 0; return emoRng.r / 4294967296; };
const emoLater: { at: number; key: number; e: number }[] = [];
// Pointe de la bulle : posée sur le haut de la tête de son propriétaire (taille de son profil), plus bas quand la personne est au sol
const headY = (slot: number, z: number, tilt: number) => { const H = people.height(slot); return H + z - Math.min(1, tilt / 1.5) * (H - 0.45); };
function emotePos(k: number): [number, number, number] | null {
  if (k === net.id) { if (mode === 'car') { const s = cars[driving].s; return [s.x, s.y, 1.9]; } return [walker.x, walker.y, headY(SLOT_ME, meBody.z + meBody.fly.alt, meBody.tilt)]; }
  const pi = pedOfHug(k); if (pi >= 0) return shown(pi) ? [peds[pi].st.x, peds[pi].st.y, headY(SLOT_PED + pi, peds[pi].z + peds[pi].fly.alt, peds[pi].tilt)] : null;
  const r = remotes.find(q => q.id === k); if (!r) return null;
  return [r.x, r.y, r.m === 1 ? 2.45 : r.fy + (r.tilt > 0.3 ? headY(remoteVisuals.get(k)?.slot ?? SLOT_ME, r.z, r.tilt) : r.z + 2.45)];   // debout : juste au-dessus de son nom
}
// Un personnage non joueur répond après un court délai : toujours à un geste reçu (câlin, coup, plaquage), au plus toutes les 4 s à un émoji vu de près
function npcSay(key: number, e: number, delay: number, seen = false): void {
  if (e < 0 || (seen && nowMs - (npcEmo.get(key) ?? -1e9) < 4000)) return;
  npcEmo.set(key, nowMs); emoLater.push({ at: nowMs + delay, key, e });
}
export function npcReact(key: number, ev: number): void { npcSay(key, npcEmote(ev, emoRnd), ev === EV_HUGGED ? 700 : 450); }
// Un joueur fait un émoji en (x, y) : un ou deux personnages proches répondent peut-être
function npcHear(x: number, y: number, e: number): void {
  let n = 0;
  const near = (px: number, py: number) => Math.hypot(px - x, py - y) < EMOTE_NEAR;
  for (let i = 0; i < PED_N && n < 2; i++) if (shown(i) && near(pedSt[i].x, pedSt[i].y) && free(peds[i])) { const a = npcEmote(EV_SAW, emoRnd, e); if (a >= 0) { npcSay(PEDK(i), a, 600 + emoRnd() * 800, true); n++; } }
}
// Mon émoji : limite d'un par seconde (comme le serveur), affiché tout de suite chez moi
export function emote(e: number): boolean {
  if (emoteId(e) < 0 || !started || !emoteAllowed(myEmo, nowMs)) return false;
  montre(net.id, e); if (net.online) sendEmote(e);
  const p = mode === 'car' ? cars[driving].s : walker; npcHear(p.x, p.y, e);
  return true;
}
net.onEmote = (from, e) => {
  if (emoteId(e) < 0 || from === net.id) return;
  montre(from, e);
  const r = remotes.find(q => q.id === from); if (r) npcHear(r.x, r.y, e);
};
export function renderEmotes(): void {
  for (let j = emoLater.length - 1; j >= 0; j--) if (nowMs >= emoLater[j].at) { montre(emoLater[j].key, emoLater[j].e); emoLater.splice(j, 1); }
  emo.update(nowMs, emotePos, camera);
}
export const emoWheel = initEmoteWheel(emo.atlas, e => { emote(e); }, () => started);
