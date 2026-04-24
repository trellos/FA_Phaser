// =============================================================================
// Hello World — Phaser 3 Game
// =============================================================================

const W = 800, H = 450;
const RIVER_Y = 310, RIVER_H = 60, RIVER_MID = RIVER_Y + RIVER_H / 2;
const HERALD_LEAD_MS = 1800;  // big fish is delayed by this so the herald can walk in first

const FISH_TYPES = [
  // shape, body, fin, aspect(y/x), sm(size), arc(height), spd, spin(radians added over jump)
  { body: 0xa0c890, fin: 0x6a9060, aspect: 0.40, sm: 1.0,  arc: 1.0,  spd: 1.0,  spin: 0   },               // 0 trout
  { body: 0xee4422, fin: 0xff8844, aspect: 0.68, sm: 1.1,  arc: 1.6,  spd: 0.65, spin: 0.2, spot: 0xffeedd }, // 1 koi
  { body: 0x3a5c3a, fin: 0x223322, aspect: 0.15, sm: 2.4,  arc: 0.28, spd: 1.5,  spin: 0,   shape: 'eel'   }, // 2 eel
  { body: 0xf0e040, fin: 0xd0b820, aspect: 0.95, sm: 0.9,  arc: 2.0,  spd: 0.55, spin: 3.5, shape: 'puffer'}, // 3 pufferfish
  { body: 0x2288ee, fin: 0x1166cc, aspect: 0.22, sm: 1.3,  arc: 0.45, spd: 2.0,  spin: 0,   shape: 'sword' }, // 4 swordfish
  { body: 0xd0e8f0, fin: 0x90b8d0, aspect: 0.40, sm: 0.45, arc: 1.1,  spd: 1.7,  spin: 0,   shape: 'school'}, // 5 minnow school
  { body: 0xc8a070, fin: 0x905030, aspect: 0.50, sm: 2.2,  arc: 0.38, spd: 0.6,  spin: 0,   spot: 0xe0c090  }, // 6 carp
  { body: 0x60a8d0, fin: 0x3880b0, aspect: 0.36, sm: 1.0,  arc: 0.55, spd: 1.4,  spin: 0,   shape: 'flyer' }, // 7 flying fish
  { body: 0xe87090, fin: 0xb83060, aspect: 0.40, sm: 1.1,  arc: 1.9,  spd: 1.5,  spin: 2.5  },               // 8 salmon
  { body: 0x182028, fin: 0x080e14, aspect: 0.45, sm: 1.5,  arc: 1.3,  spd: 0.9,  spin: 1.5  },               // 9 shadow
];

// =============================================================================
// ParallaxBackground — shared by MainMenuScene and GameScene
// =============================================================================
class ParallaxBackground {
  constructor(scene) {
    this.scene = scene;
    this._buildTextures();
    this._createLayers();
    this._initFish();
  }

  // ---------------------------------------------------------------------------
  // Texture generation (runs once; subsequent scenes reuse cached textures)
  // ---------------------------------------------------------------------------
  _buildTextures() {
    const T = this.scene.textures;
    if (!T.exists('bg_sky'))    this._buildSky();
    if (!T.exists('bg_sun'))    this._buildSun();
    if (!T.exists('bg_farMtn')) this._buildMountain('bg_farMtn', 1600, 360, '#9ab090', 60, 15, 220, true);
    if (!T.exists('bg_midMtn')) this._buildMountain('bg_midMtn', 1600, 270, '#4a7840', 45, 20, 175, false);
    if (!T.exists('bg_clouds')) this._buildClouds();
    if (!T.exists('bg_hills'))  this._buildHills();
    if (!T.exists('bg_river'))  this._buildRiver();
    if (!T.exists('bg_river_glint')) this._buildRiverGlint();
    if (!T.exists('bg_road'))   this._buildRoad();
  }

