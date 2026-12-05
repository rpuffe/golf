# Multiplayer rooms

## Sub-features
- Create a room (host), join by 4-letter code or `?room=CODE` link, lobby roster, host starts the round.
- In round: rivals' progress over SSE (`/api/rooms/{code}/events`), emotes, quick chat, Sic 'Em, sabotage.

## How to get to it (user POV)
Name, "Multiplayer", then "Create a room" (host) or type the code and "Join". Pick a golfer, press the big button, wait in the lobby; the host presses Start.

## Driving it with golf.mjs
`room` uses two browser contexts (separate localStorage = separate players). Read `golf.room()` for `code`, `standings`, `inRound`, `round`, `rivals`.

## Gotchas
- Open the guest page after the host is in the lobby: two WebGL pages loading at once under SwiftShader can exceed a 30 s load.
- Emotes are rate-limited server-side (429).
- Rooms live in server memory: restarting `serve.sh` drops them.
