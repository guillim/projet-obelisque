// Les panneaux de l'Assaut (T1435) : avant la partie, les achats, la pause, le tableau des scores. Un seul à la fois.
import { prixArticle } from '@shared/assaut/armes';
import type { ArticleId, Camp, EtatPartie, Niveau } from '@shared/assaut/types';
import { bloc, t, type Cle } from '../langue';
import { conseil, possede } from './conseil';
import { ecrire } from './hud';
import { heure, nomObjet, nomSoldat } from './noms';
import { picto } from './pictos';
import type { Reglages } from './reglages';

export type Panneau = 'avant' | 'achats' | 'pause' | 'scores' | null;
export interface Ordres {
  jouer(): void; enLigne(): void; reprendre(): void; quitter(): void; acheter(a: ArticleId): void; fermer(): void;
  reglages(): Reglages; regler(r: Partial<Reglages>): void;
}
export interface Ecrans {
  readonly ouvert: Panneau;
  ouvrir(p: Panneau): void;
  avant(camp: Camp, clavier: boolean): void;
  /** Avant la partie : « Jouer en ligne » n'apparaît que si le serveur tient le mode ; `n` : déjà en ligne ; `attend` : demandé. */
  salle(dispo: boolean, n: number | null, attend: boolean): void;
  /** Tient à jour le panneau ouvert (achats, scores). */
  voir(etat: EtatPartie, moi: number): void;
  /** Garde les achats de la manche, que « racheter » reprendra à la suivante. */
  nouvelleManche(): void;
}

const NIVEAUX: readonly [Niveau, Cle][] = [['facile', 'asFacile'], ['normal', 'asNormal'], ['difficile', 'asDifficile']];
const RAYONS: readonly [Cle, readonly ArticleId[]][] = [['asRayonPistolets', ['pistolet', 'pistolet_lourd']], ['asRayonLongues', ['pm', 'pompe', 'assaut', 'carabine', 'precision']],
  ['asRayonGrenades', ['explosive', 'fumigene', 'aveuglante']], ['asRayonMateriel', ['armure', 'casque', 'kit']]];

function el<K extends keyof HTMLElementTagNameMap>(nom: K, dans: HTMLElement, texte = '', classe = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(nom); if (texte) e.textContent = texte; if (classe) e.className = classe; dans.append(e); return e;
}
export function bouton(dans: HTMLElement, texte: string, fait: () => void, classe = ''): HTMLButtonElement {
  const b = el('button', dans, texte, classe); b.type = 'button';
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!b.disabled) fait(); });
  return b;
}

/** px : au-delà, le doigt faisait défiler. */
const GLISSE = 10;
/** Un achat part au relâchement, seulement si le doigt n'a ni glissé ni fait défiler le panneau. */
function boutonAchat(dans: HTMLElement, panneau: HTMLElement, texte: string, fait: () => void, classe = ''): HTMLButtonElement {
  const b = el('button', dans, texte, classe); b.type = 'button';
  let doigt = -1, x = 0, y = 0, haut = 0;
  b.addEventListener('pointerdown', e => { e.stopPropagation(); doigt = e.pointerId; x = e.clientX; y = e.clientY; haut = panneau.scrollTop; });
  // le navigateur prend le doigt pour faire défiler
  b.addEventListener('pointercancel', () => { doigt = -1; });
  b.addEventListener('pointerup', e => {
    if (e.pointerId !== doigt) return;
    doigt = -1;
    if (!b.disabled && Math.abs(e.clientX - x) + Math.abs(e.clientY - y) < GLISSE && panneau.scrollTop === haut) fait();
  });
  return b;
}