  _canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return [c, c.getContext('2d')];
  }

  _buildSky() {
    const [c, ctx] = this._canvas(W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.82);
    g.addColorStop(0, '#1464b4');
    g.addColorStop(1, '#90d8f8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    this.scene.textures.addCanvas('bg_sky', c);
  }

  _buildSun() {
    const r = 34, pad = 112;
    const sz = (r + pad) * 2;
    const [c, ctx] = this._canvas(sz, sz);
    const cx = sz / 2, cy = sz / 2;

    const corona = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 3.1);
    corona.addColorStop(0,   'rgba(255,220,60,0.38)');
    corona.addColorStop(0.4, 'rgba(255,180,30,0.13)');
    corona.addColorStop(1,   'rgba(255,160,0,0)');
    ctx.fillStyle = corona;
    ctx.beginPath(); ctx.arc(cx, cy, r * 3.1, 0, Math.PI * 2); ctx.fill();

    const disk = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
    disk.addColorStop(0,   '#fff8a0');
    disk.addColorStop(0.5, '#ffe040');
    disk.addColorStop(1,   '#ffb820');
    ctx.fillStyle = disk;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

    this.scene.textures.addCanvas('bg_sun', c);
  }

  _buildMountain(key, texW, texH, color, segments, minH, maxH, haze) {
    const [c, ctx] = this._canvas(texW, texH);

    // Build random control points across the width
    const pts = Array.from({ length: segments + 1 }, (_, i) => ({
      x: (i / segments) * texW,
      y: minH + Math.random() * (maxH - minH),
    }));

    const peakAt = x => {
      let lo = pts[0], hi = pts[pts.length - 1];
      for (let i = 0; i < pts.length - 1; i++) {
        if (pts[i].x <= x && pts[i + 1].x >= x) { lo = pts[i]; hi = pts[i + 1]; break; }
      }
      const t = hi.x === lo.x ? 0 : (x - lo.x) / (hi.x - lo.x);
      return lo.y + t * (hi.y - lo.y);
    };

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, texH);
    for (let x = 0; x <= texW; x++) ctx.lineTo(x, peakAt(x));
    ctx.lineTo(texW, texH);
    ctx.closePath();
    ctx.fill();

    if (haze) {
      const hazeG = ctx.createLinearGradient(0, 0, 0, texH * 0.55);
      hazeG.addColorStop(0, 'rgba(144,216,248,0.42)');
      hazeG.addColorStop(1, 'rgba(144,216,248,0)');
      ctx.fillStyle = hazeG;
      ctx.fillRect(0, 0, texW, texH);
    }

    this.scene.textures.addCanvas(key, c);
  }

  _buildClouds() {
    const [c, ctx] = this._canvas(1600, 120);

    const clouds = [
      { cx: 110,  cy: 45, puffs: [{ ox: -50, oy: 10, r: 28 }, { ox: -20, oy: 0,  r: 36 }, { ox: 20,  oy: -5, r: 38 }, { ox: 55,  oy: 5,  r: 28 }, { ox: 80, oy: 12, r: 22 }] },
      { cx: 430,  cy: 35, puffs: [{ ox: -45, oy: 12, r: 24 }, { ox: -15, oy: 2,  r: 30 }, { ox: 22,  oy: -3, r: 34 }, { ox: 52,  oy: 8,  r: 24 }] },
      { cx: 790,  cy: 55, puffs: [{ ox: -40, oy: 8,  r: 26 }, { ox: -10, oy: -2, r: 32 }, { ox: 24,  oy: -6, r: 30 }, { ox: 50,  oy: 4,  r: 22 }] },
      { cx: 1110, cy: 40, puffs: [{ ox: -55, oy: 12, r: 26 }, { ox: -18, oy: 0,  r: 34 }, { ox: 20,  oy: -4, r: 36 }, { ox: 54,  oy: 6,  r: 26 }, { ox: 82, oy: 14, r: 20 }] },
      { cx: 1430, cy: 52, puffs: [{ ox: -40, oy: 10, r: 24 }, { ox: -10, oy: 0,  r: 30 }, { ox: 22,  oy: -2, r: 32 }, { ox: 48,  oy: 6,  r: 22 }] },
    ];

    clouds.forEach(cloud => {
      cloud.puffs.forEach(p => {
        const g = ctx.createRadialGradient(
          cloud.cx + p.ox, cloud.cy + p.oy - p.r * 0.3, p.r * 0.3,
          cloud.cx + p.ox, cloud.cy + p.oy, p.r
        );
        g.addColorStop(0,   'rgba(255,252,240,0.95)');
        g.addColorStop(0.7, 'rgba(220,235,250,0.85)');
        g.addColorStop(1,   'rgba(180,200,230,0.40)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cloud.cx + p.ox, cloud.cy + p.oy, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    this.scene.textures.addCanvas('bg_clouds', c);
  }

  _buildHills() {
    const texW = 1600, texH = 180;
    const [c, ctx] = this._canvas(texW, texH);

    const pts = Array.from({ length: 21 }, (_, i) => ({
      x: (i / 20) * texW,
      y: 22 + Math.random() * 48,
    }));

    const peakAt = x => {
      let lo = pts[0], hi = pts[pts.length - 1];
      for (let i = 0; i < pts.length - 1; i++) {
        if (pts[i].x <= x && pts[i + 1].x >= x) { lo = pts[i]; hi = pts[i + 1]; break; }
      }
      const t = hi.x === lo.x ? 0 : (x - lo.x) / (hi.x - lo.x);
      return lo.y + t * (hi.y - lo.y);
    };

    // Hill body
    ctx.fillStyle = '#2e7d22';
    ctx.beginPath();
    ctx.moveTo(0, texH);
    for (let x = 0; x <= texW; x++) ctx.lineTo(x, peakAt(x));
    ctx.lineTo(texW, texH);
    ctx.closePath();
    ctx.fill();

    // Sunlit ridge highlight
    ctx.strokeStyle = 'rgba(120,210,80,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= texW; x++) {
      x === 0 ? ctx.moveTo(x, peakAt(x)) : ctx.lineTo(x, peakAt(x));
    }
    ctx.stroke();

    // Pine trees along the ridge
    ctx.fillStyle = '#1a5010';
    let tx = 10;
    while (tx < texW - 10) {
      const ty = peakAt(tx);
      const h = 24 + Math.random() * 22;
      this._drawPine(ctx, tx, ty, h);
      tx += 18 + Math.random() * 32;
    }

    this.scene.textures.addCanvas('bg_hills', c);
  }

  _drawPine(ctx, tx, ty, h) {
    const w = h * 0.65;
    [
      [tx, ty - h,       tx - w * 0.25, ty - h * 0.55, tx + w * 0.25, ty - h * 0.55],
      [tx, ty - h * 0.62, tx - w * 0.42, ty - h * 0.22, tx + w * 0.42, ty - h * 0.22],
      [tx, ty - h * 0.28, tx - w * 0.58, ty,            tx + w * 0.58, ty           ],
    ].forEach(([x1, y1, x2, y2, x3, y3]) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3);
      ctx.closePath(); ctx.fill();
    });
  }

  _buildRiver() {
    const [c, ctx] = this._canvas(800, RIVER_H);
    const g = ctx.createLinearGradient(0, 0, 0, RIVER_H);
    g.addColorStop(0,   '#30b0e8');
    g.addColorStop(0.5, '#1e9ad6');
    g.addColorStop(1,   '#1078a8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 800, RIVER_H);

    // Sun-glint highlights
    for (let i = 0; i < 8; i++) {
      const alpha = (0.5 + Math.random() * 0.35).toFixed(2);
      ctx.fillStyle = `rgba(160,225,255,${alpha})`;
      ctx.fillRect(Math.random() * 800, 8 + Math.random() * 28, 30 + Math.random() * 60, 2);
    }

    // Foam at top edge
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(0, 0, 800, 3);

    this.scene.textures.addCanvas('bg_river', c);
  }

  _buildRiverGlint() {
    const [c, ctx] = this._canvas(800, RIVER_H);
    ctx.clearRect(0, 0, 800, RIVER_H);
    for (let i = 0; i < 10; i++) {
      const alpha = (0.45 + Math.random() * 0.35).toFixed(2);
      ctx.fillStyle = `rgba(200,240,255,${alpha})`;
      ctx.fillRect(Math.random() * 800, 6 + Math.random() * 34, 24 + Math.random() * 70, 2);
    }
    this.scene.textures.addCanvas('bg_river_glint', c);
  }

  _buildRoad() {
    const [c, ctx] = this._canvas(800, 80);
    const g = ctx.createLinearGradient(0, 0, 0, 80);
    g.addColorStop(0, '#b88840');
    g.addColorStop(1, '#a07840');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 800, 80);

    // Tyre tracks
    ctx.strokeStyle = 'rgba(140,100,50,0.6)';
    ctx.lineWidth = 3;
    ctx.setLineDash([32, 24]);
    ctx.beginPath(); ctx.moveTo(0, 28); ctx.lineTo(800, 28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 52); ctx.lineTo(800, 52); ctx.stroke();
    ctx.setLineDash([]);

    // Road edge
    ctx.strokeStyle = 'rgba(200,160,80,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(800, 5); ctx.stroke();

    this.scene.textures.addCanvas('bg_road', c);
  }

  // ---------------------------------------------------------------------------
  // Layer setup
  // ---------------------------------------------------------------------------
  _createLayers() {
    const s = this.scene;

    // Static backgrounds
    s.add.image(0, 0, 'bg_sky').setOrigin(0, 0).setDepth(0);
    this.sun = s.add.image(660, 70, 'bg_sun').setOrigin(0.5).setDepth(1);
    this.sunT = 0.906; // starts near (660, 86), roughly matching the old fixed position

    // Scrolling layers
    this.farMtn = s.add.tileSprite(0, H - 360, W, 360, 'bg_farMtn').setOrigin(0, 0).setDepth(2);
    this.midMtn = s.add.tileSprite(0, H - 270, W, 270, 'bg_midMtn').setOrigin(0, 0).setDepth(3);
    this.clouds = s.add.tileSprite(0, 60,      W, 120, 'bg_clouds').setOrigin(0, 0).setDepth(4);
    this.hills  = s.add.tileSprite(0, H - 180, W, 180, 'bg_hills' ).setOrigin(0, 0).setDepth(5);
    this.river      = s.add.tileSprite(0, RIVER_Y, W, RIVER_H, 'bg_river').setOrigin(0, 0).setDepth(6);
    this.riverGlint = s.add.tileSprite(0, RIVER_Y, W, RIVER_H, 'bg_river_glint').setOrigin(0, 0).setDepth(6.5);
    this.road       = s.add.tileSprite(0, 370,     W, 80,  'bg_road'  ).setOrigin(0, 0).setDepth(7);

    // Fish drawing surface
    this.fishGfx = s.add.graphics().setDepth(8);

    // Scanline overlay — baked into a canvas texture, shown as a static image
    if (!s.textures.exists('bg_scanlines')) {
      const sc = document.createElement('canvas');
      sc.width = W; sc.height = H;
      const sctx2 = sc.getContext('2d');
      sctx2.fillStyle = 'rgba(0,0,0,0.06)';
      for (let y = 0; y < H; y += 2) sctx2.fillRect(0, y, W, 1);
      s.textures.addCanvas('bg_scanlines', sc);
    }
    s.add.image(0, 0, 'bg_scanlines').setOrigin(0, 0).setDepth(50);
  }

  // ---------------------------------------------------------------------------
  // Fish
  // ---------------------------------------------------------------------------
  _initFish() {
    this.fishes          = [];
    this.splashes        = [];
    this.fishSpritePool  = [];
    this.bigUnlocked     = Array(10).fill(false);
    this.unlockedTypes   = 1;
    this.nextFishIn      = 10 + Math.floor(Math.random() * 15);
    this.hitStopUntil    = 0;
    this._buildFishTextures();

    // Birds — occasional ambient flyovers
    this.birds       = [];
    this.birdNextIn  = 60 * (5 + Math.random() * 15); // first bird after 5-20 s
  }

  _spawnBird() {
    const y     = 35 + Math.random() * 95;
    const speed = 0.9 + Math.random() * 0.7; // px per 60fps-frame
    const size  = 3 + Math.random() * 2;
    const g     = this.scene.add.graphics().setDepth(3.5);
    this.birds.push({ g, x: -30, y, speed, size, phase: Math.random() * 10 });
  }

  _updateBirds(dt) {
    this.birdNextIn -= dt;
    if (this.birdNextIn <= 0) {
      this._spawnBird();
      this.birdNextIn = 60 * (20 + Math.random() * 40); // next in 20-60 s
    }

    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      b.x += b.speed * dt;
      if (b.x > W + 30) {
        b.g.destroy();
        this.birds.splice(i, 1);
        continue;
      }
      // Flap: angle oscillates between ~-18° and ~-45° from horizontal
      const flap = Math.sin(performance.now() * 0.012 + b.phase);
      const wing = 0.5 + flap * 0.28; // 0.22 .. 0.78
      const s    = b.size;
      b.g.clear();
      b.g.lineStyle(1.3, 0x203040, 0.85);
      b.g.beginPath();
      b.g.moveTo(b.x - s * 2, b.y + s * wing);
      b.g.lineTo(b.x,         b.y - s * 0.2);
      b.g.lineTo(b.x + s * 2, b.y + s * wing);
      b.g.strokePath();
    }
  }

  unlockNextFish() {
    if (this.unlockedTypes < 10) this.unlockedTypes++;
  }

  _buildFishTextures() {
    const TEX_W = 140, TEX_H = 90, BASE = 20;
    FISH_TYPES.forEach((_, i) => {
      // Non-eel: one static texture
      if (FISH_TYPES[i].shape !== 'eel') {
        const key = `fish_river_${i}`;
        if (!this.scene.textures.exists(key)) {
          const g = this.scene.make.graphics({ add: false });
          const saved = this.fishGfx; this.fishGfx = g;
          this._drawFish({ type: i, size: BASE, progress: 0.5, spin: 0, big: false }, TEX_W / 2, TEX_H / 2, 0);
          this.fishGfx = saved;
          g.generateTexture(key, TEX_W, TEX_H);
          g.destroy();
        }
      } else {
        // Eel: 8 animation frames
        for (let f = 0; f < 8; f++) {
          const key = `fish_river_eel_${f}`;
          if (!this.scene.textures.exists(key)) {
            const g = this.scene.make.graphics({ add: false });
            const saved = this.fishGfx; this.fishGfx = g;
            this._drawFish({ type: 2, size: BASE, progress: f / 20, spin: 0, big: false }, TEX_W / 2, TEX_H / 2, 0);
            this.fishGfx = saved;
            g.generateTexture(key, TEX_W, TEX_H);
            g.destroy();
          }
        }
      }
    });
  }

  _getFishSprite(key) {
    let s = this.fishSpritePool.pop();
    if (s) { s.setTexture(key).setVisible(true); }
    else    { s = this.scene.add.image(0, 0, key).setDepth(8); }
    return s;
  }

  _releaseFishSprite(sprite) {
    if (!sprite) return;
    sprite.setVisible(false);
    this.fishSpritePool.push(sprite);
  }

  _spawnFish() {
    const type = Math.floor(Math.random() * this.unlockedTypes);
    const big  = this.bigUnlocked[type] && Math.random() < 0.35;
    const x    = 60 + Math.random() * (W - 120);

    // Big fish get telegraphed by a crowd herald; delay the real spawn so the
    // herald can walk in first.
    if (big && this.scene.crowd) {
      this.scene.crowd.onBigFishIncoming(x, type);
      this.scene.time.delayedCall(HERALD_LEAD_MS, () => this._spawnFishAt(x, type, true));
      return;
    }
    this._spawnFishAt(x, type, big);
  }

  _spawnFishAt(x, type, big) {
    const ft      = FISH_TYPES[type];
    const spinDir = Math.random() < 0.5 ? 1 : -1;
    const size    = (10 + Math.random() * 8) * ft.sm * (big ? 1.9 : 1);
    const initKey = ft.shape === 'eel' ? 'fish_river_eel_0' : `fish_river_${type}`;
    const sprite  = this._getFishSprite(initKey);
    sprite.setScale(size / 20).setVisible(false); // hidden until first arcY computed
    this.fishes.push({
      x,
      progress:      0,
      speed:         Math.min((0.016 + Math.random() * 0.012) * ft.spd * (big ? 0.7 : 1), 1 / 40),
      arcHeight:     (55  + Math.random() * 45) * ft.arc * (big ? 1.3 : 1),
      size,
      type,
      spin:          ft.spin * spinDir,
      big,
      sprite,
      phase:         Math.random() * Math.PI * 2,
      splashedExit:  false,
      splashedEntry: false,
    });
  }

  _updateFish(dt) {
    // Graphics only needed for splashes + shadows now — always clear so no smear
    this.fishGfx.clear();

    // Hit-stop: briefly freeze fish/splash progression after a catch
    if (performance.now() < this.hitStopUntil) return;

    this.nextFishIn -= dt;
    if (this.nextFishIn <= 0) {
      this._spawnFish();
      this.nextFishIn = 25 + Math.floor(Math.random() * 45);
    }

    for (let i = this.fishes.length - 1; i >= 0; i--) {
      const f = this.fishes[i];
      f.progress += f.speed * dt;

      if (f.progress >= 1) {
        if (f.big && this.scene.crowd) this.scene.crowd.onBigFishExpired(f.x, f.type);
        this._releaseFishSprite(f.sprite);
        this.fishes.splice(i, 1);
        continue;
      }

      const arcT     = Math.sin(f.progress * Math.PI);
      const arcY     = RIVER_MID - arcT * f.arcHeight;
      const baseTilt = -arcT * 1.1 * Math.sign(0.5 - f.progress);
      const tilt     = baseTilt + f.spin * f.progress * Math.PI;

      // Fish shadow on the water: smaller/fainter the higher the fish is arcing
      if (f.progress > 0.04 && f.progress < 0.96) {
        const shadowAlpha = 0.32 * (1 - arcT * 0.7);
        const shadowRx    = f.size * (1.4 - arcT * 0.4);
        const shadowRy    = f.size * (0.42 - arcT * 0.18);
        this.fishGfx.fillStyle(0x000000, shadowAlpha);
        this.fishGfx.fillEllipse(f.x, RIVER_MID + 3, shadowRx * 2, shadowRy * 2);
      }

      if (!f.splashedExit  && f.progress >= 0.05) { f.splashedExit  = true; this._splash(f.x, f.size, 'exit');  }
      if (!f.splashedEntry && f.progress >= 0.90) { f.splashedEntry = true; this._splash(f.x, f.size, 'entry'); }

      // Update sprite — eel cycles through 8 animation frames
      const isEel = FISH_TYPES[f.type].shape === 'eel';
      if (isEel) {
        const fi = Math.floor(((f.progress * 5) % 2) * 4) % 8;
        f.sprite.setTexture(`fish_river_eel_${fi}`);
      }
      f.sprite.setVisible(true).setPosition(f.x, arcY).setRotation(tilt);

      // Tail wiggle — subtle scaleX pulse so non-eel fish don't look rigid.
      // Eel already deforms procedurally via 8-frame cycling, so skip it.
      if (!isEel) {
        const baseScale = f.size / 20;
        const wiggle    = 1 + 0.055 * Math.sin(performance.now() * 0.012 + f.phase);
        f.sprite.setScale(baseScale * wiggle, baseScale);
      }
    }

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      sp.t += 0.05 * dt;
      if (sp.t >= 1) { this.splashes.splice(i, 1); continue; }
      this._drawSplash(sp);
    }
  }

  _getAC() {
    if (!this._ac || this._ac.state === 'closed') {
      this._ac = new (window.AudioContext || window.webkitAudioContext)();
    }
    return this._ac;
  }

  _playSplashSound(size, splashType) {
    try {
      const ac   = this._getAC();
      const osc  = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain);
      gain.connect(ac.destination);

      const isExit = splashType === 'exit';
      // bigger fish → lower pitch; exit splash is higher/shorter, entry is lower/thumpier
      const baseFreq = isExit ? 700 : 320;
      const freq     = Math.max(80, baseFreq / (size / 14));
      const vol      = Math.min(0.28, 0.06 + size * 0.008);
      const dur      = isExit ? 0.09 : 0.18;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.28, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.start(ac.currentTime);
      osc.stop(ac.currentTime + dur);
    } catch (e) { /* no AudioContext */ }
  }

  _splash(x, size, splashType) {
    this._playSplashSound(size, splashType);
    const n     = Math.max(5, Math.floor(size * 0.9));
    const speed = 55 + size * 3.5;
    const drops = Array.from({ length: n }, () => {
      const a = -Math.PI + Math.random() * Math.PI;
      const v = speed * (0.55 + Math.random() * 0.9);
      return { vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.7, r: 1.2 + Math.random() * (size * 0.1) };
    });
    this.splashes.push({ x, t: 0, drops, size });
  }

  _drawSplash(sp) {
    const g   = this.fishGfx;
    const inv = 1 - sp.t;
    const grav = 130;

    g.lineStyle(1.2, 0xffffff, inv * 0.38);
    g.strokeEllipse(sp.x, RIVER_MID, sp.t * sp.size * 7, sp.t * sp.size * 2.5);

    // Second, larger shockwave ring (delayed phase, lower opacity)
    const t2 = Math.max(0, sp.t - 0.15);
    if (t2 > 0) {
      const inv2 = 1 - t2;
      g.lineStyle(1, 0xffffff, inv2 * 0.22);
      g.strokeEllipse(sp.x, RIVER_MID, t2 * sp.size * 11.2, t2 * sp.size * 4);
    }

    sp.drops.forEach(d => {
      const px = sp.x + d.vx * sp.t;
      const py = RIVER_MID + d.vy * sp.t + grav * sp.t * sp.t;
      if (py > RIVER_MID + 3) return;
      g.fillStyle(0xb8e8ff, inv * 0.88);
      g.fillCircle(px, py, d.r * inv);
    });
  }

  _drawFish(f, x, y, tilt) {
    const g  = this.fishGfx;
    const ft = FISH_TYPES[f.type] || FISH_TYPES[0];
    const s  = f.size;
    switch (ft.shape) {
      case 'eel':    this._fishEel(g, x, y, tilt, ft, s, f.progress); break;
      case 'puffer': this._fishPuffer(g, x, y, tilt, ft, s); break;
      case 'sword':  this._fishSword(g, x, y, tilt, ft, s); break;
      case 'school': this._fishSchool(g, x, y, tilt, ft, s); break;
      case 'flyer':  this._fishFlyer(g, x, y, tilt, ft, s); break;
      default:       this._fishBase(g, x, y, tilt, ft, s); break;
    }
  }

  _fishBase(g, x, y, tilt, ft, s) {
    const asp = ft.aspect || 0.42;
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    const rot = (px, py) => ({ x: x + px * cos - py * sin, y: y + px * sin + py * cos });

    g.fillStyle(ft.body, 0.92);
    const bPts = [];
    for (let a = 0; a < Math.PI * 2; a += 0.22) {
      bPts.push(rot(Math.cos(a) * s, Math.sin(a) * s * asp));
    }
    g.fillPoints(bPts, true);

    if (ft.spot !== undefined) {
      g.fillStyle(ft.spot, 0.65);
      const sp = rot(s * 0.18, -s * asp * 0.15);
      g.fillCircle(sp.x, sp.y, s * 0.3);
    }

    const [t1, t2, t3] = [rot(-s, 0), rot(-s * 1.6, -s * asp), rot(-s * 1.6, s * asp)];
    g.fillStyle(ft.fin, 0.85);
    g.fillTriangle(t1.x, t1.y, t2.x, t2.y, t3.x, t3.y);

    const [d1, d2, d3] = [rot(-s * 0.1, -s * asp), rot(s * 0.28, -s * asp * 1.9), rot(s * 0.6, -s * asp)];
    g.fillStyle(ft.fin, 0.7);
    g.fillTriangle(d1.x, d1.y, d2.x, d2.y, d3.x, d3.y);

    g.fillStyle(0xffffff, 0.4);
    const shPts = [];
    for (let a = 0; a < Math.PI * 2; a += 0.4) {
      shPts.push(rot(s * 0.18 + Math.cos(a) * s * 0.2, -s * asp * 0.2 + Math.sin(a) * s * asp * 0.32));
    }
    g.fillPoints(shPts, true);

    const eye = rot(s * 0.52, -s * asp * 0.15);
    g.fillStyle(0x111111, 1);
    g.fillCircle(eye.x, eye.y, Math.max(1.5, s * 0.1));
  }

  _fishEel(g, x, y, tilt, ft, s, progress) {
    const nSeg  = 13;
    const r0    = s * 0.22;
    const hLen  = s * 1.85;
    const phase = progress * Math.PI * 5;
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    const rot = (px, py) => ({ x: x + px * cos - py * sin, y: y + px * sin + py * cos });

    const segs = Array.from({ length: nSeg }, (_, i) => {
      const t   = i / (nSeg - 1);
      const lpx = hLen - t * hLen * 2;
      const lpy = Math.sin(t * Math.PI * 2.6 + phase) * r0 * 2.6 * Math.sin(t * Math.PI * 0.9 + 0.25);
      const r   = r0 * (1 - t * 0.58);
      return { w: rot(lpx, lpy), lpy, r, t };
    });

    // Draw tail → head (head on top)
    for (let i = nSeg - 1; i >= 0; i--) {
      const { w, r } = segs[i];
      g.fillStyle(i % 2 === 0 ? ft.body : ft.fin, 0.9);
      g.fillCircle(w.x, w.y, r);
      if (i % 2 === 0) { g.fillStyle(0xffffff, 0.11); g.fillCircle(w.x, w.y, r * 0.5); }
    }

    // Head
    const h = segs[0];
    g.fillStyle(ft.body, 1);
    g.fillCircle(h.w.x, h.w.y, h.r * 1.38);

    // Yellow reptile eye
    const eyeX = h.w.x + sin * h.r * 0.58;
    const eyeY = h.w.y - cos * h.r * 0.58;
    g.fillStyle(0xddff00, 1);
    g.fillCircle(eyeX, eyeY, h.r * 0.44);
    g.fillStyle(0x111111, 1);
    g.fillCircle(eyeX, eyeY, h.r * 0.24);
    g.fillStyle(0xffffff, 0.7);
    g.fillCircle(eyeX - h.r * 0.1, eyeY - h.r * 0.1, h.r * 0.1);
  }

  _fishPuffer(g, x, y, tilt, ft, s) {
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    const rot = (px, py) => ({ x: x + px * cos - py * sin, y: y + px * sin + py * cos });

    g.fillStyle(ft.body, 0.92);
    const bPts = [];
    for (let a = 0; a < Math.PI * 2; a += 0.18) {
      const r = s * (1 + 0.14 * Math.sin(a * 8));
      bPts.push(rot(Math.cos(a) * r, Math.sin(a) * r));
    }
    g.fillPoints(bPts, true);

    g.lineStyle(1.5, ft.fin, 0.85);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const inner = rot(Math.cos(a) * s * 0.88, Math.sin(a) * s * 0.88);
      const outer = rot(Math.cos(a) * s * 1.38, Math.sin(a) * s * 1.38);
      g.beginPath(); g.moveTo(inner.x, inner.y); g.lineTo(outer.x, outer.y); g.strokePath();
    }

    const [t1, t2, t3] = [rot(-s, 0), rot(-s * 1.35, -s * 0.28), rot(-s * 1.35, s * 0.28)];
    g.fillStyle(ft.fin, 0.8);
    g.fillTriangle(t1.x, t1.y, t2.x, t2.y, t3.x, t3.y);

    const eye = rot(s * 0.48, -s * 0.14);
    g.fillStyle(0x111111, 1);
    g.fillCircle(eye.x, eye.y, s * 0.14);
    g.fillStyle(0xffffff, 0.6);
    g.fillCircle(eye.x - s * 0.04, eye.y - s * 0.04, s * 0.05);
  }

  _fishSword(g, x, y, tilt, ft, s) {
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    const rot = (px, py) => ({ x: x + px * cos - py * sin, y: y + px * sin + py * cos });

    g.fillStyle(ft.body, 0.92);
    const bPts = [];
    for (let a = 0; a < Math.PI * 2; a += 0.25) {
      bPts.push(rot(Math.cos(a) * s, Math.sin(a) * s * 0.24));
    }
    g.fillPoints(bPts, true);

    const [b1, b2, b3] = [rot(s, -s * 0.07), rot(s * 2.5, 0), rot(s, s * 0.07)];
    g.fillStyle(ft.body, 0.82);
    g.fillTriangle(b1.x, b1.y, b2.x, b2.y, b3.x, b3.y);

    g.fillStyle(ft.fin, 0.8);
    const dPts = [rot(-s * 0.3, -s * 0.24), rot(0, -s * 1.05), rot(s * 0.5, -s * 0.52), rot(s * 0.5, -s * 0.24)];
    g.fillPoints(dPts, true);

    const [t1a, t2a, t3a] = [rot(-s * 0.9, 0), rot(-s * 1.7, -s * 0.52), rot(-s * 1.15, -s * 0.05)];
    const [t1b, t2b, t3b] = [rot(-s * 0.9, 0), rot(-s * 1.7,  s * 0.52), rot(-s * 1.15,  s * 0.05)];
    g.fillStyle(ft.fin, 0.85);
    g.fillTriangle(t1a.x, t1a.y, t2a.x, t2a.y, t3a.x, t3a.y);
    g.fillTriangle(t1b.x, t1b.y, t2b.x, t2b.y, t3b.x, t3b.y);

    const eye = rot(s * 0.55, -s * 0.07);
    g.fillStyle(0x111111, 1);
    g.fillCircle(eye.x, eye.y, s * 0.09);
  }

  _fishSchool(g, x, y, tilt, ft, s) {
    [[0, 0, 1.0], [-s * 0.9, -s * 0.55, 0.88], [s * 0.65, s * 0.5, 0.97]].forEach(([dx, dy, sc]) => {
      this._fishBase(g, x + dx, y + dy, tilt, ft, s * sc);
    });
  }

  _fishFlyer(g, x, y, tilt, ft, s) {
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    const rot = (px, py) => ({ x: x + px * cos - py * sin, y: y + px * sin + py * cos });

    g.fillStyle(ft.body, 0.92);
    const bPts = [];
    for (let a = 0; a < Math.PI * 2; a += 0.25) {
      bPts.push(rot(Math.cos(a) * s, Math.sin(a) * s * 0.35));
    }
    g.fillPoints(bPts, true);

    g.fillStyle(ft.fin, 0.48);
    g.fillPoints([rot(-s * 0.1, -s * 0.35), rot(s * 0.55,  -s * 1.7), rot(s * 0.38, -s * 0.35)], true);
    g.fillPoints([rot(-s * 0.1,  s * 0.35), rot(s * 0.55,   s * 1.7), rot(s * 0.38,  s * 0.35)], true);

    const [t1, t2, t3] = [rot(-s, 0), rot(-s * 1.55, -s * 0.4), rot(-s * 1.55, s * 0.4)];
    g.fillStyle(ft.fin, 0.85);
    g.fillTriangle(t1.x, t1.y, t2.x, t2.y, t3.x, t3.y);

    const [d1, d2, d3] = [rot(-s * 0.1, -s * 0.35), rot(s * 0.25, -s * 0.75), rot(s * 0.55, -s * 0.35)];
    g.fillStyle(ft.fin, 0.7);
    g.fillTriangle(d1.x, d1.y, d2.x, d2.y, d3.x, d3.y);

    g.fillStyle(0xffffff, 0.38);
    const shPts = [];
    for (let a = 0; a < Math.PI * 2; a += 0.4) {
      shPts.push(rot(s * 0.16 + Math.cos(a) * s * 0.18, -s * 0.1 + Math.sin(a) * s * 0.11));
    }
    g.fillPoints(shPts, true);

    const eye = rot(s * 0.52, -s * 0.07);
    g.fillStyle(0x111111, 1);
    g.fillCircle(eye.x, eye.y, s * 0.1);
  }

  // ---------------------------------------------------------------------------
  // Per-frame update
  // ---------------------------------------------------------------------------
  update(delta) {
    const dt = delta / (1000 / 60);
    // Sun drift — shallow arc across the sky; wraps every ~8 min @60fps
    this.sunT += dt * 0.00012;
    if (this.sunT >= 1) this.sunT -= 1;
    this.sun.x = 80 + this.sunT * (W - 160);
    this.sun.y = 110 - Math.sin(this.sunT * Math.PI) * 80;

    this.farMtn.tilePositionX += 0.3  * dt;
    this.midMtn.tilePositionX += 0.6  * dt;
    this.clouds.tilePositionX += 0.35 * dt;
    this.hills.tilePositionX  += 1.2  * dt;
    this.river.tilePositionX  += 1.5  * dt;
    this.riverGlint.tilePositionX += 1.72 * dt;
    this.riverGlint.tilePositionY  = Math.sin(performance.now() * 0.0018) * 1.4;
    this.road.tilePositionX   += 2.0  * dt;
    this._updateBirds(dt);
    this._updateFish(dt);
  }
}


