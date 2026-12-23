// Câlin (T33b, ami T22 ; règles dans shared/proto.ts et calins.ts).
import { body } from '../monde';
import { mode } from '../voiture';
import { endHug, hug, hugged, hugPair, lulled, onHug, posing, hugCd } from '../calins';
import { nearPlayer } from '../etat';
import { HUG_DIST, HUG_GESTURE_S, HUG_NEAR, HUG_SIDE, hugApart, hugNear } from '@shared/hug';
import { action } from '../actions';

action({
  boutons: [{ id: 'hug', evt: 'click', fait: hug }],
  hud: now => {
    body.classList.toggle('canhug', mode === 'foot' && nearPlayer !== -1 && !lulled() && now >= hugCd && (hugged.get(nearPlayer) ?? 0) < now);
  },
  crochets: {
    hugPair,
    posing,
    endHug,
    hug,
    onHug,
    nearPlayer: () => nearPlayer,
    lulled,
    hugged,
    hugRegle: { HUG_DIST, HUG_GESTURE_S, HUG_NEAR, HUG_SIDE, hugApart, hugNear },
  },
});
