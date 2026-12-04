# Episodes

One JSON file per night. The engine reads these; no code changes are needed to add a night.

Script markers: write `[[CUEID]]` directly before the trigger word. The cue fires on that word.
Cue flags: `phantom: true` fires by itself if not called (calling it still scores). `decoy: true` is drawn in faint pencil and must NOT be called (calling it counts as a mistake).
Light cues carry a `state` (stage look); sound cues carry an `sfx` name for the Web Audio synth.
`preShowByVote` picks lines from the previous night's winning vote option.
