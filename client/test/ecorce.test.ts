// T302 (B608) — l'écorce des troncs : la tuile tirée d'une photo CC0 (`tools/arbres/ecorce.py` → `src/decor/ecorce-data.ts`).
// Seuils tirés de la tuile elle-même, mesurée le 25 déc. 2026 : moyenne 126,95 ; pente horizontale 3,49 fois la verticale par
// mètre ; raccords 0,94 et 0,91 fois la pente intérieure (deux colonnes sans rapport donneraient 1,85).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { unpackBlob } from '../src/blob';
import { ECORCE, ECORCE_BIN } from '../src/decor/ecorce-data';
import { BOIS, boisSousImage, textureEcorce } from '../src/decor/feuillage';

/** CRC-32 (celui de zlib, que `tools/blob.py` écrit dans les métadonnées). */
function crc32(o: Uint8Array): number { let c = ~0; for (const b of o) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; }
const a = new Uint8Array(unpackBlob(ECORCE_BIN, ECORCE.segs, ECORCE.taille)), { l, h } = ECORCE;
const moy = (f: (x: number, y: number) => number, nx = l, ny = h) => { let s = 0; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) s += f(x, y); return s / (nx * ny); };
const v = (x: number, y: number) => a[(y % h) * l + (x % l)];

describe('T302 : écorce des troncs', () => {
  it('la tuile décodée est celle de l’outil, et neutre en moyenne : elle ne change pas la clarté d’un tronc', () => {
    expect(a.length).toBe(l * h); expect(crc32(a)).toBe(ECORCE.crc);
    expect(Math.abs(moy(v) - 128)).toBeLessThan(4);
    // elle a du contraste : sans lui le tronc reste lisse (l'ancienne écorce en sinus : 26 % d'amplitude, lue sous 9 cm par pixel seulement)
    expect(Math.sqrt(moy((x, y) => (v(x, y) - 128) ** 2))).toBeGreaterThan(40);
  });
  it('les sillons sont verticaux : la clarté change 2,5 fois plus vite en largeur qu’en hauteur, par mètre', () => {
    const gh = moy((x, y) => Math.abs(v(x + 1, y) - v(x, y)), l - 1) * l, gv = moy((x, y) => Math.abs(v(x, y + 1) - v(x, y)), l, h - 1) * h;
    expect(gh / gv).toBeGreaterThan(2.5);
  });
  it('elle se raccorde bord à bord dans les deux sens : pas de couture autour du tronc ni le long', () => {
    const gh = moy((x, y) => Math.abs(v(x + 1, y) - v(x, y)), l - 1), gv = moy((x, y) => Math.abs(v(x, y + 1) - v(x, y)), l, h - 1);
    expect(moy((_x, y) => Math.abs(v(l - 1, y) - v(0, y)), 1) / gh).toBeLessThan(1.15);
    expect(moy(x => Math.abs(v(x, h - 1) - v(x, 0)), l, 1) / gv).toBeLessThan(1.15);
  });
  it('le bois la lit deux fois par pixel, sur deux plans verticaux, autour du neutre ; répétée, avec ses réductions', () => {
    const t = textureEcorce(); expect(t).toBe(textureEcorce());
    expect(t.wrapS).toBe(THREE.RepeatWrapping); expect(t.wrapT).toBe(THREE.RepeatWrapping); expect(t.generateMipmaps).toBe(true);
    expect(t.minFilter).toBe(THREE.LinearMipmapLinearFilter); expect(t.format).toBe(THREE.RedFormat); expect(t.image.width).toBe(l); expect(t.image.height).toBe(h);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }); boisSousImage(m);
    const sh = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>' };
    m.onBeforeCompile(sh as never, null as never);
    expect(sh.uniforms.uEcorce.value).toBe(t);
    expect(sh.fragmentShader).toContain('texture2D( uEcorce, vEc.xy * 1.0000 ).r, texture2D( uEcorce, vEc.zy * 1.0000 ).r, smoothstep( 0.25, 0.75, vEc.w )');
    // au neutre (128 / 255) le facteur vaut exactement 1 : loin, où les réductions tendent vers la moyenne, le tronc garde sa couleur
    expect(sh.fragmentShader).toContain(`diffuseColor.rgb *= 1.0 + ${BOIS.ecorce.toFixed(4)} * ( 2.0 * be - ${(256 / 255).toFixed(4)} ) * ( 1.0 - smoothstep( uEcHaut, uEcHaut + ${BOIS.fondu.toFixed(4)}, vEc.y ) );`);
    // B650 : sans paquet, la hauteur où la tuile s'efface est hors de tout arbre
    expect(sh.uniforms.uEcHaut.value).toBeGreaterThan(100);
    expect(sh.vertexShader).toContain('normal.x * normal.x / max( 1e-4, normal.x * normal.x + normal.z * normal.z )');
    expect(BOIS.ecorce).toBeGreaterThan(0.4); expect(BOIS.ecorce).toBeLessThan(0.9);
  });
});
