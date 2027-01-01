import { it } from 'vitest'; import * as L from '@shared/levriers';
it('g', () => { const p = { x: 0, y: 0, h: 0 }, l: string[] = []; for (let s = 10; s < 180; s += 6) { L.surPiste(s, 7.35, p); l.push(`${s}: ${p.x.toFixed(1)} ${p.y.toFixed(1)}`); } console.log(L.TOUR, L.BOITES, l.join(' | ')); });
