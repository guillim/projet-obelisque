// T1224 : le bruit des moteurs. Boucles sans couture ni saturation, rapports qui montent et ne chassent pas, régime toujours dans ses
// bornes, aucun nœud créé en roulant, silence à l'arrêt du jeu.
import { describe, expect, it } from 'vitest';
import { boucle, brancherMoteur, couperMoteur, MOTEURS, pasRegime, regimeNeuf, REPERE, sonnerMoteur } from '../src/audio-moteur';

const HZ = 24000, VMAX = [34, 56, 62, 17, 15];
describe('les moteurs (T1224)', () => {
  it('chaque boucle se referme sans claquement, sans composante continue, à la même force', () => {
    for (const m of MOTEURS) for (const q of [0, 1]) {
      const d = boucle(m, q, HZ); let s = 0, moy = 0, saut = 0;
      for (let i = 0; i < d.length; i++) { s += d[i] ** 2 / d.length; moy += d[i] / d.length; if (i) saut = Math.max(saut, Math.abs(d[i] - d[i - 1])); }
      expect(Math.abs(d[0] - d[d.length - 1])).toBeLessThanOrEqual(saut);
      expect(Math.abs(moy)).toBeLessThan(0.05); expect(Math.sqrt(s)).toBeGreaterThan(0.22); expect(Math.sqrt(s)).toBeLessThan(0.5);
      expect(d.length / HZ).toBeGreaterThan(0.25); expect(d.length / HZ).toBeLessThan(2);
    }
  });
  it('la cadence de la boucle est celle du régime : quatre détentes par cycle, une seule pour un monocylindre', () => {
    // l'énergie d'une raie, par produit avec un cosinus et un sinus
    const raie = (d: Float32Array, f: number) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { a += d[i] * Math.cos(2 * Math.PI * f * i / HZ); b += d[i] * Math.sin(2 * Math.PI * f * i / HZ); } return Math.hypot(a, b) / d.length; };
    const v = boucle(MOTEURS[0], 1, HZ), cv = REPERE(MOTEURS[0]) / 120, c = boucle(MOTEURS[3], 1, HZ), cc = REPERE(MOTEURS[3]) / 120;
    expect(raie(v, 4 * cv)).toBeGreaterThan(3 * raie(v, cv)); expect(raie(v, cv)).toBeGreaterThan(0);
    expect(raie(c, cc)).toBeGreaterThan(raie(c, 0.5 * cc) * 3);
  });
  it('à fond puis pied levé : les rapports montent un à un, redescendent, et le régime reste dans ses bornes', () => {
    MOTEURS.forEach((m, k) => { const r = regimeNeuf(); let v = 0, monte = 0, avant = 0;
      for (let i = 0; i < 60 * 20; i++) { v = Math.min(VMAX[k], v + VMAX[k] / 60 / 8); pasRegime(r, m, v, 1, 1 / 60); if (r.rapport > avant) monte++; expect(Math.abs(r.rapport - avant)).toBeLessThanOrEqual(1); expect(r.rapport).toBeGreaterThanOrEqual(avant); avant = r.rapport; expect(r.tr).toBeGreaterThanOrEqual(m.ralenti * 0.99); expect(r.tr).toBeLessThanOrEqual(m.rouge * 1.01); }
      expect(monte, `moteur ${k}`).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < 60 * 12; i++) { v = Math.max(0, v - VMAX[k] / 60 / 8); pasRegime(r, m, v, 0, 1 / 60); }
      expect(r.rapport).toBe(0); expect(r.tr).toBeCloseTo(m.ralenti, -1); });
  });
  it('à vitesse tenue, gaz pleins ou coupés, il ne chasse pas entre deux rapports', () => {
    MOTEURS.forEach((m, k) => { for (let v = 0; v <= VMAX[k]; v += 0.25) for (const gaz of [0, 0.5, 1]) { const r = regimeNeuf(); for (let i = 0; i < 300; i++) pasRegime(r, m, v, gaz, 1 / 60); const g = r.rapport; for (let i = 0; i < 240; i++) { pasRegime(r, m, v, gaz, 1 / 60); expect(r.rapport, `moteur ${k} à ${v} m/s`).toBe(g); } } });
  });
  it('aucun nœud créé en roulant ; coupé net avec le son', () => {
    let nes = 0; const param = () => ({ value: 0, setTargetAtTime(v: number) { this.value = v; } }), gains: { gain: ReturnType<typeof param> }[] = [];
    const noeud = () => { nes++; const n = { gain: param(), frequency: param(), Q: param(), playbackRate: param(), type: '', buffer: null, loop: false, connect: (x: unknown) => x, disconnect() {}, start() {}, stop() {} }; return n; };
    const c = { currentTime: 0, destination: {}, createGain: () => { const n = noeud(); gains.push(n); return n; }, createBiquadFilter: noeud, createBufferSource: noeud, createBuffer: () => ({ copyToChannel() {} }) };
    brancherMoteur(c as unknown as BaseAudioContext, {} as AudioBuffer); c.currentTime = 0.01; sonnerMoteur(0, 0, 0); const n0 = nes;
    for (let i = 0; i < 600; i++) { c.currentTime += 1 / 60; sonnerMoteur(i / 20, 1, 0); }
    expect(nes).toBe(n0); expect(gains[0].gain.value).toBeGreaterThan(0.05);
    couperMoteur(true); expect(gains[0].gain.value).toBe(0); expect(gains[1].gain.value).toBe(0);
  });
});
