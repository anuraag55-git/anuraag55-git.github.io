![Portfolio banner](assets/project-banner.svg)

# Popuri Anuraag — Interactive 3D Portfolio

**A cinematic portfolio site with a sculpted dragon, ten rings and a 3D world for each of six projects, running in the browser with no build step.**

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-000000?logo=threedotjs&logoColor=white)
![GSAP](https://img.shields.io/badge/GSAP-Animation-0AE448)
![Blender](https://img.shields.io/badge/Blender-F5792A?logo=blender&logoColor=white)

## Live Portfolio

**[anuraag55-git.github.io](https://anuraag55-git.github.io/)**

## Overview

The site opens with a dragon carrying ten bladed rings. They lock around the ENTER button, then hand over to the portfolio. Each of ten rings opens a project or a personal section, and each project has its own 3D scene built from real data or rules in that project.

<p align="center">
  <img src="assets/readme/opening-dragon.jpg" alt="The dragon in the opening sequence" width="49%">
  <img src="assets/readme/opening-enter.jpg" alt="The rings locked around the ENTER button" width="49%">
</p>

## How it works

<p align="center">
  <img src="assets/workflow-overview.svg" alt="PORTFOLIO · FROM BLENDER TO BROWSER — workflow diagram" width="100%">
</p>

```mermaid
flowchart TD
  A[Page opens on a still image] --> B{WebGL available?}
  B -->|No| C[Artwork background, all content readable]
  B -->|Yes| D[Choose a quality level for the device]
  D --> E[Load the dragon and its shaders]
  E --> F[Opening film]
  F --> G[ENTER]
  G --> H[Ten rings, sections and projects]
  H --> I[Six project worlds]
```

## Implemented features

- An opening film with a rigged dragon and a ring weapon that transforms.
- Six project worlds, each driven by that project's own data or rules.
- A particle system that takes a different shape in each section.
- An optional soundtrack that never starts by itself.
- Reduced-motion support, keyboard navigation and a fallback without WebGL.
- Direct links to projects, for example `#project-houseai`.

## Featured projects

| Project | Source |
|---|---|
| Marketing Campaign Analytics | [Repository](https://github.com/anuraag55-git/marketing-campaign-performance-powerbi) |
| AeroMind Multi-Agent AI | [Repository](https://github.com/anuraag55-git/aeromind-multi-agent) |
| JARVIS AI Assistant | [Repository](https://github.com/anuraag55-git/Repository-name-Jarvis-AI-Assistant) |
| HouseAI | [Repository](https://github.com/anuraag55-git/house-price-ml) |
| AEGIS | [Public case study](https://github.com/anuraag55-git/anuraag55-git/blob/main/docs/aegis-case-study.md) (private source) |
| NeuroBeats | [Repository](https://github.com/anuraag55-git/neuro-beats) |

## Technology

- **Browser:** JavaScript modules, Three.js, custom GLSL shaders, GSAP, Lenis, Web Audio
- **3D assets:** Blender's Python module, NumPy

## Run it locally

```bash
python3 serve.py 8000
```

Open <http://localhost:8000>. There is nothing to install.

## Repository structure

```text
index.html, styles.css    Page and design
data.js                   Text, links and project facts
app.js, features.js       Navigation, project pages, interactions
opening.js, dragon.js     Opening film, dragon and ring weapon
three-scene.js, stage.js  Scene, camera, lighting, quality levels
pace.js                   Even frame timing and gradual resolution scaling
worlds3d.js, rings.js     Project worlds and the ten rings
weather.js, finish.js     Particles and surface materials
assets/                   Images, fonts, audio, 3D data
blender/                  Scripts that build the 3D assets
vendor/                   Bundled libraries
```

## Screenshots

<p align="center">
  <img src="assets/readme/home.jpg" alt="Home page" width="49%">
  <img src="assets/readme/world-houseai.jpg" alt="The HouseAI project world" width="49%">
</p>

These are captures of the running site.

## Testing and limitations

- Tested in Chrome at desktop and phone sizes, and an earlier build in WebKitGTK.
- Integrated graphics get their own quality level: every effect stays on, and the render resolution adjusts in small steps to hold an even frame rate. This was tested in a simulated run, not on a physical AMD laptop.
- Not yet tested in Safari, in Firefox or on physical phones.
- The AEGIS source is private, so the site shows no screenshots of it.
- Third-party terms are in [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md).

## Author

**Popuri Anuraag** · [GitHub](https://github.com/anuraag55-git)