export function creerEcrans(racine: HTMLElement, ordres: Ordres): Ecrans {
  const fond = el('div', racine, '', 'as-ecran'), p = el('div', fond, '', 'as-panneau');
  fond.hidden = true;
  // la page annule les glissés (input.ts) : un panneau trop haut doit pouvoir défiler
  p.addEventListener('touchmove', e => e.stopPropagation(), { passive: true });
  // un toucher hors du panneau des achats le referme
  fond.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target === fond && ouvert === 'achats') ordres.fermer(); });
  let ouvert: Panneau = null;
  let tuiles: { a: ArticleId; b: HTMLButtonElement; note: HTMLElement }[] = [], argent: HTMLElement | null = null, temps: HTMLElement | null = null, rachat: HTMLButtonElement | null = null, conseille: HTMLButtonElement | null = null;
  let seul: HTMLButtonElement | null = null, enLigne: HTMLButtonElement | null = null;
  let achetes: ArticleId[] = [], dernier: ArticleId[] = [], etatVu: EtatPartie | null = null, moiVu = 0, cleScores = '';

  const acheter = (a: ArticleId): void => { achetes.push(a); ordres.acheter(a); };
  const rang = (titre: string): HTMLElement => { const r = el('div', p, '', 'as-rang'); if (titre) el('span', r, titre); return r; };
  function choix(titre: string, options: readonly [string, boolean, () => void][], r = rang(titre)): void {
    const bs: HTMLButtonElement[] = options.map(([texte, on, fait]) => bouton(r, texte, () => { fait(); bs.forEach(b => b.classList.remove('choisi')); bs[options.findIndex(o => o[0] === texte)].classList.add('choisi'); }, on ? 'choisi' : ''));
  }
  // le titre du rang n'est pas écrit : « Facile, Normal, Difficile » suffit (propriétaire, T1464) ; un lecteur d'écran le dit
  function niveau(): void {
    const r = rang(''); r.setAttribute('role', 'group'); r.setAttribute('aria-label', t('asNiveau'));
    choix('', NIVEAUX.map(([n, cle]) => [t(cle), ordres.reglages().niveau === n, () => ordres.regler({ niveau: n })]), r);
  }

  function montrer(q: Panneau): void { ouvert = q; fond.hidden = q === null; p.textContent = ''; tuiles = []; argent = temps = null; rachat = conseille = seul = enLigne = null; cleScores = ''; }

  function achats(): void {
    const s = etatVu!.soldats[moiVu];
    const tete = el('h2', p, t('asBoutique'));
    const ligne = rang(''); temps = el('b', ligne); argent = el('b', ligne);
    tete.style.marginBottom = '0';
    const grille = el('div', p, '', 'as-articles');
    for (const [titre, articles] of RAYONS) {
      const colonne = el('div', grille);
      el('p', colonne, t(titre));
      for (const a of articles) {
        if ((a === 'kit' && s.camp !== 'defense') || (a === 'assaut' && s.camp !== 'attaque') || (a === 'carabine' && s.camp !== 'defense')) continue;
        const b = boutonAchat(colonne, p, '', () => acheter(a));
        b.innerHTML = picto(a);
        const texte = el('span', b);
        el('b', texte, nomObjet(a));
        tuiles.push({ a, b, note: el('small', texte, `${prixArticle(a)} €`) });
      }
    }
    const bas = rang('');
    rachat = boutonAchat(bas, p, t('asRacheter'), () => { for (const a of dernier) acheter(a); });
    conseille = boutonAchat(bas, p, t('asConseille'), () => { for (const a of conseil(etatVu!.soldats[moiVu])) acheter(a); ordres.fermer(); }, 'principal');
    bouton(bas, t('asFermer'), () => ordres.fermer());
  }

  function pause(): void {
    el('h2', p, t('asPause'));
    const sens = rang('');
    for (const [cle, k] of [['asSensibilite', 'sens'], ['asSensViser', 'sensViser']] as const) {
      const r = el('div', sens, '', 'as-rang'); el('span', r, t(cle));
      let valeur: HTMLElement;
      const pas = (d: number): void => { ordres.regler({ [k]: Math.round(Math.min(3, Math.max(0.3, ordres.reglages()[k] + d)) * 10) / 10 }); valeur.textContent = `× ${ordres.reglages()[k].toFixed(1)}`; };
      bouton(r, '−', () => pas(-0.1)); valeur = el('b', r, `× ${ordres.reglages()[k].toFixed(1)}`); bouton(r, '+', () => pas(0.1));
    }
    for (const [cle, k] of [['asTirAuto', 'tirAuto'], ['asFeuGauche', 'feuGauche']] as const)
      choix(t(cle), [[t('asOui'), ordres.reglages()[k], () => ordres.regler({ [k]: true })], [t('asNon'), !ordres.reglages()[k], () => ordres.regler({ [k]: false })]]);
    niveau();
    el('p', p, t('asProchaine'));
    const bas = rang('');
    bouton(bas, t('asReprendre'), () => ordres.reprendre(), 'principal');
    bouton(bas, t('quitter'), () => ordres.quitter());
  }

  function scores(etat: EtatPartie, moi: number): void {
    const cle = etat.soldats.map(s => `${s.tues},${s.morts},${s.vivant ? 1 : 0}`).join(';') + etat.score.join();
    if (cle === cleScores) return;
    cleScores = cle; p.textContent = '';
    const camp = etat.soldats[moi].equipe;
    el('h2', p, `${t('asScores')} · ${bloc(`${etat.score[camp]} – ${etat.score[1 - camp]}`)}`);
    const table = el('table', p), tete = el('tr', table);
    for (const x of ['', t('asTues'), t('asMorts'), '€']) el('th', tete, x);
    for (const e of [camp, 1 - camp]) for (const s of etat.soldats.filter(o => o.equipe === e).sort((a, b) => b.tues - a.tues)) {
      const tr = el('tr', table, '', s.id === moi ? 'moi' : s.vivant ? '' : 'mort');
      for (const x of [nomSoldat(s, moi), s.tues, s.morts, s.equipe === camp ? s.argent : '']) el('td', tr, String(x));
    }
  }

  return {
    get ouvert() { return ouvert; },
    ouvrir(q) {
      if (q === ouvert) return;
      montrer(q);
      if (q === 'achats' && etatVu) achats(); else if (q === 'pause') pause(); else if (q === 'scores' && etatVu) scores(etatVu, moiVu);
    },
    avant(camp, clavier) {
      montrer('avant');
      el('h2', p, t('asTitre'));
      el('p', p, t('asCamp', { c: t(camp === 'attaque' ? 'asAttaque' : 'asDefense') }));
      niveau();
      for (const c of clavier ? ['asAideClavier'] as const : ['asAideStick', 'asAideVue'] as const) el('p', p, t(c));
      const bas = rang('');
      seul = bouton(bas, t('asJouer'), () => ordres.jouer(), 'principal');
      enLigne = bouton(bas, t('asEnLigne'), () => ordres.enLigne(), 'principal');
      enLigne.hidden = true;
      bouton(bas, t('quitter'), () => ordres.quitter());
    },
    salle(dispo, n, attend) {
      if (!seul || !enLigne) return;
      enLigne.hidden = !dispo; enLigne.disabled = attend;
      ecrire(seul, t(dispo ? 'asSeul' : 'asJouer'));
      ecrire(enLigne, n ? `${t('asEnLigne')} · ${t('asSalle', { n })}` : t('asEnLigne'));
    },
    voir(etat, moi) {
      etatVu = etat; moiVu = moi;
      if (ouvert === 'scores') scores(etat, moi);
      if (ouvert !== 'achats' || !argent || !temps) return;
      const s = etat.soldats[moi];
      ecrire(argent, `${s.argent} €`); ecrire(temps, heure(etat.restant));
      for (const { a, b, note } of tuiles) {
        const eu = possede(s, a), cher = !eu && prixArticle(a) > s.argent;
        b.disabled = eu || cher; b.classList.toggle('choisi', eu);
        // pourquoi la tuile est éteinte
        ecrire(note, eu ? t('asDeja') : cher ? `${prixArticle(a)} € · ${t('asCher')}` : `${prixArticle(a)} €`);
      }
      rachat!.disabled = !dernier.some(a => !possede(s, a) && prixArticle(a) <= s.argent);
      conseille!.disabled = conseil(s).length === 0;
    },
    nouvelleManche() { if (achetes.length) dernier = achetes; achetes = []; },
  };
}