// =============================================================================
// MainMenuScene
// =============================================================================
class MainMenuScene extends Phaser.Scene {
  constructor() { super({ key: 'MainMenu' }); }

  create() {
    this.bg = new ParallaxBackground(this);
    Crowd.buildTextures(this);
    this._buildUI();
  }

  _buildUI() {
    // Semi-transparent title panel
    const panel = this.add.graphics().setDepth(9);
    panel.fillStyle(0x000a28, 0.40);
    panel.fillRect(60, 98, W - 120, 202);
    panel.lineStyle(1, 0xf0c040, 0.25);
    panel.strokeRect(60, 98, W - 120, 202);

    // Decorative rules
    const rules = this.add.graphics().setDepth(9);
    rules.lineStyle(1, 0xf0c040, 0.35);
    rules.beginPath(); rules.moveTo(100, 118); rules.lineTo(W - 100, 118); rules.strokePath();
    rules.beginPath(); rules.moveTo(100, 282); rules.lineTo(W - 100, 282); rules.strokePath();

    // Title
    const ts = {
      fontFamily: '"Press Start 2P"',
      fontSize: '50px',
      color: '#fff8c0',
      shadow: { color: '#f09000', blur: 22, fill: true },
      stroke: '#906000',
      strokeThickness: 2.5,
    };
    this.add.text(W / 2, 156, 'HELLO', ts).setOrigin(0.5).setDepth(10);
    this.add.text(W / 2, 214, 'WORLD', ts).setOrigin(0.5).setDepth(10);

    // Subtitle
    this.add.text(W / 2, 263, 'A PHASER EXPLORATION', {
      fontFamily: '"Press Start 2P"',
      fontSize: '9px',
      color: '#c8e6ff',
    }).setOrigin(0.5).setAlpha(0.78).setDepth(10);

    // START button
    this._buildStartButton(W / 2, 344);
  }

