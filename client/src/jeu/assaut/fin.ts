// La fin d'une partie de l'Assaut (T1435) : la carte de résultat du jeu, le record d'éliminations gardé sur le téléphone.
import type { EtatPartie } from '@shared/assaut/types';
import { montrerCarte, type Carte } from '../carte-resultat';
import { bloc, t } from '../langue';
import { garderReglages, type Reglages } from './reglages';

export function carteDeFin(etat: EtatPartie, moi: number, r: Reglages, rejouer: () => void, quitter: () => void): Carte {
  const s = etat.soldats[moi], nous = etat.score[s.equipe], eux = etat.score[1 - s.equipe];
  const avant = r.tues, manches = Math.max(r.manches, nous);
  const carte = montrerCarte({
    jeu: t('asTitre'), lieu: 'Les Invalides', mesure: 'points', unite: '×', unite1: '×', sens: 'haut', score: s.tues, legende: t('asTues'), absolu: 'perso', perso: avant || null,
    sceau: { texte: bloc(`${nous}–${eux}`), sous: t(etat.vainqueur === 'nul' ? 'asNul' : nous > eux ? 'asVictoire' : 'asDefaite'), ton: nous > eux ? 'or' : 'bronze' },
    details: [{ nom: t('asManches'), valeur: bloc(`${nous} – ${eux}`) }, { nom: t('asMorts'), valeur: String(s.morts) }, { nom: t('asRecordManches'), valeur: String(manches) }],
  }, { boutons: [{ texte: t('rejouerSki'), principal: true, fait: rejouer }, { texte: t('quitter'), fait: quitter }] });
  r.tues = Math.max(avant, s.tues); r.manches = manches; garderReglages(r);
  return carte;
}
