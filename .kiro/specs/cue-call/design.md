# Design: Cue Call

## Overview

Three layers. The engine knows nothing about Reddit or the screen. The client draws and listens. The server stores and schedules.

## Episode format

Episodes replace sheets: see `src/shared/episodes/README.md` and `src/shared/episodes/s1n1.json`. Cues are attached with `[[ID]]` markers in the script lines. The older sheet format below is kept only for the later writer mode.

## Sheet format (later writer mode)

```json
{
  "id": "2026-12-04",
  "title": "The Last Bus",
  "characters": ["MAE", "JONAH"],
  "lines": [
    {"who": "MAE", "words": ["You", "missed", "it", "again."], "pace": 1.0}
  ],
  "cues": [
    {
      "id": "LX1",
      "type": "light",
      "lineIndex": 0,
      "wordIndex": 3,
      "label": "Lights fade"
    }
  ]
}
```

## Engine

- `buildTimeline(sheet)`: returns every word with `atMs`. Base pace 330 ms per word, adjusted by word length and the line's `pace`, plus a 600 ms pause between lines.
- `judge(callMs, cueMs, offsetMs)`: returns `{ grade, deltaMs }`.
- `total(grades)`: Perfect 100%, Good 60%, Early/Late 0% of each cue's share; rounded to a whole number.
- `sheetForDate(date, sheets)`: picks the daily sheet by days since launch, so every player gets the same one.

## Client

- A single `requestAnimationFrame` loop reads the elapsed time and shows the current word.
- Input events are timestamped with `event.timeStamp` and handed straight to the engine.

## Booth view and sound

- Layout: stage window fills the top 60% of the post; desk strip below with script (left), headset feed (right), cue light and GO (centre).
- Standby/GO is a pointer state machine: idle → standby (pointerdown, cue light on) → go (pointerup). Space key mirrors it (keydown/keyup).
- Audio: Web Audio API only. House murmur = filtered noise; hum = low sine; cue sounds synthesised (door slam = noise burst + low thump, bell = decaying sines). Applause = layered noise bursts scaled by score.
- Mood meter: 0–100, starts at 60. Perfect +8, Good +3, Early -6, Late or missed -10.

## Server (Devvit)

- Scheduler job, daily: creates the post for `sheetForDate(today)`.
- Endpoints: `GET /show`, `POST /score`, `GET /leaderboard`, `POST /sheet`.
- Redis: sorted set per post for scores; hash per user for streaks.

## Second app from the same template

The engine is reused unchanged by a second, separate app (for example, a cue-calling trainer for drama students). This proves the template works outside Reddit.