  _buildStartButton(cx, cy) {
    const bw = 230, bh = 52;
    const bx = cx - bw / 2, by = cy - bh / 2;

    const gfx = this.add.graphics().setDepth(10);

    const draw = hover => {
      gfx.clear();
      gfx.fillStyle(0x000000, 0.35); gfx.fillRect(bx + 4, by + 4, bw, bh);
      gfx.fillStyle(hover ? 0xf0c040 : 0x0a2060, 1); gfx.fillRect(bx, by, bw, bh);
      gfx.lineStyle(2.5, 0xf0c040, 1); gfx.strokeRect(bx, by, bw, bh);
      gfx.fillStyle(0xf0c040, 1);
      [[bx, by], [bx + bw - 6, by], [bx, by + bh - 6], [bx + bw - 6, by + bh - 6]]
        .forEach(([px, py]) => gfx.fillRect(px, py, 6, 6));
    };

    draw(false);

    const label = this.add.text(cx, cy, 'START', {
      fontFamily: '"Press Start 2P"',
      fontSize: '14px',
      color: '#f0c040',
      shadow: { color: '#f0a000', blur: 8, fill: true },
    }).setOrigin(0.5).setDepth(11);

    const zone = this.add.zone(cx, cy, bw, bh)
      .setInteractive({ useHandCursor: true })
      .setDepth(11);

    zone.on('pointerover', () => {
      draw(true);
      label.setColor('#0a0015');
      label.setShadow(0, 0, 'transparent', 0, false, false);
    });
    zone.on('pointerout', () => {
      draw(false);
      label.setColor('#f0c040');
      label.setShadow(0, 0, '#f0a000', 8, true, true);
    });
    zone.on('pointerdown', () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.time.delayedCall(300, () => this.scene.start('Game'));
    });
  }

  update(time, delta) { this.bg.update(delta); }
}


