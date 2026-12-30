// B234 pour la tempête du campement : ni l'état par image (shared/tempete.ts), ni le brouillard, ni le vent (vent.ts) n'allouent à
// chaque image. Les toiles et le maillage de poussière sont mesurés dans tempete.test.ts. Modèle : alloc-nuit.test.ts.
import { describe, expect, it } from 'vitest';
import { amplitudeToiles, brouillardPoussiere, nouvelleTempete, rafale, sourdineTempete, stepTempete } from '@shared/tempete';
import { majVent, ventSouffle } from '../src/vent';
import { objets } from './jauge-alloc';

const SEUIL = 1;
const puits: unknown[] = [];

describe('aucune allocation par image : la tempête (B234)', () => {
  it('la jauge voit une fonction qui alloue', () => {
    const o = objets(() => { for (let i = 0; i < 100; i++) puits[i] = [i, i + 1.5, i + 2]; });
    expect(o.parAppel).toBeGreaterThan(95); expect(o.parAppel).toBeLessThan(210);
  });
  it('état, rafales, sourdine, amplitude et brouillard, au cœur de la tempête', () => {
    const e = nouvelleTempete(), f = { pres: 0, loin: 0, ocre: 0 }; let d = 4, s = 0;
    for (let i = 0; i < 60 * 12; i++) stepTempete(e, d, 1 / 60);
    expect(e.k).toBeGreaterThan(0.5);
    const o = objets(() => { d = 4 + 0.5 * Math.sin(e.t); stepTempete(e, d, 1 / 60); brouillardPoussiere(e.k, 40, 620, f); s += rafale(e.t) + sourdineTempete(e) + amplitudeToiles(e); });
    console.log(`tempête : ${o.parAppel.toFixed(2)} objets par image (${o.ou})`);
    expect(o.parAppel).toBeLessThan(SEUIL); expect(Number.isFinite(s)).toBe(true);
  });
  it('le vent une fois lancé : seulement des automations', () => {
    const p = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
    const n = (o: object = {}) => ({ connect: (x: unknown) => x, disconnect() {}, start() {}, stop() {}, onended: null, ...o });
    const ctx = { currentTime: 0, destination: {}, createGain: () => n({ gain: p() }), createOscillator: () => n({ frequency: p() }),
      createBiquadFilter: () => n({ type: 'lowpass', frequency: p(), Q: p() }), createBufferSource: () => n({ buffer: null, loop: false, playbackRate: p() }),
      createDelay: () => n({ delayTime: p() }), createStereoPanner: () => n({ pan: p() }) };
    const son = { ctx: ctx as unknown as BaseAudioContext, bruit: {} as AudioBuffer }; let t = 0;
    majVent(1, 0.5, 5, son); expect(ventSouffle()).toBe(true);
    const o = objets(() => { t += 1 / 60; ctx.currentTime = t; majVent(0.8, rafale(t), 5, son); });
    console.log(`vent : ${o.parAppel.toFixed(2)} objets par image (${o.ou})`);
    expect(o.parAppel).toBeLessThan(SEUIL);
    majVent(1, 0.5, 100, son); expect(ventSouffle()).toBe(false);
  });
});
