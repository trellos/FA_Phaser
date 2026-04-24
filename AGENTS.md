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
| `index.html` | Loads Phaser CDN, Google Fonts "Press Start 2P", `crowd.js`, and `game.js` |
| `crowd.js` | NPC renderer for the far-bank crowd — exposes `window.Crowd` |
| `crowdSpawner.js` | Far-bank spawner — exposes `window.CrowdSpawner` (class) |
| `game.js` | All game code — constants, classes, boot |
| `AGENTS.md` | This file |

**New subsystems go in their own `.js` file** (not piled into `game.js`). Load
order in `index.html`: Phaser → subsystem files → `game.js`. Each subsystem
exposes a single global (e.g. `window.Crowd`).

### Crowd (`crowd.js`)

Far-bank NPC art. Detailed retro pixel style, 16×44 canvas per figure, feet-aligned origin. Lakefront vibe — muscle guys in tank tops, bikini girls in jeans, mullets, baseball caps, pigtails.

**`Crowd.bodies`** — 10 entries, each a descriptor:
```
{ skin, hair, eye, heightPx,
  outfit?:    'shirt'    | 'tank'   | 'bikini',
  hairStyle?: 'standard' | 'mullet' | 'pigtails' | 'cap',
  build?:     'regular'  | 'muscle',
  capColor?:  hex string (only when hairStyle === 'cap')
}
```

Current lineup: 2 muscle/tank, 2 mullet, 3 bikini (one standard, two pigtails), 2 cap, 1 plain. Heights 34–42 px (applied as a runtime scale; canvas always 16×44).

**Rendering branches** inside `_drawBody`:
- `tank` — arms drawn in skin instead of shirt; top-corner shoulder cutouts leave straps.
- `bikini` — torso stays skin, two shirt-coloured triangular cups at y=17–19 with shoulder straps up to y=14 + cleavage/underbust shading. Pants are denim (`#2850a0`/`#183070`) and the belt is omitted. PG-13 silhouette.
- `muscle` — torso widens from (3,14,10,12) to (2,14,12,12); arms shift outward one pixel.
- `mullet` — standard hair cap with left/right columns extended down past the neck.
- `pigtails` — standard cap + two tufts at ear level sticking out sideways.
- `cap` — baseball cap (crown + darker brim) replaces hair; uses `capColor`.

**`Crowd.shirts`** — 10 entries aligned to `FISH_TYPES` indices: `{ main, shadow }`. Colours derived from each fish's body colour so a salmon-shirt reads salmon. Minnow and shadow are lifted from their fish body colours so they're visible on the bank.

**Poses**: `'neutral'` (arms down) and `'cheer'` (arms raised beside head).

**Baked textures**:
- `crowd_b{b}_s{s}` and `crowd_b{b}_s{s}_cheer` — 200 total body×shirt×pose sprites.
- `crowd_drink` — 4×7 px beer can (silver body, red label, darker top/bottom rims).

**API**:
- `Crowd.buildTextures(scene)` — bakes everything (figures + drink) via `scene.textures.addCanvas`.
- `Crowd.textureKey(bodyIdx, shirtIdx, pose='neutral')` → texture key string.
- `Crowd.addSprite(scene, x, y, bodyIdx, shirtIdx)` — Phaser Image with `setOrigin(0.5, 1)` + scale from `heightPx / 40`.

### CrowdSpawner (`crowdSpawner.js`)

Spawns NPCs off-screen right, drifts them left along the far bank at the hills parallax rate, despawns off-screen left. Instantiated in `GameScene.create()` as `this.crowd = new CrowdSpawner(this, this.bg)` and ticked from `GameScene.update()`.