// =============================================================================
// GameScene
// =============================================================================
class GameScene extends Phaser.Scene {
  constructor() { super({ key: 'Game' }); }

  create() {
    this.bg = new ParallaxBackground(this);
    Crowd.buildTextures(this);
    this.crowd = new CrowdSpawner(this, this.bg);
    this._buildFireParticleTexture();
    this._buildLetters();
    this._buildFireEmitters();
    this._buildTrailEmitters();
    this._buildFishIconTextures();
    this._buildTable();
    this._setupInput();

    // Fade in
    this.cameras.main.fadeIn(400, 0, 0, 0);

    this.fpsText = this.add.text(8, H - 18, '', {
      fontFamily: '"Press Start 2P"',
      fontSize: '8px',
      color: '#ffffff',
      shadow: { color: '#000000', blur: 4, fill: true },
    }).setDepth(20).setAlpha(0.7);
  }

  // ---------------------------------------------------------------------------
  // Fire particle texture — white radial gradient circle
  // ---------------------------------------------------------------------------
  _buildFireParticleTexture() {
    if (this.textures.exists('fireParticle')) return;
    const gfx = this.make.graphics({ add: false });
    gfx.fillStyle(0xffffff, 0.15); gfx.fillCircle(8, 8, 8);
    gfx.fillStyle(0xffffff, 0.5);  gfx.fillCircle(8, 8, 5);
    gfx.fillStyle(0xffffff, 1.0);  gfx.fillCircle(8, 8, 3);
    gfx.generateTexture('fireParticle', 16, 16);
    gfx.destroy();
  }

