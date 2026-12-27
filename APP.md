# App notes

Stakes: personal

App-owned: `make upgrade` never touches this file. Record what an agent
needs to know about this app that the platform contract doesn't cover:
how to run and verify it locally, gotchas, and decisions.

Golden Hour Golf: first-person 3D browser golf. Go server (`main.go`,
`hub.go`, `rooms.go`, `store.go`) serves `web/` (three.js, no build step)
plus a small JSON/SSE API. README.md has the game design and API table.

## Commands

- `WEB_DIR=web PORT=8081 go run .` — dev server serving `web/` from disk (the browser pane's `golf` config in `.claude/launch.json`).
- `go test ./...` — Go tests. They also run inside `docker build`, so `make preflight` and CI fail on them.
- `/verify` (`.claude/skills/verify/`) — drive the game like a player and capture proof. Use it before claiming a gameplay change works.
- `make preflight` — before every push.
- `node --experimental-websocket tools/look/shoot.mjs <outdir> [view ...]` — photograph fixed views (`tools/look/views.mjs`) on the real GPU. `--play` plays a shot and a putt on all nine holes, `--bench` prints what a frame costs, `--query gfx=low --size 390x844` is a phone. Needs only Node and Chrome.

## Gotchas

- Design docs go in `design/`, agent notes here. `docs/` belongs to the platform.
- The look is settled in `design/look.md`. Judge a graphics change on before and after shots of the same view.
- Turf edges in `web/js/gfx/ground.js` come from the same distances as `course.surface()`. Change one, change both, or the ball lies on something the player can't see.
- A new material needs no fog or light code: `gfx/shared.js` patches three's fog chunks for every material. A raw `ShaderMaterial` has to call `haze()` itself.
- Props are one mesh each: add parts to a `Kit` (`web/js/gfx/kit.js`) and take `.mesh()`. All kits share one material, so never dispose or tint it; colour goes in per part. Sink bases well below `course.h`: the drawn ground is a mesh and sits lower on banks.
- Trivy flags `stdlib` CVEs: bump the pinned `golang:1.26.x-alpine` in the Dockerfile to the fixed version Trivy names. It's not app code.
- A stored score logs `round complete:`, which emails the platform operator through the `round-played` alert on golf and golf-dev alike. Don't script score posts against deployed URLs.

## Rules and what enforces them

| rule | enforced by |
|---|---|
| App files stay out of `docs/` (`make upgrade` deletes it wholesale) | `TestDocsHoldsOnlyPlatformFiles` in `repo_test.go`, run in `docker build` |
| Go tests pass before deploy | `RUN go vet ./... && go test ./...` in the Dockerfile build stage |
| Local preflight builds the same Go as CI | exact patch pin on the Dockerfile `FROM` |
| `go build` doesn't dirty the tree | `/golf` is untracked and in `.gitignore` |
| A dev server never holds preflight's port 8080 | `.claude/launch.json` uses 8081; `/verify` uses 8082 and refuses taken ports |

- `node tools/look/pace-test.mjs` checks when the game gives up picture quality (`web/js/gfx/pace.js`). Run it after touching that file.
