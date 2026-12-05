# Feature map

One file per player-facing feature: what it is, how a player reaches it, how `driver/golf.mjs` drives it, gotchas. When a journey can't cover a sub-feature, say so in that file rather than weakening the journey.

| feature | file | journey |
|---|---|---|
| Solo round: tee off, aim, swing, hole out | [solo-round.md](solo-round.md) | `tee-shot`, `hole` |
| Multiplayer rooms | [rooms.md](rooms.md) | `room` |
| Leaderboard | [leaderboard.md](leaderboard.md) | `leaderboard` |
| Goose and Old Tom interruptions | [interruptions.md](interruptions.md) | none yet (seen during `hole`) |
