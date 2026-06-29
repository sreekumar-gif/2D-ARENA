// ==========================================================================
// 2d_arena - Character Mechanics, Physics, & Drawing
// ==========================================================================

// Shared drawing helper to avoid re-creating closures every frame
function drawPart(ctx, x, y, pw, ph, bg, sh, hi) {
  ctx.fillStyle = '#050508';
  ctx.fillRect(x - 2, y - 2, pw + 4, ph + 4);
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, pw, ph);
  ctx.fillStyle = sh;
  ctx.fillRect(x, y + ph - 3, pw, 3);
  ctx.fillRect(x, y, 3, ph);
  if (hi) {
    ctx.fillStyle = hi;
    ctx.fillRect(x, y, pw, 2);
  }
}

export class Player {
  constructor(x, y, character, playerNumber) {
    this.x = x;
    this.y = y;
    this.character = character; // 'goku', 'naruto', 'luffy'
    this.playerNumber = playerNumber; // 1 or 2
    
    // Physical dimensions
    this.width = 44;
    this.height = 76;
    
    // Physics parameters
    this.vx = 0;
    this.vy = 0;
    this.speed = 5.5;
    this.baseSpeed = 5.5;
    this.gravity = 0.55;
    this.jumpForce = 13.5;
    this.friction = 0.85;
    this.isGrounded = false;
    this.jumpCount = 0;
    this.maxJumps = 2; // Double jump!

    // Combat attributes
    this.health = 100;
    this.energy = 0;
    this.maxEnergy = 100;
    this.facingLeft = playerNumber === 2; // P2 starts facing left
    this.isFrozen = false;
    this.freezeTimer = 0;
    this.isDead = false;

    // Animation States: 'idle', 'running', 'jumping', 'blocking', 'hit', 'basic', 'm1', 'm2'
    this.state = 'idle';
    this.stateTimer = 0; // Locks player action during attack/hurt animations

    // Dynamic graphic frame counting
    this.animFrame = 0;

    // Passive Ability Buff states
    this.kaiokenActive = false; // Goku passive
    this.chakraShroudActive = false; // Naruto passive
    this.hakiActive = false; // Luffy passive
    this.gearSecondActive = false; // Luffy Gear Second buff
  }

  // Check if player can take inputs
  canAct() {
    return !this.isDead && !this.isFrozen && this.stateTimer <= 0 && this.state !== 'hit';
  }

  // Update physical coordinates
  update(groundY, canvasWidth) {
    this.animFrame++;

    // 1. Apply Freeze Status
    if (this.isFrozen) {
      this.vx = 0;
      this.vy = 0;
      this.freezeTimer--;
      if (this.freezeTimer <= 0) {
        this.isFrozen = false;
      }
      return; // Block movement
    }

    // 2. Decrement hurts/attacks frame timers
    if (this.stateTimer > 0) {
      this.stateTimer--;
      if (this.stateTimer <= 0) {
        this.state = 'idle';
      }
    }

    // 3. Apply physics
    if (!this.isGrounded) {
      this.vy += this.gravity;
    }

    // 4. Horizontal Friction damping (apply before position update)
    if (this.isGrounded && this.state !== 'running' && this.state !== 'm1' && this.state !== 'm2') {
      this.vx *= this.friction;
    }
    
    this.x += this.vx;
    this.y += this.vy;

    // 5. Floor landing boundaries
    if (this.y + this.height >= groundY) {
      this.y = groundY - this.height;
      this.vy = 0;
      this.isGrounded = true;
      this.jumpCount = 0;
      if (this.state === 'jumping') {
        this.state = 'idle';
      }
    }

    // 6. Arena screen boundaries
    if (this.x < 0) {
      this.x = 0;
      this.vx = 0;
    } else if (this.x + this.width > canvasWidth) {
      this.x = canvasWidth - this.width;
      this.vx = 0;
    }

    // 7. Update Passive buffs based on health
    this.updatePassives();
  }

