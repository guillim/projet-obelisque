// T480 : les murs vitrés des lieux dérivent de `t38-vitres`, que T438 a doté du calcul des vitres des palais (pièce, colonnes, plafond) ; ils
// ne doivent pas en hériter : loin de la place, il rendait blanc le bas des grandes vitres de la rue du Havre.
import { readdirSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { Decor } from '../src/decor/contexte';
import { materiauxPalais, palais } from '../src/decor/palais';
import { materiau, variante } from '../src/zones/zones';

// toiles sans dessin : seuls les matériaux comptent ici
globalThis.document ??= { createElement: () => { const cv = { width: 0, height: 0 }, image = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() {} });
  const base = { canvas: cv, createLinearGradient: degrade, createRadialGradient: degrade, measureText: () => ({ width: 0 }), getImageData: (_x, _y, w, h) => image(w, h), createImageData: image };
  const g = new Proxy(base, { get: (t, k) => (k in t ? t[k] : () => undefined), set: (t, k, v) => { t[k] = v; return true; } }); cv.getContext = () => g; return cv; } };

const compiler = m => { const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s, null); return s; };

it('les murs vitrés de chaque lieu gardent le programme de la place, sans la pièce ni les colonnes des palais', () => {
  const d = new Decor(new THREE.Scene(), null); materiauxPalais(d); palais(d);
  const base = materiau(d.scene, 't38-vitres'), source = compiler(base), carte = new THREE.Texture(), dossier = new URL('../public/zones/', import.meta.url), vus = new Set();
  // témoin : la matière trouvée par son nom est celle d'un palais
  expect(source.uniforms.uVi.value[0]).toBeGreaterThan(0);
  for (const f of readdirSync(dossier)) {
    const b = inflateSync(Buffer.from(readFileSync(new URL(f, dossier), 'utf8'), 'base64').subarray(4)), doc = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4)).toString());
    for (const m of doc.mats.filter(m => m.base === 't38-vitres')) {
      const v = variante(base, m, new Map(Object.values(m.tex).map(t => [t, carte]))), s = compiler(v); vus.add(f.split('-')[0]);
      expect(s.uniforms.uVi.value, `${f} ${m.nom}`).toEqual([0, 0, 0, 0]); expect(s.uniforms.uVj.value).toEqual([1, 1, 0, 0]);
      expect(s.fragmentShader).toBe(source.fragmentShader); expect(v.customProgramCacheKey()).toBe(base.customProgramCacheKey());
    }
  }
  expect(vus).toContain('havre');
  // les palais, eux, gardent leur calcul
  expect(compiler(base).uniforms.uVi.value).toEqual(source.uniforms.uVi.value);
});
