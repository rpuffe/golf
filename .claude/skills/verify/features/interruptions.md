# Goose and Old Tom interruptions

## Sub-features
- Geese steal or fetch the ball (`gooseFetch`), tug-of-war (`tug`), angler rescue after water (`angler`).
- Old Tom (the ghost rival) grabs your ball when you're far behind and makes you play his (`mode: 'goose'`, `tomGrab`), or haunts you when you're ahead.
- Boss goose gate: bonk the Boss with free shots (`boss`, `bonk`).

## How to get to it (user POV)
They happen during normal play; there's no menu for them.

## Driving it with golf.mjs
No dedicated journey yet. `hole` survives the spare-swing case (aims at the cup and swings). Read `golf.state().tug`, `.angler`, `.boss`, `.tomGrab`.

## Gotchas
- They're random per round, so a journey that needs one must loop until it shows up or use a debug setter (`forceTheft`, `anglerTest`) and say the proof skipped the trigger.
- Tug needs rapid pointer moves (`tugInput`); angler needs the mouse held (reel) and released to manage tension.
