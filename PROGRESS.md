# Progress

**Now: waiting for Yaswanth's playtest of the first three games.** The other nine have not been started.

## Done

- [x] SPEC.md
- [x] Shared platform: lobby, QR join, full-snapshot sync, timers with pause, scoring, reconnection, saved seats and scores
- [x] Straight Face (bluffing)
- [x] Low Ink (drawing)
- [x] Quick Hands (fast reactions)
- [x] Bots to fill seats

## Test coverage per game

Every game in the registry gets the same suite with 8 simulated phones on real WebSockets.

| Check | Straight Face | Low Ink | Quick Hands |
|---|---|---|---|
| Full game, 8 phones and 3 phones | pass | pass | pass |
| Late joins, 3 growing to 8 | pass | pass | pass |
| Dropped connections and reloads | pass | pass | pass |
| Locked screens | pass | pass | pass |
| Duplicate taps, scores identical | pass | pass | pass |
| Everyone gone, then back | pass | pass | pass |
| Player removed or gone for good | pass | pass | pass |
| 10 sessions without repeats | pass | pass | generated |
| Played in real Chromium, TV and 8 phones | pass | pass | pass |

## Not tested yet

- Real phones, especially iPhone Safari, and real Wi-Fi
- Whether the games are fun, and whether the timings feel right

## Questions for the playtest

- Straight Face: is 30 seconds to argue enough? Are the lies on the dial believable?
- Low Ink: is the tank the right size? Do people stop early, or use it all?
- Quick Hands: is "Nothing alike" too hard as a finale?
- Can the TV be read from the back of the room?

## Next, after approval

Nine games by parallel subagents, one folder each. The list is in SPEC.md section 12.

- [ ] Same Second
- [ ] Fence Sitters
- [ ] Blind Bidders
- [ ] Podupu Kathalu
- [ ] Night Shift
- [ ] Raju Rani Donga Police
- [ ] Kabaddi
- [ ] Backseat Driver
- [ ] Cinema Charades
