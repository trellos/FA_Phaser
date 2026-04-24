// =============================================================================
// crowdSpawner.js — spawns Crowd NPCs along the far bank
// =============================================================================
// Exposes window.CrowdSpawner. Depends on window.Crowd (crowd.js). NPCs spawn
// off-screen right, drift left at the hills parallax rate, and despawn off-
// screen left. Spawn cadence + group size scale with unlockedTypes.
(function () {
  'use strict';

  // All tunable numbers live here. Edit freely, or mutate at runtime via
  // `spawner.setTuning({ ... })` for live tweaks.
  const DEFAULT_TUNING = {
    BANK_Y: 310,              // feet y (river top edge)
    BANK_Y_JITTER: 4,         // ± random vertical offset per NPC
    DEPTH: 5.5,               // between bg_hills (5) and bg_river (6)
    SCROLL_PX_PER_FRAME: 1.2, // matches bg_hills parallax rate
    SPAWN_MARGIN_X: 40,       // offscreen spawn + despawn margin

    // Spawn interval (ms). Interpolated by unlock progress t = (unlocked-1)/9.
    SPAWN_INTERVAL_MIN_LOW: 500,
    SPAWN_INTERVAL_MAX_LOW: 1500,
    SPAWN_INTERVAL_MIN_HIGH: 500,
    SPAWN_INTERVAL_MAX_HIGH: 1000,

    // Group size (inclusive ints), interpolated the same way.
    GROUP_SIZE_LOW_MIN: 1,
    GROUP_SIZE_LOW_MAX: 1,
    GROUP_SIZE_HIGH_MIN: 1,
    GROUP_SIZE_HIGH_MAX: 5,
    GROUP_SPACING_PX: 14,

    MAX_ACTIVE_NPCS: 120,

    // Boat-vibe props
    DRINK_CHANCE: 0.10,           // fraction of NPCs that spawn holding a drink

    // Cheer reactions on fish catch
    CHEER_RANGE_PX: 220,         // only NPCs within ±this of catch x react
    CHEER_MAX_REACTORS: 5,       // at most this many cheer per catch
    CHEER_JUMP_PX: 8,            // upward jump distance
    CHEER_DURATION_MIN_MS: 400,
    CHEER_DURATION_MAX_MS: 700,

    // Big-fish herald
    HERALD_WALK_PX_PER_FRAME: 2.0,
    HERALD_DEPTH_BOOST: 0.2,
    HERALD_ENTRY_OFFSET_X: 100,
    HERALD_MATCH_RANGE_PX: 100,
    BIG_CELEBRATE_JUMPS: 3,
    BIG_CELEBRATE_JUMP_PX: 14,
    BIG_CELEBRATE_DURATION_MS: 2000,
  };

  const W_ = 800; // canvas width matches game.js W

  class CrowdSpawner {
    constructor(scene, parallaxBg) {
      this.scene = scene;
      this.bg = parallaxBg;
      this.tuning = Object.assign({}, DEFAULT_TUNING);
      this.active = [];   // { sprite, bodyIdx, shirtIdx, feetY, cheering }
      this.pool = [];     // idle Phaser Images
      this.heralds = [];  // { sprite, bodyIdx, shirtIdx, targetX, feetY, state }
      this.spawnTimer = this._rollInterval();
    }

    setTuning(partial) {
      Object.assign(this.tuning, partial);
    }

    _unlockProgress() {
      const unlocked = (this.bg && this.bg.unlockedTypes) || 1;
      const max = Crowd.SHIRT_COUNT;
      return Math.max(0, Math.min(1, (unlocked - 1) / (max - 1)));
    }

    _lerp(a, b, t) { return a + (b - a) * t; }

    _rollInterval() {
      const t = this._unlockProgress();
      const min = this._lerp(this.tuning.SPAWN_INTERVAL_MIN_LOW,  this.tuning.SPAWN_INTERVAL_MIN_HIGH, t);
      const max = this._lerp(this.tuning.SPAWN_INTERVAL_MAX_LOW,  this.tuning.SPAWN_INTERVAL_MAX_HIGH, t);
      return min + Math.random() * (max - min);
    }

    _rollGroupSize() {
      const t = this._unlockProgress();
      const min = Math.round(this._lerp(this.tuning.GROUP_SIZE_LOW_MIN, this.tuning.GROUP_SIZE_HIGH_MIN, t));
      const max = Math.round(this._lerp(this.tuning.GROUP_SIZE_LOW_MAX, this.tuning.GROUP_SIZE_HIGH_MAX, t));
      return min + Math.floor(Math.random() * (max - min + 1));
    }

    _acquireSprite(bodyIdx, shirtIdx, x, y) {
      const key = Crowd.textureKey(bodyIdx, shirtIdx);
      const scale = Crowd.bodies[bodyIdx].heightPx / 40;
      let sprite = this.pool.pop();
      if (sprite) {
        sprite.setTexture(key);
        sprite.setPosition(x, y);
        sprite.setScale(scale);
        sprite.setVisible(true);
        sprite.setActive(true);
      } else {
        sprite = this.scene.add.image(x, y, key).setOrigin(0.5, 1).setScale(scale);
        sprite.setDepth(this.tuning.DEPTH);
      }
      return sprite;
    }

    _releaseSprite(sprite) {
      this.scene.tweens.killTweensOf(sprite);
      sprite.setVisible(false);
      sprite.setActive(false);
      this.pool.push(sprite);
    }

    _releaseNpc(npc) {
      if (npc.drink) {
        this.scene.tweens.killTweensOf(npc.drink);
        npc.drink.destroy();
        npc.drink = null;
      }
      this._releaseSprite(npc.sprite);
    }

    // Position the drink so its bottom sits at the NPC's right hand.
    _updateDrinkPosition(npc) {
      if (!npc.drink) return;
      const scale = npc.sprite.scaleX;
      // Texture hand at (13.5, 25), canvas origin-offset relative to sprite
      // origin (0.5, 1) = texture (8, 44).
      npc.drink.x = npc.sprite.x + (13.5 - 8) * scale;
      npc.drink.y = npc.sprite.y - (44 - 26) * scale;
      npc.drink.setScale(scale);
    }

    _spawnGroup() {
      if (this.active.length >= this.tuning.MAX_ACTIVE_NPCS) return;
      const unlocked = (this.bg && this.bg.unlockedTypes) || 1;
      const shirtMax = Math.min(unlocked, Crowd.SHIRT_COUNT);
      const size = this._rollGroupSize();
      const baseX = W_ + this.tuning.SPAWN_MARGIN_X;

      for (let i = 0; i < size; i++) {
        if (this.active.length >= this.tuning.MAX_ACTIVE_NPCS) break;
        const bodyIdx = Math.floor(Math.random() * Crowd.BODY_COUNT);
        const shirtIdx = Math.floor(Math.random() * shirtMax);
        const x = baseX + i * this.tuning.GROUP_SPACING_PX;
        const jitter = (Math.random() * 2 - 1) * this.tuning.BANK_Y_JITTER;
        const feetY = this.tuning.BANK_Y + jitter;
        const sprite = this._acquireSprite(bodyIdx, shirtIdx, x, feetY);
        // Depth jitter so overlapping NPCs don't all z-fight in the same row.
        sprite.setDepth(this.tuning.DEPTH + (jitter * 0.001));
        const npc = { sprite, bodyIdx, shirtIdx, feetY, drink: null };
        if (Math.random() < this.tuning.DRINK_CHANCE) {
          npc.drink = this.scene.add.image(0, 0, 'crowd_drink')
            .setOrigin(0.5, 1)
            .setDepth(sprite.depth + 0.01);
          this._updateDrinkPosition(npc);
        }
        this.active.push(npc);
      }
    }

    update(delta) {
      // Spawn cadence
      this.spawnTimer -= delta;
      if (this.spawnTimer <= 0) {
        this._spawnGroup();
        this.spawnTimer = this._rollInterval();
      }

      // Drift + despawn
      const frames = delta / (1000 / 60);
      const dx = this.tuning.SCROLL_PX_PER_FRAME * frames;
      const killX = -this.tuning.SPAWN_MARGIN_X;
      for (let i = this.active.length - 1; i >= 0; i--) {
        const npc = this.active[i];
        npc.sprite.x -= dx;
        if (npc.drink) this._updateDrinkPosition(npc);
        if (npc.sprite.x < killX) {
          this._releaseNpc(npc);
          this.active.splice(i, 1);
        }
      }

      // Heralds — custom walk logic, not tied to parallax drift
      const walk = this.tuning.HERALD_WALK_PX_PER_FRAME * frames;
      for (let i = this.heralds.length - 1; i >= 0; i--) {
        const h = this.heralds[i];
        if (h.state === 'walking_in') {
          h.sprite.x = Math.max(h.targetX, h.sprite.x - walk);
          if (h.sprite.x <= h.targetX) h.state = 'waiting';
        } else if (h.state === 'walking_out') {
          h.sprite.x -= walk;
          if (h.sprite.x < killX) {
            this._releaseHerald(h);
            this.heralds.splice(i, 1);
          }
        }
      }
    }

    onFishCaught(x, y, typeIdx, big) {
      const range = this.tuning.CHEER_RANGE_PX;
      const candidates = [];
      for (const npc of this.active) {
        const d = Math.abs(npc.sprite.x - x);
        if (d <= range && !npc.cheering) candidates.push({ npc, d });
      }
      candidates.sort((a, b) => a.d - b.d);
      const reactors = candidates.slice(0, this.tuning.CHEER_MAX_REACTORS);
      for (const { npc } of reactors) this._startCheer(npc);

      if (big) {
        const herald = this._findMatchingHerald(x, typeIdx);
        if (herald) this._celebrateHerald(herald);
      }
    }

    onBigFishIncoming(x, typeIdx) {
      const bodyIdx = Math.floor(Math.random() * Crowd.BODY_COUNT);
      const shirtIdx = typeIdx;
      const startX = x + this.tuning.HERALD_ENTRY_OFFSET_X;
      const jitter = (Math.random() * 2 - 1) * this.tuning.BANK_Y_JITTER;
      const feetY = this.tuning.BANK_Y + jitter;
      const sprite = Crowd.addSprite(this.scene, startX, feetY, bodyIdx, shirtIdx);
      sprite.setDepth(this.tuning.DEPTH + this.tuning.HERALD_DEPTH_BOOST);
      this.heralds.push({ sprite, bodyIdx, shirtIdx, targetX: x, feetY, state: 'walking_in' });
    }

    onBigFishExpired(x, typeIdx) {
      const herald = this._findMatchingHerald(x, typeIdx);
      if (herald && herald.state !== 'celebrating') herald.state = 'walking_out';
    }

    _findMatchingHerald(x, typeIdx) {
      let best = null, bestD = this.tuning.HERALD_MATCH_RANGE_PX;
      for (const h of this.heralds) {
        if (h.shirtIdx !== typeIdx || h.state === 'walking_out') continue;
        const d = Math.abs(h.sprite.x - x);
        if (d <= bestD) { best = h; bestD = d; }
      }
      return best;
    }

    _releaseHerald(h) {
      this.scene.tweens.killTweensOf(h.sprite);
      h.sprite.destroy();
    }

    _celebrateHerald(herald) {
      herald.state = 'celebrating';
      const sprite = herald.sprite;
      const cheerKey = Crowd.textureKey(herald.bodyIdx, herald.shirtIdx, 'cheer');
      const neutralKey = Crowd.textureKey(herald.bodyIdx, herald.shirtIdx);
      sprite.setTexture(cheerKey);

      const jumps = this.tuning.BIG_CELEBRATE_JUMPS;
      const total = this.tuning.BIG_CELEBRATE_DURATION_MS;
      const jumpDur = Math.floor(total / (jumps * 2));
      const baseY = sprite.y;
      const steps = [];
      for (let i = 0; i < jumps; i++) {
        steps.push({ y: baseY - this.tuning.BIG_CELEBRATE_JUMP_PX, duration: jumpDur, ease: 'Quad.Out' });
        steps.push({ y: baseY, duration: jumpDur, ease: 'Quad.In' });
      }
      this.scene.tweens.chain({ targets: sprite, tweens: steps });

      const label = this.scene.add.text(
        sprite.x, sprite.y - Crowd.bodies[herald.bodyIdx].heightPx - 6, 'WOOHOO!',
        {
          fontFamily: '"Press Start 2P"',
          fontSize: '12px',
          color: '#fff0a0',
          stroke: '#000',
          strokeThickness: 3,
        }
      ).setOrigin(0.5, 1).setDepth(15);
      this.scene.tweens.add({
        targets: label,
        scale: { from: 0.3, to: 1.15 },
        duration: 220,
        ease: 'Back.Out',
      });
      this.scene.tweens.add({
        targets: label,
        alpha: 0,
        y: label.y - 18,
        delay: total - 400,
        duration: 400,
        onComplete: () => label.destroy(),
      });

      this.scene.time.delayedCall(total, () => {
        if (sprite.active && sprite.texture && sprite.texture.key === cheerKey) {
          sprite.setTexture(neutralKey);
        }
        herald.state = 'walking_out';
      });
    }

    _startCheer(npc) {
      if (npc.cheering) return;
      npc.cheering = true;

      const duration = this.tuning.CHEER_DURATION_MIN_MS +
        Math.random() * (this.tuning.CHEER_DURATION_MAX_MS - this.tuning.CHEER_DURATION_MIN_MS);
      const variant = Math.floor(Math.random() * 4);

      if (variant === 0 || variant === 3) this._cheerRaise(npc, duration);
      if (variant === 1 || variant === 3) this._cheerJump(npc, duration);
      if (variant === 2) this._cheerShout(npc, duration);

      this.scene.time.delayedCall(duration + 50, () => { npc.cheering = false; });
    }

    _cheerRaise(npc, duration) {
      const sprite = npc.sprite;
      const neutralKey = Crowd.textureKey(npc.bodyIdx, npc.shirtIdx);
      const cheerKey = Crowd.textureKey(npc.bodyIdx, npc.shirtIdx, 'cheer');
      sprite.setTexture(cheerKey);
      this.scene.time.delayedCall(duration, () => {
        // Only revert if sprite still shows our cheer texture (guards against
        // pool reuse having repurposed the sprite mid-cheer).
        if (sprite.active && sprite.texture && sprite.texture.key === cheerKey) {
          sprite.setTexture(neutralKey);
        }
      });
    }

    _cheerJump(npc, duration) {
      const sprite = npc.sprite;
      this.scene.tweens.add({
        targets: sprite,
        y: sprite.y - this.tuning.CHEER_JUMP_PX,
        duration: duration / 2,
        yoyo: true,
        ease: 'Quad.Out',
      });
    }

    _cheerShout(npc, duration) {
      const sprite = npc.sprite;
      const label = this.scene.add.text(sprite.x, sprite.y - Crowd.bodies[npc.bodyIdx].heightPx - 4, '!', {
        fontFamily: '"Press Start 2P"',
        fontSize: '12px',
        color: '#ffff80',
        stroke: '#000',
        strokeThickness: 2,
      }).setOrigin(0.5, 1).setDepth(7);
      this.scene.tweens.add({
        targets: label,
        y: label.y - 10,
        alpha: 0,
        duration: duration,
        ease: 'Quad.Out',
        onComplete: () => label.destroy(),
      });
    }
  }

  window.CrowdSpawner = CrowdSpawner;
})();
