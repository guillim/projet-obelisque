// T1400 : bouchon de la partie C (T1398), qui remplace ce fichier : une boule blanche posée où le match la dit. Contrat : types.ts.
import * as THREE from 'three';
import { BALLE_R, SITE } from '@shared/match-types';
import { vcSmooth } from '../decor/outils';
import type { BallonVue } from './types';

export function monterBallon(): BallonVue {
  const groupe = new THREE.Group(), g = new THREE.SphereGeometry(BALLE_R, 12, 8), boule = new THREE.Mesh(g, vcSmooth);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  groupe.name = 'match-ballon'; boule.userData.devant = false; groupe.add(boule);
  return {
    groupe,
    image(m, alpha) { const b = m.balle; groupe.position.set(SITE.x + b.px + (b.x - b.px) * alpha, b.pz + (b.z - b.pz) * alpha + BALLE_R, -(SITE.y + b.py + (b.y - b.py) * alpha)); },
    liberer() { g.dispose(); },
  };
}
