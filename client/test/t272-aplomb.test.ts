// T272 : l'aplomb (personnages/aplomb.ts) sans navigateur, sur le banc de test/banc-pose.ts. Le témoin est la même personne, même
// pose, avec `loin` (corps des foules : la couche ne s'applique pas) : chaque borne vient de sa mesure dans le même passage.
// `T272_MESURE=1` écrit les chiffres au lieu de juger.
import { describe, it, expect, beforeAll } from 'vitest';
import { banc, marcheur, type Banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { B } from '../src/personnages/squelette';
import { APLOMB } from '../src/personnages/aplomb';
import { PROFILE_COUNT, type Pose } from '../src/people';
import { MODELES, TOUR } from '../src/personnages/sosies';
import { fichierPaquet as fichierDuPaquet } from './paquet-commite';

/** Noms des modèles du paquet commité, dans l'ordre du manifeste (le rang d'un modèle). */
const NOMS = (JSON.parse(fichierDuPaquet('manifeste')) as { modeles: { nom: string }[] }).modeles.map(m => m.nom);

const MES = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.T272_MESURE;
let b: Banc; const dit: string[] = [];
const os = (n: string) => [0, 1, 2].map(k => b.J[B[n] * 3 + k]);
/** Flexion du genou (°) : 0 jambe tendue. */
const pli = (c: string) => { const h = os('thigh_' + c), k = os('calf_' + c), f = os('foot_' + c), a = h.map((x, j) => x - k[j]), d = f.map((x, j) => x - k[j]); return 180 - Math.acos((a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) / Math.hypot(...a) / Math.hypot(...d)) * 180 / Math.PI; };
/** Debout `sec` s, maintien imposé (0 : appui du côté z < 0, 1 : de l'autre), puis les mesures de la dernière image. */
function debout(i: number, pf: number, o: Partial<Pose>, sec = 5) {
  const m = marcheur(b, i, pf, 60); m.pas('', sec * 60, 0, 4, o);
  // a : côté d'appui (l ou r), lu sur le bassin ; l est du côté z < 0
  const sg = os('pelvis')[2] < 0 ? -1 : 1, ap = sg < 0 ? 'l' : 'r', li = sg < 0 ? 'r' : 'l';
  return { ecart: Math.abs(os('foot_l')[2] - os('foot_r')[2]), pliAppui: pli(ap), pliLibre: pli(li), aplomb: Math.abs(os('thigh_' + ap)[2] - os('foot_' + ap)[2]),
    hanche: os('thigh_' + ap)[1] - os('thigh_' + li)[1], epaule: os('upperarm_' + li)[1] - os('upperarm_' + ap)[1], chevY: [os('foot_l')[1], os('foot_r')[1]],
    main: (c: string) => Math.abs(os('hand_' + c)[2] - os('upperarm_' + c)[2]), mainLibre: Math.abs(os('hand_' + li)[2] - os('upperarm_' + li)[2]), mainAppui: Math.abs(os('hand_' + ap)[2] - os('upperarm_' + ap)[2]), tete: os('head')[2] - os('foot_' + ap)[2] };
}
const note = (s: string) => { dit.push(s); };
/** Demi-écart voulu du corps affiché à la place i (la règle d'aplomb.ts sur son squelette de repos). */
const demi = (i: number) => { const R = b.P.gabarit(i)!.R; return Math.min(APLOMB.ecart, APLOMB.epaules * Math.abs(R[B.upperarm_l * 3 + 2])); };

beforeAll(async () => { b = await banc(12); });

describe('T272 : aplomb debout, même règle pour tous les corps', () => {
  const juge = (nom: string, i: number, pf: number) => {
    for (const cote of [0, 1]) {
      const T = debout(i, pf, { maintien: cote, loin: true }), A = debout(i, pf, { maintien: cote });
      note(`${nom} côté ${cote} : écart ${T.ecart.toFixed(3)} → ${A.ecart.toFixed(3)} m ; genou d'appui ${T.pliAppui.toFixed(1)} → ${A.pliAppui.toFixed(1)}°, libre ${T.pliLibre.toFixed(1)} → ${A.pliLibre.toFixed(1)}° ; hanche d'appui au-dessus de la libre ${(T.hanche * 100).toFixed(1)} → ${(A.hanche * 100).toFixed(1)} cm ; épaule libre au-dessus ${(T.epaule * 100).toFixed(1)} → ${(A.epaule * 100).toFixed(1)} cm ; hanche à ${(A.aplomb * 100).toFixed(1)} cm de l'aplomb de la cheville ; main ↔ épaule ${(T.mainLibre * 100).toFixed(1)}/${(T.mainAppui * 100).toFixed(1)} → ${(A.mainLibre * 100).toFixed(1)}/${(A.mainAppui * 100).toFixed(1)} cm`);
      if (MES) continue;
      expect(T.ecart, `${nom} : le témoin a les pieds serrés`).toBeLessThan(0.25);
      expect(Math.abs(A.ecart - 2 * demi(i)), `${nom} : chevilles à leur écart`).toBeLessThan(0.006); expect(A.ecart, `${nom} : pas plus large que les épaules`).toBeLessThan(2 * Math.abs(b.P.gabarit(i)!.R[B.upperarm_l * 3 + 2]));
      expect(A.pliAppui, `${nom} : jambe d'appui tendue`).toBeLessThan(16);
      expect(A.pliLibre, `${nom} : genou libre plié`).toBeGreaterThan(A.pliAppui + 6);
      expect(A.aplomb, `${nom} : hanche d'appui au-dessus de sa cheville`).toBeLessThan(0.035);
      expect(A.hanche, `${nom} : la hanche libre descend plus que sur le témoin`).toBeGreaterThan(T.hanche + 0.008);
      expect(A.epaule, `${nom} : les épaules penchent plus que sur le témoin`).toBeGreaterThan(T.epaule + 0.005);
      for (const k of [0, 1]) expect(Math.abs(A.chevY[k] - T.chevY[k]), `${nom} : pieds à plat`).toBeLessThan(0.006);
      expect(A.mainLibre, `${nom} : bras décollé`).toBeGreaterThan(T.mainLibre + 0.025); expect(A.mainAppui).toBeGreaterThan(T.mainAppui + 0.025);
    }
  };
  it('profils de secours : pieds à 33 cm, appui tendu, jambe libre pliée, hanche et épaules inclinées, bras décollés', () => { for (const pf of [0, 2, 7]) juge(`profil ${pf}`, pf, pf); });
  it('huit corps du paquet : les mêmes bornes', async () => {
    await chargerPaquet(b);
    // T303 : la personne k est mise à une place de garde-robe qui porte le modèle k (sosies.ts), relu sur le corps dessiné
    b.P.places(Array.from({ length: MODELES }, (_, k) => TOUR.indexOf(k)));
    for (let i = 0; i < MODELES; i++) { juge(`paquet ${i}`, i, i); expect(b.P.gabarit(i)!.pf).toBe(PROFILE_COUNT + i); }
  });
  it('une main sur la hanche ne bouge pas par rapport à son épaule', () => {
    for (const mt of [2, 3]) {
      const T = debout(5, 1, { maintien: mt, loin: true }), A = debout(5, 1, { maintien: mt }), haut = os('hand_l')[1] > os('hand_r')[1] ? 'l' : 'r';
      note(`maintien ${mt} : main sur la hanche à ${(T.main(haut) * 100).toFixed(1)} → ${(A.main(haut) * 100).toFixed(1)} cm de l'épaule`);
      if (!MES) expect(Math.abs(A.main(haut) - T.main(haut))).toBeLessThan(0.02);
    }
  });
  it('marche → arrêt → debout → marche, 120 et 60 Hz : pas de saut, pieds à 33 cm sans glisser, changement de jambe sans bouger un pied', () => {
    // Les deux personnes d'avant T303 gardent leur corps (la 6 la femme f1, la 8 l'homme h3 : la borne de 1,2 cm est celle de ces
    // deux-là), puis la personne 8 porte chacun des trois nouveaux corps (h4, h5, f3)
    const CORPS = ['f1', 'h3', 'h4', 'h5', 'f3'].map(nom => NOMS.indexOf(nom)); expect(CORPS).not.toContain(-1);
    for (const hz of [120, 60]) for (const [cas, pf] of [0, 3, 3, 3, 3].entries()) {
      const mesure = (i: number, loin: boolean) => {
        const m = marcheur(b, i, pf, hz), par = hz / 60, o = { loin, maintien: 0 };
        m.pas('', 240 * par, 1.5, 4, o); m.pas('arret', 150 * par, 0, 4, o);
        // debout : la cheville ne glisse plus (repère de la personne, immobile), le bassin vit ; puis on change de jambe
        let glisse = 0, vie = [1e9, -1e9]; const c0 = [os('foot_l'), os('foot_r')];
        for (let k = 0; k < 420; k++) { m.pas('debout', par, 0, 4, { loin, maintien: k < 180 ? 0 : 1 }); [os('foot_l'), os('foot_r')].forEach((c, s) => { glisse = Math.max(glisse, Math.hypot(c[0] - c0[s][0], c[2] - c0[s][2])); }); if (k >= 60 && k < 180) { const av = os('head')[0] - os('pelvis')[0]; vie = [Math.min(vie[0], av), Math.max(vie[1], av)]; } }
        const ecart = Math.abs(os('foot_l')[2] - os('foot_r')[2]), cote = os('pelvis')[2];
        m.pas('depart', 180 * par, 1.5, 4, { loin, maintien: 1 });
        return { s: m.sauts, glisse, vie: vie[1] - vie[0], ecart, cote };
      };
      const i = cas === 0 ? 6 : 8, pl = Array.from({ length: 9 }, (_, k) => k); pl[i] = TOUR.indexOf(CORPS[cas]); b.P.places(pl);
      expect(b.P.gabarit(i)!.pf, 'le corps voulu est bien celui qui est dessiné').toBe(PROFILE_COUNT + CORPS[cas]);
      const T = mesure(i, true), A = mesure(i, false);
      note(`${hz} Hz, corps ${NOMS[CORPS[cas]]} : par image, arrêt mains ${(T.s['arret mains'] * 100).toFixed(1)} → ${(A.s['arret mains'] * 100).toFixed(1)} cm, pieds ${(T.s['arret pieds'] * 100).toFixed(1)} → ${(A.s['arret pieds'] * 100).toFixed(1)} ; debout mains ${(T.s['debout mains'] * 100).toFixed(2)} → ${(A.s['debout mains'] * 100).toFixed(2)}, pieds ${(T.s['debout pieds'] * 100).toFixed(2)} → ${(A.s['debout pieds'] * 100).toFixed(2)} ; départ mains ${(T.s['depart mains'] * 100).toFixed(1)} → ${(A.s['depart mains'] * 100).toFixed(1)}, pieds ${(T.s['depart pieds'] * 100).toFixed(1)} → ${(A.s['depart pieds'] * 100).toFixed(1)} ; cheville tenue à ${(A.glisse * 1000).toFixed(1)} mm (témoin ${(T.glisse * 1000).toFixed(1)}), tête qui avance et recule (souffle) sur ${(A.vie * 1000).toFixed(1)} mm (témoin ${(T.vie * 1000).toFixed(1)}), écart ${A.ecart.toFixed(3)} m`);
      if (MES) continue;
      for (const k of ['arret mains', 'arret pieds', 'depart mains', 'depart pieds']) expect(A.s[k], `${hz} Hz ${k}`).toBeLessThan(T.s[k] * 1.25);
      expect(A.s['debout pieds'], 'changement de jambe : aucun pied ne saute').toBeLessThan(T.s['arret pieds'] * 0.3);
      expect(A.s['debout mains']).toBeLessThan(T.s['arret mains'] * 0.6);
      // T1121 : la marche capturée pose le dernier pied ailleurs, 1,49 cm au pire
      expect(Math.abs(A.ecart - 2 * demi(i))).toBeLessThan(0.016);
      expect(A.glisse, 'chevilles en place 2,5 s après l’arrêt, changement de jambe compris').toBeLessThan(0.004);
      expect(A.vie, 'souffle').toBeGreaterThan(T.vie + 0.002);
      expect(Math.sign(A.cote), 'l’appui a changé de côté').toBe(Math.sign(T.cote)); expect(Math.abs(A.cote)).toBeGreaterThan(0.05);
    }
  });
  it('volume peint, jean et baskets : dans le matériau proche, les baskets et le jean pour le joueur seul, jambes mesurées par modèle', async () => {
    const THREE = await import('three'), { matProche, cartesAttente, lireGeo, VOLUME, JOUEUR } = await import('../src/personnages/proches'), { fichierPaquet } = await import('./paquet-commite'), { inflateRaw } = await import('../src/blob');
    const os = new THREE.DataTexture(new Float32Array(16), 4, 1, THREE.RGBAFormat, THREE.FloatType), scene = new THREE.Scene();
    const man = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] };
    for (const [k, m] of man.modeles.entries()) {
      const mod = lireGeo(inflateRaw(Uint8Array.from(atob(fichierPaquet(`${m.nom}-geo`)), c => c.charCodeAt(0)), m.fichiers.geo.taille).buffer as ArrayBuffer);
      const sh = { uniforms: {} as Record<string, { value: { x: number; y: number; z: number; w: number } }>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
      matProche(cartesAttente(), os, true, false, scene, mod, k).onBeforeCompile(sh as never, null as never);
      const j = sh.uniforms.uJambes.value, f = sh.fragmentShader, iV = f.indexOf('diffuseColor.rgb *= volume;'), iJ = f.indexOf('if ( vMotif.a >= 7.0 ) {', iV), iC = f.indexOf('float chaus'), iD = f.indexOf('float delave');
      note(`${m.nom} : hanche à ${j.x.toFixed(3)} m de l'axe, entrejambe à ${j.y.toFixed(3)} m, cheville à ${j.z.toFixed(3)} m de haut et ${j.w.toFixed(3)} m de l'axe`);
      expect(j.x).toBeGreaterThan(0.05); expect(j.x).toBeLessThan(0.15); expect(j.y).toBeGreaterThan(0.6); expect(j.y).toBeLessThan(0.95); expect(j.z).toBeGreaterThan(0.04); expect(j.z).toBeLessThan(0.14); expect(j.w).toBeGreaterThan(0.03);
      // le volume est pour tout le monde (avant la branche du joueur), baskets et jean dans la branche du joueur
      expect(iV).toBeGreaterThan(0); expect(f.indexOf('diffuseColor.rgb *= volume;', iV + 1)).toBe(-1); expect(iJ).toBeGreaterThan(iV); expect(iC).toBeGreaterThan(iJ); expect(iD).toBeGreaterThan(iJ);
      expect(f).toContain('gPeau *= 1.0 - chaus;'); expect(f).toContain(`roughnessFactor = mix( roughnessFactor, ${JOUEUR.lisse.toFixed(2)}, hautW );`);
    }
    for (const v of Object.values(VOLUME)) { expect(v).toBeGreaterThan(0.15); expect(v).toBeLessThan(0.45); }
  });
  it('chiffres', async () => { if (MES) { const fs = await import(/* @vite-ignore */ 'node:' + 'fs'); fs.writeFileSync(MES, dit.join('\n') + '\n'); } expect(dit.length).toBeGreaterThan(10); });
});
