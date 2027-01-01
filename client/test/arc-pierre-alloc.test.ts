// T1430 : le grimpeur qui épouse la pierre ne crée aucun objet, y compris à l'image où le geste change de prise (la corde se retend). Le compilateur
// optimisant de V8 est coupé pour ce fichier : une fermeture créée par échantillon y disparaît une fois le code chaud, et la jauge ne la voyait
// pas alors que le jeu la paie tant que le code ne l'est pas. Les nombres en boîte (16 octets) ne comptent pas (jauge-alloc.ts).
import { afterAll, describe, expect, it } from 'vitest';
const v8 = await import(/* @vite-ignore */ 'node:v8' as string) as { setFlagsFromString(drapeau: string): void };
import { ARC, nouveauGrimpeur, ouGrimpe, VOIES } from '@shared/arc';
import { objets } from './jauge-alloc';
import { epouser, nouvelEpouse } from '../src/jeu/arc-pierre';

v8.setFlagsFromString('--no-turbofan'); v8.setFlagsFromString('--no-maglev');
afterAll(() => { v8.setFlagsFromString('--turbofan'); });

describe('T1430 : la pierre épousée sans rien créer', () => {
  it('changement de prise sur un groupe sculpté : aucune fermeture, aucun itérateur', () => {
    const voie = VOIES.findIndex(v => v.groupe >= 0), P = VOIES[voie].prises, o = nouvelEpouse(), g = nouveauGrimpeur(voie, ARC.x, ARC.y);
    // les prises de main de la hauteur du groupe : deux de suite, jamais la même paire d'un appel à l'autre
    const hautes = P.map((p, i) => i).filter(i => P[i].genre !== 'rebord' && P[i].z > ARC.socleH + 1 && P[i].z < 17); let n = 0;
    const f = (): void => { const i = n++ % (hautes.length - 1); g.geste = 'main'; g.de = hautes[i]; g.vers = hautes[i + 1]; g.k = 0.4; ouGrimpe(g, g.k, o); epouser(g, o); };
    const r = objets(f, 8, 24);
    for (const nom of ['epouser', 'tendre', 'entre', 'devantDoux', 'versPierre', 'regle', 'surface', 'surfaceMax', 'next', 'values']) expect(r.par.get(nom) ?? 0, `${nom} : ${r.ou}`).toBeLessThan(0.5);
    expect(hautes.length).toBeGreaterThan(4);
  });
});
