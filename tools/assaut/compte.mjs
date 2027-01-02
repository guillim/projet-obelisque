// Décor de l'Assaut (T1433) : triangles par modèle (× poses) et par bloc, sans rien cuire.
import { construire } from './scene.mjs';
import { BLOCS, decouper } from './blocs.mjs';
const S = construire(), n = new Map(); for (const p of S.poses) { const k = p.m.nom.replace(/[:\d].*$/, ''), a = n.get(k) ?? [0, 0]; a[0]++; a[1] += p.m.i.length / 3; n.set(k, a); }
console.log([...n].sort((a, b) => b[1][1] - a[1][1]).slice(0, 34).map(([k, a]) => `${k} ×${a[0]} ${a[1]}`).join(' | '));
