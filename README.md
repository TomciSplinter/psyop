# PSYOP

Static site (no build step): open `index.html` from any static host. Deploys on Vercel or GitHub Pages as-is.

- Links and contract address: edit `CONFIG` at the top of `js/main.js` (`ca`, `x`, `buy`). Empty values show as "coming soon" and keep the buttons disabled.
- Proof gallery: `PROOF` in `js/main.js`, images in `img/`.
- The story beats, camera shots and the cat's lines: `js/director.js`.
- The world (sky, floor, mountains, megastructure): `js/world.js`. Props, monks, hands and strings: `js/props.js` and `js/stage.js`.
- The cat model lives in `assets/cat.glb`. Sound is generated in the browser by `js/audio.js`, so there are no audio files.
- Link previews: once the domain is known, make `og:image` and `twitter:image` in `index.html` absolute URLs.
