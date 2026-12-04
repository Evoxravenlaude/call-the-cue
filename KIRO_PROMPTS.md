# Kiro CLI prompts (spend credits only here)

Run from the project root (~/cue-the-call). Check your credit balance after each one.

1. "Read .kiro/steering (including story.md and tech.md) and .kiro/specs/cue-call. Do task 1: in src/shared/engine, build the episode types and loader, the [[ID]] script parser, the timeline builder and judging (including phantom and decoy cues) with node:test tests that load src/shared/episodes/s1n1.json to s1n3.json. Run `npm run test:unit` until it passes, then `npm run lint`."
2. "Do task 2 in src/client/booth and src/client/audio, wired into src/client/game.ts: the booth view play screen, standby/GO input, headset feed, house mood meter and Web Audio sounds. Follow .kiro/steering/design.md and product.md. Update splash.ts to show tonight's night and a 'Take your seat' button. Run `npm test`."
3. "Do task 3 in src/client/story: pre-show, post-show, clue pages, Prompt Book and vote screens, driven only by the episode JSON. Run `npm test`."
4. "Do tasks 4 and 5: extend src/server/server.ts, db.ts and src/shared/api.ts for current night, progress, votes, leaderboard and streaks; add src/server/scheduler.ts and the daily job in devvit.json; add the results/share screen. Run `npm test`."
5. Bug-fix pass: "Play Night 1 to Night 3 through the code path and fix anything that breaks the requirements. Run `npm test`."

Write nights 4–7 and the README yourself, without Kiro.