  updatePassives() {
    // Goku: Kaioken activates below 40% health (increases speed)
    if (this.character === 'goku') {
      if (this.health <= 40 && this.health > 0) {
        this.kaiokenActive = true;
        this.speed = 7.0;
      } else {
        this.kaiokenActive = false;
        this.speed = this.baseSpeed;
      }
    }

    // Naruto: Nine-Tails shroud activates below 35% health
    if (this.character === 'naruto') {
      if (this.health <= 35 && this.health > 0) {
        this.chakraShroudActive = true;
        this.speed = 6.5;
      } else {
        this.chakraShroudActive = false;
        this.speed = this.baseSpeed;
      }
    }

    // Luffy: Haki activates below 40% HP (attacks ignore block)
    if (this.character === 'luffy') {
      this.hakiActive = this.health <= 40 && this.health > 0;
    }
  }

  // Trigger taking damage
  takeDamage(amount, knockbackX, isKnockup = false, attacker = null) {
    if (this.isDead) return { damage: 0, hit: false };

    // Luffy Haki: attacks ignore block below 40% HP (check attacker's Haki, not defender's)
    const attackerHasHaki = attacker && attacker.hakiActive;
    if (this.state === 'blocking' && !attackerHasHaki) {
      this.health = Math.max(0, this.health - Math.floor(amount * 0.2));
      this.vx += knockbackX * 0.3;
      this.energy += Math.floor(amount * 0.4);
      if (this.energy > this.maxEnergy) this.energy = this.maxEnergy;
      const blocked = Math.floor(amount * 0.2);
      if (this.health <= 0) {
        this.isDead = true;
        this.state = 'ko';
      }
      return { damage: blocked, hit: false };
    }

    this.health = Math.max(0, this.health - amount);
    this.isFrozen = false; // Break freeze state on hit
    
    if (this.health <= 0) {
      this.health = 0;
      this.isDead = true;
      this.state = 'ko';
      this.vx = knockbackX * 1.5;
      this.vy = isKnockup ? -8 : -4;
    } else {
      this.state = 'hit';
      this.stateTimer = 18; // 18 frames of hit stun
      this.vx = knockbackX;
      this.vy = isKnockup ? -7 : -2.5;
      this.isGrounded = false;
    }

    return { damage: amount, hit: true };
  }

  // Draw the procedural pixel art character
  draw(ctx, renderer) {
    ctx.save();

    // Flip sprite horizontally based on facing direction
    const centerX = this.x + this.width / 2;
    ctx.translate(centerX, this.y + this.height / 2);
    if (this.facingLeft) {
      ctx.scale(-1, 1);
    }
    
    // Draw character specific sprites centered
    const drawX = -this.width / 2;
    const drawY = -this.height / 2;

    // 1. Draw Active Power-up Glowing Auras
    this.drawAura(ctx);

    // 2. Draw Frozen Overlay
    if (this.isFrozen) {
      ctx.fillStyle = 'rgba(0, 240, 255, 0.4)';
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#00f0ff';
      ctx.fillRect(drawX - 4, drawY - 4, this.width + 8, this.height + 8);
      ctx.shadowBlur = 0;
    }

    // 3. Draw Character models
    switch (this.character) {
      case 'goku':
        this.drawGoku(ctx, drawX, drawY);
        break;
      case 'naruto':
        this.drawNaruto(ctx, drawX, drawY);
        break;
      case 'luffy':
        this.drawLuffy(ctx, drawX, drawY);
        break;
    }

    ctx.restore();

    // 4. Draw casting markers / active charge indicator
    this.drawCastingFX(ctx, renderer);
  }

