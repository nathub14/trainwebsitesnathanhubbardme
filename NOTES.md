# The Alpine Line — build notes

## Concept (RUTHLESSLY NARROW)
One luxury alpine railway carriage at golden hour. The visitor is a passenger.
Scrolling walks you down the aisle. Three zones = three site sections:

1. **Your seat (front)** — hero/about. A ticket on the table carries the name/role.
2. **Mid-carriage** — work. Vintage destination posters framed above the seats are projects.
3. **Rear nook** — contact. A postcard on the dining table carries the email; route map panel.

Diegetic nav: brass line-diagram strip (HTML overlay) with three stops.
NOTHING ELSE. No extra carriages, no day/night cycle, no sound, no minigames.

## Award-tier techniques to apply (from research)
- ACES filmic tone mapping, SRGBColorSpace output, tuned exposure — the #1 "not cheap" lever.
- Lighting story: ONE warm low sun (directional, casts real shadows through window pillars
  onto seats/floor) vs warm tungsten practicals (emissive sconces + cheap point lights, no shadows).
- Fake volumetrics: additive translucent planes angled from each window (god-ray shafts).
- Post (pmndrs `postprocessing`): mipmap-blur bloom (high threshold), vignette, film grain,
  faint chromatic aberration.
- Procedural canvas textures: walnut grain, fabric weave, with ROUGHNESS VARIATION maps —
  uniform roughness screams CG.
- Atmospheric perspective outside: fog + layered parallax (near embankment fast, hills medium,
  peaks nearly still), desaturated/lightened with distance.
- Motion: multi-frequency carriage sway + rare jolt; mouse parallax; sun patches sliding.
- Crisp text = HTML overlay synced to scroll, never 3D text for body copy.

Sources: awwwards three.js collection; Codrops scene-optimization article; Maxime Heckel
volumetric lighting post; three.js forum interior-lighting threads.

## The loop
Screenshot via `node tools/shot.mjs [url] [out.png] [waitMs] [scrollY]` (Edge channel).
Harsh critique after every visual change. Audits at 25/50/75%.
