/* Page de charge (T1100) : Safari ne dit pas le modèle, on le choisit. Du plus récent au plus ancien ; « Autre » s'écrit. */
export const AUTRE = 'Autre';
export const MODELES: readonly string[] = [
  'iPhone Duo', 'iPhone 18 Pro Max', 'iPhone 18 Pro',
  'iPhone 17 Pro Max', 'iPhone 17 Pro', 'iPhone Air', 'iPhone 17', 'iPhone 17e',
  'iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16 Plus', 'iPhone 16', 'iPhone 16e',
  'iPhone 15 Pro Max', 'iPhone 15 Pro', 'iPhone 15 Plus', 'iPhone 15',
  'iPhone 14 Pro Max', 'iPhone 14 Pro', 'iPhone 14 Plus', 'iPhone 14',
  'iPhone SE (2022)',
  'iPhone 13 Pro Max', 'iPhone 13 Pro', 'iPhone 13', 'iPhone 13 mini',
  'iPhone 12 Pro Max', 'iPhone 12 Pro', 'iPhone 12', 'iPhone 12 mini',
  'iPhone SE (2020)', 'iPhone 11 Pro Max', 'iPhone 11 Pro', 'iPhone 11',
  'iPhone XS Max', 'iPhone XS', 'iPhone XR',
  AUTRE,
];

export const estIphone = (ua: string) => /iPhone/.test(ua);
/** Depuis iOS 26, Safari fige le numéro du système et ne dit la vérité que dans « Version/ » ; sans elle (page ouverte dans une app), on ne devine pas. */
export const iosDe = (ua: string) => (estIphone(ua) && /Version\/(\d+(?:\.\d+)*)/.exec(ua)?.[1]) || '';
