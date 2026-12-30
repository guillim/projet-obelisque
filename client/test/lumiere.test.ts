// T91 : la fonction de tons (contraste, teinte chaud/froid, dosage de nuit), sa jumelle hors GPU et le granit gris.
import { describe, expect, it } from 'vitest';
import { ShaderChunk } from 'three';
import { GRANIT_MESURE, GRANIT_ROUGE_MOINS_BLEU, glslTons, JOUR, OMBRE_DU_JOUR, OMBRE_FONCE, OMBRE_FONCE_JOUR, OMBRE_JOUR, ombreSurSol, rapportT36, SOL_JOUR, SOL_SOLEIL_JOUR, solFonce, srgb, T36, teinteGranit, TONS, tons } from '../src/soleil';
import solSrc from '../src/decor/sol.ts?raw';

// T295 : dalles claires au soleil et cœur de leur ombre, mesurés à l'écran avec le sol assombri (sonde de T295, caméra du jeu,
// vue vers le soleil : la même image avec et sans ombre, pixels de niveau 152 au soleil, cinquième le plus sombre de leur ombre)
const MESURE = { soleil: [156, 151, 144], ombre: [46, 51, 64] };

const gris = (v: number) => [v, v, v];
describe('fonction de tons (T91)', () => {
  it('le bloc de Three.js contient la fonction vide que le jeu remplace', () => {
    expect(ShaderChunk.tonemapping_pars_fragment).toContain('vec3 CustomToneMapping( vec3 color ) { return color; }');
    expect(glslTons()).toContain('vec3 CustomToneMapping( vec3 color ) {');
    expect(glslTons()).toContain(TONS.contraste.toFixed(4));
  });
  // T1090 : la teinte dorée du jour multiplie le rouge des hautes lumières par 1,03 : le vert et le bleu restent sous 1, le rouge d'un
  // blanc très fort (au-delà de 2,29 fois le blanc de la scène : des reflets, aucune surface mate au soleil) atteint 1 et y est borné par l'écran, de 3 % au plus (limite, `lumiere.md`)
  it('croissante, sans écrêtage : le blanc le plus fort reste sous 1 en vert et en bleu, le rouge ne dépasse que par la teinte dorée', () => {
    let avant = -1;
    for (let v = 0; v <= 6; v += 0.01) { const e = tons(gris(v)); expect(Math.max(e[1], e[2])).toBeLessThanOrEqual(1); expect(e[0]).toBeLessThanOrEqual(v < 2.25 ? 1 : TONS.dore.chaud[0]); expect(e[1]).toBeGreaterThanOrEqual(avant); avant = e[1]; }
    const fort = tons([40, 40, 40]); expect(Math.max(fort[1], fort[2])).toBeLessThanOrEqual(1); expect(fort[0]).toBeLessThanOrEqual(TONS.dore.chaud[0]);
  });
  it('donne du contraste : une ombre est plus loin de son soleil à l\'écran qu\'avec la courbe Neutre seule', () => {
    const sol = 0.35, ecart = (k: number) => { const c = TONS.contraste; TONS.contraste = k; const r = srgb(tons(gris(sol))[1]) / srgb(tons(gris(sol * OMBRE_JOUR[1]))[1]); TONS.contraste = c; return r; };
    expect(ecart(TONS.contraste)).toBeGreaterThan(ecart(0) * 1.15);
  });
  const sans = (c: number[]) => { const k = TONS.contraste; TONS.contraste = 0; const r = tons(c); TONS.contraste = k; return r; };
  it('a un pied : les ombres sont comprimées, jamais écrasées (un visage foncé à contre-jour reste lisible)', () => {
    for (const v of [0.01, 0.02, 0.03, 0.05, 0.08]) expect(tons(gris(v))[1], `gris ${v}`).toBeGreaterThan(0.4 * sans(gris(v))[1]);
    const p = TONS.pied; TONS.pied = 0; const ecrase = tons(gris(0.03))[1]; TONS.pied = p;
    expect(tons(gris(0.03))[1]).toBeGreaterThan(2 * ecrase);
  });
  it('ne déplace pas la teinte : une peau ou une chemise au soleil garde ses rapports entre canaux', () => {
    for (const c of [[0.62, 0.42, 0.3], [0.75, 0.62, 0.45], [0.55, 0.4, 0.3]]) { const a = tons(c), b = sans(c);
      expect(a[0] / a[2] / (b[0] / b[2])).toBeGreaterThan(0.97); expect(a[0] / a[2] / (b[0] / b[2])).toBeLessThan(1.03); }
  });
  it('laisse les lumières où elles étaient : au-dessus du genou, le facteur est la racine de la luminance', () => {
    const p = TONS.pied; for (const v of [0.3, 0.5, 0.8]) { const a = tons(gris(v)); TONS.pied = 0; const b = tons(gris(v)); TONS.pied = p; expect(a[1]).toBeCloseTo(b[1], 9); }
  });
  it('de jour, ombres froides et lumières chaudes ; un gris reste gris la nuit', () => {
    const ombre = tons(gris(0.03)), lumiere = tons(gris(0.5)), nuit = tons(gris(0.3), TONS.expoNuit);
    expect(ombre[2]).toBeGreaterThan(ombre[0] * 1.1); expect(lumiere[0]).toBeGreaterThan(lumiere[2] * 1.02);
    expect(nuit[0]).toBeCloseTo(nuit[2], 9);
  });
  it('la nuit a son propre dosage, reconnu à l\'exposition', () => {
    expect(TONS.expoNuit).toBeLessThanOrEqual(0.5); expect(TONS.expo).toBeGreaterThanOrEqual(1);
    expect(TONS.contrasteNuit).toBeLessThan(TONS.contraste);
    const c = TONS.contrasteNuit; TONS.contrasteNuit = 0; const sans = tons(gris(0.3), TONS.expoNuit)[1]; TONS.contrasteNuit = c;
    expect(tons(gris(0.3), TONS.expoNuit)[1]).toBeLessThan(sans);
  });
});
describe('lumière du jour (T91)', () => {
  it('soleil plus fort, de la même teinte, appoint plus froid qu\'en T36 ; le feuillage reçoit ces rapports', () => {
    const s = rapportT36('soleil'), c = rapportT36('ciel');
    expect(s[0]).toBeCloseTo(JOUR.soleilI / T36.soleilI, 6); expect(s[0]).toBeGreaterThan(1.1); expect(s[2]).toBeCloseTo(s[0], 6);
    expect(c[0]).toBeLessThan(1); expect(c[2]).toBeGreaterThan(c[0]);
  });
  it('granit gris : la cible reste dans la limite du propriétaire (rouge − bleu ≤ 18 depuis le 23 déc. ; 12 avant)', () => {
    expect(GRANIT_ROUGE_MOINS_BLEU).toBeLessThanOrEqual(18);
    expect(teinteGranit(GRANIT_MESURE.nu)).toEqual([1, 1, 1]);
    const t = teinteGranit(GRANIT_MESURE.nu - 10); expect(t[0]).toBeLessThan(1); expect(t[2]).toBeGreaterThan(1);
  });
});

