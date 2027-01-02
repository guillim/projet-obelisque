// T1454 (docs/lieux/devantures-hd.md) : le Quik des Champs-Élysées, 15,4 m, le dedans de la chaîne et sa photo de loin. Paquets publiés et outils, sans rendu.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { nomPaquet, paquetMetier, paquetPres, PRES, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { refusPres } from '../src/zones/pres';
import { aPart } from './apart-essai.mjs';

const DEPOT = path.resolve(import.meta.dirname, '../..');
const lire = async f => { const t = fs.readFileSync(new URL(`../public/zones/${nomPaquet(f)}`, import.meta.url), 'utf8'); return { q: lirePaquet(await decompresser(deBase64(t)), f, t.length), octets: t.length }; };
const georgev = ZONES.find(z => z.nom === 'georgev'), adresse = georgev.pres.find(p => p.cle === 'vif');
const special = aPart('georgev', 'vif');       // T749 : à part, les essais du métier le passent
const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
const lancer = code => { const q = spawnSync('python3', ['-c', `import sys, json; sys.path[:0] = ['tools/lieux/commun', 'tools/map']\nimport numpy as np\n${code}`], { cwd: DEPOT, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, maxBuffer: 1 << 26 }); expect(q.status, q.stderr.slice(-800)).toBe(0); return JSON.parse(q.stdout.trim().split('\n').pop()); };

describe('T1454 : le Quik des Champs-Élysées', () => {
  let ici, metier;
  const tri = m => m.idx.length / 3;
  beforeAll(async () => { metier = await lire(paquetMetier('quik')); ici = await lire(paquetPres('georgev', adresse)); });
  it('tient les plafonds d\'une devanture, avec le dedans de la chaîne', () => {
    expect(adresse.metier).toBe(special ? undefined : 'quik'); expect(refusPres(ici.q, special ? undefined : metier.q)).toBe('');
    if (special) return;
    const n = ici.q.mailles.reduce((s, m) => s + tri(m), 0) + ici.q.pieces.reduce((s, [nom]) => s + tri(metier.q.mailles.find(m => m.nom === nom)), 0);
    expect(n).toBeLessThanOrEqual(PRES.TRIANGLES); expect(ici.octets + metier.octets).toBeLessThan(400000);
  });
  it.skipIf(special)('a sur toute sa largeur les repères de la chaîne : quatre menus, quatre bornes, des tables aux deux bouts', () => {
    const P = ici.q.pieces, n = r => P.filter(([nom]) => r.test(nom)), L = 2 * adresse.demi;
    expect(new Set(n(/^menu-\d$/).map(([nom]) => nom)).size).toBe(4); expect(n(/^borne-[ab]$/)).toHaveLength(4); expect(n(/^caisse$/)).toHaveLength(3); expect(n(/^globe$/)).toHaveLength(3); expect(n(/^tablette$/)).toHaveLength(1);
    const tables = n(/^table-chene$/).map(([, s]) => s); expect(tables).toHaveLength(4); expect(n(/^banquette$/)).toHaveLength(4); expect(n(/^chaise/)).toHaveLength(4);
    expect(Math.min(...tables)).toBeLessThan(1.5); expect(Math.max(...tables)).toBeGreaterThan(L - 2);
    for (const [nom, s, , , , soleil] of P) { expect(s, nom).toBeGreaterThan(0); expect(s, nom).toBeLessThan(L); expect(soleil, nom).toBe(-1); }      // B1087 : la salle tourne le dos au soleil
  });
  it.skipIf(!python)('aucun mur qui reste à l\'écran ne traverse sa salle', () => {       // les vues lointaines d'un voisin que `georgev` efface en s'ouvrant ne comptent pas
    const r = lancer(`import os, fiches, annexe as AN, pres_auto as PA
F = fiches.fiches(); noms = {fiches.nom_paquet(n, f): n for n, f in F.items() if f.get('paquet')}; lire = AN.lire
def sans(p, *a):
    doc, b = lire(p, *a); n = noms.get(os.path.basename(p))
    if n and n != 'georgev': doc = {**doc, 'mailles': [m for m in doc['mailles'] if not PA.effacee('georgev', n, m['nom'], F)]}
    return doc, b
AN.lire = sans; v = {'vif': PA.releve('georgev')['vif']}; r = [PA.intrus('georgev', v)]; PA.parti = lambda *a: False; r.append(PA.intrus('georgev', v)); print(json.dumps(r))`);
    expect(r[0]).toEqual({}); expect(r[1].vif).toContain('georgev');       // et la sonde voit bien ceux que `perce` a rangés
  }, 120000);
  it('de loin, la devanture simple montre cette salle : trois baies, six joues, le nom photographié une fois', () => {
    const S = JSON.parse(fs.readFileSync(path.join(DEPOT, 'tools/lieux/georgev/simple.json'), 'utf8')), n = k => S[k].filter(x => x.cle === 'vif').length;
    expect(Object.keys(S.hd)).toContain('vif'); expect([n('baies'), n('joues'), n('enseignes')]).toEqual([3, 6, 1]); expect(S.densite).toBe(42);
  });
  it.skipIf(special || !python)('le bout après la porte est carrelé comme le reste, pas une bande de matière', () => {
    const z = lancer(`sys.path.insert(0, 'tools/lieux/georgev')\nimport pres\nprint(json.dumps(pres.DEDANS_V['salle']['zones']))`);
    expect(z.at(-1)[2]).toBe('mural'); expect(z.at(-1)[1]).toBeCloseTo(15.4, 6); expect(z.map(q => q[2])).not.toContain('tuile');
  });
});