  // Drawing Auras (Kaioken, Nine-Tails Chakra)
  drawAura(ctx) {
    const drawX = -this.width / 2;
    const drawY = -this.height / 2;
    const w = this.width;
    const h = this.height;
    
    if (this.kaiokenActive && !this.isDead) {
      // Goku Kaioken: Burning Crimson aura
      ctx.save();
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#ff003c';
      ctx.fillStyle = 'rgba(255, 0, 60, 0.25)';
      ctx.beginPath();
      const pulse = Math.sin(this.animFrame * 0.15) * 5;
      ctx.moveTo(drawX - 6 - pulse, drawY + h);
      ctx.lineTo(drawX - 2, drawY - 4 - pulse);
      ctx.lineTo(0, drawY - 12 - pulse);
      ctx.lineTo(drawX + w + 2, drawY - 4 - pulse);
      ctx.lineTo(drawX + w + 6 + pulse, drawY + h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (this.chakraShroudActive && !this.isDead) {
      // Naruto Nine-Tails: Pulsing Orange Aura
      ctx.save();
      ctx.shadowBlur = 18;
      ctx.shadowColor = '#ff6c00';
      ctx.fillStyle = 'rgba(255, 108, 0, 0.25)';
      const pulse = Math.cos(this.animFrame * 0.18) * 4;
      ctx.fillRect(drawX - 4 - pulse, drawY - 4 - pulse, w + 8 + pulse * 2, h + 8 + pulse * 2);
      ctx.restore();
    } else if (this.hakiActive && !this.isDead) {
      // Luffy Haki: Dark purple/black aura
      ctx.save();
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#4a0060';
      ctx.fillStyle = 'rgba(40, 0, 60, 0.3)';
      const pulse = Math.cos(this.animFrame * 0.15) * 4;
      ctx.fillRect(drawX - 4 - pulse, drawY - 4 - pulse, w + 8 + pulse * 2, h + 8 + pulse * 2);
      ctx.restore();
    }
  }

  // Draw GOKU procedurally
  drawGoku(ctx, dx, dy) {
    const w = this.width;
    const h = this.height;

    // Body colors and shading
    let hairColor = '#16161a';
    let hairHighlight = '#4b4c52';
    let hairShadow = '#0a0a0d';

    let giColor = '#ff5b00';
    let giHighlight = '#ff8f4d';
    let giShadow = '#c43d00';

    let skinColor = '#ffd0a1';
    let skinShadow = '#e0a972';

    let beltColor = '#003cff';
    let beltShadow = '#0025c4';

    if (this.kaiokenActive) {
      hairColor = '#ff2b00';
      hairHighlight = '#ff7b5c';
      hairShadow = '#a61c00';
      skinColor = '#ffb3a1';
      skinShadow = '#d47b68';
    }

    if (this.state === 'm1') {
      // Super Saiyan
      hairColor = '#ffee00';
      hairHighlight = '#fffb96';
      hairShadow = '#b89900';
    }

    let bob = 0;
    if (this.state === 'idle') {
      bob = Math.sin(this.animFrame * 0.1) * 2;
    }

    // 1. Boots (Base)
    const bootY = dy + h - 12;
    drawPart(ctx, dx + 5, bootY, 11, 12, '#0f182c', '#050a14', '#3b5485');
    drawPart(ctx, dx + w - 16, bootY, 11, 12, '#0f182c', '#050a14', '#3b5485');
    // Red laces details
    ctx.fillStyle = '#ff3300';
    ctx.fillRect(dx + 5, bootY, 11, 2);
    ctx.fillRect(dx + w - 16, bootY, 11, 2);

    // 2. Legs (Pants)
    const legY = dy + h - 34 + bob;
    if (this.state === 'running') {
      const anim = Math.sin(this.animFrame * 0.2) * 5;
      drawPart(ctx, dx + 5, legY + anim, 12, 22, giColor, giShadow, giHighlight);
      drawPart(ctx, dx + w - 17, legY - anim, 12, 22, giColor, giShadow, giHighlight);
    } else {
      drawPart(ctx, dx + 4, legY, 12, 22, giColor, giShadow, giHighlight);
      drawPart(ctx, dx + w - 16, legY, 12, 22, giColor, giShadow, giHighlight);
    }

    // 3. Torso (Martial Arts Gi)
    const torsoY = dy + 28 + bob;
    drawPart(ctx, dx + 7, torsoY, w - 14, 20, giColor, giShadow, giHighlight);
    // V neck shirt
    ctx.fillStyle = beltColor;
    ctx.fillRect(dx + 13, torsoY, w - 26, 6);
    // Sash Belt
    drawPart(ctx, dx + 6, torsoY + 16, w - 12, 5, beltColor, beltShadow, '#4d72ff');

    // 4. Arms & Hands
    const armY = dy + 28 + bob;
    if (this.state === 'basic' && this.stateTimer > 0) {
      // Extended punch
      drawPart(ctx, dx + w - 10, armY - 2, 18, 9, skinColor, skinShadow, '#fff');
      ctx.fillStyle = beltColor;
      ctx.fillRect(dx + w - 14, armY - 3, 4, 11); // wristband
    } else if (this.state === 'm1') {
      // Kamehameha hands
      drawPart(ctx, dx + w - 4, dy + 32, 12, 11, skinColor, skinShadow, '#fff');
    } else {
      // L arm
      drawPart(ctx, dx + 1, armY, 6, 14, skinColor, skinShadow, '#fff');
      // R arm
      drawPart(ctx, dx + w - 7, armY, 6, 14, skinColor, skinShadow, '#fff');
      
      // wristbands
      ctx.fillStyle = beltColor;
      ctx.fillRect(dx + 1, armY + 10, 6, 4);
      ctx.fillRect(dx + w - 7, armY + 10, 6, 4);
    }

    // 5. Head & Face
    const faceY = dy + 10 + bob;
    drawPart(ctx, dx + 12, faceY, 20, 18, skinColor, skinShadow, '#fff');
    
    // Eyes
    ctx.fillStyle = '#fff';
    ctx.fillRect(dx + w - 17, faceY + 5, 5, 4);
    ctx.fillStyle = '#050508';
    ctx.fillRect(dx + w - 15, faceY + 5, 2, 4); // pupil
    
    if (this.state === 'm1') {
      ctx.fillStyle = '#00f0ff'; // Super Saiyan eyes
      ctx.fillRect(dx + w - 17, faceY + 5, 5, 4);
    }

    // Mouth / Grin
    ctx.fillStyle = '#050508';
    if (this.state === 'hit') {
      ctx.fillRect(dx + w - 18, faceY + 11, 4, 4); // hurt mouth
    } else {
      ctx.fillRect(dx + w - 16, faceY + 12, 3, 2); // small smile
    }

    // 6. Hair
    ctx.save();
    // Add glow for Super Saiyan
    if (hairColor === '#ffee00') {
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#ffee00';
    }
    
    // Draw hair spikes with outline and shading
    const drawSpike = (x1, y1, x2, y2, x3, y3) => {
      // Outline
      ctx.fillStyle = '#050508';
      ctx.beginPath();
      ctx.moveTo(x1 - 2, y1 - 2);
      ctx.lineTo(x2, y2 - 3);
      ctx.lineTo(x3 + 2, y3 + 2);
      ctx.closePath();
      ctx.fill();

      // Base
      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();

      // Inner Highlight
      ctx.fillStyle = hairHighlight;
      ctx.beginPath();
      ctx.moveTo(x1 + 1, y1 + 1);
      ctx.lineTo(x2, y2 + 2);
      ctx.lineTo((x1+x3)/2, (y1+y3)/2);
      ctx.closePath();
      ctx.fill();
    };

    // Main hair base block
    drawPart(ctx, dx + 8, dy + bob, 24, 12, hairColor, hairShadow, hairHighlight);

    // Left spikes
    drawSpike(dx + 9, dy + 12 + bob, dx - 5, dy + 1 + bob, dx + 13, dy + bob);
    // Top central spikes
    drawSpike(dx + 11, dy + 2 + bob, dx + 20, dy - 13 + bob, dx + 30, dy + 2 + bob);
    // Right spikes
    drawSpike(dx + w - 13, dy + 12 + bob, dx + w + 6, dy - 3 + bob, dx + w - 24, dy + bob);

    ctx.restore();
  }

  // ─── NARUTO (Naruto Shippuden) ──────────────────────────────────────
  drawNaruto(ctx, dx, dy) {
    const w = this.width;
    const h = this.height;

    let bob = 0;
    if (this.state === 'idle') {
      bob = Math.sin(this.animFrame * 0.12) * 1.5;
    }

    // Colors
    let suitColor = '#ff6200';
    let suitHighlight = '#ff8c3a';
    let suitShadow = '#cc4b00';

    let darkColor = '#1d1d1f';
    let darkShadow = '#0c0c0d';

    let skinColor = '#ffd0a1';
    let skinShadow = '#e0a972';

    let hairColor = '#ffdd00';
    let hairHighlight = '#fff575';
    let hairShadow = '#cca700';

    if (this.chakraShroudActive) {
      hairColor = '#ff9000';
      hairHighlight = '#ffba59';
      hairShadow = '#cc6f00';
      suitColor = '#ff3c00';
      suitHighlight = '#ff6e3d';
      suitShadow = '#b82700';
    }

    // 1. Blue ninja shoes
    const bootY = dy + h - 7 + bob;
    drawPart(ctx, dx + 6, bootY, 10, 7, '#0026ff', '#0018a3', '#4d6eff');
    drawPart(ctx, dx + w - 16, bootY, 10, 7, '#0026ff', '#0018a3', '#4d6eff');
    // Open toes skin
    ctx.fillStyle = skinColor;
    ctx.fillRect(dx + 11, bootY + 2, 4, 4);
    ctx.fillRect(dx + w - 11, bootY + 2, 4, 4);

    // 2. Legs (Orange pants + bandages)
    const legY = dy + h - 28 + bob;
    if (this.state === 'running') {
      const anim = Math.cos(this.animFrame * 0.22) * 6;
      drawPart(ctx, dx + 6, legY + anim, 10, 22, suitColor, suitShadow, suitHighlight);
      drawPart(ctx, dx + w - 16, legY - anim, 10, 22, suitColor, suitShadow, suitHighlight);
    } else {
      drawPart(ctx, dx + 6, legY, 10, 22, suitColor, suitShadow, suitHighlight);
      drawPart(ctx, dx + w - 16, legY, 10, 22, suitColor, suitShadow, suitHighlight);
      // Bandage wraps on right leg
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(dx + w - 16, legY + 8, 10, 4);
    }

    // 3. Torso (Orange Track Jacket)
    const torsoY = dy + 28 + bob;
    drawPart(ctx, dx + 7, torsoY, w - 14, 22, suitColor, suitShadow, suitHighlight);
    // Black shoulder highlights
    ctx.fillStyle = darkColor;
    ctx.fillRect(dx + 7, torsoY, 6, 8);
    ctx.fillRect(dx + w - 13, torsoY, 6, 8);
    ctx.fillRect(dx + 10, torsoY + 20, w - 20, 2);
    // White collar
    ctx.fillStyle = '#eaeaea';
    ctx.fillRect(dx + 11, torsoY - 2, w - 22, 3);

    // 4. Arms
    const armY = dy + 30 + bob;
    if (this.state === 'basic' && this.stateTimer > 0) {
      // Slash motion
      drawPart(ctx, dx + w - 10, armY, 15, 7, suitColor, suitShadow, suitHighlight);
      ctx.fillStyle = skinColor;
      ctx.fillRect(dx + w + 3, armY, 4, 7);
    } else if (this.state === 'm1') {
      // Swirling Rasengan in hand
      drawPart(ctx, dx + w - 6, dy + 32, 10, 8, skinColor, skinShadow, '#fff');
    } else {
      drawPart(ctx, dx + 2, armY, 5, 12, suitColor, suitShadow, suitHighlight);
      drawPart(ctx, dx + 2, armY + 12, 5, 4, skinColor, skinShadow, '#fff');
      drawPart(ctx, dx + w - 7, armY, 5, 12, suitColor, suitShadow, suitHighlight);
      drawPart(ctx, dx + w - 7, armY + 12, 5, 4, skinColor, skinShadow, '#fff');
    }

    // 5. Face & Forehead Protector Band
    const faceY = dy + 10 + bob;
    drawPart(ctx, dx + 12, faceY, 20, 18, skinColor, skinShadow, '#fff');
    
    // Whisker marks
    ctx.fillStyle = '#050508';
    ctx.fillRect(dx + 14, faceY + 10, 2, 1);
    ctx.fillRect(dx + 13, faceY + 12, 3, 1);
    ctx.fillRect(dx + 27, faceY + 10, 2, 1);
    ctx.fillRect(dx + 26, faceY + 12, 3, 1);

    // Headband
    ctx.fillStyle = '#0033cc';
    ctx.fillRect(dx + 11, faceY + 1, 22, 5); // Cloth
    ctx.fillStyle = '#9e9e9e';
    ctx.fillRect(dx + 16, faceY + 2, 12, 3); // Metal
    // Leaf Village symbol (spiral)
    ctx.fillStyle = '#555';
    ctx.fillRect(dx + 20, faceY + 3, 2, 1);
    ctx.fillRect(dx + 21, faceY + 2, 1, 1);
    ctx.fillRect(dx + 22, faceY + 3, 1, 1);
    ctx.fillRect(dx + 21, faceY + 4, 1, 1);

    // Eyes
    ctx.fillStyle = '#fff';
    ctx.fillRect(dx + w - 17, faceY + 7, 5, 3);
    if (this.chakraShroudActive) {
      ctx.fillStyle = '#ff0000'; // Kyuubi eyes
      ctx.fillRect(dx + w - 15, faceY + 7, 2, 3);
    } else {
      ctx.fillStyle = '#00aeff'; // Blue eyes
      ctx.fillRect(dx + w - 15, faceY + 7, 2, 3);
    }

    // 6. Spiky Naruto Hair
    ctx.save();
    ctx.fillStyle = hairColor;
    drawPart(ctx, dx + 10, faceY - 8, 24, 9, hairColor, hairShadow, hairHighlight);
    
    // Spikes drawing
    const drawSpike = (x1, y1, x2, y2, x3, y3) => {
      ctx.fillStyle = '#050508';
      ctx.beginPath();
      ctx.moveTo(x1 - 1, y1 - 1);
      ctx.lineTo(x2, y2 - 2);
      ctx.lineTo(x3 + 1, y3 + 1);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = hairColor;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
    };

    drawSpike(dx + 12, faceY - 8, dx + 15, faceY - 15, dx + 18, faceY - 8);
    drawSpike(dx + 18, faceY - 8, dx + 22, faceY - 17, dx + 26, faceY - 8);
    drawSpike(dx + 26, faceY - 8, dx + 29, faceY - 14, dx + 32, faceY - 8);
    ctx.restore();
  }

  // ─── LUFFY (One Piece) ─────────────────────────────────────────────
  drawLuffy(ctx, dx, dy) {
    ctx.save();
    const isHit = this.state === 'hit';
    const isM1 = this.state === 'm1';
    const isBasic = this.state === 'basic';
    const isM2 = this.state === 'm2';
    const bob = this.state === 'idle' ? Math.sin(this.animFrame * 0.1) * 2 : 0;
    const skin = '#f5c89a';
    const skinSh = '#d4a070';
    const isGear = this.gearSecondActive || isM2;

    // Legs (red shorts)
    const legOff = this.state === 'running' ? Math.sin(this.animFrame * 0.3) * 4 : 0;
    drawPart(ctx, dx + 8, dy + 50 + legOff, 12, 26, '#cc2200', '#991100', '#ee3311');
    drawPart(ctx, dx + 24, dy + 50 - legOff, 12, 26, '#cc2200', '#991100', '#ee3311');
    // Sandals
    drawPart(ctx, dx + 6, dy + 72 + legOff, 14, 6, '#8B4513', '#5a2d0c', null);
    drawPart(ctx, dx + 24, dy + 72 - legOff, 14, 6, '#8B4513', '#5a2d0c', null);

    // Torso (red vest, open chest, scar X)
    drawPart(ctx, dx + 6, dy + 22, 32, 30, '#cc2200', '#991100', '#ee3311');
    // Open chest
    ctx.fillStyle = skin;
    ctx.fillRect(dx + 16, dy + 24, 12, 14);
    // X scar on chest
    ctx.strokeStyle = '#a07050';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dx + 18, dy + 26); ctx.lineTo(dx + 26, dy + 36);
    ctx.moveTo(dx + 26, dy + 26); ctx.lineTo(dx + 18, dy + 36);
    ctx.stroke();

    // Arms (stretchy - extend further for attacks)
    const armLen = isBasic ? 22 : (isM1 ? 18 : 14);
    drawPart(ctx, dx + 38, dy + 24, armLen, 10, skin, skinSh, null);
    drawPart(ctx, dx - armLen + 4, dy + 24, armLen, 10, skin, skinSh, null);

    // Gum-Gum Gatling fists
    if (isM1) {
      for (let i = 0; i < 4; i++) {
        const fx = dx + 38 + armLen + i * 6;
        const fy = dy + 20 + Math.sin(this.animFrame * 0.5 + i) * 8;
        ctx.fillStyle = skin;
        ctx.fillRect(fx, fy, 8, 8);
        ctx.fillStyle = '#c09060';
        ctx.fillRect(fx, fy + 5, 8, 3);
      }
    }

    // Head
    drawPart(ctx, dx + 10, dy + 2 + bob, 24, 22, skin, skinSh, null);

    // Face
    ctx.fillStyle = isHit ? '#fff' : '#222';
    ctx.fillRect(dx + 16, dy + 10 + bob, 5, 4);
    ctx.fillRect(dx + 24, dy + 10 + bob, 5, 4);

    // Smile / determined expression
    ctx.fillStyle = '#c08060';
    if (isM1 || isBasic) {
      ctx.fillRect(dx + 16, dy + 17 + bob, 12, 3);
    } else {
      ctx.fillRect(dx + 18, dy + 18 + bob, 8, 2);
    }

    // Straw hat (sits on head, red band)
    ctx.fillStyle = '#e8c840';
    ctx.fillRect(dx + 6, dy - 4 + bob, 32, 8);
    ctx.fillRect(dx + 2, dy + 0 + bob, 40, 5);
    ctx.fillStyle = '#cc2200';
    ctx.fillRect(dx + 6, dy - 2 + bob, 32, 3);
    // Hat highlight
    ctx.fillStyle = '#f0d860';
    ctx.fillRect(dx + 12, dy - 3 + bob, 16, 2);

    // Gear Second steam (pink glow)
    if (isGear) {
      ctx.save();
      ctx.globalAlpha = 0.3 + Math.sin(this.animFrame * 0.2) * 0.15;
      ctx.fillStyle = '#ff6080';
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#ff4060';
      ctx.fillRect(dx - 4, dy - 8, 52, 92);
      ctx.restore();
    }

    ctx.restore();
  }

  // Draw casting particle trails, charge FX, Kamehameha charging auras
  drawCastingFX(ctx, renderer) {
    if (this.state === 'm1' && this.character === 'goku' && this.stateTimer > 30) {
      // Goku Kamehameha Charging: spawn blue energy sparkles sucking into palms
      const handX = this.x + (this.facingLeft ? -10 : this.width + 10);
      const handY = this.y + this.height / 2;

      renderer.addParticle({
        x: handX + (Math.random() * 40 - 20),
        y: handY + (Math.random() * 40 - 20),
        vx: (this.facingLeft ? 1.5 : -1.5) + (Math.random() * 2 - 1),
        vy: Math.random() * 2 - 1,
        size: Math.random() * 3 + 2,
        color: '#00f0ff',
        glow: true,
        maxLife: 15
      });
    }

    if (this.state === 'm1' && this.character === 'naruto' && this.stateTimer > 0) {
      // Naruto Rasengan: swirling cyan particles orbiting hand
      const handX = this.x + (this.facingLeft ? -6 : this.width + 6);
      const handY = this.y + 40;
      
      const angle = this.animFrame * 0.4;
      const rx = Math.cos(angle) * 16;
      const ry = Math.sin(angle) * 16;

      renderer.addParticle({
        x: handX + rx,
        y: handY + ry,
        vx: -rx * 0.1,
        vy: -ry * 0.1,
        size: 4,
        color: '#00f0ff',
        glow: true,
        maxLife: 8
      });
    }

    if (this.state === 'm1' && this.character === 'luffy' && this.stateTimer > 0) {
      // Luffy Gum-Gum Gatling: rapid fist particles
      const handX = this.x + (this.facingLeft ? -20 : this.width + 20);
      const handY = this.y + 24 + Math.sin(this.animFrame * 0.5) * 8;

      renderer.addParticle({
        x: handX + (Math.random() * 10 - 5),
        y: handY + (Math.random() * 10 - 5),
        vx: this.facingLeft ? -2 : 2,
        vy: Math.random() * 2 - 1,
        size: Math.random() * 3 + 2,
        color: '#ff6040',
        glow: true,
        maxLife: 10
      });
    }
  }
}
