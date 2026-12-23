# Forage

A portfolio concept for Sohel Islam Imran, built as a living simulation. It is
separate from the production site: nothing under `src/` uses it, and merging
it would not change sohelislamimran.com.

## The idea

*Physarum polycephalum* is a single-celled slime mould with no brain. Put oat
flakes on agar and it explores, reinforces the routes that reach food, lets
the others wither, and ends up with an efficient transport network. In 2010,
researchers placed flakes where the cities around Tokyo are, and it grew
something close to the real rail system.

Here the oat flakes are Sohel's work. The page opens on a petri dish with the
organism inoculated at No. 00, "A first computer". It grows outward and finds
each piece of work on its own; when a vein reaches a flake, the label appears
and the specimen log records when. Bigger work is bigger food, so the network
ends up thickest where the impact is.

The metaphor is the career: started with nothing but a phone, explored
widely, kept what worked, and followed problems all the way through the
stack.

## How a visitor uses it

- Watch: it grows by itself and reaches everything in under a minute.
- Move across the agar: the cursor is a lamp, and the organism shies away
  from light, as the real one does.
- Click empty agar to drop an oat flake. It will reroute to eat it.
- Click any label to open its specimen card. Content is never gated: an
  unreached piece opens too, and the organism is fed toward it.
- In a card, "Follow a vein" moves to a connected piece of work, with a pulse
  running along the vein between them.
- Map (or `M`) shows every route found so far, with all work listed.
- Hidden: the map's footnote can regrow the dish as Greater Tokyo.

## Engineering

- WebGL2 only, no libraries. Agent state lives in an RGBA32F texture
  (positions and headings for up to 262,144 agents), updated in a fragment
  shader; agents deposit as additive points into an RGBA16F trail map, which a
  second pass diffuses and decays and into which food releases attractant.
- The trail map has four channels: fresh trail, a slow vein average used for
  rendering thick tubes, agent density for detecting arrival, and spare.
- Arrival is read back from a 40×1 probe texture every ten frames.
- The render pass lights the vein field as a height map, so tubes look wet
  and raised on the agar.
- Reduced motion pre-grows the network and slows it to a crawl.
- Without WebGL2 a plain link to the production portfolio is shown.

## Develop

```
bun install
bun run build
bun run serve
```

`?capture` stops the frame loop so `forage.advance(frames)` can step it for
screenshots and recordings. `?agents=256&sim=768` and the simulation
parameters (`decay`, `cap`, `sensorOffset`, `scouts`, …) can be set from the
query string while tuning.
