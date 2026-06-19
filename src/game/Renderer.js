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
      case 'upside-down':
        this.drawUpsideDown();
        break;
      case 'tournament-of-power':
      default:
        this.drawTournamentOfPower();
        break;
    }
  }

  // ─── Stage 1: Valley of the End (Naruto) ─────────────────────────────
  // Deep canyon, two colossal statues facing each other with Seal of Confrontation,
  // waterfall cascading between them, misty atmosphere
  drawValleyOfTheEnd() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const groundY = h - 80;

    // 1. Sky - pale twilight visible through the canyon gap
    const skyGrad = this.ctx.createLinearGradient(0, 0, 0, groundY);
    skyGrad.addColorStop(0, '#1a2a4a');
    skyGrad.addColorStop(0.5, '#3a5a7a');
    skyGrad.addColorStop(0.8, '#5a7a9a');
    skyGrad.addColorStop(1, '#7a9ab0');
    this.ctx.fillStyle = skyGrad;
    this.ctx.fillRect(0, 0, w, groundY);

    // 2. Distant forested mountains behind the canyon
    this.ctx.fillStyle = '#2a4a3a';
    this.ctx.beginPath();
    this.ctx.moveTo(200, groundY);
    this.ctx.lineTo(280, groundY - 100);
    this.ctx.lineTo(380, groundY - 150);
    this.ctx.lineTo(480, groundY - 110);
    this.ctx.lineTo(560, groundY - 140);
    this.ctx.lineTo(680, groundY - 90);
    this.ctx.lineTo(760, groundY);
    this.ctx.closePath();
    this.ctx.fill();

    // 3. Left cliff wall (Land of Fire side)
    const cliffL = this.ctx.createLinearGradient(0, 0, 200, 0);
    cliffL.addColorStop(0, '#3a3530');
    cliffL.addColorStop(0.7, '#4a4540');
    cliffL.addColorStop(1, '#2a2520');
    this.ctx.fillStyle = cliffL;
    this.ctx.beginPath();
    this.ctx.moveTo(0, 0);
    this.ctx.lineTo(200, 0);
    this.ctx.lineTo(170, groundY - 160);
    this.ctx.lineTo(140, groundY);
    this.ctx.lineTo(0, groundY);
    this.ctx.closePath();
    this.ctx.fill();

    // Cliff rock crevices (left)
    this.ctx.strokeStyle = 'rgba(50, 45, 40, 0.5)';
    this.ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const ry = 50 + i * 70;
      this.ctx.beginPath();
      this.ctx.moveTo(0, ry);
      this.ctx.lineTo(150 - i * 10, ry + 15);
      this.ctx.stroke();
    }

    // 4. Right cliff wall (Land of Sound side)
    const cliffR = this.ctx.createLinearGradient(w, 0, w - 200, 0);
    cliffR.addColorStop(0, '#3a3530');
    cliffR.addColorStop(0.7, '#4a4540');
    cliffR.addColorStop(1, '#2a2520');
    this.ctx.fillStyle = cliffR;
    this.ctx.beginPath();
    this.ctx.moveTo(w, 0);
    this.ctx.lineTo(w - 200, 0);
    this.ctx.lineTo(w - 170, groundY - 160);
    this.ctx.lineTo(w - 140, groundY);
    this.ctx.lineTo(w, groundY);
    this.ctx.closePath();
    this.ctx.fill();

    // Cliff rock crevices (right)
    for (let i = 0; i < 5; i++) {
      const ry = 50 + i * 70;
      this.ctx.beginPath();
      this.ctx.moveTo(w, ry);
      this.ctx.lineTo(w - 150 + i * 10, ry + 15);
      this.ctx.stroke();
    }

    // 5. Left statue - Hashirama Senju (Seal of Confrontation pose)
    this.drawValleyStatue(135, groundY - 150, false);

    // 6. Right statue - Madara Uchiha (Seal of Confrontation pose)
    this.drawValleyStatue(w - 135, groundY - 150, true);

    // 7. Central waterfall cascading between the statues
    // Main stream
    const wfGrad = this.ctx.createLinearGradient(0, groundY - 140, 0, groundY);
    wfGrad.addColorStop(0, 'rgba(140, 190, 255, 0.7)');
    wfGrad.addColorStop(0.3, 'rgba(100, 160, 230, 0.5)');
    wfGrad.addColorStop(0.7, 'rgba(80, 140, 210, 0.35)');
    wfGrad.addColorStop(1, 'rgba(60, 120, 190, 0.2)');
    this.ctx.fillStyle = wfGrad;
    this.ctx.fillRect(w / 2 - 18, groundY - 140, 36, 140);

    // Wider secondary streams
    this.ctx.fillStyle = 'rgba(100, 160, 230, 0.25)';
    this.ctx.fillRect(w / 2 - 35, groundY - 100, 15, 100);
    this.ctx.fillRect(w / 2 + 20, groundY - 110, 15, 110);

    // Waterfall mist particles at base
    if (Math.random() > 0.2) {
      for (let i = 0; i < 3; i++) {
        this.addParticle({
          x: w / 2 + (Math.random() * 60 - 30),
          y: groundY - 5 + Math.random() * 8,
          vx: Math.random() * 2 - 1,
          vy: -Math.random() * 1.5 - 0.3,
          size: Math.random() * 5 + 3,
          color: 'rgba(160, 200, 255, 0.5)',
          maxLife: 25,
          glow: false
        });
      }
    }

    // 8. Arena ground - stone platform between the cliffs
    const platGrad = this.ctx.createLinearGradient(0, groundY, 0, h);
    platGrad.addColorStop(0, '#4a4a4a');
    platGrad.addColorStop(0.3, '#3a3a3a');
    platGrad.addColorStop(1, '#2a2a2a');
    this.ctx.fillStyle = platGrad;
    this.ctx.fillRect(140, groundY, w - 280, 80);

    // Platform border
    this.ctx.fillStyle = '#5a5a5a';
    this.ctx.fillRect(140, groundY, w - 280, 3);
    this.ctx.fillStyle = '#333';
    this.ctx.fillRect(140, groundY + 3, w - 280, 2);

    // Rock fissure lines
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(80, 80, 80, 0.2)';
    this.ctx.lineWidth = 1;
    let cy = groundY + 12;
    let gap = 14;
    while (cy < h) {
      this.ctx.beginPath();
      this.ctx.moveTo(140, cy);
      this.ctx.lineTo(w - 140, cy);
      this.ctx.stroke();
      cy += gap;
      gap *= 1.3;
    }
    this.ctx.restore();

    // 9. Atmospheric mist layer near ground
    this.ctx.save();
    const mistGrad = this.ctx.createLinearGradient(0, groundY - 50, 0, groundY + 15);
    mistGrad.addColorStop(0, 'rgba(140, 170, 200, 0)');
    mistGrad.addColorStop(0.5, 'rgba(140, 170, 200, 0.08)');
    mistGrad.addColorStop(1, 'rgba(140, 170, 200, 0)');
    this.ctx.fillStyle = mistGrad;
    this.ctx.fillRect(160, groundY - 50, w - 320, 65);
    this.ctx.restore();
  }

  // Helper: Draw a colossal valley statue facing center, making Seal of Confrontation
  drawValleyStatue(cx, baseY, flipped) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(cx, baseY);
    if (flipped) ctx.scale(-1, 1);

    const stone = '#5a5550';
    const stoneDk = '#3a3530';
    const stoneLt = '#7a7570';

    // Body (torso) - tall block carved from cliff
    ctx.fillStyle = stone;
    ctx.fillRect(-20, -180, 40, 180);

    // Armor/robe details
    ctx.fillStyle = stoneLt;
    ctx.fillRect(-16, -170, 32, 12);
    ctx.fillRect(-16, -145, 32, 10);
    ctx.fillRect(-16, -122, 32, 10);

    // Both arms reaching forward (seal of confrontation pose)
    ctx.fillStyle = stone;
    ctx.fillRect(20, -150, 38, 16);
    ctx.fillRect(54, -155, 30, 14);
    ctx.fillRect(20, -132, 38, 16);
    ctx.fillRect(54, -137, 30, 14);

    // Hands clasped - two extended fingers (Seal of Confrontation)
    ctx.fillStyle = stoneLt;
    ctx.fillRect(80, -153, 20, 18);
    // Two fingers pointing toward opponent
    ctx.fillRect(98, -151, 16, 4);
    ctx.fillRect(98, -143, 16, 4);

    // Head
    ctx.fillStyle = stone;
    ctx.fillRect(-13, -212, 26, 32);

    // Carved face
    ctx.fillStyle = stoneDk;
    ctx.fillRect(-7, -205, 5, 4);
    ctx.fillRect(2, -205, 5, 4);
    ctx.fillRect(-1, -199, 3, 7);
    ctx.fillRect(-6, -190, 12, 2);

    // Hair
    ctx.fillStyle = stoneDk;
    ctx.beginPath();
    if (!flipped) {
      ctx.moveTo(-13, -212);
      ctx.lineTo(-18, -235);
      ctx.lineTo(-8, -220);
      ctx.lineTo(0, -242);
      ctx.lineTo(8, -220);
      ctx.lineTo(18, -233);
      ctx.lineTo(13, -212);
    } else {
      ctx.moveTo(-13, -212);
      ctx.lineTo(-20, -232);
      ctx.lineTo(-10, -218);
      ctx.lineTo(-3, -245);
      ctx.lineTo(5, -218);
      ctx.lineTo(13, -238);
      ctx.lineTo(18, -222);
      ctx.lineTo(13, -212);
    }
    ctx.closePath();
    ctx.fill();

    // Outline
    ctx.strokeStyle = '#2a2520';
    ctx.lineWidth = 2;
    ctx.strokeRect(-20, -180, 40, 180);
    ctx.strokeRect(-13, -212, 26, 32);

    ctx.restore();
  }

  // ─── Stage 2: Tournament of Power (Dragon Ball) ─────────────────────
  // Floating arena in the World of Void, Kachi Katchin steel floor,
  // clock pillar in center, deep void background
  drawTournamentOfPower() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const groundY = h - 80;

    // 1. Void sky - dark void (Null Realm has no time or space)
    const skyGrad = this.ctx.createLinearGradient(0, 0, 0, groundY);
    skyGrad.addColorStop(0, '#020508');
    skyGrad.addColorStop(0.3, '#050a10');
    skyGrad.addColorStop(0.6, '#081218');
    skyGrad.addColorStop(1, '#0a1520');
    this.ctx.fillStyle = skyGrad;
    this.ctx.fillRect(0, 0, w, groundY);

    // 2. Subtle void energy wisps
    this.ctx.save();
    for (let i = 0; i < 20; i++) {
      const wx = (i * 173.7 + this.gridOffset * 0.1) % w;
      const wy = (i * 89.3) % (groundY - 30);
      this.ctx.globalAlpha = 0.08 + (i % 4) * 0.03;
      this.ctx.fillStyle = i % 3 === 0 ? '#204040' : '#182828';
      this.ctx.beginPath();
      this.ctx.arc(wx, wy, 1.5 + (i % 3), 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1;
    this.ctx.restore();

    // 3. Arena floor - Kachi Katchin steel circular platform
    this.ctx.save();

    // Platform shadow below
    this.ctx.fillStyle = '#0a0a12';
    this.ctx.beginPath();
    this.ctx.ellipse(w / 2, groundY + 8, w / 2 - 20, 15, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Platform body (thick disc side)
    this.ctx.fillStyle = '#1a1a25';
    this.ctx.beginPath();
    this.ctx.ellipse(w / 2, groundY + 4, w / 2 - 20, 14, 0, 0, Math.PI);
    this.ctx.lineTo(w / 2 - w / 2 + 20, groundY + 4);
    this.ctx.closePath();
    this.ctx.fill();

    // Platform top surface
    const platGrad = this.ctx.createLinearGradient(0, groundY - 6, 0, groundY + 6);
    platGrad.addColorStop(0, '#3a3a48');
    platGrad.addColorStop(0.5, '#2a2a38');
    platGrad.addColorStop(1, '#1a1a28');
    this.ctx.fillStyle = platGrad;
    this.ctx.beginPath();
    this.ctx.ellipse(w / 2, groundY, w / 2 - 20, 12, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Platform rim highlight
    this.ctx.strokeStyle = 'rgba(80, 80, 120, 0.4)';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.ellipse(w / 2, groundY, w / 2 - 20, 12, 0, 0, Math.PI * 2);
    this.ctx.stroke();

    // Quadrilateral brick pattern on arena floor
    this.ctx.strokeStyle = 'rgba(60, 60, 90, 0.2)';
    this.ctx.lineWidth = 1;
    for (let r = 40; r < w / 2 - 20; r += 50) {
      this.ctx.beginPath();
      this.ctx.ellipse(w / 2, groundY, r, r * 12 / (w / 2 - 20), 0, 0, Math.PI * 2);
      this.ctx.stroke();
    }
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      this.ctx.beginPath();
      this.ctx.moveTo(w / 2, groundY);
      this.ctx.lineTo(w / 2 + Math.cos(a) * (w / 2 - 20), groundY + Math.sin(a) * 12);
      this.ctx.stroke();
    }

    this.ctx.restore();

    // 4. Central clock pillar (descends as time elapses)
    const pillarX = w / 2;
    const pillarTop = groundY - 180;
    const pillarW = 16;

    const pilGrad = this.ctx.createLinearGradient(pillarX - pillarW / 2, 0, pillarX + pillarW / 2, 0);
    pilGrad.addColorStop(0, '#2a2a38');
    pilGrad.addColorStop(0.3, '#4a4a58');
    pilGrad.addColorStop(0.5, '#5a5a68');
    pilGrad.addColorStop(0.7, '#4a4a58');
    pilGrad.addColorStop(1, '#2a2a38');
    this.ctx.fillStyle = pilGrad;
    this.ctx.fillRect(pillarX - pillarW / 2, pillarTop, pillarW, groundY - pillarTop);

    this.ctx.strokeStyle = '#1a1a25';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(pillarX - pillarW / 2, pillarTop, pillarW, groundY - pillarTop);

    // Clock markings
    this.ctx.fillStyle = 'rgba(100, 100, 140, 0.3)';
    for (let i = 0; i < 10; i++) {
      this.ctx.fillRect(pillarX - pillarW / 2 + 2, pillarTop + 10 + i * 16, pillarW - 4, 2);
    }

    // Top orb
    this.ctx.save();
    this.ctx.shadowBlur = 15;
    this.ctx.shadowColor = '#4060a0';
    this.ctx.fillStyle = '#5080c0';
    this.ctx.beginPath();
    this.ctx.arc(pillarX, pillarTop - 8, 10, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    // 5. Below arena - pure void (nothingness)
    const voidGrad = this.ctx.createLinearGradient(0, groundY, 0, h);
    voidGrad.addColorStop(0, '#060810');
    voidGrad.addColorStop(1, '#020305');
    this.ctx.fillStyle = voidGrad;
    this.ctx.fillRect(0, groundY, w, 80);

    // Subtle void edge glow
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(40, 50, 80, 0.3)';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.ellipse(w / 2, groundY + 2, w / 2 - 22, 8, 0, 0, Math.PI);
    this.ctx.stroke();
    this.ctx.restore();
  }

  // ─── Stage 3: The Upside Down (Stranger Things) ────────────────────
  // Dark void, floating spore particles, vines, eerie red lighting
  drawUpsideDown() {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const groundY = h - 80;

    // 1. Dark void sky - deep red/black
    const skyGrad = this.ctx.createLinearGradient(0, 0, 0, groundY);
    skyGrad.addColorStop(0, '#050000');
    skyGrad.addColorStop(0.3, '#0a0005');
    skyGrad.addColorStop(0.6, '#150008');
    skyGrad.addColorStop(1, '#200010');
    this.ctx.fillStyle = skyGrad;
    this.ctx.fillRect(0, 0, w, groundY);

    // 2. Lightning flashes (occasional)
    if (Math.random() > 0.97) {
      this.ctx.save();
      this.ctx.fillStyle = 'rgba(200, 50, 50, 0.05)';
      this.ctx.fillRect(0, 0, w, groundY);
      this.ctx.restore();
    }

    // 3. Floating spore/particle clouds
    this.ctx.save();
    for (let i = 0; i < 30; i++) {
      const sx = (i * 137.5 + this.gridOffset * 0.2) % w;
      const sy = (i * 97.3) % (groundY - 50);
      const size = 2 + (i % 4);
      this.ctx.globalAlpha = 0.15 + (i % 5) * 0.05;
      this.ctx.fillStyle = '#ff3030';
      this.ctx.beginPath();
      this.ctx.arc(sx, sy, size, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1;
    this.ctx.restore();

    // 4. Vines hanging from top
    this.ctx.strokeStyle = 'rgba(40, 60, 30, 0.5)';
    this.ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const vx = 60 + i * 120;
      const vineLen = 80 + (i % 3) * 40;
      this.ctx.beginPath();
      this.ctx.moveTo(vx, 0);
      for (let j = 0; j < vineLen; j += 10) {
        this.ctx.lineTo(vx + Math.sin(j * 0.1 + i) * 8, j);
      }
      this.ctx.stroke();

      this.ctx.fillStyle = 'rgba(50, 80, 30, 0.4)';
      this.ctx.beginPath();
      this.ctx.arc(vx + Math.sin(vineLen * 0.1 + i) * 8, vineLen, 4, 0, Math.PI * 2);
      this.ctx.fill();
    }

    // 5. Distant dead trees silhouette
    this.ctx.fillStyle = '#0a0005';
    this.ctx.beginPath();
    this.ctx.moveTo(0, groundY);
    const drawDeadTree = (tx, height, branches) => {
      this.ctx.fillRect(tx - 4, groundY - height, 8, height);
      branches.forEach(([bx, by, bw]) => {
        this.ctx.fillRect(tx + bx, groundY - height + by, bw, 3);
      });
    };
    drawDeadTree(100, 120, [[-20, 20, 30], [15, 40, 25], [-10, 60, 20]]);
    drawDeadTree(300, 90, [[15, 15, 35], [-25, 35, 25]]);
    drawDeadTree(500, 140, [[-30, 25, 35], [20, 50, 30], [-15, 75, 25]]);
    drawDeadTree(700, 100, [[20, 20, 30], [-20, 45, 20]]);
    drawDeadTree(880, 110, [[-25, 30, 30], [15, 55, 25]]);
    this.ctx.closePath();
    this.ctx.fill();

    // 6. Eerie red mist near ground
    this.ctx.save();
    const mistGrad = this.ctx.createLinearGradient(0, groundY - 80, 0, groundY);
    mistGrad.addColorStop(0, 'rgba(80, 10, 10, 0)');
    mistGrad.addColorStop(1, 'rgba(80, 10, 10, 0.15)');
    this.ctx.fillStyle = mistGrad;
    this.ctx.fillRect(0, groundY - 80, w, 80);
    this.ctx.restore();

    // 7. Ground - dark cracked earth
    const floorGrad = this.ctx.createLinearGradient(0, groundY, 0, h);
    floorGrad.addColorStop(0, '#1a0a0a');
    floorGrad.addColorStop(0.3, '#120505');
    floorGrad.addColorStop(1, '#0a0000');
    this.ctx.fillStyle = floorGrad;
    this.ctx.fillRect(0, groundY, w, 80);

    this.ctx.fillStyle = '#601010';
    this.ctx.fillRect(0, groundY, w, 3);
    this.ctx.fillStyle = '#400808';
    this.ctx.fillRect(0, groundY + 3, w, 2);

    // Crack lines on floor
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(100, 20, 20, 0.15)';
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
    const midX = w / 2;
    for (let i = -10; i <= 10; i++) {
      const startX = midX + i * 110 + this.gridOffset;
      this.ctx.beginPath();
      this.ctx.moveTo(midX + i * 40, groundY);
      this.ctx.lineTo(startX, h);
      this.ctx.stroke();
    }
    this.ctx.restore();

    // 8. Ambient floating ember particles
    if (Math.random() > 0.6) {
      this.addParticle({
        x: Math.random() * w,
        y: Math.random() * groundY,
        vx: Math.random() * 0.5 - 0.25,
        vy: -Math.random() * 0.5 - 0.2,
        size: Math.random() * 3 + 1,
        color: Math.random() > 0.5 ? '#ff4040' : '#ff6020',
        maxLife: 40,
        glow: true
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
