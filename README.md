# Steav Street — Cambodia Crossy Road

A vibrant, handcrafted isometric pixel-art arcade hopper set across the lively streets, highways, rice paddies, and golden pagodas of Cambodia. Dodge smoothly gliding TukTuks, Romorks, Camry 2000s, Cargo Trucks, Honda Dream 125s, and sword-waving Steavs while chaining near-miss combos, grabbing power-ups, and weathering monsoon rain and lantern festivals.

Zero build step required — pure HTML5 Canvas, CSS, Web Audio, and classic JavaScript.

---

## Quick Start (How to Play)

Serve the project folder with any static HTTP server (needed so JSON manifests and sprite sheets load cleanly):

```powershell
# Using Python (if installed)
python -m http.server 8080

# Or using Node.js (npx)
npx --yes serve . -l 8080
```

Then open `http://localhost:8080` in your browser and press **PLAY**.

### Controls

| Input | Action |
| :--- | :--- |
| **Arrow Keys** / **WASD** | Hop forward, back, left, or right (supports input buffering) |
| **Swipe** / **On-Screen D-Pad** | Mobile & touch movement |
| **Space** / **Enter** | Start or retry after Game Over |
| **P** / **Esc** | Pause / Resume |
| **M** | Mute / Unmute sound effects |
| **♪ Button** | Toggle Khmer pentatonic background music |

---

## Playable Travelers

| Traveler | Style | Highlights |
| :--- | :--- | :--- |
| **Buddhist Monk** | Balanced & Calm | Golden saffron grace through Phnom Penh rush hour |
| **Stray Street Dog** | Agile Hopper | Quick paws and sharp neighborhood instincts |
| **Steav** | Samurai Moto | Speeding Honda Dream 125 with a gleaming katana (triggers the mirror death line *"Out-dueled by another Steav!"*) |

---

## Street Traffic

All vehicles glide smoothly and flat along the road with calibrated wheel contact points, animated 4-frame sprites, rotating wheels, amber blinkers, dusk headlights, and wet-road spray during monsoons.

- **TukTuk** — Classic neighborhood three-wheeler
- **Romork** — Articulated moto-and-trailer carriage with canopy overhang
- **Toyota Camry 2000** — Fast sedan cruising the main lanes
- **Cambodian Cargo Truck** — Heavy blue freight hauler
- **Honda Dream 125** — Nimble everyday motorbike
- **Youngster w/ Samurai (Steav)** — High-speed katana rider appearing on Blitz warning lanes

---

## Power-Ups & Combo System

### Power-Ups
- **Golden Lotus Shield** (`shield`) — Absorbs one vehicle or samurai hit with a cinematic hit-stop, golden flash, petal burst, and brief invulnerability.
- **Iced Coffee Charm / Magnet** (`magnet`) — Smoothly pulls nearby Merit Coins toward you for 8 seconds.
- **Temple Bell Slow-Mo** (`slowmo`) — Uniformly glides all traffic at `0.58×` speed for 5.5 seconds.

### Near-Miss Combos & FEVER
Weaving closely past moving traffic builds a near-miss combo multiplier:
- **x2 `NICE!`** — Gold glow & bonus Merit Coins
- **x3 `SLICK!`** — Amber glow & escalating roneat chime
- **x4 `HOT!`** — Orange glow
- **x5+ `FEVER!`** — Vibrant vermilion-gold lotus aura, double coin value, celebratory Khmer flourish, and impact flashes

### Achievements (8)
Progress is saved automatically in `localStorage` under `steav_street_achievements`:
1. **1 km Milestone** — Reach 10 rows / 1 km
2. **Highway Legend** — Reach 50 rows / 5 km
3. **Close Call** — Chain a 3x near-miss combo
4. **FEVER Runner** — Hit a 5x near-miss combo
5. **Merit Collector** — Collect 25 lifetime Merit Coins
6. **Lotus Blessing** — Survive a hit with the Golden Lotus Shield
7. **Steav Showdown** — Score 15+ playing as Steav
8. **Monsoon Survivor** — Reach row 30+ in the rain

---

## Biomes & Dynamic Weather

