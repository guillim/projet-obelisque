# Working with the owner, and the orchestrator

Sections 8 and 9 of the project memory (cited as `CLAUDE.md` §8, §9). Read before briefing, orchestrating or answering the owner. Builders: your part is "Worktrees and branches" and "IDs"; the rest of your procedure is in your agent file.

## 8. How to work with the owner

Owner: Guillim (GitHub `guillim`). He tests on his own iPhone and gives feedback in short messages, French or English.

- He wants long autonomous stretches of work, not questions. If a choice truly changes the outcome, ask one A/B question; otherwise pick the sensible default and say so in one line.
- Replies are read on a phone: lead with the result, keep it short.
- Be honest: say what is not photoreal, what is untested, what is blocked.
- Leave no abandoned code or infrastructure behind.

## 9. Working mode: one orchestrator, many short-lived workers

The main session is an **orchestrator**. It keeps its own context small: a long session that reads code and build output fills up and then forgets the project's reasons.

**What the orchestrator does**

- **It does not implement.** No editing source files, no running builds, bakes or test suites, no reading large files or tool output in the main context. Its tools are `CLAUDE.md`, `PLAN.md`, short git commands, and subagents. Exception: a change of a few lines to a document, or a one-line answer to the owner.
- **It delegates every task** to a `builder` subagent (`.claude/agents/builder.md`), one task ID from `PLAN.md` per subagent. Independent tasks run in parallel; tasks touching the same files run one after another. A wide search where only the conclusion matters goes to the built-in `Explore` agent.
- **It owns three things itself:** talking with the owner, ordering `PLAN.md`, and the final publish and push.
- **Model, task size, waiting, compacting:** `docs/lieux/modeles.md`, before a brief.
- New session: read `CLAUDE.md`, `PLAN.md`, check "Waiting on the owner", then take the first `todo` task in "Next" and delegate it.

**Places (owner, 28 and 30 Dec; `docs/lieux/modeles.md`, skill `ajouter-un-lieu`)**

- **One PR per place**, as soon as it is ready and connected, never a whole chain. Branch `lieu-<nom>`, one agent at a time on it; neighbours in parallel.
- **On a place branch, `main` is merged once, just before the PR.** A change that rebuilds many places (names, pack format, budgets) waits until the streets of "Rues en cours" (`PLAN.md`) are merged, or goes before they are drawn.
- **A drawn place never waits**: `docs/lieux/modeles.md`, section of that name.

**Briefs**

- **Short and self-contained.** A subagent starts with no memory of the conversation. The agent files hold the standard procedure (branch, push, checks, self-check, report). A brief gives only: the task ID, the owner's words, the files to start from, the base and branch to push, what to avoid touching because of parallel work, the frame-time limit of a big visual overhaul (3b), what "done" looks like and the deliverables if unusual. If the brief needs more than that, the missing knowledge belongs in its domain file, `docs/regles/` or `PLAN.md` first.
- Never ask an agent for rendering tests without the owner's yes (§7), and say so in the brief when he gave it.
- **IDs: the orchestrator gives them out (owner, 22 Dec).** Every brief names the task ID and reserves two backlog IDs for what the builder finds on the way (e.g. "backlog IDs B133, B134"); builders, reviewers and mergers never pick an ID themselves. Before reserving, look at every remote branch, not only `main`, because other contributors number tasks too: `git fetch -q origin; git grep -hoE '\b[BT][0-9]{2,3}\b' $(git branch -r | grep -v '>') -- PLAN.md PLAN-archive.md PROGRESS.md | sort -Vu`, then take the numbers after the highest one, also skipping those reserved in briefs still running. An unused reserved ID is simply lost.
- **Agents carry only the tools they use (owner, 22 Dec).** The agent files remove the connectors and the skills (`disallowedTools: mcp__*, Skill`), a list of what is removed, not of what is allowed. An agent that lacks a tool pushes its work and names it; the orchestrator, which keeps every tool, does that step itself or relaunches from the branch with the built-in `general-purpose` agent.

**Checks, reports, review**

- **Builders check themselves before handing back:** the self-check list is in the builder agent files. When a review finds a new recurring kind of finding, add it there.
- **Who runs what** (owner, 23 Dec): targeted tests for all; GitHub runs vitest, whole on `main`. Rendering tests run only after the owner's yes (§7): agents recommend them in their report, the orchestrator asks him.
- **Reports are short.** Builders answer in at most 12 lines and write the detail into `PLAN.md` and `PROGRESS.md`. The orchestrator reads the report and one or two images, not the logs.
- **Captures are never committed (T70, owner, 22 Dec).** Builders copy their evidence sheets to `<session scratchpad>/planches/<task>/`, outside their worktree, and give the paths; the reviewer reads them there and makes a missing one again with its test. That folder ends with the session: a figure or finding worth keeping is written in `PROGRESS.md`. `node test/docs.mjs` fails on any tracked capture and prints the command that removes it.
- **Fresh-eyes review, after the merge (§7); a new place: before it, once.** After a builder reports `done` on anything the owner will see, a `goldfish-reviewer` subagent (`.claude/agents/goldfish-reviewer.md`) checks it from the repo alone; say what is merged but not reviewed. Its findings go back to a builder, not into the orchestrator's hands.

**Memory**

- **The files are the memory.** A decision that is only in the conversation is lost when the thread closes. Write decisions to their domain file (to `docs/regles/` only when they apply to everyone), tasks and results to `PLAN.md`, before ending a turn.
- **Keep the start-up small:** `PLAN.md` holds open tasks only; when a task is merged, its row moves to `PLAN-archive.md` and one line goes to "Done" at the top of `PLAN-archive.md` (the log is there too). `CLAUDE.md` holds only what nobody may forget, `docs/regles/` what everyone needs at some point, `docs/domaines/` the rest; `docs.mjs` fails if `CLAUDE.md`, a file of `docs/regles/` or `PLAN.md` grows back. Agents read their row (`grep -n '^| T7 ' PLAN.md`), their domain files and their section of `PROGRESS.md`, not whole files. `PLAN.md`, `PROGRESS.md` and `PLAN-archive.md` merge as unions (`.gitattributes`).

**Worktrees and branches**

- Every agent works in its own worktree, never in the main checkout, on its own local branch name, and pushes with `git push origin HEAD:<branch>`. It never checks out, resets or `branch -f` the local integration branch or `main`: worktrees share refs, and the orchestrator's checkout would silently go stale.
- The orchestrator runs `git pull --ff-only`, checks that `git status` shows a clean tree and that `git branch --show-current` is the integration branch before each commit, and commits named files only (`git commit <files>`), never `-a`.
- **`main` moves by pull request only** (GitHub rule since 24 Dec): push the integration branch, open or update its PR, merge it once the checks are green and the owner agreed; no direct push, even where the account may bypass the rule. If `main` moved, merge it into the branch first. Never force-push `main`. The merger pushes the integration branch.
- The owner wants integrated work on `main` at least once an hour (18 Dec).
- **Two sessions at once (owner, 17 Dec).** Whichever finishes last merges the other's work into its own, fixes conflicts and keeps the best version of each part.
