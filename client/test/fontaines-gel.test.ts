// T170 (relecture) : au retour du monde de Noël, l'eau et les nappes des fontaines retrouvent exactement leurs réglages du jour (l'eau
// gardait une rugosité de 0,05, écrite en dur, au lieu de celle d'EAU_BASSIN). Les vraies fontaines, construites sans navigateur.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';

const contexte = (): unknown => { const e: Record<string, unknown> = {}, donnees = (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), degrade = () => ({ addColorStop() { /* rien */ } });
  const m: Record<string, unknown> = { getImageData: donnees, createImageData: (w: number, h: number) => donnees(0, 0, w, h), createRadialGradient: degrade, createLinearGradient: degrade };
  return new Proxy(e, { get: (t, k: string) => k in t ? t[k] : m[k] ?? (() => undefined), set: (t, k: string, v) => { t[k] = v; return true; } }); };
(globalThis as { document?: unknown }).document ??= { createElement: () => { let c: unknown; return { width: 0, height: 0, getContext: () => c ??= contexte() }; } };
const { Decor } = await import('../src/decor/contexte');
const { EAU_BASSIN, fontaines, geler } = await import('../src/decor/monuments');

/** Tous les réglages de matière de la scène : nombres, couleurs, échelles, visibilité. */
function reglages(s: THREE.Scene): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  s.traverse(x => { const m = (x as THREE.Mesh).material as THREE.Material | undefined; if (!m || Array.isArray(m)) return; o[`${x.id} visible`] = x.visible;
    for (const [k, v] of Object.entries(m)) if (typeof v === 'number' && k !== 'version') o[`${x.id} ${k}`] = v; else if (v instanceof THREE.Color) o[`${x.id} ${k}`] = v.getHexString(); else if (v instanceof THREE.Vector2) o[`${x.id} ${k}`] = v.toArray().join(); });
  return o;
}
describe('fontaines gelées puis rendues au jour', () => {
  it('chaque réglage revient à sa valeur du jour, après un et deux séjours', () => {
    const d = new Decor(new THREE.Scene(), null as never); fontaines(d);
    const jour = reglages(d.scene); expect(Object.values(jour)).toContain(EAU_BASSIN.rugosite);
    for (let k = 0; k < 2; k++) { geler(true); expect(reglages(d.scene)).not.toEqual(jour); geler(false); expect(reglages(d.scene)).toEqual(jour); }
  });
});
