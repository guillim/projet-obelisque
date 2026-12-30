// L'Envol dans le jeu (shared/envol.ts, decor/envol.ts) : promeneurs, voitures partagées et joueur qui se trouvent dans son emprise
// quand la nuit arrive en sont sortis par le bord le plus proche, à l'arrêt, avant que les solides n'arrivent (modèle : jeu/cube.ts).
import { horsEnvol } from '@shared/envol';
import { WALKER_R } from '@shared/walker';
import { quandLEnvolArrive } from '../decor/envol';
import { cars, peds, walker } from './monde';

const o = { x: 0, y: 0 };
quandLEnvolArrive(() => {
  for (const p of peds) if (horsEnvol(p.st.x, p.st.y, WALKER_R + 0.05, o)) { p.st.x = o.x; p.st.y = o.y; p.st.vx = p.st.vy = 0; }
  for (const c of cars) if (horsEnvol(c.s.x, c.s.y, 2.8, o)) { c.s.x = c.px = o.x; c.s.y = c.py = o.y; c.s.vx = c.s.vy = 0; }
  if (horsEnvol(walker.x, walker.y, WALKER_R + 0.05, o)) { walker.x = o.x; walker.y = o.y; walker.vx = walker.vy = 0; }
});
