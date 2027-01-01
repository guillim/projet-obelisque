// Ce que l'Assaut prend aux autres modules (T1435) : les acteurs et les sons (client/src/assaut/acteurs, sons.ts), le décor
// (client/src/assaut/decor ; tant qu'il manque, les boîtes de la carte en aplats, simples.ts). Un seul endroit à changer.
export { creerActeurs, type Acteurs } from '../../assaut/acteurs';
export { creerSons, type Sons } from '../../assaut/sons';
export { creerDecor, type Decor } from './simples';
