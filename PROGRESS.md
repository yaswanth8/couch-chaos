# Progress

**Now: all 12 games are built. Waiting for Yaswanth's playtest on real phones.**

## Done

- [x] SPEC.md
- [x] Shared platform: lobby, QR join, full-snapshot sync, timers with pause, scoring, reconnection, saved seats and scores
- [x] First three games: Straight Face, Low Ink, Quick Hands
- [x] Nine more, built by parallel subagents, one folder each
- [x] Bots that can play every game
- [x] Lobby that shows all 12 games on the TV and on a small phone

## Test coverage per game

Every game in the registry gets the same suite with 8 simulated phones on real WebSockets: a full game with 8 and with 3 phones, late joins from 3 to 8, dropped connections and reloads, locked screens, duplicate taps with identical scores, everyone leaving and coming back, and a player removed for good. "Generated" means rounds are made fresh each time, so there is no list to run out.

| Game | Shared suite | 10 sessions without repeats | Real Chromium, TV and 8 phones |
|---|---|---|---|
| Straight Face | pass | pass | pass |
| Low Ink | pass | pass | pass |
| Quick Hands | pass | generated | pass |
| Raju Rani Donga Police | pass | pass | pass |
| Cinema Charades | pass | pass | pass |
| Kabaddi | pass | no content to repeat | pass |
| Podupu Kathalu | pass | pass | pass |
| Fence Sitters | pass | pass | pass |
| Blind Bidders | pass | pass | pass |
| Night Shift | pass | generated | pass |
| Same Second | pass | pass | pass |
| Backseat Driver | pass | generated, 5,000 maps checked | pass |

## Not tested yet

- Real phones, especially iPhone Safari, and real Wi-Fi
- Whether the games are fun, and whether the timings feel right

## To check by a person

- `docs/review/podupu-kathalu.md`: Telugu wording. Many traditional riddles were only partly visible in the source and were completed from the version commonly told.
- `docs/review/cinema-charades.md`: film titles. 29 of 160 were not confirmed in a source, and no source was used for the script or the meanings.
- Raju Rani Donga Police: the Telugu spelling of the role names.
- Straight Face: the facts were written from general knowledge, not checked one by one.

## Questions for the playtest

- Straight Face: is 30 seconds to argue enough? Are the lies on the dial believable?
- Low Ink: is the tank the right size? Do people stop early, or use it all?
- Quick Hands: is "Nothing alike" too hard as a finale?
- Cinema Charades: are four suggestions visible above the keyboard on your phones?
- Backseat Driver: is 40 seconds a trip too frantic?
- Kabaddi: does raiding feel worth the risk against a full team?
- Can the TV be read from the back of the room?
