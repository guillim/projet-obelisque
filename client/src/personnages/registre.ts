// Registre des couches de pose (T59b). Ajouter une pose (escalade, T56…) : un fichier dans ce dossier qui exporte une
// FabriqueCouche (couche.ts), et une ligne ici. L'ordre d'exécution vient de ORDRE (couche.ts), pas de cette liste ; à ordre égal,
// les étapes jouent dans l'ordre de cette liste.
import type { FabriqueCouche } from './couche';
import { cap } from './cap';
import { locomotion } from './locomotion';
import { pieds } from './pieds';
import { aplomb } from './aplomb';
import { freinage } from './freinage';
import { chute } from './chute';
import { gestes } from './gestes';
import { plaquage } from './plaquage';
import { calin } from './calin';
import { selfie } from './selfie';
import { sol } from './sol';
import { batte } from './batte';
import { assis } from './assis';
import { glisse } from './glisse';
import { skieur } from './skieur';
import { grimpeur } from './grimpeur';
import { ballon } from './ballon';
import { visage } from './visage';
import { raccord } from './raccord';
import { emote } from './emote';
import { reaction } from './reaction';
import { empoignade } from './empoignade';
import { regard } from './regard';
import { escalade } from './escalade';
import { telephone } from './telephone';
import { caractere } from './caractere';
import { attitude } from './attitudes';
import { crepe } from './crepe';
import { poing } from './poing';
import { selle } from './selle';
import { trottinette } from './trottinette';
import { menottes } from './menottes';
import { mouvements } from './mouvements';
import { choix } from './choix';

export const COUCHES: FabriqueCouche[] = [
  locomotion,
  cap,
  pieds,
  aplomb, freinage,
  chute,
  gestes,
  plaquage,
  calin,
  selfie,
  glisse,
  skieur,
  grimpeur,
  assis,
  telephone,
  caractere,
  attitude,
  crepe,
  emote, reaction, empoignade,
  regard,
  batte,
  sol,
  ballon,
  visage,
  raccord,
  escalade,
  poing,
  trottinette, selle,
  menottes,
  mouvements, choix,
];
