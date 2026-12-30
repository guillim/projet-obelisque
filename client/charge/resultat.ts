/* Page de charge (T1100) : les phrases du résultat, les mêmes à l'écran et dans le
   texte copié. Aucun chiffre n'est donné sans dire de quel appareil il vient. */
import { BUDGET, MINUTES_CHALEUR, MONTEES, bilan, charge, rame, type Fin, type Journal, type Montee, type Palier } from './paliers';
import type { Chaleur, Essai } from './carnet';

export const TITRES: Record<Montee, string> = {
  triangles: 'Triangles', appels: 'Appels de dessin', pixels: 'Pixels', ombres: 'Ombres',
};
export const nb = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const milliers = (n: number) => nb(Math.round(n / 1000) * 1000);
const fois = (x: number) => `×${x.toFixed(2).replace('.', ',')}`;
const ips = (x: number) => x.toFixed(x < 10 ? 1 : 0).replace('.', ',');
const pc = (x: number) => `${Math.round(x * 100)} %`;

/** La charge d'un palier, dans l'unité de sa montée. */
export function dire(m: Montee, p: Palier, base: Palier | null): string {
  if (m === 'triangles') return `${milliers(p.triangles)} triangles`;
  if (m === 'appels') return `${nb(p.appels)} appels`;
  if (m === 'pixels') return `${(p.pixels / 1e6).toFixed(2).replace('.', ',')} millions de pixels${base ? ` (${fois(p.pixels / base.pixels)} le jeu)` : ''}`;
  return `${nb(p.appels)} appels et ${milliers(p.triangles)} triangles (${nb(p.k)} objets à ombre)`;
}

const FINS: Record<Fin, string> = {
  seuils: '',
  plafond: 'Plafond de sécurité atteint : la montée s\'arrête là.',
  base: 'La scène normale ne tenait pas 60 images par seconde au début de cette montée : rien à en tirer.',
  bloque: 'Arrêt de sécurité : une image a duré plus de 2 secondes.',
  stop: 'Arrêtée avec Stop : chiffres partiels.',
  fond: 'Arrêtée quand la page est passée en arrière-plan : chiffres partiels.',
  recharge: 'Safari a rechargé la page, sans doute faute de mémoire.',
  contexte: 'Safari a repris la carte graphique, sans doute faute de mémoire.',
};

export interface Ligne { titre: string; a60: string; a30: string; marge: string; compte: string; note: string }

const ecart = (v: number, budget: number, quoi: string, mille: boolean) => {
  const d = v - budget, n = mille ? milliers(Math.abs(d)) : nb(Math.abs(d));
  return `${fois(v / budget)} le budget de ${nb(budget)} ${quoi} (${d >= 0 ? `${n} de marge` : `il en manque ${n}`})`;
};

export function ligne(m: Montee, j: Journal): Ligne {
  const b = bilan(j), vu = (p: Palier) => dire(m, p, b.base);
  const l: Ligne = { titre: TITRES[m], a60: 'pas mesuré', a30: 'pas mesuré', marge: '', compte: '', note: j.fin ? FINS[j.fin] : '' };
  if (!b.dernier) { if (!j.fin) l.note = 'Pas mesurée.'; return l; }
  if (b.tient) l.a60 = b.rame ? `tient à ${vu(b.tient)}, rame à ${vu(b.rame)}` : `tient encore à ${vu(b.tient)}, seuil pas atteint`;
  else if (b.rame) l.a60 = `${b.rame.k ? 'rame déjà à' : 'la scène normale du jeu rame déjà, à'} ${vu(b.rame)}`;
  const haut = [...j.paliers].sort((x, y) => y.k - x.k)[0];
  l.a30 = b.sous30 ? `sous 30 à ${vu(b.sous30)}` : `pas atteint : ${ips(haut.ips)} images par seconde à ${vu(haut)}`;
  if (b.tient) {
    const t = b.tient, plus = b.rame ? '' : 'Au moins ';
    l.marge = plus + (m === 'triangles' ? ecart(t.triangles, BUDGET.triangles, 'triangles', true)
      : m === 'pixels' ? `${fois(t.pixels / (b.base ?? t).pixels)} la résolution normale du jeu (le budget ne fixe pas de pixels)`
        : ecart(t.appels, BUDGET.appels, 'appels', false) + (m === 'ombres' ? ` et ${ecart(t.triangles, BUDGET.triangles, 'triangles', true)}` : ''));
    l.compte = `Dessiné ${b.rame ? 'au dernier palier fluide' : 'à ce palier'}, ombres comprises : ${milliers(t.triangles)} triangles, ${nb(t.appels)} appels, ${(t.pixels / 1e6).toFixed(2).replace('.', ',')} millions de pixels.`;
  }
  if (j.coupe !== undefined && j.axe) {
    const x = charge(j.axe, j.coupe);
    const ou = m === 'triangles' ? `${milliers(x)} triangles` : m === 'pixels' ? `${(x / 1e6).toFixed(2).replace('.', ',')} millions de pixels` : `${nb(x)} appels`;
    l.note += ` C'est arrivé au palier de ${ou}. Dernier palier réussi : ${vu(b.dernier)}, à ${ips(b.dernier.ips)} images par seconde.`;
  }
  return l;
}

