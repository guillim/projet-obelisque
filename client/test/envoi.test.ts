// T122 (B87) : seules les lignes dessinées de la texture des os partent au GPU. Sans navigateur (banc-pose.ts) : on relève les
// plages demandées à three ; une plage par instance dessinée, dans sa ligne, sans accumulation d'une image à l'autre.
import { expect, test } from 'vitest';
import * as THREE from 'three';
import { banc } from './banc-pose';
import { envoyerLignes } from '../src/personnages/envoi';

test('envoyerLignes : une plage par ligne, les précédentes remplacées, version avancée', () => {
  const t = new THREE.DataTexture(new Float32Array(5 * 8), 2, 5, THREE.RGBAFormat, THREE.FloatType), v = t.version;
  envoyerLignes(t, 3, 8);
  envoyerLignes(t, 2, 8);
  expect(t.updateRanges).toEqual([{ start: 0, count: 8 }, { start: 8, count: 8 }]);
  expect(t.version).toBe(v + 2);
});

test('rendu des personnes : autant de lignes envoyées que de personnes dessinées, quand des places changent', async () => {
  const vues = new Set<THREE.DataTexture>(), proto = THREE.Texture.prototype, ajout = proto.addUpdateRange;
  proto.addUpdateRange = function (this: THREE.DataTexture, s: number, c: number) { vues.add(this); ajout.call(this, s, c); };
  try {
    const { P } = await banc(12);
    let t = 10;
    const image = (places: number[], loin = 0) => {
      // textures remises à vide : seules les demandes de cette image comptent
      for (const x of vues) x.clearUpdateRanges();
      const versions = new Map([...vues].map(x => [x, x.version]));
      for (let i = 0; i < 12; i++) if (!places.includes(i)) P.hide(i);
      t += 1 / 60;
      for (const i of places) P.pose(i, { x: i + loin, y: 0, h: 0, phase: 0, speed: 0 }, t);
      P.commit(0, 0);
      const envoyees = [...vues].filter(x => x.version !== versions.get(x));
      let lignes = 0;
      for (const x of envoyees) {
        const pas = x.image.width * 4;
        expect(x.updateRanges).toEqual(x.updateRanges.map((_, r) => ({ start: r * pas, count: pas })));
        expect(x.updateRanges.length).toBeLessThanOrEqual(x.image.height);
        lignes += x.updateRanges.length;
      }
      expect(lignes).toBe(P.drawn());
      return lignes;
    };
    for (let i = 0; i < 12; i++) P.look(i, i % 3, 0x808080);
    expect(image([0, 1, 2, 3, 4, 5, 6, 7])).toBe(8);
    // places libérées, puis une place reprise par une autre personne
    expect(image([0, 3])).toBe(2);
    P.look(3, 1, 0x202020);
    expect(image([0, 3, 9])).toBe(3);
    // autre niveau de détail (maillage et texture différents), puis personne dans le champ, puis retour
    expect(image([0, 3, 9], 80)).toBe(3);
    expect(image([])).toBe(0);
    expect(image([0, 3, 9])).toBe(3);
  } finally { proto.addUpdateRange = ajout; }
}, 30000);
