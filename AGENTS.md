# FA_Phaser — Game Documentation

> **Keep this file up to date whenever the game changes.** Future AI sessions rely on
> this document to understand the project without reading all the code.

---

## Project overview

A Phaser 3 browser game at `C:\dev\FA_Phaser`. No build tooling — just `index.html`
and `game.js` with Phaser 3.90.0 loaded from cdnjs CDN. Visual style: bright daytime
(blue sky, golden sun, green hills, blue river) — **not** the dark Shadow of the Beast
aesthetic described in the original brief.

---

## Files

| File | Purpose |
|------|---------|
| `index.html` | Loads Phaser CDN, Google Fonts "Press Start 2P", and `game.js` |
| `game.js` | All game code — constants, classes, boot |
| `AGENTS.md` | This file |

---

## Architecture

### Constants (top of `game.js`)

- `W = 800, H = 450` — canvas size
- `RIVER_Y = 310, RIVER_H = 60, RIVER_MID = 340` — river band
- `FISH_TYPES` — array of 10 fish descriptors (see Fish section)

### Class: `ParallaxBackground`

Shared by both scenes. Constructed with `new ParallaxBackground(scene)`.

Responsibilities:
- Bakes all background textures once using Canvas 2D API, then reuses them via `scene.textures.addCanvas()`. Texture keys are prefixed `bg_`.
- Creates scrolling tile sprites for: far mountains, mid mountains, clouds, hills, river, road.
- Manages all fish: spawning, sprite pool, animation, splash particles, splash sounds.
- `update()` advances `tilePositionX` on each layer and calls `_updateFish()`.

**Background layers (back → front):**

| Depth | Key | Description | Scroll px/frame |
|-------|-----|-------------|----------------|
| 0 | `bg_sky` | Blue gradient (static image) | 0 |
| 1 | `bg_sun` | Radial-gradient sun disk (static) | 0 |
| 2 | `bg_farMtn` | Grey-green distant mountains + haze | 0.3 |
| 3 | `bg_midMtn` | Darker green mid mountains | 0.6 |
| 4 | `bg_clouds` | White puffy clouds | 0.35 |
| 5 | `bg_hills` | Green hills + pine tree silhouettes | 1.2 |
| 6 | `bg_river` | Blue river with glint streaks | 1.5 |
| 7 | `bg_road` | Sandy road with tyre tracks | 2.0 |
| 8 | — | `fishGfx` Graphics object (splash particles) | — |
| 50 | `bg_scanlines` | Subtle CRT scanline overlay | 0 |

### Class: `MainMenuScene` (key: `'MainMenu'`)

Title screen. Shows "HELLO / WORLD" text with a START button. Clicking START fades out
and starts `GameScene`. Background runs `ParallaxBackground`.

### Class: `GameScene` (key: `'Game'`)

Main gameplay scene.

- `create()` builds: fire particle texture, HELLO WORLD letters, fire emitters, trail
  emitters, fish icon textures, the dex table, and input handlers.
- `update()` runs the parallax background, updates the FPS counter, and follows trail
  emitters to flying letters.

---

## HELLO WORLD letters

- 11 characters, each a separate `Phaser.GameObjects.Text` at depth 10.
- Font: Press Start 2P, 52 px, amber `#f0c040`.
- Stored in `this.letters[]`. Space is skipped (no object, but width is counted).
- Each letter has `.gone` and `.isFlying` flags.

**Click a letter:**
1. Plays a triangle-wave musical note pitched by letter index (C major pentatonic).
2. Letter rockets off-screen with a random drift and spin tween.
3. A rainbow particle trail follows it during flight.
4. Fire particles burst on all *other* letters.
5. Unlocks the next fish type (`bg.unlockNextFish()`).
6. When every letter is gone, all respawn after 500 ms with a staggered `Back.easeOut` pop-in.

**Click the background (non-fish):**
- Plays a 440 Hz square-wave beep.
- All letters jiggle (chained angle tween ±5°).

---

## Fish system

### `FISH_TYPES` (10 entries, index 0–9)

Each entry:
```
{ body, fin, aspect, sm, arc, spd, spin, shape?, spot?, stripe? }
```