  // ---------------------------------------------------------------------------
  // HELLO WORLD — one Text object per letter
  // ---------------------------------------------------------------------------
  _buildLetters() {
    const TEXT = 'HELLO WORLD';
    const STYLE = {
      fontFamily: '"Press Start 2P"',
      fontSize: '52px',
      color: '#f0c040',
      shadow: { color: '#f09000', blur: 22, fill: true },
      stroke: '#906000',
      strokeThickness: 2.5,
    };
    const SPACE_W = 28;
    const GAP    = 6;

    // Pass 1 — measure each glyph
    const widths = [];
    let totalW   = 0;
    for (const ch of TEXT) {
      if (ch === ' ') { widths.push(SPACE_W); totalW += SPACE_W + GAP; continue; }
      const t = this.add.text(-2000, -2000, ch, STYLE);
      widths.push(t.width);
      totalW += t.width + GAP;
      t.destroy();
    }
    totalW -= GAP;

    // Pass 2 — place each glyph
    this.letters = [];
    let x = (W - totalW) / 2;
    const BASE_Y = 200;

    for (let i = 0; i < TEXT.length; i++) {
      const ch = TEXT[i];
      if (ch === ' ') { x += widths[i] + GAP; continue; }

      const letter = this.add.text(x, BASE_Y, ch, STYLE)
        .setOrigin(0, 0)
        .setDepth(10)
        .setInteractive({ useHandCursor: true });

      letter.baseX = x;
      letter.baseY = BASE_Y;
      letter.isFlying = false;
      letter.gone = false;
      this.letters.push(letter);
      x += widths[i] + GAP;
    }
  }

