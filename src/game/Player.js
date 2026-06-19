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
    this.character = character; // 'goku', 'eleven', 'naruto'
    this.playerNumber = playerNumber; // 1 or 2
    
    // Physical dimensions
    this.width = 44;
    this.height = 76;
    
    // Physics parameters
    this.vx = 0;
    this.vy = 0;
    this.speed = 5.5;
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
    this.nosebleedActive = false; // Eleven passive
    this.sharinganActive = false; // Sasuke passive
    this.hakiActive = false; // Luffy passive
    this.enduranceActive = false; // Zoro passive
    this.sixEyesActive = false; // Gojo passive
    this.fullCowlActive = false; // Deku passive
    this.oneForAllActive = false; // Deku passive
    this.hinokamiActive = false; // Tanjiro passive
    this.gearSecondActive = false; // Luffy Gear Second buff
    this.dodgeUsed = false; // Tanjiro passive (one-time dodge)
    this.counterDamage = 0; // Sasuke passive (counter damage)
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
        this.speed = 5.5;
      }
    }

    // Naruto: Nine-Tails shroud activates below 35% health
    if (this.character === 'naruto') {
      if (this.health <= 35 && this.health > 0) {
        this.chakraShroudActive = true;
        this.speed = 6.5;
      } else {
        this.chakraShroudActive = false;
        this.speed = 5.5;
      }
    }

    // Eleven: Telekinetic stress activated above 70 energy
    if (this.character === 'eleven') {
      this.nosebleedActive = this.energy >= 70;
    }

    // Sasuke: Sharingan activates below 30% HP (counter on next hit)
    if (this.character === 'sasuke') {
      if (this.health <= 30 && this.health > 0) {
        this.sharinganActive = true;
      } else {
        this.sharinganActive = false;
      }
    }

    // Luffy: Haki activates below 40% HP (attacks ignore block)
    if (this.character === 'luffy') {
      this.hakiActive = this.health <= 40 && this.health > 0;
    }

    // Zoro: Endurance activates below 25% HP (damage reduction)
    if (this.character === 'zoro') {
      this.enduranceActive = this.health <= 25 && this.health > 0;
    }

    // Gojo: Six Eyes activates below 35% HP (faster energy regen)
    if (this.character === 'gojo') {
      this.sixEyesActive = this.health <= 35 && this.health > 0;
    }

    // Deku: Full Cowl / One For All below 30% HP (damage boost)
    if (this.character === 'deku') {
      this.oneForAllActive = this.health <= 30 && this.health > 0;
    }

    // Tanjiro: Hinokami Kagura below 25% HP (one-time auto-dodge)
    if (this.character === 'tanjiro') {
      if (this.health <= 25 && this.health > 0 && !this.dodgeUsed) {
        this.hinokamiActive = true;
      } else {
        this.hinokamiActive = false;
      }
    }
  }

  // Trigger taking damage
  takeDamage(amount, knockbackX, isKnockup = false, attacker = null) {
    if (this.isDead) return { damage: 0, hit: false };

    // Tanjiro Hinokami Kagura: one-time auto-dodge
    if (this.hinokamiActive && !this.dodgeUsed) {
      this.dodgeUsed = true;
      this.hinokamiActive = false;
      return { damage: 0, hit: false };
    }

    // Zoro Endurance: reduce incoming damage by 30% below 25% HP
    let finalAmount = amount;
    if (this.enduranceActive) {
      finalAmount = Math.floor(amount * 0.7);
    }

    // Luffy Haki: attacks ignore block below 40% HP (check attacker's Haki, not defender's)
    const attackerHasHaki = attacker && attacker.hakiActive;
    if (this.state === 'blocking' && !attackerHasHaki) {
      this.health = Math.max(0, this.health - Math.floor(finalAmount * 0.2));
      this.vx += knockbackX * 0.3;
      this.energy += Math.floor(finalAmount * 0.4);
      if (this.energy > this.maxEnergy) this.energy = this.maxEnergy;
      const blocked = Math.floor(finalAmount * 0.2);
      if (this.health <= 0) {
        this.isDead = true;
        this.state = 'ko';
      }
      return { damage: blocked, hit: false };
    }

    // Sasuke Sharingan: store counter damage bonus when hit below 30% HP
    if (this.character === 'sasuke' && this.sharinganActive) {
      this.counterDamage = Math.floor(finalAmount * 0.5);
    }

    this.health = Math.max(0, this.health - finalAmount);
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

    return { damage: finalAmount, hit: true };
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
      case 'eleven':
        this.drawEleven(ctx, drawX, drawY);
        break;
      case 'naruto':
        this.drawNaruto(ctx, drawX, drawY);
        break;
      case 'sasuke':
        this.drawSasuke(ctx, drawX, drawY);
        break;
      case 'luffy':
        this.drawLuffy(ctx, drawX, drawY);
        break;
      case 'zoro':
        this.drawZoro(ctx, drawX, drawY);
        break;
      case 'gojo':
        this.drawGojo(ctx, drawX, drawY);
        break;
      case 'deku':
        this.drawDeku(ctx, drawX, drawY);
        break;
      case 'tanjiro':
        this.drawTanjiro(ctx, drawX, drawY);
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
    } else if (this.sharinganActive && !this.isDead) {
      // Sasuke Sharingan: Red pulse aura
      ctx.save();
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#ff2020';
      ctx.fillStyle = 'rgba(255, 32, 32, 0.15)';
      const pulse = Math.sin(this.animFrame * 0.2) * 3;
      ctx.fillRect(drawX - 3 - pulse, drawY - 3 - pulse, w + 6 + pulse * 2, h + 6 + pulse * 2);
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
    } else if (this.enduranceActive && !this.isDead) {
      // Zoro Endurance: Red shield
      ctx.save();
      ctx.globalAlpha = 0.15 + Math.sin(this.animFrame * 0.12) * 0.08;
      ctx.fillStyle = '#ff4040';
      ctx.fillRect(drawX - 4, drawY - 4, w + 8, h + 8);
      ctx.restore();
    } else if (this.sixEyesActive && !this.isDead) {
      // Gojo Six Eyes: Blue glow
      ctx.save();
      ctx.globalAlpha = 0.15 + Math.sin(this.animFrame * 0.2) * 0.08;
      ctx.fillStyle = '#4080ff';
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#4080ff';
      ctx.fillRect(drawX - 4, drawY - 4, w + 8, h + 8);
      ctx.restore();
    } else if (this.oneForAllActive && !this.isDead) {
      // Deku One For All: Green lightning
      ctx.save();
      ctx.globalAlpha = 0.2 + Math.sin(this.animFrame * 0.15) * 0.1;
      ctx.fillStyle = '#40ff40';
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#20ff20';
      ctx.fillRect(drawX - 4, drawY - 4, w + 8, h + 8);
      ctx.restore();
    } else if (this.hinokamiActive && !this.isDead) {
      // Tanjiro Hinokami Kagura: Fire circle
      ctx.save();
      ctx.globalAlpha = 0.2 + Math.sin(this.animFrame * 0.2) * 0.1;
      ctx.strokeStyle = '#ff6020';
      ctx.lineWidth = 2;
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#ff4000';
      ctx.beginPath();
      ctx.arc(drawX + w / 2, drawY + h / 2, 40, 0, Math.PI * 2);
      ctx.stroke();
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

  // Draw ELEVEN procedurally
  drawEleven(ctx, dx, dy) {
    const w = this.width;
    const h = this.height;

    let bob = 0;
    if (this.state === 'm1' || this.state === 'm2') {
      bob = Math.sin(this.animFrame * 0.25) * 8 - 4;
    } else if (this.state === 'idle') {
      bob = Math.sin(this.animFrame * 0.08) * 1.5;
    }

    // Colors
    let skinColor = '#ffd0a1';
    let skinShadow = '#e0a972';
    
    let dressColor = '#ff7dbb';
    let dressHighlight = '#ffa8d3';
    let dressShadow = '#d4488b';

    let jacketColor = '#2255aa';
    let jacketHighlight = '#4d88ff';
    let jacketShadow = '#123370';

    let hairColor = '#5c3a21';
    let hairHighlight = '#7c5437';
    let hairShadow = '#3c2415';

    // 1. Shoes
    const bootY = dy + h - 8 + bob;
    drawPart(ctx, dx + 7, bootY, 9, 8, '#ffffff', '#d1d1d1', '#ffffff');
    drawPart(ctx, dx + w - 16, bootY, 9, 8, '#ffffff', '#d1d1d1', '#ffffff');
    ctx.fillStyle = '#050508';
    ctx.fillRect(dx + 7, bootY + 5, 9, 3);
    ctx.fillRect(dx + w - 16, bootY + 5, 9, 3);

    // 2. Legs (Socks)
    const legY = dy + h - 25 + bob;
    drawPart(ctx, dx + 9, legY, 6, 17, '#eaeaea', '#b8b8b8', '#ffffff');
    drawPart(ctx, dx + w - 15, legY, 6, 17, '#eaeaea', '#b8b8b8', '#ffffff');
    // Knees (Skin)
    ctx.fillStyle = skinColor;
    ctx.fillRect(dx + 9, legY - 3, 6, 3);
    ctx.fillRect(dx + w - 15, legY - 3, 6, 3);

    // 3. Pink Dress & Blue Jacket
    // Pink skirt
    const skirtY = dy + h - 37 + bob;
    drawPart(ctx, dx + 5, skirtY, w - 10, 13, dressColor, dressShadow, dressHighlight);
    // Torso dress
    const torsoY = dy + 32 + bob;
    drawPart(ctx, dx + 8, torsoY, w - 16, 18, dressColor, dressShadow, dressHighlight);
    // Jacket open sides
    drawPart(ctx, dx + 5, torsoY, 6, 16, jacketColor, jacketShadow, jacketHighlight);
    drawPart(ctx, dx + w - 11, torsoY, 6, 16, jacketColor, jacketShadow, jacketHighlight);
    // Jacket Collar
    ctx.fillStyle = jacketHighlight;
    ctx.fillRect(dx + 8, torsoY - 2, w - 16, 3);

    // 4. Arms
    if (this.state === 'm1' || this.state === 'm2') {
      // Outstretched telekinetic arm
      drawPart(ctx, dx + w - 10, torsoY - 8, 16, 7, skinColor, skinShadow, '#fff');
      
      // Psychic field glow
      ctx.fillStyle = '#bd00ff';
      ctx.fillRect(dx + w + 7 + Math.sin(this.animFrame * 0.5) * 3, torsoY - 10, 4, 4);
    } else {
      // L arm
      drawPart(ctx, dx + 2, torsoY, 5, 12, jacketColor, jacketShadow, jacketHighlight);
      drawPart(ctx, dx + 2, torsoY + 12, 5, 5, skinColor, skinShadow, '#fff');
      // R arm
      drawPart(ctx, dx + w - 7, torsoY, 5, 12, jacketColor, jacketShadow, jacketHighlight);
      drawPart(ctx, dx + w - 7, torsoY + 12, 5, 5, skinColor, skinShadow, '#fff');
    }

    // 5. Head & Face
    const faceY = dy + 12 + bob;
    drawPart(ctx, dx + 12, faceY, 20, 18, skinColor, skinShadow, '#fff');

    // Brown Short Hair
    drawPart(ctx, dx + 10, faceY - 6, 24, 8, hairColor, hairShadow, hairHighlight);
    drawPart(ctx, dx + 10, faceY, 4, 10, hairColor, hairShadow, hairHighlight);
    drawPart(ctx, dx + w - 14, faceY, 4, 10, hairColor, hairShadow, hairHighlight);

    // Eyes
    ctx.fillStyle = '#fff';
    ctx.fillRect(dx + w - 17, faceY + 4, 5, 4);
    
    if (this.state === 'm1' || this.state === 'm2') {
      // Glowing purple psychic eyes
      ctx.save();
      ctx.fillStyle = '#bd00ff';
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#bd00ff';
      ctx.fillRect(dx + w - 19, faceY + 3, 7, 6);
      ctx.restore();
    } else {
      ctx.fillStyle = hairShadow;
      ctx.fillRect(dx + w - 15, faceY + 4, 2, 4); // Pupil
    }

    // Nosebleed
    if (this.nosebleedActive && !this.isDead) {
      ctx.fillStyle = '#ff0000';
      ctx.fillRect(dx + w - 15, faceY + 10, 2, 4);
    }
  }

  // Draw NARUTO procedurally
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

  // ─── SASUKE (Naruto Shippuden) ──────────────────────────────────────
  drawSasuke(ctx, dx, dy) {
    ctx.save();
    const isHit = this.state === 'hit';
    const isM1 = this.state === 'm1';
    const isBasic = this.state === 'basic';
    const bob = this.state === 'idle' ? Math.sin(this.animFrame * 0.1) * 2 : 0;
    const skin = '#f5d0a9';
    const skinSh = '#d4a574';
    const hair = '#1a1a2e';
    const hairHi = '#2a2a4e';

    // Legs
    const legOff = this.state === 'running' ? Math.sin(this.animFrame * 0.3) * 4 : 0;
    drawPart(ctx, dx + 8, dy + 48 + legOff, 12, 28, '#1a1a3e', '#0a0a2e', '#2a2a5e');
    drawPart(ctx, dx + 24, dy + 48 - legOff, 12, 28, '#1a1a3e', '#0a0a2e', '#2a2a5e');

    // Torso (dark blue Uchiha outfit)
    drawPart(ctx, dx + 6, dy + 22, 32, 28, '#1a1a3e', '#0a0a2e', '#2a2a5e');
    // White Uchiha crest
    ctx.fillStyle = '#ccc';
    ctx.fillRect(dx + 18, dy + 28, 8, 8);

    // Arms
    if (isBasic) {
      drawPart(ctx, dx + 38, dy + 24, 18, 10, skin, skinSh, null);
    } else if (isM1) {
      // Chidori hand - lightning sparks
      drawPart(ctx, dx + 38, dy + 22, 16, 10, skin, skinSh, null);
      ctx.save();
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#80d0ff';
      ctx.fillStyle = '#c0e8ff';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(dx + 50 + (Math.sin(this.animFrame * 0.5 + i * 1.7) * 4 + 4), dy + 20 + (Math.cos(this.animFrame * 0.4 + i * 2.1) * 7 + 7), 3, 3);
      }
      ctx.restore();
    } else {
      drawPart(ctx, dx + 38, dy + 24, 14, 10, skin, skinSh, null);
    }
    drawPart(ctx, dx - 4, dy + 24, 14, 10, skin, skinSh, null);

    // Head
    drawPart(ctx, dx + 10, dy + 2 + bob, 24, 22, skin, skinSh, null);

    // Sharingan eyes (red when active)
    const eyeColor = this.sharinganActive ? '#ff2020' : '#1a1a2e';
    ctx.fillStyle = isHit ? '#fff' : eyeColor;
    ctx.fillRect(dx + 16, dy + 10 + bob, 5, 4);
    ctx.fillRect(dx + 24, dy + 10 + bob, 5, 4);
    // Sharingan tomoe pattern
    if (this.sharinganActive) {
      ctx.fillStyle = '#000';
      ctx.fillRect(dx + 17, dy + 11 + bob, 2, 2);
      ctx.fillRect(dx + 25, dy + 11 + bob, 2, 2);
    }

    // Hair (dark spiky, flowing back)
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(dx + 8, dy + 6 + bob);
    ctx.lineTo(dx + 4, dy - 6 + bob);
    ctx.lineTo(dx + 12, dy + 2 + bob);
    ctx.lineTo(dx + 10, dy - 8 + bob);
    ctx.lineTo(dx + 18, dy + 0 + bob);
    ctx.lineTo(dx + 20, dy - 10 + bob);
    ctx.lineTo(dx + 26, dy + 0 + bob);
    ctx.lineTo(dx + 30, dy - 7 + bob);
    ctx.lineTo(dx + 34, dy + 4 + bob);
    ctx.lineTo(dx + 36, dy + 12 + bob);
    ctx.lineTo(dx + 10, dy + 12 + bob);
    ctx.closePath();
    ctx.fill();

    // Hair highlight
    ctx.fillStyle = hairHi;
    ctx.fillRect(dx + 16, dy - 4 + bob, 4, 6);

    // Mouth
    ctx.fillStyle = isM1 ? '#ff4444' : '#c08060';
    ctx.fillRect(dx + 18, dy + 17 + bob, 8, isHit ? 3 : 2);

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
    drawPart(ctx, dx + 8, dy + 50 + legOff, 12, 26, skin, skinSh, null);
    drawPart(ctx, dx + 24, dy + 50 - legOff, 12, 26, skin, skinSh, null);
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

  // ─── ZORO (One Piece) ──────────────────────────────────────────────
  drawZoro(ctx, dx, dy) {
    ctx.save();
    const isHit = this.state === 'hit';
    const isM1 = this.state === 'm1';
    const isBasic = this.state === 'basic';
    const bob = this.state === 'idle' ? Math.sin(this.animFrame * 0.1) * 2 : 0;
    const skin = '#f5c89a';
    const skinSh = '#d4a070';

    // Legs (white pants)
    const legOff = this.state === 'running' ? Math.sin(this.animFrame * 0.3) * 4 : 0;
    drawPart(ctx, dx + 8, dy + 50 + legOff, 12, 26, '#e8e8e0', '#c8c8c0', '#fff');
    drawPart(ctx, dx + 24, dy + 50 - legOff, 12, 26, '#e8e8e0', '#c8c8c0', '#fff');
    // Green boots
    drawPart(ctx, dx + 6, dy + 72 + legOff, 14, 6, '#2a6e2a', '#1a4e1a', '#3a8e3a');
    drawPart(ctx, dx + 24, dy + 72 - legOff, 14, 6, '#2a6e2a', '#1a4e1a', '#3a8e3a');

    // Torso (green haramaki sash + white shirt)
    drawPart(ctx, dx + 6, dy + 22, 32, 30, '#e8e8e0', '#c8c8c0', '#fff');
    // Green haramaki
    drawPart(ctx, dx + 6, dy + 34, 32, 12, '#2a6e2a', '#1a4e1a', '#3a8e3a');

    // Arms
    drawPart(ctx, dx + 38, dy + 24, 14, 10, skin, skinSh, null);
    drawPart(ctx, dx - 4, dy + 24, 14, 10, skin, skinSh, null);

    // Swords (3 swords - one in mouth, one each hand)
    const swordColor = '#c0c8d0';
    const swordHi = '#e0e8f0';
    // Mouth sword
    ctx.fillStyle = '#333';
    ctx.fillRect(dx + 16, dy + 18 + bob, 12, 4);
    ctx.fillStyle = swordColor;
    ctx.fillRect(dx + 28, dy + 18 + bob, 18, 2);
    ctx.fillStyle = swordHi;
    ctx.fillRect(dx + 28, dy + 18 + bob, 18, 1);
    // Right hand sword
    if (isM1) {
      // Onigiri slash - 3 diagonal slashes
      ctx.strokeStyle = '#c0d0e0';
      ctx.lineWidth = 3;
      ctx.shadowBlur = 8;
      ctx.shadowColor = '#a0b0c0';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(dx + 40 + i * 8, dy + 10 + i * 12);
        ctx.lineTo(dx + 58 + i * 8, dy + 30 + i * 12);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = swordColor;
      ctx.fillRect(dx + 40, dy + 14, 20, 2);
    }

    // Head
    drawPart(ctx, dx + 10, dy + 2 + bob, 24, 22, skin, skinSh, null);

    // Three earrings (left ear - green)
    ctx.fillStyle = '#2a8e2a';
    ctx.fillRect(dx + 8, dy + 8 + bob, 3, 8);
    ctx.fillRect(dx + 8, dy + 18 + bob, 3, 6);

    // Eyes
    ctx.fillStyle = isHit ? '#fff' : '#222';
    ctx.fillRect(dx + 16, dy + 10 + bob, 5, 4);
    ctx.fillRect(dx + 24, dy + 10 + bob, 5, 4);
    // Scar over left eye (when hit or just style)
    ctx.fillStyle = '#c08070';
    ctx.fillRect(dx + 15, dy + 8 + bob, 7, 2);

    // Hair (green, short)
    ctx.fillStyle = '#2a6e2a';
    ctx.fillRect(dx + 8, dy - 2 + bob, 28, 6);
    ctx.fillRect(dx + 10, dy - 4 + bob, 6, 4);
    ctx.fillRect(dx + 20, dy - 5 + bob, 8, 5);
    ctx.fillRect(dx + 30, dy - 3 + bob, 6, 4);

    // Endurance aura (reddish)
    if (this.enduranceActive) {
      ctx.save();
      ctx.globalAlpha = 0.25 + Math.sin(this.animFrame * 0.15) * 0.1;
      ctx.fillStyle = '#ff4040';
      ctx.fillRect(dx - 4, dy - 6, 52, 88);
      ctx.restore();
    }

    ctx.restore();
  }

  // ─── GOJO (Jujutsu Kaisen) ─────────────────────────────────────────
  drawGojo(ctx, dx, dy) {
    ctx.save();
    const isHit = this.state === 'hit';
    const isM1 = this.state === 'm1';
    const isBasic = this.state === 'basic';
    const isM2 = this.state === 'm2';
    const bob = this.state === 'idle' ? Math.sin(this.animFrame * 0.1) * 2 : 0;
    const skin = '#f5e0d0';
    const skinSh = '#d4b8a0';

    // Legs (dark pants)
    const legOff = this.state === 'running' ? Math.sin(this.animFrame * 0.3) * 4 : 0;
    drawPart(ctx, dx + 8, dy + 50 + legOff, 12, 26, '#1a1a2e', '#0a0a1e', '#2a2a3e');
    drawPart(ctx, dx + 24, dy + 50 - legOff, 12, 26, '#1a1a2e', '#0a0a1e', '#2a2a3e');
    // Black shoes
    drawPart(ctx, dx + 6, dy + 72 + legOff, 14, 6, '#111', '#050505', '#222');
    drawPart(ctx, dx + 24, dy + 72 - legOff, 14, 6, '#111', '#050505', '#222');

    // Torso (dark high-collar jujutsu uniform)
    drawPart(ctx, dx + 6, dy + 22, 32, 30, '#1a1a3e', '#0a0a2e', '#2a2a5e');
    // High collar
    ctx.fillStyle = '#2a2a4e';
    ctx.fillRect(dx + 14, dy + 18 + bob, 16, 8);

    // Arms
    if (isM1) {
      // Hollow Purple - hand extended with purple orb
      drawPart(ctx, dx + 38, dy + 20, 16, 10, skin, skinSh, null);
      ctx.save();
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#8040ff';
      ctx.fillStyle = '#a060ff';
      ctx.beginPath();
      ctx.arc(dx + 56, dy + 25, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (isM2) {
      // Infinity - hands at sides, transparent barrier
      drawPart(ctx, dx + 38, dy + 24, 14, 10, skin, skinSh, null);
      drawPart(ctx, dx - 4, dy + 24, 14, 10, skin, skinSh, null);
      ctx.save();
      ctx.globalAlpha = 0.15 + Math.sin(this.animFrame * 0.3) * 0.1;
      ctx.strokeStyle = '#80d0ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dx + 22, dy + 36, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      drawPart(ctx, dx + 38, dy + 24, 14, 10, skin, skinSh, null);
      drawPart(ctx, dx - 4, dy + 24, 14, 10, skin, skinSh, null);
    }

    // Head
    drawPart(ctx, dx + 10, dy + 2 + bob, 24, 22, skin, skinSh, null);

    // Blindfold (black cloth over eyes)
    ctx.fillStyle = '#111';
    ctx.fillRect(dx + 10, dy + 8 + bob, 24, 8);
    ctx.fillStyle = '#222';
    ctx.fillRect(dx + 10, dy + 8 + bob, 24, 2);

    // Hair (white/silver, spiky upward)
    ctx.fillStyle = '#e8e8f0';
    ctx.beginPath();
    ctx.moveTo(dx + 8, dy + 4 + bob);
    ctx.lineTo(dx + 6, dy - 10 + bob);
    ctx.lineTo(dx + 14, dy - 4 + bob);
    ctx.lineTo(dx + 16, dy - 14 + bob);
    ctx.lineTo(dx + 22, dy - 6 + bob);
    ctx.lineTo(dx + 26, dy - 16 + bob);
    ctx.lineTo(dx + 28, dy - 4 + bob);
    ctx.lineTo(dx + 32, dy - 12 + bob);
    ctx.lineTo(dx + 36, dy + 2 + bob);
    ctx.lineTo(dx + 10, dy + 6 + bob);
    ctx.closePath();
    ctx.fill();
    // Hair highlight
    ctx.fillStyle = '#f8f8ff';
    ctx.fillRect(dx + 18, dy - 8 + bob, 6, 5);

    // Smile
    ctx.fillStyle = isHit ? '#fff' : '#c09080';
    ctx.fillRect(dx + 17, dy + 18 + bob, 10, 2);

    // Six Eyes aura (blue glow)
    if (this.sixEyesActive) {
      ctx.save();
      ctx.globalAlpha = 0.2 + Math.sin(this.animFrame * 0.2) * 0.1;
      ctx.fillStyle = '#4080ff';
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#4080ff';
      ctx.fillRect(dx - 6, dy - 8, 56, 96);
      ctx.restore();
    }

    ctx.restore();
  }

  // ─── DEKU (My Hero Academia) ───────────────────────────────────────
  drawDeku(ctx, dx, dy) {
    ctx.save();
    const isHit = this.state === 'hit';
    const isM1 = this.state === 'm1';
    const isBasic = this.state === 'basic';
    const isM2 = this.state === 'm2';
    const bob = this.state === 'idle' ? Math.sin(this.animFrame * 0.1) * 2 : 0;
    const skin = '#f5d0a9';
    const skinSh = '#d4a574';
    const isFullCowl = this.fullCowlActive || isM1;

    // Legs (red boots)
    const legOff = this.state === 'running' ? Math.sin(this.animFrame * 0.3) * 4 : 0;
    drawPart(ctx, dx + 8, dy + 50 + legOff, 12, 26, '#1a1a3e', '#0a0a2e', '#2a2a5e');
    drawPart(ctx, dx + 24, dy + 50 - legOff, 12, 26, '#1a1a3e', '#0a0a2e', '#2a2a5e');
    // Red boots
    drawPart(ctx, dx + 6, dy + 68 + legOff, 14, 10, '#cc2200', '#991100', '#ee3311');
    drawPart(ctx, dx + 24, dy + 68 - legOff, 14, 10, '#cc2200', '#991100', '#ee3311');

    // Torso (green hero suit)
    drawPart(ctx, dx + 6, dy + 22, 32, 30, '#2a6e2a', '#1a4e1a', '#3a8e3a');
    // Belt
    ctx.fillStyle = '#e8c840';
    ctx.fillRect(dx + 6, dy + 48, 32, 4);

    // Arms
    if (isM2) {
      // Detroit Smash - fist forward with green lightning
      drawPart(ctx, dx + 38, dy + 22, 20, 12, skin, skinSh, null);
      ctx.save();
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#40ff40';
      ctx.strokeStyle = '#60ff60';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(dx + 56 + (Math.sin(this.animFrame * 0.6 + i * 2.3) * 4 + 4), dy + 20 + (Math.cos(this.animFrame * 0.5 + i * 1.9) * 8 + 8));
        ctx.lineTo(dx + 62 + (Math.sin(this.animFrame * 0.7 + i * 1.5) * 5 + 5), dy + 24 + (Math.cos(this.animFrame * 0.4 + i * 2.7) * 5 + 5));
        ctx.stroke();
      }
      ctx.restore();
    } else {
      drawPart(ctx, dx + 38, dy + 24, 14, 10, skin, skinSh, null);
    }
    drawPart(ctx, dx - 4, dy + 24, 14, 10, skin, skinSh, null);

    // Head
    drawPart(ctx, dx + 10, dy + 2 + bob, 24, 22, skin, skinSh, null);

    // Eyes (big, green, determined)
    ctx.fillStyle = isHit ? '#fff' : '#222';
    ctx.fillRect(dx + 14, dy + 10 + bob, 7, 5);
    ctx.fillRect(dx + 24, dy + 10 + bob, 7, 5);
    ctx.fillStyle = '#2a8e2a';
    ctx.fillRect(dx + 15, dy + 11 + bob, 5, 3);
    ctx.fillRect(dx + 25, dy + 11 + bob, 5, 3);

    // Hair (dark green, messy/spiky)
    ctx.fillStyle = '#1a4e1a';
    ctx.beginPath();
    ctx.moveTo(dx + 8, dy + 4 + bob);
    ctx.lineTo(dx + 4, dy - 6 + bob);
    ctx.lineTo(dx + 12, dy - 2 + bob);
    ctx.lineTo(dx + 10, dy - 10 + bob);
    ctx.lineTo(dx + 18, dy - 4 + bob);
    ctx.lineTo(dx + 20, dy - 12 + bob);
    ctx.lineTo(dx + 26, dy - 4 + bob);
    ctx.lineTo(dx + 30, dy - 8 + bob);
    ctx.lineTo(dx + 34, dy + 0 + bob);
    ctx.lineTo(dx + 36, dy + 8 + bob);
    ctx.lineTo(dx + 8, dy + 8 + bob);
    ctx.closePath();
    ctx.fill();

    // Freckles
    ctx.fillStyle = '#a07050';
    ctx.fillRect(dx + 14, dy + 15 + bob, 2, 2);
    ctx.fillRect(dx + 17, dy + 16 + bob, 2, 2);
    ctx.fillRect(dx + 27, dy + 15 + bob, 2, 2);
    ctx.fillRect(dx + 30, dy + 16 + bob, 2, 2);

    // Full Cowl lightning effect
    if (isFullCowl) {
      ctx.save();
      ctx.globalAlpha = 0.4 + Math.sin(this.animFrame * 0.3) * 0.2;
      ctx.strokeStyle = '#60ff60';
      ctx.lineWidth = 2;
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#40ff40';
      for (let i = 0; i < 5; i++) {
        const lx = dx + (Math.sin(this.animFrame * 0.2 + i * 1.3) * 22 + 22);
        const ly = dy + (Math.cos(this.animFrame * 0.15 + i * 1.7) * 38 + 38);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + (Math.sin(this.animFrame * 0.3 + i) * 6), ly + 8 + (Math.cos(this.animFrame * 0.25 + i) * 4 + 4));
        ctx.stroke();
      }
      ctx.restore();
    }

    // One For All power-up (green aura)
    if (this.oneForAllActive) {
      ctx.save();
      ctx.globalAlpha = 0.2 + Math.sin(this.animFrame * 0.15) * 0.1;
      ctx.fillStyle = '#40ff40';
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#20ff20';
      ctx.fillRect(dx - 6, dy - 8, 56, 96);
      ctx.restore();
    }

    ctx.restore();
  }

  // ─── TANJIRO (Demon Slayer) ────────────────────────────────────────
  drawTanjiro(ctx, dx, dy) {
    ctx.save();
    const isHit = this.state === 'hit';
    const isM1 = this.state === 'm1';
    const isBasic = this.state === 'basic';
    const isM2 = this.state === 'm2';
    const bob = this.state === 'idle' ? Math.sin(this.animFrame * 0.1) * 2 : 0;
    const skin = '#f5d0a9';
    const skinSh = '#d4a574';

    // Legs (white/hakama pants)
    const legOff = this.state === 'running' ? Math.sin(this.animFrame * 0.3) * 4 : 0;
    drawPart(ctx, dx + 8, dy + 50 + legOff, 12, 26, '#e8e8e0', '#c8c8c0', '#fff');
    drawPart(ctx, dx + 24, dy + 50 - legOff, 12, 26, '#e8e8e0', '#c8c8c0', '#fff');
    // Sandals
    drawPart(ctx, dx + 6, dy + 72 + legOff, 14, 6, '#5a3a1a', '#3a2010', '#7a5a3a');
    drawPart(ctx, dx + 24, dy + 72 - legOff, 14, 6, '#5a3a1a', '#3a2010', '#7a5a3a');

    // Torso (green/teal checkered haori)
    drawPart(ctx, dx + 6, dy + 22, 32, 30, '#2a8e6e', '#1a6e4e', '#3aae8e');
    // Checkered pattern
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        if ((r + c) % 2 === 0) {
          ctx.fillStyle = '#1a5e3e';
          ctx.fillRect(dx + 8 + c * 8, dy + 24 + r * 10, 8, 10);
        }
      }
    }

    // Arms
    if (isM1) {
      // Water Breathing - sword with blue trail
      drawPart(ctx, dx + 38, dy + 24, 14, 10, skin, skinSh, null);
      // Sword
      ctx.fillStyle = '#c0c8d0';
      ctx.fillRect(dx + 50, dy + 16, 22, 3);
      ctx.fillStyle = '#e0e8f0';
      ctx.fillRect(dx + 50, dy + 16, 22, 1);
      // Water trail
      ctx.save();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#4080ff';
      ctx.beginPath();
      ctx.moveTo(dx + 50, dy + 17);
      for (let i = 0; i < 20; i++) {
        ctx.lineTo(dx + 50 + i * 2, dy + 17 + Math.sin(i * 0.5 + this.animFrame * 0.2) * 4);
      }
      ctx.lineTo(dx + 50 + 40, dy + 20);
      ctx.lineTo(dx + 50, dy + 20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (isM2) {
      // Sun Breathing - fiery orange trail
      drawPart(ctx, dx + 38, dy + 24, 14, 10, skin, skinSh, null);
      ctx.fillStyle = '#c0c8d0';
      ctx.fillRect(dx + 50, dy + 12, 22, 3);
      ctx.save();
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#ff6020';
      ctx.fillStyle = '#ff8040';
      ctx.beginPath();
      ctx.arc(dx + 62, dy + 14, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      drawPart(ctx, dx + 38, dy + 24, 14, 10, skin, skinSh, null);
    }
    drawPart(ctx, dx - 4, dy + 24, 14, 10, skin, skinSh, null);

    // Head
    drawPart(ctx, dx + 10, dy + 2 + bob, 24, 22, skin, skinSh, null);

    // Eyes (red-brown, determined)
    ctx.fillStyle = isHit ? '#fff' : '#8b2020';
    ctx.fillRect(dx + 16, dy + 10 + bob, 5, 5);
    ctx.fillRect(dx + 24, dy + 10 + bob, 5, 5);
    // Scar on forehead
    ctx.fillStyle = '#c08070';
    ctx.fillRect(dx + 18, dy + 6 + bob, 8, 3);

    // Hair (dark red/brown, short)
    ctx.fillStyle = '#4a1a0a';
    ctx.fillRect(dx + 8, dy - 2 + bob, 28, 6);
    ctx.fillRect(dx + 10, dy - 4 + bob, 6, 4);
    ctx.fillRect(dx + 20, dy - 5 + bob, 8, 5);
    ctx.fillRect(dx + 30, dy - 3 + bob, 6, 4);

    // Earrings (Hanafuda - sun earrings)
    ctx.fillStyle = '#ff6040';
    ctx.fillRect(dx + 8, dy + 10 + bob, 3, 10);
    ctx.fillRect(dx + 6, dy + 14 + bob, 7, 4);
    ctx.fillStyle = '#ffcc40';
    ctx.fillRect(dx + 8, dy + 15 + bob, 3, 2);

    // Hinokami Kagura aura (fire circle)
    if (this.hinokamiActive) {
      ctx.save();
      ctx.globalAlpha = 0.3 + Math.sin(this.animFrame * 0.2) * 0.15;
      ctx.strokeStyle = '#ff6020';
      ctx.lineWidth = 3;
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#ff4000';
      ctx.beginPath();
      ctx.arc(dx + 22, dy + 36, 35, 0, Math.PI * 2);
      ctx.stroke();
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
  }
}
