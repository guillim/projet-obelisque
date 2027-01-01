import { describe, expect, it } from 'vitest';
// @ts-expect-error : module JavaScript sans déclaration de types (tools/docs/suivant.mjs)
import { analyser, tableau, ACTIVE, IMMOBILE, AVIS_GROUPES } from '../../tools/docs/suivant.mjs';

// docs/regles/boucle.md (§10) : ce que la boucle prend ensuite, tiré de PLAN.md et des PR ouvertes.
const PLAN = `# Plan

## Waiting on the owner

| ID | What | Since |
|-|-|-|
| T1 | Mesurer sur l'iPhone | 30 déc. |

## Next (ordered)

| ID | Task | Status | Owner | Notes |
|-|-|-|-|-|
| T10 | **Visages** | review | builder-visual | Reste : avis iPhone |
| T11 | Fast-foods | doing | builder-interieur | |
| T12 | Devantures de la gare | todo | builder-devanture-simple | |
| T13 | Bassins | todo | | Owner decides |
| T14 | Cuissons hors du fil principal | todo | builder | After T12 |
| T15 | Rues de la Paix | todo | builder-visual | |
| T16 | Courcelles | blocked | | en pause |
| T17 | Compteur | todo | builder | Après T999 |

## Backlog (not ordered, not started)

| B1 | une idée |
`;
const NOW = Date.parse('2027-01-01T12:00:00Z');
const pr = (number: number, title: string, ilYa: number) => ({ number, title, headRefName: `branche-${number}`, updatedAt: new Date(NOW - ilYa).toISOString() });

describe('suivant.mjs : la tâche suivante de la boucle', () => {
  it('lit les tableaux de PLAN.md jusqu\'au titre suivant, sans le backlog', () => {
    expect(tableau(PLAN, 'Next').map((l: string[]) => l[0])).toEqual(['T10', 'T11', 'T12', 'T13', 'T14', 'T15', 'T16', 'T17']);
    expect(tableau(PLAN, 'Waiting on the owner')).toEqual([['T1', 'Mesurer sur l\'iPhone', '30 déc.']]);
  });

  it('à prendre : todo, dans l\'ordre de Next, sans PR ouverte, sans choix du propriétaire ni tâche ouverte avant elle', () => {
    const r = analyser(PLAN, [pr(500, 'T15 : rues de la Paix', 60e3)], NOW);
    expect(r.prendre.map((t: { id: string }) => t.id)).toEqual(['T12', 'T17']); // T17 : T999 n'est plus dans Next, donc fini
    expect(Object.fromEntries(r.plusTard.map((t: { id: string; pourquoi: string[] }) => [t.id, t.pourquoi]))).toEqual({
      T13: ['au propriétaire'], T14: ['après T12'], T15: ['PR #500 ouverte'] });
    expect(r.peu).toBe(true);
  });

  it('une PR touchée il y a moins de 2 h : une session y travaille ; immobile 3 jours : le dire', () => {
    expect(analyser(PLAN, [pr(501, 'T11 fast-foods', ACTIVE - 60e3)], NOW).enCours[0]).toMatchObject({ id: 'T11', actif: true, immobile: false });
    expect(analyser(PLAN, [pr(501, 'T11 fast-foods', IMMOBILE + 60e3)], NOW).enCours[0]).toMatchObject({ actif: false, immobile: true });
    expect(analyser(PLAN, [pr(502, 'T110 autre chose', 0)], NOW).enCours[0].pr).toEqual([]); // T11 n'est pas T110
  });

  it('statut inconnu ou doing sans nom : signalés ; avis iPhone regroupés à partir de AVIS_GROUPES', () => {
    const faux = PLAN.replace('| T12 | Devantures de la gare | todo |', '| T12 | Devantures de la gare | en cours |').replace('| T11 | Fast-foods | doing | builder-interieur |', '| T11 | Fast-foods | doing | |');
    expect(analyser(faux, [], NOW).fautes).toEqual(['T12 : statut « en cours »', 'T11 : doing sans nom dans Owner']);
    const avis = Array.from({ length: AVIS_GROUPES }, (_, i) => `| T${30 + i} | Vue ${i} | review | builder-visual | Reste : avis iPhone |`).join('\n');
    expect(analyser(PLAN.replace('| T11 |', `${avis}\n| T11 |`), [], NOW).avis).toBe(true);
    expect(analyser(PLAN, [], NOW).avis).toBe(false);
  });
});
