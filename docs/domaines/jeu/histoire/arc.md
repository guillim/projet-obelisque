# Climb of the Arc: history (`jeu/arc.md`)

- **REMONTER removed (T1287, owner, 31 Dec).** The jump card offered a way back up to the terrace; it now has QUITTER only: jumping again means climbing again.
- **One resume per climb (T1292, from the review of PR 492).** A page hidden during the run-up or the fall put the jumper back at the edge every time (T1284), so switching apps replayed the jump without end after a single climb.
- **The wide field stayed (T1292, browser check).** A second hidden page during the fall stopped the game without the fade, so `filmer()`, the only place resetting the fall's +12°, never ran again: 72° on the ground instead of 60, still there 50 s later. Same path for a move by the map or the server and for DESCENDRE, which also kept the Arc camera for the next climb's entry. The reset moved to `sortie()`.
- **Figures moved out of `jeu/arc.md` (T1292, size cap).** Change from the climb camera to the terrace one: 0.18 m a frame at most, 0.54 before the slowing (T1285).
