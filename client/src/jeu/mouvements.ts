// Mouvements capturés des promeneurs (T1495) : la banque (tex/m2-mouvements.txt, paquet facultatif) est demandée une fois la partie lancée ;
// personnages/choix.ts s'en sert dès qu'elle est là. Sans elle (hors ligne, page ouverte en fichier, économie de données) : l'allure d'aujourd'hui.
//   ?mouvements=actuel  rien n'est demandé : l'allure d'aujourd'hui, pour comparer
import { adresse, refusReseau } from '../personnages/paquet';
import { lireParClip } from '../personnages/mouvements';
import { armer, preparer } from '../personnages/choix';
import { started } from './etat';

async function charger(): Promise<void> {
  const r = await fetch(adresse('m2-mouvements.txt'), { credentials: 'same-origin' }); if (!r.ok) throw new Error('HTTP ' + r.status);
  // 40 ms de lecture en tout sur un ordinateur : par petits bouts, pour qu'aucune image ne les porte toutes
  const souffle = () => new Promise(ok => setTimeout(ok, 30)), e = lireParClip(await r.text()); let k = 0, lu = e.next();
  while (!lu.done) { if (k++ % 6 === 0) await souffle(); lu = e.next(); }
  await souffle(); const h = preparer(lu.value, 'h'); await souffle(); armer([h, preparer(lu.value, 'f')]);
}
const ATTENTE_MS = 500;
function quandLance(): void { if (started) charger().catch(e => console.warn('mouvements :', e)); else setTimeout(quandLance, ATTENTE_MS); }
if (new URLSearchParams(location.search).get('mouvements') !== 'actuel' && !refusReseau()) quandLance();
