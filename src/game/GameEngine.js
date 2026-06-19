// ==========================================================================
// 2d_arena - Core Client Game Loop & Match Orchestration
// ==========================================================================

import { Player } from './Player.js';
import { Renderer } from './Renderer.js';
import { Controls } from './Controls.js';
import { BotAI } from './BotAI.js';

export class GameEngine {
  constructor(canvas, socket, roomCode, playerNumber, p1Char, p2Char, stage = 'tournament-of-power', isBotMode = false, botDifficulty = 'medium', playSound = null) {
    this.canvas = canvas;
    this.socket = socket;
    this.roomCode = roomCode;
    this.playerNumber = playerNumber; // 1 or 2
    this.stage = stage; // Battleground theme
    this.isBotMode = isBotMode;
    this.playSound = playSound || (() => {});
    
    // Create Renderer and Controls
    this.renderer = new Renderer(canvas);
    this.controls = new Controls();

    // Bot AI (only created in bot mode)
    this.bot = isBotMode ? new BotAI(botDifficulty) : null;

    // Map starting coordinates based on player role
    const groundY = canvas.height - 80;
    
    // Player 1 starts on left, Player 2 starts on right
    this.p1 = new Player(180, groundY - 76, p1Char, 1);
    this.p2 = new Player(740, groundY - 76, p2Char, 2);

    // Identify local vs remote references
    if (playerNumber === 1) {
      this.localPlayer = this.p1;
      this.remotePlayer = this.p2;
    } else {
      this.localPlayer = this.p2;
      this.remotePlayer = this.p1;
    }

    // Projectile tracking
    this.projectiles = []; // e.g. Kamehameha beams, telekinetic rocks, shadow clones

    // Remote player interpolation targets
    this.remoteTarget = { x: 0, y: 0 };
    this.remoteTargetVx = 0;
    this.remoteTargetVy = 0;
    this.lastRemoteSyncTime = 0;
    this.remoteLerpFactor = 0.9; // Interpolation smoothing (0 = no move, 1 = instant snap)

    // Throttle sync-state to 60fps regardless of display refresh rate
    this.lastSyncEmitTime = 0;
    this.SYNC_EMIT_INTERVAL = 1000 / 60; // ~16.67ms between syncs

    // Game state trackers
    this.gameActive = false;
    this.matchEnded = false;
    this.matchTimer = 99;
    this.timerInterval = null;
    
    // Ground level anchor
    this.groundY = groundY;

    // Track timeouts for cleanup
    this.hudDelayTimeouts = [];
    this.pendingTimeouts = [];
    this.rafId = null;

    // Set up network listeners (skip in bot mode)
    if (!this.isBotMode) {
      this.initSocketListeners();
    }
  }

  // Shared ability setup: energy cost, state, velocity, sound
  applyAbilityConfig(p, config) {
    p.energy -= config.energyCost;
    this.playSound(config.sound || 'special');
    p.state = config.state;
    p.stateTimer = config.stateTimer;
    p.vx = typeof config.vx === 'function' ? config.vx(p) : (config.vx || 0);
  }

  // Setup networking callbacks
  initSocketListeners() {
    if (this.isBotMode) return;
    // 1. Position/State sync
    this._onOpponentSync = (state) => {
      if (this.matchEnded) return;
      if (!state || typeof state !== 'object') return;

      // Validate critical fields to prevent NaN/Infinity propagation
      if (typeof state.x !== 'number' || !isFinite(state.x)) return;
      if (typeof state.y !== 'number' || !isFinite(state.y)) return;
      
      this.remoteTarget.x = state.x;
      this.remoteTarget.y = state.y;
      this.remoteTargetVx = typeof state.vx === 'number' && isFinite(state.vx) ? state.vx : 0;
      this.remoteTargetVy = typeof state.vy === 'number' && isFinite(state.vy) ? state.vy : 0;
      this.lastRemoteSyncTime = performance.now();
      
      this.remotePlayer.vx = this.remoteTargetVx;
      this.remotePlayer.vy = this.remoteTargetVy;
      this.remotePlayer.facingLeft = state.facingLeft;
      
      this.remotePlayer.health = state.health;
      this.remotePlayer.energy = state.energy;
      
      this.remotePlayer.state = state.state;
      this.remotePlayer.stateTimer = state.stateTimer;
      this.remotePlayer.isFrozen = state.isFrozen;
      this.remotePlayer.freezeTimer = state.freezeTimer;
      
      this.remotePlayer.kaiokenActive = state.kaiokenActive;
      this.remotePlayer.chakraShroudActive = state.chakraShroudActive;
      this.remotePlayer.nosebleedActive = state.nosebleedActive;
      this.remotePlayer.sharinganActive = state.sharinganActive;
      this.remotePlayer.hakiActive = state.hakiActive;
      this.remotePlayer.enduranceActive = state.enduranceActive;
      this.remotePlayer.sixEyesActive = state.sixEyesActive;
      this.remotePlayer.fullCowlActive = state.fullCowlActive;
      this.remotePlayer.oneForAllActive = state.oneForAllActive;
      this.remotePlayer.hinokamiActive = state.hinokamiActive;
      this.remotePlayer.gearSecondActive = state.gearSecondActive;
      this.remotePlayer.isDead = state.isDead;
    };
    this.socket.on('opponent-sync', this._onOpponentSync);

    // 2. Action and projectile sync
    this._onOpponentCombatEvent = (event) => {
      if (this.matchEnded) return;

      switch (event.type) {
        case 'take-damage':
          this.localPlayer.takeDamage(event.damage, event.knockbackX, event.isKnockup, this.remotePlayer);
          break;

        case 'destroy-projectile':
          const projIndex = this.projectiles.findIndex(p => p.id === event.id);
          if (projIndex !== -1) {
            this.projectiles.splice(projIndex, 1);
          }
          break;

        case 'kamehameha-beam':
          this.projectiles.push({
            id: event.id,
            owner: 2,
            type: 'kamehameha',
            x: event.x,
            y: event.y,
            height: 28,
            facingLeft: event.facingLeft,
            life: 35
          });
          break;

        case 'tele-rock':
          this.projectiles.push({
            id: event.id,
            owner: 2,
            type: 'rock',
            x: event.x,
            y: event.y,
            vx: event.vx,
            vy: 0,
            width: 32,
            height: 32,
            hoverTimer: 20,
            life: 90
          });
          break;

        case 'shadow-clone':
          this.projectiles.push({
            id: event.id,
            owner: 2,
            type: 'clone',
            x: event.x,
            y: event.y,
            vx: event.vx,
            vy: 0,
            width: 44,
            height: 76,
            life: 60
          });
          break;

        case 'fireball':
          this.projectiles.push({
            id: event.id,
            owner: 2,
            type: 'fireball',
            x: event.x,
            y: event.y,
            vx: event.vx,
            vy: 0,
            width: 20,
            height: 20,
            life: 50
          });
          break;

        case 'hollow-purple':
          this.projectiles.push({
            id: event.id,
            owner: 2,
            type: 'hollow-purple',
            x: event.x,
            y: event.y,
            facingLeft: event.facingLeft,
            height: 40,
            life: 30
          });
          break;
      }
    };
    this.socket.on('opponent-combat-event', this._onOpponentCombatEvent);
  }

  // Helper to damage opponent and broadcast the combat event
  damageOpponent(amount, knockbackX, isKnockup = false) {
    let finalAmount = amount;

    // Eleven Nosebleed: +25% damage when above 70 energy
    if (this.localPlayer.character === 'eleven' && this.localPlayer.nosebleedActive) {
      finalAmount = Math.floor(amount * 1.25);
    }

    // Sasuke Sharingan: consume stored counter damage bonus
    if (this.localPlayer.character === 'sasuke' && this.localPlayer.counterDamage > 0) {
      finalAmount += this.localPlayer.counterDamage;
      this.localPlayer.counterDamage = 0;
    }

    const res = this.remotePlayer.takeDamage(finalAmount, knockbackX, isKnockup, this.localPlayer);
    this.playSound('hit');
    
    // Sync damage event to opponent (skip in bot mode)
    if (!this.isBotMode) {
      this.socket.emit('combat-event', {
        code: this.roomCode,
        eventData: {
          type: 'take-damage',
          damage: finalAmount,
          knockbackX: knockbackX,
          isKnockup: isKnockup
        }
      });
    }

    return res;
  }

