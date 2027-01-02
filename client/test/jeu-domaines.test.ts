// Domaines de client/src/jeu (T59e) : les imports descendent d'une couche à l'autre, jamais vers le haut, et une action
// (jeu/actions/) ne touche ni le pas, ni le rendu, ni l'interface. Lu dans les sources, sans rendu.
/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
// Sources de jeu/, lues telles quelles par Vite (chemin → texte)
const SRC = import.meta.glob('../src/jeu/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const nom = (p: string) => p.slice('../src/jeu/'.length, -3);
// Couches, de la plus basse à la plus haute ; un module n'importe que des couches inférieures ou la sienne (domaines : gestes
// entre corps, voitures, réseau, foule, qui s'appellent entre eux). Pas, rendu, interface : rendu et interface lisent le pas.
const COUCHES: string[][] = [
  ['debut-memoire', 'debut-plan', 'guide-plan', 'textes', 'langue', 'vite-textes', 'envois', 'fiche-pseudo', 'page-pseudo', 'avancement', 'rapport-lignes', 'partage', 'ecran-charge', 'chargement', 'etat', 'presence', 'horloge', 'allure-vue', 'rang-joueurs', 'etiquette', 'icones', 'carte-resultat', 'banc-parcours', 'selfie-vue', 'poses', 'carte-data', 'activites', 'carte-plan', 'lieu-memoire', 'attente-lieu', 'assiette', 'teleport-plan', 'teleport-panne', 'gp-etat', 'gp-aspi', 'gp-carte', 'gp-salon', 'feuilles-plan', 'regard', 'neige-butte', 'descente', 'arc', 'pigeon-etat', 'monde', 'records', 'comptage', 'relief', 'gp-pilotes', 'actions'],
  ['debut', 'guide', 'voiture', 'carte', 'calins', 'coups', 'plaquage', 'pnj', 'rixe', 'emus', 'emoticones', 'caracteres', 'caracteres-pas', 'reseau', 'foule', 'foule-memoire', 'rasseoir', 'flaner', 'passage', 'feuilles', 'mosaique', 'explosions', 'batte', 'looping', 'escalade', 'arc-objets', 'arc-pierre', 'contacts', 'telephone', 'elephants', 'noel', 'patinoire', 'traineau', 'temoins', 'biathlon', 'stade', 'foire', 'levriers-bourse', 'levriers', 'levriers-vue', 'train', 'bousculade', 'sprint', 'reactions', 'reactions-entre', 'reactions-foule', 'cube', 'zones', 'place-loin', 'zones-mobiles', 'vie-zones', 'garees', 'sorties', 'voisinage', 'camera-mur', 'siege', 'gp', 'gp-record', 'trottinette', 'montures-geo', 'trottinettes', 'jambes', 'police', 'police-chasse', 'police-habits', 'neige-butte-vue', 'descente-vue', 'arc-vue', 'pigeon-vue', 'assaut/*'],
  ['actions/*'], ['pas'], ['selfie'], ['rendu', 'camera-voiture', 'allures', 'velo-caractere', 'hud', 'rapport', 'sons', 'souvenir', 'teleport'], ['boucle'], ['accueil', 'banc', 'mouvements'], ['crochets', 'remise'],
];
const couche = (m: string) => COUCHES.findIndex(c => c.includes(m) || (m.startsWith('actions/') && c.includes('actions/*')) || (m.startsWith('assaut/') && c.includes('assaut/*')));
const modules = () => Object.keys(SRC).map(nom);
// Imports relatifs restés dans jeu/, rapportés à jeu/ (« ../monde » depuis actions/poing → « monde »)
function imports(m: string): string[] {
  const src = SRC[`../src/jeu/${m}.ts`];
  // import … from, export … from, import nu, import() dynamique ; guillemets simples ou doubles
  return [...src.matchAll(/(?:^(?:import|export)\b[^;]*?\bfrom\s*|^import\s*|\bimport\(\s*)(['"])(\.{1,2}\/[^'"]+)\1/gm)].map(x => {
    const p = m.split('/').slice(0, -1);
    for (const s of x[2].split('/')) { if (s === '..') p.length ? p.pop() : p.push('^'); else if (s !== '.') p.push(s); }
    return p.join('/');
  }).filter(r => !r.startsWith('^'));
}

describe('domaines de jeu/ (T59e)', () => {
  it('chaque module a sa couche', () => {
    expect(modules().length).toBeGreaterThan(20);
    expect(modules().filter(m => couche(m) < 0)).toEqual([]);
  });
  it('aucun import vers une couche supérieure', () => {
    const haut: string[] = [];
    for (const m of modules()) for (const d of imports(m)) if (couche(d) > couche(m)) haut.push(`${m} → ${d}`);
    expect(haut).toEqual([]);
  });
  it('le pas ne lit pas le rendu ni l\'interface ; une action ne connaît que son domaine et le registre', () => {
    expect(imports('pas').filter(d => couche(d) >= couche('pas') && d !== 'pas')).toEqual([]);
    const ext = modules().filter(m => m.startsWith('actions/')).flatMap(m => imports(m).filter(d => couche(d) > couche('voiture') && !d.startsWith('actions/')).map(d => `${m} → ${d}`));
    expect(ext).toEqual([]);
  });
});
