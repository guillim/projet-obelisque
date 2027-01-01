import type { Match } from '@shared/match-types';

let m: Match | null = null;
export const enMatch = () => m !== null, leMatch = () => m;
export const fixerMatch = (v: Match | null) => { m = v; };
