// T1025 : petites corrections des outils des lieux (B1311, B1322, B1397, B1454), sans réseau
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { libre } from './lieu/passage.mjs';

const LIEUX = path.resolve(__dirname, '../../tools/lieux');
const py = (code, entree) => {
  const r = spawnSync('python3', ['-c', `import sys, json\nsys.path[:0] = [${JSON.stringify(LIEUX)}, ${JSON.stringify(path.join(LIEUX, 'commun'))}]\n${code}`], { input: JSON.stringify(entree ?? null), encoding: 'utf8' });
  expect(r.stderr).toBe('');
  return JSON.parse(r.stdout);
};

describe('lieu.py --releve (B1311)', () => {
  it('retélécharge l\'extrait que le lieu lit : opera celui de haussmann, par releves.py ; la Madeleine celui de la rue Royale', () => {
    const c = py('import lieu, fiches as F\nt = F.fiches()\nprint(json.dumps([lieu.commande_releve(n, t)[:2] for n in ("opera", "haussmann", "madeleine", "royale")]))');
    expect(c).toEqual([['releves.py', 'haussmann'], ['releves.py', 'haussmann'], ['zones.py', 'royale'], ['zones.py', 'royale']]);
  });
});

describe('qui_est_la.py, adresses (B1322)', () => {
  const lieu = (street, housenumber = '13') => ({ properties: { street, housenumber } });
  const choisir = (saisie, L) => py('import qui_est_la as q\ns, L = json.load(sys.stdin)\nprint(json.dumps(q.choisir_adresse(s, L)["properties"]["street"]))', [saisie, L]);
  it('une place tapée ne prend pas la rue homonyme, même mieux classée', () => {
    const L = [lieu('Rue du Pont Neuf'), lieu('Place du Pont Neuf - Christo et Jeanne-Claude')];
    expect(choisir('13 place du Pont-Neuf 75001', L)).toBe('Place du Pont Neuf - Christo et Jeanne-Claude');
    expect(choisir('13 rue du Pont-Neuf 75001', L)).toBe('Rue du Pont Neuf');
    expect(choisir('13 place du Pont-Neuf', [lieu('Rue du Pont Neuf'), lieu('Place du Marché')])).toBe('Rue du Pont Neuf');
  });
  it('Sirene et la Ville reçoivent le nom sans le complément, et la rue homonyme est écartée des adresses', () => {
    const r = py('import qui_est_la as q\nv = q.voie_seule("Place du Pont Neuf - Christo et Jeanne-Claude")\nrue = tuple(m for m in q.mots(v)[1:] if m not in q.MOTS_VIDES)\nprint(json.dumps([v, [q.numeros(a, rue, "PLACE") for a in ("15 PLACE DU PONT NEUF", "15 RUE DU PONT NEUF", "15 PL DU PONT NEUF")]]))');
    expect(r).toEqual(['Place du Pont Neuf', [[15], [], [15]]]);
  });
});

describe('passage.mjs, `libre` (B1397)', () => {
  const sim = solides => [{ aire: [{ x: 0, y: 0, hw: 50, hh: 50 }], trottoirs: [], solides }];
  it('un mur long et mince arrête loin de son centre, une borne ronde aussi ; à côté, c\'est libre', () => {
    const bon = libre(sim([{ kind: 'box', x: 0, y: 0, hw: 30, hh: 0.5 }, { kind: 'circle', x: 10, y: 10, r: 1 }]));
    expect([bon(0, 0), bon(25, 0), bon(25, 2), bon(10, 10.5), bon(10, 12)]).toEqual([false, false, true, false, true]);
  });
});

describe('photo_devanture.py, choix des prises (B1454)', () => {
  // la photo est à 10 m au sud de l'adresse : « vers 0 » regarde au nord, donc vers elle
  const photo = (jour, champ, cap, id) => ({ id, geometry: { coordinates: [2, 48 - 10 / 111200] }, properties: { datetime: jour + 'T12:00:00', 'view:azimuth': cap, ...(champ ? { 'pers:interior_orientation': { field_of_view: champ } } : {}) } });
  it('les vues planes d\'une campagne récente qui regardent l\'adresse sont montrées, pas celles qui lui tournent le dos', () => {
    const L = [photo('2026-10-15', 360, 90, 'a'), photo('2026-07-31', 360, 0, 'b'), photo('2025-07-23', 95, 20, 'c'), photo('2025-07-23', 95, 180, 'd'), photo('2024-12-03', 95, 0, 'e'), photo('2025-08-01', 0, 0, 'f')];
    const r = py('import types\nfor m in ("numpy", "PIL", "PIL.Image"): sys.modules[m] = types.ModuleType(m)\nsys.modules["PIL"].Image = sys.modules["PIL.Image"]\nimport photo_devanture as p\nprint(json.dumps([t[5]["id"] for t in p.choisir(json.load(sys.stdin), 2, 48)]))', L);
    expect(r).toEqual(['a', 'b', 'c']);
  });
});
