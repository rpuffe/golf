---
name: verify
description: Drive Golden Hour Golf (first-person 3D browser golf, Go server + web/) the way a player does, in headless Chromium with real clicks and mouse swings, and capture screenshots + state as proof. Use after any change to web/ or the Go server, before claiming a gameplay, multiplayer-room or leaderboard change works.
---

# Verify Golden Hour Golf

Surface: the browser game at `/` (title card, then WebGL first-person golf). Secondary: the JSON/SSE API (`/api/*`, see README "API").
Harness: `driver/golf.mjs` (Playwright, headless Chromium + SwiftShader for WebGL). All paths below are relative to the repo root.

## Launch

```sh
.claude/skills/verify/bin/serve.sh          # port 8082; or serve.sh 8083 for a second instance
```

Builds the server to `.verify-out/bin/golf-verify`, runs it with `WEB_DIR=web` (serves this checkout's `web/` from disk; edits show on reload), waits for `/healthz`. Prints `ready: http://localhost:8082/`. Scores live in memory (no `STORAGE_BUCKET`), so every launch starts empty.

Ports: 8080 is `make preflight`'s container, 8081 the browser pane's `golf` dev server (`.claude/launch.json`). Use 8082+ so all three can run at once. `serve.sh` refuses a taken port; it never reuses someone else's server.

Playwright, once per machine: `cd .claude/skills/verify/driver && npm install` (playwright 1.64.0). Or point at an existing install with `PLAYWRIGHT_DIR=<dir containing node_modules/playwright>`. The driver uses the newest cached `~/Library/Caches/ms-playwright/chromium-*` (override with `CHROMIUM=<exe>`), so a revision mismatch doesn't force a browser download.

## Doctor

```sh
.claude/skills/verify/bin/doctor.sh [port]
```

Read-only. Checks: the pid from `serve.sh` is alive, it owns the port, `/healthz` is 200, and `/` is byte-identical to this checkout's `web/index.html` (catches a stale server or one from another worktree). Run it first whenever a journey fails strangely.

## Drive

```sh
node .claude/skills/verify/driver/golf.mjs <journey> [--port 8082] [--headed]
```

| journey | what a player does | passes when |
|---|---|---|
| `tee-shot` | name, Single player, Tee off, aim with a horizontal mouse drag, pull the mouse back and flick it forward | 1 stroke counted, ball moved > 20 m and closer to the pin |
| `hole` | plays hole 1 to the cup the same way (max 12 swings), clicking through cut-scenes | hole 1 has a score and the game is on hole 2 |
| `room` | host: Multiplayer, Create a room, joins; guest (2nd browser) types the code, Join; host Starts | host lobby lists the guest; both in the same round |
| `leaderboard` | seeds one score via `POST /api/score`, then clicks Leaderboard | the seeded name is on the board |

Input is real: `page.fill/click` on `#name #soloBtn #roomBtn #roomCreate #roomCode #roomJoinBtn #play #roomStart #lbBtn`, and `page.mouse` drags on the canvas (vertical drag down then up = swing; horizontal = aim; click = skip a cut-scene). `window.golf` (main.js "automation hook") is used only to read `golf.state()` / `golf.room()` and as a read-only caddie (`golf.simulate` predicts a shot). Its setters (`place`, `jumpTo`, `swing`, `aimPin`, `skip`, `forceTheft`...) teleport past the player path: fine for exploring, never as proof.

New journey: add a function to `journeys` in `golf.mjs`, reuse `teeOff`, `waitAddress`, `aimAt`, `caddie`, `mouseSwing`, `check`, `snap`, `record`. Feature notes and gotchas: `features/README.md`.

## Evidence

Each run writes `.verify-out/runs/<UTC timestamp>-<journey>/`: numbered screenshots, `states.json` (game state at each step), `console.log` (browser console + page errors). On failure every open page is screenshotted as `NN-FAILED-<player>.png`. Exit 0 = PASS. Proof standard: cite the PASS line, the `check` lines, and a screenshot; mention any `PAGEERROR` the run reports. `.verify-out/` is git- and docker-ignored.

Never point the driver at the deployed dev/prod URL: a stored score logs `round complete:`, which fires the `round-played` alert email.

## Cleanup

```sh
.claude/skills/verify/bin/stop.sh [port]
```

Kills only the pid `serve.sh` recorded for that port. Leaves `.verify-out/runs/` (the evidence) in place; delete old runs by hand when you no longer need them.
