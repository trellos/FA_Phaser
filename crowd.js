// =============================================================================
// crowd.js — NPC renderer for the far-bank crowd
// =============================================================================
// Exposes window.Crowd. Bakes one texture per (body × shirt × pose) using the
// style-D "detailed retro pixel" art. 10 body variants cover a lakefront mix:
// muscle guys in tank tops, bikini girls in jeans, mullets, baseball caps,
// pigtails.
(function () {
  'use strict';

  const CANVAS_W = 16;
  const CANVAS_H = 44;

  // Body descriptor fields:
  //   skin, hair, eye, heightPx — base palette + runtime scale
  //   outfit      — 'shirt' (default) | 'tank' | 'bikini'
  //   hairStyle   — 'standard' (default) | 'mullet' | 'pigtails' | 'cap'
  //   build       — 'regular' (default) | 'muscle' (wider torso)
  //   capColor    — hex, only used when hairStyle === 'cap'
  const bodies = [
    { skin: '#f0c090', hair: '#5a3820', eye: '#3a2810', heightPx: 42, outfit: 'tank',   hairStyle: 'standard', build: 'muscle' },
    { skin: '#e8b888', hair: '#3a2418', eye: '#1a1010', heightPx: 38, outfit: 'shirt',  hairStyle: 'mullet' },
    { skin: '#d49870', hair: '#e0c060', eye: '#4060a0', heightPx: 36, outfit: 'bikini', hairStyle: 'pigtails' },
    { skin: '#c08060', hair: '#8a3a20', eye: '#3a2010', heightPx: 34, outfit: 'shirt',  hairStyle: 'cap', capColor: '#d03020' },
    { skin: '#a87050', hair: '#201010', eye: '#201010', heightPx: 42, outfit: 'tank',   hairStyle: 'standard', build: 'muscle' },
    { skin: '#805030', hair: '#2a2018', eye: '#2a2018', heightPx: 38, outfit: 'shirt',  hairStyle: 'standard' },
    { skin: '#603820', hair: '#181008', eye: '#181008', heightPx: 36, outfit: 'bikini', hairStyle: 'standard' },
    { skin: '#f8d0a8', hair: '#c08850', eye: '#407030', heightPx: 40, outfit: 'shirt',  hairStyle: 'mullet' },
    { skin: '#d8a880', hair: '#603020', eye: '#3a2a10', heightPx: 36, outfit: 'bikini', hairStyle: 'pigtails' },
    { skin: '#b08060', hair: '#e8d0a0', eye: '#505080', heightPx: 38, outfit: 'shirt',  hairStyle: 'cap', capColor: '#2060c0' },
  ];

  // 10 shirts, aligned to FISH_TYPES indices (0=trout, 1=koi, ...).
  const shirts = [
    { main: '#a0c890', shadow: '#6a9060' }, // 0 trout
    { main: '#ee4422', shadow: '#a83020' }, // 1 koi
    { main: '#3a5c3a', shadow: '#223822' }, // 2 eel
    { main: '#f0e040', shadow: '#b0a820' }, // 3 puffer
    { main: '#2288ee', shadow: '#1660b0' }, // 4 swordfish
    { main: '#60b8d8', shadow: '#3880a0' }, // 5 minnow (boosted from pale)
    { main: '#c8a070', shadow: '#906838' }, // 6 carp
    { main: '#60a8d0', shadow: '#3878a0' }, // 7 flying fish
    { main: '#e87090', shadow: '#a84868' }, // 8 salmon
    { main: '#505868', shadow: '#2a303a' }, // 9 shadow (boosted from near-black)
  ];

  const DENIM_MAIN = '#2850a0';
  const DENIM_DARK = '#183070';
  const PANTS_MAIN = '#30364a';
  const PANTS_DARK = '#1d2235';

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const clamp = v => Math.max(0, Math.min(255, v));
    const r = clamp(((n >> 16) & 255) + amt);
    const g = clamp(((n >> 8) & 255) + amt);
    const b = clamp((n & 255) + amt);
    return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
  }

  function makeCanvas() {
    const c = document.createElement('canvas');
    c.width = CANVAS_W;
    c.height = CANVAS_H;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return [c, ctx];
  }

  function _drawHair(ctx, body) {
    const style = body.hairStyle || 'standard';
    if (style === 'cap') {
      const crown = body.capColor || '#303030';
      const brim = shade(crown, -30);
      ctx.fillStyle = crown;
      ctx.fillRect(4, 3, 8, 3);
      ctx.fillRect(3, 4, 1, 3);
      ctx.fillRect(12, 4, 1, 3);
      ctx.fillRect(5, 5, 6, 1); // crown front bump
      ctx.fillStyle = brim;
      ctx.fillRect(11, 6, 3, 1); // brim extending right
      ctx.fillRect(10, 6, 1, 1);
      return;
    }

    // Standard hair cap
    ctx.fillStyle = body.hair;
    ctx.fillRect(4, 3, 8, 3);
    const sideH = style === 'mullet' ? 11 : 4;
    ctx.fillRect(3, 4, 1, sideH);
    ctx.fillRect(12, 4, 1, sideH);
    if (style === 'mullet') {
      // Back-of-neck hangover below the neck line
      ctx.fillRect(4, 14, 1, 2);
      ctx.fillRect(11, 14, 1, 2);
    }
    if (style === 'pigtails') {
      // Two tufts poking out at ear-level
      ctx.fillRect(2, 7, 1, 5);
      ctx.fillRect(1, 9, 1, 4);
      ctx.fillRect(13, 7, 1, 5);
      ctx.fillRect(14, 9, 1, 4);
    }
  }

  function _drawFace(ctx, body) {
    const skinD = shade(body.skin, -35);

    // Head + neck sides
    ctx.fillStyle = body.skin;
    ctx.fillRect(5, 6, 6, 8);
    ctx.fillRect(4, 7, 1, 6);
    ctx.fillRect(11, 7, 1, 6);

    // Hair strands over forehead (only if there's hair; caps cover these)
    if ((body.hairStyle || 'standard') !== 'cap') {
      ctx.fillStyle = body.hair;
      ctx.fillRect(5, 6, 1, 1);
      ctx.fillRect(10, 6, 1, 1);
      ctx.fillRect(6, 5, 1, 1);
      ctx.fillRect(9, 5, 1, 1);
    }

    // Skin shading (right-side dither)
    ctx.fillStyle = skinD;
    ctx.fillRect(11, 8, 1, 1);
    ctx.fillRect(11, 10, 1, 1);
    ctx.fillRect(11, 12, 1, 1);
    ctx.fillRect(10, 13, 2, 1);

    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 9, 1, 1);
    ctx.fillRect(9, 9, 1, 1);
    ctx.fillStyle = body.eye;
    ctx.fillRect(6, 10, 1, 1);
    ctx.fillRect(9, 10, 1, 1);

    // Nose + mouth
    ctx.fillStyle = skinD;
    ctx.fillRect(8, 11, 1, 1);
    ctx.fillStyle = '#6a1820';
    ctx.fillRect(7, 12, 2, 1);
    ctx.fillStyle = skinD;
    ctx.fillRect(7, 13, 2, 1);
  }

  function _drawTorso(ctx, body, shirt) {
    const outfit = body.outfit || 'shirt';
    const muscle = body.build === 'muscle';
    const tx = muscle ? 2 : 3;
    const tw = muscle ? 12 : 10;
    const shirtD = shirt.shadow;

    if (outfit === 'bikini') {
      // Skin torso — upper chest + belly stay bare
      ctx.fillStyle = body.skin;
      ctx.fillRect(tx, 14, tw, 12);
      // Subtle skin shading on right side (belly)
      ctx.fillStyle = shade(body.skin, -25);
      for (let y = 21; y < 25; y += 2) ctx.fillRect(tx + tw - 1, y, 1, 1);

      // Thin shoulder straps running from shoulder to cups
      ctx.fillStyle = shirt.main;
      ctx.fillRect(5, 14, 1, 3);
      ctx.fillRect(10, 14, 1, 3);

      // Bikini cups at chest level (y=17..19), shaped as curved triangles.
      // PG-13 silhouette — just enough shape to read as female.
      ctx.fillRect(3, 17, 4, 2);
      ctx.fillRect(9, 17, 4, 2);
      ctx.fillRect(4, 19, 2, 1);
      ctx.fillRect(10, 19, 2, 1);

      // Cup edge shadow
      ctx.fillStyle = shirtD;
      ctx.fillRect(3, 18, 1, 1);
      ctx.fillRect(12, 18, 1, 1);

      // Under-bust + cleavage shadow gives the chest a subtle curve.
      const underShade = shade(body.skin, -30);
      ctx.fillStyle = underShade;
      ctx.fillRect(4, 20, 1, 1);
      ctx.fillRect(11, 20, 1, 1);
      ctx.fillRect(8, 18, 1, 2);
      return;
    }

    // shirt or tank — both use shirt-coloured torso.
    ctx.fillStyle = shirt.main;
    ctx.fillRect(tx, 14, tw, 12);
    ctx.fillStyle = shirtD;
    for (let y = 15; y < 25; y++) {
      ctx.fillRect(tx, y, 1, 1);
      ctx.fillRect(tx + tw - 1, y, 1, 1);
    }
    ctx.fillRect(tx, 25, tw, 1);

    if (outfit === 'tank') {
      // Cut out shoulders so the straps read. Skin pokes through at top corners.
      ctx.fillStyle = body.skin;
      ctx.fillRect(tx, 14, 2, 2);
      ctx.fillRect(tx + tw - 2, 14, 2, 2);
      // Leave centre two rows as straps (already shirt-coloured).
    }
  }

  function _drawArms(ctx, body, shirt, pose) {
    const outfit = body.outfit || 'shirt';
    const muscle = body.build === 'muscle';
    const bareArms = outfit === 'tank' || outfit === 'bikini';
    const armColor = bareArms ? body.skin : shirt.main;

    // Muscle + wider torso → arms shift outward one pixel.
    const leftX = muscle ? 0 : 1;
    const rightX = muscle ? 14 : 13;

    if (pose === 'cheer') {
      ctx.fillStyle = armColor;
      ctx.fillRect(leftX, 6, 2, 8);
      ctx.fillRect(rightX, 6, 2, 8);
      ctx.fillStyle = body.skin; // hands
      ctx.fillRect(leftX, 4, 2, 2);
      ctx.fillRect(rightX, 4, 2, 2);
    } else {
      ctx.fillStyle = armColor;
      ctx.fillRect(leftX, 14, 2, 10);
      ctx.fillRect(rightX, 14, 2, 10);
      ctx.fillStyle = body.skin; // hands
      ctx.fillRect(leftX, 24, 2, 2);
      ctx.fillRect(rightX, 24, 2, 2);
    }
  }

  function _drawPantsAndShoes(ctx, body) {
    const denim = body.outfit === 'bikini';
    const main = denim ? DENIM_MAIN : PANTS_MAIN;
    const dark = denim ? DENIM_DARK : PANTS_DARK;

    // Belt — skipped on bikini so jeans read as high-waisted denim.
    if (!denim) {
      ctx.fillStyle = '#1a0f0f';
      ctx.fillRect(3, 26, 10, 1);
    }

    ctx.fillStyle = main;
    ctx.fillRect(4, 27, 3, 12);
    ctx.fillRect(9, 27, 3, 12);
    ctx.fillStyle = dark;
    ctx.fillRect(6, 27, 1, 12);
    ctx.fillRect(11, 27, 1, 12);

    // Shoes
    ctx.fillStyle = '#14100f';
    ctx.fillRect(3, 39, 4, 3);
    ctx.fillRect(9, 39, 4, 3);
  }

  // Style-D drawing — "detailed retro pixel" with dithered shading.
  // pose: 'neutral' (arms at sides) | 'cheer' (arms raised beside head)
  function _drawBody(ctx, body, shirt, pose) {
    _drawHair(ctx, body);
    _drawFace(ctx, body);
    _drawTorso(ctx, body, shirt);
    _drawArms(ctx, body, shirt, pose);
    _drawPantsAndShoes(ctx, body);
  }

  function textureKey(bodyIdx, shirtIdx, pose) {
    const base = `crowd_b${bodyIdx}_s${shirtIdx}`;
    return pose === 'cheer' ? `${base}_cheer` : base;
  }

  function _buildDrinkTexture(scene) {
    if (scene.textures.exists('crowd_drink')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 4; canvas.height = 7;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    // Silver can body
    ctx.fillStyle = '#c4c4cc';
    ctx.fillRect(0, 1, 4, 5);
    // Top rim (darker)
    ctx.fillStyle = '#6a6a72';
    ctx.fillRect(0, 0, 4, 1);
    // Bottom rim
    ctx.fillStyle = '#86868c';
    ctx.fillRect(0, 6, 4, 1);
    // Red label stripe
    ctx.fillStyle = '#d02828';
    ctx.fillRect(0, 3, 4, 2);
    // Small highlight pixel
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1, 3, 1, 1);
    scene.textures.addCanvas('crowd_drink', canvas);
  }

  function buildTextures(scene) {
    _buildDrinkTexture(scene);
    const poses = ['neutral', 'cheer'];
    for (let b = 0; b < bodies.length; b++) {
      for (let s = 0; s < shirts.length; s++) {
        for (const pose of poses) {
          const key = textureKey(b, s, pose);
          if (scene.textures.exists(key)) continue;
          const [canvas, ctx] = makeCanvas();
          _drawBody(ctx, bodies[b], shirts[s], pose);
          scene.textures.addCanvas(key, canvas);
        }
      }
    }
  }

  function addSprite(scene, x, y, bodyIdx, shirtIdx) {
    const body = bodies[bodyIdx];
    const scale = body.heightPx / 40;
    return scene.add.image(x, y, textureKey(bodyIdx, shirtIdx))
      .setOrigin(0.5, 1)
      .setScale(scale);
  }

  window.Crowd = {
    BODY_COUNT: bodies.length,
    SHIRT_COUNT: shirts.length,
    bodies,
    shirts,
    buildTextures,
    textureKey,
    addSprite,
  };
})();
