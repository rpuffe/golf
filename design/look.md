# The look: golden storybook

Owner decisions, 2026-12-26. Pictures: `node --experimental-websocket tools/look/shoot.mjs <outdir>`.

| Question | Decision |
|---|---|
| World | **Golden storybook**: rich greens, leafy trees, puffy clouds, lit by a **low golden sun** with long shadows and warm haze |
| Cast | **Redesigned from scratch as storybook people**: exaggerated human caricatures with strong silhouettes. Same names, personalities, voice lines and animations |
| Devices | Everything, in quality **tiers**. Same art direction on each; phones get less grass, smaller shadows, fewer passes |
| HUD | **Restyled and decluttered**. No control or rule changes |
| Delivery | Each milestone goes to dev through a reviewed PR. Prod is a separate yes |

## Rules that keep it one picture

1. **Light first.** Every hole keeps a warm key and a cool shadow. Shadows are never black: at dusk and night you can always read the ground for 60 m ahead.
2. **Joined forms.** Nothing visibly made of stuck-together primitives. No flat shading, no straight-sided circles, no pyramids on the horizon.
3. **Big, medium, small.** One strong silhouette, a few secondary shapes, then fine texture. Never fine texture alone.
4. **Colour does a job.** Saturated colour belongs to what you play with: balls, flag, geese's beaks, the golfer's outfit. The land stays in greens, golds and earth.
5. **What you see is what the ball hits.** Physics, colliders and course heights don't change. Canopies fill their colliders, turf edges follow `course.surf`.
6. **Generated, not downloaded.** Everything is made by code in this repo: no asset licences to track.
7. **Quiet by default.** World labels show when they matter, then fade.

## The cast

- **The Pro**: inverted triangle. Barrel chest, tiny legs, lantern jaw, blinding smile, one white glove, visor.
- **Grandma Birdie**: a pear with a perm. Enormous red glasses, pearls, knitted cardigan, tartan skirt.
- **Caddie Kid**: a small body under an enormous bag. Oversized cap, gap tooth, scabby knees.
- **Sir Bogey**: a beanpole with a balloon chest. Monocle, vast ginger moustache, tweed plus-fours, argyle socks.
- **The Mascot**: a sweaty human in a giant golf-ball suit; you can see their eyes through the mouth.
- **The geese**: thugs in white suits. Swaggering chest, heavy brow, S-bend neck. The Boss is bigger, scarred and crowned.
- **Old Tom**: the same sculpting, in translucent ghost light.
- **The Sasquack** (owner pick, 2026-12-26: "yeti with moss"): 3 m, the yeti's shaggy pale coat and toothy orange beak, with branch antlers in autumn leaf, a moss cape and beard, and red mushrooms on its shoulders.

## Milestones

1. World: turf, grass, trees, water, sky, light, post-processing, tiers
2. Cast: golfers, geese, Boss, Old Tom, Sasquack, balls
3. Props and effects: windmill, crazy golf, graveyard, docks, crates, flag, particles
4. HUD and title
