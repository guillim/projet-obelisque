// Ce que l'allure du voiturier (T860b) calcule sans rendu : où est son chapeau, et ce que son doigt a ramassé.
import { G } from '@shared/comportements/caracteres/textes';
import { sm } from './coutures';

/** Part du chemin du chapeau de la tête (0) à la main sur le cœur (1) ; revenu avant la fin du geste (4 s). */
export const chapeauEnMain = (geste: number, tg: number): number => geste === G.CHAPEAU ? sm(0.45, 1.1, tg) * (1 - sm(3.1, 3.75, tg)) : 0;
/** La poussière au bout du gant : prise sur la tôle, partie au mouchoir. */
export const auDoigt = (geste: number, tg: number): boolean => geste === G.DOIGT_GANT ? tg > 0.7 : geste === G.MOUCHOIR && tg < 1.4;
