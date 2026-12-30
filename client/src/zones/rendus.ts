// T1101 : un mur d'un lieu debout dans la rue d'un voisin, sans annexe entre eux et sans clé dans le paquet. Au décodage, ses triangles entièrement
// dans la boîte du catalogue (`rendus`) passent en fin d'indices sous la clé « voisin montré » (annexes.ts) : ôtés du dessin tant que le voisin l'est.
import type { ZoneCat } from '@shared/zones';
import { GARDE } from './annexes';
import type { MailleZone } from './paquet';

export function rendre(m: MailleZone, rendus: ZoneCat['rendus']): MailleZone {
  for (const r of rendus ?? []) {
    if (r.maille !== m.nom) continue;
    const P = m.att.position.a, I = m.idx, libre = I.length - (m.coupes ?? []).reduce((n, c) => n + 3 * c[1], 0), reste: number[] = [], part: number[] = [];
    const [x0, y0, x1, y1] = r.boite, dedans = (i: number) => P[3 * i] >= x0 && P[3 * i] <= x1 && -P[3 * i + 2] >= y0 && -P[3 * i + 2] <= y1;
    for (let k = 0; k < libre; k += 3) (dedans(I[k]) && dedans(I[k + 1]) && dedans(I[k + 2]) ? part : reste).push(I[k], I[k + 1], I[k + 2]);
    if (!part.length) continue;
    const idx = I.slice(); idx.set(reste); idx.set(part, reste.length);
    m = { ...m, idx, coupes: [[r.voisin + GARDE, part.length / 3], ...(m.coupes ?? [])] };
  }
  return m;
}
