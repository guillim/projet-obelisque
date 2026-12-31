// Fichier généré par `python3 tools/lieux/lieu.py` depuis les fiches de tools/lieux/ : ne pas modifier à la main.
import type { ZoneCat } from '../zones';
import { lieu as amsterdam } from './amsterdam';
import { lieu as arts } from './arts';
import { lieu as augustin } from './augustin';
import { lieu as batignolles } from './batignolles';
import { lieu as bonnenouvelle } from './bonnenouvelle';
import { lieu as bourbon } from './bourbon';
import { lieu as butte } from './butte';
import { lieu as capucines } from './capucines';
import { lieu as cardinet } from './cardinet';
import { lieu as carree } from './carree';
import { lieu as carrousel } from './carrousel';
import { lieu as champs } from './champs';
import { lieu as clichy } from './clichy';
import { lieu as colonnade } from './colonnade';
import { lieu as courcelles } from './courcelles';
import { lieu as elysees } from './elysees';
import { lieu as esplanade } from './esplanade';
import { lieu as etoile } from './etoile';
import { lieu as fayette } from './fayette';
import { lieu as galerie } from './galerie';
import { lieu as garnier } from './garnier';
import { lieu as georgev } from './georgev';
import { lieu as haussmann } from './haussmann';
import { lieu as havre } from './havre';
import { lieu as invalides } from './invalides';
import { lieu as lazare } from './lazare';
import { lieu as louvre } from './louvre';
import { lieu as madeleine } from './madeleine';
import { lieu as malesherbes } from './malesherbes';
import { lieu as mathurins } from './mathurins';
import { lieu as maubeuge1 } from './maubeuge1';
import { lieu as maubeuge2 } from './maubeuge2';
import { lieu as maubeuge3 } from './maubeuge3';
import { lieu as maubeuge4 } from './maubeuge4';
import { lieu as monceau } from './monceau';
import { lieu as montmartre } from './montmartre';
import { lieu as notredame } from './notredame';
import { lieu as opera } from './opera';
import { lieu as orfevres } from './orfevres';
import { lieu as paix } from './paix';
import { lieu as peletier } from './peletier';
import { lieu as pepiniere } from './pepiniere';
import { lieu as poissonniere } from './poissonniere';
import { lieu as pontneuf } from './pontneuf';
import { lieu as quai } from './quai';
import { lieu as republique } from './republique';
import { lieu as rivoli } from './rivoli';
import { lieu as rohan } from './rohan';
import { lieu as rondpoint } from './rondpoint';
import { lieu as royale } from './royale';
import { lieu as saintdenis } from './saintdenis';
import { lieu as saintmartin } from './saintmartin';
import { lieu as ternes } from './ternes';
import { lieu as tronchet } from './tronchet';
import { lieu as tuileries } from './tuileries';
import { lieu as vendome } from './vendome';
import { lieu as vignon } from './vignon';
import { lieu as villiers } from './villiers';
import { lieu as wagram } from './wagram';

export const LIEUX: ZoneCat[] = [
  amsterdam,
  arts,
  augustin,
  batignolles,
  bourbon,
  butte,
  capucines,
  cardinet,
  carree,
  carrousel,
  champs,
  clichy,
  colonnade,
  courcelles,
  elysees,
  esplanade,
  etoile,
  fayette,
  galerie,
  garnier,
  georgev,
  haussmann,
  havre,
  invalides,
  lazare,
  louvre,
  madeleine,
  malesherbes,
  mathurins,
  maubeuge1,
  maubeuge2,
  maubeuge3,
  maubeuge4,
  monceau,
  montmartre,
  notredame,
  opera,
  orfevres,
  peletier,
  pepiniere,
  pontneuf,
  quai,
  rivoli,
  rohan,
  rondpoint,
  royale,
  ternes,
  tronchet,
  tuileries,
  vendome,
  vignon,
  villiers,
  wagram,
].sort((a, b) => a.rang - b.rang).map(l => l.zone);

export const HORS_JEU: ZoneCat[] = [
  bonnenouvelle,
  paix,
  poissonniere,
  republique,
  saintdenis,
  saintmartin,
].sort((a, b) => a.rang - b.rang).map(l => l.zone);
