// Prendre une trottinette et en descendre (T326) : le bouton MONTER, comme une voiture (règles : shared/trottinette.ts).
import { body } from '../monde';
import { ajouterUsageMonter } from '../voiture';
import { boutonTrott, enTrott, etatTrott, maTrott, trottOfferte } from '../trottinette';
import { sifflet } from '../../audio';
import { V_TROTT } from '@shared/trottinette';
import { couperSelfie } from '../emoticones';
import { action } from '../actions';

// devant les autres usages : sur la trottinette, le bouton ne fait que descendre
ajouterUsageMonter({ pret: () => enTrott() || trottOfferte() >= 0, prend: () => { const ok = boutonTrott(); if (ok && enTrott()) couperSelfie(); return ok; }, libelle: () => (enTrott() ? 'DESCENDRE' : 'MONTER'), icone: 'trott',
  aria: () => (enTrott() ? 'Descendre de la trottinette' : 'Monter sur la trottinette') }, true);

action({
  // poing, pied, plaquage, câlin, ballon : rien de tout cela les mains au guidon
  hud: () => { body.classList.toggle('trott', enTrott()); sifflet(enTrott() ? maTrott.v / V_TROTT : 0); },
  crochets: { trott: etatTrott, trottinette: boutonTrott },
});
