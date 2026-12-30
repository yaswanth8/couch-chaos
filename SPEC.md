# Couch Chaos: specification

A party game pack for one room. A laptop runs the server and shows the shared screen on a TV. Three to eight people join from their phones' browsers by scanning a QR code. Nothing to install on phones, no accounts, no internet needed once the laptop is set up.

## 1. Scope and order of work

1. Shared platform: lobby, WebSocket sync, timers, scoring, reconnection.
2. Three original games: **Straight Face** (bluffing), **Low Ink** (drawing), **Quick Hands** (fast reactions).
3. **Stop for Yaswanth's playtest.**
4. Only after approval: nine more games, built by parallel subagents, each with a distinct mechanic.

Out of scope: play over the internet, native apps, user accounts, more than one room per laptop.

## 2. Technology

| Part | Choice | Why |
|---|---|---|
| Server | Node 20.11+, TypeScript run with `tsx`, `ws` | No build step for the person hosting |
| Screens | Preact, bundled by `esbuild` when the server starts | Two small bundles, one for the TV and one for phones |
| Storage | JSON files in `data/` | Remembers used content and scores between nights |
| Fonts, QR code, sounds | All served or synthesized locally | Works with no internet |

Phones load the page over plain `http://` on a LAN address, which browsers treat as an insecure context. So the client must not use APIs that need HTTPS: wake lock, clipboard, `crypto.randomUUID`, motion sensors. **Phones will therefore lock themselves**, and the design has to survive that instead of preventing it.

## 3. Screens and roles

- **TV** (`/tv`): shared view. Can start games, skip, pause, go back to the lobby, remove a player, and change which network address the QR code uses.
- **Phone** (`/`): private view and controls. The first player is the **host** and gets the same start, skip and pause buttons. If the host is gone past the grace period, the role moves to the next connected player.

Room flow: `lobby → how to play → game → results → lobby`.

## 4. Sync

The server owns all state. Clients send actions and draw whatever view they are sent.

- Every change sends each client a **full snapshot of its own view**. There are no deltas, so a phone that reconnects is correct after one message.
- Views are built per person. A secret never goes to a phone or TV that should not show it, because anything sent can be read.
- Changes within 15 ms are combined, and a client is skipped when its view did not change.

Client to server:

| Message | Meaning |
|---|---|
| `hello {role, token?, name?}` | Join or rejoin |
| `act {id, phase, at, a}` | A game action. `id` is unique, `phase` is the phase it was made for, `at` is the tap time in server time |
| `cmd {id, c, ...}` | Room command: start, ready, skip, pause, lobby, kick, address |
| `ping {t}` | Every 2 seconds, for liveness and clock sync |
| `away` | The page was hidden or the phone was locked |

Server to client: `welcome`, `state`, `ack`, `pong`, `refused`, `replaced`.

### Duplicate taps

- Every `act` and `cmd` is resent until acknowledged, and the server remembers recent ids per player, so each takes effect **once**.
- An action made for a phase that has ended is acknowledged and dropped, so a late second tap can't land on the next question.
- A second tap with a new id is each game's job: first answer locks, or the last one replaces it. It must never score twice.

### Clock

Clients estimate the server clock from the fastest recent ping. Countdown displays use it. Tap times in reaction games use it too, so slow Wi-Fi costs a player little. The server limits a claimed tap time to at most 400 ms before the message arrived and never in the future.

## 5. Timers

One timer per phase, owned by the server. Reaching the deadline always moves the game on, so no phone can stall the room. A phase ends early when everyone who can act has acted. Pause freezes the remaining time. If every phone is gone the game pauses itself and resumes when one returns.

## 6. Connections

| Event | Behaviour |
|---|---|
| Drop, reload, or browser closed | A token in the phone's storage restores the seat, score and current screen |
| Locked screen | The phone reports `away` if it can. Otherwise it is marked away after 6 silent seconds. It reconnects as soon as the page is visible |
| Short absence | For 10 seconds the room still waits for that player. After that, phases can end early without them |
| Same player in two tabs | The newest tab wins. The older one says so and stops reconnecting |
| Lost token | Typing the same name takes back the seat if that seat is away |
| Late join | Allowed at any time up to 8 players. The game's `onJoin` decides when they start acting. They always see a useful screen |
| Ninth player | Refused with a clear message |
| TV reload | Gets the current view, nothing is lost |
| Server restart | Players, scores and used content are restored if the last save is under 6 hours old. The room returns to the lobby |

## 7. Scoring

Each game awards its own **points**. When it ends, placement converts to **party points**: 10, 7, 5, 4, 3, 2, 1, 1. Ties share the higher award, and scoring zero in a game earns zero. This keeps a high-scoring game from deciding the night and limits the cost of joining late.

