// La page PSEUDO de l'accueil (T1410) : changer de pseudo, voir et copier son code, reprendre un pseudo réservé sur un autre téléphone.
// Le code est un secret du joueur : il n'est écrit que sur cette page, jamais dans un journal, une adresse ou un rapport.
import { cleNom } from '@shared/records';
import { cleanName, nameFault } from '@shared/names';
import type { creerEnvois } from './envois';
import { boutons, demanderCode, FAUTE, fermerFiche } from './fiche-pseudo';
import { t } from './langue';

type Envois = Pick<ReturnType<typeof creerEnvois>, 'pseudo' | 'code' | 'nommer' | 'reprendre' | 'possible'>;
export const COPIE_MS = 2000;

/** Copie `noeud` ; faux si rien n'a pu être copié. Repli quand le presse-papiers est refusé ou absent (page sans https) : la sélection, qui
 *  reste posée sur le texte si elle échoue aussi. */
export async function copier(noeud: HTMLElement): Promise<boolean> {
  try { await navigator.clipboard.writeText(noeud.textContent!); return true; } catch { /* refusé : repli */ }
  try { getSelection()!.selectAllChildren(noeud); return document.execCommand('copy'); } catch { return false; }
}

export function pagePseudo(el: (id: string) => HTMLElement, e: Envois, aller: (etape: 'accueil' | 'nom') => void): { peindre(): void } {
  // sans serveur possible, ni tableau ni réservation : le bouton reste caché, comme il arrive dans la page
  if (!e.possible) return { peindre() {} };
  const bouton = el('monPseudo'), champ = el('nom') as HTMLInputElement, mot = el('nomMsg');
  const titre = el('codeTitre'), code = el('codeVu'), copie = el('codeCopier'), aide = el('codeAide');
  const dire = (texte: string, faute = false): void => { mot.textContent = texte; mot.classList.toggle('faute', faute); };
  /** Le bouton et le code, tels que le téléphone les garde ; jamais le champ, où l'on est peut-être en train de taper. */
  function peindre(): void {
    const nom = e.pseudo(), c = nom && e.code(nom);
    bouton.querySelector('small')!.textContent = nom ?? '';
    titre.textContent = nom ? t('codeDe', { nom }) : t('sansPseudo');
    // réécrire le même texte ôterait la sélection posée par `copier` quand la copie est refusée
    if (code.textContent !== (c || '')) code.textContent = c || '';
    code.hidden = copie.hidden = !c; copie.textContent = t('copier');
    aide.textContent = c ? t('codeAilleurs', boutons()) : `${t('sansCode')} ${t('sansCodeAutre', boutons())}`;
  }
  bouton.hidden = false;
  bouton.addEventListener('click', () => { champ.value = e.pseudo() ?? ''; dire(''); aller('nom'); });
  el('nomRetour').addEventListener('click', () => { fermerFiche(); aller('accueil'); });
  champ.addEventListener('input', () => { const long = nameFault(champ.value) === 'long'; dire(long ? FAUTE.long : '', long); });
  el('nomForm').addEventListener('submit', ev => {
    ev.preventDefault(); const faute = nameFault(champ.value), nom = cleanName(champ.value), ancien = e.pseudo();
    if (faute !== null || nom === null) { dire(FAUTE[faute ?? 'signes'], true); return; }
    champ.value = nom; champ.blur();
    // l'ancien était réservé à ce téléphone s'il en a le code : ses records ne suivent pas
    const reste = ancien && cleNom(ancien) !== cleNom(nom) && e.code(ancien) ? ` ${t(e.code(nom) ? 'recordsRestent' : 'recordsEtCode', { ancien, nom })}` : '';
    dire(t('pseudoGarde', { nom }) + reste); e.nommer(nom);
  });
  copie.addEventListener('click', () => void copier(code).then(ok => {
    peindre();
    if (!ok) { aide.textContent = t('copieRefusee'); return; }
    copie.textContent = t('copie'); setTimeout(peindre, COPIE_MS);
  }));
  el('nomReprendre').addEventListener('click', () => demanderCode(e, cleanName(champ.value) ?? e.pseudo() ?? '', fermerFiche, () => {
    const nom = e.pseudo()!; champ.value = nom; dire(t('reserveIci', { nom }));
  }));
  return { peindre };
}
