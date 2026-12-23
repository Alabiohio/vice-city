# Vice City — Interactive 3D Scroll Experience

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-WebGL-000000?logo=threedotjs&logoColor=white)
![GSAP](https://img.shields.io/badge/GSAP-ScrollTrigger-88CE02?logo=greensock&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-ff2e88.svg)

A scroll-driven cinematic 3D web experience built with React, Three.js, GSAP ScrollTrigger, Lenis, and a hybrid audio engine. Scroll from sunset on the beach through the nightlife, marina, and a police chase to the final skyline reveal.

## Features

- **Continuous 3D World**: Real-time Three.js scene with procedural textures, Art Deco buildings, palm trees, sports cars, police cruisers, helicopter searchlight, Ferris wheel, speedboats, and dynamic sky/fog transitions.
- **Scroll-Driven Cinematography**: Smooth scrolling powered by Lenis and GSAP ScrollTrigger guiding the camera across six scenes.
- **Hybrid Audio & Voice Narration**:
  - Automatic soundtrack playback on visit with graceful unlock on the first user interaction when browsers block unmuted autoplay.
  - Procedural Web Audio API ambience (ocean surf, rain, engine purr, distant police siren) reactive to scroll position and velocity.
  - Built-in mixer (`Voice & Mix`) with sliders, subtitle toggle, and support for uploading or recording full or per-scene voice narration with automatic music ducking.
- **Graceful Fallbacks**: Reduced-motion support and a static fallback backdrop if the WebGL context is lost.

## Tech Stack

- **React 19** + **TypeScript** + **Vite 8**
- **Tailwind CSS 4**
- **Three.js** (with post-processing bloom)
- **GSAP** (`ScrollTrigger`) & **Lenis**
- **Howler.js** + Web Audio API
- **Lucide React**

## Getting Started

```bash
# Install dependencies
npm install

# Start the development server (http://localhost:3000)
npm run dev

# Type-check
npm run lint

# Build for production
npm run build

# Preview the production build
npm run preview
```

## Project Structure

```text
src/
├── audio/
│   └── ViceAudioEngine.ts   # Soundtrack, procedural ambience, and narration ducking
├── components/
│   ├── AudioDock.tsx        # Corner controls, volume mixer, and voice recorder
│   ├── LoadingScreen.tsx    # Intro curtain with sound-aware entry
│   └── SceneOverlays.tsx    # Scroll-synced titles, subtitles, and footer
├── data/
│   └── scenes.ts            # Scene definitions and scroll timeline config
├── scene/
│   ├── models.ts            # Procedural 3D models
│   ├── textures.ts          # Procedural canvas textures
│   └── ViceCityScene.ts     # Three.js world, lighting, post-processing, and camera
├── App.tsx
├── index.css
└── main.tsx
```

## Tags

`react` `typescript` `vite` `tailwindcss` `threejs` `webgl` `gsap` `scrolltrigger` `lenis` `howlerjs` `web-audio-api` `3d` `vice-city` `gta-vi` `interactive-experience`

## License

Licensed under the [MIT License](LICENSE) &copy; 2026 [OHEO LTD](https://oheo.site/) (RC 10052491).
