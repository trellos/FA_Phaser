// =============================================================================
// Hello World — Phaser 3 Game
// =============================================================================

const W = 800, H = 450;
const RIVER_Y = 310, RIVER_H = 60, RIVER_MID = RIVER_Y + RIVER_H / 2;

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
    if (!T.exists('bg_farMtn')) this._buildMountain('bg_farMtn', 1600, 280, '#9ab090', 40, 30, 100, true);
    if (!T.exists('bg_midMtn')) this._buildMountain('bg_midMtn', 1600, 200, '#4a7840', 28, 30, 90, false);
    if (!T.exists('bg_clouds')) this._buildClouds();
    if (!T.exists('bg_hills'))  this._buildHills();
    if (!T.exists('bg_river'))  this._buildRiver();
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
      return lo.y + t * (hi.y - lo.y) + (Math.random() * 4 - 2);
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
    s.add.image(660, 70, 'bg_sun').setOrigin(0.5).setDepth(1);

    // Scrolling layers
    this.farMtn = s.add.tileSprite(0, H - 280, W, 280, 'bg_farMtn').setOrigin(0, 0).setDepth(2);
    this.midMtn = s.add.tileSprite(0, H - 200, W, 200, 'bg_midMtn').setOrigin(0, 0).setDepth(3);
    this.clouds = s.add.tileSprite(0, 60,      W, 120, 'bg_clouds').setOrigin(0, 0).setDepth(4);
    this.hills  = s.add.tileSprite(0, H - 180, W, 180, 'bg_hills' ).setOrigin(0, 0).setDepth(5);
    this.river  = s.add.tileSprite(0, RIVER_Y, W, RIVER_H, 'bg_river').setOrigin(0, 0).setDepth(6);
    this.road   = s.add.tileSprite(0, 370,     W, 80,  'bg_road'  ).setOrigin(0, 0).setDepth(7);

    // Fish drawing surface
    this.fishGfx = s.add.graphics().setDepth(8);

    // Scanline overlay — baked into a canvas texture, shown as a static image
    if (!s.textures.exists('bg_scanlines')) {
      const [sc, sctx] = [document.createElement('canvas'), null];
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
    this.fishes = [];
    this.nextFishIn = 80 + Math.floor(Math.random() * 60);
  }

  _spawnFish() {
    this.fishes.push({
      x:         60 + Math.random() * (W - 120),
      progress:  0,
      speed:     0.016 + Math.random() * 0.012,
      arcHeight: 55 + Math.random() * 45,
      size:      10 + Math.random() * 8,
      golden:    Math.random() < 0.4,
    });
  }

  _updateFish() {
    this.nextFishIn--;
    if (this.nextFishIn <= 0) {
      this._spawnFish();
      this.nextFishIn = 90 + Math.floor(Math.random() * 140);
    }

    this.fishGfx.clear();

    for (let i = this.fishes.length - 1; i >= 0; i--) {
      const f = this.fishes[i];
      f.progress += f.speed;
      if (f.progress >= 1) { this.fishes.splice(i, 1); continue; }

      const arcY = RIVER_MID - Math.sin(f.progress * Math.PI) * f.arcHeight;
      const tilt = -Math.sin(f.progress * Math.PI) * 1.1 * Math.sign(0.5 - f.progress);

      // Splash rings on entry/exit
      if (f.progress < 0.1 || f.progress > 0.9) {
        const t = f.progress < 0.1 ? f.progress : 1 - f.progress;
        const sr = t * 100;
        this.fishGfx.lineStyle(1.5, 0xffffff, 0.45);
        this.fishGfx.strokeEllipse(f.x, RIVER_MID, sr * 2, sr * 0.7);
      }

      this._drawFish(f, f.x, arcY, tilt);
    }
  }

  _drawFish(f, x, y, tilt) {
    const g   = this.fishGfx;
    const s   = f.size;
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);
    const rot = (px, py) => ({ x: x + px * cos - py * sin, y: y + px * sin + py * cos });

    const bodyCol  = f.golden ? 0xe8be50 : 0xc8d8e8;
    const finCol   = f.golden ? 0xc89830 : 0xa0b4d0;

    // Body (rotated ellipse via polygon)
    g.fillStyle(bodyCol, 0.92);
    const bodyPts = [];
    for (let a = 0; a < Math.PI * 2; a += 0.25) {
      bodyPts.push(rot(Math.cos(a) * s, Math.sin(a) * s * 0.4));
    }
    g.fillPoints(bodyPts, true);

    // Tail
    const [t1, t2, t3] = [rot(-s, 0), rot(-s * 1.6, -s * 0.45), rot(-s * 1.6, s * 0.45)];
    g.fillStyle(finCol, 0.85);
    g.fillTriangle(t1.x, t1.y, t2.x, t2.y, t3.x, t3.y);

    // Dorsal fin
    const [d1, d2, d3] = [rot(-s * 0.1, -s * 0.42), rot(s * 0.3, -s * 0.75), rot(s * 0.6, -s * 0.42)];
    g.fillStyle(finCol, 0.75);
    g.fillTriangle(d1.x, d1.y, d2.x, d2.y, d3.x, d3.y);

    // Shine spot
    g.fillStyle(0xffffff, 0.5);
    const shinePts = [];
    for (let a = 0; a < Math.PI * 2; a += 0.35) {
      shinePts.push(rot(s * 0.2 + Math.cos(a) * s * 0.22, -s * 0.1 + Math.sin(a) * s * 0.12));
    }
    g.fillPoints(shinePts, true);

    // Eye
    const eye = rot(s * 0.5, -s * 0.05);
    g.fillStyle(0x111111, 1);
    g.fillCircle(eye.x, eye.y, s * 0.1);
  }

  // ---------------------------------------------------------------------------
  // Per-frame update
  // ---------------------------------------------------------------------------
  update() {
    this.farMtn.tilePositionX += 0.3;
    this.midMtn.tilePositionX += 0.6;
    this.clouds.tilePositionX += 0.35;
    this.hills.tilePositionX  += 1.2;
    this.river.tilePositionX  += 1.5;
    this.road.tilePositionX   += 2.0;
    this._updateFish();
  }
}


