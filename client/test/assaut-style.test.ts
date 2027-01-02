// T1464 : ce que le mode cache (`hidden`) disparaît vraiment. Une règle `display` de sa feuille l'emportait sur l'attribut : en solo,
// « Jouer en ligne » restait sur le panneau de départ. La cascade de `display` est rejouée ici sur la vraie feuille, sans navigateur.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { creerEcrans, type Ordres } from '../src/jeu/assaut/ecrans';
import { STYLE } from '../src/jeu/assaut/style';
import { JEU } from '../src/jeu/textes';

interface Noeud { nom: string; id?: string; classes?: string[]; attributs?: string[] }
/** Sélecteurs simples d'un maillon : `:not(x)` compte comme x, à l'envers. */
const simples = (m: string) => [...m.matchAll(/:not\(([^)]+)\)|([#.]?[\w-]+|\[[^\]]+\]|\*)/g)].map(q => ({ non: !!q[1], s: q[1] ?? q[2] }));
const a = (n: Noeud, s: string): boolean => s === '*' || (s[0] === '#' ? n.id === s.slice(1) : s[0] === '.' ? !!n.classes?.includes(s.slice(1)) : s[0] === '[' ? !!n.attributs?.includes(s.slice(1, -1)) : n.nom === s);
const tient = (n: Noeud, m: string) => simples(m).every(q => a(n, q.s) !== q.non);
const poids = (sel: string) => simples(sel).reduce((p, { s }) => p + (s[0] === '#' ? 10000 : s[0] === '.' || s[0] === '[' ? 100 : s === '*' ? 0 : 1), 0);
/** `display` du dernier nœud d'une branche (de la racine à lui) ; null : aucune règle, l'attribut `hidden` joue par défaut. */
function affichage(branche: Noeud[], feuille = STYLE): string | null {
  let gagne = -1, vu: string | null = null;
  for (const [, sels, corps] of feuille.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const d = /(?:^|;)display:([a-z]+)/.exec(corps); if (!d) continue;
    for (const sel of sels.trim().split(',')) {
      if (/[>]|::|:(?!not\()/.test(sel)) continue;
      const l = sel.trim().split(/\s+/); let k = l.length - 2;
      if (!tient(branche[branche.length - 1], l[l.length - 1])) continue;
      for (let i = branche.length - 2; i >= 0 && k >= 0; i--) if (tient(branche[i], l[k])) k--;
      if (k < 0 && poids(sel) >= gagne) { gagne = poids(sel); vu = d[1]; }
    }
  }
  return vu;
}
const racine: Noeud = { nom: 'div', id: 'assaut' }, panneau = (b: Noeud) => [racine, { nom: 'div', classes: ['as-ecran'] }, { nom: 'div', classes: ['as-panneau'] }, { nom: 'div', classes: ['as-rang'] }, b];
const pave = (b: Noeud, clavier: boolean) => [racine, { nom: 'div', id: 'as-tact', classes: clavier ? ['clavier'] : [] }, b];
const cacheable = (b: Noeud): [Noeud, Noeud] => [b, { ...b, attributs: [...b.attributs ?? [], 'hidden'] }];

describe('ce que le mode cache disparaît', () => {
  it('« Jouer en ligne » : absent du panneau de départ en solo, présent connecté', () => {
    const [la, cache] = cacheable({ nom: 'button', classes: ['principal'] });
    expect(affichage(panneau(la))).toBe('flex'); expect(affichage(panneau(cache))).toBe('none');
  });
  it('les boutons de jeu, la pause et les achats, au doigt comme au clavier ; le fond des panneaux', () => {
    const boutons: Noeud[] = [...['feu', 'feug', 'viser', 'saut', 'bas', 'recharger', 'arme', 'explosive', 'utiliser'].map(b => ({ nom: 'button', attributs: [`data-b=${b}`] })), { nom: 'button', id: 'as-pause' }, { nom: 'button', id: 'as-achats' }];
    for (const b of boutons) for (const clavier of [false, true]) expect(affichage(pave(cacheable(b)[1], clavier)), `${b.id ?? b.attributs} ${clavier}`).toBe('none');
    for (const id of ['as-pause', 'as-achats']) for (const clavier of [false, true]) expect(affichage(pave({ nom: 'button', id }, clavier))).toBe('flex');
    const [la, cache] = cacheable({ nom: 'div', classes: ['as-ecran'] }); expect([affichage([racine, la]), affichage([racine, cache])]).toEqual(['flex', 'none']);
  });
});

/** Un élément de page réduit à ce que les panneaux lui demandent. */
class Faux {
  enfants: Faux[] = []; className = ''; hidden = false; style = {}; attributs: Record<string, string> = {}; texte = '';
  constructor(readonly nom: string) {}
  get textContent() { return this.texte; }
  set textContent(v: string) { this.texte = v; this.enfants = []; }
  append(e: Faux) { this.enfants.push(e); }
  addEventListener() {}
  setAttribute(k: string, v: string) { this.attributs[k] = v; }
  /** Textes vus, dans l'ordre ; rien de ce qui est caché. */
  lus(): string[] { return this.hidden ? [] : [...this.texte ? [this.texte] : [], ...this.enfants.flatMap(e => e.lus())]; }
  tous(): Faux[] { return [this, ...this.enfants.flatMap(e => e.tous())]; }
}
afterEach(() => vi.unstubAllGlobals());
describe('ce que disent les panneaux (propriétaire, T1464)', () => {
  const rien = () => {}, fr = (c: keyof typeof JEU) => (JEU[c] as { fr: string }).fr, NIVEAUX = ['Facile', 'Normal', 'Difficile'];
  const ouvrir = () => {
    vi.stubGlobal('document', { createElement: (n: string) => new Faux(n) }); const racine = new Faux('div');
    const ordres: Ordres = { jouer: rien, enLigne: rien, reprendre: rien, quitter: rien, acheter: rien, fermer: rien, regler: rien, reglages: () => ({ niveau: 'normal', sens: 1, sensViser: 1, tirAuto: false, feuGauche: false }) as never };
    return { racine, e: creerEcrans(racine as unknown as HTMLElement, ordres) };
  };
  const niveaux = (r: Faux) => r.tous().filter(x => x.attributs['aria-label'] === fr('asNiveau'));
  it('départ : titre, camp, les trois niveaux sans étiquette, l\'aide des pouces, les boutons ; « en ligne » seulement quand le serveur le tient', () => {
    const { racine, e } = ouvrir(); e.avant('attaque', false);
    const lus = racine.lus();
    expect(lus.slice(0, 1)).toEqual([fr('asTitre')]); expect(lus.slice(2)).toEqual([...NIVEAUX, fr('asAideStick'), fr('asAideVue'), fr('asJouer'), fr('quitter')]);
    expect(niveaux(racine).map(x => [x.attributs.role, x.lus()])).toEqual([['group', NIVEAUX]]);
    e.salle(true, 0, false); expect(racine.lus().slice(-3)).toEqual([fr('asSeul'), fr('asEnLigne'), fr('quitter')]);
    e.salle(false, null, false); expect(racine.lus()).toEqual(lus);
  });
  it('pause : les mêmes trois boutons, sans étiquette', () => {
    const { racine, e } = ouvrir(); e.ouvrir('pause');
    expect(racine.lus()).not.toContain(fr('asNiveau')); expect(niveaux(racine).map(x => x.lus())).toEqual([NIVEAUX]);
  });
});
