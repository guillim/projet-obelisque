// Livrée de la moto de course et tenue de son pilote, sans navigateur. Elle évoque une personne réelle : permis seulement tant que
// docs/personnes-autorisees.md, que seul le propriétaire change, garde sa ligne. Ligne retirée : la livrée de T170 (émeraude, 75) doit revenir.
import { describe, it, expect } from 'vitest';
import LISTE from '../../docs/personnes-autorisees.md?raw';
import * as THREE from 'three';
import { buildMoto, buildPilote } from '../src/cars-moto';
import { CAR_SPAWNS, MOTO_SLOT } from '@shared/proto';

const MOTO = { bleu: 0x0b3fd0, citron: 0xb4f01a, orange: 0xff9222 }, PILOTE = { rouge: 0xff3012, bleu: 0x0b3fd0, orange: 0xff9222 }, T170 = { vert: 0x0f9c50, ivoire: 0xf1ecdf, dore: 0xf0b73a };
/** Nombre de sommets du tampon dont la couleur est à moins de 0,04 (par canal, en linéaire) de la teinte donnée. */
function sommets(g: THREE.BufferGeometry, teinte: number): number {
  const c = new THREE.Color(teinte), a = g.attributes.color; let n = 0;
  for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - c.r) < 0.04 && Math.abs(a.getY(i) - c.g) < 0.04 && Math.abs(a.getZ(i) - c.b) < 0.04) n++;
  return n;
}

describe('moto de course : livrée au numéro 20 (PR 275)', () => {
  const m = buildMoto(), pilote = buildPilote().geo;
  const tampons: [string, THREE.BufferGeometry][] = [['garnitures', m.trim], ['garnitures détaillées', m.trimHD!], ['roue', m.wheel], ['roue détaillée', m.wheelHD!], ['moyen', m.mid], ['loin', m.far], ['pilote', pilote]];
  it('la liste du propriétaire autorise cette livrée, sur une ligne qui nomme le fichier et le numéro', () => {
    const lignes = LISTE.split('\n').filter((l: string) => l.startsWith('|') && l.includes('client/src/cars-moto.ts'));
    expect(lignes).toHaveLength(1); expect(lignes[0]).toContain('numéro 20');
  });
  it('les teintes autorisées sont sur la moto et sur le pilote', () => {
    for (const [teinte, hex] of Object.entries(MOTO)) expect([teinte, sommets(m.trimHD!, hex) > 20]).toEqual([teinte, true]);
    for (const [teinte, hex] of Object.entries(PILOTE)) expect([teinte, sommets(pilote, hex) > 20]).toEqual([teinte, true]);
    for (const [nom, g] of tampons) expect([nom, sommets(g, nom === 'pilote' ? PILOTE.rouge : MOTO.bleu) > 20]).toEqual([nom, true]);
  });
  it('plus rien de la livrée de T170, à aucun niveau de détail', () => {
    for (const [nom, g] of tampons) for (const [teinte, hex] of Object.entries(T170)) expect([nom, teinte, sommets(g, hex)]).toEqual([nom, teinte, 0]);
  });
  it('la peinture de la moto est le bleu de sa livrée', () => { expect(CAR_SPAWNS[MOTO_SLOT][3]).toBe(MOTO.bleu); });
});