## 8. The first three games

### Straight Face (bluffing)

Everyone privately gets a true, odd fact with a number in it. On a dial, each player picks the number they will tell the room: the real one or a lie. Then each claim goes on the TV in turn while its teller defends it out loud, and everyone else calls **too low**, **true**, or **too high**.

- Right call: 100. Teller: 500 × the share of callers fooled.
- Lies come from the dial, so they are always clearly wrong (never 1,665 against 1,666).
- With 3 or 4 players there are 2 rounds. With 5 or more there is 1.
- A teller who never picks tells the truth by default, so a dropped phone never leaves a hole.
- Late join: calls from the next claim on, and gets a fact to tell if at least one claim is still to come.

### Low Ink (drawing)

Everyone draws a different secret thing at once, with a small tank of ink and no eraser. Unspent ink is worth points, so the question is how early you dare to stop. Then each drawing replays on the TV and everyone picks what it is from six things with **similar outlines**, such as lighthouse, rocket, candle and lipstick.

- Right guess: 100. Artist: share of right guesses × (200 + 3 × percent of ink left). A blank page earns nothing.
- 2 rounds. Ink is measured on the server.
- Strokes stream as they are drawn, so a dropped phone keeps its drawing.
- Late join: guesses at once, draws from the next round.

### Quick Hands (fast reactions)

Every phone holds four coloured shapes. The TV flashes a card, and about half the phones hold a match. Slap it before your rivals do. Three waves change the rule:

1. **Match it:** tap the same shape and colour.
2. **Read it:** the TV writes "blue star" in the wrong colour ink. Tap what it says.
3. **Nothing alike:** tap your one tile that shares neither shape nor colour.

- Right: 100, 70, 50, 40 by speed. Wrong tile, or tapping without a match: −50, never below zero.
- 10 cards per wave. Who holds a match is dealt evenly, so luck does not decide it.
- Hands are redealt every card. Nothing repeats.
- Tiles are drawn as SVG and carry a colour name, so they look the same on every phone and don't rely on colour vision.
- Late join: dealt in on the next card.

## 9. Content without repeats

Used content is saved by id in `data/history.json`. A pick always prefers unused items, then the least recently used. "10 sessions" means 10 full plays of each game with 8 players on the same laptop.

| Game | Used per play | Needed for 10 | Supply |
|---|---|---|---|
| Straight Face | 8 (12 at most, if a 4-player game fills up) | 80 | 120 or more facts |
| Low Ink | 16 | 160 | 84 or more outline sets. Answers never repeat. A set can return once with a different answer |
| Quick Hands | generated | none | unlimited |

## 10. Adding a game

A game is one folder, `src/games/<id>/`, with `server.ts`, `phone.tsx`, `tv.tsx`, optional `content.ts`, and `bot.ts`. The registries `server.ts`, `phone.ts`, `tv.ts` and `bots.ts` in `src/games/` each get one line. The interface is in `src/server/game.ts`. Any registered game gets the shared test suite automatically.

## 11. Tests

`npm test` runs a real server and eight simulated phones over real WebSockets, using the same connection code as the browser, with a controlled clock. For **every** registered game:

- a full game with 8 phones, and one with 3
- late joins during play
- dropped connections, including during an action
- locked screens: the socket stays open but the phone goes silent
- duplicate taps: every action sent twice with the same id and once with a new id. The scores must equal a run without duplicates
- everyone gone, then back
- 10 sessions without repeated content

`npm run test:browser` plays all three games in real Chromium with a TV and 8 phone-sized pages.

## 12. The next nine (list agreed, not started, waiting for the playtest)

| Working name | Distinct mechanic |
|---|---|
| Same Second | Cooperative timing: tap together without speaking |
| Fence Sitters | Predict how the room will split, then vote |
| Blind Bidders | Sealed-bid auction with private values |
| Podupu Kathalu | Telugu riddles: buzz early for more points, or wait for another clue and earn less |
| Night Shift | Memory: what changed in the room while the lights were out |
| Raju Rani Donga Police | Hidden roles: the Police must name the Donga while everyone acts innocent |
| Kabaddi | Push your luck: hold your breath button to raid for longer, or get caught and lose it all |
| Backseat Driver | One sees the map, the others each control one direction |
| Cinema Charades | Acting: mime a Telugu or Hindi movie title, guesses come in on phones |

Telugu words appear in English letters with Telugu script beside them, plus the meaning, so everyone can play. Yaswanth checks the riddles and movie titles before they ship. The Telugu font must be bundled, because the pack works offline.
