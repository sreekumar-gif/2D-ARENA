// ==========================================================================
// 2d_arena - High-Performance Canvas Renderer & Visual FX
// ==========================================================================

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    
    // Disable anti-aliasing for crisp pixelated rendering
    this.ctx.imageSmoothingEnabled = false;
    
    // Screenshake state
    this.shakeIntensity = 0;
    this.shakeDuration = 0;
    
    // Special FX entities
    this.particles = [];
    this.floatingTexts = [];
    
    // Background parallax offsets
    this.gridOffset = 0;
    this.cityStars = this.generateStars(50);
  }

  // Generate static positions for background stars
  generateStars(count) {
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * this.canvas.width,
        y: Math.random() * (this.canvas.height - 200),
        size: Math.random() * 2 + 1,
        color: Math.random() > 0.5 ? '#00f0ff' : '#ff007b',
        opacity: Math.random() * 0.5 + 0.3
      });
    }
    return stars;
  }

  // Trigger screen-shake
  triggerShake(intensity, duration) {
    this.shakeIntensity = intensity;
    this.shakeDuration = duration;
  }

  // Reset renderer state for new match
  reset() {
    this.shakeIntensity = 0;
    this.shakeDuration = 0;
    this.gridOffset = 0;
    this.particles = [];
    this.floatingTexts = [];
  }

  // Add floating combat text
  addFloatingText(x, y, text, color = '#ffee00') {
    this.floatingTexts.push({
      x: x + (Math.random() * 30 - 15),
      y: y - 20,
      text: text,
      color: color,
      alpha: 1,
      vy: -1.5,
      life: 45 // Frames
    });
  }

  // Add particle splat on impacts
  addParticleExplosion(x, y, color, count = 12, speed = 4) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 500) return;
      const angle = Math.random() * Math.PI * 2;
      const velocity = (Math.random() * 0.7 + 0.3) * speed;
      this.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        size: Math.random() * 4 + 2,
        color: color,
        life: 0,
        maxLife: Math.random() * 30 + 15,
        alpha: 1,
        glow: true
      });
    }
  }

  // Add individual custom particle (e.g. projectile trails, charging charge)
  addParticle(p) {
    // Cap particles to prevent unbounded growth
    if (this.particles.length >= 500) return;
    this.particles.push({
      x: p.x,
      y: p.y,
      vx: p.vx || 0,
      vy: p.vy || 0,
      size: p.size || 3,
      color: p.color || '#fff',
      life: 0,
      maxLife: p.maxLife || 20,
      alpha: 1,
      glow: p.glow !== undefined ? p.glow : false
    });
  }

  // Update particles and floating texts
  updateEntities() {
    // 1. Update Particles (swap-and-pop for O(1) removal)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life++;
      p.alpha = 1 - (p.life / p.maxLife);
      
      if (p.life >= p.maxLife) {
        this.particles[i] = this.particles[this.particles.length - 1];
        this.particles.pop();
      }
    }

    // 2. Update Floating Text (swap-and-pop for O(1) removal)
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.y += t.vy;
      t.alpha = t.life / 45;
      t.life--;
      
      if (t.life <= 0) {
        this.floatingTexts[i] = this.floatingTexts[this.floatingTexts.length - 1];
        this.floatingTexts.pop();
      }
    }
  }

  // Clear Screen
  clear() {
    this.ctx.fillStyle = '#07080d';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  // Draw background based on selected stage
  drawBackground(playerVelocity = 0, stage = 'tournament-of-power') {
    // Apply parallax movement to grid offset based on player horizontal motion
    this.gridOffset = (this.gridOffset - playerVelocity * 0.4) % 80;

    switch (stage) {
      case 'valley-of-the-end':
        this.drawValleyOfTheEnd();
        break;
      case 'marineford':
        this.drawMarineford();
        break;
      case 'tournament-of-power':
      default:
        this.drawTournamentOfPower();
        break;
    }
  }

  // ─── Stage 2: Valley of the End (Naruto) ──────────────────────────
  // Deep canyon, two colossal statues of Hashirama and Madara making Seal of Confrontation,
  // massive waterfall cascading between them, misty atmosphere, river at the base
  drawValleyOfTheEnd() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const groundY = h - 80;

    // 1. Sky - pale blue twilight visible through the canyon gap
    const skyGrad = this.ctx.createLinearGradient(0, 0, 0, groundY);
    skyGrad.addColorStop(0, '#2a3a5a');
    skyGrad.addColorStop(0.3, '#4a6a8a');
    skyGrad.addColorStop(0.6, '#6a8aaa');
    skyGrad.addColorStop(1, '#8aaaca');
    this.ctx.fillStyle = skyGrad;
    this.ctx.fillRect(0, 0, w, groundY);

    // 2. Distant forested mountains (Land of Fire / Land of Sound backdrop)
    this.ctx.fillStyle = '#1a3a2a';
    this.ctx.beginPath();
    this.ctx.moveTo(150, groundY);
    this.ctx.lineTo(220, groundY - 80);
    this.ctx.lineTo(300, groundY - 130);
    this.ctx.lineTo(380, groundY - 90);
    this.ctx.lineTo(450, groundY - 120);
    this.ctx.lineTo(530, groundY - 85);
    this.ctx.lineTo(620, groundY - 110);
    this.ctx.lineTo(720, groundY - 70);
    this.ctx.lineTo(810, groundY);
    this.ctx.closePath();
    this.ctx.fill();

    // Mountain tree silhouettes
    this.ctx.fillStyle = '#152e22';
    for (let i = 0; i < 12; i++) {
      const tx = 180 + i * 55;
      const ty = groundY - 60 - (i % 3) * 20;
      this.ctx.beginPath();
      this.ctx.moveTo(tx, ty + 30);
      this.ctx.lineTo(tx - 8, ty + 30);
      this.ctx.lineTo(tx, ty);
      this.ctx.lineTo(tx + 8, ty + 30);
      this.ctx.closePath();
      this.ctx.fill();
    }

    // 3. Left cliff wall (Land of Hashirama / Land of Fire side)
    const cliffL = this.ctx.createLinearGradient(0, 0, 220, 0);
    cliffL.addColorStop(0, '#4a4540');
    cliffL.addColorStop(0.4, '#5a5550');
    cliffL.addColorStop(0.8, '#3a3530');
    cliffL.addColorStop(1, '#2a2520');
    this.ctx.fillStyle = cliffL;
    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.lineTo(220, 0);
    this.ctx.lineTo(190, groundY - 180);
    this.ctx.lineTo(155, groundY);
    this.ctx.lineTo(0, groundY);
    this.ctx.closePath();
    this.ctx.fill();

    // Cliff rock texture (horizontal strata lines)
    this.ctx.strokeStyle = 'rgba(60, 55, 50, 0.4)';
    this.ctx.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      const ry = 20 + i * 30;
      const rw = 200 - i * 4;
      this.ctx.beginPath();
      this.ctx.moveTo(0, ry);
      this.ctx.lineTo(rw, ry + (i % 2 === 0 ? 3 : -2));
      this.ctx.stroke();
    }

    // 4. Right cliff wall (Land of Madara / Land of Sound side)
    const cliffR = this.ctx.createLinearGradient(w, 0, w - 220, 0);
    cliffR.addColorStop(0, '#4a4540');
    cliffR.addColorStop(0.4, '#5a5550');
    cliffR.addColorStop(0.8, '#3a3530');
    cliffR.addColorStop(1, '#2a2520');
    this.ctx.fillStyle = cliffR;
    this.ctx.beginPath();
    this.ctx.moveTo(w, 0);
    this.ctx.lineTo(w - 220, 0);
    this.ctx.lineTo(w - 190, groundY - 180);
    this.ctx.lineTo(w - 155, groundY);
    this.ctx.lineTo(w, groundY);
    this.ctx.closePath();
    this.ctx.fill();

    // Cliff rock texture (right)
    for (let i = 0; i < 14; i++) {
      const ry = 20 + i * 30;
      this.ctx.beginPath();
      this.ctx.moveTo(w, ry);
      this.ctx.lineTo(w - 200 + i * 4, ry + (i % 2 === 0 ? 3 : -2));
      this.ctx.stroke();
    }

    // 5. Hashirama statue (Left / Land of Fire side) - Seal of Confrontation
    this.drawHashiramaStatue(155, groundY - 175);

    // 6. Madara statue (Right / Land of Sound side) - Seal of Confrontation
    this.drawMadaraStatue(w - 155, groundY - 175);

    // 7. Central waterfall - massive cascade between the statues
    // Main waterfall stream (wide, powerful)
    const wfMainGrad = this.ctx.createLinearGradient(0, groundY - 160, 0, groundY);
    wfMainGrad.addColorStop(0, 'rgba(180, 210, 255, 0.85)');
    wfMainGrad.addColorStop(0.2, 'rgba(140, 190, 255, 0.7)');
    wfMainGrad.addColorStop(0.5, 'rgba(100, 170, 240, 0.55)');
    wfMainGrad.addColorStop(0.8, 'rgba(80, 150, 220, 0.4)');
    wfMainGrad.addColorStop(1, 'rgba(60, 130, 200, 0.25)');
    this.ctx.fillStyle = wfMainGrad;
    this.ctx.fillRect(w / 2 - 24, groundY - 160, 48, 160);

    // Secondary streams (wider, flanking the main)
    this.ctx.fillStyle = 'rgba(120, 180, 240, 0.3)';
    this.ctx.fillRect(w / 2 - 45, groundY - 120, 20, 120);
    this.ctx.fillRect(w / 2 + 25, groundY - 130, 20, 130);

    // Thin side streams
    this.ctx.fillStyle = 'rgba(100, 160, 230, 0.2)';
    this.ctx.fillRect(w / 2 - 60, groundY - 80, 12, 80);
    this.ctx.fillRect(w / 2 + 48, groundY - 90, 12, 90);

    // Waterfall foam/spray lines (white streaks in the cascade)
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    this.ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const sx = w / 2 - 20 + (i % 4) * 10;
      const sy = groundY - 150 + i * 18;
      this.ctx.beginPath();
      this.ctx.moveTo(sx, sy);
      this.ctx.lineTo(sx + (Math.sin(i * 1.2) * 4), sy + 15);
      this.ctx.stroke();
    }

    // Waterfall mist particles at base
    if (Math.random() > 0.15) {
      for (let i = 0; i < 4; i++) {
        this.addParticle({
          x: w / 2 + (Math.random() * 80 - 40),
          y: groundY - 8 + Math.random() * 12,
          vx: Math.random() * 2 - 1,
          vy: -Math.random() * 1.5 - 0.3,
          size: Math.random() * 6 + 3,
          color: 'rgba(180, 210, 255, 0.5)',
          maxLife: 30,
          glow: false
        });
      }
    }

    // 8. River at the base of the waterfall
    const riverGrad = this.ctx.createLinearGradient(0, groundY - 20, 0, groundY + 5);
    riverGrad.addColorStop(0, 'rgba(60, 120, 180, 0.4)');
    riverGrad.addColorStop(1, 'rgba(40, 90, 140, 0.2)');
    this.ctx.fillStyle = riverGrad;
    this.ctx.fillRect(155, groundY - 15, w - 310, 20);

    // River surface ripples
    this.ctx.strokeStyle = 'rgba(150, 200, 255, 0.15)';
    this.ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      const rx = 180 + i * 100 + (this.gridOffset * 0.2 % 100);
      this.ctx.beginPath();
      this.ctx.moveTo(rx, groundY - 10);
      this.ctx.quadraticCurveTo(rx + 15, groundY - 14, rx + 30, groundY - 10);
      this.ctx.stroke();
    }

    // 9. Arena ground - flat stone platform between the cliffs
    const platGrad = this.ctx.createLinearGradient(0, groundY, 0, h);
    platGrad.addColorStop(0, '#5a5a5a');
    platGrad.addColorStop(0.3, '#4a4a4a');
    platGrad.addColorStop(1, '#3a3a3a');
    this.ctx.fillStyle = platGrad;
    this.ctx.fillRect(155, groundY, w - 310, 80);

    // Platform border
    this.ctx.fillStyle = '#6a6a6a';
    this.ctx.fillRect(155, groundY, w - 310, 3);
    this.ctx.fillStyle = '#444';
    this.ctx.fillRect(155, groundY + 3, w - 310, 2);

    // Stone tile lines
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(90, 90, 90, 0.2)';
    this.ctx.lineWidth = 1;
    let cy = groundY + 12;
    let gap = 14;
    while (cy < h) {
      this.ctx.beginPath();
      this.ctx.moveTo(155, cy);
      this.ctx.lineTo(w - 155, cy);
      this.ctx.stroke();
      cy += gap;
      gap *= 1.3;
    }
    this.ctx.restore();

    // 10. Atmospheric mist layer (waterfall spray filling the canyon)
    this.ctx.save();
    const mistGrad = this.ctx.createLinearGradient(0, groundY - 60, 0, groundY + 10);
    mistGrad.addColorStop(0, 'rgba(160, 190, 220, 0)');
    mistGrad.addColorStop(0.4, 'rgba(160, 190, 220, 0.1)');
    mistGrad.addColorStop(0.7, 'rgba(160, 190, 220, 0.06)');
    mistGrad.addColorStop(1, 'rgba(160, 190, 220, 0)');
    this.ctx.fillStyle = mistGrad;
    this.ctx.fillRect(155, groundY - 60, w - 310, 70);
    this.ctx.restore();
  }

  // Helper: Hashirama Senju statue (Land of Fire side) - facing right, Seal of Confrontation
  drawHashiramaStatue(cx, baseY) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(cx, baseY);

    const stone = '#5a5854';
    const stoneDk = '#3a3834';
    const stoneLt = '#7a7874';
    const stoneEdge = '#2a2824';

    // Base/pedestal carved from cliff
    ctx.fillStyle = stoneDk;
    ctx.fillRect(-30, 0, 60, 20);

    // Body (torso) - broad shoulders, carved armor
    ctx.fillStyle = stone;
    ctx.fillRect(-22, -160, 44, 160);

    // Armor plate lines (samurai-style)
    ctx.fillStyle = stoneLt;
    ctx.fillRect(-18, -155, 36, 8);
    ctx.fillRect(-18, -135, 36, 6);
    ctx.fillRect(-18, -115, 36, 6);
    ctx.fillRect(-18, -95, 36, 6);

    // Shoulder guards
    ctx.fillStyle = stone;
    ctx.fillRect(-30, -155, 12, 20);
    ctx.fillRect(18, -155, 12, 20);

    // Right arm extended forward (Seal of Confrontation - two fingers)
    ctx.fillStyle = stone;
    ctx.fillRect(22, -140, 40, 14);
    ctx.fillRect(58, -143, 25, 12);
    // Forearm
    ctx.fillRect(22, -125, 40, 14);
    ctx.fillRect(58, -128, 25, 12);

    // Hand with two extended fingers ( Seal of Confrontation )
    ctx.fillStyle = stoneLt;
    ctx.fillRect(80, -141, 18, 16);
    // Two fingers pointing right
    ctx.fillRect(96, -140, 18, 4);
    ctx.fillRect(96, -130, 18, 4);

    // Left arm (at side, fist clenched)
    ctx.fillStyle = stone;
    ctx.fillRect(-40, -130, 18, 14);
    ctx.fillRect(-44, -118, 14, 16);

    // Head - broad face, strong jaw
    ctx.fillStyle = stone;
    ctx.fillRect(-16, -198, 32, 38);

    // Carved facial features
    ctx.fillStyle = stoneDk;
    // Eyes (deep set)
    ctx.fillRect(-10, -192, 6, 4);
    ctx.fillRect(4, -192, 6, 4);
    // Nose
    ctx.fillRect(-1, -186, 3, 8);
    // Mouth (stoic expression)
    ctx.fillRect(-6, -178, 12, 2);
    // Strong jawline
    ctx.fillRect(-8, -174, 16, 3);

    // Hair (long, flowing - Hashirama's signature style)
    ctx.fillStyle = stoneDk;
    ctx.beginPath();
    ctx.moveTo(-16, -198);
    ctx.lineTo(-22, -220);
    ctx.lineTo(-14, -210);
    ctx.lineTo(-6, -230);
    ctx.lineTo(0, -215);
    ctx.lineTo(6, -230);
    ctx.lineTo(14, -210);
    ctx.lineTo(22, -220);
    ctx.lineTo(16, -198);
    ctx.closePath();
    ctx.fill();

    // Hair flowing down the back
    ctx.fillRect(-18, -198, 6, 40);
    ctx.fillRect(12, -198, 6, 40);

    // Outline
    ctx.strokeStyle = stoneEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(-22, -160, 44, 160);
    ctx.strokeRect(-16, -198, 32, 38);

    ctx.restore();
  }

  // Helper: Madara statue (Land of Sound side) - facing left, Seal of Confrontation
  drawMadaraStatue(cx, baseY) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(-1, 1); // Mirror horizontally - Madara faces Hashirama

    const stone = '#5a5854';
    const stoneDk = '#3a3834';
    const stoneLt = '#7a7874';
    const stoneEdge = '#2a2824';

    // Base/pedestal carved from cliff
    ctx.fillStyle = stoneDk;
    ctx.fillRect(-30, 0, 60, 20);

    // Body (torso) - taller, leaner build
    ctx.fillStyle = stone;
    ctx.fillRect(-20, -170, 40, 170);

    // Armor plate lines (Uchiha-style armor)
    ctx.fillStyle = stoneLt;
    ctx.fillRect(-16, -165, 32, 7);
    ctx.fillRect(-16, -145, 32, 5);
    ctx.fillRect(-16, -125, 32, 5);
    ctx.fillRect(-16, -105, 32, 5);

    // Shoulder guards (pointed)
    ctx.fillStyle = stone;
    ctx.fillRect(-28, -165, 12, 18);
    ctx.fillRect(16, -165, 12, 18);

    // Right arm extended forward (Seal of Confrontation)
    ctx.fillStyle = stone;
    ctx.fillRect(20, -150, 38, 13);
    ctx.fillRect(54, -153, 24, 11);
    ctx.fillRect(20, -135, 38, 13);
    ctx.fillRect(54, -138, 24, 11);

    // Hand with two extended fingers
    ctx.fillStyle = stoneLt;
    ctx.fillRect(76, -151, 16, 15);
    ctx.fillRect(90, -150, 18, 4);
    ctx.fillRect(90, -140, 18, 4);

    // Left arm (at side)
    ctx.fillStyle = stone;
    ctx.fillRect(-38, -140, 18, 13);
    ctx.fillRect(-42, -128, 14, 15);

    // Head - narrower face, sharp features
    ctx.fillStyle = stone;
    ctx.fillRect(-14, -210, 28, 40);

    // Carved facial features (stern, intense)
    ctx.fillStyle = stoneDk;
    // Eyes (narrow, fierce)
    ctx.fillRect(-8, -204, 5, 3);
    ctx.fillRect(3, -204, 5, 3);
    // Nose
    ctx.fillRect(-1, -199, 2, 7);
    // Mouth (firm)
    ctx.fillRect(-5, -190, 10, 2);
    // Sharp jawline
    ctx.fillRect(-7, -186, 14, 3);

    // Hair (long spiky - Madara's wild flowing hair)
    ctx.fillStyle = stoneDk;
    ctx.beginPath();
    ctx.moveTo(-14, -210);
    ctx.lineTo(-20, -235);
    ctx.lineTo(-12, -218);
    ctx.lineTo(-4, -245);
    ctx.lineTo(2, -222);
    ctx.lineTo(8, -240);
    ctx.lineTo(14, -218);
    ctx.lineTo(20, -232);
    ctx.lineTo(14, -210);
    ctx.closePath();
    ctx.fill();

    // Wild hair flowing back
    ctx.fillRect(-16, -210, 5, 50);
    ctx.fillRect(11, -210, 5, 50);
    // Extra spiky strands
    ctx.beginPath();
    ctx.moveTo(-16, -190);
    ctx.lineTo(-24, -180);
    ctx.lineTo(-16, -175);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, -190);
    ctx.lineTo(24, -180);
    ctx.lineTo(16, -175);
    ctx.closePath();
    ctx.fill();

    // Outline
    ctx.strokeStyle = stoneEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(-20, -170, 40, 170);
    ctx.strokeRect(-14, -210, 28, 40);

    ctx.restore();
  }

  // ─── Stage 2: Tournament of Power (Dragon Ball) ─────────────────────
  // Floating arena in the World of Void, Kachi Katchin steel floor,
  // clock pillar in center, deep void background
  // ─── Stage 1: Tournament of Power (Dragon Ball Super) ─────────────
  // Floating circular arena in the Null Realm / World of Void
  // Kachi Katchin steel platform, central clock pillar, deep void background
  drawTournamentOfPower() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const groundY = h - 80;

    // 1. Null Realm sky - deep purple/blue void with subtle energy
    const skyGrad = this.ctx.createLinearGradient(0, 0, 0, groundY);
    skyGrad.addColorStop(0, '#080018');
    skyGrad.addColorStop(0.3, '#0c0028');
    skyGrad.addColorStop(0.6, '#100040');
    skyGrad.addColorStop(1, '#180050');
    this.ctx.fillStyle = skyGrad;
    this.ctx.fillRect(0, 0, w, groundY);

    // 2. Floating void energy particles (deep purple/cyan sparkles)
    this.ctx.save();
    for (let i = 0; i < 35; i++) {
      const px = (i * 137.5 + this.gridOffset * 0.08) % w;
      const py = (i * 97.3 + Math.sin(this.gridOffset * 0.01 + i) * 10) % (groundY - 20);
      const size = 1 + (i % 4) * 0.5;
      this.ctx.globalAlpha = 0.15 + (i % 5) * 0.06;
      this.ctx.fillStyle = i % 4 === 0 ? '#8040ff' : i % 4 === 1 ? '#4060ff' : i % 4 === 2 ? '#20a0ff' : '#6020cc';
      this.ctx.beginPath();
      this.ctx.arc(px, py, size, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1;
    this.ctx.restore();

    // 3. Arena platform - circular Kachi Katchin steel disc floating in void
    this.ctx.save();

    // Platform underside shadow (void glow beneath)
    this.ctx.fillStyle = '#0a0020';
    this.ctx.beginPath();
    this.ctx.ellipse(w / 2, groundY + 10, w / 2 - 30, 18, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Platform body (thick disc edge)
    const edgeGrad = this.ctx.createLinearGradient(0, groundY + 2, 0, groundY + 16);
    edgeGrad.addColorStop(0, '#3a3050');
    edgeGrad.addColorStop(1, '#1a1030');
    this.ctx.fillStyle = edgeGrad;
    this.ctx.beginPath();
    this.ctx.ellipse(w / 2, groundY + 8, w / 2 - 30, 16, 0, 0, Math.PI);
    this.ctx.lineTo(w / 2 - w / 2 + 30, groundY + 8);
    this.ctx.closePath();
    this.ctx.fill();

    // Platform top surface - steel grey with blue tint
    const platGrad = this.ctx.createLinearGradient(0, groundY - 8, 0, groundY + 4);
    platGrad.addColorStop(0, '#505068');
    platGrad.addColorStop(0.4, '#404058');
    platGrad.addColorStop(1, '#303048');
    this.ctx.fillStyle = platGrad;
    this.ctx.beginPath();
    this.ctx.ellipse(w / 2, groundY, w / 2 - 30, 14, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Platform rim highlight
    this.ctx.strokeStyle = 'rgba(100, 90, 140, 0.5)';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.ellipse(w / 2, groundY, w / 2 - 30, 14, 0, 0, Math.PI * 2);
    this.ctx.stroke();

    // Kachi Katchin steel brick pattern - concentric rings + radial lines
    this.ctx.strokeStyle = 'rgba(80, 70, 120, 0.25)';
    this.ctx.lineWidth = 1;
    // Concentric rings
    for (let r = 30; r < w / 2 - 30; r += 45) {
      this.ctx.beginPath();
      this.ctx.ellipse(w / 2, groundY, r, r * 14 / (w / 2 - 30), 0, 0, Math.PI * 2);
      this.ctx.stroke();
    }
    // Radial lines (brick seams)
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 10) {
      this.ctx.beginPath();
      this.ctx.moveTo(w / 2 + Math.cos(a) * 20, groundY + Math.sin(a) * 3);
      this.ctx.lineTo(w / 2 + Math.cos(a) * (w / 2 - 30), groundY + Math.sin(a) * 14);
      this.ctx.stroke();
    }
    // Cross-hatch brick detail
    this.ctx.strokeStyle = 'rgba(70, 60, 110, 0.15)';
    for (let r = 50; r < w / 2 - 30; r += 45) {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 5) {
        const bx = w / 2 + Math.cos(a) * r;
        const by = groundY + Math.sin(a) * (r * 14 / (w / 2 - 30));
        this.ctx.fillRect(bx - 2, by - 1, 4, 2);
      }
    }

    this.ctx.restore();

    // 4. Central clock pillar - tall steel column with time markings
    const pillarX = w / 2;
    const pillarTop = groundY - 200;
    const pillarW = 18;

    const pilGrad = this.ctx.createLinearGradient(pillarX - pillarW / 2, 0, pillarX + pillarW / 2, 0);
    pilGrad.addColorStop(0, '#2a2040');
    pilGrad.addColorStop(0.3, '#4a4060');
    pilGrad.addColorStop(0.5, '#5a5070');
    pilGrad.addColorStop(0.7, '#4a4060');
    pilGrad.addColorStop(1, '#2a2040');
    this.ctx.fillStyle = pilGrad;
    this.ctx.fillRect(pillarX - pillarW / 2, pillarTop, pillarW, groundY - pillarTop);

    // Pillar outline
    this.ctx.strokeStyle = '#1a1030';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(pillarX - pillarW / 2, pillarTop, pillarW, groundY - pillarTop);

    // Clock markings (horizontal lines)
    this.ctx.fillStyle = 'rgba(120, 100, 180, 0.3)';
    for (let i = 0; i < 12; i++) {
      this.ctx.fillRect(pillarX - pillarW / 2 + 3, pillarTop + 12 + i * 15, pillarW - 6, 2);
    }

    // Top orb - glowing blue sphere
    this.ctx.save();
    this.ctx.shadowBlur = 20;
    this.ctx.shadowColor = '#6080ff';
    const orbGrad = this.ctx.createRadialGradient(pillarX, pillarTop - 10, 0, pillarX, pillarTop - 10, 12);
    orbGrad.addColorStop(0, '#a0c0ff');
    orbGrad.addColorStop(0.5, '#6080ff');
    orbGrad.addColorStop(1, '#3040aa');
    this.ctx.fillStyle = orbGrad;
    this.ctx.beginPath();
    this.ctx.arc(pillarX, pillarTop - 10, 12, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    // 5. Below arena - pure void (nothingness beneath the floating platform)
    const voidGrad = this.ctx.createLinearGradient(0, groundY, 0, h);
    voidGrad.addColorStop(0, '#080018');
    voidGrad.addColorStop(1, '#040010');
    this.ctx.fillStyle = voidGrad;
    this.ctx.fillRect(0, groundY, w, 80);

    // Void edge glow under platform
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(60, 40, 120, 0.3)';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.ellipse(w / 2, groundY + 3, w / 2 - 32, 8, 0, 0, Math.PI);
    this.ctx.stroke();
    this.ctx.restore();
  }

  // ─── Stage 3: The Upside Down (Stranger Things) ────────────────────
  // ─── Stage 3: Marineford (One Piece) ──────────────────────────────
  // Marine Headquarters: crescent island, Japanese-palace HQ building,
  // encircling steel walls, Oris Plaza execution platform, Marineford Bay
  drawMarineford() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const groundY = h - 80;

    // 1. Sky - tropical ocean sky, warm blue with golden horizon
    const skyGrad = this.ctx.createLinearGradient(0, 0, 0, groundY);
    skyGrad.addColorStop(0, '#1a6faa');
    skyGrad.addColorStop(0.3, '#3a9fd4');
    skyGrad.addColorStop(0.6, '#6ab8e0');
    skyGrad.addColorStop(1, '#d0e8f4');
    this.ctx.fillStyle = skyGrad;
    this.ctx.fillRect(0, 0, w, groundY);

    // 2. Fluffy tropical clouds
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    const drawCloud = (cx, cy, size) => {
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, size, 0, Math.PI * 2);
      this.ctx.arc(cx + size * 0.8, cy - size * 0.2, size * 0.7, 0, Math.PI * 2);
      this.ctx.arc(cx + size * 1.4, cy, size * 0.6, 0, Math.PI * 2);
      this.ctx.arc(cx - size * 0.5, cy + size * 0.1, size * 0.5, 0, Math.PI * 2);
      this.ctx.fill();
    };
    drawCloud(100, 50, 22);
    drawCloud(350, 35, 28);
    drawCloud(600, 55, 20);
    drawCloud(820, 30, 25);

    // 3. Marineford Bay - ocean water behind the fortress
    const oceanY = groundY - 100;
    const oceanGrad = this.ctx.createLinearGradient(0, oceanY, 0, groundY);
    oceanGrad.addColorStop(0, '#1a5a8a');
    oceanGrad.addColorStop(0.4, '#2878a8');
    oceanGrad.addColorStop(1, '#1a4a6a');
    this.ctx.fillStyle = oceanGrad;
    this.ctx.fillRect(0, oceanY, w, 100);

    // Animated ocean waves
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    this.ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const waveY = oceanY + 12 + i * 18;
      this.ctx.beginPath();
      for (let x = 0; x < w; x += 4) {
        const y = waveY + Math.sin((x + this.gridOffset * 0.3 + i * 50) * 0.025) * 4;
        x === 0 ? this.ctx.moveTo(x, y) : this.ctx.lineTo(x, y);
      }
      this.ctx.stroke();
    }

    // 4. Marine warships in the bay (distant silhouettes)
    const drawShip = (sx, sy, scale) => {
      this.ctx.fillStyle = '#3a3530';
      // Hull
      this.ctx.fillRect(sx, sy, 50 * scale, 18 * scale);
      this.ctx.fillRect(sx - 5 * scale, sy + 4 * scale, 60 * scale, 14 * scale);
      // Mast
      this.ctx.fillRect(sx + 22 * scale, sy - 20 * scale, 3 * scale, 24 * scale);
      // Marine flag (red circle on white)
      this.ctx.fillStyle = '#fff';
      this.ctx.fillRect(sx + 25 * scale, sy - 20 * scale, 12 * scale, 8 * scale);
      this.ctx.fillStyle = '#cc2200';
      this.ctx.beginPath();
      this.ctx.arc(sx + 31 * scale, sy - 16 * scale, 3 * scale, 0, Math.PI * 2);
      this.ctx.fill();
    };
    drawShip(40, oceanY + 25, 0.8);
    drawShip(w - 100, oceanY + 35, 0.7);
    drawShip(w / 2 - 80, oceanY + 20, 0.6);

    // 5. Encircling steel walls (emerge from the sea) - left side
    const wallLGrad = this.ctx.createLinearGradient(0, 0, 140, 0);
    wallLGrad.addColorStop(0, '#6a6a72');
    wallLGrad.addColorStop(0.5, '#8a8a92');
    wallLGrad.addColorStop(1, '#5a5a62');
    this.ctx.fillStyle = wallLGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(0, oceanY);
    this.ctx.lineTo(130, oceanY);
    this.ctx.lineTo(120, groundY);
    this.ctx.lineTo(0, groundY);
    this.ctx.closePath();
    this.ctx.fill();

    // Steel wall panel lines (left)
    this.ctx.strokeStyle = 'rgba(100, 100, 110, 0.4)';
    this.ctx.lineWidth = 1;
    for (let row = 0; row < 10; row++) {
      const by = oceanY + row * 12;
      this.ctx.beginPath();
      this.ctx.moveTo(0, by);
      this.ctx.lineTo(128 - row * 1, by);
      this.ctx.stroke();
    }

    // 6. Encircling steel walls - right side
    const wallRGrad = this.ctx.createLinearGradient(w, 0, w - 140, 0);
    wallRGrad.addColorStop(0, '#6a6a72');
    wallRGrad.addColorStop(0.5, '#8a8a92');
    wallRGrad.addColorStop(1, '#5a5a62');
    this.ctx.fillStyle = wallRGrad;
    this.ctx.beginPath();
    this.ctx.moveTo(w, oceanY);
    this.ctx.lineTo(w - 130, oceanY);
    this.ctx.lineTo(w - 120, groundY);
    this.ctx.lineTo(w, groundY);
    this.ctx.closePath();
    this.ctx.fill();

    // Steel wall panel lines (right)
    for (let row = 0; row < 10; row++) {
      const by = oceanY + row * 12;
      this.ctx.beginPath();
      this.ctx.moveTo(w, by);
      this.ctx.lineTo(w - 128 + row * 1, by);
      this.ctx.stroke();
    }

    // 7. Marine Headquarters building (background center) - Japanese pagoda palace
    const hqX = w / 2;
    const hqBaseY = groundY - 60;

    // HQ base structure (wide, multi-story)
    const hqGrad = this.ctx.createLinearGradient(hqX - 80, 0, hqX + 80, 0);
    hqGrad.addColorStop(0, '#c8c0b8');
    hqGrad.addColorStop(0.3, '#e0d8d0');
    hqGrad.addColorStop(0.7, '#e0d8d0');
    hqGrad.addColorStop(1, '#c8c0b8');
    this.ctx.fillStyle = hqGrad;
    this.ctx.fillRect(hqX - 80, hqBaseY - 80, 160, 80);

    // HQ roof tiers (Japanese pagoda style - curved upward)
    this.ctx.fillStyle = '#3a3530';
    // Bottom roof
    this.ctx.beginPath();
    this.ctx.moveTo(hqX - 95, hqBaseY - 78);
    this.ctx.quadraticCurveTo(hqX, hqBaseY - 95, hqX + 95, hqBaseY - 78);
    this.ctx.lineTo(hqX + 85, hqBaseY - 72);
    this.ctx.quadraticCurveTo(hqX, hqBaseY - 85, hqX - 85, hqBaseY - 72);
    this.ctx.closePath();
    this.ctx.fill();
    // Middle roof
    this.ctx.beginPath();
    this.ctx.moveTo(hqX - 60, hqBaseY - 108);
    this.ctx.quadraticCurveTo(hqX, hqBaseY - 122, hqX + 60, hqBaseY - 108);
    this.ctx.lineTo(hqX + 50, hqBaseY - 100);
    this.ctx.quadraticCurveTo(hqX, hqBaseY - 112, hqX - 50, hqBaseY - 100);
    this.ctx.closePath();
    this.ctx.fill();
    // Top roof
    this.ctx.beginPath();
    this.ctx.moveTo(hqX - 35, hqBaseY - 132);
    this.ctx.quadraticCurveTo(hqX, hqBaseY - 148, hqX + 35, hqBaseY - 132);
    this.ctx.lineTo(hqX + 28, hqBaseY - 126);
    this.ctx.quadraticCurveTo(hqX, hqBaseY - 138, hqX - 28, hqBaseY - 126);
    this.ctx.closePath();
    this.ctx.fill();

    // HQ tower pinnacle
    this.ctx.fillStyle = '#4a4540';
    this.ctx.fillRect(hqX - 4, hqBaseY - 165, 8, 35);

    // Marine kanji on HQ base (海軍)
    this.ctx.fillStyle = '#2a2520';
    this.ctx.font = 'bold 18px sans-serif';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('海軍', hqX, hqBaseY - 30);

    // Marine symbol (circle with anchor) below kanji
    this.ctx.strokeStyle = '#2a2520';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(hqX, hqBaseY - 12, 10, 0, Math.PI * 2);
    this.ctx.stroke();
    this.ctx.beginPath();
    this.ctx.moveTo(hqX, hqBaseY - 22);
    this.ctx.lineTo(hqX, hqBaseY - 2);
    this.ctx.stroke();
    this.ctx.beginPath();
    this.ctx.moveTo(hqX - 6, hqBaseY - 16);
    this.ctx.lineTo(hqX, hqBaseY - 12);
    this.ctx.lineTo(hqX + 6, hqBaseY - 16);
    this.ctx.stroke();

    // 8. Corner mountains with small buildings and Marine flags
    const drawCornerMountain = (mx, my) => {
      // Small mountain
      this.ctx.fillStyle = '#5a6a5a';
      this.ctx.beginPath();
      this.ctx.moveTo(mx - 30, groundY);
      this.ctx.lineTo(mx, my);
      this.ctx.lineTo(mx + 30, groundY);
      this.ctx.closePath();
      this.ctx.fill();
      // Small building on top
      this.ctx.fillStyle = '#d4d0c8';
      this.ctx.fillRect(mx - 8, my - 12, 16, 12);
      this.ctx.fillStyle = '#3a3530';
      this.ctx.fillRect(mx - 10, my - 14, 20, 4);
      // Marine flag
      this.ctx.fillStyle = '#fff';
      this.ctx.fillRect(mx - 5, my - 28, 10, 8);
      this.ctx.fillStyle = '#cc2200';
      this.ctx.beginPath();
      this.ctx.arc(mx, my - 24, 3, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.fillStyle = '#3a3530';
      this.ctx.fillRect(mx - 0.5, my - 20, 1, 10);
    };
    drawCornerMountain(80, groundY - 45);
    drawCornerMountain(w - 80, groundY - 45);

    // 9. Cannons on the encircling walls
    this.ctx.fillStyle = '#4a4540';
    // Left wall cannons
    this.ctx.fillRect(100, groundY - 40, 25, 10);
    this.ctx.fillRect(96, groundY - 45, 8, 18);
    this.ctx.fillRect(80, groundY - 60, 25, 10);
    this.ctx.fillRect(76, groundY - 65, 8, 18);
    // Right wall cannons
    this.ctx.fillRect(w - 125, groundY - 40, 25, 10);
    this.ctx.fillRect(w - 104, groundY - 45, 8, 18);
    this.ctx.fillRect(w - 105, groundY - 60, 25, 10);
    this.ctx.fillRect(w - 84, groundY - 65, 8, 18);

    // 10. Oris Plaza - execution platform (central scaffolding)
    const platX = w / 2 - 55;
    const platY = groundY - 90;
    // Platform base
    this.ctx.fillStyle = '#6a5a4a';
    this.ctx.fillRect(platX, platY, 110, 8);
    // Pillars (wooden)
    this.ctx.fillStyle = '#8a7a6a';
    this.ctx.fillRect(platX + 8, platY - 55, 7, 55);
    this.ctx.fillRect(platX + 95, platY - 55, 7, 55);
    // Crossbeam
    this.ctx.fillStyle = '#6a5a4a';
    this.ctx.fillRect(platX + 8, platY - 57, 94, 5);
    // Marine flag on platform
    this.ctx.fillStyle = '#cc2200';
    this.ctx.beginPath();
    this.ctx.arc(w / 2, platY - 65, 7, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.fillStyle = '#fff';
    this.ctx.beginPath();
    this.ctx.arc(w / 2, platY - 65, 3.5, 0, Math.PI * 2);
    this.ctx.fill();

    // 11. Oris Plaza ground - stone paved area
    const floorGrad = this.ctx.createLinearGradient(0, groundY, 0, h);
    floorGrad.addColorStop(0, '#d4d0c8');
    floorGrad.addColorStop(0.3, '#c8c4bc');
    floorGrad.addColorStop(1, '#b0aca4');
    this.ctx.fillStyle = floorGrad;
    this.ctx.fillRect(0, groundY, w, 80);

    // Ground border
    this.ctx.fillStyle = '#a0a0a0';
    this.ctx.fillRect(0, groundY, w, 3);

    // Floor tile pattern (stone plaza)
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(160, 155, 145, 0.2)';
    this.ctx.lineWidth = 1;
    let currentY = groundY + 10;
    let gap = 14;
    while (currentY < h) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, currentY);
      this.ctx.lineTo(w, currentY);
      this.ctx.stroke();
      currentY += gap;
      gap *= 1.3;
    }
    this.ctx.restore();

    // 12. Ambient seagull particles
    if (Math.random() > 0.94) {
      this.addParticle({
        x: Math.random() * w,
        y: Math.random() * 80 + 10,
        vx: Math.random() * 1 + 0.5,
        vy: Math.random() * 0.3 - 0.15,
        size: 2,
        color: '#fff',
        maxLife: 60,
        glow: false
      });
    }
  }

  // Draw generic particles
  drawParticles() {
    this.ctx.save();
    // Batch glow particles: draw all non-glow first, then glow with shadow
    for (const p of this.particles) {
      this.ctx.globalAlpha = p.alpha;
      this.ctx.fillStyle = p.color;
      this.ctx.shadowBlur = 0;
      this.ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    // Now draw glow particles with shadow enabled
    this.ctx.shadowBlur = 10;
    for (const p of this.particles) {
      if (!p.glow) continue;
      this.ctx.globalAlpha = p.alpha;
      this.ctx.fillStyle = p.color;
      this.ctx.shadowColor = p.color;
      this.ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    this.ctx.restore();
  }

  // Draw floating damage numbers
  drawFloatingTexts() {
    this.ctx.save();
    this.floatingTexts.forEach(t => {
      this.ctx.globalAlpha = t.alpha;
      this.ctx.fillStyle = t.color;
      this.ctx.font = 'bold 12px "Press Start 2P"';
      this.ctx.shadowColor = '#000';
      this.ctx.shadowBlur = 3;
      this.ctx.fillText(t.text, t.x, t.y);
    });
    this.ctx.restore();
  }

  // Pre-apply screenshake transformations
  preRenderTransform() {
    this.ctx.save();
    if (this.shakeDuration > 0 && this.shakeIntensity > 0) {
      const dx = (Math.random() - 0.5) * this.shakeIntensity;
      const dy = (Math.random() - 0.5) * this.shakeIntensity;
      this.ctx.translate(dx, dy);
      this.shakeDuration--;
    }
  }

  // Post-apply screenshake restore
  postRenderTransform() {
    this.ctx.restore();
  }
}
