// T744 : le moteur garde les échecs d'une devanture ou d'un métier pour toute la partie. Un essai qui en provoque les oublie ensuite ici : la règle
// de pres.ts est suivie, et ce qu'elle a reçu est remis à neuf. À poser avec `vi.mock('../src/zones/pres', …)`.
let recus = [], menage = null;
export const suivre = m => ({ ...m,
  reglerPres: (...a) => { recus = [...a[0], ...a[4] ?? []]; m.reglerPres(...a); },
  menageNeuf: () => (menage = m.menageNeuf()) });
export const oublierEchecs = () => { for (const r of recus) { r.echecs = r.attente = 0; r.absente = false; } if (menage) Object.assign(menage, { peine: 0, calme: 0, depuis: 0, cede: false, treve: 60 }); };
