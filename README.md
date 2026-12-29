# Sri Lanka: The Ancient Kingdom — V1.0

**A game by NIMSARA**

A small, playable 3D browser-game prototype inspired by the landscapes and ancient architecture of Sri Lanka. It uses Three.js from a CDN and has no build step.

## Files

- `index.html` — page structure and game menus
- `style.css` — responsive styling and mobile controls
- `script.js` — Three.js world, character, horse, camera and input
- `assets/` — reserved for future original 3D models, textures and sounds

## Run locally

Because this project uses JavaScript modules, open it through a local web server rather than double-clicking `index.html`.

For example, with Python installed:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploy to GitHub + Vercel

1. Create a GitHub repository.
2. Upload the contents of this folder (`index.html`, `style.css`, `script.js`, `README.md`, and `assets/`) to the repository root.
3. In Vercel, choose **Add New → Project**, import the GitHub repository, and deploy.
4. Framework preset: **Other**. Build command: leave empty. Output directory: `.` (or leave the default if Vercel detects the static site).
5. Every push to the connected branch will trigger a new deployment.

## Controls

### Desktop
- `W`, `A`, `S`, `D` or arrow keys — move
- Drag the mouse — rotate camera
- `Space` — jump
- `E` — mount/dismount horse (when close)
- `Esc` — pause/resume

### Mobile
- On-screen directional pad — move
- Drag on the game view — rotate camera
- Jump and Horse buttons — actions

## Important notes

This is a **playable prototype**, not a finished historically accurate open-world production game. The environment and characters are procedurally built from simple 3D geometry. The shrine is a fictional, generic ancient-style structure and is not a precise reconstruction of a named archaeological site. The animals are simplified deer-like prototypes. Realistic Sri Lankan landmarks, detailed horse animations, waterfalls, rivers, quests, sound, save systems and optimized high-detail 3D assets can be added in later versions.

Three.js is loaded from jsDelivr, so an internet connection is needed when the game starts.
