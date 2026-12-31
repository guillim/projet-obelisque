// Bruit de la playa (contact.ts) : la nuit du festival seulement, et jamais sur les corps dont les sommets sont réécrits à chaque image.
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { BRUIT_U, SANS_BRUIT } from '../src/contact';
import { vcVif } from '../src/decor/festival';
import { vcSmooth } from '../src/decor/outils';

const compiler = (m: THREE.Material) => {
  const l = THREE.ShaderLib.lambert, sh = { uniforms: {} as Record<string, { value: number }>, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader };
  m.onBeforeCompile(sh as never, null as never); return sh;
};
it('les corps réécrits à chaque image n\'ont pas de bruit, sur le même programme que vcSmooth', () => {
  const a = compiler(vcSmooth), b = compiler(vcVif);
  expect(a.uniforms.uBruit).toBe(BRUIT_U); expect(b.uniforms.uBruit).toBe(SANS_BRUIT); expect(SANS_BRUIT.value).toBe(0);
  expect(vcVif.customProgramCacheKey()).toBe(vcSmooth.customProgramCacheKey());
  expect(b.vertexShader).toBe(a.vertexShader); expect(b.fragmentShader).toBe(a.fragmentShader); expect(a.fragmentShader).toContain('uBruit > 0.0');
});
it('le bruit est éteint au départ, et `eclairer` ne l\'allume que pour la nuit du festival', async () => {
  expect(BRUIT_U.value).toBe(0);
  expect((await import('../src/decor/nuit.ts?raw')).default).toContain('BRUIT_U.value = L === NUIT ? 1 : 0;');
});