  // ---------------------------------------------------------------------------
  // Fire emitters — one per letter, in explode mode
  // ---------------------------------------------------------------------------
  _buildFireEmitters() {
    this.fireEmitters = this.letters.map(letter =>
      this.add.particles(
        letter.x + letter.width  / 2,
        letter.y + letter.height / 2,
        'fireParticle',
        {
          lifespan:  900,
          angle:     { min: 250, max: 290 },
          speed:     { min: 80,  max: 260 },
          scale:     { start: 0.8, end: 0 },
          alpha:     { start: 1,   end: 0 },
          gravityY:  -60,
          blendMode: 'ADD',
          frequency: -1,
          emitting:  false,
          maxParticles: 0,
        }
      ).setDepth(11)
    );
  }

  // ---------------------------------------------------------------------------
  // Trail emitters — one per letter, continuous follow during flight
  // ---------------------------------------------------------------------------
  _buildTrailEmitters() {
    this.trailEmitters = this.letters.map(() =>
      this.add.particles(0, 0, 'fireParticle', {
        lifespan:  { min: 200, max: 500 },
        scale:     { start: 0.7, end: 0 },
        alpha:     { start: 1,   end: 0 },
        speed:     { min: 10,  max: 50 },
        color:     [0xffffff, 0xf0c040, 0xff6000, 0xcc00ff],
        colorEase: 'quad.out',
        blendMode: 'ADD',
        frequency: 20,
        emitting:  false,
      }).setDepth(12)
    );
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  _setupInput() {
    // Individual letter clicks
    this.letters.forEach((letter, idx) => {
      letter.on('pointerdown', (ptr, lx, ly, event) => {
        event.stopPropagation();
        if (letter.gone) return;
        this._letterSound(idx);
        this.bg.unlockNextFish();
        this._explodeUp(letter, idx);
        this._burstFire(idx);
      });
    });

    // Background click — check fish tap first, then beep + jiggle
    this.input.on('pointerdown', (ptr) => {
      const hit = this._checkFishHit(ptr.x, ptr.y);
      if (hit !== -1) { this._catchFish(hit); return; }
      this._beep();
      this._jiggle();
    });
  }

  _getAC() {
    if (!this._ac || this._ac.state === 'closed') {
      this._ac = new (window.AudioContext || window.webkitAudioContext)();
    }
    return this._ac;
  }

  _playTone(type, freq, vol, dur) {
    try {
      const ac   = this._getAC();
      const osc  = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.start(ac.currentTime);
      osc.stop(ac.currentTime + dur);
    } catch (e) { /* no AudioContext */ }
  }

  // C major pentatonic across two octaves, one note per letter
  _letterSound(idx) {
    const notes = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
    this._playTone('triangle', notes[idx % notes.length], 0.22, 0.22);
  }

  _beep() {
    this._playTone('square', 440, 0.22, 0.15);
  }

  // Rising C-E-G-C triangle arpeggio + sine sparkle. Big fish pitches down.
  _catchSound(big) {
    try {
      const ac = this._getAC();
      const pitch = big ? 0.7 : 1.0;
      const notes = [523.25, 659.25, 783.99, 1046.50];
      const step = 0.04;
      notes.forEach((freq, i) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.connect(gain); gain.connect(ac.destination);
        osc.type = 'triangle';
        const t0 = ac.currentTime + i * step;
        osc.frequency.setValueAtTime(freq * pitch, t0);
        gain.gain.setValueAtTime(0.0, t0);
        gain.gain.linearRampToValueAtTime(0.22, t0 + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
        osc.start(t0);
        osc.stop(t0 + 0.2);
      });
      const s = ac.createOscillator();
      const sg = ac.createGain();
      s.connect(sg); sg.connect(ac.destination);
      s.type = 'sine';
      const ts = ac.currentTime + notes.length * step;
      s.frequency.setValueAtTime(2093 * pitch, ts);
      sg.gain.setValueAtTime(0, ts);
      sg.gain.linearRampToValueAtTime(0.14, ts + 0.005);
      sg.gain.exponentialRampToValueAtTime(0.001, ts + 0.32);
      s.start(ts);
      s.stop(ts + 0.36);
    } catch (e) { /* no AudioContext */ }
  }

  // ---------------------------------------------------------------------------
  // Jiggle — chained angle tween on every letter
  // ---------------------------------------------------------------------------
  _jiggle() {
    this.letters.forEach(letter => {
      if (letter.gone) return;
      this.tweens.killTweensOf(letter);
      this.tweens.chain({
        targets: letter,
        tweens: [
          { angle:  5, duration: 72, ease: 'Sine.easeOut' },
          { angle: -5, duration: 72, ease: 'Sine.easeInOut' },
          { angle:  5, duration: 72, ease: 'Sine.easeInOut' },
          { angle: -5, duration: 72, ease: 'Sine.easeInOut' },
          { angle:  5, duration: 72, ease: 'Sine.easeInOut' },
          { angle:  0, duration: 72, ease: 'Sine.easeIn' },
        ],
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Explode up — letter rockets off screen and disappears
  // ---------------------------------------------------------------------------
  _explodeUp(letter, idx) {
    this.tweens.killTweensOf(letter);
    letter.gone     = true;
    letter.isFlying = true;
    letter.disableInteractive();
    this.trailEmitters[idx].start();

    const drift = Phaser.Math.Between(-60, 60);
    this.tweens.chain({
      targets: letter,
      tweens: [
        { scaleX: 1.35, scaleY: 1.35, duration: 70, ease: 'Back.easeOut' },
        {
          x:        letter.x + drift,
          y:        -120,
          scaleX:   0.2,
          scaleY:   0.2,
          alpha:    0,
          angle:    Phaser.Math.Between(-400, 400),
          duration: 650,
          ease:     'Cubic.easeIn',
          onComplete: () => {
            this.trailEmitters[idx].stop();
            letter.isFlying = false;
            letter.setVisible(false).setAlpha(1).setScale(1).setAngle(0)
                  .setPosition(letter.baseX, letter.baseY);
            this._checkAllGone();
          },
        },
      ],
    });
  }

  _checkAllGone() {
    if (this.letters.every(l => l.gone)) {
      this.time.delayedCall(500, () => this._respawn());
    }
  }

  _respawn() {
    this.letters.forEach((letter, idx) => {
      letter.gone = false;
      letter.setVisible(true).setAlpha(0).setScale(0);
      this.time.delayedCall(idx * 70, () => {
        this.tweens.add({
          targets:  letter,
          alpha:    1,
          scaleX:   1,
          scaleY:   1,
          duration: 380,
          ease:     'Back.easeOut',
          onComplete: () => letter.setInteractive({ useHandCursor: true }),
        });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // Fish hit detection and catch
  // ---------------------------------------------------------------------------
  _checkFishHit(px, py) {
    for (let i = 0; i < this.bg.fishes.length; i++) {
      const f = this.bg.fishes[i];
      if (f.progress < 0.06 || f.progress > 0.93) continue;
      const arcY = RIVER_MID - Math.sin(f.progress * Math.PI) * f.arcHeight;
      const dx = px - f.x, dy = py - arcY;
      if (dx * dx + dy * dy < f.size * f.size * 9) return i;
    }
    return -1;
  }

  _catchFish(fishIdx) {
    const f    = this.bg.fishes[fishIdx];
    const type = f.type;
    const big  = f.big || false;

    // Splash particle burst at catch point
    const arcY = RIVER_MID - Math.sin(f.progress * Math.PI) * f.arcHeight;
    this.fireEmitters[0].explode(24, f.x, arcY);

    this._catchSound(big);

    // Screen shake — scales with fish size; capped so minnows aren't jarring
    const shakeMs  = Math.min(280, 70 + f.size * 6);
    const shakeAmp = 0.002 + Math.min(0.008, f.size * 0.0004);
    this.cameras.main.shake(shakeMs, shakeAmp);

    // Hit-stop: briefly freeze fish/splash updates for impact weight
    this.bg.hitStopUntil = performance.now() + 60;

    // Shockwave ring
    this._shockwave(f.x, arcY);

    // Fish whiteout flash: hold sprite visible, tinted white, then release
    const sprite = f.sprite;
    sprite.setTintFill(0xffffff).setAlpha(0.95);

    if (this.crowd) this.crowd.onFishCaught(f.x, arcY, type, big);
    this.bg.fishes.splice(fishIdx, 1);
    this.time.delayedCall(70, () => {
      sprite.clearTint();
      sprite.setAlpha(1);
      this.bg._releaseFishSprite(sprite);
    });

    if (big) {
      this.fishDex.bigCounts[type] = (this.fishDex.bigCounts[type] || 0) + 1;
      this._updateTableCell(type, true);
    } else {
      this.fishDex.counts[type]++;
      this._updateTableCell(type, false);
      if (this.fishDex.counts[type] >= 3 && !this.bg.bigUnlocked[type]) {
        this.bg.bigUnlocked[type] = true;
        if (!this.fishDex.anyBigUnlocked) {
          this.fishDex.anyBigUnlocked = true;
          this._showBigRow();
        }
      }
    }
  }

  _shockwave(x, y) {
    const ring = this.add.graphics().setDepth(9);
    ring.lineStyle(2.2, 0xffffff, 0.9);
    ring.strokeCircle(0, 0, 18);
    ring.setPosition(x, y).setScale(0.2);
    this.tweens.add({
      targets:  ring,
      scaleX:   2.5,
      scaleY:   2.5,
      alpha:    0,
      duration: 260,
      ease:     'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  // ---------------------------------------------------------------------------
  // Fish icon textures (pre-rendered once using the bg drawing code)
  // ---------------------------------------------------------------------------
  _buildFishIconTextures() {
    FISH_TYPES.forEach((_, i) => {
      const key = `fish_icon_${i}`;
      if (this.textures.exists(key)) return;
      const rt  = this.add.renderTexture(0, 0, 38, 28).setVisible(false);
      const g   = this.make.graphics({ add: false });
      const saved = this.bg.fishGfx;
      this.bg.fishGfx = g;
      this.bg._drawFish({ type: i, size: 9, progress: 0.5, spin: 0 }, 19, 14, 0);
      this.bg.fishGfx = saved;
      rt.draw(g);
      rt.saveTexture(key);
      rt.destroy();
      g.destroy();
    });
  }

  // ---------------------------------------------------------------------------
  // Fish dex table
  // ---------------------------------------------------------------------------
  _buildTable() {
    this.fishDex = {
      counts:        Array(10).fill(0),
      bigCounts:     Array(10).fill(0),
      anyBigUnlocked: false,
    };

    const CELL_W = 79, CELL_H = 34, TABLE_Y = 0;

    // Row 1 panel
    this.tablePanel1 = this.add.graphics().setDepth(18);
    this.tablePanel1.fillStyle(0x000820, 0.62);
    this.tablePanel1.fillRect(0, TABLE_Y, W, CELL_H + 1);
    this.tablePanel1.lineStyle(1, 0xffffff, 0.65);
    this.tablePanel1.strokeRect(0, TABLE_Y, W, CELL_H + 1);

    // Row 2 panel (hidden, reveals below row 1)
    this.tablePanel2 = this.add.graphics().setDepth(18).setAlpha(0);
    this.tablePanel2.fillStyle(0x081028, 0.62);
    this.tablePanel2.fillRect(0, TABLE_Y + CELL_H + 1, W, CELL_H + 1);
    this.tablePanel2.lineStyle(1, 0xffffff, 0.65);
    this.tablePanel2.strokeRect(0, TABLE_Y + CELL_H + 1, W, CELL_H + 1);

    const makeCell = (i, rowY, depth, alpha) => {
      const cx = i * CELL_W + CELL_W / 2;
      const cy = rowY + CELL_H / 2;

      const border = this.add.graphics().setDepth(depth).setAlpha(alpha);
      border.lineStyle(0.5, 0xffffff, 0.45);
      border.strokeRect(i * CELL_W, rowY, CELL_W, CELL_H);

      const icon = this.add.image(cx - 6, cy, `fish_icon_${i}`)
        .setDepth(depth + 1).setAlpha(0).setScale(0.88);

      const txt = this.add.text(cx + 14, cy, '', {
        fontFamily: '"Press Start 2P"', fontSize: '6px', color: '#f0e080',
      }).setOrigin(0.5).setDepth(depth + 1).setAlpha(0);

      return { border, icon, txt, cx, cy, alpha };
    };

    this.tableCells    = Array.from({ length: 10 }, (_, i) => makeCell(i, TABLE_Y + 1,          19, 1));
    this.tableBigCells = Array.from({ length: 10 }, (_, i) => makeCell(i, TABLE_Y + CELL_H + 2, 19, 0));
  }

  _updateTableCell(typeIdx, big) {
    const cells = big ? this.tableBigCells : this.tableCells;
    const count = big ? this.fishDex.bigCounts[typeIdx] : this.fishDex.counts[typeIdx];
    const cell  = cells[typeIdx];

    cell.icon.setAlpha(1);
    cell.txt.setAlpha(1).setText(`×${count}`);
    if (big) cell.icon.setTint(0xffd700);

    this.tweens.add({ targets: [cell.icon, cell.txt], scaleX: 1.25, scaleY: 1.25, yoyo: true, duration: 90 });
  }

  _showBigRow() {
    this.tweens.add({ targets: this.tablePanel2, alpha: 1, duration: 400, ease: 'Sine.easeOut' });
    this.tableBigCells.forEach(c => {
      this.tweens.add({ targets: [c.border], alpha: 1, duration: 400 });
    });
  }

  // ---------------------------------------------------------------------------
  // Fire burst — all letters except the one that was clicked
  // ---------------------------------------------------------------------------
  _burstFire(excludeIdx) {
    this.letters.forEach((letter, i) => {
      if (i === excludeIdx || letter.gone) return;
      this.fireEmitters[i].explode(
        55,
        letter.x + letter.width  / 2,
        letter.y + letter.height / 2
      );
    });
  }

  update(time, delta) {
    this.bg.update(delta);
    this.crowd.update(delta);
    this.fpsText.setText(`FPS ${Math.round(this.game.loop.actualFps)}`);
    this.letters.forEach((letter, idx) => {
      if (letter.isFlying) {
        this.trailEmitters[idx].setPosition(
          letter.x + letter.width  / 2,
          letter.y + letter.height / 2
        );
      }
    });
  }
}


// =============================================================================
// Boot — wait for font, then start Phaser
// =============================================================================
document.fonts.ready.then(() => {
  window.__game = new Phaser.Game({
    type:            Phaser.AUTO,
    width:           W,
    height:          H,
    backgroundColor: '#1464b4',
    scene:           [MainMenuScene, GameScene],
    fps: {
      target:          60,
      forceSetTimeOut: false,
      smoothStep:      false,
    },
    render: {
      antialias: true,
    },
    scale: {
      mode:       Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  });
});
