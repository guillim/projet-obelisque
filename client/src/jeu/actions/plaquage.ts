// Plaquage au sol à deux et prise ÉTRANGLER (T28 ; règles dans shared/duo.ts et plaquage.ts).
import { duoTime } from '@shared/duo';
import { body, meBody, peds } from '../monde';
import { lulled } from '../calins';
import { K_ME, safeUntil, takeBtn } from '../coups';
import { busy, chokeMine, duoCamEssai, duoCamK, duoEl, duoOf, duos, findTake, holdPed, npcDuo, pedDo, peutPlaquer, takedown } from '../plaquage';
import { action } from '../actions';
import { t } from '../langue';

let chokeShown = false;
action({
  boutons: [{ id: 'take', evt: 'pointerdown', fait: takedown }],
  touches: ['KeyG'],
  fait: takedown,
  hud: () => {
    const choke = chokeMine(), canTake = choke || peutPlaquer(); body.classList.toggle('cantake', canTake); takeBtn.classList.toggle('cd', !choke && canTake && (meBody.tcd > 0 || lulled()));
    if (choke !== chokeShown) { chokeShown = choke; takeBtn.lastChild!.textContent = choke ? t('etrangler') : t('plaquer'); takeBtn.classList.toggle('choke', choke); }   // T28 : au sol, la seconde pression étrangle
  },
  crochets: {
    takedown,
    findTake,
    takeReady: () => meBody.tcd <= 0,
    busy,
    chokeMine,
    duo: () => { const d = duoOf(K_ME); if (!d) return null; const el = duoEl(d); return { from: d.from === K_ME, to: d.to, t: +duoTime(el, d.pe).toFixed(3), el: +el.toFixed(3), choke: d.pe >= 0, taps: d.taps, freed: d.freed, h: d.h }; },
    duoAll: () => duos.map(d => ({ from: d.from, to: d.to, ox: d.ox, oy: d.oy, h: d.h, el: +duoEl(d).toFixed(3), t: +duoTime(duoEl(d), d.pe).toFixed(3), choke: d.pe >= 0, taps: d.taps, freed: d.freed })),
    duoCam: () => +duoCamK().toFixed(4),
    duoCamEssai,
    pedDuo: (i: number) => peds[i].duo,
    meDuo: () => meBody.duo,
    npcDuo,
    canTake: () => body.classList.contains('cantake'),
    safeUntil,
    pedDo,
    holdPed,
  },
});
