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

Here the oat flakes are Sohel's work: eight pieces, led by the B2B platform he
leads and expo-in-app-updates, each sized by impact. The page opens on a petri dish
with the organism inoculated at No. 00. It grows outward, finds each piece of
work on its own, and the specimen log records when each one joins the
network. Once every piece is connected it prunes its dead ends, and what remains is a transport network
between the work. The plate is then stamped with a specimen number.

The metaphor is the career: started with nothing but a phone, explored
widely, kept what worked, and followed problems all the way through the
stack.

## How a visitor uses it

- Read: name, role, a proof line and contact are on the first screen. Every
  piece of work is numbered on the dish and labelled in the margin from the
  start, with its leader line starting at the rim.
- Watch: it grows by itself and usually connects everything within half a
  minute.
- Move across the agar: the cursor is a lamp, and the organism shies away
  from light, as the real one does.
- Click empty agar to drop an oat flake. It will reroute to eat it.
- Hover or focus a label to see the impact its flake stands for.
- Click any label to open its specimen card. A ×2.5 lens opens over its flake
  on the dish and its veins pulse outward. Content is never gated: an
  unreached piece opens too, and the organism is fed toward it.
- In a card, "Follow a vein" lists the work this piece is actually joined to
  in the grown network, and a pulse runs along the real route between them.
  Before anything is joined, the card shows related work instead.
- Map (or `M`) shows a snapshot of the real network, with all work listed,
  and a slider replays how it grew.
- Plain text (or the skip link) opens the whole portfolio as a readable page.
- Hidden: the map's footnote regrows the dish as Greater Tokyo; when every
  city is connected, simplified major rail lines are drawn over it.
- On phones the dish sits above a numbered legend, and cards open as a
  sheet below the dish.

## Engineering

- WebGL2 only, no libraries. Agent state lives in an RGBA32F texture
  (positions and headings for up to 262,144 agents), updated in a fragment
  shader; agents deposit as additive points into an RGBA16F trail map, which a
  second pass diffuses and decays and into which food releases attractant.
- The trail map has four channels: fresh trail, a slow vein average used for
  rendering thick tubes, agent density, and a slow, wide chemoattractant
  released by food. The attractant is capped at the flake rim so food draws
  agents in without trapping them.
- Each agent carries a hunger count in its state. It resets on contact with
  food. Recently fed agents ignore the attractant and follow trail, so the
  colony leaves food instead of piling on it; agents also avoid crowded
  cells. Once everything is connected, hungry agents lay fainter trail,
  which is what prunes the dead ends.
- Food does not paint trail. A piece counts as connected only when a vein
  path links it to the origin: every few frames the vein channel is reduced
  to a 192×192 map, read back asynchronously (pixel-pack buffer and fence),
  and flood-filled from the origin. The same pass finds which pieces are
  joined to which, so "Follow a vein" and the pulse route come from the
  organism, not from a list.
- Work that drops out of the network is fed harder, and a few scouts lean
  toward the waiting piece nearest the network.
- Steps run on a fixed-rate accumulator; slow frames drop the step rate, then
  the resolution. It slows down when idle and reloads after a lost context.
- The render pass lights the vein field as a height map, so tubes look wet
  and raised on the agar.
- The page paints first, then pre-warms the growth, adapting how many steps
  it runs per frame to the frame time, so it branches within a moment
  without blocking input. Readbacks are always asynchronous outside capture.
- Reduced motion runs no simulation: it shows one of the specimens grown at
  build time by `bun run bake` (headless Chromium, `?capture`), with their
  real connection graph from `specimens/index.json`.
- Once the plate is stamped and nobody is interacting, it stops stepping,
  reading back and redrawing, and wakes on pointer, keys or tab visibility. The first frames decide how many agents
  a device can afford before resolution is ever lowered.
- Without WebGL2 a plain link to the production portfolio is shown.

## Develop

```
bun install
bun run build
bun run bake
bun run build
bun run serve
```

`bun run bake` needs a Chromium for Playwright; set `FORAGE_CHROMIUM` to its
path if Playwright's own is not installed. `?capture` stops the frame loop so `forage.advance(frames)` can step it for
screenshots and recordings. `?agents=256&sim=768` and the simulation
parameters (`decay`, `cap`, `sensorOffset`, `scouts`, …) can be set from the
query string while tuning.
