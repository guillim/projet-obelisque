// T633 : hauteurs d'égout et commerces d'OpenCities dans le relevé d'un lieu neuf (tools/map/opencities.py, docs/lieux/opencities.md).
// Un extrait inventé, pas le fichier de 10 Mo : la jointure par identifiant, le repli par position, les demi-mètres, la montée du
// comble retirée, la règle de bon sens, et le crédit au README (là seulement).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const depot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// repère d'essai : le centre d'OpenCities pour origine, sans rotation ; un demi-mètre de chez eux y vaut donc 0,5 m
const PY = `
import json, math, sys
sys.path.insert(0, sys.argv[1])
import opencities as OC
d = json.loads(sys.argv[2]); kx = OC.METRES * math.cos(math.radians(OC.CENTRE[0]))
P = lambda ll: ((ll[1] - OC.CENTRE[1]) * kx, (ll[0] - OC.CENTRE[0]) * OC.METRES)
batis = [({'s': s}, i) for s, i in d['batis']]
n = OC.joindre(batis, d['scene'], P, d.get('cadre'))
L = OC.commerces(d['rue'], P, [0, 100, 0, 100]); f = OC.ecrire_commerces('essai', sys.argv[3], L)
print(json.dumps({'n': n, 'egouts': [b.get('egout') for b, _ in batis], 'commerces': L, 'tableau': open(f, encoding='utf-8').read()}))
`;
const boite = (x, y, l, h) => [[x, y], [x + l, y], [x + l, y + h], [x, y + h]];
// en demi-mètres, comme leur fichier
const demi = (x, y, l, h) => boite(x, y, l, h).flat().map(v => v * 2);
const part = (haut, bas, toit, montee, id, anneau) => [haut, bas, toit, montee, 0, 4, '', '#9aa0a3', 1, id, ...anneau];
const lancer = (donnees) => {
  const dossier = mkdtempSync(path.join(os.tmpdir(), 't633-'));
  try {
    const r = spawnSync('python3', ['-c', PY, path.join(depot, 'tools/map'), JSON.stringify(donnees), dossier], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(r.stderr);
    return JSON.parse(r.stdout);
  } finally { rmSync(dossier, { recursive: true }); }
};
// à 48,8635° de latitude : 0,0005° de longitude = 36,6 m, 0,0005° de latitude = 55,7 m
const RUE = { shops: [{ id: 'n1', name: 'Nom Inventé', kind: 'bakery', at: [48.864, 2.323], address: '3 Rue Inventée', checked: '2026-01-02' }, { id: 'n2', name: 'Trop Loin', kind: 'clothes', at: [48.9, 2.4], address: '9 Rue Ailleurs' }] };

describe('T633 OpenCities', () => {
  const scene = {
    buildings: [['w2', 30, ...demi(40, 0, 10, 10)], ['w3', 36, ...demi(80, 0, 10, 10)]],
    parts: [
      // comble : haut 23 m dont 3 m de montée estimée, donc égout à 20 m ; son étage en retrait (bas > 0) ne compte pas
      part(46, 0, 5, 6, 'w1', demi(0, 0, 20, 10)), part(60, 46, 0, 0, 'w1', demi(5, 2, 6, 6)),
      // sans toit : la montée ne se retire pas
      part(40, 0, 0, 6, 'w6', demi(0, 40, 10, 10)),
      // halle de 2 000 m² donnée à 4 m : refusée
      part(8, 0, 0, 0, 'w4', demi(0, 100, 50, 40)),
      // même identifiant en deux sections : celle dont le milieu tombe dans l'anneau du relevé
      part(30, 0, 0, 0, 'r7', demi(200, 0, 30, 10)), part(44, 0, 0, 0, 'r7', demi(200, 20, 10, 10)),
    ],
  };
  const batis = [[boite(0, 0, 20, 10), 'w1'], [boite(43, 3, 10, 10), 'w2'], [boite(78, -2, 14, 14), 'w999'], [boite(0, 100, 50, 40), 'w4'], [boite(300, 300, 10, 10), 'w5'], [boite(0, 40, 10, 10), 'w6'], [boite(200, 20, 10, 10), 'r7']];
  const r = lancer({ scene, batis, rue: RUE });

  it('demi-mètres, montée du comble retirée, étage en retrait ignoré', () => {
    expect(r.egouts[0]).toBe(20);
    expect(r.egouts[5]).toBe(20);
  });
  it('jointure par identifiant, même décalée de 3 m ; repli par position ; rien sans section', () => {
    expect(r.egouts[1]).toBe(15);
    expect(r.egouts[2]).toBe(18);
    expect(r.egouts[4]).toBe(null);
    expect(r.egouts[6]).toBe(22);
    expect(r.n).toMatchObject({ immeubles: 7, par_id: 5, par_position: 1, sans: 1, refuses: 1 });
  });
  it('une halle donnée trop basse est refusée, la même en petit est gardée', () => {
    expect(r.egouts[3]).toBe(null);
    const petit = lancer({ scene: { buildings: [], parts: [part(8, 0, 0, 0, 'w4', demi(0, 100, 20, 20))] }, batis: [[boite(0, 100, 20, 20), 'w4']], rue: RUE });
    expect(petit.egouts[0]).toBe(4);
    expect(petit.n.refuses).toBe(0);
  });
  it('le cadre du lieu ne garde que les sections proches', () => {
    const loin = lancer({ scene, batis, rue: RUE, cadre: [0, 40, 0, 60] });
    expect(loin.egouts.slice(0, 2)).toEqual([20, 15]);
    expect(loin.egouts[6]).toBe(null);
  });
  it('commerces du cadre, dans le tableau d\'enseignes.md, hors dépôt', () => {
    expect(r.commerces).toHaveLength(1);
    const [x, y, adresse, metier, nom, date] = r.commerces[0];
    expect(x).toBeCloseTo(36.6, 1); expect(y).toBeCloseTo(55.7, 1);
    expect([adresse, metier, nom, date]).toEqual(['3 Rue Inventée', 'bakery', 'Nom Inventé', '2026-01-02']);
    expect(r.tableau).toMatch(/\| 36\.6, 55\.7 \| 3 Rue Inventée \|  \| bakery \| Nom Inventé \|  \|  \|  \|  \| OpenCities\/OSM 2026-01-02 \|/);
    expect(r.tableau).toContain('nom du jeu');
  });
  it('le relevé versionné ne garde aucun nom de commerce et la fiche d\'un lieu neuf demande les hauteurs', () => {
    const releves = readFileSync(path.join(depot, 'tools/map/releves.py'), 'utf8');
    expect(releves).toMatch(/NOMS_TUS = \{'batiments', 'terrasses_cafe', 'boutiques'\}/);
    expect(releves).not.toMatch(/\['commerces'\] = L|'commerces': L/);
    expect(readFileSync(path.join(depot, 'tools/lieux/lieu.py'), 'utf8')).toMatch(/'releve': \{'bbox': bbox\(cadre\), 'cadre': cadre, 'opencities': True\}/);
  });
  it('crédit au README, et là seulement (propriétaire, 27 déc.)', () => {
    expect(readFileSync(path.join(depot, 'client/index.html'), 'utf8')).not.toMatch(/OpenCities|BD TOPO/);
    expect(readFileSync(path.join(depot, 'README.md'), 'utf8')).toMatch(/OpenCities[\s\S]{0,400}opencities\.dev[\s\S]{0,600}BD TOPO[\s\S]{0,200}Licence Ouverte 2\.0/);
  });
});
