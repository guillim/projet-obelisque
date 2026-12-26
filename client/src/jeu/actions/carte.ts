// Carte (T471) : son bouton est dans index.html, à côté des émoticônes, et câblé par jeu/carte.ts ; ici, la touche M et les crochets.
import { basculerCarte, etatCarte } from '../carte';
import { action } from '../actions';

action({ touches: ['KeyM'], fait: basculerCarte, crochets: { carte: etatCarte, basculerCarte } });
