# Converting a domain file that is too big (T1123)

A domain file is read in full, so it must stay short. `decor.md` went from 310,913 bytes to a short file, eleven topic files and their history (30 Dec). Same recipe for the others, one domain per task, no game code touched. `node test/docs.mjs` applies its checks as soon as `docs/domaines/<nom>/` exists.

**Result.** `docs/domaines/<nom>.md` (at most 16,000 bytes, read in full): how to read, where to write, what is in the game in one paragraph, a table "you touch → topic file" naming every topic by its full path, the rules and traps (symptom: rule) true for the whole domain, limits. `docs/domaines/<nom>/<sujet>.md` (at most 16,000 bytes each): "Rules in force", "Limits", "Files", "Checks". `docs/domaines/<nom>/histoire/<sujet>.md`: everything else, as it was, no cap, searched and never read whole.

**Steps** (tool: `tools/docs/domaine.py`; work in a scratch folder, by small slices).

1. Copy the old file aside. Choose 8 to 12 topics from the code's files, not from the old headings: a topic is what one task touches.
2. Write a plan: old line numbers → topic(s) (`tools/docs/plan-decor.txt` is the example). A mixed lot goes to each of its topics. Split first, by hand in the copy, a line that lists many files. Run `domaine.py decoupe`: it refuses a line with no topic, so nothing is lost. The text is moved, never rewritten.
3. For each topic, read its history file and write the body by hand in `corps/<sujet>.md`: title, two lines of pointers, "Rules in force" (one item per rule still true, with its T and B numbers, the constants and function names a search would use, no story and no measurement that is not a budget), "Limits". Aim at 6,000 to 10,000 bytes so that files and checks fit.
4. In doubt whether a rule still holds, look at the code (`grep` the constant). Still in doubt: it stays in the topic file. A rule replaced by a later one stays only in the history; note it in your report's list.
5. Run `domaine.py assemble`: it adds "Files" and "Checks" from the history, cut to one line each, and keeps every file name. From then on the topic files are edited by hand.
6. Write the short file last, from the bodies: only what holds across topics.
7. Run `domaine.py couverture`: every T/B number and file name of the old file must be found again; put back by hand an existing test or file that is named only in the history.
8. Fix what `node test/docs.mjs` finds, and the references elsewhere that name a section of the old file (`grep -rn '<nom>.md' docs .claude`).

**Traps met on `decor.md`.**

- The repo map takes a name only as `` `file.ts` `` with nothing before it in the backticks: a file of `shared/` that the old file named by chance (here `looping.ts`) stops being mapped once written with its folder.
- A long "Files" or "Checks" line cut short loses names: the tool appends them ("Also: …"); check the result.
- Lines of the old "What is in the game" are often already history: the short file needs one paragraph.
- Half the old text was measurements of finished tasks: they are history, except a budget still enforced by a test.
