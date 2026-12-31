// T744 : mon joueur n'avance que par ses jambes, en marchant ou en courant. Faux dès que quelque chose l'emporte : voiture, engin (trottinette,
// vélo, scooter, rosalie…), ballons, manège ou traîneau, chute. Les devantures en haute définition chargent alors à toute allure (zones.ts).
import { flying } from '@shared/balloon';
import { enManege } from './foire';
import { meBody } from './monde';
import { enTrott } from './trottinette';
import { mode } from './voiture';

export const surMesJambes = (): boolean => mode === 'foot' && !enTrott() && enManege() < 0 && !flying(meBody.fly) && meBody.down <= 0;
