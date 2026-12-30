// T1122 : sort de quoi calculer les plis de la tenue des joueurs (tools/humans/tenue/) : corps de repos et matrices des os aux poses
// du jeu. N'écrit que sur demande : TENUE_POSES=<dossier> npx vitest run test/tenue-poses.test.ts
import { describe, it } from 'vitest';
import * as THREE from 'three';
// @ts-expect-error module Node, absent des types du client
import fs from 'node:fs';
import { banc } from './banc-pose';
import { chargerPaquet } from './banc-tenue';
import { fichierPaquet } from './paquet-commite';
import { inflateRaw } from '../src/blob';
import type { Pose } from '../src/people';

// @ts-expect-error variable de Node, absente des types du client
const OU = process.env.TENUE_POSES ?? '';
describe.skipIf(!OU)('poses pour la tenue des joueurs (T1122)', () => {
  it('écrit les corps et leurs poses', async () => {
    const { lireGeo } = await import('../src/personnages/proches'), { META } = await import('../src/personnages/squelette').then(async () => ({ META: (await import('../src/humans-data')).META }));
    const man = JSON.parse(fichierPaquet('manifeste')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] };
    for (const [k, prof] of [[0, 0], [1, 2]]) {
      const bc = await banc(2); await chargerPaquet(bc); const { P } = bc;
      const m = man.modeles[k], g = lireGeo(inflateRaw(Uint8Array.from(atob(fichierPaquet(`${m.nom}-geo`)), c => c.charCodeAt(0)), m.fichiers.geo.taille).buffer as ArrayBuffer);
      const M = new THREE.Matrix4(), R0 = new THREE.Vector3(), os = () => { const a: number[] = []; for (let b = 0; b < 22; b++) { P.os(0, b, M, R0); const e = M.elements; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) a.push(e[c * 4 + r]); } return a; };
      const poses: Record<string, number[][]> = {}; let T = 1000;
      const film = (nom: string, sec: number, garde: number, v: number, o: (t: number) => Partial<Pose> = () => ({})) => {
        P.hide(0); P.hide(1); P.look(0, prof, 0x808080, 1); P.commit(0, 5); T += 50; poses[nom] = []; let x = 0;
        for (let f = 0; f < sec * 60; f++) { x += v / 60; P.pose(0, { x, y: 0, h: 0, phase: 0, speed: v, ...o(f / 60) }, T + f / 60); const a = os(); if (f >= (sec - garde) * 60) poses[nom].push(a.map((q, i) => i % 12 === 3 ? q - x : q)); }
      };
      film('attente', 4, 0.02, 0); film('marche', 4, 1.3, 1.45); film('course', 4, 0.9, 6.2); film('sprint', 4, 0.8, 10);
      film('assis', 3, 0.02, 0, () => ({ assise: 1 }));
      for (const a of [1, 2, 3, 5]) film('coup' + a, 1.2, 1.2, 0, t => ({ act: a, actT: t }));
      fs.mkdirSync(OU, { recursive: true });
      fs.writeFileSync(`${OU}/${m.nom}.json`, JSON.stringify({ os: META.bones, parents: (META as { parents?: number[] }).parents, joints: g.joints.map(j => j.toArray()), pos: [...g.pos], nrm: [...g.nrm], uv: [...g.uv], bi: [...g.bi], bw: [...g.bw], idx: [...g.listes[0].idx[0]], coupe: g.listes[1] ? [...g.listes[1].idx[0]] : [], poses }));
    }
  }, 120000);
});
