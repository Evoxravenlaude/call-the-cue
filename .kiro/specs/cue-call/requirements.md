# Requirements: Call the Cue

## R1 Daily show

- R1.1 WHEN a new day starts (UTC) THE SYSTEM SHALL publish one new Cue Call post with that day's show.
- R1.2 THE SYSTEM SHALL give every player the same show on the same day.
- R1.3 A show SHALL contain one scene of 2 characters and exactly 6 cues.

## R2 Playing

- R2.1 THE SYSTEM SHALL display the scene word by word at the timings in the sheet.
- R2.2 Cue markers SHALL be visible in the margin before their word arrives.
- R2.3 WHEN the player presses GO (tap or Space) THE SYSTEM SHALL judge the call against the nearest upcoming or current cue.
- R2.4 Calls SHALL be judged Perfect (≤150 ms), Good (≤350 ms), otherwise Early or Late.
- R2.5 WHEN a cue passes with no call THE SYSTEM SHALL mark it Late (missed).
- R2.6 Each call SHALL trigger its stage reaction: light change, sound label, or curtain.

## R2b Immersion

- R2b.1 THE SYSTEM SHALL show a first-person booth view: desk with script, cue light and GO in the foreground, the stage through the booth window.
- R2b.2 Input SHALL be two-step: press and hold = Standby (cue light turns on, headset line "Standby <cue>"), release = GO. Releasing without a standby counts as a GO with no standby (small penalty: Good becomes the best possible grade).
- R2b.3 THE SYSTEM SHALL show a headset feed with crew replies ("LX standing by", "Sound, go").
- R2b.4 THE SYSTEM SHALL keep an audience mood meter that rises with Perfect calls and falls with late or missed ones; audience sounds and reactions follow it.
- R2b.5 Stage lighting changes SHALL tint the booth desk as well as the stage.
- R2b.6 Each show SHALL open with one situation line (e.g. "Opening night. A critic in row C.") and end with applause that matches the score.
- R2b.7 All sound SHALL be original or generated in code (Web Audio). A mute toggle SHALL be visible at all times.

## R3 Fair timing

- R3.1 On first play THE SYSTEM SHALL offer a 5-tap calibration and store the measured offset on the device.
- R3.2 Scoring SHALL subtract the calibration offset.

## R4 Results and sharing

- R4.1 THE SYSTEM SHALL show a score from 0 to 100 and a row of 6 squares.
- R4.2 THE SYSTEM SHALL offer to post the result as a comment in the format "Cue Call #N 🟩🟩🟨🟩🟥🟩 87/100".
- R4.3 THE SYSTEM SHALL save one score per user per show and show a top-10 leaderboard.
- R4.4 THE SYSTEM SHALL track a daily streak per user.

## R7 Series and story

- R7.1 THE SYSTEM SHALL load each night from `src/shared/episodes/s1nN.json` and play nights in order, one new night per day for a season of 7.
- R7.2 Before each scene THE SYSTEM SHALL show a short pre-show (desk notes and headset lines, one at a time, tap to continue), including lines chosen by the previous night's vote result.
- R7.3 Script markers `[[ID]]` SHALL attach the cue to the next word.
- R7.4 Phantom cues SHALL fire by themselves if not called within the Late window, with a static burst on the headset; calling them scores normally.
- R7.5 Decoy cues SHALL be drawn in faint pencil; calling one counts as a mistake (house mood -6) and shows a headset line "That's not ours."
- R7.6 After each scene THE SYSTEM SHALL show the post-show lines (good/bad by score, plus always) and, at 80+, add the night's clue page to the player's Prompt Book.
- R7.7 Each night SHALL end with a two-option community vote; one vote per user; tallies stored per night; the winning option shown at the start of the next night.
- R7.8 New players SHALL be able to start from Night 1 and catch up on missed nights; only the current night counts for the daily leaderboard.
- R7.9 THE SYSTEM SHALL provide a Prompt Book screen listing collected clue pages and locked ones.

## R5 Write a sheet (after the season, not for the first release)

- R5.1 A player SHALL be able to type a short scene (max 80 words), tap words to attach up to 6 cues, and preview it.
- R5.2 WHEN a sheet is saved THE SYSTEM SHALL create a playable post for it.
- R5.3 Sheets SHALL be checked for length and empty cues before saving.

## R6 Template

- R6.1 The timing, scoring and sheet logic SHALL live in `src/engine` with no Reddit or DOM imports, so a second app can reuse it unchanged.
