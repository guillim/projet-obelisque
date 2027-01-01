// T1296 : empreintes (sha1, dix premiers signes) des atlas de façade salis publiés, au seul endroit où elles sont écrites. Relues à l'œil : une autre image est refusée tant qu'on ne l'a pas regardée.
import { createHash } from 'node:crypto';

export const empreinte = tex => createHash('sha1').update(tex.data).digest('hex').slice(0, 10);
const BOULEVARD = { facade: '7bbfec5246' }, RUE = { facade: '2ed3b6c9bd' };
export const SALIS = { haussmann: { ...RUE, magasins: '7b90bb479e' }, opera: { facade: '04f9e3c0a8', magasins: 'f287998b34' }, garnier: BOULEVARD, fayette: BOULEVARD,
  capucines: BOULEVARD, montmartre: BOULEVARD, peletier: RUE, maubeuge1: RUE, maubeuge2: RUE, maubeuge3: RUE, maubeuge4: RUE,
  tronchet: { facade: 'b273e42717', magasins: 'a70d44863c' }, vignon: { facade: '0d2d6b3a44' }, mathurins: BOULEVARD,
  havre: { ...RUE, magasins: 'd040b8caf1' }, augustin: { facade: 'cd823cac93', magasins: 'a62c2b3b3d' },
  bourbon: BOULEVARD, notredame: { facade: '7cf5713010' },
  amsterdam: { facade: 'f6e7eda6b1' }, pepiniere: RUE,
  georgev: { facade: '1444200407' }, etoile: RUE,       // T1396 : l'image du boulevard moins les rangées 1280 à 1568 (`otees`), que plus aucun mur ne lisait
  clichy: { facade: 'f6e7eda6b1' }, batignolles: BOULEVARD, villiers: BOULEVARD, monceau: BOULEVARD };
