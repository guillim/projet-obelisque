// T746 : quels commerces sont là (tools/lieux/qui_est_la.py), la règle seule, sur des boutiques inventées, sans réseau
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const LIEUX = path.resolve(__dirname, '../../tools/lieux');
const py = (code, entree) => {
  const r = spawnSync('python3', ['-c', `import sys, json\nsys.path.insert(0, ${JSON.stringify(LIEUX)})\nimport qui_est_la as q\n${code}`], { input: JSON.stringify(entree ?? null), encoding: 'utf8' });
  expect(r.stderr).toBe('');
  return JSON.parse(r.stdout);
};
const decider = ({ numero = 10, osm = [], sirene = [], vu = [], ville = [] }) =>
  py('print(json.dumps(q.decider(rue=("DES", "ESSAIS"), **json.load(sys.stdin))))', { numero, osm, sirene, vu, ville });
const court = e => decider(e).map(r => `${r.decision} ${r.nom}`);
const osm = (nom, date = '2025-07-01', n = 10, ferme = false) => ({ numeros: [n], nom, metier: 'restaurant', date, ferme });
const etab = (enseigne, { n = 10, ouvert = '2015-01-01', ferme = null, code = '56.10A', societe = 'SOCIETE QUELCONQUE' } = {}) =>
  ({ numeros: [n], enseignes: enseigne ? [enseigne] : [], societe, code, actif: !ferme, ouvert, ferme });
const PHOTO = '2025-06-20';

describe('les six cas', () => {
  it('1 : OpenStreetMap, rien de plus récent contre lui ; une fermeture antérieure à sa date ne compte pas', () => {
    expect(court({ osm: [osm('Zibeline')], sirene: [etab('ZIBELINE', { ferme: '2025-06-30' })] })).toEqual(['dessiner Zibeline']);
  });
  it('2 : fermé dans Sirene après la date d\'OpenStreetMap, sans successeur : neutre', () => {
    expect(court({ osm: [osm('Zibeline')], sirene: [etab('ZIBELINE', { ferme: '2025-11-02' })] })).toEqual(['neutre Zibeline']);
  });
  it('2 : un successeur à enseigne se dessine ; sans enseigne ou bureau, il ne compte pas', () => {
    const ferme = etab('ZIBELINE', { ferme: '2025-11-02' });
    expect(court({ osm: [osm('Zibeline')], sirene: [ferme, etab('OCARINA', { ouvert: '2025-11-02' })] })).toEqual(['ne pas dessiner Zibeline', 'dessiner OCARINA']);
    expect(court({ osm: [osm('Zibeline')], sirene: [ferme, etab(null, { ouvert: '2025-11-02' }), etab('OCARINA', { ouvert: '2025-11-02', code: '70.10Z' })] })).toEqual(['neutre Zibeline']);
    expect(court({ osm: [osm('Zibeline')], sirene: [ferme, etab('OCARINA', { ouvert: '2025-10-05' })] })).toEqual(['ne pas dessiner Zibeline', 'à confirmer OCARINA']);
    expect(court({ osm: [osm('Zibeline')], sirene: [ferme, etab('OCARINA', { ouvert: '2024-01-01' })] })).toEqual(['neutre Zibeline']);
  });
  it('2, exception : la même enseigne ou la société du même nom encore active au numéro, le commerce reste', () => {
    const ferme = etab('ZIBELINE', { ferme: '2025-11-02' });
    expect(court({ osm: [osm('Le Zibeline')], sirene: [ferme, etab(null, { societe: 'ZIBELINE' })] })).toEqual(['dessiner Le Zibeline']);
    expect(court({ osm: [osm('Le Zibeline')], sirene: [ferme, etab('ZIBELINE', { n: 30 })] })).toEqual(['neutre Le Zibeline']);
  });
  it('3 : la photo plus récente montre un autre commerce ; plus ancienne, OpenStreetMap a raison', () => {
    expect(court({ osm: [osm('Zibeline', '2023-01-01')], vu: [['Ocarina', PHOTO]] })).toEqual(['dessiner Ocarina', 'ne pas dessiner Zibeline']);
    expect(court({ osm: [osm('Zibeline', '2026-01-01')], vu: [['Ocarina', PHOTO]] })).toEqual(['à confirmer Ocarina', 'dessiner Zibeline']);
  });
  it('3 : deux boutiques au numéro, une seule lue : l\'autre ne disparaît pas', () => {
    expect(court({ osm: [osm('Zibeline'), osm('Bergamote')], vu: [['Zibeline', PHOTO]] })).toEqual(['dessiner Zibeline', 'dessiner Bergamote']);
    expect(court({ osm: [osm('Zibeline', '2023-01-01'), osm('Bergamote', '2023-01-01')], vu: [['Zibeline', PHOTO], ['Ocarina', PHOTO]] })).toEqual(['dessiner Zibeline', 'dessiner Ocarina', 'ne pas dessiner Bergamote']);
  });
  it('4 : absent d\'OpenStreetMap et fermé dans Sirene, avant ou après la photo', () => {
    expect(court({ sirene: [etab('ZIBELINE', { ferme: '2025-10-30' })], vu: [['Zibeline', PHOTO]] })).toEqual(['neutre Zibeline']);
    const avant = decider({ sirene: [etab('ZIBELINE', { ferme: '2024-04-20' })], vu: [['Zibeline', PHOTO]] });
    expect(avant.map(r => r.decision)).toEqual(['neutre']);
    expect(avant[0].raison).toContain('2024-04-20');
    expect(avant[0].raison).toContain('postérieure');
  });
  it('5 : vu seul : à confirmer ; sûr si Sirene ou la Ville donne le nom ; un mouvement anonyme rouvre le doute', () => {
    const vu = [['Grenadine', PHOTO]];
    expect(court({ vu })).toEqual(['à confirmer Grenadine']);
    expect(court({ vu, ville: [{ numeros: [10], nom: 'GRENADINE' }] })).toEqual(['dessiner Grenadine']);
    expect(court({ vu, sirene: [etab('GRENADINE')] })).toEqual(['dessiner Grenadine']);
    expect(court({ vu, ville: [{ numeros: [10], nom: 'GRENADINE' }], sirene: [etab(null, { ferme: '2026-01-01' })] })).toEqual(['à confirmer Grenadine']);
  });
  it('6 : ouvert depuis la photo à la place d\'un disparu : à confirmer ; sinon un bureau, ignoré', () => {
    const parti = etab(null, { ferme: '2026-09-30' });
    const r = decider({ vu: [['Potirons', PHOTO]], sirene: [parti, etab('FENOUIL', { ouvert: '2026-08-03' })] });
    expect(r.map(x => `${x.decision} ${x.nom}`)).toEqual(['à confirmer FENOUIL']);
    expect(r[0].raison).toContain('Potirons');
    expect(court({ sirene: [etab('FENOUIL', { ouvert: '2026-08-03' })] })).toEqual([]);
    expect(court({ vu: [['Potirons', PHOTO]], sirene: [etab('FENOUIL', { ouvert: '2024-08-03' })] })).toEqual(['à confirmer Potirons']);
  });
});

