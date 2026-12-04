# Tech

## Platform

- Reddit Developer Platform, Devvit Web (template: Bare, devvit 0.15.x). The game runs inside a Reddit post.
- Language: TypeScript everywhere, strict.
- Build: esbuild (already configured in package.json). Two client entry points:
  - `src/client/splash.ts` — the small inline view in the feed (title card, tonight's night number, "Take your seat" button).
  - `src/client/game.ts` — the full expanded game.
- Static files (HTML, CSS, images) live in `public/`.
- Server: `src/server/server.ts` (endpoints), `src/server/db.ts` (Redis access), `src/server/index.ts` (entry). Keep using the template's patterns; do not replace them.
- Shared code between client and server: `src/shared/` (`api.ts` holds request/response types).
- Daily post: a Devvit scheduler job creates "Call the Cue — Night N" once a day. Configure it in `devvit.json`.

## Local machine limits

- The developer's Mac runs Node 22 (it cannot run Node 24). The template's `engines` says >=24; do NOT add engine-strict, and do not use Node 24-only APIs.
- Tests use Node's built-in test runner: `npm run test:unit` (files named `*.test.ts`, `node:test` + `node:assert`). Do NOT add Vitest or Jest.
- Lint/format with Biome: `npm run lint`, `npm run format`. Full check: `npm test`.

## Timing engine rules

- Use `performance.now()` for all timing. Never `Date.now()` for scoring.
- Words are scheduled from an episode timeline (ms offsets), not chained timers.
- Input: pointerdown/pointerup and Space keydown/keyup drive standby/GO. Use `event.timeStamp`.
- One-time calibration tap test measures device latency; subtract it from every call.

## Data

- Redis keys namespaced: `night:{n}:votes`, `night:{n}:scores` (sorted set), `user:{id}:progress`, `user:{id}:clues`, `user:{id}:streak`.
- Store only username, scores, progress, clue ids and vote choice.

## Quality

- No `any`. No unused exports. `npm test` must pass before every commit.