- `TUNING` block at top of file controls bank y, depth, scroll speed, spawn interval, group size, pool cap, cheer parameters, herald parameters, and drink chance. Live-tweak via `game.scene.getScene('Game').crowd.setTuning({...})`.
- Spawn cadence and group size interpolate between a "low" setting (0 fish unlocked beyond the first) and a "high" setting (all 10 unlocked) via `t = (unlockedTypes - 1) / 9`.
- Shirt index is uniformly sampled from `[0, unlockedTypes)` so only unlocked fish types show up on shirts.
- Sprite pool avoids allocation churn; `MAX_ACTIVE_NPCS` caps live NPCs.
- **Drinks**: at spawn, each NPC has `DRINK_CHANCE` (default 0.10) chance of getting a `crowd_drink` sprite attached as `npc.drink`. Position is recomputed every frame by `_updateDrinkPosition(npc)` so it follows the body through drift and jumps; destroyed on despawn via `_releaseNpc(npc)`.
- `onFishCaught(x, y, typeIdx)` picks up to `CHEER_MAX_REACTORS` NPCs within `CHEER_RANGE_PX` of catch x (closest first) and triggers a random cheer variant on each:
  - **raise** — swap to `'cheer'` pose texture; revert after 400–700 ms if the sprite still shows that texture (pool-safe).
  - **jump** — yoyo tween y up by `CHEER_JUMP_PX`.
  - **shout** — transient `!` text label above the NPC, rises and fades.
  - **combo** — raise + jump simultaneously.
- `_releaseSprite` kills active tweens before pooling the sprite so a despawning jumper doesn't reset the next reuser's y.

### Big-fish herald

Big fish are delayed by `HERALD_LEAD_MS` (1800 ms, const at top of `game.js`) so a herald can telegraph them. `ParallaxBackground._spawnFish` decides type/x/big, and when `big && this.scene.crowd`:
1. Calls `crowd.onBigFishIncoming(x, typeIdx)` — spawner creates a herald NPC offscreen-right of x wearing the fish's shirt, walking in at `HERALD_WALK_PX_PER_FRAME`. Heralds live in `this.heralds`, not the drifting `active` list.
2. Schedules `_spawnFishAt(x, type, true)` on a delayed call so the fish actually pushes into the water after the herald has arrived.

On catch:
- `GameScene._catchFish` passes `big` as the 4th arg to `onFishCaught`.
- If `big`, the spawner finds the matching herald (shirt === type, within `HERALD_MATCH_RANGE_PX`) and calls `_celebrateHerald`: cheer texture, chained `BIG_CELEBRATE_JUMPS` jumps, a "WOOHOO!" label that scale-pulses in then fades out, then the herald walks off.

On miss (`_updateFish` sees `f.progress >= 1` with `f.big`): spawner's `onBigFishExpired` flips the matching herald to `walking_out` and they exit left.

### Catch sound (`GameScene._catchSound`)

Called from `GameScene._catchFish`. Rising C-E-G-C triangle arpeggio with a high sine sparkle on top. Big-fish catches pitch down to 0.7× for added heft. Uses the scene's own `_getAC()` AudioContext (separate from the one on `ParallaxBackground`).

---

## Architecture

### Constants (top of `game.js`)

- `W = 800, H = 450` — canvas size
- `RIVER_Y = 310, RIVER_H = 60, RIVER_MID = 340` — river band
- `HERALD_LEAD_MS = 1800` — big-fish spawn delay so the crowd herald can walk in
- `FISH_TYPES` — array of 10 fish descriptors (see Fish section)

### Class: `ParallaxBackground`

Shared by both scenes. Constructed with `new ParallaxBackground(scene)`.

Responsibilities:
- Bakes all background textures once using Canvas 2D API, then reuses them via `scene.textures.addCanvas()`. Texture keys are prefixed `bg_`.
- Creates scrolling tile sprites for: far mountains, mid mountains, clouds, hills, river + river glint, road.
- Owns the drifting `this.sun` image (no longer static).
- Manages all fish: spawning, sprite pool, animation, shadows, splash particles/rings, splash sounds, tail wiggle, hit-stop freeze.
- Manages ambient birds (`this.birds`) and their next-spawn timer.
- `update(delta)` advances the sun along its arc, each layer's `tilePositionX`, the glint's `tilePositionY` wobble, then calls `_updateBirds()` and `_updateFish()`.

