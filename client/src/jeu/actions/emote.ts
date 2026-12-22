// Émoticônes (T23) : la roue est construite par emoticones.ts ; ici, seulement les crochets de test.
import { nowMs } from '../etat';
import { emo, emote, emoWheel } from '../emoticones';
import { action } from '../actions';

action({
  crochets: {
    emote,
    emo,
    emoWheel,
    emotes: () => emo.live(nowMs),
  },
});
