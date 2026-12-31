// La structure de la base du leaderboard, et rien d'autre (T728) : ce fichier ne change qu'avec l'accord de @guillim
// (.github/CODEOWNERS). client/test/garde-base.mjs refuse toute définition de structure ailleurs. Détails : docs/domaines/livraison.md.
export const TABLES = `
create table if not exists leaderboard (id bigserial primary key, epreuve text not null, pseudo text not null, cle text not null,
  secondes double precision not null, cree_le timestamptz not null default now(), annule boolean not null default false,
  trace text not null, version text not null default '');
create table if not exists pseudos (cle text primary key, pseudo text not null, empreinte text not null, code text not null,
  cree_le timestamptz not null default now());
alter table leaderboard add column if not exists empreinte text not null default '';
create index if not exists leaderboard_empreinte on leaderboard (empreinte);
create table if not exists stats_jours (jour date primary key, nouveaux integer not null default 0, revenus integer not null default 0,
  repasses integer not null default 0, solo integer not null default 0, multi integer not null default 0, secondes bigint not null default 0);`;
