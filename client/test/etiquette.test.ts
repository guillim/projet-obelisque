// T211 : l'étiquette de nom d'un autre joueur n'est créée que la première fois qu'elle se montre, et libérée (texture et matériau)
// quand il part (jeu/etiquette.ts).
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { oterNom, poserNom, type Nomme } from '../src/jeu/etiquette';

describe('étiquette de nom', () => {
  it('rien tant qu\'elle ne se montre pas, une seule ensuite, texture et matériau libérés au départ', () => {
    const scene = new THREE.Scene(), rv: Nomme = { label: null, name: 'Zoé', nom: false };
    const fabrique = vi.fn(() => new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.Texture() })));
    poserNom(rv, scene, fabrique, 1, 2, 3); oterNom(rv, scene);
    expect(fabrique).not.toHaveBeenCalled(); expect(scene.children).toHaveLength(0);
    rv.nom = true;
    poserNom(rv, scene, fabrique, 1, 2, 3); poserNom(rv, scene, fabrique, 4, 5, 6);
    const l = rv.label!;
    expect(fabrique).toHaveBeenCalledTimes(1); expect(scene.children).toEqual([l]); expect(l.position.x).toBe(4);
    rv.nom = false; poserNom(rv, scene, fabrique, 4, 5, 6); expect(l.visible).toBe(false); expect(rv.label).toBe(l);
    const tex = vi.fn(), mat = vi.fn();
    l.material.map!.addEventListener('dispose', tex); l.material.addEventListener('dispose', mat);
    oterNom(rv, scene);
    expect(tex).toHaveBeenCalledTimes(1); expect(mat).toHaveBeenCalledTimes(1); expect(scene.children).toHaveLength(0); expect(rv.label).toBeNull();
  });
});
