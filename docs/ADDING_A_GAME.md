# Adding a game

Read these first: `src/server/game.ts` (the contract), `src/games/straight-face/` (a complete example), `src/games/quick-hands/` (timing), `src/client/ui.tsx` (shared pieces), `tests/sim.ts` and `tests/every-game.test.ts`.

## Files

| File | What |
|---|---|
| `src/games/<id>/server.ts` | Rules. Exports the `GameModule` and a `<Name>View` type |
| `src/games/<id>/phone.tsx`, `tv.tsx` | Screens. Use `import type` for anything from `server.ts`, so answers never reach a phone |
| `src/games/<id>/style.css` | Imported by both screens. Sets the wall colours under `[data-game='<id>']` and styles only classes that start with the game's prefix. Rules that differ by screen start with `html.tv` or `html.phone` |
| `src/games/<id>/content.ts` | Content with stable ids, if any |
| `src/games/<id>/bot.ts` | A simulated player |
| `tests/<id>.test.ts` | Rules, scoring, secrets, content |
| `tests/browser/games/<id>.ts` | Plays the game through its real screens. Default export `(d: Drive) => Promise<void>` |
| `src/games/server.ts`, `phone.ts`, `tv.ts`, `bots.ts` | One line each |

## Rules that keep a party alive

1. **Time comes from `ctx.phase`.** No timers, `Date.now` or `Math.random` in `server.ts`. Use `ctx.rng`. Anything that moves over time is worked out from the time since the phase began (`ms` in `action`), or uses short phases.
2. **Every phase ends by itself**, and early when everyone who can act has acted. Check that in `onPresence` and call it after each action. Wait only for `ctx.present(id)`.
3. **A double tap must change nothing.** The same tap can arrive again under a new id. First answer locks, or the last one replaces. When taps move something along, the action must name the state it applies to (`{k:'move', step: 12}`) and a stale one is rejected.
4. **Secrets stay out of views.** Anything sent can be read. Test every view, not the screen.
5. **Late players** get a useful screen at once and start acting as soon as is fair. `onJoin` also fires for someone who missed the start and came back.
6. **A missing player never leaves a hole.** If a turn belongs to someone who is gone, use a sensible default or skip it. Handle `onLeave` for the player whose turn it is. For anything held down, use `ctx.connected`.
7. **Validate `a`.** It is untrusted JSON.
8. **Content** goes through `ctx.history` so nothing repeats in 10 sessions with 8 players. Ids must not depend on order.
9. A play lasts 4 to 10 minutes with 8 players, and everyone acts in nearly every phase.

## Look

Each game repaints the wall with its own colours, and everything else stays the same family: flat colour, Bagel for big words, Familjen for the rest, players as cushions, one yellow or dark `--key` colour for the main action. Text on a colour needs a contrast of 4.5 to 1. On the TV, 1rem is 1% of the screen and nothing is smaller than 1.15rem. Phones must fit 360 × 640 without scrolling during play, with touch targets of at least 44px. No emoji (they differ per phone): draw SVG. No small caps labels, no gradients, no card shadows. Words are plain, short and friendly. Never rely on colour alone.

Phones are on plain http, so no wake lock, clipboard, `crypto.randomUUID` or motion sensors. No network requests.

## Checks

```
npm run typecheck
TEST_GAME=<id> node --import tsx --test tests/every-game.test.ts tests/<id>.test.ts
LIMIT_S=110 npm run -s test:browser -- /tmp/shots/<id> <id>     # then look at the screenshots
```
