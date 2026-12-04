# Structure (matches the Devvit Bare template)

```
devvit.json              # app config: post entry points, scheduler job, permissions
public/                  # HTML, CSS, images for splash and game
src/
  client/
    splash.ts            # inline feed view (template file — extend it)
    game.ts              # expanded game entry (template file — extend it)
    fetch.ts             # template helper for calling the server
    booth/               # NEW: booth view, stage window, desk, headset feed, mood meter
    audio/               # NEW: Web Audio synth for house murmur, hum, cue sounds, applause
    story/               # NEW: pre-show, post-show, clue page, prompt book, vote screens
  server/
    server.ts            # endpoints (template file — extend it)
    db.ts                # Redis helpers (template file — extend it)
    index.ts             # entry (leave as is)
    scheduler.ts         # NEW: daily "Night N" post job
  shared/
    api.ts               # request/response types (template file — extend it)
    engine/              # NEW: episode types, [[ID]] parser, timeline, judging, totals
    engine/*.test.ts     # node:test unit tests
    episodes/            # Season One story content (s1n1.json …). Imported by esbuild as JSON.
```

- `src/shared/engine` is pure logic: no DOM, no Devvit imports, no `window`/`document`.
- Story text lives only in `src/shared/episodes/*.json`. Code never hard-codes story text.
- One concern per file, roughly under 200 lines.
- Do not restructure or rename the template's existing files.
