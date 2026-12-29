# Orrery Spectroscope

An interactive 2D HTML5 Canvas celestial observatory puzzle game. Align antique brass epicycle-arm spectroscopes, match Fraunhofer absorption-line patterns, and unlock elemental receptors across five progressive levels.

## Features

- **Antique Brass Celestial Observatory**: Single-screen responsive 2D Canvas with twinkling starfield, observatory dome ribs, graduated brass bezel, and central star corona.
- **5 Progressive Levels**:
  1. **Solar Alignment** — Basic spectroscope alignment, elemental locks, and retrograde activation tutorial.
  2. **Prism Calibration** — Dual active retrograde arms, Ebb/Flood tide reversals, and moving celestial shadows.
  3. **Harmonic Resonance** — Dual independent spectroscope networks (Brass & Cyan) with 6 elemental locks (`H`, `He`, `Na`, `Fe`, `Ca`, `Mg`).
  4. **Eclipse Convergence** — Multi-stage spectral puzzles with limited attempts (`3` attempts) and shadow obstructions.
  5. **Celestial Restoration** — Final level combining all mechanics for full observatory restoration.
- **Interactive HUD & Menus**: Main Menu, Level Selection with `localStorage` progress saving, Instructions, Settings (effects, speed, audio), live Timer, Score, Lock Progress, Tide warnings, Pause, and Instant Restart.

## Controls

| Action | Keys / Input |
| :--- | :--- |
| **Select Ring (Network A)** | `1`–`3`, `W`/`S`, `Up`/`Down`, or Click near ring |
| **Rotate Spectroscope (Network A)** | `A`/`D`, `Left`/`Right`, `Q`/`E`, Click-and-drag, or Mouse Wheel |
| **Select / Rotate (Network B, Lv 3–5)** | `I`/`K` to select, `J`/`L` to rotate |
| **Rotate Epicycle Arm** | `Z` / `X` |
| **Pause / Resume** | `P` or `Escape` |
| **Instant Restart** | `R` |

## Project Structure

- `index.html` — Entry point, HUD, and menu/state overlays
- `style.css` — Responsive dark-space & antique brass styling
- `game.js` — `OrreryEngine` (rendering loop, physics/tide/shadow mechanics, Web Audio synthesis, `localStorage` persistence)
- `assets/` — Project assets directory