### 4 Cambodian Biomes
- **Phnom Penh** — Busy city streets, crosswalks, street food carts, and cafes
- **National Highway** — Multi-lane laterite shoulders, cargo trucks, and road barriers
- **Rice Paddies (Countryside)** — Lush paddies, canals, sugar palms, and stray dogs
- **Golden Pagoda** — Serene temple courtyards with generous Merit Coins and spirit houses

### 5 Dynamic Weather & Lighting States
1. **Clear Morning** — Bright sunlit cream warmth, drifting dust motes, and pink lotus petals
2. **Golden Hour** — Warm Angkor amber glow and golden pollen
3. **Monsoon** — Angled rain streaks, asphalt puddle ripples, distant lightning flashes, tire spray, and rain ambiance audio
4. **Sunset Festival** — Vermilion-gold dusk with festive string lights and temple bunting
5. **Lantern Night** — Cozy indigo-amber market glow, floating Khom Loy sky lanterns, and fireflies

---

## Project Structure

```text
Steav street/
├── index.html                  # Game shell, overlays, HUD, exact script load order
├── styles.css                  # Cambodian warm-cream & gold arcade UI styling
├── src/
│   ├── config.js               # Constants, palette, characters, vehicles, props, biomes
│   ├── audio.js                # Procedural Web Audio SFX, Khmer music, monsoon bed
│   ├── juice.js                # Hit-stop, zoom punch, shake, flashes, combos, achievements
│   ├── world_fx.js             # Dynamic weather cycles, lanterns, rain, fireflies, prop FX
│   ├── map.js                  # Procedural lane, prop, coin, and power-up generator
│   ├── entities.js             # Player, vehicle, coin, and power-up factories
│   ├── vehicle_anim.js         # 4-frame vehicle animation, wheel rigs, wet-road & trails
│   ├── renderer.js             # Isometric canvas renderer, lighting, auras, world layers
│   ├── ui.js                   # HUD sync, combo/power-up badges, toasts, modals
│   └── game.js                 # Fixed-timestep loop, input buffer, collisions, state machine
├── assets/
│   └── sprites/
│       ├── *.png               # Extracted base character, vehicle, and prop sprites
│       ├── manifest.json       # Base sprite dimensions and anchor coordinates
│       ├── vehicle_rigs.json   # Calibrated wheel, tire contact, headlight, blinker & sword rigs
│       ├── anim/               # 4-frame animated vehicle sheets + anim_manifest.json
│       └── icons/              # 128×128 pixel-art power-up icons
├── scripts/
│   ├── extract_sprites.ps1     # Extracts transparent sprites from the reference sheet
│   ├── calibrate_rigs.ps1      # Computes/updates vehicle landmark rigs
│   ├── build_anim_sprites.ps1  # Generates 4-frame animated vehicle sheets
│   └── build_epic_icons.ps1    # Generates pixel-art power-up icons
└── tests/
    └── smoke.js                # Headless syntax, manifest, reachability & HTTP verification
```

---

## Rebuilding Sprites & Running Checks

All asset pipeline scripts run with Windows PowerShell + `System.Drawing`:

```powershell
# 1. Re-extract base sprites from Gemini_Generated_Image_63820b09d17e7c69.jpeg
powershell -ExecutionPolicy Bypass -File scripts/extract_sprites.ps1

# 2. Recalibrate vehicle landmark rigs (wheels, tireContacts, headlights, blinkers, sword)
powershell -ExecutionPolicy Bypass -File scripts/calibrate_rigs.ps1

# 3. Rebuild 4-frame animated vehicle sprite sheets
powershell -ExecutionPolicy Bypass -File scripts/build_anim_sprites.ps1

# 4. Rebuild pixel-art power-up icons
powershell -ExecutionPolicy Bypass -File scripts/build_epic_icons.ps1
```

### Verification

```powershell
# Syntax-check all game scripts
node --check src/config.js src/audio.js src/juice.js src/world_fx.js src/map.js src/entities.js src/vehicle_anim.js src/renderer.js src/ui.js src/game.js

# Run full smoke test suite
node tests/smoke.js
```