export function direChaleur(c: Chaleur, j: Journal): { titre: string; minutes: string[]; note: string } {
  const p = c.minutes[0], b = bilan(j).base;
  const pire = c.minutes.findIndex(rame);
  const note = c.fin === 'complet' || c.fin === null
    ? (pire < 0 ? 'Aucune minute ne rame.' : `Ça rame à partir de la minute ${pire + 1}.`)
    : `${FINS[c.fin]} ${c.minutes.length} minute${c.minutes.length > 1 ? 's' : ''} sur ${MINUTES_CHALEUR}.`;
  return {
    titre: `Chaleur : ${MINUTES_CHALEUR} minutes à 70 % du seuil « ${TITRES[c.montee]} »${p ? `, ${dire(c.montee, p, b)}` : ''}`,
    minutes: c.minutes.map((x, i) => `minute ${i + 1} : ${ips(x.ips)} images par seconde, ${pc(x.lentes)} d'images lentes`),
    note,
  };
}

/** Au retour, quand Safari a perdu la page en pleine mesure. */
export function direCoupure(c: { quoi: Montee | 'chaleur'; k: number }, e: Essai): string {
  const debut = `Safari a rechargé la page pendant ${c.quoi === 'chaleur' ? 'le test de chaleur' : `la montée « ${TITRES[c.quoi]} »`}, sans doute faute de mémoire.`;
  if (c.quoi === 'chaleur') return `${debut} Minutes mesurées avant : ${e.chaleur?.minutes.length ?? 0}.`;
  const b = bilan(e.montees[c.quoi]);
  return b.dernier ? `${debut} Dernier palier réussi : ${dire(c.quoi, b.dernier, b.base)}, à ${ips(b.dernier.ips)} images par seconde.` : `${debut} Aucun palier n'était encore réussi.`;
}

export const direAppareil = (e: Essai) => (e.court ? 'ESSAI RACCOURCI, chiffres à ne pas garder. ' : '') + (e.iphone
  ? `${e.appareil.modele || 'iPhone, modèle non choisi'}, iOS ${e.appareil.ios || 'non précisé'}`
  : `PAS UN IPHONE (${e.appareil.modele || 'ordinateur'}) : chiffres sans valeur pour le jeu`);

export function texte(e: Essai): string {
  const t: string[] = [
    'Projet Obélisque, test de charge (T1100)',
    `Appareil : ${direAppareil(e)}`,
    `Date : ${e.debut.slice(0, 16).replace('T', ' ')} (UTC) ; version du jeu ${e.build}`,
    `Finesse du jeu : ${String(e.finesse).replace('.', ',')} ; ${e.paquets}`,
    `Navigateur : ${e.navigateur} ; carte graphique : ${e.carte}`,
    '« Ça rame » : plus de 5 % des images au-delà de 20 ms, vu deux fois.',
  ];
  for (const m of MONTEES) {
    const j = e.montees[m], l = ligne(m, j);
    t.push('', l.titre.toUpperCase(), `60 images par seconde : ${l.a60}`, `30 images par seconde : ${l.a30}`);
    if (l.marge) t.push(`Marge : ${l.marge}`);
    if (l.compte) t.push(l.compte);
    if (l.note) t.push(l.note);
    if (j.paliers.length) {
      t.push('Paliers (triangles / appels / Mpx : images par seconde, images lentes, pire image) :');
      for (const p of j.paliers) {
        t.push(`  ${nb(p.triangles)} / ${nb(p.appels)} / ${(p.pixels / 1e6).toFixed(2).replace('.', ',')} : ${ips(p.ips)}, ${pc(p.lentes)}, ${Math.round(p.pire)} ms${p.passage === 2 ? ' (second passage)' : ''}`);
      }
    }
  }
  if (e.chaleur) {
    const c = direChaleur(e.chaleur, e.montees[e.chaleur.montee]);
    t.push('', c.titre.toUpperCase(), ...c.minutes, c.note);
  }
  return t.join('\n');
}
