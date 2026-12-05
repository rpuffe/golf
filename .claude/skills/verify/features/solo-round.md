# Solo round

## Sub-features
- Title card: name, Single player, golfer and ball pick (defaults are fine), Tee off.
- Aim: horizontal mouse drag turns the view (`look()`, 0.0035 rad/px). Right-click toggles the scope.
- Swing: press on the canvas, drag down to set power (260/1.4 px = 100%), flick up to strike; downswing speed is tempo.
- Clubs: wheel or the club bar; the game auto-picks (driver off the tee only, putter only on crazy-golf holes).
- Hole out, celebration, next hole flyover; 9 holes, then the end screen POSTs `/api/score`.

## How to get to it (user POV)
Type a name, click "Single player", click "Tee off". The flyover plays, then you stand over the ball on hole 1.

## Driving it with golf.mjs
`tee-shot` proves one full swing. `hole` plays hole 1 to the cup with the caddie choosing power for the auto-picked club. `golf.state()` fields worth reading: `mode`, `hole`, `strokes`, `ball.toPin`, `holeScores`, `club`, `canSwing`.

## Gotchas
- Modes after a shot: `walk`, `linger`, `holed`, `flyover`, `gooseFetch` all hand control back on their own or on a click; `waitAddress` clicks through them.
- `mode: 'goose'` with `canSwing: true` is a spare swing (Old Tom grabbed your ball, or a Boss bonk), not a stuck state.
- First page load under SwiftShader can take 30+ s (Old Tom plans holes in the background).
- A full 9-hole round is not scripted yet; per-hole hazards (water/angler, sand) may need new handling before it is.
