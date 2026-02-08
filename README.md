# Pavan K — Interactive 3D Portfolio

A single-page, cinematic portfolio built with Three.js that blends a 3D world, scroll-driven camera, and content panels to showcase experience, projects, and skills.

## Highlights
- **Immersive 3D experience** with a character that walks along a neon path past themed zones (Intro, About, Experience, Projects, Skills, Education, Contact).
- **Signboards** placed ahead of each zone, clearly labeling what visitors are approaching, just like wayfinding in a game world.
- **Glowing UI overlays** that include rotating stats, action buttons for downloading the resume or copying the email, and a section indicator that stays fixed atop the viewport.
- **Feature-rich content** driven from `config.json`, including project summaries, achievements, certifications, and a tech stack showcase rendered as cards.

## Technology Stack
- `Three.js` for the 3D scene, character, particles, and animated signboards.
- Vanilla HTML/CSS/JS with `fetch`-driven data from `config.json`.
- Custom canvas textures for signboard text and interactive UI components.

## Getting Started
```bash
cd "/Users/pavan/Documents/My Portfolio"
npm install # Only if you add build tools; otherwise serve the files with any static server
```

### Preview Locally
Since this is a static site with no build step, you can preview it with:
```bash
npx http-server .       # or any simple static HTTP server of your choice
e.g., python -m http.server 4173
```

Open the URL printed by the server on your localhost.
