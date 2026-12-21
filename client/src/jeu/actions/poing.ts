// Coup de poing (T44 : cinq variantes enchaînées ; règles dans shared/punch.ts et coups.ts).
import { net } from '../../net';
import { meBody } from '../monde';
import { lulled } from '../calins';
import { acts, punch, punchBtn } from '../coups';
import { action } from '../actions';
import { keyPunch } from '../../input';
import { canPunch } from '@shared/actor';

action({
  boutons: [{ id: 'punch', evt: 'pointerdown', fait: () => punch() }],
  touche: keyPunch,
  fait: () => punch(),
  hud: () => {
    punchBtn.classList.toggle('cd', !canPunch(meBody) || lulled());
  },
  crochets: {
    punch,
    myAct: () => acts.get(net.id)?.[0] ?? -1,
    punchReady: () => meBody.pcd <= 0,
  },
});
