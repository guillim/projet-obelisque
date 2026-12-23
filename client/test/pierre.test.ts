// T95 : la pierre claire. Le gain du soleil sur la pierre (posé une fois, dans les matériaux Lambert et standard), l'ombre de mur
// qui le suit, et ce que le paquet photo garde de sa photo de mur (le grain, pas la teinte ni les joints).
import { describe, expect, it } from 'vitest';
import { ShaderLib } from 'three';
import { NL_SUD, OMBRE_JOUR, ombreMur, PIERRE_FROID, PIERRE_GAIN, PIERRE_SOLEIL, PIERRE_SOLEIL_JOUR, pierreAuSoleil, SH } from '../src/soleil';
import { MeshLambertMaterial } from 'three';
import { HD_GRAIN, hdMonu, hdMonuShader, hdMurShader } from '../src/hd';
import { aoSol } from '../src/contact';

const LIGNE = 'reflectedLight.directDiffuse *= pierreSoleil;';
const compte = (s: string, m: string) => s.split(m).length - 1;
const neuf = (nom: 'lambert' | 'standard') => ({ uniforms: {} as Record<string, unknown>, vertexShader: ShaderLib[nom].vertexShader, fragmentShader: ShaderLib[nom].fragmentShader });

describe('pierre claire au soleil (T95)', () => {
  it('la teinte multiplie le soleil direct, une seule fois, dans les deux familles de matériaux', () => {
    for (const nom of ['lambert', 'standard'] as const) {
      const sh = neuf(nom); expect(compte(sh.fragmentShader, '#include <lights_fragment_end>')).toBe(1);
      pierreAuSoleil(sh); pierreAuSoleil(sh);
      expect(compte(sh.fragmentShader, LIGNE)).toBe(1); expect(compte(sh.fragmentShader, 'uniform vec3 pierreSoleil;')).toBe(1);
      expect(sh.fragmentShader.indexOf(LIGNE)).toBeGreaterThan(sh.fragmentShader.indexOf('#include <lights_fragment_end>'));
      expect(sh.uniforms.pierreSoleil).toBe(PIERRE_SOLEIL);
    }
  });
  it('les crochets des façades et des monuments la posent, avec ou sans le paquet photo', () => {
    const mur = neuf('standard'), arc = neuf('lambert'), monu = neuf('lambert');
    hdMurShader(mur, true); hdMurShader(arc, false); hdMonuShader(monu);
    for (const sh of [mur, arc, monu]) expect(compte(sh.fragmentShader, LIGNE)).toBe(1);
  });
  it('un programme partagé porte la même ligne pour tous : neutre par défaut, la pierre l\'emporte dans les deux ordres', () => {
    const meuble = neuf('lambert'), a = neuf('lambert'), b = neuf('lambert');
    pierreAuSoleil(meuble, false); pierreAuSoleil(a, false); pierreAuSoleil(a); pierreAuSoleil(b); pierreAuSoleil(b, false);
    expect(meuble.fragmentShader).toBe(a.fragmentShader); expect(b.fragmentShader).toBe(a.fragmentShader);
    expect((meuble.uniforms.pierreSoleil as { value: number[] }).value).toEqual([1, 1, 1]);
    expect(a.uniforms.pierreSoleil).toBe(PIERRE_SOLEIL); expect(b.uniforms.pierreSoleil).toBe(PIERRE_SOLEIL);
  });
  it('`aoSol` pose la ligne, neutre, pour tout matériau qu\'il enveloppe ; la pierre enveloppée ensuite garde sa teinte', () => {
    const compiler = (m: MeshLambertMaterial) => { const sh = neuf('lambert'); m.onBeforeCompile(sh as never, null as never); return sh; };
    const meuble = compiler(aoSol(new MeshLambertMaterial({ vertexColors: true }))), pierre = compiler(hdMonu(aoSol(new MeshLambertMaterial({ vertexColors: true }))));
    expect(compte(meuble.fragmentShader, LIGNE)).toBe(1); expect(compte(pierre.fragmentShader, LIGNE)).toBe(1);
    expect((meuble.uniforms.pierreSoleil as { value: number[] }).value).toEqual([1, 1, 1]);
    expect(pierre.uniforms.pierreSoleil).toBe(PIERRE_SOLEIL);
  });
  it('deux constantes : plus de soleil sur la pierre, un peu moins de rouge que de bleu, sans excès', () => {
    expect(PIERRE_SOLEIL_JOUR).toEqual([PIERRE_GAIN * (1 - PIERRE_FROID), PIERRE_GAIN * (1 - PIERRE_FROID / 4), PIERRE_GAIN * (1 + PIERRE_FROID)]);
    expect(PIERRE_GAIN).toBeGreaterThan(1); expect(PIERRE_GAIN).toBeLessThanOrEqual(1.6);
    expect(PIERRE_FROID).toBeGreaterThanOrEqual(0); expect(PIERRE_FROID).toBeLessThanOrEqual(0.25);
    expect(PIERRE_SOLEIL.value).toEqual(PIERRE_SOLEIL_JOUR);
  });
  it('l\'ombre cuite d\'un mur suit le gain : plus sombre par rapport au mur éclairé, même lumière à l\'ombre', () => {
    const sol = Math.sin(Math.atan(1 / SH.k)), nu = ombreMur(NL_SUD), avec = ombreMur(NL_SUD, PIERRE_SOLEIL_JOUR);
    for (let k = 0; k < 3; k++) {
      const a = OMBRE_JOUR[k] * sol / (1 - OMBRE_JOUR[k]);
      expect(avec[k]).toBeLessThan(nu[k]);
      expect(avec[k] * (a + NL_SUD * PIERRE_SOLEIL_JOUR[k])).toBeCloseTo(nu[k] * (a + NL_SUD), 10);
    }
  });
});

describe('photo de mur du paquet : le grain seulement (T95)', () => {
  it('la photo ne multiplie plus la couleur canal par canal ; ses joints sont bornés et son relief réduit', () => {
    const sh = neuf('standard'); hdMurShader(sh, true);
    expect(sh.fragmentShader).not.toContain('hC * hC * 4.0, hW');
    expect(sh.fragmentShader).toContain(`clamp( hG * hG * 4.0, ${HD_GRAIN.joint.toFixed(2)}, ${HD_GRAIN.clair.toFixed(2)} )`);
    expect(sh.fragmentShader).toContain(`( hW * ${HD_GRAIN.relief.toFixed(2)} )`);
    expect(HD_GRAIN.joint).toBeGreaterThanOrEqual(0.9); expect(HD_GRAIN.clair).toBeLessThanOrEqual(1.1); expect(HD_GRAIN.relief).toBeLessThanOrEqual(0.5);
  });
  it('le calcaire des monuments ne lit que la clarté de sa photo et reconnaît la pierre pâle', () => {
    const sh = neuf('lambert'); hdMonuShader(sh);
    expect(sh.fragmentShader).toContain('float hC = dot( texture2D( hdCalC');
    expect(sh.fragmentShader).toContain('smoothstep( 0.03, 0.07, vColor.r - vColor.b )');
    // la peinture blanche des portes de guérite (0xeeece6, minimum linéaire 0,79) ne prend pas le grain ; le fût des colonnes (0xeae7df, 0,74) le prend
    expect(sh.fragmentShader).toContain('step( min( vColor.r, min( vColor.g, vColor.b ) ), 0.76 )');
  });
});
