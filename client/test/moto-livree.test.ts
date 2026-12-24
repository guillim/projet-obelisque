// T170 — livrée de la moto de course et tenue de son pilote, sans navigateur : dessin original (CLAUDE.md §3), plus aucune des teintes qui
// désignaient une personne réelle (casque rouge, numéro orange, bleu et citron de la première livrée) ; la nouvelle teinte est bien lue.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildMoto, buildPilote } from '../src/cars-moto';
import { CAR_SPAWNS, MOTO_SLOT } from '@shared/proto';

const ANCIENNES = { rouge: 0xff3012, rougeSombre: 0xa81a0c, orange: 0xff9222, bleu: 0x0b3fd0, citron: 0xb4f01a }, VERT = 0x0f9c50, IVOIRE = 0xf1ecdf;
/** Nombre de sommets du tampon dont la couleur est à moins de 0,04 (par canal, en linéaire) de la teinte donnée. */
function sommets(g: THREE.BufferGeometry, teinte: number): number {
  const c = new THREE.Color(teinte), a = g.attributes.color; let n = 0;
  for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i) - c.r) < 0.04 && Math.abs(a.getY(i) - c.g) < 0.04 && Math.abs(a.getZ(i) - c.b) < 0.04) n++;
  return n;
}

describe('moto de course : livrée originale (T170)', () => {
  const m = buildMoto(), pilote = buildPilote().geo;
  const tampons: [string, THREE.BufferGeometry][] = [['garnitures', m.trim], ['garnitures détaillées', m.trimHD!], ['roue', m.wheel], ['roue détaillée', m.wheelHD!], ['moyen', m.mid], ['loin', m.far], ['pilote', pilote]];
  it('la lecture des teintes fonctionne : le vert de la livrée et l\'ivoire du pilote sont dans les tampons', () => {
    for (const [nom, g] of tampons.filter(t => !t[0].startsWith('roue'))) expect([nom, sommets(g, nom === 'pilote' ? IVOIRE : VERT) > 20]).toEqual([nom, true]);
    expect(sommets(pilote, VERT)).toBeGreaterThan(20);
  });
  it('aucune des anciennes teintes, sur la moto à ses trois niveaux comme sur le pilote', () => {
    for (const [nom, g] of tampons) for (const [teinte, hex] of Object.entries(ANCIENNES)) expect([nom, teinte, sommets(g, hex)]).toEqual([nom, teinte, 0]);
  });
  it('la peinture de la moto est le vert de sa livrée', () => { expect(CAR_SPAWNS[MOTO_SLOT][3]).toBe(VERT); });
});
