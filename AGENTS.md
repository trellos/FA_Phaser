# Hello World Phaser Game — Plan

## Context
Build a Phaser 3 browser game from scratch in an empty `C:\dev\FA_Phaser` directory. No build tooling — just `index.html` + `game.js` with Phaser loaded from CDN. Art style: Shadow of the Beast (Amiga, 1989) — dark, saturated purples and greens with deep parallax layers.

---

## Files to Create
- `C:\dev\FA_Phaser\index.html`
- `C:\dev\FA_Phaser\game.js`

---

## index.html
- Load Phaser 3.90.0 from cdnjs CDN
- Load Google Fonts "Press Start 2P" (pixel font)
- Body: `background: #0a0015`, flexbox-centered, overflow hidden
- `<script src="game.js">` after Phaser script tag

---

## game.js — GameScene class structure

```
preload()          — empty (all textures generated procedurally)
create()
  createSky()
  createStarsTexture()
  createFarMountainsTexture()
  createMidMountainsTexture()
  createCloudsTexture()
  createHillsTexture()       ← includes pine tree silhouettes
  createRiverTexture()
  createRoadTexture()
  createFireParticleTexture()
  createLetters()
  createFireEmitters()
  setupInputHandlers()
update()           — advance tilePositionX on each layer
playBeep()
jiggleAllLetters()
flyUpLetter(letter)
burstFireOnOtherLetters(excludeIndex)
```

---

## Visual Layers (back → front, all procedural)

| Depth | Layer | Technique | Scroll speed |
|-------|-------|-----------|-------------|
| 0 | Sky | Graphics.fillGradientStyle top `#0a0015` → bottom `#2d0e5e` | static |
| 1 | Stars | ~120 random 1px dots, texture 800×200 | 0.1/frame |
| 2 | Far mountains | Polygon silhouette, `#150a2e`, texture 1600×280 | 0.3 |
| 3 | Mid mountains | Polygon silhouette, `#1e0f40`, texture 1600×220 | 0.6 |
| 4 | Clouds | Overlapping ellipses, `#8b7aad` low alpha, texture 1600×120 | 0.4 |
| 5 | Hills/trees | Rolling fill `#0d1a0a` + pine triangles, texture 1600×180 | 1.2 |
| 6 | River | Solid `#0a1e3d` + highlight streaks, texture 800×60 | 1.5 |
| 7 | Road | Solid `#1a1208` + faint edge lines, texture 800×80 | 2.0 |
| 10 | HELLO WORLD | Individual Text objects, amber `#f0c040` | — |
| 11 | Fire particles | ParticleEmitter, ADD blend | — |

**Y layout (450px canvas):**
```
0–200   Sky/stars
80–200  Clouds
170–450 Far mountains
230–450 Mid mountains
270–450 Hills/trees
310–370 River
370–450 Road
```

**Texture generation pattern:**
```js
const gfx = this.make.graphics({ x:0, y:0, add:false });
// ...draw...
gfx.generateTexture('key', w, h);
gfx.destroy();
this.layerName = this.add.tileSprite(x, y, 800, h, 'key').setOrigin(0,0).setDepth(d);
```

**Mountain polygon algorithm** (used for far + mid mountains):
Generate ~30 control points across texture width with random peak heights, then walk each x-column interpolating between nearest control points + ±2px jitter, build a filled polygon down to texture bottom.

**Pine trees** (hills layer): at the ridge line every ~25–45px, draw 3 stacked triangles (decreasing width upward) in dark green `#081208`.

---

## HELLO WORLD Letters

Each character = separate `Phaser.GameObjects.Text`, individually positioned.

- Font: `"Press Start 2P"`, 52px, color `#f0c040`
- Shadow: `{ color:'#f0a000', blur:12, fill:true }`
- Stroke: `#c07000`, thickness 2
- Centered horizontally, `baseY = 200`
- Each has `.setInteractive({ useHandCursor: true })`
- Store in `this.letters[]`; space character skipped as a visible object but width counted in layout

---

## Interactions

### Click OUTSIDE text → beep + jiggle
**Beep** (Web Audio API):
```js
const ctx = new AudioContext();
const osc = ctx.createOscillator();  // type: 'square', freq: 440Hz
const gain = ctx.createGain();       // 0.3 → exponential ramp to 0.001 over 150ms
osc.connect(gain); gain.connect(ctx.destination);
osc.start(); osc.stop(ctx.currentTime + 0.15);
osc.onended = () => ctx.close();
```

**Jiggle** (timeline tween):
```
angle: 0→5→-5→5→-5→5→0  (80ms per step, Sine easing)
```
Kill existing tweens first to avoid stacking.

**Propagation:** Letter `pointerdown` calls `event.stopPropagation()` so scene-level handler doesn't fire when clicking a letter.

### Click ON a letter → fly up + fire explosion
**Fly up (clicked letter):**
```js
tween: { y: letter.y - 700, alpha: 0, angle: ±30deg }
duration: 800ms, ease: 'Cubic.easeIn'
onComplete: reset position/alpha/angle (invisible teleport)
```

**Fire burst (all OTHER letters):**
- One `ParticleEmitter` per letter (created once in `createFireEmitters()`, `emitting:false`)
- Particle texture: white radial gradient circle 16×16 (procedural)
- Config:
  ```js
  color: [0xff4500, 0xff8c00, 0xffd700, 0xffffff], colorEase: 'quad.out'
  lifespan: 900, angle: {min:250, max:290}  // upward fan
  speed: {min:80, max:220}, scale: {start:0.6, end:0}
  alpha: {start:1, end:0}, gravityY: -40
  blendMode: ADD, frequency: -1 (explode mode)
  ```
- Trigger: `emitter.explode(50, cx, cy)` at each letter's center

---

## Phaser Config
```js
{ type: Phaser.AUTO, width: 800, height: 450,
  backgroundColor: '#0a0015', scene: GameScene,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH } }
```

---

## Verification
1. Open `index.html` in browser — confirm Phaser 800×450 canvas appears
2. Watch parallax layers scroll at different speeds (road fastest, stars slowest)
3. Click background → beep plays + all letters jiggle
4. Click a letter → it flies up and off screen; remaining letters burst fire particles
5. Check no console errors; confirm fire uses additive blending (particles glow brighter when overlapping)
