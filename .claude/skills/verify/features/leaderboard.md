# Leaderboard

## Sub-features
- Today and All-time boards (`GET /api/leaderboard` -> `{today, allTime}`).
- Scores stored by `POST /api/score {name, strokes}` at round end (9..200 strokes accepted).

## How to get to it (user POV)
Title card, "Leaderboard" link; the end-of-round screen also shows it.

## Driving it with golf.mjs
`leaderboard` seeds one score through `POST /api/score` (the endpoint the end screen calls), clicks `#lbBtn`, and checks the name renders.

## Gotchas
- Seeding skips playing a round; the end-screen submit path itself is unverified until a full-round journey exists.
- Each stored score logs `round complete:`, which the manifest alerts on in deployed envs. Local only.
