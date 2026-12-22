// Interface en jeu : chrono, vitesse, pièces, poursuite, état réseau.
import { coinBest, coinCount, coinDoneAt, coinT0, nearBal, nearCar, nearPlayer } from './pas';
import { fmtTime } from '@shared/lap';
import { COINS, spawnPoint } from '@shared/proto';
import { canKick, canPunch } from '@shared/actor';
import { flying } from '@shared/balloon';
import { claim, net, sendState } from '../net';
import { body, cars, el, exitBtn, lap, meBody, sx0, sy0, walker } from './monde';
import { driving, leaveCarTo, mode } from './voiture';
import { hugCd, hugged, lulled, lullFrom } from './calins';
import { kickBtn, punchBtn, takeBtn } from './coups';
import { chokeMine, findTake, upright } from './plaquage';
import { libelle, presDeLaPorte } from './passage';
import { presDeLaMosaique } from './mosaique';

let spawnedOnline = false;
let needReclaim = false;
let chokeShown = false;
let enterTxt = 'MONTER';
const enterBtn = el('enter');
export const lapBox = el('lap'), lapTime = el('lapTime'), lapBest = el('lapBest'), kmh = el('kmh'), fpsEl = el('fps');
const lullEl = el('lull'), coinsEl = el('coins'), tagEl = el('tag');
const netState = el('netState'), boardEl = el('board');
let flashUntil = 0, hudTick = 0;
export function setHudTick(v: number): void { hudTick = v; }
export function hud(now: number): void {
  if (lap.justFinished) { flashUntil = now + 2500; lapBox.classList.add('flash'); }
  if (flashUntil && now > flashUntil) { flashUntil = 0; lapBox.classList.remove('flash'); }
  if (++hudTick % 3) return;
  coinsEl.classList.toggle('done', !!coinDoneAt);
  coinsEl.textContent = coinDoneAt ? `★ ${fmtTime((coinDoneAt - coinT0) / 1000)}${coinBest !== null ? ' · record ' + fmtTime(coinBest) : ''}` : `★ ${coinCount}/${COINS.length}` + (coinCount ? '  ' + fmtTime((now - coinT0) / 1000) : coinBest !== null ? '  record ' + fmtTime(coinBest) : '');
  tagEl.classList.toggle('on', net.it !== -1); tagEl.classList.toggle('me', net.it === net.id);
  if (net.it !== -1) tagEl.textContent = net.it === net.id ? 'Tu es le chat : touche quelqu\'un !' : `${net.roster.get(net.it)?.name ?? '…'} est le chat`;
  const porte = presDeLaPorte();   // T64a : près de la porte du passage, MONTER devient ENTRER (RETOUR À PARIS de nuit)
  const regard = !porte && presDeLaMosaique();   // T64e : devant la mosaïque, MONTER devient REGARDER
  body.classList.toggle('near', mode === 'foot' && (nearCar >= 0 || porte || regard) && !lulled() && !flying(meBody.fly));
  const txt = porte ? libelle() : regard ? 'REGARDER' : 'MONTER';
  if (txt !== enterTxt) { enterTxt = txt; enterBtn.textContent = txt; enterBtn.setAttribute('aria-label', porte ? (txt === 'ENTRER' ? 'Entrer' : 'Retour à Paris') : regard ? 'Regarder la mosaïque' : 'Monter en voiture'); enterBtn.classList.toggle('porte', porte || regard); }
  body.classList.toggle('canballoon', mode === 'foot' && nearBal >= 0); body.classList.toggle('fly', mode === 'foot' && flying(meBody.fly));
  body.classList.toggle('canhug', mode === 'foot' && nearPlayer !== -1 && !lulled() && now >= hugCd && (hugged.get(nearPlayer) ?? 0) < now);
  punchBtn.classList.toggle('cd', !canPunch(meBody) || lulled());
  kickBtn.classList.toggle('cd', !canKick(meBody) || lulled());
  const choke = chokeMine(), canTake = choke || (upright() && findTake() !== null); body.classList.toggle('cantake', canTake); takeBtn.classList.toggle('cd', !choke && canTake && (meBody.tcd > 0 || lulled()));
  if (choke !== chokeShown) { chokeShown = choke; takeBtn.lastChild!.textContent = choke ? 'ÉTRANGLER' : 'PLAQUER'; takeBtn.classList.toggle('choke', choke); }   // T28 : au sol, la seconde pression étrangle
  const lu = lulled(); lullEl.classList.toggle('on', lu);
  if (lu) lullEl.textContent = `♥ Câlin de ${lullFrom}… ${Math.ceil(((hugged.get(net.id) ?? 0) - now) / 1000)}`;
  exitBtn.classList.toggle('ok', mode === 'car' && Math.abs(cars[driving].s.vf) <= 4);
  lapTime.textContent = flashUntil ? fmtTime(lap.last) : lap.running ? fmtTime(lap.time) : '--:--.--';
  if (lap.best !== null) lapBest.textContent = 'Meilleur tour ' + fmtTime(lap.best);
  else if (lap.running) lapBest.textContent = 'Fais le tour';
  else lapBest.textContent = mode === 'foot' ? 'Monte en voiture' : 'Franchis la ligne';
  if (mode === 'car') kmh.textContent = String(Math.round(Math.abs(cars[driving].s.vf) * 3.6));
}

net.onChange = () => {
  const n = net.roster.size;
  netState.textContent = net.online ? (n > 1 ? `${n} joueurs` : 'en ligne, seul pour l\'instant') : 'solo';
  boardEl.replaceChildren(...net.board.map(([name, t], i) => { const d = document.createElement('div'); d.textContent = `${i + 1}. ${name}  ${fmtTime(t)}`; return d; }));
  if (!net.online) { needReclaim = mode === 'car'; return; }
  if (!spawnedOnline) {
    spawnedOnline = true;
    if (mode === 'foot' && Math.hypot(walker.x - sx0, walker.y - sy0) < 1) { const [x, y, h] = spawnPoint(net.id); leaveCarTo(x, y, h); }
  }
  // Après une coupure : je reprends ma voiture si elle est encore libre, sinon je me retrouve à pied.
  if (needReclaim && mode === 'car') {
    needReclaim = false; const i = driving, s = cars[i].s;
    sendState({ m: 0, x: s.x, y: s.y, h: s.h, steer: 0 });
    void claim(i, true).then(ok => { if (!ok && mode === 'car' && driving === i) leaveCarTo(s.x - Math.sin(s.h) * 1.9, s.y + Math.cos(s.h) * 1.9, s.h); });
  }
};