describe('les pièges relevés', () => {
  it('un numéro d\'écart entre les sources ; pas deux, ni le trottoir d\'en face', () => {
    const f = n => court({ numero: 36, osm: [osm('Casablanca', '2025-07-01', 36)], sirene: [etab('CASABLANCA', { n, ferme: '2026-08-31' })] });
    expect(f(34)).toEqual(['neutre Casablanca']);
    expect(f(32)).toEqual(['dessiner Casablanca']);
    expect(f(35)).toEqual(['dessiner Casablanca']);
  });
  it('accents, article, pluriel, traits d\'union et espaces', () => {
    const paires = [['Più Più', 'PIU-PIU'], ['Chichisan', 'CHICHI SAN'], ['Le Zibeline', 'ZIBELINES'], ['Dream Café', 'DREAM']];
    expect(py('print(json.dumps([q.meme(a, b) for a, b in json.load(sys.stdin)]))', paires)).toEqual([true, true, true, true]);
    expect(py('print(json.dumps([q.meme(a, b, ("ESSAIS",)) for a, b in json.load(sys.stdin)]))', [['Zibeline', 'Ocarina'], ['Rue des Essais', 'Toque Essais'], ['Le Bar', 'Le Zinc']])).toEqual([false, false, false]);
  });
  it('une société au nom d\'une personne ne ferme pas une boutique pour un seul mot commun, et ne s\'affiche jamais', () => {
    const r = decider({ osm: [osm('Chez Sophie Fleurs')], sirene: [etab(null, { ferme: '2026-01-01', societe: 'SOPHIE DURANDAL' })] });
    expect(r.map(x => x.decision)).toEqual(['dessiner']);
    const s = decider({ vu: [['Potirons', PHOTO]], sirene: [etab(null, { ouvert: '2026-01-01', societe: 'SOPHIE DURANDAL' })] });
    expect(JSON.stringify(s)).not.toContain('DURANDAL');
  });
  it('une boutique notée vacante par OpenStreetMap après la photo ne se dessine plus', () => {
    expect(court({ vu: [['Zibeline', PHOTO]], osm: [osm('Zibeline', '2026-01-01', 10, true)] })).toEqual(['neutre Zibeline']);
  });
  it('numéros d\'une adresse, sur la bonne rue seulement', () => {
    const a = ['8 RUE DES ESSAIS 75009 PARIS', 'BAT A 8-10 RUE DES ESSAIS', '8 RUE DU BANC 75009 PARIS'];
    expect(py('print(json.dumps([q.numeros(x, ("ESSAIS",)) for x in json.load(sys.stdin)]))', a)).toEqual([[8], [8, 10], []]);
  });
  it('commerce d\'OpenStreetMap sans numéro : celui de l\'adresse voisine sur la rue, plusieurs si la place est incertaine', () => {
    const adresse = (housenumber, distance, street = 'Rue des Essais') => ({ properties: { housenumber, distance, street } });
    const num = F => py('F = json.dumps({"features": json.load(sys.stdin)})\nq.lire = lambda url: F\nprint(json.dumps(q.numeroter([{"numeros": [], "rue": None, "lon": 0, "lat": 0}], ("ESSAIS",))[0]["numeros"]))', F);
    expect(num([adresse('36', 5), adresse('39', 13)])).toEqual([36]);
    expect(num([adresse('37', 13), adresse('36', 13), adresse('34', 14), adresse('35', 19)])).toEqual([36, 37, 34]);
    expect(num([adresse('4', 3, 'Rue du Banc'), adresse('36', 9)])).toEqual([]);
    expect(num([adresse('36', 31)])).toEqual([]);
  });
  it('--vu : un nom et sa date, sinon une erreur', () => {
    expect(py('print(json.dumps(q.jours_vus(json.load(sys.stdin))))', 'Zibeline@2025-06-20, Le Zinc@2025-06-21')).toEqual([['Zibeline', PHOTO], ['Le Zinc', '2025-06-21']]);
    expect(py('r = []\nfor t in json.load(sys.stdin):\n    try: q.jours_vus(t); r.append("accepté")\n    except ValueError: r.append("refusé")\nprint(json.dumps(r))', ['Zibeline', '@2025-06-20', 'Zibeline@juin'])).toEqual(['refusé', 'refusé', 'refusé']);
  });
});
