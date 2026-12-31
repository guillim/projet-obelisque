// Prendre une trottinette (T326) ou un engin du parc (shared/montures.ts) et en descendre : le bouton MONTER, comme une voiture (règles : shared/trottinette.ts).
import { body } from '../monde';
import { ajouterUsageMonter } from '../voiture';
import { boutonTrott, enTrott, etatTrott, maTrott, trottOfferte, trotts } from '../trottinette';
import { sifflet } from '../../audio';
import { GENRES } from '@shared/montures';
import { V_TROTT } from '@shared/trottinette';
import { couperSelfie } from '../emoticones';
import { action } from '../actions';
import { t, type Cle } from '../langue';

// devant les autres usages : sur la trottinette, le bouton ne fait que descendre
ajouterUsageMonter({ pret: () => enTrott() || trottOfferte() >= 0, prend: () => { const ok = boutonTrott(); if (ok && enTrott()) couperSelfie(); return ok; }, libelle: () => (enTrott() ? t('descendre') : t('monterSur')), icone: 'trott',
  aria: () => { const k = trottOfferte(), g = GENRES[enTrott() ? maTrott.genre : k < 0 ? 0 : trotts[k].genre]; return t(`${g.nom}${enTrott() ? 'Descendre' : 'Monter'}` as Cle); } }, true);

action({
  // poing, pied, plaquage, câlin, ballon : rien de tout cela les mains au guidon
  hud: () => { body.classList.toggle('trott', enTrott()); sifflet(enTrott() && !maTrott.genre ? maTrott.v / V_TROTT : 0); },
  crochets: { trott: etatTrott, trottinette: boutonTrott },
});