| Idx | Name | Shape | Notes |
|-----|------|-------|-------|
| 0 | Trout | default | Green, basic ellipse |
| 1 | Koi | default | Red, spots, high arc |
| 2 | Eel | `'eel'` | Dark green, sinusoidal body, 8 anim frames |
| 3 | Pufferfish | `'puffer'` | Yellow, round with spines, very high arc |
| 4 | Swordfish | `'sword'` | Blue, elongated with bill, fast |
| 5 | Minnow school | `'school'` | Light blue, draws 3 fish at once |
| 6 | Carp | default | Brown/tan, large, low arc |
| 7 | Flying fish | `'flyer'` | Blue, wide pectoral fins |
| 8 | Salmon | default | Pink, high arc, spins |
| 9 | Shadow | default | Near-black, large |

**Fish descriptor fields:**
- `body` / `fin` — hex colours
- `aspect` — body height/width ratio
- `sm` — size multiplier
- `arc` — arc height multiplier
- `spd` — speed multiplier (capped so any jump lasts ≥ 0.5 s)
- `spin` — total radians of rotation over the jump
- `shape` — optional special shape renderer
- `spot` — optional spot colour (drawn on body)

### Spawning & unlock

- Only type 0 is unlocked at start (`unlockedTypes = 1`).
- Each letter tap calls `unlockNextFish()`, incrementing `unlockedTypes` up to 10.
- Catch 3 of a normal fish to unlock the "big" variant (35% spawn chance, 1.9× size,
  0.7× speed, 1.3× arc height).
- Spawn timer: random 25–45 frames between fish.

### Sprite pool

Fish are rendered as `Image` sprites (not redrawn every frame via Graphics):
- `_buildFishTextures()` bakes `fish_river_0..9` (140×90) and `fish_river_eel_0..7`
  (8 frames, 140×90) once using a temporary Graphics redirected via the `fishGfx` swap trick.
- `_getFishSprite(key)` / `_releaseFishSprite(sprite)` manage a pool array.
- Per frame: sprite `setPosition` + `setRotation`; eel cycles frames by index derived from `progress`.
- `fishGfx` Graphics is only used for splash particle drawing.

### Splash sounds

- `_getAC()` — lazily creates/reuses a shared `AudioContext` on `ParallaxBackground`.
- `_playSplashSound(size, splashType)` — sine wave that pitches down quickly.
  - Exit (fish leaving water): higher freq, shorter (0.09 s).
  - Entry (fish landing): lower freq, longer thump (0.18 s).
  - Bigger fish → lower base pitch.

### Catching fish

Click on a fish while it's in mid-air (progress 0.06–0.93):
- Fire particle burst at catch position.
- Sprite released to pool.
- Normal catch: increments `fishDex.counts[type]`; reaching 3 unlocks big variant.
- Big catch: increments `fishDex.bigCounts[type]`.
- Table cell animates (icon + count pulse scale).

---

## Fish Dex table

- Positioned at the **top** of the screen (y = 0), depth 18–19.
- 10 columns, one per fish type. Each column: 79 × 34 px.
- Row 1 (always visible): normal catches. White borders.
- Row 2 (fades in below row 1 when first big catch unlocked): big catches, gold-tinted icons.
- Icons pre-rendered to `fish_icon_0..9` textures (38×28) via `RenderTexture.saveTexture`.

---

## Particle emitters

- `fireEmitters[i]` — one per letter, explode mode (frequency -1). ADD blend, orange/gold/white colours, upward fan.
- `trailEmitters[i]` — one per letter, continuous during flight. Rainbow colours, ADD blend, 20 ms frequency.
- Fire particle texture (`'fireParticle'`) — 16×16 radial gradient circle baked with Graphics.

---

## Phaser config

```js
{
  type: Phaser.AUTO,
  width: 800, height: 450,
  backgroundColor: '#1464b4',
  scene: [MainMenuScene, GameScene],
  fps: { target: 60, forceSetTimeOut: false, smoothStep: false },
  render: { antialias: true },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
}
```

Target 60 fps. FPS counter shown at bottom-left (depth 20, alpha 0.7).

---

## Deployment

- GitHub repo: push `index.html` + `game.js` to `main`.
- GitHub Pages serves the site publicly. No build step — files are served as-is.
- To run locally: use a local HTTP server (e.g. `npx serve .`) — browsers block ES
  module imports and some AudioContext features on `file://` URLs.
