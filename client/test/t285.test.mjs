// T285 (docs/domaines/zones.md) : finitions du jardin des Tuileries. Lu dans le paquet publié, sans navigateur.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ZONES, nomPaquet } from '../../shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const CAT = ZONES.find(z => z.nom === 'tuileries'), texte = fs.readFileSync(path.resolve(import.meta.dirname, '../public/zones', nomPaquet(CAT)), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), CAT, texte.length);
const tex = nom => paquet.tex.find(t => t.nom === nom);

describe('jardin des Tuileries, finitions (T285)', () => {
  it('étape 1, place faite dans le paquet : teinte du sol par paliers de 3 autour du neutre, feuillage à 1/64 m et tons à 1/64', () => {
    const c = tex('sol-c'), restes = new Set(); for (const v of c.data) restes.add((v - 128 + 3 * 100) % 3);
    expect([...restes]).toEqual([0]);
    // la teinte vit encore : au moins 8 valeurs par canal (sable blond, sable usé, herbe, terre, ombre chaude)
    for (const k of [0, 1]) { const vals = new Set(); for (let i = k; i < c.data.length; i += 2) vals.add(c.data[i]); expect(vals.size, `canal ${k}`).toBeGreaterThanOrEqual(8); }
    const feuilles = paquet.mailles.filter(m => m.mat === 'z-ajoure'); expect(feuilles.length).toBeGreaterThanOrEqual(2);
    const rond = (a, pas) => a.every(v => Math.abs(v * pas - Math.round(v * pas)) < 1e-4);
    for (const m of feuilles) { expect(rond(m.att.position.a, 64), m.nom).toBe(true); expect(rond(m.att.color.a, 64), m.nom).toBe(true); expect(rond(m.att.uv.a, 2048), m.nom).toBe(true); }
    // témoin : la pierre, qui reste à 1/512 m, n'est pas ronde à 1/64
    expect(rond(paquet.mailles.find(m => m.nom === 'tuileries-pierre').att.position.a, 64)).toBe(false);
  });
});
