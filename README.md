# TIDEGLASS

A small browser-based salvage flight game set above the mirror ocean of an alien moon. The scene, terrain, skiff, probes, maps, ripples, and sound cues are generated in JavaScript; Three.js is loaded as an ES module from jsDelivr.

## Run locally

The game uses ES modules and an import map, so serve the directory over HTTP instead of opening `index.html` directly:

```sh
cd tideglass
python3 -m http.server 8000
```

Open <http://localhost:8000>. An internet connection is required for the pinned Three.js CDN module.

## Controls

- **WASD / arrow keys:** steer and thrust.
- **Space:** lift.
- **E:** scan for probes.
- **F (hold):** winch a selected probe; pulse the control to keep the tension marker in the green band.
- **R:** return to the base beacon and bank cargo.
- **Escape:** pause or resume.
- **Touch:** steer with the on-screen joystick; tap the action button to scan and hold to winch or lift.
- **Backtick (`):** open the graphics debug panel.

Runs use the current UTC date as their world seed. Upgrades and best score are stored in browser local storage.

## GitHub Pages

1. Push the repository to GitHub; no build command or dependency installation is needed.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the branch containing the game (usually `main`) and the repository root (`/`), then save.
5. Open the Pages URL shown in Settings → Pages. Keep the repository's relative asset paths (`./style.css` and `./src/...`) intact for project-site URLs.

## Graphics and performance

The High/Low control changes pixel ratio and shadow-map size. The backtick panel independently toggles terrain noise, normal and roughness maps, AO, shadows, planar reflections, Fresnel rims, and ACES output. High quality uses GTAO; Low quality uses baked vertex AO.
