// Mouvements capturés des promeneurs (T1495) : la banque (tex/m2-mouvements.txt, paquet facultatif) est demandée une fois la partie lancée ;
// personnages/choix.ts s'en sert dès qu'elle est là. Sans elle (hors ligne, fichier absent) : l'allure d'aujourd'hui.
//   ?mouvements=actuel  rien n'est demandé : l'allure d'aujourd'hui, pour comparer
import { adresse } from '../personnages/paquet';
import { lireBanque } from '../personnages/mouvements';
import { armer, preparer } from '../personnages/choix';
import { started } from './etat';

async function charger(): Promise<void> {
  const r = await fetch(adresse('m2-mouvements.txt'), { credentials: 'same-origin' }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const souffle = () => new Promise(ok => setTimeout(ok, 50)), texte = await r.text(); await souffle();
  const b = lireBanque(texte); await souffle(); const h = preparer(b, 'h'); await souffle(); armer([h, preparer(b, 'f')]);
}
const ATTENTE_MS = 500;
function quandLance(): void { if (started) charger().catch(e => console.warn('mouvements :', e)); else setTimeout(quandLance, ATTENTE_MS); }
if (new URLSearchParams(location.search).get('mouvements') !== 'actuel') quandLance();