  // Initialize and run the fight!
  start() {
    // Cancel any existing animation loop to prevent double-loop accumulation
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    // Clear pending timeouts from previous match to prevent cross-match state corruption
    this.pendingTimeouts.forEach(id => clearTimeout(id));
    this.pendingTimeouts = [];

    this.gameActive = false;
    this.matchEnded = false;
    this.matchTimer = 99;
    this.projectiles = [];

    // Reset controls
    this.controls.reset();

    // Reset renderer state for clean match start
    this.renderer.reset();

    // Initialize remote interpolation target to current position
    this.remoteTarget.x = this.remotePlayer.x;
    this.remoteTarget.y = this.remotePlayer.y;
    this.remoteTargetVx = 0;
    this.remoteTargetVy = 0;
    this.lastRemoteSyncTime = performance.now();
    this.lastSyncEmitTime = 0;

    // Trigger visual fighting banners
    const banner = document.getElementById('gameBanner');
    banner.innerText = 'READY?';
    banner.className = 'game-banner animate-fight';

    // Transition to FIGHT banner after 1 second
    const fightTimeout = setTimeout(() => {
      banner.innerText = 'FIGHT!';
      banner.className = 'game-banner animate-fight';
      this.gameActive = true;
      
      // Start Countdown Timer
      this.startCountdown();
    }, 1200);
    this.pendingTimeouts.push(fightTimeout);

    // Launch Request Animation Loop
    this.loop();
  }

