// T120 (B157) : la liste d'empreintes de la page (paquet-empreintes.ts) est celle des fichiers du paquet du dépôt. Sans cela, une
// copie locale bonne serait refusée à chaque visite (ou, pire, la liste ne prouverait plus rien). Après avoir refait le paquet :
//   EMPREINTES=1 npx vitest run test/paquet-empreintes.test.ts      (récrit src/personnages/paquet-empreintes.ts)
// @ts-expect-error module Node, absent des types du client
import { readFileSync, writeFileSync } from 'node:fs';
// @ts-expect-error module Node, absent des types du client
import process from 'node:process';
import { expect, it } from 'vitest';
import { empreinte, EMPREINTE_N } from '../src/personnages/paquet-cache';
import { EMPREINTES } from '../src/personnages/paquet-empreintes';
import { PROCHES_VERSION, TENUE_VERSION, fichiersTetes } from '../src/personnages/paquet';
import { fichierPaquet } from './paquet-commite';

const lire = (p: string) => readFileSync(new URL(p, import.meta.url));
it('une empreinte par fichier de modèle du paquet, égale à celle du fichier du dépôt, pour la version que la page demande', async () => {
  const version = PROCHES_VERSION, man = JSON.parse(fichierPaquet('manifeste')) as { version: string; modeles: { nom: string; v?: string; joueurs: number[] }[] };
  expect(man.version).toBe(version);
  const vraies: Record<string, string> = {};
  // T1161, T1230, T1231 : et la tenue des modèles que portent les joueurs, et les têtes sculptées
  const noms = new Set(man.modeles.flatMap(m => [...['geo.txt', 'c.ktx2.txt', 'n.ktx2.txt', 'r.ktx2.txt'].map(s => `${m.v ?? version}-${m.nom}-${s}`), ...m.joueurs.length ? [`${TENUE_VERSION}-${m.nom}-tenue.txt`] : [], ...fichiersTetes(m)]));
  for (const nom of noms) { const b = lire('../public/tex/' + nom) as Uint8Array;
    vraies[nom] = await empreinte(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, crypto.subtle);
    expect(vraies[nom]).toHaveLength(EMPREINTE_N);
  }
  if (process.env.EMPREINTES === '1') {
    const f = new URL('../src/personnages/paquet-empreintes.ts', import.meta.url), src = readFileSync(f, 'utf8') as string;
    writeFileSync(f, src.slice(0, src.indexOf('export const')) + 'export const EMPREINTES: Record<string, string> = {\n' + Object.entries(vraies).map(([k, v]) => `  '${k}': '${v}',`).join('\n') + '\n};\n');
    return;
  }
  expect(EMPREINTES, 'paquet refait : EMPREINTES=1 npx vitest run test/paquet-empreintes.test.ts').toEqual(vraies);
  expect(new Set(Object.values(EMPREINTES)).size).toBe(Object.keys(EMPREINTES).length);
});