**Background layers (back → front):**

| Depth | Key | Description | Scroll px/frame |
|-------|-----|-------------|----------------|
| 0   | `bg_sky` | Blue gradient (static image) | 0 |
| 1   | `bg_sun` | Radial-gradient sun disk, drifts across sky (`this.sun`, tracked via `this.sunT`) | — |
| 2   | `bg_farMtn` | Grey-green distant mountains + haze | 0.3 |
| 3   | `bg_midMtn` | Darker green mid mountains | 0.6 |
| 3.5 | — | Bird V-silhouettes (one `Graphics` per bird; ~20–60 s between flyovers) | flight tween |
| 4   | `bg_clouds` | White puffy clouds | 0.35 |
| 5   | `bg_hills` | Green hills + pine tree silhouettes | 1.2 |
| 6   | `bg_river` | Blue river with baked glint streaks | 1.5 |
| 6.5 | `bg_river_glint` | Animated shimmer overlay — scrolls slightly faster than river, wobbles on Y | 1.72 + Y sine |
| 7   | `bg_road` | Sandy road with tyre tracks | 2.0 |
| 8   | — | `fishGfx` Graphics object — fish shadows (every frame) + splash particles & rings | — |
| 9   | — | One-shot shockwave rings spawned on catch (auto-destroyed after 260 ms tween) | — |
| 50  | `bg_scanlines` | Subtle CRT scanline overlay | 0 |

**Sun drift:** `update()` advances `this.sunT += dt * 0.00012` (wraps 0→1 in ~2.3 min at 60 fps). Position: `x = 80 + sunT*(W-160)`, `y = 110 - sin(sunT*π)*80`. Palette never shifts — stays bright daytime.

**Water shimmer:** `bg_river_glint` is a transparent tilesprite with 10 brighter glint rectangles. Its `tilePositionY` is driven by `sin(performance.now() * 0.0018) * 1.4` for a subtle up/down wobble on top of horizontal scroll.

**Birds:** `_spawnBird()` + `_updateBirds(dt)` manage a small list of `{g, x, y, speed, size, phase}` entries. Each frame the bird's Graphics is cleared and redrawn with a flap angle from `sin(performance.now()*0.012 + phase)`. Birds despawn once `x > W + 30`.

### Class: `MainMenuScene` (key: `'MainMenu'`)

Title screen. Shows "HELLO / WORLD" text with a START button. Clicking START fades out
and starts `GameScene`. Background runs `ParallaxBackground`. Also calls `Crowd.buildTextures(this)` so the first gameplay frame doesn't stutter; the crowd itself does not spawn on the title screen.

### Class: `GameScene` (key: `'Game'`)

Main gameplay scene.

- `create()` builds: parallax background, crowd textures + spawner, fire particle texture, HELLO WORLD letters, fire emitters, trail emitters, fish icon textures, the dex table, and input handlers.
- `update()` runs the parallax background, ticks the crowd spawner, updates the FPS counter, and follows trail emitters to flying letters.
- `_catchFish(fishIdx)` plays `_catchSound(big)`, notifies the crowd via `this.crowd.onFishCaught(x, y, type, big)`, then bumps the dex.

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
- `spd` — speed multiplier (capped so any jump lasts ≥ 0.66 s — fast fish stay catchable)
- `spin` — total radians of rotation over the jump
- `shape` — optional special shape renderer
- `spot` — optional spot colour (drawn on body)

**Per-fish spawn state** (set in `_spawnFish`, not in `FISH_TYPES`):
- `phase` — random radians used to desync the tail-wiggle `scaleX` pulse across fish
- `splashedExit` / `splashedEntry` — once-fired flags for exit/entry splash triggers

### Spawning & unlock

- Only type 0 is unlocked at start (`unlockedTypes = 1`).
- Each letter tap calls `unlockNextFish()`, incrementing `unlockedTypes` up to 10.
- Catch 3 of a normal fish to unlock the "big" variant (35% spawn chance, 1.9× size,
  0.7× speed, 1.3× arc height).