  // Timer tick down
  startCountdown() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    
    this.timerInterval = setInterval(() => {
      if (!this.gameActive || this.matchEnded) return;
      
      this.matchTimer--;
      document.getElementById('hudTimer').innerText = this.matchTimer;

      if (this.matchTimer <= 0) {
        this.endMatch('draw');
      }
    }, 1000);
  }

  // Master game loop
  loop() {
    if (this.matchEnded) return;

    this.update();
    this.render();

    this.rafId = requestAnimationFrame(() => this.loop());
  }

  // Physics, logic and sync updates
  update() {
    // Update local player physics
    this.localPlayer.update(this.groundY, this.canvas.width);

    if (this.isBotMode) {
      // Bot mode: update remote player physics and AI
      this.remotePlayer.update(this.groundY, this.canvas.width);
      
      if (this.gameActive) {
        this.remotePlayer.animFrame++;
        
        // Generate bot inputs and apply them to remote player
        this.handleBotInputs();
        
        // Process local player inputs
        this.handleInputs();
        this.updateProjectiles();
        this.resolvePlayerCollisions();
        this.checkBotCombatCollisions();
        this.checkFrameTriggers();
      }
    } else {
      // Multiplayer mode: interpolate remote player from network
      const dx = this.remoteTarget.x - this.remotePlayer.x;
      const dy = this.remoteTarget.y - this.remotePlayer.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      // Snap if far away (teleport, respawn, etc.), interpolate otherwise
      if (dist > 100) {
        this.remotePlayer.x = this.remoteTarget.x;
        this.remotePlayer.y = this.remoteTarget.y;
      } else if (dist > 0.5) {
        this.remotePlayer.x += dx * this.remoteLerpFactor;
        this.remotePlayer.y += dy * this.remoteLerpFactor;
      }

      if (this.gameActive) {
        this.remotePlayer.animFrame++;
        this.handleInputs();
        this.updateProjectiles();
        this.resolvePlayerCollisions();
        this.checkCombatCollisions();
        this.checkFrameTriggers();

        // Emit local player state sync (throttled to 60fps)
        const now = performance.now();
        if (now - this.lastSyncEmitTime >= this.SYNC_EMIT_INTERVAL) {
          this.lastSyncEmitTime = now;
          this.socket.emit('sync-state', {
            code: this.roomCode,
            state: {
              x: this.localPlayer.x,
              y: this.localPlayer.y,
              vx: this.localPlayer.vx,
              vy: this.localPlayer.vy,
              facingLeft: this.localPlayer.facingLeft,
              
              health: this.localPlayer.health,
              energy: this.localPlayer.energy,
              
              state: this.localPlayer.state,
              stateTimer: this.localPlayer.stateTimer,
              isFrozen: this.localPlayer.isFrozen,
              freezeTimer: this.localPlayer.freezeTimer,
              
              kaiokenActive: this.localPlayer.kaiokenActive,
              chakraShroudActive: this.localPlayer.chakraShroudActive,
              nosebleedActive: this.localPlayer.nosebleedActive,
              sharinganActive: this.localPlayer.sharinganActive,
              hakiActive: this.localPlayer.hakiActive,
              enduranceActive: this.localPlayer.enduranceActive,
              sixEyesActive: this.localPlayer.sixEyesActive,
              fullCowlActive: this.localPlayer.fullCowlActive,
              oneForAllActive: this.localPlayer.oneForAllActive,
              hinokamiActive: this.localPlayer.hinokamiActive,
              gearSecondActive: this.localPlayer.gearSecondActive,
              isDead: this.localPlayer.isDead
            }
          });
        }
      }
    }

    // Sync HUD Elements
    this.updateHUD();

    // Update particles/texts
    this.renderer.updateEntities();
  }

  // Handle bot AI inputs
  handleBotInputs() {
    if (!this.bot || !this.remotePlayer.canAct()) return;

    const botInputs = this.bot.getInputs(this.remotePlayer, this.localPlayer, this.groundY, this.remotePlayer.animFrame, this.canvas.width);

    // Apply bot inputs to remote player (mirrors handleInputs logic)
    const p = this.remotePlayer;

    // 1. Blocking
    if (botInputs.block && p.isGrounded) {
      p.state = 'blocking';
      this.playSound('block');
      p.vx = 0;
      return;
    } else if (p.state === 'blocking') {
      p.state = 'idle';
    }

    // 2. Horizontal movement
    if (botInputs.left) {
      p.vx = -p.speed;
      p.facingLeft = true;
      p.state = p.isGrounded ? 'running' : p.state;
    } else if (botInputs.right) {
      p.vx = p.speed;
      p.facingLeft = false;
      p.state = p.isGrounded ? 'running' : p.state;
    } else {
      if (p.isGrounded && p.state === 'running') {
        p.state = 'idle';
      }
    }

    // 3. Jump
    if (botInputs.jump) {
      if (p.isGrounded) {
        p.vy = -p.jumpForce;
        p.isGrounded = false;
        p.state = 'jumping';
        p.jumpCount = 1;
        this.playSound('jump');
        this.renderer.addParticleExplosion(p.x + p.width/2, this.groundY, '#888', 8, 2);
      } else if (p.jumpCount < p.maxJumps && p.vy > -5) {
        p.vy = -p.jumpForce * 0.9;
        p.jumpCount++;
        p.state = 'jumping';
      }
    }

    // 4. Basic Attack
    if (botInputs.basic) {
      p.state = 'basic';
      p.stateTimer = 15;
      p.vx = p.facingLeft ? -4 : 4;
      this.playSound('basic');
      this.triggerBotBasicAttack();
      return;
    }

    // 5. Special Ability 1
    if (botInputs.m1) {
      this.castBotSpecialAbility1();
    }

    // 6. Special Ability 2
    if (botInputs.m2) {
      this.castBotSpecialAbility2();
    }
  }

  // Bot basic attack hitbox check
  triggerBotBasicAttack() {
    const p = this.remotePlayer;
    p.energy = Math.min(p.maxEnergy, p.energy + 5);

    const hitReach = 40;
    const hitHeight = 30;
    const hx = p.facingLeft ? p.x - hitReach : p.x + p.width;
    const hy = p.y + 20;

    if (this.checkAABBIntersection(hx, hy, hitReach, hitHeight, this.localPlayer.x, this.localPlayer.y, this.localPlayer.width, this.localPlayer.height)) {
      const dmg = 8;
      const knockback = p.facingLeft ? -6 : 6;
      const res = this.localPlayer.takeDamage(dmg, knockback, false, this.remotePlayer);
      this.renderer.triggerShake(5, 10);
      this.renderer.addParticleExplosion(hx + hitReach/2, hy + hitHeight/2, '#ffaa00', 10, 4);
      this.renderer.addFloatingText(this.localPlayer.x, this.localPlayer.y, `-${res.damage}`, '#ff9d00');
      p.energy = Math.min(p.maxEnergy, p.energy + 10);
    }
  }

  // Bot combat collision check (bot attacks damage local player)
  checkBotCombatCollisions() {
    const bot = this.remotePlayer;
    const player = this.localPlayer;

    // Bot Naruto Rasengan Dash
    if (bot.character === 'naruto' && bot.state === 'm1' && bot.stateTimer > 0) {
      if (this.checkAABBIntersection(
        bot.x - 10, bot.y, bot.width + 20, bot.height,
        player.x, player.y, player.width, player.height
      )) {
        const dmg = 20;
        const knockback = bot.facingLeft ? -10 : 10;
        const res = player.takeDamage(dmg, knockback, true, bot);
        this.renderer.triggerShake(10, 15);
        this.renderer.addParticleExplosion(player.x + player.width/2, player.y + player.height/2, '#00f0ff', 20, 6);
        this.renderer.addFloatingText(player.x, player.y, `-${res.damage}`, '#00f0ff');
        bot.state = 'hit';
        bot.stateTimer = 15;
        bot.vx = bot.facingLeft ? 5 : -5;
      }
    }

    // Bot Sasuke Chidori Rush
    if (bot.character === 'sasuke' && bot.state === 'm1' && bot.stateTimer > 0) {
      if (this.checkAABBIntersection(
        bot.x - 10, bot.y, bot.width + 20, bot.height,
        player.x, player.y, player.width, player.height
      )) {
        const dmg = 18;
        const knockback = bot.facingLeft ? -8 : 8;
        const res = player.takeDamage(dmg, knockback, false, bot);
        this.renderer.triggerShake(8, 12);
        this.renderer.addParticleExplosion(player.x + player.width/2, player.y + player.height/2, '#60d0ff', 15, 5);
        this.renderer.addFloatingText(player.x, player.y, `-${res.damage}`, '#60d0ff');
        bot.state = 'hit';
        bot.stateTimer = 12;
        bot.vx = bot.facingLeft ? 4 : -4;
      }
    }

    // Bot Zoro Onigiri
    if (bot.character === 'zoro' && bot.state === 'm1' && bot.stateTimer > 0) {
      if (this.checkAABBIntersection(
        bot.x - 15, bot.y, bot.width + 30, bot.height,
        player.x, player.y, player.width, player.height
      )) {
        const dmg = 22;
        const knockback = bot.facingLeft ? -7 : 7;
        const res = player.takeDamage(dmg, knockback, true, bot);
        this.renderer.triggerShake(12, 18);
        this.renderer.addParticleExplosion(player.x + player.width/2, player.y + player.height/2, '#00ff80', 15, 5);
        this.renderer.addFloatingText(player.x, player.y, `-${res.damage}`, '#00ff80');
        bot.state = 'hit';
        bot.stateTimer = 12;
        bot.vx = bot.facingLeft ? 3 : -3;
      }
    }

    // Bot Deku Detroit Smash
    if (bot.character === 'deku' && bot.state === 'm2' && bot.stateTimer > 0 && bot.stateTimer < 35) {
      if (this.checkAABBIntersection(
        bot.x - 5, bot.y, bot.width + 10, bot.height,
        player.x, player.y, player.width, player.height
      )) {
        const dmg = 25;
        const knockback = bot.facingLeft ? -12 : 12;
        const res = player.takeDamage(dmg, knockback, true, bot);
        this.renderer.triggerShake(15, 20);
        this.renderer.addParticleExplosion(player.x + player.width/2, player.y + player.height/2, '#39ff14', 20, 6);
        this.renderer.addFloatingText(player.x, player.y, `-${res.damage}`, '#39ff14');
        bot.state = 'hit';
        bot.stateTimer = 15;
        bot.vx = bot.facingLeft ? 5 : -5;
      }
    }

    // Bot Luffy Gatling (continuous hits during m1)
    if (bot.character === 'luffy' && bot.state === 'm1' && bot.stateTimer > 0 && bot.stateTimer % 5 === 0) {
      if (this.checkAABBIntersection(
        bot.x - 30, bot.y, bot.width + 60, bot.height,
        player.x, player.y, player.width, player.height
      )) {
        const dmg = 4;
        const knockback = bot.facingLeft ? -2 : 2;
        const res = player.takeDamage(dmg, knockback, false, bot);
        this.renderer.addParticleExplosion(player.x + player.width/2, player.y + player.height/2, '#ff6040', 8, 3);
        this.renderer.addFloatingText(player.x, player.y, `-${res.damage}`, '#ff6040');
      }
    }

    // Bot Tanjiro Water Breathing
    if (bot.character === 'tanjiro' && bot.state === 'm1' && bot.stateTimer > 0) {
      if (this.checkAABBIntersection(
        bot.x - 20, bot.y, bot.width + 40, bot.height,
        player.x, player.y, player.width, player.height
      )) {
        const dmg = 15;
        const knockback = bot.facingLeft ? -6 : 6;
        const res = player.takeDamage(dmg, knockback, false, bot);
        this.renderer.addParticleExplosion(player.x + player.width/2, player.y + player.height/2, '#40a0ff', 12, 4);
        this.renderer.addFloatingText(player.x, player.y, `-${res.damage}`, '#40a0ff');
        bot.state = 'hit';
        bot.stateTimer = 10;
      }
    }

    // Bot Tanjiro Sun Breathing
    if (bot.character === 'tanjiro' && bot.state === 'm2' && bot.stateTimer > 0) {
      if (this.checkAABBIntersection(
        bot.x - 15, bot.y, bot.width + 30, bot.height,
        player.x, player.y, player.width, player.height
      )) {
        const dmg = 20;
        const knockback = bot.facingLeft ? -8 : 8;
        const res = player.takeDamage(dmg, knockback, true, bot);
        this.renderer.triggerShake(10, 15);
        this.renderer.addParticleExplosion(player.x + player.width/2, player.y + player.height/2, '#ff8020', 15, 5);
        this.renderer.addFloatingText(player.x, player.y, `-${res.damage}`, '#ff8020');
        bot.state = 'hit';
        bot.stateTimer = 12;
      }
    }

    // Bot Zoro Pommel Strike
    if (bot.character === 'zoro' && bot.state === 'm2' && bot.stateTimer > 0) {
      if (this.checkAABBIntersection(
        bot.x - 5, bot.y, bot.width + 10, bot.height,
        player.x, player.y, player.width, player.height
      )) {
        const dmg = 12;
        const knockback = bot.facingLeft ? -5 : 5;
        const res = player.takeDamage(dmg, knockback, false, bot);
        this.renderer.addParticleExplosion(player.x + player.width/2, player.y + player.height/2, '#c0ff40', 10, 4);
        this.renderer.addFloatingText(player.x, player.y, `-${res.damage}`, '#c0ff40');
        bot.state = 'hit';
        bot.stateTimer = 10;
      }
    }

    // Check if player died
    if (player.health <= 0 && !this.matchEnded) {
      this.endMatch('remote');
    } else if (bot.health <= 0 && !this.matchEnded) {
      this.endMatch('local');
    }
  }

  checkFrameTriggers() {
    const p = this.localPlayer;
    if (p.character === 'goku' && p.state === 'm1' && p.stateTimer <= 35 && !p._beamSpawned) {
      p._beamSpawned = true;
      const beamId = Math.random().toString(36).substring(2, 11);
      const beamX = p.facingLeft ? p.x : p.x + p.width;

      this.projectiles.push({
        id: beamId,
        owner: 1,
        type: 'kamehameha',
        x: beamX,
        y: p.y + 12,
        height: 28,
        facingLeft: p.facingLeft,
        life: 35
      });

      if (!this.isBotMode) {
        this.socket.emit('combat-event', {
          code: this.roomCode,
          eventData: {
            type: 'kamehameha-beam',
            id: beamId,
            x: beamX,
            y: p.y + 12,
            facingLeft: p.facingLeft
          }
        });
      }
    }
  }

  // Processes local inputs
  handleInputs() {
    if (!this.localPlayer.canAct()) return;

    const inputs = this.controls.getSnapshot();

    // 1. Crouching / Blocking
      if (inputs.block && this.localPlayer.isGrounded) {
        this.localPlayer.state = 'blocking';
        this.playSound('block');
      this.localPlayer.vx = 0;
      return; // Block other motions
    } else if (this.localPlayer.state === 'blocking') {
      this.localPlayer.state = 'idle';
    }

    // 2. Horizontal movement
    if (inputs.left) {
      this.localPlayer.vx = -this.localPlayer.speed;
      this.localPlayer.facingLeft = true;
      this.localPlayer.state = this.localPlayer.isGrounded ? 'running' : this.localPlayer.state;
    } else if (inputs.right) {
      this.localPlayer.vx = this.localPlayer.speed;
      this.localPlayer.facingLeft = false;
      this.localPlayer.state = this.localPlayer.isGrounded ? 'running' : this.localPlayer.state;
    } else {
      // Friction is already applied in Player.update() for grounded states
      if (this.localPlayer.isGrounded && this.localPlayer.state === 'running') {
        this.localPlayer.state = 'idle';
      }
    }

    // 3. Jump (Single & Double)
    if (inputs.jump) {
      if (this.localPlayer.isGrounded) {
        this.localPlayer.vy = -this.localPlayer.jumpForce;
        this.localPlayer.isGrounded = false;
        this.localPlayer.state = 'jumping';
        this.localPlayer.jumpCount = 1;
        inputs.jump = false;
        this.playSound('jump');
        
        // Spawn jump dust particles
        this.renderer.addParticleExplosion(this.localPlayer.x + this.localPlayer.width/2, this.groundY, '#888', 8, 2);
      } else if (this.localPlayer.jumpCount < this.localPlayer.maxJumps && this.localPlayer.vy > -5) {
        // Double jump!
        this.localPlayer.vy = -this.localPlayer.jumpForce * 0.9;
        this.localPlayer.jumpCount++;
        this.localPlayer.state = 'jumping';
        inputs.jump = false;

        // Double jump aura ring
        this.renderer.addParticleExplosion(
          this.localPlayer.x + this.localPlayer.width/2, 
          this.localPlayer.y + this.localPlayer.height, 
          this.localPlayer.character === 'goku' ? '#00f0ff' : '#ff5b00', 
          10, 
          3
        );
      }
    }

    // 4. Basic Attack
    if (inputs.basic) {
      this.localPlayer.state = 'basic';
      this.localPlayer.stateTimer = 15;
      this.localPlayer.vx = this.localPlayer.facingLeft ? -4 : 4;
      this.playSound('basic');

      this.triggerBasicAttack();
      return;
    }

    // 5. Special Ability 1 (K / M1)
    if (inputs.m1) {
      this.castSpecialAbility1();
    }

    // 6. Special Ability 2 (L / M2)
    if (inputs.m2) {
      this.castSpecialAbility2();
    }
  }

  // Trigger basic attack hitboxes
  triggerBasicAttack() {
    // Gains slight energy on swing
    this.localPlayer.energy = Math.min(this.localPlayer.maxEnergy, this.localPlayer.energy + 5);

    const hitReach = 40;
    const hitHeight = 30;
    
    // Hitbox offsets
    const hx = this.localPlayer.facingLeft ? this.localPlayer.x - hitReach : this.localPlayer.x + this.localPlayer.width;
    const hy = this.localPlayer.y + 20;

    // Check hit against opponent
    if (this.checkAABBIntersection(hx, hy, hitReach, hitHeight, this.remotePlayer.x, this.remotePlayer.y, this.remotePlayer.width, this.remotePlayer.height)) {
      const dmg = 8;
      const knockback = this.localPlayer.facingLeft ? -6 : 6;
      
      const res = this.damageOpponent(dmg, knockback);
      this.renderer.triggerShake(5, 10);
      this.renderer.addParticleExplosion(hx + hitReach/2, hy + hitHeight/2, '#ffaa00', 10, 4);
      this.renderer.addFloatingText(this.remotePlayer.x, this.remotePlayer.y, `-${res.damage}`, '#ff9d00');
      
      // Gain extra energy on hit!
      this.localPlayer.energy = Math.min(this.localPlayer.maxEnergy, this.localPlayer.energy + 10);
    }
  }

  // SPECIAL ABILITY 1 (E)
  castSpecialAbility1() {
    const p = this.localPlayer;
    const ABILITY = {
      goku:      { energyCost: 50, stateTimer: 75, vx: 0, _beamSpawned: false },
      eleven:    { energyCost: 40, stateTimer: 35, vx: 0 },
      naruto:    { energyCost: 45, stateTimer: 25, vx: (p) => p.facingLeft ? -15 : 15 },
      sasuke:    { energyCost: 45, stateTimer: 25, vx: (p) => p.facingLeft ? -14 : 14 },
      luffy:     { energyCost: 50, stateTimer: 40, vx: 0 },
      zoro:      { energyCost: 45, stateTimer: 30, vx: 0 },
      gojo:      { energyCost: 60, stateTimer: 45, vx: 0 },
      deku:      { energyCost: 40, stateTimer: 20, vx: 0 },
      tanjiro:   { energyCost: 45, stateTimer: 30, vx: (p) => p.facingLeft ? -12 : 12 }
    };
    const cfg = ABILITY[p.character];
    if (!cfg || p.energy < cfg.energyCost) return;
    this.applyAbilityConfig(p, cfg);

    switch (p.character) {
      case 'goku':
        p._beamSpawned = false;
        break;
      case 'eleven': {
        const rockId = Math.random().toString(36).substring(2, 11);
        const rx = p.facingLeft ? p.x - 30 : p.x + p.width + 10;
        const ry = this.groundY - 32;
        this.projectiles.push({ id: rockId, owner: 1, type: 'rock', x: rx, y: ry, vx: p.facingLeft ? -11 : 11, vy: 0, width: 32, height: 32, hoverTimer: 20, life: 90 });
        if (!this.isBotMode) this.socket.emit('combat-event', { code: this.roomCode, eventData: { type: 'tele-rock', id: rockId, x: rx, y: ry, vx: p.facingLeft ? -11 : 11 } });
        break;
      }
      case 'luffy':
        for (let i = 0; i < 5; i++) {
          const tid = setTimeout(() => {
            if (this.matchEnded || p.state !== 'm1') return;
            const hx = p.facingLeft ? p.x - 30 : p.x + p.width + 10;
            const hy = this.remotePlayer.y + 20 + Math.sin(i * 0.8) * 15;
            if (this.checkAABBIntersection(hx, hy, 28, 16, this.remotePlayer.x, this.remotePlayer.y, this.remotePlayer.width, this.remotePlayer.height)) {
              this.damageOpponent(5, p.facingLeft ? -3 : 3);
              this.renderer.addParticleExplosion(hx + 14, hy + 8, '#ff6040', 6, 3);
            }
          }, i * 6);
          this.pendingTimeouts.push(tid);
        }
        break;
      case 'zoro':
        for (let i = 0; i < 3; i++) {
          const tid = setTimeout(() => {
            if (this.matchEnded || p.state !== 'm1') return;
            const hx = p.facingLeft ? p.x - 40 : p.x + p.width + 10;
            const hy = p.y + i * 20;
            if (this.checkAABBIntersection(hx, hy, 50, 20, this.remotePlayer.x, this.remotePlayer.y, this.remotePlayer.width, this.remotePlayer.height)) {
              this.damageOpponent(8, p.facingLeft ? -8 : 8, true);
              this.renderer.triggerShake(6, 10);
              this.renderer.addParticleExplosion(hx + 25, hy + 10, '#c0d0e0', 8, 4);
              this.renderer.addFloatingText(this.remotePlayer.x, this.remotePlayer.y, `-8`, '#a0b0c0');
            }
          }, i * 8);
          this.pendingTimeouts.push(tid);
        }
        break;
      case 'gojo': {
        const beamId = Math.random().toString(36).substring(2, 11);
        const bx = p.facingLeft ? p.x - 20 : p.x + p.width;
        const by = p.y + 10;
        this.projectiles.push({ id: beamId, owner: 1, type: 'hollow-purple', x: bx, y: by, facingLeft: p.facingLeft, height: 40, life: 30 });
        if (!this.isBotMode) this.socket.emit('combat-event', { code: this.roomCode, eventData: { type: 'hollow-purple', id: beamId, x: bx, y: by, facingLeft: p.facingLeft } });
        break;
      }
      case 'deku':
        p.fullCowlActive = true;
        p.speed = 7.5;
        const cid = setTimeout(() => { p.fullCowlActive = false; p.speed = 5.5; }, 8000);
        this.pendingTimeouts.push(cid);
        break;
    }
  }

  // SPECIAL ABILITY 2 (Q)
  castSpecialAbility2() {
    const p = this.localPlayer;
    const ABILITY = {
      goku:      { energyCost: 30, stateTimer: 10, vx: 0 },
      eleven:    { energyCost: 40, stateTimer: 30, vx: 0 },
      naruto:    { energyCost: 35, stateTimer: 15, vx: 0 },
      sasuke:    { energyCost: 35, stateTimer: 25, vx: 0 },
      luffy:     { energyCost: 40, stateTimer: 15, vx: 0 },
      zoro:      { energyCost: 35, stateTimer: 20, vx: (p) => p.facingLeft ? -6 : 6 },
      gojo:      { energyCost: 45, stateTimer: 15, vx: 0 },
      deku:      { energyCost: 45, stateTimer: 25, vx: (p) => p.facingLeft ? -10 : 10 },
      tanjiro:   { energyCost: 50, stateTimer: 30, vx: 0 }
    };
    const cfg = ABILITY[p.character];
    if (!cfg || p.energy < cfg.energyCost) return;
    this.applyAbilityConfig(p, cfg);

    switch (p.character) {
      case 'goku':
        this.renderer.addParticleExplosion(p.x + p.width/2, p.y + p.height/2, '#00f0ff', 15, 3);
        p.x = this.remotePlayer.x + (this.remotePlayer.facingLeft ? 50 : -50);
        p.facingLeft = this.remotePlayer.x < p.x;
        this.renderer.addParticleExplosion(p.x + p.width/2, p.y + p.height/2, '#00f0ff', 15, 3);
        this.renderer.triggerShake(3, 5);
        break;
      case 'eleven':
        this.renderer.triggerShake(6, 15);
        for (let r = 0; r < 360; r += 20) {
          const rad = r * Math.PI / 180;
          this.renderer.addParticle({ x: p.x + p.width/2, y: p.y + p.height/2, vx: Math.cos(rad) * 6, vy: Math.sin(rad) * 6, size: 5, color: '#bd00ff', glow: true, maxLife: 20 });
        }
        if (Math.hypot((p.x + p.width/2) - (this.remotePlayer.x + this.remotePlayer.width/2), (p.y + p.height/2) - (this.remotePlayer.y + this.remotePlayer.height/2)) < 200) {
          this.damageOpponent(10, p.facingLeft ? -4 : 4);
          this.remotePlayer.isFrozen = true;
          this.remotePlayer.freezeTimer = 65;
          this.renderer.addFloatingText(this.remotePlayer.x, this.remotePlayer.y, 'FROZEN!', '#00f0ff');
        }
        break;
      case 'naruto': {
        const cloneId = Math.random().toString(36).substring(2, 11);
        const cvx = p.facingLeft ? -9 : 9;
        this.projectiles.push({ id: cloneId, owner: 1, type: 'clone', x: p.x, y: p.y, vx: cvx, vy: 0, width: 44, height: 76, life: 60 });
        this.renderer.addParticleExplosion(p.x + p.width/2, p.y + p.height/2, '#eaeaea', 10, 2);
        if (!this.isBotMode) this.socket.emit('combat-event', { code: this.roomCode, eventData: { type: 'shadow-clone', id: cloneId, x: p.x, y: p.y, vx: cvx } });
        break;
      }
      case 'sasuke': {
        const fireballId = Math.random().toString(36).substring(2, 11);
        const fx = p.facingLeft ? p.x - 20 : p.x + p.width + 10;
        const fy = p.y + 20;
        this.projectiles.push({ id: fireballId, owner: 1, type: 'fireball', x: fx, y: fy, vx: p.facingLeft ? -8 : 8, vy: 0, width: 20, height: 20, life: 50 });
        if (!this.isBotMode) this.socket.emit('combat-event', { code: this.roomCode, eventData: { type: 'fireball', id: fireballId, x: fx, y: fy, vx: p.facingLeft ? -8 : 8 } });
        break;
      }
      case 'luffy':
        p.gearSecondActive = true;
        p.speed = 8.0;
        this.renderer.addParticleExplosion(p.x + p.width/2, p.y + p.height/2, '#ff6080', 12, 3);
        const gid = setTimeout(() => { p.gearSecondActive = false; p.speed = 5.5; }, 5000);
        this.pendingTimeouts.push(gid);
        break;
      case 'zoro': {
        const hx = p.facingLeft ? p.x - 30 : p.x + p.width;
        const hy = p.y;
        if (this.checkAABBIntersection(hx, hy, 40, p.height, this.remotePlayer.x, this.remotePlayer.y, this.remotePlayer.width, this.remotePlayer.height)) {
          this.damageOpponent(15, p.facingLeft ? -10 : 10, true);
          this.renderer.triggerShake(8, 12);
          this.renderer.addParticleExplosion(hx + 20, hy + 38, '#c0d0e0', 12, 5);
          this.renderer.addFloatingText(this.remotePlayer.x, this.remotePlayer.y, '-15', '#a0b0c0');
        }
        break;
      }
      case 'gojo':
        p.isFrozen = true;
        p.freezeTimer = 90;
        this.renderer.addParticleExplosion(p.x + p.width/2, p.y + p.height/2, '#80d0ff', 20, 4);
        this.renderer.addFloatingText(p.x, p.y, 'INFINITY!', '#80d0ff');
        break;
      case 'deku': {
        p.vy = -8;
        const smx = p.facingLeft ? p.x - 30 : p.x + p.width;
        const smy = p.y;
        if (this.checkAABBIntersection(smx, smy, 50, p.height + 20, this.remotePlayer.x, this.remotePlayer.y, this.remotePlayer.width, this.remotePlayer.height)) {
          const dmg = p.oneForAllActive ? 25 : 18;
          this.damageOpponent(dmg, p.facingLeft ? -10 : 10, true);
          this.renderer.triggerShake(10, 15);
          this.renderer.addParticleExplosion(smx + 25, smy + 38, '#40ff40', 15, 5);
          this.renderer.addFloatingText(this.remotePlayer.x, this.remotePlayer.y, `-${dmg}`, '#40ff40');
        }
        break;
      }
      case 'tanjiro':
        if (Math.hypot((p.x + p.width/2) - (this.remotePlayer.x + this.remotePlayer.width/2), (p.y + p.height/2) - (this.remotePlayer.y + this.remotePlayer.height/2)) < 120) {
          this.damageOpponent(20, p.facingLeft ? -6 : 6, true);
          this.renderer.triggerShake(8, 12);
          this.renderer.addFloatingText(this.remotePlayer.x, this.remotePlayer.y, '-20', '#ff6020');
        }
        for (let r = 0; r < 360; r += 15) {
          const rad = r * Math.PI / 180;
          this.renderer.addParticle({ x: p.x + p.width/2, y: p.y + p.height/2, vx: Math.cos(rad) * 5, vy: Math.sin(rad) * 5, size: 4, color: r % 30 === 0 ? '#ffcc40' : '#ff6020', glow: true, maxLife: 25 });
        }
        break;
    }
  }

  // Bot special ability 1
  castBotSpecialAbility1() {
    const p = this.remotePlayer;
    const ABILITY = {
      goku:      { energyCost: 50, stateTimer: 75, vx: 0 },
      eleven:    { energyCost: 40, stateTimer: 35, vx: 0 },
      naruto:    { energyCost: 45, stateTimer: 30, vx: (p) => p.facingLeft ? -12 : 12 },
      sasuke:    { energyCost: 40, stateTimer: 25, vx: (p) => p.facingLeft ? -14 : 14 },
      luffy:     { energyCost: 50, stateTimer: 40, vx: 0 },
      zoro:      { energyCost: 35, stateTimer: 20, vx: (p) => p.facingLeft ? -10 : 10 },
      gojo:      { energyCost: 60, stateTimer: 60, vx: 0 },
      deku:      { energyCost: 45, stateTimer: 50, vx: 0 },
      tanjiro:   { energyCost: 40, stateTimer: 35, vx: (p) => p.facingLeft ? -8 : 8 }
    };
    const cfg = ABILITY[p.character];
    if (!cfg || p.energy < cfg.energyCost) return;
    this.applyAbilityConfig(p, cfg);

    switch (p.character) {
      case 'goku': {
        p._beamSpawned = false;
        const beamId = Math.random().toString(36).substring(2, 11);
        const beamX = p.facingLeft ? p.x : p.x + p.width;
        this.projectiles.push({ id: beamId, owner: 2, type: 'kamehameha', x: beamX, y: p.y + 12, height: 28, facingLeft: p.facingLeft, life: 35 });
        break;
      }
      case 'eleven': {
        const rockId = Math.random().toString(36).substring(2, 11);
        this.projectiles.push({ id: rockId, owner: 2, type: 'rock', x: p.facingLeft ? p.x - 30 : p.x + p.width + 10, y: this.groundY - 32, vx: p.facingLeft ? -11 : 11, vy: 0, width: 32, height: 32, hoverTimer: 20, life: 90 });
        break;
      }
      case 'gojo': {
        const beamId = Math.random().toString(36).substring(2, 11);
        this.projectiles.push({ id: beamId, owner: 2, type: 'hollow-purple', x: p.facingLeft ? p.x : p.x + p.width, y: p.y + 5, facingLeft: p.facingLeft, height: 40, life: 30 });
        break;
      }
      case 'deku':
        p.fullCowlActive = true;
        p.speed = 7.5;
        const cid = setTimeout(() => { p.fullCowlActive = false; p.speed = 5.5; }, 8000);
        this.pendingTimeouts.push(cid);
        break;
    }
  }

  // Bot special ability 2
  castBotSpecialAbility2() {
    const p = this.remotePlayer;
    const ABILITY = {
      goku:      { energyCost: 30, stateTimer: 15, vx: 0 },
      eleven:    { energyCost: 50, stateTimer: 40, vx: 0 },
      naruto:    { energyCost: 40, stateTimer: 25, vx: 0 },
      sasuke:    { energyCost: 35, stateTimer: 30, vx: 0 },
      luffy:     { energyCost: 35, stateTimer: 20, vx: 0 },
      zoro:      { energyCost: 30, stateTimer: 18, vx: (p) => p.facingLeft ? -6 : 6 },
      gojo:      { energyCost: 40, stateTimer: 25, vx: 0 },
      deku:      { energyCost: 55, stateTimer: 40, vx: (p) => p.facingLeft ? -15 : 15 },
      tanjiro:   { energyCost: 45, stateTimer: 35, vx: (p) => p.facingLeft ? -10 : 10 }
    };
    const cfg = ABILITY[p.character];
    if (!cfg || p.energy < cfg.energyCost) return;
    this.applyAbilityConfig(p, cfg);

    switch (p.character) {
      case 'goku':
        p.x = this.localPlayer.facingLeft ? this.localPlayer.x + 60 : this.localPlayer.x - 60;
        p.x = Math.max(20, Math.min(this.canvas.width - p.width - 20, p.x));
        p.facingLeft = this.localPlayer.x > p.x;
        break;
      case 'eleven':
        this.localPlayer.isFrozen = true;
        this.localPlayer.freezeTimer = 60;
        break;
      case 'naruto': {
        const cloneId = Math.random().toString(36).substring(2, 11);
        this.projectiles.push({ id: cloneId, owner: 2, type: 'clone', x: p.x, y: p.y, vx: p.facingLeft ? -5 : 5, vy: 0, width: 44, height: 76, life: 60 });
        break;
      }
      case 'sasuke': {
        const fireId = Math.random().toString(36).substring(2, 11);
        this.projectiles.push({ id: fireId, owner: 2, type: 'fireball', x: p.facingLeft ? p.x - 10 : p.x + p.width + 10, y: p.y + 15, vx: p.facingLeft ? -8 : 8, vy: 0, width: 20, height: 20, life: 50 });
        break;
      }
      case 'luffy':
        p.gearSecondActive = true;
        p.speed = 8.0;
        const gid = setTimeout(() => { p.gearSecondActive = false; p.speed = 5.5; }, 5000);
        this.pendingTimeouts.push(gid);
        break;
      case 'gojo':
        this.localPlayer.isFrozen = true;
        this.localPlayer.freezeTimer = 45;
        break;
    }
  }

  // Update projectile movements, lifetimes, and hitboxes
  updateProjectiles() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life--;

      // Remove offscreen projectiles early to save CPU
      if (proj.x < -300 || proj.x > this.canvas.width + 300) {
        this.projectiles.splice(i, 1);
        continue;
      }

      // 1. KAMEHAMEHA BEAM
      if (proj.type === 'kamehameha') {
        // Continuous hit checks against opponent
        // Beam stretches full screen in its direction
        let hit = false;
        const kHitTarget = proj.owner === 1 ? this.remotePlayer : this.localPlayer;
        
        if (proj.facingLeft) {
          // Relies on player position
          const bx = 0;
          const bw = proj.x;
          hit = this.checkAABBIntersection(bx, proj.y, bw, proj.height, kHitTarget.x, kHitTarget.y, kHitTarget.width, kHitTarget.height);
          
          // Spawn continuous beam trail sparks
          if (proj.life % 2 === 0) {
            this.renderer.addParticle({
              x: Math.random() * bw,
              y: proj.y + Math.random() * proj.height,
              size: Math.random() * 6 + 3,
              color: '#00f0ff',
              glow: true,
              maxLife: 10
            });
          }
        } else {
          const bx = proj.x;
          const bw = this.canvas.width - proj.x;
          hit = this.checkAABBIntersection(bx, proj.y, bw, proj.height, kHitTarget.x, kHitTarget.y, kHitTarget.width, kHitTarget.height);
          
          if (proj.life % 2 === 0) {
            this.renderer.addParticle({
              x: bx + Math.random() * bw,
              y: proj.y + Math.random() * proj.height,
              size: Math.random() * 6 + 3,
              color: '#00f0ff',
              glow: true,
              maxLife: 10
            });
          }
        }

        if (hit && proj.life % 4 === 0) { // Deal tick damage for local beams, show effects for all
          if (proj.owner === 1) {
            const dmg = 3;
            const knock = proj.facingLeft ? -4 : 4;
            const res = this.damageOpponent(dmg, knock);
            
            this.renderer.triggerShake(4, 5);
            this.renderer.addParticleExplosion(this.remotePlayer.x + this.remotePlayer.width/2, this.remotePlayer.y + this.remotePlayer.height/2, '#00f0ff', 6, 3);
            this.renderer.addFloatingText(this.remotePlayer.x, this.remotePlayer.y, `-${res.damage}`, '#00f0ff');
          } else {
            // Remote beam hit effects (damage comes via combat event)
            this.renderer.triggerShake(4, 5);
            this.renderer.addParticleExplosion(kHitTarget.x + kHitTarget.width/2, kHitTarget.y + kHitTarget.height/2, '#00f0ff', 6, 3);
          }
        }
      }

      // 2. TELEKINETIC ROCK
      else if (proj.type === 'rock') {
        if (proj.hoverTimer > 0) {
          proj.hoverTimer--;
          // Bob hover visually
          proj.y += Math.sin(proj.life * 0.4) * 0.8;
          // Spawn hover particle aura
          if (Math.random() > 0.6) {
            this.renderer.addParticle({
              x: proj.x + Math.random() * proj.width,
              y: proj.y + proj.height,
              size: 3,
              color: '#bd00ff',
              glow: true,
              maxLife: 10
            });
          }
        } else {
          // Fly forward!
          proj.x += proj.vx;

          // Smoke trail
          this.renderer.addParticle({
            x: proj.x + proj.width/2,
            y: proj.y + proj.height/2,
            size: Math.random() * 5 + 3,
            color: '#bd00ff',
            maxLife: 12
          });

          // Check hit against remote
          if (proj.owner === 1 && this.checkAABBIntersection(proj.x, proj.y, proj.width, proj.height, this.remotePlayer.x, this.remotePlayer.y, this.remotePlayer.width, this.remotePlayer.height)) {
            const res = this.damageOpponent(16, proj.vx > 0 ? 8 : -8, true); // heavy damage + knockup!
            
            this.renderer.triggerShake(8, 12);
            this.renderer.addParticleExplosion(proj.x + proj.width/2, proj.y + proj.height/2, '#bd00ff', 18, 5);
            this.renderer.addFloatingText(this.remotePlayer.x, this.remotePlayer.y, `-${res.damage}`, '#bd00ff');
            
            proj.life = 0; // Destroy rock
            if (!this.isBotMode) {
              this.socket.emit('combat-event', {
                code: this.roomCode,
                eventData: {
                  type: 'destroy-projectile',
                  id: proj.id
                }
              });
            }
          }
        }
      }

      // 3. SHADOW CLONE
      else if (proj.type === 'clone') {
        proj.x += proj.vx;

        // Custom running animation for clone
        if (proj.life % 4 === 0) {
          this.renderer.addParticle({
            x: proj.x + proj.width/2,
            y: proj.y + proj.height - 10,
            size: 4,
            color: '#ccc',
            maxLife: 10
          });
        }

        // Check contact against opponent
        if (proj.owner === 1 && this.checkAABBIntersection(proj.x, proj.y, proj.width, proj.height, this.remotePlayer.x, this.remotePlayer.y, this.remotePlayer.width, this.remotePlayer.height)) {
          const res = this.damageOpponent(10, proj.vx > 0 ? 6 : -6);
          
          this.renderer.triggerShake(5, 8);
          this.renderer.addParticleExplosion(proj.x + proj.width/2, proj.y + proj.height/2, '#eaeaea', 15, 3); // smoke burst
          this.renderer.addFloatingText(this.remotePlayer.x, this.remotePlayer.y, `-${res.damage}`, '#ff6200');

          proj.life = 0; // disappear
          if (!this.isBotMode) {
            this.socket.emit('combat-event', {
              code: this.roomCode,
              eventData: {
                type: 'destroy-projectile',
                id: proj.id
              }
            });
          }
        }
      }

      // 4. FIREBALL (Sasuke)
      else if (proj.type === 'fireball') {
        proj.x += proj.vx;
        proj.y += Math.sin(proj.life * 0.3) * 1.5;

        // Fire trail particles
        if (proj.life % 3 === 0) {
          this.renderer.addParticle({
            x: proj.x + proj.width/2,
            y: proj.y + proj.height/2,
            vx: -proj.vx * 0.2 + (Math.random() * 2 - 1),
            vy: Math.random() * 2 - 1,
            size: Math.random() * 5 + 3,
            color: Math.random() > 0.5 ? '#ff6020' : '#ffcc40',
            glow: true,
            maxLife: 15
          });
        }

        if (proj.owner === 1 && this.checkAABBIntersection(proj.x, proj.y, proj.width, proj.height, this.remotePlayer.x, this.remotePlayer.y, this.remotePlayer.width, this.remotePlayer.height)) {
          const res = this.damageOpponent(16, proj.vx > 0 ? 6 : -6, true);
          this.renderer.triggerShake(6, 10);
          this.renderer.addParticleExplosion(proj.x + proj.width/2, proj.y + proj.height/2, '#ff6020', 12, 4);
          this.renderer.addFloatingText(this.remotePlayer.x, this.remotePlayer.y, `-${res.damage}`, '#ff6020');
          proj.life = 0;
          if (!this.isBotMode) {
            this.socket.emit('combat-event', {
              code: this.roomCode,
              eventData: { type: 'destroy-projectile', id: proj.id }
            });
          }
        }
      }

      // 5. HOLLOW PURPLE BEAM (Gojo)
      else if (proj.type === 'hollow-purple') {
        // Beam stretches full screen
        let hit = false;
        const hpHitTarget = proj.owner === 1 ? this.remotePlayer : this.localPlayer;
        if (proj.facingLeft) {
          const bx = 0;
          const bw = proj.x;
          if (this.checkAABBIntersection(bx, proj.y, bw, proj.height, hpHitTarget.x, hpHitTarget.y, hpHitTarget.width, hpHitTarget.height)) {
            hit = true;
          }
        } else {
          const bx = proj.x;
          const bw = this.canvas.width - proj.x;
          if (this.checkAABBIntersection(bx, proj.y, bw, proj.height, hpHitTarget.x, hpHitTarget.y, hpHitTarget.width, hpHitTarget.height)) {
            hit = true;
          }
        }

        if (hit && proj.life % 6 === 0 && proj.owner === 1) {
          this.damageOpponent(4, proj.facingLeft ? -4 : 4);
          this.renderer.addParticleExplosion(this.remotePlayer.x + this.remotePlayer.width/2, this.remotePlayer.y + this.remotePlayer.height/2, '#8040ff', 6, 3);
        }

        // Purple energy particles along beam
        if (proj.life % 2 === 0) {
          const px = proj.facingLeft ? Math.random() * proj.x : proj.x + Math.random() * (this.canvas.width - proj.x);
          this.renderer.addParticle({
            x: px, y: proj.y + Math.random() * proj.height,
            vx: 0, vy: (Math.random() - 0.5) * 2,
            size: Math.random() * 4 + 2,
            color: Math.random() > 0.5 ? '#a060ff' : '#8040ff',
            glow: true, maxLife: 15
          });
        }
      }

      // Delete if dead/timed out
      if (proj.life <= 0) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  // Prevent characters walking directly through each other
  // Only push the local player - remote position is controlled by network
  resolvePlayerCollisions() {
    const dx = Math.abs(this.localPlayer.x - this.remotePlayer.x);
    const dy = Math.abs(this.localPlayer.y - this.remotePlayer.y);
    // Only push apart horizontally when both are at similar heights
    if (dx < 32 && dy < 40) {
      if (this.localPlayer.x < this.remotePlayer.x) {
        this.localPlayer.x = this.remotePlayer.x - 32;
      } else {
        this.localPlayer.x = this.remotePlayer.x + this.localPlayer.width;
      }
      // Clamp to arena bounds
      this.localPlayer.x = Math.max(0, Math.min(this.canvas.width - this.localPlayer.width, this.localPlayer.x));
    }
  }

  // Check continuous status collisions (e.g. Naruto Rasengan Dash)
  checkCombatCollisions() {
    // 1. Naruto Rasengan Dash attack
    if (this.localPlayer.character === 'naruto' && this.localPlayer.state === 'm1' && this.localPlayer.stateTimer > 0) {
      if (this.checkAABBIntersection(
        this.localPlayer.x - 10, this.localPlayer.y, this.localPlayer.width + 20, this.localPlayer.height,
        this.remotePlayer.x, this.remotePlayer.y, this.remotePlayer.width, this.remotePlayer.height
      )) {
        // Connection! Deal heavy strike and end dash state early
        const res = this.damageOpponent(20, this.localPlayer.facingLeft ? -10 : 10, true);
        
        this.renderer.triggerShake(10, 15);
        this.renderer.addParticleExplosion(this.remotePlayer.x + this.remotePlayer.width/2, this.remotePlayer.y + this.remotePlayer.height/2, '#00f0ff', 20, 6);
        this.renderer.addFloatingText(this.remotePlayer.x, this.remotePlayer.y, `-${res.damage}`, '#00f0ff');

        this.localPlayer.state = 'hit';
        this.localPlayer.stateTimer = 15; // Post-hit cooldown to prevent re-entry
        this.localPlayer.vx = this.localPlayer.facingLeft ? 5 : -5; // bounce back slightly
      }
    }

    // 2. Check if either player fell below 0 HP and died
    if (this.localPlayer.health <= 0 && !this.matchEnded) {
      this.endMatch('remote');
    } else if (this.remotePlayer.health <= 0 && !this.matchEnded) {
      this.endMatch('local');
    }
  }

  // End match sequences
  endMatch(winner) {
    if (this.matchEnded) return;
    this.matchEnded = true;
    this.gameActive = false;
    this.playSound('ko');

    if (this.timerInterval) clearInterval(this.timerInterval);

    // K.O. HUD Banner trigger
    const banner = document.getElementById('gameBanner');
    banner.innerText = 'K.O.';
    banner.className = 'game-banner animate-fight';

    // Set KO speeds
    this.localPlayer.vx = 0;
    this.remotePlayer.vx = 0;

    // Trigger rematch panel popup after 2 seconds
    const endTimeout = setTimeout(() => {
      let winText = 'DRAW!';
      if (winner === 'local') {
        winText = 'YOU WIN!';
      } else if (winner === 'remote') {
        winText = 'YOU LOSE!';
      }

      document.getElementById('endWinnerText').innerText = winText;
      document.getElementById('screenEndOverlay').classList.add('active');
    }, 2200);
    this.pendingTimeouts.push(endTimeout);
  }

  // HUD and health bars interface sync
  updateHUD() {
    const p1 = this.p1;
    const p2 = this.p2;

    // Only create delay bar timeouts when health changes
    if (p1.health !== this._lastP1Health) {
      this._lastP1Health = p1.health;
      const p1HpPercent = `${p1.health}%`;
      document.getElementById('hudP1Hp').style.width = p1HpPercent;
      document.getElementById('hudP1HpText').innerText = `${p1.health} / 100`;
      this.hudDelayTimeouts.forEach(id => clearTimeout(id));
      this.hudDelayTimeouts = [];
      const p1DelayId = setTimeout(() => {
        const delayEl = document.getElementById('hudP1HpDelay');
        if (delayEl) delayEl.style.width = p1HpPercent;
      }, 400);
      this.hudDelayTimeouts.push(p1DelayId);
    }

    // Player 1 Energy UI Sync
    document.getElementById('hudP1Energy').style.width = `${p1.energy}%`;

    if (p2.health !== this._lastP2Health) {
      this._lastP2Health = p2.health;
      const p2HpPercent = `${p2.health}%`;
      document.getElementById('hudP2Hp').style.width = p2HpPercent;
      document.getElementById('hudP2HpText').innerText = `${p2.health} / 100`;
      const p2DelayId = setTimeout(() => {
        const delayEl = document.getElementById('hudP2HpDelay');
        if (delayEl) delayEl.style.width = p2HpPercent;
      }, 400);
      this.hudDelayTimeouts.push(p2DelayId);
    }

    // Player 2 Energy UI Sync
    document.getElementById('hudP2Energy').style.width = `${p2.energy}%`;
  }

  // Core Render Call
  render() {
    this.renderer.clear();

    // Set local player's velocity to scroll background dynamically
    const scrollVel = this.localPlayer.state === 'running' ? this.localPlayer.vx : 0;

    this.renderer.preRenderTransform(); // Apply screenshake translate

    // 1. Draw Grid Ground and Background
    this.renderer.drawBackground(scrollVel, this.stage);

    // 2. Draw Players
    this.p1.draw(this.renderer.ctx, this.renderer);
    this.p2.draw(this.renderer.ctx, this.renderer);

    // 3. Draw active projectiles
    this.drawProjectiles();

    // 4. Draw combat FX and texts
    this.renderer.drawParticles();
    this.renderer.drawFloatingTexts();

    this.renderer.postRenderTransform(); // Restore context
  }

  // Draws projectiles
  drawProjectiles() {
    const ctx = this.renderer.ctx;

    this.projectiles.forEach(proj => {
      ctx.save();
      
      // A. KAMEHAMEHA BEAM
      if (proj.type === 'kamehameha') {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 6;
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#00f0ff';

        let bx, bw;
        if (proj.facingLeft) {
          bx = 0;
          bw = proj.x;
        } else {
          bx = proj.x;
          bw = this.canvas.width - proj.x;
        }

        // Draw pulsing outer core
        const pulse = Math.sin(this.renderer.gridOffset * 0.5) * 4;
        ctx.beginPath();
        ctx.rect(bx, proj.y - pulse/2, bw, proj.height + pulse);
        ctx.fill();
        ctx.stroke();
      }

      // B. TELEKINETIC ROCK
      else if (proj.type === 'rock') {
        ctx.fillStyle = '#4c395c';
        ctx.strokeStyle = '#bd00ff';
        ctx.lineWidth = 3;
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#bd00ff';

        // Draw segmented pixelated floating concrete rock
        ctx.beginPath();
        ctx.rect(proj.x, proj.y, proj.width, proj.height);
        ctx.fill();
        ctx.stroke();

        // Inner rock details
        ctx.fillStyle = '#6c5c7d';
        ctx.fillRect(proj.x + 4, proj.y + 4, proj.width - 8, proj.height - 8);
      }

      // C. SHADOW CLONE
      else if (proj.type === 'clone') {
        ctx.globalAlpha = 0.65;
        ctx.translate(proj.x + proj.width/2, proj.y + proj.height/2);
        if (proj.vx < 0) {
          ctx.scale(-1, 1);
        }
        // Clone is always spawned by Naruto — use the Naruto player's reference
        const narutoRef = this.localPlayer.character === 'naruto' ? this.localPlayer : this.remotePlayer;
        narutoRef.drawNaruto(ctx, -proj.width/2, -proj.height/2);
      }

      // D. FIREBALL (Sasuke)
      else if (proj.type === 'fireball') {
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff4400';
        // Outer flame
        ctx.fillStyle = '#ff6020';
        ctx.beginPath();
        ctx.arc(proj.x + proj.width/2, proj.y + proj.height/2, proj.width/2 + 2, 0, Math.PI * 2);
        ctx.fill();
        // Inner core
        ctx.fillStyle = '#ffcc40';
        ctx.beginPath();
        ctx.arc(proj.x + proj.width/2, proj.y + proj.height/2, proj.width/4, 0, Math.PI * 2);
        ctx.fill();
        // White-hot center
        ctx.fillStyle = '#fff8e0';
        ctx.beginPath();
        ctx.arc(proj.x + proj.width/2, proj.y + proj.height/2, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // E. HOLLOW PURPLE BEAM (Gojo)
      else if (proj.type === 'hollow-purple') {
        ctx.shadowBlur = 25;
        ctx.shadowColor = '#8040ff';

        let bx, bw;
        if (proj.facingLeft) {
          bx = 0;
          bw = proj.x;
        } else {
          bx = proj.x;
          bw = this.canvas.width - proj.x;
        }

        // Outer purple glow
        ctx.fillStyle = 'rgba(128, 64, 255, 0.3)';
        ctx.fillRect(bx, proj.y - 6, bw, proj.height + 12);

        // Core beam
        ctx.fillStyle = '#a060ff';
        ctx.fillRect(bx, proj.y, bw, proj.height);

        // Inner white core
        ctx.fillStyle = '#e0d0ff';
        ctx.fillRect(bx, proj.y + proj.height/2 - 3, bw, 6);
      }

      ctx.restore();
    });
  }

  // AABB Intersection check
  checkAABBIntersection(x1, y1, w1, h1, x2, y2, w2, h2) {
    return x1 < x2 + w2 &&
           x1 + w1 > x2 &&
           y1 < y2 + h2 &&
           y1 + h1 > y2;
  }

  // Cleanup timers & events
  destroy() {
    this.gameActive = false;
    this.matchEnded = true;
    if (this.timerInterval) clearInterval(this.timerInterval);
    // Cancel pending animation frame
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    // Clear pending HUD delay timeouts
    this.hudDelayTimeouts.forEach(id => clearTimeout(id));
    this.hudDelayTimeouts = [];
    // Clear pending general timeouts
    this.pendingTimeouts.forEach(id => clearTimeout(id));
    this.pendingTimeouts = [];
    // Cleanup controls event listeners
    this.controls.destroy();
    if (!this.isBotMode) {
      if (this._onOpponentSync) this.socket.off('opponent-sync', this._onOpponentSync);
      if (this._onOpponentCombatEvent) this.socket.off('opponent-combat-event', this._onOpponentCombatEvent);
    }
  }
}