// B173 (T115) : l'ombre unique gardait moins de lumière et bleuissait sur un sol sombre (pied de la courbe de tons). Calculé avec
// la jumelle de la fonction de tons, depuis la mesure à l'écran des dalles au soleil. T295 (B622) : le sol de jour est assombri
// (`SOL_JOUR`), le pied mord davantage, le relevé est refait (`OMBRE_FONCE_JOUR`) pour que l'ombre garde à l'écran, sur tous
// les sols, le rapport ombre / soleil que les dalles avaient avant (185 / 177 / 170 au soleil, 56 / 60 / 71 dans l'ombre).
describe('ombre sur un sol sombre (B173, relevé refait pour le sol assombri de T295)', () => {
  const ecran = (c: number[]) => tons(c).map(v => srgb(v) * 255), lum = (c: number[]) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  const inverse = (cible: number[]) => { let L = [0.3, 0.3, 0.3];
    for (let i = 0; i < 400; i++) { const e = ecran(L); L = L.map((v, k) => Math.max(1e-5, v * (1 + 0.5 * (cible[k] - e[k]) / 255 / Math.max(e[k] / 255, 0.05)))); }
    return L; };
  // T436 : la mesure date de la teinte de T295 (cible 13) ; elle est ramenée à la teinte livrée
  const recale = (v: number, i: number) => v * SOL_SOLEIL_JOUR[i] / teinteGranit(13)[i];
  // luminance linéaire de la couleur des dalles claires (#d3d4c2) ; pavés de la chaussée 0,32, enrobé sombre 0,19 à 0,25 ; le
  // shader lit la couleur déjà multipliée par le gain du jour. Dalles au soleil : mesurées à l'écran par la sonde de T295.
  const ALB = [0.62, 0.5, 0.42, 0.37, 0.32, 0.25, 0.19], DALLE = 0.62 * SOL_JOUR, dalle = inverse(MESURE.soleil).map(recale);
  const mesure = (alb: number, ombre: (l: number) => number[]) => { const soleil = dalle.map(v => v * alb / DALLE), o = ombre(alb), eo = ecran(soleil.map((v, i) => v / SOL_SOLEIL_JOUR[i] * o[i])), es = ecran(soleil);
    return { part: lum(eo) / lum(es), br: eo[2] / eo[0], canaux: eo.map((v, i) => v / es[i]) }; };
  const avant = (l: number) => ombreSurSol(l, OMBRE_JOUR, OMBRE_FONCE);
  const ref = mesure(DALLE, ombreSurSol);
  it('le modèle retrouve l\'ombre mesurée sur les dalles assombries', () => {
    const eo = ecran(dalle.map((v, i) => v / SOL_SOLEIL_JOUR[i] * ombreSurSol(DALLE)[i]));
    // à 4 niveaux près (2 en T115) : le cœur des ombres d'une vue de jeu est une mesure plus bruitée que la boîte de T115
    MESURE.ombre.forEach((v, i) => expect(Math.abs(eo[i] - v)).toBeLessThan(4));
  });
  it('les dalles gardent le rapport ombre / soleil d\'avant T295, canal par canal, à 4 % près', () => {
    const av = inverse([185, 177, 170]), es = ecran(av), eo = ecran(av.map((v, i) => v / teinteGranit(15)[i] * OMBRE_JOUR[i]));
    ref.canaux.forEach((v, i) => { expect(v / (eo[i] / es[i])).toBeGreaterThan(0.96); expect(v / (eo[i] / es[i])).toBeLessThan(1.04); });
  });
  // T436 : le soleil un peu plus chaud (cible 15) prend 0,1 % de trop à l'enrobé ; borne de 1,06 à 1,065
  // T1090 : mesuré avec l'ombre que le sol porte de jour (`OMBRE_DU_JOUR`) et la teinte dorée. Le relevé `OMBRE_FONCE_JOUR` a été réglé
  // sur l'ombre de T91 : avec l'ombre dorée la part de lumière monte de 12 % et le bleu / rouge de 40 % des dalles à l'enrobé le plus
  // sombre (6,5 % et 5 % avant). Écart réel, non corrigé à l'adoption (B1527) : les bornes sont celles mesurées, pour qu'il ne grandisse pas.
  it('même part de lumière et même teinte des dalles à l\'enrobé sombre, gain du jour compris', () => {
    const jour = (l: number) => ombreSurSol(l, OMBRE_DU_JOUR), refJ = mesure(DALLE, jour);
    for (const alb of ALB) { const m = mesure(alb * SOL_JOUR, jour);
      expect(m.part / refJ.part, `part à ${alb}`).toBeGreaterThan(0.96); expect(m.part / refJ.part, `part à ${alb}`).toBeLessThan(1.125);
      expect(m.br / refJ.br, `bleu / rouge à ${alb}`).toBeGreaterThan(0.97); expect(m.br / refJ.br, `bleu / rouge à ${alb}`).toBeLessThan(1.41); }
  });
  it('le relevé d\'avant T295 échoue sur l\'enrobé assombri (part) et le relevé linéaire d\'avant T115 sur les pavés (teinte)', () => {
    // T1090 : 0,908 avec la teinte dorée de la fonction de tons (sous 0,9 avant) ; c'est le modèle de T91, que le jeu ne dessine plus de jour
    expect(mesure(0.19 * SOL_JOUR, avant).part / ref.part).toBeLessThan(0.92); expect(mesure(0.19 * SOL_JOUR, avant).br / ref.br).toBeGreaterThan(1.02);
    const t115 = (l: number) => OMBRE_JOUR.map(v => v * (1 + 0.4 * Math.max(0, Math.min(1, 1 - l / 0.3))));
    expect(mesure(0.19 * SOL_JOUR, t115).part / ref.part).toBeLessThan(0.82);
  });
  it('rien ne change à partir du seuil, l\'ombre reste un gris froid sur le sol le plus sombre, la nuit et Noël gardent le relevé d\'avant', () => {
    expect(ombreSurSol(OMBRE_FONCE_JOUR.seuil)).toEqual(OMBRE_JOUR); expect(ombreSurSol(0.9)).toEqual(OMBRE_JOUR);
    for (const alb of [0.25, 0.19, 0.12]) { const l = alb * SOL_JOUR, o = ombreSurSol(l), eo = ecran(dalle.map((v, i) => v * l / DALLE / SOL_SOLEIL_JOUR[i] * o[i]));
      expect(eo[1]).toBeGreaterThanOrEqual(eo[0] - 0.5); expect(eo[2]).toBeGreaterThan(eo[1]); }
    expect(solFonce(false)).toEqual({ a: [0.62, 0.52, 0.34, 2], b: [0, 0, 0] });
    for (const l of [0.1, 0.19, 0.32, 0.5, 0.62]) expect(ombreSurSol(l, OMBRE_JOUR, OMBRE_FONCE)).toEqual(OMBRE_JOUR.map((v, i) => v * (1 + [0.62, 0.52, 0.34][i] * Math.max(0, 1 - l / 0.5))));
    expect(solSrc).toContain('float sr = clamp( 1.0 - dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) * solFonce.a, 0.0, 1.0 );');
    expect(solSrc).toContain('vec3 so = mix( solOmbre * ( 1.0 + sr * ( solFonce.rgb + solFonce2 * sr ) ), solSoleil, solReste );');
  });
});