- Spawn timer: random 25–45 frames between fish.
- `_spawnFish()` rolls type/x/big, then either immediately calls `_spawnFishAt(x, type, big)` or — when it's a big fish and the scene has a crowd — notifies the crowd via `onBigFishIncoming(x, type)` and schedules the actual spawn `HERALD_LEAD_MS` later so the herald can walk in first.
- When a fish expires uncaught (`progress >= 1`) and it was big, `_updateFish` calls `crowd.onBigFishExpired(x, type)` so the herald exits.

### Sprite pool

Fish are rendered as `Image` sprites (not redrawn every frame via Graphics):
- `_buildFishTextures()` bakes `fish_river_0..9` (140×90) and `fish_river_eel_0..7`
  (8 frames, 140×90) once using a temporary Graphics redirected via the `fishGfx` swap trick.
- `_getFishSprite(key)` / `_releaseFishSprite(sprite)` manage a pool array.
- Per frame: sprite `setPosition` + `setRotation`; eel cycles frames by index derived from `progress`.
- `fishGfx` Graphics is used for per-frame fish **shadows** (dark ellipse at `RIVER_MID`, shrinks/fades with arc height) and splash rings/droplets.
- **Tail wiggle:** non-eel fish get a `scaleX = 1 + 0.055 * sin(performance.now()*0.012 + phase)` pulse each frame so they don't look rigid. Eels already deform via 8-frame cycling and are skipped.

### Splash visuals

Each splash pushes a `{x, t, drops, size}` entry onto `this.splashes`. `_drawSplash` renders:
- A primary white ellipse ring expanding outward from `RIVER_MID` with alpha fading.
- A **second, larger shockwave ring** at phase `t - 0.15` (radius ~1.6× the primary, ~58% of its alpha).
- Per-droplet ballistic arc with gravity; droplets clip at `RIVER_MID + 3`.

### Splash sounds

- `_getAC()` — lazily creates/reuses a shared `AudioContext` on `ParallaxBackground`.
- `_playSplashSound(size, splashType)` — sine wave that pitches down quickly.
  - Exit (fish leaving water): higher freq, shorter (0.09 s).
  - Entry (fish landing): lower freq, longer thump (0.18 s).
  - Bigger fish → lower base pitch.

### Catching fish

Click on a fish while it's in mid-air (progress 0.06–0.93). All visual feedback fires from `_catchFish(fishIdx)` in `GameScene`:

- **Fire particle burst** at the catch position (`fireEmitters[0].explode(24, x, y)`).
- **Screen shake** — `cameras.main.shake(70 + size*6 ms, 0.002 + size*0.0004)`, capped at 280 ms / 0.01 amplitude so minnows feel different from shadows/swordfish.
- **Hit-stop** — sets `bg.hitStopUntil = performance.now() + 60`. `_updateFish` early-returns (after clearing `fishGfx`) while that timestamp is in the future, freezing all fish/splash progression for ~60 ms.
- **Shockwave ring** — `_shockwave(x, y)` adds a white `Graphics` circle at depth 9 and tweens scale 0.2→2.5 + alpha 0.9→0 over 260 ms with `Cubic.easeOut`, destroying itself on complete.
- **Fish whiteout flash** — sprite stays visible with `setTintFill(0xffffff).setAlpha(0.95)` while the fish is already removed from `bg.fishes[]`. A `time.delayedCall(70, …)` then `clearTint()`s, resets alpha, and releases the sprite to the pool.
- Normal catch: increments `fishDex.counts[type]`; reaching 3 unlocks the big variant.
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

- GitHub repo: push `index.html`, `crowd.js`, `crowdSpawner.js`, and `game.js` to `main`.
- GitHub Pages serves the site publicly. No build step — files are served as-is.
- To run locally: use a local HTTP server (e.g. `npx serve .`) — browsers block ES
  module imports and some AudioContext features on `file://` URLs.