// =============================================================================
// MainMenuScene
// =============================================================================
class MainMenuScene extends Phaser.Scene {
  constructor() { super({ key: 'MainMenu' }); }

  create() {
    this.bg = new ParallaxBackground(this);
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

  update() { this.bg.update(); }
}


// =============================================================================
// GameScene
// =============================================================================
class GameScene extends Phaser.Scene {
  constructor() { super({ key: 'Game' }); }

  create() {
    this.bg = new ParallaxBackground(this);
    this._buildFireParticleTexture();
    this._buildLetters();
    this._buildFireEmitters();
    this._setupInput();

    // Fade in
    this.cameras.main.fadeIn(400, 0, 0, 0);

    this.fpsText = this.add.text(8, 8, '', {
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
  // Input
  // ---------------------------------------------------------------------------
  _setupInput() {
    // Individual letter clicks
    this.letters.forEach((letter, idx) => {
      letter.on('pointerdown', (ptr, lx, ly, event) => {
        event.stopPropagation();
        this._flyUp(letter);
        this._burstFire(idx);
      });
    });

    // Background click → beep + jiggle
    this.input.on('pointerdown', () => {
      this._beep();
      this._jiggle();
    });
  }

  // ---------------------------------------------------------------------------
  // Beep — Web Audio square wave
  // ---------------------------------------------------------------------------
  _beep() {
    try {
      const ac   = new (window.AudioContext || window.webkitAudioContext)();
      const osc  = ac.createOscillator();
      const gain = ac.createGain();
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.type = 'square';
      osc.frequency.setValueAtTime(440, ac.currentTime);
      gain.gain.setValueAtTime(0.22, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.15);
      osc.start(ac.currentTime);
      osc.stop(ac.currentTime + 0.15);
      osc.onended = () => ac.close();
    } catch (e) { /* browsers without AudioContext */ }
  }

  // ---------------------------------------------------------------------------
  // Jiggle — chained angle tween on every letter
  // ---------------------------------------------------------------------------
  _jiggle() {
    this.letters.forEach(letter => {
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
  // Fly-up — clicked letter launches off screen, then resets
  // ---------------------------------------------------------------------------
  _flyUp(letter) {
    this.tweens.killTweensOf(letter);
    this.tweens.add({
      targets:  letter,
      y:        letter.y - 700,
      alpha:    0,
      angle:    Phaser.Math.Between(-30, 30),
      duration: 820,
      ease:     'Cubic.easeIn',
      onComplete: () => {
        letter.setPosition(letter.baseX, letter.baseY).setAlpha(1).setAngle(0);
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Fire burst — all letters except the one that was clicked
  // ---------------------------------------------------------------------------
  _burstFire(excludeIdx) {
    this.letters.forEach((letter, i) => {
      if (i === excludeIdx) return;
      this.fireEmitters[i].explode(
        55,
        letter.x + letter.width  / 2,
        letter.y + letter.height / 2
      );
    });
  }

  update() {
    this.bg.update();
    this.fpsText.setText(`FPS ${Math.round(this.game.loop.actualFps)}`);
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
    render: {
      preserveDrawingBuffer: true,
    },
    scale: {
      mode:       Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  });
});
