// T100 : cheveux et oreilles des personnes du paquet, sans navigateur, contre le paquet livré.
// 1. Mèches découpées : leurs normales suivent une boule autour de la tête (pack.py, BOULE). Avant, chaque carte avait la sienne
//    (h3 : cosinus moyen 0,52 avec la direction qui part du centre de la tête) et la chevelure se lisait en éclats.
// 2. Nuanceur : l'envers d'une carte ne retourne plus la normale, reflet et liseré s'éteignent quand elle tourne le dos, et le plafond de la teinte des cheveux porte sur le gain,
//    pas sur chaque canal (un reflet garde sa teinte), dans les trois endroits qui teintent des cheveux.
// 3. Le paquet livré, pack.py et le lecteur portent la même version.
// Le partage peau / cheveux de la carte de tête (oreilles) est tenu par pack.py lui-même : il refuse d'écrire un modèle dont
// une oreille nue porte du masque de cheveux. Aucun décodeur ASTC ici pour le relire.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { TEINTE_CHEVEUX } from '../src/personnages/meches';
import { inflateRaw } from '../src/blob';
import { lireGeo, matProche, cartesAttente } from '../src/personnages/proches';
import { sansNotes } from '../src/personnages/lots';
import { crowdMat } from '../src/personnages/materiaux';
import { PROCHES_VERSION } from '../src/personnages/paquet';
import { nomPaquet } from './paquet-commite';

const PAQUET = import.meta.glob('../public/tex/p*-*', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const PACK_PY = import.meta.glob('../../tools/humans/proches/pack.py', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const lire = (nom: string) => PAQUET[`../public/tex/${nomPaquet(nom)}.txt`];
const MAN = JSON.parse(lire('manifeste')) as { version: string; modeles: { nom: string; fichiers: { geo: { taille: number } } }[] };
// os de la tête dans l'ordre des 22 os (pack.py, OS) et hauteur du centre de la tête au-dessus de lui (pack.py, CENTRE_TETE)
const TETE = 5, CENTRE = 0.11;

describe('T100 — cheveux et oreilles des personnes du paquet', () => {
  it('les mèches découpées portent la normale d’une boule autour de la tête, sur les six modèles qui en ont', () => {
    const bilan: { nom: string; cos: number; pire: number }[] = [];
    for (const m of MAN.modeles) {
      const g = lireGeo(inflateRaw(Uint8Array.from(atob(lire(`${m.nom}-geo`).trim()), c => c.charCodeAt(0)), m.fichiers.geo.taille).buffer as ArrayBuffer);
      const l = g.listes.find(x => x.coupe); if (!l) continue;
      const c = g.joints[TETE].clone().add(new THREE.Vector3(0, CENTRE, 0)), vus = new Set(l.idx[0]); let s = 0, pire = 1;
      for (const i of vus) { const r = new THREE.Vector3(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]).sub(c).normalize(), n = new THREE.Vector3(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2]).normalize(), k = r.dot(n); s += k; pire = Math.min(pire, k); }
      bilan.push({ nom: m.nom, cos: s / vus.size, pire });
    }
    // T303 : h4 (barbe et couronne), h5 et f3 (masse frisée) ont aussi des mèches
    expect(bilan.map(b => b.nom).sort()).toEqual(['f1', 'f2', 'f3', 'h3', 'h4', 'h5']);
    // seuils entre la mesure du paquet p1 (h3 : 0,52 en moyenne, des cartes tournées vers la tête) et celle de p2 (0,987 à 0,989
    // en moyenne, 0,967 au pire sommet, le 23 déc.)
    for (const b of bilan) { expect(b.cos, b.nom).toBeGreaterThan(0.95); expect(b.pire, b.nom).toBeGreaterThan(0.9); }
  });

  it('le matériau des mèches ne retourne pas la normale sur l’envers, et la teinte des cheveux garde sa teinte au plafond', () => {
    const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(), new THREE.DirectionalLight());
    const os = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
    const nu = () => ({ uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader });
    const sh = nu(); matProche(cartesAttente(), os, true, true, scene).onBeforeCompile(sh as never, null as never);
    // le morceau d'origine de Three.js la retourne : c'est lui que le matériau remplace
    expect(THREE.ShaderChunk.normal_fragment_begin).toContain('normal *= faceDirection;');
    expect(sh.fragmentShader).not.toContain('normal *= faceDirection;');
    expect(sh.fragmentShader).not.toContain('#include <normal_fragment_begin>');
    expect(sh.fragmentShader).toContain('vec3 normal = normalize( vNormal );');
    // reflet et liseré s'éteignent quand la normale d'une mèche tourne le dos à la caméra (matériau à deux faces seulement : le
    // corps garde les siens) ; sans cela l'avant du chignon de f1 portait un aplat pâle à contre-jour
    const f1 = sh.fragmentShader.replace(/\s+/g, ' ');
    expect(f1).toContain('#ifdef DOUBLE_SIDED gFace = saturate( 1.0 + 4.0 * dot( normal, normalize( vViewPosition ) ) ); material.specularColor *= gFace; material.specularF90 *= gFace; #endif');
    expect(f1).toContain('#ifdef DOUBLE_SIDED bord *= gFace; #endif');
    expect(f1.indexOf('gFace = saturate(')).toBeLessThan(f1.indexOf('bord *= gFace;'));
    // T434 : une seule règle de teinte, le même texte pour les trois lectures
    const plafond = (v: string) => `teinteCheveux( ${v}.rgb, lumT, uChev )`; expect(TEINTE_CHEVEUX).toContain('0.94 / max( max( t.r, t.g ), max( t.b, 0.05 ) )');
    expect(sh.fragmentShader).toContain(plafond('vChev'));
    const f = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
    crowdMat(os, [0.2, 0.2, 0.2], scene, new THREE.Vector2(0.2, 1.4), new THREE.Vector3(0.2, 0.4, 0.1)).onBeforeCompile(f as never, null as never);
    expect(f.vertexShader).toContain(plafond('aChev')); expect(f.fragmentShader).toContain(plafond('vChevF'));
    for (const s of [sh.fragmentShader, f.vertexShader, f.fragmentShader]) expect(sansNotes(s)).toContain(sansNotes(TEINTE_CHEVEUX));
    // plus aucun plafond canal par canal sur une teinte de cheveux
    for (const s of [sh.fragmentShader, f.vertexShader, f.fragmentShader]) expect(s).not.toMatch(/uChev\.y \) \* \w+\.rgb, vec3\( 0\.94 \)/);
  });

  it('le paquet livré, pack.py et le lecteur portent la même version', () => {
    const py = Object.values(PACK_PY)[0];
    expect(/^VERSION = '(\w+)'/m.exec(py)?.[1]).toBe(PROCHES_VERSION);
    expect(MAN.version).toBe(PROCHES_VERSION);
    const noms = Object.keys(PAQUET).map(n => n.split('/').pop()!);
    expect(noms.filter(n => n !== `${PROCHES_VERSION}-manifeste.txt` && !MAN.modeles.some(m => n.startsWith(nomPaquet(m.nom + '-geo').slice(0, -3))))).toEqual([]);
    expect(noms.length).toBe(1 + 4 * MAN.modeles.length);
  });
});
