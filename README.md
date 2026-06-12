# The Alpine Line

A personal site set entirely aboard a single railway carriage crossing the Alps at
golden hour. You are a passenger; scrolling walks you down the aisle.

Everything on the site is diegetic:

- **Seat 14A (about)** — your reserved seat; a punched ticket is clipped to the window pillar.
- **The Gallery Car (work)** — projects hang as framed vintage destination posters under brass picture lights.
- **The Mail Car (contact)** — a half-written postcard waits on the rear table beside the route map.

The route diagram in the header is the navigation; a small brass marker travels it
as you move through the carriage.

## Run

```sh
npm install
npm run dev      # vite dev server on :5173
npm run build    # production build to dist/
```

## How it's made

Vanilla Three.js + Vite, no models — every object is built from primitives and
procedural canvas textures (walnut grain, velvet, linen, ballast, the posters,
ticket, postcard, and route map are all drawn at runtime). Lighting is one
shadow-casting directional sun, emissive practicals with warm point pools, and an
environment map generated from the scene's own dusk sky. Post chain
(pmndrs/postprocessing): SMAA, mipmap bloom, chromatic aberration, linear exposure,
ACES filmic tone mapping, vignette, dithered film grain.

The outside world is a parallax stack: static far peaks with vertex-colour snow,
slow-wrapping mid hills, and full-speed instanced firs, scrub, fence posts and
catenary poles, over UV-scrolling ground. The carriage itself never moves; the
world does, and the camera sways on layered sine curves.

### Dev tools

```sh
node tools/shot.mjs [url] [out.png] [waitMs] [scrollY]   # screenshot (Edge channel)
node tools/probe.mjs                                     # motion check + FPS probe
```

`?light=sun|lamps` and `?fx=raw|nobloom|nonoise` isolate lighting and post while tuning.
