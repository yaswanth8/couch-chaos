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

See [docs/ADDING_A_GAME.md](docs/ADDING_A_GAME.md). A game is one folder, `src/games/<id>/`, with `server.ts`, `phone.tsx`, `tv.tsx`, optional `content.ts`, and `bot.ts`. The registries `server.ts`, `phone.ts`, `tv.ts` and `bots.ts` in `src/games/` each get one line. The interface is in `src/server/game.ts`. Any registered game gets the shared test suite automatically.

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

## 12. The other nine games

Agreed with Yaswanth on 2026-12-29. Each has its own mechanic. The builder may adjust numbers, not the core idea.

### Same Second (`same-second`): shared timing without speaking

Everyone tries to tap at the same instant, in silence. Each round the TV sets up a moment and then hides it: a countdown that vanishes at 4, a ball that rolls behind a wall, a kettle that will whistle, "when it feels like 9 seconds". Your phone has one giant button.

- 8 rounds. The middle tap time is the target. Points by closeness to it: up to 100. When everyone lands within half a second the whole room gets a bonus of 50.
- The reveal is a timeline on the TV with every cushion at its moment.
- One tap per round, the first locks. The phone shows nothing that helps.
- Setups are generated from at least 10 different kinds, with varied timing.

### Fence Sitters (`fence-sitters`): predict the split

The TV asks a two-sided question, such as "Would you rather always be 10 minutes late, or 20 minutes early?". First pick your own side in secret. Then predict how many people in the room picked the left side.

- 8 questions. Exact prediction 100, off by one 40. Being the only person on a side earns 50.
- Reveal: cushions sit on either side of a fence.
- Supply: 100 or more questions, funny and safe for family, about habits, food and small dilemmas. Some should suit an Indian American household.

### Blind Bidders (`blind-bidders`): sealed-bid auction

Odd lots go under the hammer, such as "a haunted pressure cooker". Each person has a private taste: every lot carries two of six traits, and your phone shows what each trait is worth to you. Everyone bids in secret from the same starting purse of 100 coins. The highest bid wins and pays.

- 10 lots. Final score: 5 × value won, plus 1 per coin left. A tie goes to the tied bidder with more coins left, then to whoever bid first.
- Going broke early is the risk, so bidding low must sometimes win. The TV shows everyone's coins and each lot's bids after it closes.
- Late join: gets coins in proportion to the lots left.
- Supply: 110 or more lots with a drawn or typographic look (no emoji).

### Night Shift (`night-shift`): spot what changed

The TV shows a small room full of drawn objects. Lights out for a moment, and when they come back something has changed: an object moved, swapped, changed colour, turned, vanished or appeared. Tap which object it was on your phone.

- 8 rounds that get harder: more objects, less time, and two changes in the last rounds. Points for being right, more for speed.
- The phone offers names and drawings of 6 objects. Objects are SVG, at least 30 kinds. Rooms are generated.
- The change must never appear in a phone's view before the reveal.

### Backseat Driver (`backseat-driver`): split control

One car, one map. The navigator sees the whole map on their phone. The TV shows only the few squares around the car. Everyone else controls one or two directions only. The navigator shouts, the drivers press.

- Each person navigates once with 5 or more players, twice with 3 or 4. About 40 seconds a trip on a generated grid with parcels, potholes and a way home.
- Whoever makes the move onto a parcel gets 50. A pothole costs that driver 20. The navigator gets half of what the drivers earn, and everyone gets 40 for getting home.
- Each move names the step it applies to, so a double tap never drives twice. If a driver's phone drops, their direction goes to someone else at once.
- The navigator earns only from moves made while their phone is connected, and only people whose phones are present get the 40 for getting home. If the navigator drops, the TV shows the map.

### Podupu Kathalu (`podupu-kathalu`): Telugu riddles

A riddle appears in Telugu script, in English letters, and with its meaning. Pick from six answers. Answer on the first clue for 300, or wait: a second clue (200) and a third (100) follow. One answer only, and a wrong one is locked in.

- Small phones leave out the English-letters line on long riddles. The TV always shows it.
- 8 riddles. Nobody sees who is right until the end of each riddle.
- Supply: 84 or more riddles. Traditional ones where known, otherwise new ones in the same style, and each is marked `traditional` or `new`. No doubtful claims of tradition. Yaswanth checks them before a party.

### Raju Rani Donga Police (`raju-rani`): hidden roles

The paper-chit game. Each round phones secretly deal Raju (king), Rani (queen), Police and Donga (thief), with Mantri (minister), Bhatudu (soldier) and commoners such as the cook and the gardener for bigger groups. With 3 people: Raju, Police, Donga. Police and Raju are revealed. Something royal has been stolen, and the Police must name the Donga.

- Every suspect publicly claims a role on their phone. The innocent may tell the truth. The Donga has to lie.
- The TV then gives true tells worked out from how phones behaved and where people sit, such as "The Donga claimed faster than most" or "The Donga sits next to Rani". Suspects talk. The Police accuses, and everyone else secretly bets on the Donga too.
- Points, after the traditional chits: Raju 100, Rani 80, Mantri 60, Bhatudu 40, others 30. Police 100 if right. If wrong, the Donga takes the Police's 100. A right bet earns 30, and the Donga can bet but earns nothing for it.
- 8 rounds (6 with 3 players). Police and Donga turns are shared evenly.
- Supply: 84 or more thefts, such as "the royal mango pickle".

### Kabaddi (`kabaddi`): push your luck

One raider at a time holds a button to keep the "kabaddi, kabaddi" breath going. Points climb faster the longer they hold. Letting go banks them. Defenders each get one tackle per raid: when two land close together (three with 5 or more defenders) while the raider is still in, the raider is caught, loses the lot, and the tacklers share it. A tackle alone just wastes your chance and gives the raider a bonus.

- The breath also runs out at a hidden moment. The TV shows a mat, the raider and the growing breath, and warns by look, not by number.
- Everyone raids twice with 5 or more players, three times with 3 or 4, and the last round counts double. About 15 seconds a raid.
- If the raider's phone drops, they let go at that moment and keep the points.
- Raids are generated: breath length and pace vary.

### Cinema Charades (`cinema-charades`): acting

One person gets a Telugu or Hindi movie title on their phone and acts it out, with no words or sounds. Everyone else types, and picks the title from matches as they type, so spelling never matters.

- One turn each, 75 seconds. Guessers: 100, 80, 60, then 40 by order. Actor: 40 for each correct guess, plus a bonus for speed. A turn ends when everyone has it.
- A wrong guess costs 3 seconds of waiting.
- Five seconds to get ready before each turn. Someone away at their turn is passed over, and acts later if they come back in time.
- With 8 players who use the whole clock every time, a game takes up to 12 minutes. Most turns end early.
- The TV shows the clock, the language, the number of words, and who has it. Never the title.
- The full list of titles may be on phones. Which one is being acted must not be.
- Supply: 130 or more real, well-known films, mostly Telugu, each with Telugu or Hindi script. With 3 or 4 players everyone acts twice.

Telugu words appear in English letters with Telugu script beside them, plus the meaning, so everyone can play. The Telugu font is bundled, because the pack works offline.
