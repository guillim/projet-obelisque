// Interface en jeu : chrono, vitesse, pièces, poursuite, état réseau.
import { hypot } from '@shared/maths';
import { absolu, envois } from './records';
import { montrerCarte, type Carte } from './carte-resultat';
import { coinBest, coinCount, coinDoneAt, coinT0, prendreFin } from './pas';
import { fmtTime } from '@shared/lap';
import { COINS, spawnPoint } from '@shared/proto';
import { claim, net, revenir, sendState } from '../net';
import { cars, el, lap, sx0, sy0, walker } from './monde';
import { noteKlaxon } from './caracteres';
import { driving, leaveCarTo, mode } from './voiture';
import { deNom } from '@shared/names';
import { hugged, JOUEUR, lulled, lullFrom, PASSANT } from './calins';
import { hudActions } from './actions';
import { hudLooping } from './looping';
import { LANGUE, t } from './langue';

/** La phrase du câlin reçu : d'un passant, d'un joueur sans nom, ou d'un nom (« de » élidé en français seulement). */
function phraseCalin(qui: string, n: number): string {
  if (qui === PASSANT) return t('calinPassant', { n });
  return qui === JOUEUR ? t('calinJoueur', { n }) : t('calinNom', { nom: LANGUE === 'fr' ? deNom(qui) : qui, n });
}
let spawnedOnline = false;
let needReclaim = false;
export const lapBox = el('lap'), lapTime = el('lapTime'), lapBest = el('lapBest'), kmh = el('kmh'), fpsEl = el('fps');
const lullEl = el('lull'), coinsEl = el('coins'), tagEl = el('tag');
const netState = el('netState'), boardEl = el('board');
/** La carte courte d'un tour ou d'une collecte : elle ne retient aucun toucher et s'en va seule.
 *  Le pseudo n'est demandé qu'ensuite : sa fiche la couvrirait. */
const CARTE_MS = 6000;
let carte: Carte | null = null, carteFin = 0, hudTick = 0;
function suivreCarte(now: number): void {
  const f = prendreFin();
  if (!f) { if (carte && now > carteFin) { carte.fermer(); carte = null; envois.relancer(); } return; }
  carte?.fermer(); carteFin = now + CARTE_MS;
  const jeu = t(f.jeu === 'tour' ? 'cartePlace' : 'carteEtoiles');
  carte = montrerCarte({ jeu, legende: jeu, mesure: 'temps', sens: 'bas', score: f.score, perso: f.perso, absolu: f.absolu }, { compacte: true });
}
export function setHudTick(v: number): void { hudTick = v; }
export function hud(now: number): void {
  suivreCarte(now);
  if (++hudTick % 3) return;
  coinsEl.textContent = `★ ${coinCount}/${COINS.length}` + (coinCount ? '  ' + fmtTime(((coinDoneAt || now) - coinT0) / 1000) : coinBest !== null ? `  ${t('record')} ` + fmtTime(coinBest) : '');
  tagEl.classList.toggle('on', net.it !== -1); tagEl.classList.toggle('me', net.it === net.id);
  if (net.it !== -1) tagEl.textContent = net.it === net.id ? t('chatMoi') : t('chatDe', { nom: net.roster.get(net.it)?.name ?? '…' });
  hudActions(now);
  hudLooping(mode === 'car' ? driving : -1);
  const lu = lulled(); lullEl.classList.toggle('on', lu);
  if (lu) lullEl.firstElementChild!.textContent = phraseCalin(lullFrom, Math.ceil(((hugged.get(net.id) ?? 0) - now) / 1000));
  lapTime.textContent = lap.running ? fmtTime(lap.time) : '--:--.--';
  { const a = absolu('tour'), l = (lap.best !== null ? t('meilleurTour', { t: fmtTime(lap.best) }) : lap.running ? t('faisTour') : t('franchisLigne')) + (a ? t('absoluDe', { t: fmtTime(a.t), nom: a.nom }) : ''); if (lapBest.textContent !== l) lapBest.textContent = l; }
  if (mode === 'car') kmh.textContent = String(Math.round(Math.abs(cars[driving].tour?.v ?? hypot(cars[driving].s.vx, cars[driving].s.vy)) * 3.6));
}

// T156 : la liaison tombe ou revient pendant la partie ; une ligne courte, puis elle s'efface
const AVIS = {
  perdu: t('avisPerdu'), retrouve: t('avisRetrouve'), abandon: t('avisAbandon'),
  complet: t('avisComplet'), recharge: t('echecRecharge'),
  ancien: t('avisAncien'), absent: t('avisAbsent'),
  quota: t('avisQuota'),
  pseudo: t('avisPseudo'),
  temps: t('avisTemps'),
};
let avisTo = 0;
net.onAvis = a => {
  const e = el('avis'); el('avisTexte').textContent = AVIS[a]; e.classList.add('on'); e.classList.toggle('revenir', a === 'absent');
  // renvoyé pour immobilité : le joueur n'est sans doute pas là, la ligne reste avec son bouton
  clearTimeout(avisTo); if (a !== 'absent') avisTo = window.setTimeout(() => e.classList.remove('on'), 8000);
};
el('revenir').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); el('avis').classList.remove('on'); revenir(); });
el('horn').addEventListener('pointerdown', noteKlaxon);

net.onChange = () => {
  const n = net.roster.size;
  netState.textContent = net.online ? t(n > 1 ? 'joueurs' : 'enLigneSeul', { n }) : 'solo';
  boardEl.replaceChildren(...net.board.map(([name, t], i) => { const d = document.createElement('div'); d.textContent = `${i + 1}. ${name}  ${fmtTime(t)}`; return d; }));
  if (!net.online) { needReclaim = mode === 'car'; return; }
  if (!spawnedOnline) {
    spawnedOnline = true;
    if (mode === 'foot' && hypot(walker.x - sx0, walker.y - sy0) < 1) { const [x, y, h] = spawnPoint(net.id); leaveCarTo(x, y, h); }
  }
  // Après une coupure : je reprends ma voiture si elle est encore libre, sinon je me retrouve à pied.
  if (needReclaim && mode === 'car') {
    needReclaim = false; const i = driving, s = cars[i].s;
    sendState({ m: 0, x: s.x, y: s.y, h: s.h, steer: 0 });
    void claim(i, true).then(ok => { if (!ok && mode === 'car' && driving === i) leaveCarTo(s.x - Math.sin(s.h) * 1.9, s.y + Math.cos(s.h) * 1.9, s.h); });
  }
};
